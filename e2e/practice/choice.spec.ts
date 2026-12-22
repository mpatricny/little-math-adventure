import { enableNarration, hear, sound } from '../helpers/path-voices';
import { test, expect, openSeededGame, activateCoopSession, waitForScene, winBattleToVictory } from '../arena/helpers/arena-harness';
import { isolatedDevProfileAudit } from '../helpers/isolated-dev-profile';
import { victoryStep, finishVictory } from '../arena/helpers/victory-steps';
import { mkdir } from 'node:fs/promises';
import type { Page } from 'playwright/test';

const review = 'artifacts/practice-choice-review';

async function prepare(page: Page, coop: boolean, intro = false, mastered = false): Promise<void> {
    await page.evaluate(async ({ coop, intro, mastered }) => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { createInitialComparisonChapterState } = await import('/src/systems/ComparisonLearningSystem.ts');
        const game = GameStateManager.getInstance();
        for (const slot of coop ? [0, 1] : [0]) {
            game.loadSlot(slot);
            const data = game.getMasteryData();
            data.comparisonChapter = createInitialComparisonChapterState('complete');
            for (const id of ['A1', 'A2', 'A3', 'A4']) data.subAtoms[id].state = mastered ? 'mastery' : 'secure';
            if (mastered) data.comparisonChapter.masteryChallengeResult = 'pass';
            data.practice = { mode: slot ? 'practice' : 'progress', targetId: slot ? 'A2' : undefined, pinnedTargetId: slot ? 'A2' : undefined,
                lastTargetId: 'A1', introductionSeen: !intro };
            // Establish personal timing history without already opening A1 for player A.
            if (coop) for (const form of ['result_unknown', 'missing_part', 'comparison']) {
                const key = `A1:2+2:${form}`;
                data.problemRecords[key] = { problemKey: key, subAtomId: 'A1', form, attempts: [] };
                for (let i = 0; i < 10; i++) data.problemRecords[key].attempts.push({ correct: true,
                    responseTimeMs: slot ? 1000 : 14000, context: 'battle', timestamp: Date.now() - 50000 + i,
                    sequenceIndex: ++data.globalSolveSequence });
            }
            game.save();
        }
        game.loadSlot(0);
    }, { coop, intro, mastered });
    if (coop) await activateCoopSession(page);
}

async function battle(page: Page, arena = false): Promise<void> {
    await page.evaluate(arena => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        const source = game.scene.getScenes(true).at(-1);
        source.scene.start('BattleScene', arena ? { fromArena: true, returnScene: 'ArenaScene', arenaLevel: 1, wave: 0 }
            : { enemyId: 'slime_green', returnScene: 'TownScene' });
    }, arena);
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn',
        undefined, { timeout: 14000 });
    expect((await snapshot(page)).ui).toBeNull();
}

async function point(page: Page, name: string) {
    const p = await page.evaluate(name => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).at(-1);
        const find = (obj: any): any => obj.name === name ? obj : obj.list?.map(find).find(Boolean);
        const obj = find(scene.children);
        if (!obj) throw new Error('Missing control: ' + name);
        return obj.getWorldTransformMatrix().transformPoint(0, 0);
    }, name);
    const box = (await page.locator('#game-container canvas').boundingBox())!;
    return { x: box.x + p.x / 1280 * box.width, y: box.y + p.y / 720 * box.height };
}
async function tap(page: Page, name: string) {
    const p = await point(page, name); await page.touchscreen.tap(p.x, p.y);
}
async function capture(page: Page, name: string) {
    await page.locator('#game-container canvas').screenshot({ path: `${review}/${name}.png` });
}
async function snapshot(page: Page) {
    return page.evaluate(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return { phase: b.battleState.phase, ui: b.practiceChoice?.state ?? null,
            snapshotA: b.personalBonuses.A?.practiceTarget ?? null, snapshotB: b.personalBonuses.B?.practiceTarget ?? null,
            bonusCreated: !!b.personalBonuses.A, problems: b.battleState.currentProblems.length,
            accepting: b.mathBoard.acceptingAnswer, activeMs: b.mathBoard.activeTimeMs,
            actionVisible: b.attackButton.visible && b.attackButton.parentContainer?.visible !== false };
    });
}
async function auditLayout(page: Page) {
    const errors = await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).at(-1);
        const root = scene.children.getByName('twoPaths');
        const errors: string[] = [];
        const visit = (o: any) => {
            if (o.type === 'Image' && o.texture?.key === '__MISSING') errors.push('missing texture ' + o.name);
            if (o.texture && o.type === 'Image' && Math.abs(o.scaleX - o.scaleY) > .00001) errors.push('stretched ' + o.name);
            if (o.type === 'Text') {
                if (o.style.resolution !== 2 || o.frame.source.resolution !== 2) errors.push('text resolution ' + o.text);
                const safe = o.getData('safeRegion'), b = o.getBounds();
                if (safe && (b.width > safe.width + 1 || b.height > safe.height + 1)) errors.push('text overflow ' + o.text);
            }
            if (o.name?.startsWith('path') && o.input?.enabled) {
                const b = o.getBounds(); if (b.x < 0 || b.right > 1280 || b.y < 0 || b.bottom > 720) errors.push('outside viewport ' + o.name);
            }
            o.list?.forEach(visit);
        }; visit(root); return errors;
    });
    expect(errors).toEqual([]);
}

