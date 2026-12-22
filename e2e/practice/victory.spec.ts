import { enableNarration, hear, sound } from '../helpers/path-voices';
import { finishVictory, victoryStep } from '../arena/helpers/victory-steps';
import { mkdir } from 'node:fs/promises';
import { tapPracticeControl as tap } from './controls';
import { test, expect, openSeededGame, startDefaultArenaPreview, waitForScene } from '../arena/helpers/arena-harness';

const review = 'artifacts/practice-victory-review';

test('training measures actual answers, shows a single action and continues the arena once', async ({ page }) => {
    await mkdir(review, { recursive: true });
    await openSeededGame(page, false, {}, {}, { attack: 35, seenGuides: ['arena.free.v1'] }, undefined, '/?renderer=canvas');
    await enableNarration(page);
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { createInitialComparisonChapterState } = await import('/src/systems/ComparisonLearningSystem.ts');
        const game = GameStateManager.getInstance(); game.loadSlot(0);
        const data = game.getMasteryData();
        data.comparisonChapter = createInitialComparisonChapterState('complete');
        data.subAtoms.A1.state = 'secure';
        data.practice = { mode: 'practice', introductionSeen: true, targetId: 'A1' };
        const key = 'A1:2+2:result_unknown';
        data.problemRecords[key] = { problemKey: key, subAtomId: 'A1', form: 'result_unknown', attempts: [{
            timestamp: Date.now() - 60000, sequenceIndex: ++data.globalSolveSequence,
            correct: true, responseTimeMs: 9200, context: 'battle',
        }] };
        game.save();
    });
    await startDefaultArenaPreview(page);
    await tap(page, 'startBattleButton');
    await waitForScene(page, 'BattleScene');

    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.onAttackClicked());
    const count = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.problems.length);
    for (let i = 0; i < count; i++) {
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.acceptingAnswer);
        await page.evaluate(async () => {
            const { catacombProblemWeight } = await import('/src/systems/CatacombTiming.ts');
            const board = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
            const problem = board.problems[board.currentProblemIndex];
            // Deliver the same pace even when a missing operand or comparison is drawn.
            board.activeTimeMs = 8400 * catacombProblemWeight(problem);
            board.submitChoice(problem.choices.indexOf(problem.answer));
        });
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.state.pendingNext);
        await tap(page, 'nextProblem');
    }
    await waitForScene(page, 'VictoryScene');
    let step = await victoryStep(page);
    while (step.kind === 'shared') {
        await tap(page, step.button);
        step = await victoryStep(page);
    }
    expect(step).toMatchObject({ kind: 'practice', owner: 0 });
    const result = await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        const body = s.children.getByName('twoPaths');
        return { reward: s.victoryData.practiceReward, times: body.list.map((o: any) => o.text).filter(Boolean),
            actions: body.list.filter((o: any) => o.input?.enabled && o.name).map((o: any) => o.name), next: s.victoryData.returnData.wave,
            coins: s.gameState.getPlayer().coins, mana: s.gameState.getPlayer().mana };
    });
    expect(result.reward).toMatchObject({ mana: 0, targetId: 'A1', journey: {
        before: { medianMs: 9200 }, after: { medianMs: 8400, door: 'locked' },
    } });
    expect(result.times).toEqual(expect.arrayContaining(['9,2 s', '8,4 s']));
    expect(result.actions).toEqual(['pathContinue']);
    await hear(page, 'vo.paths.practice.faster-again');
    expect((await sound(page)).lines.filter(id => id.startsWith('practice.'))).toEqual(['practice.faster-again']);
    await page.locator('#game-container canvas').screenshot({ path: review + '/solo-finished-wave.png' });
    await tap(page, 'pathContinue');
    await waitForScene(page, 'ArenaScene');
    const next = await page.evaluate(() => {
        const arena = (window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene;
        return { wave: arena.sys.settings.data.wave, coins: arena.gameState.getPlayer().coins, mana: arena.gameState.getPlayer().mana };
    });
    expect(next).toEqual({ wave: result.next, coins: result.coins, mana: result.mana });
});

for (const mode of ['practice', 'progress'] as const) {
    test(`forest guardian in ${mode} mode preserves the story crystal and routes the training result`, async ({ page }) => {
        await openSeededGame(page, false, {}, {}, {}, {}, '/?renderer=canvas');
        await page.evaluate(async mode => {
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
            const { createInitialComparisonChapterState } = await import('/src/systems/ComparisonLearningSystem.ts');
            const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
            const game = GameStateManager.getInstance();
            game.loadSlot(0);
            const data = game.getMasteryData();
            data.comparisonChapter = createInitialComparisonChapterState('complete');
            data.subAtoms.A1.state = 'secure';
            data.practice = { mode, targetId: mode === 'practice' ? 'A1' : undefined, introductionSeen: true };
            game.save();
            const journey = JourneySystem.getInstance();
            journey.startRoomJourney('verdant_forest', 'guardian_lair', true);
            journey.setObjectState('guardian_lair', 'puzzle_offering', { interacted: true, completed: true });
            (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('GuardianLairScene');
        }, mode);
        await waitForScene(page, 'GuardianLairScene');
        await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene.startRealBattle());
        await waitForScene(page, 'BattleScene');

        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
        await page.evaluate(() => {
            const battle = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            battle.currentBossPhase = battle.bossPhases.length - 1;
            battle.battleState.enemies.forEach((enemy: { hp: number }) => { enemy.hp = 0; });
            battle.checkVictoryOrContinue();
        });
        await waitForScene(page, 'VictoryScene');
        expect(await victoryStep(page)).toMatchObject({ kind: 'shared', art: '10b-les', rescued: [8] });
        const result = await page.evaluate(() => {
            const data = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.victoryData;
            const practice = data.practiceReward?.journey;
            return { target: practice?.targetId, before: practice?.before.medianMs, next: data.returnScene, coins: data.goldReward };
        });
        expect(result.coins).toBeGreaterThan(0);
        expect(result.next).toBe('ForestCrystalRewardScene');
        if (mode === 'practice') expect(result).toMatchObject({ target: 'A1', before: null });
        else expect(result.target).toBeUndefined();
        const steps = await finishVictory(page);
        expect(steps.filter(s => s.kind !== 'shared').map(s => s.kind)).toEqual([mode]);
        await waitForScene(page, 'ForestCrystalRewardScene');
        const crystal = await page.evaluate(async () => {
            const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
            const { StorySystem } = await import('/src/systems/StorySystem.ts');
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
            return { completed: JourneySystem.getInstance().getJourneyState().completed,
                claimed: StorySystem.getInstance().getProgress().hasClaimedForestCrystal, preview: scene.testMode };
        });
        expect(crystal).toEqual({ completed: true, claimed: true, preview: false });
    });
}
