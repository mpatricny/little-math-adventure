import { activateCoopSession, test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import { tap, tapRoomHost } from '../underwater/hands-on-helpers';
import { lightSolutions, underwaterLightChallenge } from '../../src/systems/UnderwaterLightPuzzle';
import type { Page } from 'playwright/test';

const key = 'sp_glow_grotto:grotto-light';
const storyProgress = { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true };
const grotto = { schemaVersion: 1, active: true, introSeen: true, roomId: 'sp_glow_grotto', entryId: 'canal',
    visitedRooms: [], openedChests: [], bellNotes: 3, puzzleAttempts: 3, defeatedEncounters: ['silverpond-grotto-keeper'] };

function alignedLegacyLight() {
    const profile = { band: 'A', max: 5, subtraction: false, crossing: false, tier: 1 } as const;
    const payload = underwaterLightChallenge(profile, () => 0);
    return { version: 1, family: 'light', profile, payload, startedAt: Date.now(),
        firstCorrect: false, completed: false, assisted: false, state: { turns: lightSolutions(payload)[0], assisted: false } };
}

async function enterGrotto(page: Page) {
    await page.evaluate(() => {
        (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene');
    });
    await page.waitForFunction(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s?.scene.isActive() && s.party.length && !s.transitioning && !s.revealing;
    });
}

async function openLight(page: Page) {
    await enterGrotto(page);
    await tapRoomHost(page, 'mechanismHost');
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.lightPuzzle);
}

async function preserveReload(page: Page) {
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await page.reload();
    await waitForScene(page, 'MenuScene');
}

async function forceTabletCanvas(page: Page) {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: any[]) {
            return kind.includes('webgl') ? null : (original as any).call(this, kind, ...args);
        } as typeof original;
    });
}

async function muteGame(page: Page) {
    await page.evaluate(async () => {
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        for (const channel of ['music', 'voice', 'effects'] as const) gameAudio().setVolume(channel, 0);
    });
}

async function hideModalWords(page: Page) {
    await page.evaluate(() => {
        const game = (globalThis as any).__LITTLE_MATH_GAME__;
        const modal = game.scene.keys.UnderwaterRoomScene.ui.modal;
        const hide = (objects: any[]) => objects.forEach(object => {
            if (typeof object.text === 'string') object.setVisible(false);
            if (Array.isArray(object.list)) hide(object.list);
        });
        hide(modal.list);
    });
}

async function waitForResult(page: Page) {
    await page.waitForFunction(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const result = scene.ui.modal?.getByName('lightResult');
        return result?.getByName('lightResultCheck')?.alpha === 1 && !result.getByName('lightBlessingWaveMotion');
    });
}

async function blockLightRewardWrite(page: Page, slot: number) {
    await page.evaluate(slot => {
        const fixture = { blocked: true, failures: 0 };
        (window as any).lightStorageFixture = fixture;
        const message = 'Isolated light reward quota failure';
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            if (fixture.blocked && key === `littleMathAdventure_slot_${slot}` && value.includes('"lightReceipt":"blessing"')) {
                throw new DOMException(message, 'QuotaExceededError');
            }
            write.call(this, key, value);
        };
        const report = console.error;
        console.error = (...args) => {
            if (args[0] === '[SaveSystem] Failed to save:' && args[1]?.message === message) fixture.failures++;
            else report(...args);
        };
    }, slot);
}

async function expectSaveRetry(page: Page) {
    await page.waitForFunction(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return scene.ui.modal?.getByName('lightSaveRetry')?.input?.enabled && !scene.revealing;
    });
    expect(await page.evaluate(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return { error: Boolean(scene.ui.modal.getByName('lightSaveError')),
            success: Boolean(scene.ui.modal.getByName('lightResult')),
            continue: Boolean(scene.ui.modal.getByName('lightRunHost')?.input?.enabled),
            failures: (window as any).lightStorageFixture.failures };
    })).toMatchObject({ error: true, success: false, continue: false, failures: 1 });
}

