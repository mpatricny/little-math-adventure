import { mkdir } from 'node:fs/promises';
import { test, expect, openSeededGame } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';
import sharp from 'sharp';

const directory = 'artifacts/underwater/bell-atmosphere';
// Frontend fixtures intercept all API and shared-save endpoints; no DB migration is required.
test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] } });
const player = {
    storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true },
    underwaterProgress: { schemaVersion: 1, active: true, introSeen: true, roomId: 'sp_bell_hub', entryId: 'shallows',
        visitedRooms: ['sp_bell_hub'], defeatedEncounters: [], openedChests: [], bellNotes: 0, puzzleAttempts: 0,
        restoredMechanisms: [], revealedPassages: [] },
};
const ready = (page: Page) => page.waitForFunction(() => {
    const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
    return s.scene.isActive() && s.roomId === 'sp_bell_hub' && s.bellMotion && s.party.length && !s.transitioning && !s.revealing;
});
async function openBell(page: Page) {
    await mkdir(directory, { recursive: true });
    await openSeededGame(page, false, {}, {}, player);
    await page.evaluate(() => {
        const game = (globalThis as any).__LITTLE_MATH_GAME__;
        // Check compilation at creation. SwiftShader may legitimately trigger the runtime's
        // low-FPS fallback during the longer room reveal; Metal is reviewed separately.
        game.scene.keys.UnderwaterRoomScene.events.once('create', () => {
            (globalThis as any).__BELL_INITIAL_SHADER__ = !!game.scene.keys.UnderwaterRoomScene.livingBackdrop?.shader;
        });
        game.scene.keys.MenuScene.scene.start('UnderwaterRoomScene');
    });
    await ready(page);
}
const state = (page: Page) => page.evaluate(() => {
    const game = (globalThis as any).__LITTLE_MATH_GAME__, s = game.scene.keys.UnderwaterRoomScene, fx = s.livingBackdrop;
    return { renderer: game.renderer.type, shader: !!fx?.shader, initialShader: (globalThis as any).__BELL_INITIAL_SHADER__, living: !!fx,
        bubbles: fx?.bubbles.length ?? 0, motes: fx?.motes.length ?? 0,
        elapsed: fx?.elapsed, positions: fx?.bubbles.map((b: any) => [b.image.x, b.image.y]),
        inputTargets: fx?.bubbles.filter((b: any) => !!b.image.input).length ?? 0,
        painting: s.builder.get('background').texture.key, plateVisible: s.builder.get('bellCleanPlateHost').visible,
        bellCount: s.children.list.filter((o: any) => o.texture?.key === 'underwater-bell-foreground-v4').length,
        composites: Object.keys(game.textures.list).filter(key => key.startsWith('underwater-backdrop-composite-')).length,
        currents: fx?.flows.map((flow: any) => flow.active),
    };
});

