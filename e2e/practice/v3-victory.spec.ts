import type { Page } from 'playwright/test';
import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';

async function showReceipt(page: Page, renderer: 'webgl' | 'canvas') {
    await openSeededGame(page, true, {}, {}, { name: 'Kitten', profileAppearanceIndex: 0 },
        { name: 'Lili', characterType: 'girl_knight', profileAppearanceIndex: 1 });
    if (renderer === 'canvas') {
        await page.setViewportSize({ width: 1024, height: 768 });
        await page.goto('/?renderer=canvas');
        await waitForScene(page, 'MenuScene');
    }
    await page.evaluate(async () => {
        const { SaveSystem } = await import('/src/systems/SaveSystem.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { CATACOMB_ENTRY_ACCURACY, accuracyRequirement, entryReadiness, minimumRequirement, speedRequirement } =
            await import('/src/systems/CatacombRequirements.ts');
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        const game = (window as any).__LITTLE_MATH_GAME__;
        gameAudio().setVolume('voice', 0);
        CoopSessionManager.getInstance().startSession(0, 1);
        const players = [0, 1].map(slot => SaveSystem.getProfileIdentity(SaveSystem.readSnapshot(slot)!.player, slot));
        const stage = 'mastery_challenge';
        const receipt = (targetId: 'A1' | 'A3', currentMs: number, targetMs: number, actual: number, sample: number) => {
            const speed = speedRequirement(currentMs, targetMs);
            const accuracy = accuracyRequirement(actual, sample, CATACOMB_ENTRY_ACCURACY[stage]);
            const readiness = entryReadiness({ targetId, completed: false,
                prerequisite: minimumRequirement('previous-stage', 1, 1), speed, accuracy });
            return { clock: 'normalized', medianMs: currentMs, milestoneMs: currentMs, targetMs, door: readiness.ready ? 'open' : 'locked', milestone: {
                stage, completed: false, ready: readiness.ready, readinessPercent: readiness.percentage,
                speedMs: currentMs, targetMs, lock: readiness.ready ? null : 'practice', readiness,
            } };
        };
        const capture = (targetId: 'A1' | 'A3', target: number, mana: number, correct: number) => ({
            mana, targetId, measuredAnswers: 3, independentAnswers: 3, accuracy: 1, improvement: null,
            journey: { targetId, before: receipt(targetId, 5600, target, correct, 20), after: receipt(targetId, 3100, target, correct, 20) },
        });
        const emptyLoot = { crystalDrops: [], crystalLabels: [], crystalOverflow: false };
        game.scene.keys.MenuScene.scene.start('VictoryScene', {
            returnScene: 'TownScene', returnData: {}, battleBackground: 'arena-1-bg', coopMode: true, players, ownerSlots: [0, 1],
            mathoriaFeedback: true, mathoriaProgress: [{ kind: 'practice' }, { kind: 'faster' }],
            goldReward: 35, goldRewardA: 28, goldRewardB: 7, ...emptyLoot,
            isFirstDefeat: false, isPerfectDefeat: true, wasPerfectBefore: false,
            personalLoot: [emptyLoot, { ...emptyLoot, arenaMana: 2 }],
            practiceRewardA: capture('A1', 5000, 0, 16), practiceRewardB: capture('A3', 5500, 1, 17),
        });
    });
    await waitForScene(page, 'VictoryScene');
}

async function point(page: Page, name: string) {
    const position = await page.evaluate(name => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        const find = (node: any): any => node.name === name ? node : node.list?.map(find).find(Boolean);
        return scene.children.list.map(find).find(Boolean).getWorldTransformMatrix().transformPoint(0, 0);
    }, name);
    const canvas = (await page.locator('#game-container canvas').boundingBox())!;
    return { x: canvas.x + position.x * canvas.width / 1280, y: canvas.y + position.y * canvas.height / 720 };
}

const readResult = (page: Page) => page.evaluate(() => {
    const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
    const body = scene.children.getByName('practiceVictoryResult');
    const nodes: any[] = [];
    const visit = (node: any) => { if (!node.visible) return; nodes.push(node); node.list?.forEach(visit); };
    visit(body);
    const named = (name: string) => nodes.find(node => node.name === name);
    const text = (name: string) => named(name)?.text;
    const coin = nodes.find(node => node.texture?.key === 'shop-coins-sheet');
    return { violations: scene.auditLayout(), missing: nodes.filter(node => node.texture?.key === '__MISSING').map(node => node.name),
        owners: [0, 1].map(i => { const owner = named('practiceVictoryOwner' + i);
            return [owner.getData('ownerName'), owner.getData('ownerColor'), owner.getData('selected')]; }),
        price: text('victoryCoin' + body.getData('owner')), coin: [coin?.frame.name, coin?.frame.cutY],
        before: text('practiceBeforeTime'), after: text('practiceAfterTime'), delta: text('practiceTimeChange'),
        pace: text('practiceJourneyTime'), accuracy: text('practiceJourneyAccuracy'), gap: text('practiceAccuracyGap') ?? null,
        checks: [!!named('practiceSpeedMet'), !!named('practiceAccuracyMet')],
        mana: nodes.filter(node => node.getData('rewardKind') === 'mana-icon').length };
});

