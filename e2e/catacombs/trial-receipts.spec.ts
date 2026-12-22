import { enableNarration, hear, sound } from '../helpers/path-voices';
import { activateCoopSession, expect, openSeededGame, test, waitForScene } from '../arena/helpers/arena-harness';
import { solve, tapNamed, waitForQuestion } from './helpers/observatory';
import type { Page } from 'playwright/test';

async function seedMastery(page: Page, slot: number, accuracyHistory: boolean[]) {
    await page.evaluate(async ({ slot, accuracyHistory }) => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const state = GameStateManager.getInstance();
        const coop = CoopSessionManager.getInstance();
        if (!coop.isCoopActive() && state.getActiveSlotIndex() !== slot) state.loadSlot(slot);
        const data = coop.isCoopActive() ? coop.getPlayerBMasteryData()! : state.getMasteryData();
        data.subAtoms.A1.state = 'fluent';
        const key = 'A1:2+3:result_unknown';
        data.problemRecords[key] = { subAtomId: 'A1', problemKey: key, form: 'result_unknown', attempts: accuracyHistory.map(correct => ({
            timestamp: Date.now(), sequenceIndex: ++data.globalSolveSequence, context: 'battle',
            responseTimeMs: 3100, correct,
        })) };
        if (!coop.isCoopActive()) state.save();
    }, { slot, accuracyHistory });
}

async function openMastery(page: Page, slot: number, accuracyHistory = [true]) {
    await seedMastery(page, slot, accuracyHistory);
    await showMasteryDoor(page, slot);
    await tapNamed(page, 'catacombEnterTrial');
    await waitForScene(page, 'CatacombTrialScene');
    await waitForQuestion(page);
}

async function showMasteryDoor(page: Page, slot: number) {
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        if (!game.scene.isActive('GuildScene')) game.scene.getScenes(true).at(-1).scene.start('GuildScene');
    });
    await waitForScene(page, 'GuildScene');
    await tapNamed(page, 'catacombDoorway');
    if (slot === 1) await tapNamed(page, 'catacombOwner:1');
    await tapNamed(page, 'catacombModule:A1');
    await page.waitForFunction(() => {
        const panel = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.children.getByName('catacombProgress');
        return panel?.list.some((item: any) => item.getByName?.('twoPaths')?.getData('ready'));
    }, undefined, { timeout: 8000 });
}

async function masteryDoorReady(page: Page) {
    return page.evaluate(() => {
        const root = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.children.getByName('catacombProgress');
        const find = (o: any): any => o.name === 'catacombEnterTrial' ? o : o.list?.map(find).find(Boolean);
        const door = find(root);
        const enter = door?.getData('stage') === 'mastery_challenge' ? door : null;
        return { ready: enter?.getData('ready') ?? false, enabled: enter?.input?.enabled ?? false };
    });
}

async function readReceipt(page: Page, slot: number) {
    return page.evaluate(async slot => {
        const { SaveSystem } = await import('/src/systems/SaveSystem.ts');
        const { getFoxJourney } = await import('/src/systems/FoxAbilitySystem.ts');
        const save = SaveSystem.readSnapshot(slot)!;
        return { stage: save.mathStats.masteryData?.subAtoms.A1.state, rescued: save.player.unlockedPets.includes('catacomb_creature_A'),
            attack: save.player.catacombFoxBonus ?? 0, shield: getFoxJourney(save.player).powers.shield };
    }, slot);
}

async function answerBatch(page: Page, firstAnswerCorrect = true) {
    const total = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round.batch.rules.total);
    for (let i = 0; i < total; i++) await solve(page, i > 0 || firstAnswerCorrect);
}

