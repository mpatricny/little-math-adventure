import { test, expect, openSeededGame } from '../arena/helpers/arena-harness';
import { mkdir } from 'node:fs/promises';
import type { Page } from 'playwright/test';

const directory = 'artifacts/underwater/living-backdrop';
// Headless Chromium only offers WebGL through the software rasteriser.
test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });
const profile = {
    storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true },
    underwaterProgress: { schemaVersion: 1, active: true, introSeen: true, roomId: 'sp_lake_heart', entryId: 'gate',
        visitedRooms: ['sp_bell_hub'], defeatedEncounters: ['silverpond-depth-watch', 'silverpond-grotto-keeper'], openedChests: [],
        bellNotes: 3, puzzleAttempts: 3, restoredMechanisms: ['shrine-memory', 'chamber-routes', 'grotto-light'] },
};

const roomReady = (page: Page) => page.waitForFunction(() => {
    const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
    return s.scene.isActive() && s.roomId === 'sp_lake_heart' && s.party.length && !s.transitioning && !s.revealing;
});

async function openLakeHeart(page: Page) {
    // openSeededGame installs all API/dev-save/diagnostic mocks before navigation.
    await openSeededGame(page, false, {}, {}, profile);
    await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'); });
}

const backdrop = (page: Page) => page.evaluate(() => {
    const game = (globalThis as any).__LITTLE_MATH_GAME__, scene = game.scene.keys.UnderwaterRoomScene, fx = scene.livingBackdrop;
    return {
        renderer: game.renderer.type as number, living: Boolean(fx), shader: Boolean(fx?.shader?.visible),
        painting: scene.builder.get('background').visible as boolean,
        bubbles: (fx?.bubbles.length ?? 0) as number, motes: (fx?.motes.length ?? 0) as number,
        legacyBubbles: scene.children.list.filter((o: any) => o.type === 'Arc').length as number,
        sway: (fx?.shader?.uniforms.uPhase.value.x ?? null) as number | null,
        risen: (fx?.bubbles ?? []).map((b: any) => Math.round(b.image.y)) as number[],
    };
});

test('the lake heart painting sways, shimmers and bubbles in WebGL', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    await openLakeHeart(page);
    // Read the backdrop the moment it exists: the software rasteriser used here is slow enough
    // that the frame-rate guard returns to the painted still a few seconds later.
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.livingBackdrop);
    const first = await backdrop(page);
    expect(first.renderer).toBe(2);
    // The shader replaces the still image; the vents and motes come from the authored profile.
    expect(first).toMatchObject({ living: true, shader: true, painting: false, bubbles: 89, motes: 95, legacyBubbles: 0 });
    await roomReady(page);
    const before = await page.screenshot({ path: `${directory}/webgl-0.png` });
    await page.waitForTimeout(1500);
    const after = await page.screenshot({ path: `${directory}/webgl-1.png` });
    const second = await backdrop(page);
    expect(second.shader).toBe(!second.painting);
    expect(second.sway).not.toBe(first.sway);
    expect(second.risen).not.toEqual(first.risen);
    expect(before.equals(after)).toBe(false);
    // Bubbles belong to the backdrop: tapping open floor still moves the party.
    const partyX = () => page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party[0].x as number);
    const start = await partyX();
    const box = (await page.locator('canvas').boundingBox())!;
    await page.touchscreen.tap(box.x + 620 / 1280 * box.width, box.y + 640 / 720 * box.height);
    await expect.poll(partyX).toBeGreaterThan(start + 100);
});

test('Canvas keeps the painted still and a lighter set of bubbles', async ({ page }) => {
    await mkdir(directory, { recursive: true });
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: any[]) {
            return kind.includes('webgl') ? null : original.call(this, kind as any, ...args);
        } as typeof original;
    });
    await openLakeHeart(page);
    await roomReady(page);
    const state = await backdrop(page);
    expect(state.renderer).toBe(1);
    expect(state).toMatchObject({ living: true, shader: false, painting: true, motes: 0, legacyBubbles: 0 });
    expect(state.bubbles).toBeGreaterThan(8);
    expect(state.bubbles).toBeLessThan(45);
    await page.waitForTimeout(600);
    expect((await backdrop(page)).risen).not.toEqual(state.risen);
    await page.screenshot({ path: `${directory}/canvas.png` });
});

test('reduced motion keeps the original calm room', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openLakeHeart(page);
    await roomReady(page);
    expect(await backdrop(page)).toMatchObject({ living: false, shader: false, painting: true, bubbles: 0, legacyBubbles: 0 });
});