async function savedLight(page: Page) {
    return page.evaluate(key => {
        const save = JSON.parse(localStorage.getItem('littleMathAdventure_slot_0') ?? '{}').player;
        const progress = save.underwaterProgress;
        const puzzle = save.puzzleProgress.active[key];
        return { restored: progress.restoredMechanisms ?? [], mechanismAttempts: progress.mechanismAttempts?.['grotto-light']?.attempts ?? 0,
            receipt: puzzle?.state.lightReceipt ?? null, lastFirstCorrect: puzzle?.firstCorrect, completed: puzzle?.completed,
            attempts: save.puzzleProgress.results.light?.attempts.length ?? 0, mana: save.mana };
    }, key);
}

for (const canvas of [false, true]) test(`automatic blessing and one-tap return through reloads: ${canvas ? 'tablet Canvas' : 'desktop WebGL'}`, async ({ page }) => {
    const tier = canvas ? 3 : 1;
    if (canvas) await forceTabletCanvas(page);
    // A real pre-fix save: only two mirrors lie on the useful route; stale angles
    // and hint state must not leak into its replacement. This context owns its saves.
    const old = { version: 1, family: 'light', startedAt: 123, completed: false, assisted: true,
        profile: { band: 'A', max: 5, subtraction: false, crossing: false, tier },
        payload: { width: 8, height: 4, source: { x: 0, y: 2 }, target: { x: 8, y: 0 }, direction: { x: 1, y: 0 },
            mirrors: [{ x: 2, y: 2 }, { x: 2, y: 0 }, { x: 4, y: 4 }, { x: 6, y: 3 }],
            lamps: [{ x: 3, y: 0 }, { x: 5, y: 0 }], initial: [0, 0, 0, 0] },
        state: { turns: [3, 3, 3, 3], assisted: true, revealed: 2 } };
    await openSeededGame(page, false, {}, {}, {
        mana: 20,
        storyProgress,
        puzzleProgress: { version: 1, active: { [key]: old }, results: { light: { tier, attempts: [] } } },
        underwaterProgress: { ...grotto, restoredMechanisms: canvas ? ['grotto-light'] : [] },
    });
    await muteGame(page);
    await openLight(page);
    const prefix = `artifacts/puzzles/light-flow-${canvas ? 'tablet-canvas' : 'desktop-webgl'}`;
    const inspect = () => page.evaluate(async () => {
        const { lightSolutions, traceUnderwaterLight } = await import('/src/systems/UnderwaterLightPuzzle.ts');
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const p = s.lightPuzzle, c = p.challenge;
        const result = s.ui.modal.getByName('lightResult');
        const solution = lightSolutions(c)[0];
        return { c, solution, turns: [...p.turns], assisted: p.assisted, state: s.activePuzzle.state,
            renderer: (globalThis as any).__LITTLE_MATH_GAME__.renderer.type,
            minChanges: solution.filter((v: number, i: number) => v !== p.turns[i]).length,
            trace: traceUnderwaterLight(p.turns, c), completed: s.activePuzzle.completed, mana: s.player().mana,
            restored: s.progress().restoredMechanisms ?? [],
            targetAlpha: s.ui.modal.getByName('lightTargetHost').alpha,
            lamps: [0, 1].map(i => s.ui.modal.getByName(`lightLamp${i}`).alpha),
            continueEnabled: s.ui.modal.getByName('lightRunHost')?.input?.enabled ?? false,
            checkAlpha: result?.getByName('lightResultCheck')?.alpha,
            shieldTexture: result?.getByName('lightBlessingShield')?.texture.key,
            pearlAlpha: result?.getByName('lightBlessingPearl')?.alpha,
            waveAlpha: result?.getByName('lightBlessingWave')?.alpha,
            mirrors: p.mirrors.map((m: any) => ({ x: m.x, y: m.y })) };
    });
    const initial = await inspect();
    expect(initial.renderer).toBe(canvas ? 1 : 2);
    expect(initial.c.layoutVersion).toBe(2);
    expect(initial.minChanges).toBe(tier + 1);
    expect(initial.turns).toEqual(initial.c.initial);
    expect(initial.assisted).toBe(false);
    expect(initial.state.revealed).toBeUndefined();
    expect(initial.restored.includes('grotto-light')).toBe(canvas);
    expect(initial.continueEnabled).toBe(false);
    expect(initial.targetAlpha).toBeLessThan(1);
    await page.screenshot({ path: `${prefix}-normal.png` });

    const audit = async () => expect(await page.evaluate(async () => {
        const { auditUnderwaterLayout } = await import('/src/ui/UnderwaterTheme.ts');
        return auditUnderwaterLayout((globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene);
    })).toEqual([]);
    await audit();
    const box = (await page.locator('canvas').boundingBox())!;
    const mirror = initial.mirrors[0];
    await page.mouse.move(box.x + mirror.x / 1280 * box.width, box.y + mirror.y / 720 * box.height);
    await page.screenshot({ path: `${prefix}-hover.png` });
    await page.mouse.down(); await page.screenshot({ path: `${prefix}-pressed.png` });
    await page.mouse.move(box.x + box.width * .95, box.y + box.height * .95); await page.mouse.up();
    await page.screenshot({ path: `${prefix}-pointer-out.png` });
    expect((await inspect()).turns).toEqual(initial.turns);

    // Correct exactly one distinct mirror through real pointer events.
    const turnMirror = async (index: number) => {
        const current = await inspect(), allowed = current.c.allowedTurns;
        const clicks = (allowed.indexOf(current.solution[index]) - allowed.indexOf(current.turns[index]) + allowed.length) % allowed.length;
        for (let i = 0; i < clicks; i++) await tap(page, current.mirrors[index].x, current.mirrors[index].y);
    };
    const firstWrong = initial.turns.findIndex((turn: number, i: number) => turn !== initial.solution[i]);
    await turnMirror(firstWrong);
    expect((await inspect()).completed).toBe(false);
    expect((await inspect()).trace.solved).toBe(false);
    await audit(); await page.screenshot({ path: `${prefix}-one-mirror-still-wrong.png` });

    const saved = await inspect();
    await preserveReload(page);
    await openLight(page);
    expect((await inspect()).c).toEqual(saved.c);
    expect((await inspect()).turns).toEqual(saved.turns);
    if (!canvas) await page.evaluate(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const noteWaveMotion = () => {
            if (scene.ui.modal?.getByName('lightResult')?.getByName('lightBlessingWaveMotion')) {
                (window as any).sawBlessingWaveMotion = true;
                scene.events.off('update', noteWaveMotion);
            }
        };
        scene.events.on('update', noteWaveMotion);
    });

    for (let i = 0; i < initial.mirrors.length; i++) await turnMirror(i);
    const aligned = await inspect();
    expect(aligned.trace.solved).toBe(true);
    expect(aligned.c.mirrors.every((m: any) => aligned.trace.points.some((p: any) => p.x === m.x && p.y === m.y))).toBe(true);
    expect(aligned.continueEnabled).toBe(true);
    await waitForResult(page);
    await audit();
    await page.screenshot({ path: `${prefix}-solved.png` });
    const final = await inspect();
    expect(final.completed).toBe(true);
    expect(final.restored).toContain('grotto-light');
    expect(final.targetAlpha).toBe(1);
    expect(final.lamps).toEqual([1, 1]);
    expect(final.continueEnabled).toBe(true);
    expect(final.checkAlpha).toBe(1);
    if (canvas) expect(final.shieldTexture).toBeUndefined(); // Replay did not grant another blessing.
    else {
        expect(final).toMatchObject({ shieldTexture: 'combat-status-shield-v3', pearlAlpha: 1, waveAlpha: 1 });
        expect(await page.evaluate(() => (window as any).sawBlessingWaveMotion)).toBe(true);
    }
    expect(final.mana).toBe(initial.mana);
    const awarded = await savedLight(page);
    expect(awarded).toMatchObject({ restored: ['grotto-light'], mechanismAttempts: canvas ? 0 : 1,
        receipt: canvas ? 'light' : 'blessing', lastFirstCorrect: true, completed: true, attempts: 1, mana: initial.mana });

    // Rapid repeat taps on a solved mirror cannot rotate it or award again.
    const hit = final.mirrors[0], hitBox = (await page.locator('canvas').boundingBox())!;
    for (let i = 0; i < 6; i++) await page.touchscreen.tap(hitBox.x + hit.x / 1280 * hitBox.width, hitBox.y + hit.y / 720 * hitBox.height);
    expect((await inspect()).turns).toEqual(final.turns);
    expect(await savedLight(page)).toEqual(awarded);
    await page.screenshot({ path: `${prefix}-disabled.png` });

    await preserveReload(page);
    await enterGrotto(page);
    expect(await savedLight(page)).toEqual(awarded);
    expect((await inspect()).continueEnabled).toBe(true);
    // Verify that the completion remains legible from the two lit lamps,
    // destination pearl and continue arrow with every word hidden.
    await waitForResult(page);
    await hideModalWords(page);
    await page.screenshot({ path: `${prefix}-prereader.png` });
    await tap(page, 640, 552);
    await page.waitForFunction(() => !(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.modal);
    expect(await savedLight(page)).toEqual({ ...awarded, receipt: null });
    await preserveReload(page);
    await enterGrotto(page);
    expect(await page.evaluate(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return { modal: Boolean(scene.ui.modal), mechanism: scene.hotspotState({ kind: 'mechanism' }).state };
    })).toEqual({ modal: false, mechanism: 'replay' });
    await tapRoomHost(page, 'mechanismHost');
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.lightPuzzle);
    expect(await inspect()).toMatchObject({ completed: false, continueEnabled: false, trace: { solved: false } });
    await tap(page, 1060, 165);
    await page.waitForFunction(() => !(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.modal);
    await tapRoomHost(page, 'exitCanalHost');
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.roomId === 'sp_sunken_canal');
    expect(await savedLight(page)).toEqual({ ...awarded, receipt: null, completed: false, lastFirstCorrect: undefined });
});

