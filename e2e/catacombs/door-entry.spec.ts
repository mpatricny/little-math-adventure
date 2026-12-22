import { activateCoopSession, expect, openSeededGame, test, waitForScene } from '../arena/helpers/arena-harness';
import { solve, tapNamed, waitForQuestion } from './helpers/observatory';

for (const { target, coop, slot, comparisonComplete } of [
    { target: 'A2', coop: false, slot: 0, comparisonComplete: false },
    { target: 'B2', coop: true, slot: 1, comparisonComplete: true },
    { target: 'A3', coop: false, slot: 0, comparisonComplete: true },
    { target: 'D3', coop: true, slot: 0, comparisonComplete: true },
    { target: 'D3', coop: true, slot: 1, comparisonComplete: true },
] as const) test(`open ${target} mastery door starts and completes the trial (${coop ? slot === 0 ? 'partner A' : 'partner B' : 'solo'})`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const alreadyHasFox = target === 'D3';
    const fox = { ownedPets: ['pet_catacomb_A'], unlockedPets: ['catacomb_creature_A'] };
    await openSeededGame(page, coop, {}, {}, alreadyHasFox && slot === 0 ? fox : {}, alreadyHasFox && slot === 1 ? fox : {});
    if (coop) await activateCoopSession(page);
    await page.evaluate(async ({ target, coop, slot, comparisonComplete }) => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { createInitialComparisonChapterState } = await import('/src/systems/ComparisonLearningSystem.ts');
        const { ProblemDatabase } = await import('/src/systems/ProblemDatabase.ts');
        const state = GameStateManager.getInstance();
        const session = CoopSessionManager.getInstance();
        const data = coop ? slot === 0 ? session.getPlayerAMasteryData()! : session.getPlayerBMasteryData()! : state.getMasteryData();
        for (const band of Object.values(data.bands)) band.state = 'secure';
        for (const atom of Object.values(data.subAtoms)) atom.state = 'mastery';
        if (!comparisonComplete) {
            for (const band of Object.values(data.bands)) band.state = band.id === 'A' ? 'training' : 'locked';
            for (const atom of Object.values(data.subAtoms)) if (!['A1', 'A2'].includes(atom.id)) atom.state = 'locked';
        }
        data.comparisonChapter = createInitialComparisonChapterState(comparisonComplete ? 'complete' : 'locked');
        data.subAtoms[target].state = 'fluent';
        const p = ProblemDatabase.getInstance().getProblemsForForm(target, 'result_unknown')[0];
        data.problemRecords = { [p.key]: { problemKey: p.key, subAtomId: target, form: p.form,
            attempts: [{ correct: true, responseTimeMs: 1000, timestamp: Date.now(), context: 'battle', sequenceIndex: 1 }] } };
        if (!coop) state.save();
        else if (slot === 0) session.persistActiveMasteryProgress();
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.getScenes(true).at(-1).scene.start('GuildScene');
    }, { target, coop, slot, comparisonComplete });
    const receipt = (ownerSlot: number) => page.evaluate(async ({ target, ownerSlot }) => {
        const { SaveSystem } = await import('/src/systems/SaveSystem.ts');
        const save = SaveSystem.readSnapshot(ownerSlot)!;
        return { stage: save.mathStats.masteryData!.subAtoms[target].state,
            rescued: save.player.unlockedPets.includes('catacomb_creature_A'), attack: save.player.catacombFoxBonus ?? 0 };
    }, { target, ownerSlot });
    const otherBefore = coop ? await receipt(1 - slot) : null;
    await waitForScene(page, 'GuildScene');
    await tapNamed(page, 'catacombDoorway');
    if (coop) await tapNamed(page, `catacombOwner:${slot}`);
    await tapNamed(page, `catacombModule:${target}`);
    await page.waitForFunction(() => {
        const panel = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.children.getByName('catacombProgress');
        return panel?.list.some((item: any) => item.getByName?.('twoPaths')?.getData('ready'));
    }, undefined, { timeout: 8000 });
    const door = await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;
        const find = (o: any, name: string): any => o.name === name ? o : o.list?.map((child: any) => find(child, name)).find(Boolean);
        const root = scene.children.getByName('catacombProgress');
        const enter = find(root, 'catacombEnterTrial');
        return { ready: enter.getData('ready'), enabled: enter.input?.enabled, stage: enter.getData('stage') };
    });
    expect(door).toEqual({ ready: true, enabled: true, stage: 'mastery_challenge' });
    if (target === 'D3') expect(await page.evaluate(() => {
        const root = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.children.getByName('catacombProgress');
        const matches = (o: any): boolean => o.visible !== false && (o.text === '11 + 3 − 2' || !!o.list?.some(matches));
        return matches(root);
    })).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('open-door-tablet.png') });
    await tapNamed(page, 'catacombEnterTrial');
    await expect.poll(() => page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        return game.scene.isActive('CatacombTrialScene') && !!game.scene.keys.CatacombTrialScene.round;
    }), { timeout: 10_000 }).toBe(true);
    await waitForQuestion(page);
    const total = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round.batch.rules.total);
    await page.screenshot({ path: testInfo.outputPath('trial-tablet.png') });
    for (let i = 0; i < total; i++) await solve(page);
    const result = { stage: 'mastery', rescued: true, attack: alreadyHasFox ? 1 : 0 };
    expect(await receipt(slot)).toEqual(result);
    if (coop) expect(await receipt(1 - slot)).toEqual(otherBefore);
    if (target === 'D3') {
        await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
        await page.reload();
        await waitForScene(page, 'MenuScene');
        expect(await receipt(slot)).toEqual(result);
        expect(await receipt(1 - slot)).toEqual(otherBefore);
    }
});
