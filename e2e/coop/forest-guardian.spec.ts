import { test, expect, openSeededGame, waitForScene, activateCoopSession } from '../arena/helpers/arena-harness';
import encounters from '../../public/assets/data/encounters.json';

test('co-op guardian victory shows both receipts and continues directly to the crystal film', async ({ page }) => {
    await page.route(url => /^\/(?:api|v1)(?:\/|$)/.test(url.pathname), route => route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: false }),
    }));
    await page.setViewportSize({ width: 1024, height: 768 });
    const longName = 'MaxmiliánNejdelšíJménoProOvěřeníPřehledu';
    await openSeededGame(page, true, {}, {}, {}, { name: longName });
    await page.goto('/?renderer=canvas');
    await waitForScene(page, 'MenuScene');
    await activateCoopSession(page);
    await page.evaluate(async () => {
        const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
        const journey = JourneySystem.getInstance();
        journey.startRoomJourney('verdant_forest', 'guardian_lair', true);
        journey.setObjectState('guardian_lair', 'puzzle_offering', { interacted: true, completed: true });
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.keys.TownScene.scene.start('GuardianLairScene');
    });
    await waitForScene(page, 'GuardianLairScene');
    // Keep the production lair's battle configuration, including storyVictory.
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene.startRealBattle());
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn', null, { timeout: 30_000 });
    const battle = await page.evaluate(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        const info = { coop: b.isCoopMode, story: b.storyVictory, mock: b.mockMode, phases: b.bossPhases.length };
        // Focused end-of-battle fixture: B defeats the last phase. Do not bypass
        // the real victory decision, per-player rewards or scene transition.
        b.setPhase('player_b_turn');
        b.currentBossPhase = b.bossPhases.length - 1;
        b.battleState.enemies.forEach((enemy: any) => { enemy.hp = 0; });
        b.checkVictoryOrContinue();
        return info;
    });
    expect(battle).toMatchObject({ coop: true, story: 'forest-crystal', mock: false });
    expect(battle.phases).toBeGreaterThan(1);
    await waitForScene(page, 'VictoryScene');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.remoteContinueReady);
    const reward = await page.evaluate(async () => {
        const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { SaveSystem } = await import('/src/systems/SaveSystem.ts');
        const { ProgressionSystem } = await import('/src/systems/ProgressionSystem.ts');
        const game = (window as any).__LITTLE_MATH_GAME__;
        const { victoryReceipt } = await import('/src/systems/MathoriaFeedback.ts');
        const data = game.scene.keys.VictoryScene.victoryData;
        const players = [0, 1].map(slot => SaveSystem.load(slot)!.player);
        return {
            active: game.scene.getScenes(true).map((s: any) => s.scene.key),
            completed: JourneySystem.getInstance().getJourneyState()!.completed,
            guardian: JourneySystem.getInstance().getObjectState('guardian_lair', 'boss_guardian'),
            owner: CoopSessionManager.getInstance().getActivePlayer(),
            coop: CoopSessionManager.getInstance().isCoopActive(),
            next: data.returnScene, goldReward: victoryReceipt(data, 0, true).coins,
            savedTotal: players.reduce((sum, p) => sum + ProgressionSystem.getTotalCoinValue(p.coins), 0),
            players,
        };
    });
    expect(reward.active).toEqual(['VictoryScene']);
    expect(reward.completed).toBe(true);
    expect(reward.guardian).toEqual({ interacted: true, defeated: true });
    expect(reward).toMatchObject({ owner: 'A', coop: true, next: 'ForestCrystalRewardScene' });
    expect(reward.goldReward).toBeGreaterThan(0);
    // Both seeded wallets start empty. The two receipts cover both actual credits.
    expect(reward.savedTotal).toBe(reward.goldReward);
    expect(reward.players[0].coins).toEqual(reward.players[1].coins);
    const guardian = encounters.scenes.ForestRoomScene.rooms.guardian_lair.encounters
        .find(encounter => encounter.objectId === 'boss_guardian')!;
    for (const player of reward.players) {
        expect(player.unlockedPets).toContain(guardian.enemies[0].enemyId);
        expect(player.crystals.crystals.length).toBeGreaterThan(0);
        expect(player.storyProgress.hasDefeatedVerdantGuardian).toBe(true);
        expect(player.storyProgress.hasClaimedForestCrystal).not.toBe(true);
    }
    await page.screenshot({ path: 'artifacts/forest-guardian/coop-victory.png' });
    await page.keyboard.press('ArrowRight');
    const partner = await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        const card = scene.children.getByName('battleVictoryResult');
        const title = card.getByName('victoryRewardTitle');
        const box = title.getData('waterTextBox');
        return {
            owner: card.getData('owner'),
            fits: title.width <= box.width && title.height <= box.height,
            caption: title.text,
            fontSize: parseInt(title.style.fontSize, 10),
            name: scene.victoryData.players[1].name,
            saved: JSON.parse(localStorage.getItem('littleMathAdventure_slot_1')!).player.name,
        };
    });
    expect(partner).toMatchObject({ owner: 1, fits: true, name: longName, saved: longName });
    expect(partner.fontSize).toBeGreaterThanOrEqual(22);
    expect(partner.caption).toMatch(/^Maxmilián.*…$/);
    await page.keyboard.press('ArrowLeft');

    const point = await page.evaluate(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.children.getByName('victoryContinueHost').getBounds();
        return { x: b.centerX, y: b.centerY };
    });
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(canvas.x + point.x * canvas.width / 1280, canvas.y + point.y * canvas.height / 720);
    await waitForScene(page, 'ForestCrystalRewardScene');
    await page.waitForFunction(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        return scene.film?.picture.metadata?.mediaTime > 0.4 || scene.children.getByName('forestFilmStill');
    });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!).player.storyProgress))
        .toMatchObject({ hasDefeatedVerdantGuardian: true, hasClaimedForestCrystal: true });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('littleMathAdventure_slot_1')!).player.storyProgress))
        .toMatchObject({ hasDefeatedVerdantGuardian: true, hasClaimedForestCrystal: true });
    const paid = await page.evaluate(() => [0, 1].map(slot => {
        const { coins, crystals } = JSON.parse(localStorage.getItem('littleMathAdventure_slot_' + slot)!).player;
        return { coins, crystals };
    }));
    expect(paid).toEqual(reward.players.map(({ coins, crystals }) => ({ coins, crystals })));
    await page.screenshot({ path: 'artifacts/forest-guardian/coop-crystal-claimed.png' });
});

