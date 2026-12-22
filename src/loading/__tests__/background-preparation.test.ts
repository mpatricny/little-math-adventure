import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    notify: undefined as ((url: string) => void) | undefined, starts: 0, prioritize: vi.fn(),
}));
vi.mock('virtual:asset-downloads', () => ({ default: {
    images: { menu: { url: '/menu.webp', decodedBytes: 40 }, room: { url: '/room.webp', decodedBytes: 400 },
        motion: { url: '/motion.webp', decodedBytes: 1024 * 1024 },
        'camp-hearth': { url: '/fire.webp', decodedBytes: 12 * 1024 * 1024 },
        'camp-pot': { url: '/pot.webp', decodedBytes: 12000 },
        'camp-tent': { url: '/tent.webp', decodedBytes: 100000 },
        hidden: { url: '/hidden.webp', decodedBytes: 1024 * 1024 } },
    sceneKeys: { MenuScene: ['menu'], TownScene: ['room'], BattleScene: ['motion'] },
    scenes: { MenuScene: ['/menu.webp'], TownScene: ['/hidden.webp', '/room.webp', '/guide.mp3'] },
    all: ['/menu.webp', '/hidden.webp', '/room.webp', '/guide.mp3', '/motion.webp'],
} }));
vi.mock('../DownloadQueue', () => ({ DownloadQueue: class {
    completed = new Set<string>();
    constructor(_fetcher: unknown, notify: (url: string) => void) { state.notify = notify; }
    start() { state.starts++; }
    stop() {}
    prioritize = state.prioritize;
    wake() {}
} }));
vi.mock('../OfflineClient', () => ({ OfflineClient: class { start() {} allowInstallation() {} safePoint() {} prioritize() {} destroy() {} } }));
vi.mock('phaser', () => {
    class ImageFile {
        key: string;
        constructor(_loader: unknown, config: { key: string }) { this.key = config.key; }
        addToCache() {}
    }
    return { default: {
        Core: { Events: { DESTROY: 'destroy' } }, Scenes: { Events: { SHUTDOWN: 'shutdown' } },
        Renderer: { Events: { LOSE_WEBGL: 'losewebgl', RESTORE_WEBGL: 'restorewebgl' } },
        Loader: { Events: { COMPLETE: 'complete' }, FileTypes: { ImageFile, SpriteSheetFile: ImageFile } },
    } };
});
import { assetPreparation } from '../AssetPreparation';

let destroy: () => void;
beforeEach(() => {
    vi.useFakeTimers(); state.starts = 0; state.prioritize.mockClear();
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
    vi.stubGlobal('window', new EventTarget());
});
afterEach(() => { destroy?.(); vi.unstubAllGlobals(); vi.useRealTimers(); });

function fixture(renderer?: { contextLost: boolean; on: (event: string, callback: () => void) => void; off: () => void }, nearCamp?: boolean) {
    const events = { once: (_name: string, callback: () => void, context: unknown) => {
        destroy = () => callback.call(context);
    } };
    const loaded = new Set(['menu']);
    let busy = false;
    const load = { isLoading: () => busy, addFile: vi.fn(), start: vi.fn(), once: vi.fn(), off: vi.fn() };
    const keys: Record<string, string[]> = { MenuScene: ['menu'], TownScene: ['room'], BattleScene: ['motion'] };
    if (nearCamp !== undefined) keys.ForestCampScene = ['camp-pot', 'camp-tent', 'camp-hearth'];
    const scene = {
        data: { get: (name: string) => name === 'prepareForestCamp' && nearCamp },
        sys: { settings: { key: 'MenuScene' }, isActive: () => true }, events: { once: vi.fn(), off: vi.fn() }, load,
        cache: { json: { get: () => ({ images: { room: 'room.webp', 'camp-pot': 'pot.webp', 'camp-tent': 'tent.webp' },
            spritesheets: { motion: { path: 'motion.webp', frameWidth: 32, frameHeight: 32 },
                'camp-hearth': { path: 'fire.webp', frameWidth: 188, frameHeight: 192 } } }) } },
        sceneAssets: { getSceneTextureKeys: (key: string) => new Set(keys[key]),
            getScenesTextureKeys: (names: string[]) => Object.fromEntries(names.map(name => [name, keys[name] ?? []])) },
        textures: { exists: (key: string) => loaded.has(key) },
    };
    const game = { events, renderer, scene: { keys: { MenuScene: scene, TownScene: {}, BattleScene: {},
        ...(nearCamp !== undefined ? { ForestCampScene: {} } : {}) } },
        textures: { ...scene.textures, getTextureKeys: () => [...loaded] }, canvas: { dataset: {} } };
    const preparation = assetPreparation(game as any);
    preparation.ready(scene as any);
    return { preparation, load, loaded, setBusy: (value: boolean) => { busy = value; } };
}