test('a legacy aligned board completes with a static blessing in reduced motion (tablet Canvas)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await forceTabletCanvas(page);
    await openSeededGame(page, false, {}, {}, {
        storyProgress, underwaterProgress: grotto,
        puzzleProgress: { version: 1, active: { [key]: alignedLegacyLight() },
            results: { light: { tier: 1, attempts: [{ firstCorrect: false, assisted: false, elapsedMs: 2000 }] } } },
    });
    await muteGame(page);
    await enterGrotto(page);
    expect(await savedLight(page)).toMatchObject({ restored: ['grotto-light'], mechanismAttempts: 1,
        receipt: 'blessing', lastFirstCorrect: false, completed: true, attempts: 1 });
    expect(await page.evaluate(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const result = scene.ui.modal.getByName('lightResult');
        const shield = result.getByName('lightBlessingShield');
        const continueButton = scene.ui.modal.getByName('lightRunHost');
        return { renderer: scene.game.renderer.type, motions: scene.tweens.isTweening(scene.ui.modal.getByName('lightTargetHost')),
            check: result.getByName('lightResultCheck').alpha, wave: result.getByName('lightBlessingWave').alpha,
            pearl: result.getByName('lightBlessingPearl').alpha, shield: shield.texture.key,
            feedbackFits: shield.getBounds().height >= 46 && shield.getBounds().bottom < continueButton.getBounds().top,
            waveMotion: Boolean(result.getByName('lightBlessingWaveMotion')), layout: scene.ui.auditLayout() };
    })).toEqual({ renderer: 1, motions: false, check: 1, wave: 1, pearl: 1, shield: 'combat-status-shield-v3',
        feedbackFits: true, waveMotion: false, layout: [] });
    await hideModalWords(page);
    await page.screenshot({ path: 'artifacts/puzzles/light-blessing-tablet-canvas-reduced-motion.png' });
    await tap(page, 640, 552);
    expect(await savedLight(page)).toMatchObject({ restored: ['grotto-light'], receipt: null, attempts: 1 });
});