test.beforeAll(async () => { await mkdir(review, { recursive: true }); });

for (const renderer of ['webgl', 'canvas']) test(`co-op persists each path after rewards and resumes it on reload — ${renderer}`, async ({ page }) => {
    if (renderer === 'canvas') await page.setViewportSize({ width: 1024, height: 768 });
    await openSeededGame(page, true, {}, {}, {}, {}, '/?renderer=' + renderer);
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.renderer.type)).toBe(renderer === 'canvas' ? 1 : 2);
    await prepare(page, true, true);
    await battle(page, true);
    expect(await snapshot(page)).toMatchObject({ snapshotA: null, snapshotB: 'A2', bonusCreated: true });
    await winBattleToVictory(page);
    const step = async (kind: string, owner: number) => {
        const state = await victoryStep(page);
        expect(state).toMatchObject({ kind, owner });
        await auditLayout(page);
        return state;
    };
    const shared = await step('shared', 0);
    expect(shared.rescued).toEqual([1, 1]);
    await capture(page, `coop-${renderer}-rewards`);
    // Some loot rolls need two pages. Only the shared pages may repeat.
    let current = shared;
    do {
        await tap(page, current.button);
        current = await victoryStep(page);
    } while (current.kind === 'shared');
    await tap(page, (await step('progress', 0)).button);
    await tap(page, (await step('practice', 1)).button);
    await step('choice', 0);
    await page.evaluate(() => {
        const root = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.children.getByName('twoPaths');
        const hide = (o: any) => { if (o.type === 'Text' && /[a-z]/i.test(o.text)) o.setVisible(false); o.list?.forEach(hide); };
        hide(root);
    });
    await capture(page, `coop-${renderer}-no-words`);
    await tap(page, 'pathPractice');
    await step('choice', 1);
    await tap(page, 'pathProgress');
    await waitForScene(page, 'ArenaScene');
    const saved = await page.evaluate(() => {
        sessionStorage.setItem('lma-e2e-preserve-saves', 'true');
        return [0, 1].map(slot => JSON.parse(localStorage.getItem('littleMathAdventure_slot_' + slot)!).mathStats.masteryData.practice);
    });
    expect(saved[0]).toMatchObject({ mode: 'practice', targetId: 'A1', introductionSeen: true });
    expect(saved[1]).toMatchObject({ mode: 'progress', introductionSeen: true });
    await page.reload();
    await waitForScene(page, 'MenuScene');
    await activateCoopSession(page);
    await battle(page, true);
    expect(await snapshot(page)).toMatchObject({ snapshotA: 'A1', snapshotB: null, bonusCreated: true, problems: 0 });
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.onAttackClicked());
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.acceptingAnswer);
    const answer = await page.evaluate(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene, board = b.mathBoard;
        const p = board.problems[board.currentProblemIndex];
        const start = b.personalBonuses.A.answers;
        board.activeTimeMs = 1800;
        const choice = p.choices.indexOf(p.answer); board.submitChoice(choice); board.submitChoice(choice);
        return { key: p.masteryKey, count: board.results.length, evidence: b.personalBonuses.A.answers - start,
            damage: board.damageDealt, base: p.damageMultiplier || 1 };
    });
    expect(answer.key.startsWith('A1:')).toBe(true); expect(answer.count).toBe(1); expect(answer.evidence).toBe(1);
    expect(answer.damage).toBe(answer.base + 1);
    await capture(page, `battle-${renderer}-first-answer`);
    const network = isolatedDevProfileAudit(page); expect(network.observed).toEqual(network.intercepted);
});