test('legacy co-op guardian victory resumes at the crystal and survives reload', async ({ page }) => {
    await page.route(url => /^\/(?:api|v1)(?:\/|$)/.test(url.pathname), route => route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: false }),
    }));
    await page.setViewportSize({ width: 1024, height: 768 });
    await openSeededGame(page, true, {}, {}, {
        unlockedPets: ['verdant_guardian', 'verdant_guardian_defeated'],
        storyProgress: { hasCompletedIntro: true },
    });
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    const resources = () => page.evaluate(() => [0, 1].map(slot => {
        const save = JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${slot}`)!);
        return { coins: save.player.coins, crystals: save.player.crystals, attempts: save.mathStats.totalAttempts };
    }));
    const before = await resources();

    await activateCoopSession(page, 'ForestCrystalRewardScene');
    expect(await resources()).toEqual(before);
    // The film is the handoff. A reload during it must continue at Zyx with no second payout.
    await page.waitForFunction(() => [0, 1].every(slot =>
        JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${slot}`)!).player.storyProgress.hasClaimedForestCrystal));

    await page.reload();
    await waitForScene(page, 'MenuScene');
    await activateCoopSession(page, 'ZyxRocketInterludeScene');
    expect(await resources()).toEqual(before);
    const checkpoints = await page.evaluate(() => [0, 1].map(slot =>
        JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${slot}`)!).player.storyProgress));
    for (const checkpoint of checkpoints) {
        expect(checkpoint).toMatchObject({ hasDefeatedVerdantGuardian: true, hasClaimedForestCrystal: true });
        expect(checkpoint.hasInstalledForestCrystal).not.toBe(true);
    }
});