test('a failed blessing write leaves an honest retry and can recover once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openSeededGame(page, false, {}, {}, {
        storyProgress, underwaterProgress: grotto,
        puzzleProgress: { version: 1, active: { [key]: alignedLegacyLight() },
            results: { light: { tier: 1, attempts: [{ firstCorrect: false, assisted: false, elapsedMs: 2000 }] } } },
    });
    await muteGame(page);
    await blockLightRewardWrite(page, 0);
    await enterGrotto(page);
    await expectSaveRetry(page);
    expect(await savedLight(page)).toMatchObject({ restored: [], mechanismAttempts: 0,
        completed: false, receipt: null, attempts: 1 });
    expect(await page.evaluate(() => {
        const player = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.player();
        return player.underwaterProgress.restoredMechanisms ?? [];
    })).toEqual([]);
    await page.screenshot({ path: 'artifacts/puzzles/light-blessing-storage-retry.png' });
    await page.evaluate(() => { (window as any).lightStorageFixture.blocked = false; });
    await tap(page, 640, 552);
    await waitForResult(page);
    expect(await savedLight(page)).toMatchObject({ restored: ['grotto-light'], mechanismAttempts: 1,
        receipt: 'blessing', lastFirstCorrect: false, completed: true, attempts: 1 });
    await hideModalWords(page);
    await page.screenshot({ path: 'artifacts/puzzles/light-blessing-desktop-webgl-verified-retry.png' });
    await tap(page, 640, 552);
    expect((await savedLight(page)).receipt).toBeNull();
});

