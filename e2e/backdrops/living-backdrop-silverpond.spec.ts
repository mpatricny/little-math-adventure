import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { test, expect, openSeededGame } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';

// Frontend-only review: the shared harness intercepts account, API and dev-save traffic.
// No database migration or real player save is needed.
test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] } });
const directory = 'artifacts/silverpond/atmosphere-v1';
async function openTown(page: Page) {
    await mkdir(directory, { recursive: true });
    await openSeededGame(page, false, {}, {}, { storyProgress: { hasCompletedIntro: true,
        hasUnlockedSilverpond: true, hasSeenSilverpondQuest: true, hasInstalledForestCrystal: true } });
    await page.evaluate(() => {
        const g = (window as any).__LITTLE_MATH_GAME__;
        g.scene.keys.SilverpondTownMockScene.events.once('create', () => {
            (window as any).__TOWN_SHADER_CREATED__ = !!g.scene.keys.SilverpondTownMockScene.atmosphere?.backdrop?.shader;
        });
        g.scene.keys.MenuScene.scene.start('SilverpondTownMockScene');
    });
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene;
        return s.scene.isActive() && s.atmosphere && s.player;
    });
}
const state = (page: Page) => page.evaluate(() => {
    const g = (window as any).__LITTLE_MATH_GAME__, s = g.scene.keys.SilverpondTownMockScene, a = s.atmosphere;
    return { renderer: g.renderer.type, shaderCreated: (window as any).__TOWN_SHADER_CREATED__, shader: !!a.backdrop?.shader,
        particles: a.backdrop?.particles.length ?? 0, angle: a.wheel.rotation, elapsed: a.backdrop?.elapsed,
        interactiveParticles: a.backdrop?.particles.filter((p: any) => p.image.input).length ?? 0,
        wheelCount: s.children.list.flatMap((o: any) => o.list ?? [o]).filter((o: any) => o.name === 'silverpondWaterWheel').length,
        positions: a.backdrop?.particles.map((p: any) => [p.image.x, p.image.y]) };
});

test('Silverpond integrates its atmosphere, pauses without jumping and keeps the shop entrance usable', async ({ page }) => {
    await openTown(page);
    expect(await state(page)).toMatchObject({ renderer: 2, shaderCreated: true, particles: 36, interactiveParticles: 0, wheelCount: 1 });
    await page.evaluate(() => { (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene.scene.pause(); });
    const first = await state(page);
    await page.waitForTimeout(500);
    expect(await state(page)).toEqual(first);
    const resumed = await page.evaluate(() => new Promise<number>(resolve => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene;
        const before = s.atmosphere.backdrop.elapsed;
        s.events.once('update', () => resolve(s.atmosphere.backdrop.elapsed - before));
        s.scene.resume();
    }));
    expect(resumed).toBeGreaterThan(0); expect(resumed).toBeLessThanOrEqual(.251);
    await page.screenshot({ path: `${directory}/game-desktop.png` });
    for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene;
            (window as any).__OLD_ATMOSPHERE__ = s.atmosphere; s.scene.restart();
        });
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene.atmosphere !== (window as any).__OLD_ATMOSPHERE__);
        expect((await state(page)).wheelCount).toBe(1);
    }
    const host = await page.evaluate(() => {
        const h = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene.sceneBuilder.get('shopDoorHost');
        return { x: h.x, y: h.y };
    });
    const canvas = (await page.locator('#game-container canvas').boundingBox())!;
    await page.mouse.click(canvas.x + host.x * canvas.width / 1280, canvas.y + host.y * canvas.height / 720);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.isActive('SilverpondShopMockScene'));
});

test('Canvas keeps a moving water wheel and lighter smoke; reduced motion holds the town still', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: any[]) {
            return /webgl/.test(kind) ? null : (get as any).call(this, kind, ...args);
        } as typeof get;
    });
    await openTown(page);
    const first = await state(page);
    expect(first).toMatchObject({ renderer: 1, shader: false, wheelCount: 1 });
    expect(first.particles).toBeGreaterThan(0); expect(first.particles).toBeLessThan(36);
    await page.waitForTimeout(350); expect((await state(page)).angle).not.toBe(first.angle);
    await page.screenshot({ path: `${directory}/game-tablet-canvas.png` });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => { (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene.scene.restart(); });
    await page.waitForFunction(() => !(window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondTownMockScene.atmosphere.backdrop);
    const still = await state(page);
    expect(still).toMatchObject({ particles: 0, angle: 0, wheelCount: 1 });
    await page.waitForTimeout(300); expect((await state(page)).angle).toBe(0);
});

test('only water and fire move when all other effects are isolated away', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto('/docs/design-drafts/silverpond-atmosphere-v1/');
    await page.waitForFunction(() => !!(window as any).__SILVERPOND_PREVIEW__?.scene.atmosphere.backdrop.shader);
    const frame = async (time: number) => {
        await page.evaluate(time => {
            const { game, scene } = (window as any).__SILVERPOND_PREVIEW__, fx = scene.atmosphere.backdrop;
            scene.scene.pause(); fx.particles.forEach((p: any) => p.image.setVisible(false));
            fx.elapsed = time; fx.windowStart = game.loop.time / 1000; fx.update(0, 0);
            const u = fx.shader.uniforms;
            u.uSwayMap.value.x = 0; u.uSky.value.x = 0; u.uDapple.value = 0;
            u.uGlowGain.value.x = u.uGlowGain.value.y = 0;
            for (const name of ['uGlow0Color', 'uGlow1Color']) Object.assign(u[name].value, { x: 0, y: 0, z: 0, w: 0 });
        }, time);
        return sharp(await page.locator('#stage canvas').screenshot()).removeAlpha().raw().toBuffer();
    };
    const before = await frame(0), after = await frame(.8);
    const difference = (x: number, y: number, width: number, height: number) => {
        let total = 0;
        for (let row = y; row < y + height; row++) for (let col = x; col < x + width; col++)
            for (let c = 0; c < 3; c++) total += Math.abs(before[(row * 1280 + col) * 3 + c] - after[(row * 1280 + col) * 3 + c]);
        return total / (width * height * 3);
    };
    expect(difference(780, 650, 200, 55), 'harbour surface').toBeGreaterThan(3);
    expect(difference(1144, 330, 50, 90), 'water gate').toBeGreaterThan(3);
    expect(difference(916, 427, 28, 22), 'forge fire').toBeGreaterThan(3);
    expect(difference(900, 520, 80, 20), 'dry paving').toBe(0);
    expect(difference(1110, 610, 30, 20), 'wooden dock').toBe(0);
});
