import { test, expect, openSeededGame } from '../arena/helpers/arena-harness';
import encounters from '../../public/assets/data/encounters.json';
import enemies from '../../public/assets/data/enemies.json';
import catalog from '../../src/ui/paths/rescues.json';

const groups: Record<string, number[]> = catalog.groups;
const scenarios = [
    ...[...enemies.map(e => e.id), 'pet_porcupine', 'pet_porcupine2'].map(id => ({
        returnScene: id.startsWith('silverpond_') ? 'UnderwaterRoomScene' :
            id === 'slime_tutorial' ? 'CrashSiteScene' : id === 'giant_mushroom' ? 'ForestRiddleScene' : 'ForestRoomScene',
        keys: [id], ids: groups[id],
    })),
    ...Object.keys(groups).filter(key => /^[A-Z]/.test(key)).map(mountainRoom => ({
        returnScene: 'MountainRoomScene', mountainRoom, keys: groups[mountainRoom].map(() => 'slime_green'),
        ids: groups[mountainRoom],
    })),
    ...Object.values(encounters.scenes.ArenaScene.arenas).flatMap(arena => arena.waves.map(wave => ({
        returnScene: 'ArenaScene', arenaCity: arena.cityId, arenaWave: wave.index,
        keys: wave.enemies.map(enemy => enemy.enemyId), ids: wave.enemies.flatMap(enemy => groups[enemy.enemyId]),
    }))),
    { returnScene: 'MiningBoard', keys: [], ids: [] as number[] },
];

test('the game draws every rescued guest, including each member of each water wave', async ({ page }) => {
    test.setTimeout(150000);
    const warnings: string[] = [];
    page.on('console', message => {
        if (/Rescue art unavailable|Victory painting unavailable/.test(message.text())) warnings.push(message.text());
    });
    page.on('request', request => {
        if (request.url().includes('/docs/design-drafts/')) warnings.push(request.url());
    });
    await openSeededGame(page, false, {}, {}, {}, {}, '/?renderer=canvas');
    const report = await page.evaluate(async cases => {
        const { PathSurface } = await import('/src/ui/paths/PathSurface.ts');
        const { sharedResult } = await import('/src/ui/paths/SharedResult.ts');
        const { SaveSystem } = await import('/src/systems/SaveSystem.ts');
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene;
        const players = [SaveSystem.getProfileIdentity(SaveSystem.readSnapshot(0).player, 0)];
        const panel = new PathSurface(scene);
        const canvas = panel.texture.canvas;
        const cx = canvas.getContext('2d');
        const blank = new Map<string, ImageData>();
        const visible = new Set<number>();
        const sample = () => cx.getImageData(640, 350, 520, 265);
        const failures: string[] = [];
        let water = 0;
        for (const { keys, ids, ...location } of cases) {
            panel.clear();
            const foes = keys.map(id => ({ id, name: id, spriteKey: id }));
            const data = { ...location, foes, players, returnData: {}, ownerSlots: [0], crystalDrops: [], goldReward: 0 };
            const name = JSON.stringify(location) + ' ' + keys.join(',');
            if (!await sharedResult(panel, data, {}, 0)) throw new Error('Failed to paint ' + name);
            const art = panel.root.getData('art');
            if (JSON.stringify(panel.root.getData('rescued')) !== JSON.stringify(ids)) failures.push(name + ' wrong order');
            if (!ids.length) {
                if (art !== '10e-tezba') failures.push(name);
                continue;
            }
            if (art === '10c-pod-hladinou' || art === '10h-vodni-arena') water++;
            // Compare the same animation instant with and without actors. A loaded
            // file, a nonempty texture or the bright scenery alone must not pass.
            panel.draw(1.65);
            const pixels = sample().data;
            if (!blank.has(art)) {
                if (!await panel.paint(art, [])) throw new Error(art);
                panel.draw(1.65);
                blank.set(art, sample());
            }
            const back = blank.get(art)!.data;
            ids.forEach((id, i) => {
                const mid = art === '10g-lod' ? .616 : .665;
                const x = Math.round((mid + (i - (ids.length - 1) / 2) * (ids.length === 2 ? .124 : .092)) * canvas.width) - 640;
                let changed = 0;
                for (let y = 16; y < 220; y++) for (let col = x - 48; col < x + 48; col++) {
                    const p = (y * 520 + col) * 4;
                    if (Math.abs(pixels[p] - back[p]) + Math.abs(pixels[p + 1] - back[p + 1])
                        + Math.abs(pixels[p + 2] - back[p + 2]) > 130) changed++;
                }
                if (changed < 600) failures.push(name + ' missing #' + id + ' (' + changed + ' pixels)');
                else visible.add(id);
            });
        }
        panel.destroy();
        return { failures, water, visible: visible.size, leaked: scene.textures.getTextureKeys().filter((k: string) => k.startsWith('paths-')) };
    }, scenarios);
    expect(warnings).toEqual([]);
    expect(report.failures).toEqual([]);
    expect(report.visible).toEqual(Object.keys(catalog.styles).length);
    expect(report.water).toBe(30);
    expect(report.leaked).toEqual([]);
});