test('bell backdrop pauses without jumping, keeps one bell and releases compositions on restart', async ({ page }) => {
    await openBell(page);
    const initial = await state(page);
    expect(initial).toMatchObject({ renderer: 2, initialShader: true, living: true, bubbles: 62, motes: 72, inputTargets: 0, plateVisible: false, bellCount: 1, composites: 1, currents: [false, false, true] });
    expect(initial.painting).toMatch(/^underwater-backdrop-composite-/);
    await page.screenshot({ path: `${directory}/game-desktop-closed.png` });
    await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.scene.pause());
    const stopped = await state(page);
    await page.waitForTimeout(400);
    expect((await state(page)).positions).toEqual(stopped.positions);
    expect((await state(page)).elapsed).toEqual(stopped.elapsed);
    // Sample the first resumed frame inside the browser. Node/browser round trips can take
    // several frames on software WebGL and must not be mistaken for a pause-time jump.
    const resumed = await page.evaluate(() => new Promise<{ advance: number; moved: boolean }>(resolve => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const before = s.livingBackdrop.elapsed, y = s.livingBackdrop.bubbles[0].image.y;
        s.events.once('update', () => resolve({ advance: s.livingBackdrop.elapsed - before, moved: s.livingBackdrop.bubbles[0].image.y !== y }));
        s.scene.resume();
    }));
    expect(resumed.advance).toBeGreaterThan(0);
    expect(resumed.advance).toBeLessThanOrEqual(.251);
    expect(resumed.moved).toBe(true);
    for (let i = 0; i < 3; i++) {
        await page.evaluate(() => {
            const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            (globalThis as any).__previousBackdrop = s.livingBackdrop;
            s.scene.restart({ roomId: 'sp_bell_hub', entryId: 'shallows' });
        });
        await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.livingBackdrop !== (globalThis as any).__previousBackdrop);
        await ready(page);
        expect(await state(page)).toMatchObject({ composites: 1, bellCount: 1, plateVisible: false });
    }
    // The atmosphere remains behind the existing illustrated puzzle and does not eat input.
    const marker = await page.evaluate(() => {
        const h = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.builder.get('bellMarkerHost');
        return { x: h.x, y: h.y };
    });
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(canvas.x + marker.x * canvas.width / 1280, canvas.y + marker.y * canvas.height / 720);
    await page.waitForFunction(() => !!(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.bellPuzzle);
    await page.screenshot({ path: `${directory}/game-desktop-puzzle.png` });
    await page.evaluate(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        s.closePuzzle();
        const progress = s.progress();
        progress.bellNotes = 3;
        progress.restoredMechanisms = ['shrine-memory', 'chamber-routes'];
        progress.litHubSeals = ['shell', 'current'];
        progress.revealedPassages = s.room.exits.map((exit: any) => `sp_bell_hub:${exit.id}`);
        s.refreshHotspots();
    });
    expect((await state(page)).currents).toEqual([true, true, true]);
    await page.evaluate(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        (globalThis as any).__previousBackdrop = s.livingBackdrop;
        s.scene.restart({ roomId: 'sp_bell_hub', entryId: 'shallows' });
    });
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.livingBackdrop !== (globalThis as any).__previousBackdrop);
    await ready(page);
    await page.screenshot({ path: `${directory}/game-desktop-open.png` });
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.screenshot({ path: `${directory}/game-tablet-webgl.png` });
    await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.scene.start('MenuScene'); });
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.isActive('MenuScene'));
    expect(await page.evaluate(() => Object.keys((globalThis as any).__LITTLE_MATH_GAME__.textures.list).filter(k => k.startsWith('underwater-backdrop-composite-')))).toEqual([]);
});

test('tablet Canvas uses the same clean composition and fewer moving bubbles', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: any[]) {
            return kind.includes('webgl') ? null : original.call(this, kind as any, ...args);
        } as typeof original;
    });
    await openBell(page);
    const initial = await state(page);
    expect(initial).toMatchObject({ renderer: 1, shader: false, bubbles: 25, motes: 0, plateVisible: false, composites: 1, bellCount: 1 });
    await page.waitForTimeout(300);
    expect((await state(page)).positions).not.toEqual(initial.positions);
    await page.screenshot({ path: `${directory}/game-tablet-canvas.png` });
});

test('reduced motion keeps the cleaned still, a stationary bell and no ambient bubbles', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openBell(page);
    expect(await state(page)).toMatchObject({ living: false, shader: false, bubbles: 0, motes: 0, composites: 0, bellCount: 1 });
    const angles = await page.evaluate(async () => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const first = s.bellMotion.art.angle;
        await new Promise(resolve => setTimeout(resolve, 300));
        return [first, s.bellMotion.art.angle];
    });
    expect(angles).toEqual([0, 0]);
});