test('co-op reload keeps B’s receipt with B and one blessing in each save', async ({ page }) => {
    await openSeededGame(page, true, {}, {}, { storyProgress, underwaterProgress: grotto },
        { storyProgress, underwaterProgress: { ...grotto, defeatedEncounters: [] } });
    await activateCoopSession(page, 'UnderwaterRoomScene');
    await page.waitForFunction(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return scene.party.length === 2 && !scene.revealing;
    });
    // The ordinary room opens new joint puzzles for A. Set up a real B-owned
    // puzzle view and then use only actual taps through completion and resume.
    await page.evaluate(async () => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const draw = scene.drawPuzzle;
        scene.drawPuzzle = (...args: unknown[]) => {
            scene.drawPuzzle = draw;
            CoopSessionManager.getInstance().activatePlayerB();
            return draw.apply(scene, args);
        };
    });
    await tapRoomHost(page, 'mechanismHost');
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.lightPuzzle);
    await blockLightRewardWrite(page, 1);
    const steps = await page.evaluate(async () => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const puzzle = scene.lightPuzzle;
        const { lightSolutions } = await import('/src/systems/UnderwaterLightPuzzle.ts');
        const allowed = puzzle.challenge.allowedTurns;
        return lightSolutions(puzzle.challenge)[0].map((turn, i) => ({
            x: puzzle.mirrors[i].x, y: puzzle.mirrors[i].y,
            count: (allowed.indexOf(turn) - allowed.indexOf(puzzle.turns[i]) + allowed.length) % allowed.length,
        }));
    });
    for (const step of steps) for (let i = 0; i < step.count; i++) await tap(page, step.x, step.y);
    const profiles = () => page.evaluate(key => [0, 1].map(slot => {
        const player = JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${slot}`)!).player;
        return { restored: player.underwaterProgress.restoredMechanisms,
            solved: player.puzzleProgress?.active[key]?.completed ?? false, receipt: player.puzzleProgress?.active[key]?.state.lightReceipt ?? null,
            guardDefeated: player.underwaterProgress.defeatedEncounters.includes('silverpond-grotto-keeper') };
    }), key);
    const result = [
        { restored: ['grotto-light'], solved: false, receipt: null, guardDefeated: true },
        { restored: ['grotto-light'], solved: true, receipt: 'blessing', guardDefeated: false },
    ];
    await expectSaveRetry(page);
    expect(await profiles()).toEqual([result[0], { restored: undefined, solved: false, receipt: null, guardDefeated: false }]);
    await page.evaluate(() => { (window as any).lightStorageFixture.blocked = false; });
    await tap(page, 640, 552);
    await expect.poll(profiles).toEqual(result);
    await preserveReload(page);
    await activateCoopSession(page, 'UnderwaterRoomScene');
    await page.waitForFunction(() => {
        const scene = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return scene.puzzleOwner === 'B' && scene.ui.modal?.getByName('lightRunHost')?.input?.enabled && !scene.revealing;
    });
    expect(await profiles()).toEqual(result);
    await tap(page, 640, 552);
    await page.waitForFunction(() => !(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.modal);
    expect(await profiles()).toEqual([result[0], { ...result[1], receipt: null }]);
});