const savedRewards = (page: Page) => page.evaluate(() => [0, 1].map(slot => {
    const { player } = JSON.parse(localStorage.getItem('littleMathAdventure_slot_' + slot)!);
    return { profileId: player.gameplayProfileId, coins: player.coins, mana: player.mana, crystals: player.crystals,
        lastPracticeManaBattleId: player.lastPracticeManaBattleId };
}));

for (const renderer of ['webgl', 'canvas'] as const) test(`V3 frozen training receipt matches its example and selects the right owner in ${renderer}`, async ({ page }, testInfo) => {
    await showReceipt(page, renderer);
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.renderer.type)).toBe(renderer === 'canvas' ? 1 : 2);
    const continueButton = (await point(page, 'victoryContinueHost'));
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.children
        .getByName('victoryContinueHost').getData('enabled'))).toBe(false);
    await page.mouse.click(continueButton.x, continueButton.y);
    await page.waitForFunction(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        const lit = (node: any): boolean => node.name === 'mathoriaRewardLight' || !!node.list?.some(lit);
        return scene.remoteContinueReady && !scene.children.list.some(lit);
    });
    expect(await readResult(page)).toEqual({ violations: [], missing: [],
        owners: [['Kitten', 0x39eee5, true], ['Lili', 0xe879ff, false]],
        price: '+28', coin: [1, 241], before: '5,6 s', after: '3,1 s', delta: '−2,5 s',
        pace: '3,1 s   cíl 5 s', accuracy: '80 %   cíl 85 %', gap: 'Chybí 5 %', checks: [true, false], mana: 0 });
    const image = page.locator('#game-container canvas');
    await image.screenshot({ path: testInfo.outputPath('matched-reference.png') });
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.sound.mute = true;
        const hidden: any[] = [];
        const visit = (node: any) => {
            if (node.type === 'Text' && node.visible && node.getData('practiceWord')) {
                hidden.push(node); node.setVisible(false);
            }
            node.list?.forEach(visit);
        };
        game.scene.keys.VictoryScene.children.list.forEach(visit);
        (window as any).__qaHiddenVictoryWords = hidden;
    });
    await image.screenshot({ path: testInfo.outputPath('no-words.png') });
    await page.evaluate(() => (window as any).__qaHiddenVictoryWords.forEach((node: any) => node.setVisible(true)));
    const before = await savedRewards(page);
    const second = await point(page, 'practiceVictoryOwner1');
    await page.mouse.move(second.x, second.y);
    const pose = () => page.evaluate(() => {
        const body = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.children.getByName('practiceVictoryResult');
        const root = body.getByName('practiceVictoryOwner1');
        return [root.x, root.y, root.getByName('surface').y, root.getData('pressed')];
    });
    await expect.poll(pose).toEqual([443, 238, -3, false]);
    await image.screenshot({ path: testInfo.outputPath('hovered-partner.png') });
    await page.mouse.down();
    await expect.poll(pose).toEqual([443, 238, 2, true]);
    await image.screenshot({ path: testInfo.outputPath('pressed-partner.png') });
    await page.mouse.move(10, 10); await page.mouse.up();
    await expect.poll(pose).toEqual([443, 238, 0, false]);
    await page.mouse.click(second.x, second.y);
    expect(await readResult(page)).toMatchObject({ violations: [], missing: [],
        owners: [['Kitten', 0x39eee5, false], ['Lili', 0xe879ff, true]],
        price: '+7', pace: '6,2 s   cíl 11 s', accuracy: '85 %   cíl 85 %', gap: null, checks: [true, true], mana: 2 });
    await image.screenshot({ path: testInfo.outputPath('selected-partner-loot.png') });
    expect(await savedRewards(page)).toEqual(before);
    const journey = await point(page, 'practiceVictoryJourney');
    await page.mouse.click(journey.x, journey.y);
    await waitForScene(page, 'CatacombOverviewScene');
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombOverviewScene.entry.ownerSlot)).toBe(1);
});