for (const key of ['GuildScene', 'SilverpondGuildMockScene']) test(`Zyx changes the next activity in ${key}`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openSeededGame(page, false, {}, {}, {}, {}, '/?renderer=canvas');
    await enableNarration(page);
    await prepare(page, false, true);
    await page.evaluate(async key => {
        const { StorySystem } = await import('/src/systems/StorySystem.ts');
        StorySystem.getInstance().markSilverpondQuestSeen('fairy');
        (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start(key);
    }, key);
    await waitForScene(page, key);
    const prefs = () => page.evaluate(async () => (await import('/src/systems/PracticeSystem.ts')).PracticeSystem.getOverview()!);
    await tap(page, key === 'GuildScene' ? 'guildZyx' : 'silverpondQuestZyx');
    await page.waitForFunction(key => (window as any).__LITTLE_MATH_GAME__.scene.keys[key].practiceChoice?.root.getData('ready'), key, { timeout: 9000 });
    await hear(page, 'vo.paths.choice.intro');
    await auditLayout(page);
    expect((await prefs()).introductionSeen).toBe(false);
    await tap(page, 'pathPractice');
    expect((await sound(page)).count).toBe(0);
    await page.waitForFunction(key => !(window as any).__LITTLE_MATH_GAME__.scene.keys[key].practiceChoice, key);
    expect(await prefs()).toMatchObject({ introductionSeen: true, selection: { mode: 'practice', targetId: 'A1' } });
    if (key === 'SilverpondGuildMockScene') {
        await tap(page, 'silverpondQuestZyx');
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondGuildMockScene
            .children.getByName('silverpondQuestDialog').visible);
        expect((await prefs()).selection).toMatchObject({ mode: 'practice', targetId: 'A1' });
    }
    await battle(page);
    expect((await snapshot(page)).snapshotA).toBe('A1');
});

test('a practice unlock is credited to the old module and advances to the next before starting again', async ({ page }) => {
    await openSeededGame(page);
    await prepare(page, false);
    await page.evaluate(async () => (await import('/src/systems/PracticeSystem.ts')).PracticeSystem.setMode('practice', 'A1'));
    await battle(page, true);
    await page.evaluate(async () => {
        const { MasterySystem } = await import('/src/systems/MasterySystem.ts');
        MasterySystem.getInstance().recordSolve('A1:2+2:result_unknown', true, 1450, 'battle', false);
    });
    expect((await snapshot(page)).snapshotA).toBe('A1');
    await winBattleToVictory(page);
    const result = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.victoryData.learningResults[0]);
    expect(result.before.selection.targetId).toBe('A1');
    expect(result.opened.map((t: any) => t.targetId)).toContain('A1');
    expect(result.after.practice).toBe('A2');
    const steps = await finishVictory(page);
    expect(steps.filter(s => s.kind !== 'shared').map(s => s.kind)).toEqual(['practice', 'choice']);
    await waitForScene(page, 'ArenaScene');
    await battle(page, true);
    expect((await snapshot(page)).snapshotA).toBeNull();
});

test('before the first milestone no pre-battle modal is shown', async ({ page }) => {
    await openSeededGame(page);
    await battle(page);
    expect((await snapshot(page)).snapshotA).toBeNull();
});

test('an old practice profile resumes the lowest accessible module when its old target is unavailable', async ({ page }) => {
    await openSeededGame(page); await prepare(page, false);
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const state = GameStateManager.getInstance();
        state.getMasteryData().practice = { mode: 'practice', targetId: 'E4', lastTargetId: 'E4', introductionSeen: true };
        state.save();
    });
    await battle(page);
    expect((await snapshot(page)).snapshotA).toBe('A1');
});