test('painted spring and channel water visibly move while the surrounding masonry stays fixed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    // Same production renderer in a save-free scene. Isolate water from every other effect:
    // a changing light, bell or particle cannot make this regression pass accidentally.
    await page.goto('/docs/design-drafts/underwater-bell-atmosphere-v1/');
    await page.waitForFunction(() => !!(globalThis as any).__BELL_PREVIEW__?.scene?.backdrop?.shader);
    const frame = async (time: number) => {
        await page.evaluate(time => {
            const { game, scene } = (globalThis as any).__BELL_PREVIEW__, fx = scene.backdrop;
            scene.scene.pause();
            fx.setArrivalFlow('shrine_return', false); fx.setArrivalFlow('chamber_return', false);
            [...fx.bubbles, ...fx.motes].forEach((p: any) => p.image.setVisible(false));
            fx.elapsed = time; fx.windowStart = game.loop.time / 1000; fx.update(0, 0);
            Object.assign(fx.shader.uniforms.uStrength.value, { x: 0, y: 0, z: 0, w: 0 });
            fx.shader.uniforms.uAtmosphere.value.z = 0;
        }, time);
        return sharp(await page.locator('#stage canvas').screenshot()).removeAlpha().raw().toBuffer();
    };
    const before = await frame(0), after = await frame(.7);
    const difference = (x: number, y: number, width: number, height: number) => {
        let total = 0;
        for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) {
            const index = (row * 1280 + column) * 3;
            for (let channel = 0; channel < 3; channel++) total += Math.abs(before[index + channel] - after[index + channel]);
        }
        return total / (width * height * 3);
    };
    expect(difference(95, 540, 52, 18), 'left channel RGB change').toBeGreaterThan(5);
    expect(difference(1162, 536, 28, 20), 'right channel RGB change').toBeGreaterThan(5);
    expect(difference(888, 464, 13, 30), 'healing spring RGB change').toBeGreaterThan(5);
    expect(difference(530, 275, 40, 60), 'rigid masonry RGB change').toBe(0);
});

test('sunshaft changes position rather than only brightening a fixed painted stripe', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto('/docs/design-drafts/underwater-bell-atmosphere-v1/');
    await page.waitForFunction(() => !!(globalThis as any).__BELL_PREVIEW__?.scene?.backdrop?.shader);
    const frame = async (time: number, beam: boolean) => {
        await page.evaluate(({ time, beam }) => {
            const { game, scene } = (globalThis as any).__BELL_PREVIEW__, fx = scene.backdrop;
            scene.scene.pause();
            [...fx.bubbles, ...fx.motes].forEach((p: any) => p.image.setVisible(false));
            fx.elapsed = time; fx.windowStart = game.loop.time / 1000; fx.update(0, 0);
            const u = fx.shader.uniforms;
            Object.assign(u.uStrength.value, { x: 0, y: 0, z: 0, w: 0 });
            u.uAtmosphere.value.z = 0;
            for (let i = 0; i < 3; i++) u[`uFlow${i}`].value.w = 0;
            // Keep the clean plate, and isolate one shaft so brightness, dapple, plants,
            // bubbles or neighbouring rays cannot masquerade as lateral motion.
            u.uSunBeams.value = fx.profile.sunShafts.beams.flatMap((shape: number[], index: number) =>
                beam && index === 2 ? shape : [0, 0, 1, 0]);
        }, { time, beam });
        return sharp(await page.locator('#stage canvas').screenshot()).removeAlpha().raw().toBuffer();
    };
    const clean = await frame(0, false), first = await frame(0, true), later = await frame(4.4, true);
    const center = (pixels: Buffer) => {
        let weight = 0, sum = 0;
        for (let y = 100; y < 130; y++) for (let x = 200; x < 340; x++) {
            const i = (y * 1280 + x) * 3;
            const addedLight = Math.max(0, pixels[i] - clean[i]);
            weight += addedLight; sum += x * addedLight;
        }
        expect(weight).toBeGreaterThan(10_000);
        return sum / weight;
    };
    expect(Math.abs(center(first) - center(later)), 'visible ray displacement in artwork pixels').toBeGreaterThan(12);
    for (let y = 250; y < 330; y++) for (let x = 535; x < 575; x++) {
        const i = (y * 1280 + x) * 3;
        expect(later.subarray(i, i + 3), 'masonry stays fixed under isolated ray motion').toEqual(first.subarray(i, i + 3));
    }
});
