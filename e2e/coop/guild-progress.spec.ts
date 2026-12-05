import { test, expect, openSeededGame, activateCoopSession, startArenaPreview, startBattleFromPreview, waitForScene } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';
import { nextBattleControl } from '../helpers/battle-controls';
import { writeFile } from 'node:fs/promises';

const out = 'artifacts/coop-guild';
async function clickGame(page: Page, p: {x: number; y: number}) {
    const box = await page.locator('#game-container canvas').boundingBox();
    if (!box) throw new Error('Missing canvas');
    await page.mouse.click(box.x + p.x * box.width / 1280, box.y + p.y * box.height / 720);
}
async function texts(page: Page) {
    return page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        const walk = (nodes: any[], visible = true): string[] => nodes.flatMap(o => {
            const shown = visible && o.visible !== false && o.alpha !== 0;
            return shown ? [typeof o.text === 'string' ? o.text : '', ...walk(o.list ?? [], shown)].filter(Boolean) : [];
        });
        return walk(game.scene.getScenes(true).at(-1).children.list);
    });
}
async function hostClick(page: Page, id: string) {
    await clickGame(page, await page.evaluate(id => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).at(-1);
        const object = scene.sceneBuilder.get(id);
        return {x: object.x, y: object.y};
    }, id));
}

test('real co-op answers appear for both players in the guild', async ({page}) => {
    page.on('pageerror', error => console.log('LIVE_PAGE_ERROR', error.message));
    const buildings = ['arena-building', 'guild'];
    await openSeededGame(page, true, {}, {}, {
        townProgress: { unlockedBuildings: buildings, revealedBuildings: buildings, visitedBuildings: buildings, totalWavesCompleted: 0, wavesAfterForgeUnlock: 0 },
    });
    await activateCoopSession(page);
    const clicked: Record<string, number> = { A: 0, B: 0 };
    const answerLog: any[] = [];
    for (let wave = 0; wave < 2; wave++) {
        await startArenaPreview(page, { arenaLevel: 1, wave, encounterId: `arena-1-wave-${wave + 1}` });
        await startBattleFromPreview(page);
        console.log('BATTLE_STARTED', wave + 1);
        const deadline = Date.now() + 70_000;
        while (Date.now() < deadline) {
            if (await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.isActive('VictoryScene'))) break;
            const control = await nextBattleControl(page);
            if (control.kind === 'done') break;
            if (control.kind !== 'wait') {
                console.log('ACTION', control.kind, control.kind === 'answer' ? control.player : '', control.phase);
                await clickGame(page, control);
                if (control.kind === 'answer') {
                    clicked[control.player!]++;
                    answerLog.push({player: control.player, phase: control.phase, problem: control.problem});
                }
            }
            await page.waitForTimeout(550);
        }
        await waitForScene(page, 'VictoryScene');
        console.log('VICTORY', wave + 1, clicked);
        await page.waitForTimeout(2100);
        await page.screenshot({path: `${out}/victory-${wave + 1}.png`});
        console.log('VICTORY_TEXT', await texts(page));
        await page.keyboard.press('Space');
        console.log('AFTER_CONTINUE', await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).map((s: any) => s.scene.key)));
        await waitForScene(page, 'ArenaScene');
    }
    expect(clicked.A).toBeGreaterThan(0);
    expect(clicked.B).toBeGreaterThan(0);
    // Return to the guild after real battles; scene navigation does not modify learning data.
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene.scene.start('GuildScene'));
    await waitForScene(page, 'GuildScene');
    await page.waitForTimeout(700);
    const guildA = await texts(page);
    await page.screenshot({path: `${out}/guild-ada.png`});
    expect(guildA).toContain('Ada');
    // The hall shows how far the profile in front of it is towards its next exam; that figure
    // comes from this player's own right answers and from nobody else's.
    const readiness = () => page.evaluate(async () => {
        const { MasterySystem } = await import('/src/systems/MasterySystem.ts');
        const progress = MasterySystem.getInstance().getNextSubAtomExamProgress();
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;
        return { shown: scene.children.getByName('nextExamValue')?.text as string | undefined,
            solved: progress?.successfulSolves, percentage: progress?.percentage };
    });
    const readyA = await readiness();
    expect(readyA.solved).toBe(clicked.A);
    expect(readyA.percentage).toBeGreaterThan(0);
    expect(readyA.shown).toBe(`${readyA.percentage} %`);
    const switchHost = await page.evaluate(() => {
        const host = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.sceneBuilder.get('coopSwitchHost');
        return {x: host.x + 80, y: host.y};
    });
    await clickGame(page, switchHost);
    await expect.poll(() => texts(page)).toContain('Borek');
    await page.waitForTimeout(700);
    const guildB = await texts(page);
    await page.screenshot({path: `${out}/guild-borek.png`});
    const readyB = await readiness();
    expect(readyB.solved).toBe(clicked.B);
    expect(readyB.percentage).toBeGreaterThan(0);
    expect(readyB.shown).toBe(`${readyB.percentage} %`);
    await hostClick(page, 'dailyProgressButtonHost');
    await page.waitForTimeout(700);
    const daily = await texts(page);
    await page.screenshot({path: `${out}/daily-coop.png`});
    expect(daily).toContain('DENNÍ POKROK');
    const personalDays = await page.evaluate(async () => {
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const overlay = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.dailyProgressOverlay;
        const coop = CoopSessionManager.getInstance();
        const activeSlot = GameStateManager.getInstance().getActiveSlotIndex();
        const selected = overlay.getSelectedSlotIndex();
        const second = overlay.contentRoot.getData('day').attempts;
        overlay.selectProfile(coop.getPlayerASlotIndex());
        return { selected, second, first: overlay.contentRoot.getData('day').attempts,
            originalSlot: activeSlot, currentSlot: GameStateManager.getInstance().getActiveSlotIndex() };
    });
    expect(personalDays).toMatchObject({ selected: 1, second: clicked.B, first: clicked.A, originalSlot: 1, currentSlot: 1 });
    const saves = await page.evaluate(() => [0,1].map(slot => JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${slot}`)!)));
    for (const [i, player] of ['A','B'].entries()) {
        expect(saves[i].mathStats.totalAttempts).toBe(clicked[player]);
        expect(saves[i].mathStats.masteryData.globalSolveSequence).toBe(clicked[player]);
    }
    await writeFile(`${out}/report.json`, JSON.stringify({clicked, answerLog, guildA, guildB, daily, stats: saves.map(s => s.mathStats)}, null, 2));
    console.log('COOP_GUILD_VERIFIED', JSON.stringify({clicked, guildA, guildB, daily}));
});
