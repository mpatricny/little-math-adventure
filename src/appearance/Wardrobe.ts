import type Phaser from 'phaser';
import type { ScenesFile } from '../types/scenes';
import { fitWardrobe, type WardrobeLayout } from './WardrobeLayout';
import { SceneBuilder } from '../systems/SceneBuilder';
import { previewPlayer, applyOutfit, type CharacterDraft } from './CharacterDraft';

// One editor layout for both new and existing profiles. Empty scene hosts
// position the embedded controls, then release them without leaving invisible
// containers each time the same profile is reopened.
function wardrobeLayout(scene: Phaser.Scene): WardrobeLayout {
    const builder = new SceneBuilder(scene);
    builder.buildScene('WardrobeLayout');
    const config = (scene.cache.json.get('scenes') as ScenesFile).scenes.WardrobeLayout;
    return Object.fromEntries((config.ui ?? []).map(({ id }) => {
        const node = builder.get<Phaser.GameObjects.Container>(id)!;
        const bounds = builder.getElementDef(id)!;
        const placement = { x: node.x, y: node.y, depth: node.depth, width: bounds.width!, height: bounds.height! };
        node.destroy();
        return [id, placement];
    }));
}

export function mountWardrobe(scene: Phaser.Scene, builder: SceneBuilder, draft: CharacterDraft,
    finish: (result?: CharacterDraft, returned?: CharacterDraft) => void): () => void {
    const host = builder.get<Phaser.GameObjects.Container>('wardrobeHost');
    const layout = builder.getElementDef('wardrobeHost');
    const frame = document.createElement('iframe');
    frame.id = 'characterWardrobe';
    frame.title = 'Výběr postavy';
    frame.style.cssText = 'visibility:hidden;border:0;display:block;pointer-events:auto;background:#11142b';
    frame.width = String(layout?.width ?? 1280);
    frame.height = String(layout?.height ?? 720);
    let stopped = false, started = false;
    const editorLayout = wardrobeLayout(scene);
    const place = () => fitWardrobe(editorLayout, scene.game.canvas.getBoundingClientRect().width / scene.scale.width);
    let resizeFrame = 0;
    const resize = () => {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
            if (started && !stopped) frame.contentWindow?.postMessage({
                type: 'dvojice:resize', version: 1, positions: place(),
            }, location.origin);
        });
    };
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    const inputEnabled = scene.input.enabled;
    scene.input.enabled = false;

    const close = () => {
        if (stopped) return;
        stopped = true;
        cancelAnimationFrame(resizeFrame);
        window.removeEventListener('resize', resize);
        window.visualViewport?.removeEventListener('resize', resize);
        window.clearTimeout(timeout);
        window.removeEventListener('message', receive);
        window.removeEventListener('keydown', escape);
        scene.input.enabled = inputEnabled;
        display.destroy();
    };
    const resolve = (result?: CharacterDraft, returned?: CharacterDraft) => {
        if (stopped) return;
        close();
        finish(result, returned);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') resolve(); };
    const receive = (event: MessageEvent) => {
        if (!frame.contentWindow || event.source !== frame.contentWindow || event.origin !== location.origin ||
            event.data?.version !== 1) return;
        const { type, players } = event.data;
        if (type === 'dvojice:ready' && !started) {
            started = true;
            frame.contentWindow.postMessage({ type: 'dvojice:init', version: 1, players: [previewPlayer(draft)], positions: place() }, location.origin);
        } else if (started && type === 'dvojice:shown') {
            window.clearTimeout(timeout);
            frame.style.visibility = 'visible';
            frame.focus();
        } else if (started && type === 'dvojice:cancel') resolve(undefined, applyOutfit(draft, players));
        else if (started && type === 'dvojice:done') {
            const result = applyOutfit(draft, players);
            if (result) resolve(result);
        }
    };
    window.addEventListener('message', receive);
    window.addEventListener('keydown', escape);
    const timeout = window.setTimeout(() => resolve(), 15000);
    frame.addEventListener('error', () => resolve(), { once: true });
    // Same-origin local asset, cached for offline play and requested only at
    // this step. The draft is never interpolated into markup or a URL.
    void import('./art/wardrobe.html?raw').then(({ default: html }) => {
        if (!stopped) frame.srcdoc = html;
    }).catch(error => {
        console.warn('Wardrobe unavailable', error);
        resolve();
    });
    const display = scene.add.dom(host?.x ?? 640, host?.y ?? 360, frame).setDepth(host?.depth ?? 110);
    return close;
}