test('rejects a stale trial start when fast answers have not met the accuracy target', async ({ page }) => {
    await openSeededGame(page);
    await seedMastery(page, 0, [...Array<boolean>(16).fill(true), false, false, false, false]);
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.keys.MenuScene.scene.start('CatacombTrialScene', {
            subAtomId: 'A1', examType: 'mastery_challenge', ownerSlot: 0,
        });
    });
    await waitForScene(page, 'GuildScene');
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round ?? null)).toBeNull();
    expect(await readReceipt(page, 0)).toEqual({ stage: 'fluent', rescued: false, attack: 0, shield: 0 });
    await showMasteryDoor(page, 0);
    expect(await masteryDoorReady(page)).toEqual({ ready: false, enabled: false });
});

test('stores the rescue at the final answer after entry accuracy changes and rejects the completed trial after reload', async ({ page }) => {
    await openSeededGame(page);
    await enableNarration(page);
    // At entry 17/20 meets 85%. A 9/10 passing trial rotates out ten old correct answers.
    await openMastery(page, 0, [...Array<boolean>(17).fill(true), false, false, false]);
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await answerBatch(page, false);
    expect(await readReceipt(page, 0)).toEqual({ stage: 'mastery', rescued: true, attack: 0, shield: 0 });
    expect(await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { getCatacombReadiness } = await import('/src/systems/PracticeProgress.ts');
        return getCatacombReadiness(GameStateManager.getInstance().getMasteryData(), 'A1', 'mastery_challenge').accuracy;
    })).toMatchObject({ target: .85, met: false, count: { actual: 16, total: 20, required: 17 } });
    await hear(page, 'vo.h01.fox');
    expect((await sound(page)).voices.filter(id => id.startsWith('vo.h01.'))).toEqual([
        expect.stringMatching(/^vo\.h01\.(girl|boy)$/), 'vo.h01.fox',
    ]);
    await page.reload();
    await waitForScene(page, 'MenuScene');
    await showMasteryDoor(page, 0);
    expect(await masteryDoorReady(page)).toEqual({ ready: false, enabled: false });
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.keys.GuildScene.scene.start('CatacombTrialScene', {
            subAtomId: 'A1', examType: 'mastery_challenge', ownerSlot: 0,
        });
    });
    await waitForScene(page, 'GuildScene');
    expect(await readReceipt(page, 0)).toEqual({ stage: 'mastery', rescued: true, attack: 0, shield: 0 });
});

