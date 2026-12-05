import { test, expect, openSeededGame, waitForScene, startBattleFromPreview, winBattleToVictory, activateCoopSession } from './helpers/arena-harness';
import type { Page } from 'playwright/test';
import { isolatedDevProfileAudit } from '../helpers/isolated-dev-profile';

const KEY = '__LITTLE_MATH_GAME__';
const out = 'artifacts/mathoria-implementation';
async function start(page: Page, key: string, data = {}) {
    await page.evaluate(({ key, data }) => {
        const current = (window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).at(-1);
        if (current.sys.settings.key === key) {
            return new Promise<void>(done => {
                current.events.once('create', () => done());
                current.scene.restart(data);
            });
        }
        current.scene.start(key, data);
    }, { key, data });
    await waitForScene(page, key);
}
async function tap(page: Page, x: number, y: number, screenshot?: string) {
    const r = (await page.locator('#game-container canvas').boundingBox())!;
    const frame = () => page.evaluate(key => new Promise<void>(done => (window as any)[key].events.once('poststep', () => done())), KEY);
    await page.mouse.move(r.x + x * r.width / 1280, r.y + y * r.height / 720); await frame();
    await page.mouse.down(); await frame();
    if (screenshot) await page.screenshot({ path: screenshot });
    await page.mouse.up(); await frame();
}
async function boot(page: Page, renderer: string, coop = false, overrides = {}) {
    await openSeededGame(page, coop, {}, {}, { seenGuides: [], coins: { copper: 1, silver: 0, gold: 0, pouch: 0 }, ...overrides });
    if (renderer === 'canvas') { await page.setViewportSize({ width: 1024, height: 768 }); await page.goto('/?renderer=canvas'); await waitForScene(page, 'MenuScene'); }
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        GameStateManager.getInstance().loadSlot(0);
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        audio.setVolume('voice', 0); audio.setVolume('effects', 0); audio.setVolume('music', 0);
    });
}
async function finishGuide(page: Page) {
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene.children.getByName('guide:arena.free.v1')?.getData('ready'));
    const point = await page.evaluate(() => {
        const a = (window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene;
        const h = a.sceneBuilder.get('guideConfirmHost'); return { x: h.x, y: h.y };
    });
    await tap(page, point.x, point.y);
    await page.waitForFunction(() => !(window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene.children.getByName('guide:arena.free.v1'));
}
async function board(page: Page) {
    return page.evaluate(() => {
        const a = (window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene;
        const bg = a.arenaFrame.getByName('arenaBoardBackground');
        const texture = a.textures.get('991bb46f-0417-4c22-8e3e-04cea0a3079a');
        return { pieces: bg.list.length, frames: bg.list.map((i: any) => [i.frame.cutX, i.frame.cutY, i.frame.cutWidth, i.frame.cutHeight]),
            base: [texture.get().name, texture.get().cutWidth, texture.get().cutHeight],
            rows: a.waveProgressContainer.list.filter((r: any) => r.name.startsWith('arenaWaveRow')).map((r: any) => ({ current: r.getData('current'), encounterId: r.getData('encounterId') })) };
    });
}
async function hideWords(page: Page) {
    await page.evaluate(() => {
        const walk = (list: any[]) => list.forEach(c => {
            if (typeof c.text === 'string' && /[a-zá-ž]/i.test(c.text)) c.setVisible(false);
            if (Array.isArray(c.list)) walk(c.list);
        });
        walk((window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).at(-1).children.list);
    });
}
for (const renderer of ['webgl', 'canvas']) test(`ship dialog → town → first victory → second wave (${renderer})`, async ({ page }) => {
    await boot(page, renderer);
    await start(page, 'CrashSiteScene', { phase: 4, battleWon: true });
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.showSecondDialog());
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${out}/${renderer}-ship-dialog.png` });
    const confirm = await page.evaluate(() => {
        const c = (window as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.children.getByName('pictureDialog');
        const b = c.getByName('pictureDialogConfirm'); return { x: b.x, y: b.y };
    });
    await tap(page, confirm.x, confirm.y);
    await page.waitForTimeout(1000);
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.exitToTown());
    await waitForScene(page, 'TownScene');
    const town = await page.evaluate(() => {
        const t = (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene, b = t.sceneBuilder;
        const arena = b.get('arena-building').getBounds();
        return { hero: t.player.x, arena: { x: arena.x, right: arena.right }, buildings: ['shop', 'witch'].map(id => {
            const full = b.get(id), distant = b.get(id + 'Distant');
            return { full: full.visible, distant: distant.visible, height: distant.displayHeight, active: !!distant.input?.enabled };
        }) };
    });
    expect(town.hero).toBe(411); expect(town.arena.x).toBeGreaterThan(0); expect(town.arena.right).toBeLessThan(1280);
    expect(town.buildings).toEqual([{ full: false, distant: true, height: 132, active: false }, { full: false, distant: true, height: 118, active: false }]);
    await page.screenshot({ path: `${out}/${renderer}-town-first.png` });
    await tap(page, 640, 550);
    await waitForScene(page, 'ArenaScene'); await finishGuide(page);
    const first = await board(page);
    expect(first.pieces).toBe(9); expect(first.base).toEqual(['__BASE', 512, 204]);
    expect(first.rows).toHaveLength(5); expect(first.rows.map(r => r.current)).toEqual([true, false, false, false, false]);
    await page.screenshot({ path: `${out}/${renderer}-arena-first.png` });
    await hideWords(page); await page.screenshot({ path: `${out}/${renderer}-arena-prereader.png` });
    // Use the real production battle/reward flow; deterministic rolls keep the receipt reviewable.
    await startBattleFromPreview(page);
    await page.evaluate(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        b.rollBattleCoinReward = () => 2;
        b.personalBonuses.A.answer({ problem: { id: 'sample', masteryKey: 'A1:2+2:result_unknown' },
            correct: true, responseTimeMs: 2000, assisted: false, defense: false });
    });
    await winBattleToVictory(page);
    const receipt = await page.evaluate(() => {
        const v = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        const icons: any[] = []; const walk = (list: any[]) => list.forEach(c => { if (c.texture?.key === 'shop-coins-sheet' && c.name !== 'mathoriaRewardLight') icons.push(c.frame.name); if (c.list) walk(c.list); });
        walk(v.children.list);
        return { gold: v.victoryData.goldReward, mana: v.victoryData.arenaMana, crystals: v.victoryData.crystalDrops.map((c: any) => c.value),
            icons, advice: v.victoryData.mathoriaProgress?.[0]?.kind };
    });
    expect(receipt).toMatchObject({ gold: 2, mana: 3, crystals: [1, 1], icons: [1], advice: 'practice' });
    await page.waitForTimeout(1700);
    await page.screenshot({ path: `${out}/${renderer}-victory-first.png` });
    await hideWords(page); await page.screenshot({ path: `${out}/${renderer}-victory-prereader.png` });
    await page.keyboard.press('Space'); await waitForScene(page, 'ArenaScene');
    expect((await board(page)).rows.map(r => r.current)).toEqual([false, true, false, false, false]);
    expect((await board(page)).frames).toEqual(first.frames);
    await page.screenshot({ path: `${out}/${renderer}-arena-second.png` });
    const audit = isolatedDevProfileAudit(page); expect(audit.observed.filter(p => !audit.intercepted.includes(p))).toEqual([]);
});

test('reveals each distant house once, returns to authored entrances and preserves co-op guild', async ({ page }) => {
    await boot(page, 'webgl', false, { coins: { copper: 3, silver: 0, gold: 0, pouch: 0 },
        townProgress: { unlockedBuildings: ['arena-building'], revealedBuildings: ['arena-building'], visitedBuildings: ['arena-building'], totalWavesCompleted: 1, wavesAfterForgeUnlock: 0 } });
    await start(page, 'TownScene'); await page.waitForTimeout(850);
    const snapshot = () => page.evaluate(() => {
        const t = (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene;
        return ['shop', 'witch'].map(id => ({ full: t.sceneBuilder.get(id).visible, distant: t.sceneBuilder.get(id + 'Distant').visible }));
    });
    expect(await snapshot()).toEqual([{ full: true, distant: false }, { full: false, distant: true }]);
    await page.screenshot({ path: `${out}/town-shop-revealed.png` });
    await page.evaluate(async () => {
        const t = (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene;
        t.markBuildingVisited('shop'); t.scene.restart();
    });
    await page.waitForTimeout(950);
    expect(await snapshot()).toEqual([{ full: true, distant: false }, { full: true, distant: false }]);
    await page.evaluate(() => {
        const t = (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene;
        t.sceneBuilder.getZone('shopEntrance').x = 347;
        t.walkToBuilding(347, 'ShopScene', 'shop');
    });
    await waitForScene(page, 'ShopScene');
    await start(page, 'TownScene');
    // A new scene reads the saved editor entrance, not a remembered sprite coordinate.
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene.player.x)).toBe(355);
    await page.screenshot({ path: `${out}/town-developed.png` });
    await boot(page, 'webgl', true); await activateCoopSession(page); await waitForScene(page, 'TownScene');
    expect(await page.evaluate(() => {
        const t = (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene;
        return [t.sceneBuilder.get('guild').visible, t.sceneBuilder.get('guild').input.enabled, t.player.x, t.playerBSprite.x];
    })).toEqual([true, true, 411, 341]);
    await page.screenshot({ path: `${out}/town-coop-first.png` });
});

test('cold personal receipts: pending celebration, rapid owner changes and stale voice cancellation', async ({ page }) => {
    await boot(page, 'webgl', true, { seenGuides: ['arena.free.v1'] });
    await activateCoopSession(page); await waitForScene(page, 'TownScene');
    await page.evaluate(async () => {
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        (window as any).__mathoriaSpeech = [];
        audio.setVolume('voice', 1);
        audio.speak = async (id: string) => { (window as any).__mathoriaSpeech.push(id); await new Promise(done => setTimeout(done, 50)); };
        audio.afterEffects = () => new Promise(done => { (window as any).__releaseMathoriaCelebration = done; });
    });
    const data = { returnScene: 'TownScene', returnData: {}, goldReward: 7, goldRewardA: 2, goldRewardB: 5,
        coopMode: true, mathoriaFeedback: true, playerACharacterType: 'girl_knight', playerBCharacterType: 'boy_knight',
        crystalDrops: [], crystalLabels: [], crystalOverflow: true, isFirstDefeat: false, isPerfectDefeat: true, wasPerfectBefore: true,
        practiceRewardA: { mana: 1, independentAnswers: 6, improved: true, targetId: 'A1', measuredAnswers: 6, accuracy: 1, improvement: .2,
            journey: { targetId: 'A1', before: { medianMs: 5000, milestoneMs: 5000, targetMs: 3000, door: 'locked' },
                after: { medianMs: 4000, milestoneMs: 3200, targetMs: 3000, door: 'locked' } } },
        practiceRewardB: { mana: 0, measuredAnswers: 0, accuracy: 0, improvement: null },
        personalLoot: [{ crystalDrops: [{ id: 'one', tier: 'shard', value: 2 }], crystalLabels: ['První kolo'], crystalOverflow: false, arenaMana: 3 },
            { crystalDrops: [], crystalLabels: [], crystalOverflow: true, arenaMana: 0 }],
        mathoriaProgress: [{ kind: 'near', targetId: 'A1' }, { kind: 'rescue', targetId: 'B1' }] };
    await start(page, 'VictoryScene', data);
    const amountsBefore = await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const coop = CoopSessionManager.getInstance(), state = GameStateManager.getInstance();
        const values = () => JSON.stringify({ coins: state.getPlayer().coins, mana: state.getPlayer().mana, crystals: state.getPlayer().crystals });
        coop.activatePlayerA(); const a = values(); coop.activatePlayerB(); const b = values(); coop.activatePlayerA(); return [a, b];
    });
    await page.screenshot({ path: `${out}/coop-practice-owner-a.png` });
    const a = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.result.remoteSummary());
    expect(a).toContain('+2 měďáky'); expect(a).toContain('⚡ +4'); expect(a).toContain('💎 2');
    await page.keyboard.press('ArrowRight');
    await page.evaluate(() => (window as any).__releaseMathoriaCelebration());
    await expect.poll(() => page.evaluate(() => (window as any).__mathoriaSpeech)).toEqual(['vo.mathoria.reward.coins', 'vo.mathoria.progress.rescue']);
    const gap = await page.evaluate(() => {
        const cue = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.children.getByName('mathoriaProgressCue');
        const [fox, caption] = cue.list;
        return caption.getBounds().left - fox.getBounds().right;
    });
    expect(gap).toBeGreaterThanOrEqual(8);
    await page.screenshot({ path: `${out}/coop-normal-owner-b.png` });
    const b = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.result.remoteSummary());
    expect(b).toBe('②  +5 měďáků   💎 ↓');
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(180);
    expect(await page.evaluate(() => (window as any).__mathoriaSpeech)).toHaveLength(2);
    const amountsAfter = await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const coop = CoopSessionManager.getInstance(), state = GameStateManager.getInstance();
        const values = () => JSON.stringify({ coins: state.getPlayer().coins, mana: state.getPlayer().mana, crystals: state.getPlayer().crystals });
        coop.activatePlayerA(); const a = values(); coop.activatePlayerB(); const b = values(); coop.activatePlayerA(); return [a, b];
    });
    expect(amountsAfter).toEqual(amountsBefore);
    await start(page, 'TownScene'); await page.waitForTimeout(150);
    expect(await page.evaluate(() => (window as any).__mathoriaSpeech)).toHaveLength(2);
});

test('arena selection debounces to the displayed roster, respects guide completion and pause', async ({ page }) => {
    await boot(page, 'webgl', false, { seenGuides: [] });
    await page.evaluate(async () => {
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio(); audio.setVolume('voice', 1);
        (window as any).__mathoriaSpeech = [];
        audio.speak = async (id: string) => { (window as any).__mathoriaSpeech.push(id); };
    });
    await start(page, 'ArenaScene');
    await finishGuide(page);
    await expect.poll(() => page.evaluate(() => (window as any).__mathoriaSpeech)).toEqual(['vo.arena.free', 'vo.mathoria.round.1', 'vo.mathoria.foe.slime']);
    await start(page, 'ArenaScene', { arenaLevel: 1, wave: 1 });
    await start(page, 'ArenaScene', { arenaLevel: 1, wave: 2 });
    await expect.poll(() => page.evaluate(() => (window as any).__mathoriaSpeech.slice(-2))).toEqual(['vo.mathoria.round.3', 'vo.mathoria.foe.slimes']);
    await start(page, 'ArenaScene', { arenaLevel: 1, wave: 3 });
    await page.evaluate(() => { (window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene.scene.pause(); });
    await page.waitForTimeout(550);
    await page.evaluate(() => { (window as any).__LITTLE_MATH_GAME__.scene.keys.ArenaScene.scene.resume(); });
    await page.waitForTimeout(550);
    const spoken = await page.evaluate(() => (window as any).__mathoriaSpeech);
    expect(spoken).not.toContain('vo.mathoria.round.2'); expect(spoken).not.toContain('vo.mathoria.round.4');
});