describe('gradual image preparation', () => {
    it('starts in the ready menu before the first gesture', () => {
        fixture(); expect(state.starts).toBe(1);
    });
    it('schedules the large camp animation separately and batches its small props on approach', async () => {
        const { load, loaded } = fixture(undefined, true);
        expect(state.prioritize.mock.calls[0][0].slice(0, 4))
            .toEqual(['/menu.webp', '/fire.webp', '/tent.webp', '/pot.webp']);
        for (const url of ['/room.webp', '/pot.webp', '/tent.webp', '/fire.webp']) state.notify!(url);
        await vi.advanceTimersByTimeAsync(20);
        expect(load.addFile.mock.calls.map(([file]) => file.key)).toEqual(['camp-hearth']);
        loaded.add('camp-hearth');
        load.once.mock.calls[0][1]();
        await vi.advanceTimersByTimeAsync(20);
        expect(load.addFile.mock.calls.map(([file]) => file.key)).toEqual(['camp-hearth', 'camp-tent', 'camp-pot']);
        expect(load.start).toHaveBeenCalledTimes(2);
    });
    it('keeps the camp animation out of the texture cache elsewhere', async () => {
        const { load } = fixture(undefined, false);
        state.notify!('/fire.webp');
        await vi.advanceTimersByTimeAsync(200);
        expect(load.addFile).not.toHaveBeenCalled();
    });
    it('keeps unused forms in the offline tail behind visible art and voice guidance', () => {
        fixture();
        expect(state.prioritize).toHaveBeenCalledWith([
            '/menu.webp', '/room.webp', '/guide.mp3', '/motion.webp', '/hidden.webp',
        ]);
    });
    it('does not replan on first touch or resume downloads during foreground preload', () => {
        const { preparation } = fixture();
        document.dispatchEvent(new Event('pointerdown'));
        preparation.entering('TownScene');
        document.dispatchEvent(new Event('visibilitychange'));
        expect(state.prioritize).toHaveBeenCalledOnce();
        expect(state.starts).toBe(1);
    });
    it('caches future animation bytes without decoding their sheet in the current town', async () => {
        const { load } = fixture();
        state.notify!('/motion.webp');
        await vi.advanceTimersByTimeAsync(100);
        expect(load.addFile).not.toHaveBeenCalled();
    });
    it('decodes downloaded room art while other files keep finishing', async () => {
        const { load } = fixture();
        state.notify!('/room.webp');
        for (let i = 0; i < 4; i++) {
            await vi.advanceTimersByTimeAsync(20);
            state.notify!(`/other-${i}.webp`);
        }
        expect(load.addFile).toHaveBeenCalledOnce();
        expect(load.addFile.mock.calls[0][0].key).toBe('room');
    });
    it('resumes after an audio/foreground loader finishes without needing another download', async () => {
        const { load, setBusy } = fixture();
        setBusy(true); state.notify!('/room.webp');
        await vi.advanceTimersByTimeAsync(100);
        expect(load.addFile).not.toHaveBeenCalled();
        setBusy(false);
        await vi.advanceTimersByTimeAsync(90);
        expect(load.addFile).toHaveBeenCalledOnce();
    });
    it('waits for WebGL restoration before preparing another image', async () => {
        const listeners = new Map<string, () => void>();
        const renderer = { contextLost: false, on: (event: string, callback: () => void) => { listeners.set(event, callback); }, off: vi.fn() };
        const { load } = fixture(renderer);
        renderer.contextLost = true; listeners.get('losewebgl')!();
        state.notify!('/room.webp');
        await vi.advanceTimersByTimeAsync(100);
        expect(load.addFile).not.toHaveBeenCalled();
        renderer.contextLost = false; listeners.get('restorewebgl')!();
        await vi.advanceTimersByTimeAsync(90);
        expect(load.addFile).toHaveBeenCalledOnce();
    });
});