test('awards only B and continues straight to B’s shield lesson with durable completion', async ({ page }, testInfo) => {
    await openSeededGame(page, true, {}, {}, {}, { ownedPets: ['pet_catacomb_A'], unlockedPets: ['catacomb_creature_A'] });
    await activateCoopSession(page);
    await enableNarration(page);
    const aBefore = await readReceipt(page, 0);
    await openMastery(page, 1);
    await answerBatch(page);
    expect(await readReceipt(page, 1)).toEqual({ stage: 'mastery', rescued: true, attack: 1, shield: 0 });
    expect(await readReceipt(page, 0)).toEqual(aBefore);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.resultShown);
    await hear(page, 'vo.paths.trial.attack');
    await page.screenshot({ path: testInfo.outputPath('next-lesson-desktop.png'), animations: 'disabled' });
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: testInfo.outputPath('next-lesson-tablet.png'), animations: 'disabled' });
    const words = await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        const panel = game.scene.keys.CatacombTrialScene.children.getByName('catacombTrialPanel');
        const labels: any[] = [];
        const visit = (object: any) => {
            if (object.type === 'Text' && object.visible && /\p{L}/u.test(object.text)) labels.push(object);
            object.list?.forEach(visit);
        };
        visit(panel);
        (window as any).__qaHiddenWords = labels;
        game.sound.mute = true;
        labels.forEach(label => label.setVisible(false));
        return labels.length;
    });
    expect(words).toBeGreaterThan(0);
    await page.screenshot({ path: testInfo.outputPath('next-lesson-tablet-no-words.png'), animations: 'disabled' });
    await page.evaluate(() => (window as any).__qaHiddenWords.forEach((label: any) => label.setVisible(true)));
    await tapNamed(page, 'catacombPrimary');
    await waitForScene(page, 'FoxLessonScene');
    const lesson = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.FoxLessonScene.args);
    expect(lesson).toMatchObject({ ability: 'shield', ownerSlot: 1 });
    for (let i = 0; i < 6; i++) {
        await page.waitForFunction(() => !!(window as any).__LITTLE_MATH_GAME__.scene.keys.FoxLessonScene.round?.board.getActiveProblemSnapshot());
        const choice = await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.FoxLessonScene;
            const problem = s.queue[s.answers.length];
            return problem.choices.indexOf(problem.answer);
        });
        await tapNamed(page, 'observatoryChoice' + choice);
        await page.waitForFunction(expected => (window as any).__LITTLE_MATH_GAME__.scene.keys.FoxLessonScene.answers.length === expected, i + 1);
    }
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.FoxLessonScene.phase === 'demo');
    await page.screenshot({ path: testInfo.outputPath('owner-b-shield-lesson.png'), animations: 'disabled' });
    await tapNamed(page, 'foxLessonUse:shield');
    expect(await readReceipt(page, 1)).toEqual({ stage: 'mastery', rescued: true, attack: 1, shield: 1 });
    expect(await readReceipt(page, 0)).toEqual(aBefore);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.FoxLessonScene.phase === 'victory');
    await tapNamed(page, 'foxLessonDone');
    await waitForScene(page, 'GuildScene');
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await page.reload();
    await waitForScene(page, 'MenuScene');
    expect(await readReceipt(page, 1)).toEqual({ stage: 'mastery', rescued: true, attack: 1, shield: 1 });
    expect(await readReceipt(page, 0)).toEqual(aBefore);
});

test('refuses a win when storage rejects B’s reward and restores both B state copies', async ({ page }) => {
    await openSeededGame(page, true, {}, {}, {}, { ownedPets: ['pet_catacomb_A'], unlockedPets: ['catacomb_creature_A'] });
    await activateCoopSession(page);
    await enableNarration(page);
    const aBefore = await readReceipt(page, 0);
    await openMastery(page, 1);
    const total = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round.batch.rules.total);
    for (let i = 0; i < total - 1; i++) await solve(page);
    await page.evaluate(async () => {
        const { SaveSystem } = await import('/src/systems/SaveSystem.ts');
        (window as any).__restoreWrites = SaveSystem.guardWrites(() => false);
    });
    await solve(page);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.resultShown);
    expect(await page.evaluate(async () => {
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const game = (window as any).__LITTLE_MATH_GAME__;
        const scene = game.scene.keys.CatacombTrialScene;
        const state = GameStateManager.getInstance();
        return {
            verdict: scene.children.getByName('catacombTrialPanel').getData('outcome'),
            stage: CoopSessionManager.getInstance().getPlayerBMasteryData()?.subAtoms.A1.state,
            activeCopy: state.getMasteryData().subAtoms.A1.state, attack: state.getPlayer().catacombFoxBonus,
        };
    })).toEqual({ verdict: 'lost', stage: 'fluent', activeCopy: 'fluent', attack: 0 });
    expect(await readReceipt(page, 1)).toEqual({ stage: 'fluent', rescued: true, attack: 0, shield: 0 });
    await hear(page, 'vo.paths.trial.unsaved');
    expect((await sound(page)).lines.filter(id => id.startsWith('trial.'))).toEqual(['trial.unsaved']);
    await page.evaluate(() => (window as any).__restoreWrites());
    await tapNamed(page, 'catacombSecondary');
    await waitForScene(page, 'GuildScene');
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await page.reload();
    await waitForScene(page, 'MenuScene');
    expect(await readReceipt(page, 1)).toEqual({ stage: 'fluent', rescued: true, attack: 0, shield: 0 });
    expect(await readReceipt(page, 0)).toEqual(aBefore);
});
