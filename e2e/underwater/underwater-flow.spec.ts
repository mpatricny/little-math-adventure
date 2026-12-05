import type { Page } from 'playwright/test';
import { test, expect, openSeededGame, activateCoopSession, waitForScene } from '../arena/helpers/arena-harness';
import { tap, tapRoomHost, confirmDive, fightWithAnswers, solveChest, answerPearl } from './hands-on-helpers';
import { tapPracticeControl } from '../practice/controls';
import rooms from '../../public/assets/data/underwater-rooms.json';
import type { UnderwaterProgress } from '../../src/types/underwater';

const WORLD = '__LITTLE_MATH_GAME__';

async function waterReady(page: Page, room = 'sp_shallows'): Promise<void> {
    await page.waitForFunction(({ name, room }) => {
        const scene = (globalThis as any)[name].scene.keys.UnderwaterRoomScene;
        // A passage that has just become usable is first shown opening; until then its doorway does nothing.
        return scene.scene.isActive() && scene.roomId === room && scene.party.length > 0 && !scene.transitioning && !scene.revealing && !scene.ui.modal
            && scene.exits.every((exit: any) => scene.hotspotState({ kind: 'exit', id: exit.id }).state !== 'revealing');
    }, { name: WORLD, room });
}

async function snapshot(page: Page) {
    return page.evaluate(name => {
        const s = (globalThis as any)[name].scene.keys.UnderwaterRoomScene;
        return { progress: structuredClone(s.progress()), player: structuredClone(s.player()), partyCount: s.party.length, partyX: s.party[0]?.x };
    }, WORLD);
}

const shallows = rooms.rooms.sp_shallows;
const exitToBell = shallows.exits.find(exit => exit.id === 'bell')!.host;

async function startFish(page: Page): Promise<void> {
    await tapRoomHost(page, shallows.encounter.host);
    await waitForScene(page, 'BattleScene');
}

/** Taps a control of the bell puzzle that is open, wherever its layout has it. */
async function tapBellControl(page: Page, id: string): Promise<void> {
    const point = await page.evaluate(({ name, id }) => {
        const host = (globalThis as any)[name].scene.keys.UnderwaterRoomScene.bellPuzzle.builder.get(id);
        return { x: host.x as number, y: host.y as number };
    }, { name: WORLD, id });
    await tap(page, point.x, point.y);
}

/** Wins the fight through the math board, leaves the victory screen and waits for the room again. */
async function winWithAnswers(page: Page): Promise<number> {
    // Two elite fish outlast any hero these saves hold; the test is about what the victory leads to.
    const answers = await fightWithAnswers(page, { enemyHp: 1 });
    await waitForScene(page, 'VictoryScene');
    await page.waitForTimeout(1650);
    await page.keyboard.press('Space');
    await waterReady(page);
    return answers;
}

test('menu preview: touch, real combat, puzzle, chest idempotence and unchanged real save', async ({ page }) => {
    await openSeededGame(page);
    await page.waitForTimeout(150);
    const original = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    const preview = await page.evaluate(name => {
        const root = (globalThis as any)[name].scene.keys.MenuScene.menuButtons.get('btnUnderwaterAdventure').root;
        return { x: root.x as number, y: root.y as number };
    }, WORLD);
    await tap(page, preview.x, preview.y);
    await confirmDive(page);
    await waterReady(page);
    const hosts = await page.evaluate(({ name, chest, guardian }) => {
        const builder = (globalThis as any)[name].scene.keys.UnderwaterRoomScene.builder;
        return { chestX: builder.get(chest).x as number, guardianX: builder.get(guardian).x as number };
    }, { name: WORLD, chest: shallows.chest.host, guardian: shallows.encounter.host });
    const startX = (await snapshot(page)).partyX;
    await tapRoomHost(page, exitToBell); // Forward exit must remain gated.
    await page.waitForTimeout(400); // An open exit would have the hero well on the way to it by now.
    expect(await page.evaluate(name => {
        const s = (globalThis as any)[name].scene.keys.UnderwaterRoomScene;
        return { room: s.roomId, x: s.party[0].x, kelp: s.exits.find((exit: any) => exit.id === 'bell').blockers.every((layer: any) => layer.visible) };
    }, WORLD)).toEqual({ room: 'sp_shallows', x: startX, kelp: true });
    expect((await snapshot(page)).progress.roomId).toBe('sp_shallows');
    await solveChest(page);
    const chest = await snapshot(page);
    expect(chest.progress.openedChests).toEqual([shallows.chest.id]);
    expect(chest.partyX).toBeCloseTo(hosts.chestX - 80);
    await tapRoomHost(page, shallows.chest.host);
    await page.waitForTimeout(600);
    expect((await snapshot(page)).player.coins).toEqual(chest.player.coins);
    await startFish(page);
    expect(await winWithAnswers(page)).toBeGreaterThan(0);
    expect((await snapshot(page)).progress.defeatedEncounters).toEqual(['silverpond-shallows-guardian']);
    expect((await snapshot(page)).partyX).toBeCloseTo(hosts.guardianX);
    await tapRoomHost(page, exitToBell);
    await waterReady(page, 'sp_bell_hub');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'artifacts/underwater/bell-hub.png' });
    await tapRoomHost(page, 'bellHost');
    await page.waitForFunction(name => (globalThis as any)[name].scene.keys.UnderwaterRoomScene.ui.modal, WORLD);
    await answerPearl(page, false);
    expect((await snapshot(page)).progress.bellNotes).toBe(0);
    for (let note = 1; note <= 3; note++) {
        await answerPearl(page, true);
        expect((await snapshot(page)).progress.bellNotes).toBe(note);
    }
    expect((await snapshot(page)).progress.puzzleAttempts).toBe(4);
    await page.evaluate(name => (globalThis as any)[name].scene.keys.UnderwaterRoomScene.leaveToMenu(), WORLD);
    await waitForScene(page, 'MenuScene');
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toBe(original);
});

const story = { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true };

test('a tablet on HTTP can enter the garden fight, use its fox shield and resume it after reload', async ({ page }) => {
    // Localhost is a secure context in Chromium; the tablet's plain LAN origin is not.
    await page.addInitScript(() => {
        if (typeof crypto.randomUUID === 'function') {
            Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });
        }
    });
    const roomId = 'sp_reed_garden';
    await openSeededGame(page, false, {}, {}, {
        storyProgress: story, activePet: 'pet_catacomb_A', ownedPets: ['pet_catacomb_A'], unlockedPets: ['catacomb_creature_A'],
        catacombFoxBonus: 1, catacombFoxJourney: { version: 1, awards: {}, lessons: { shield: { evidenceId: 'garden-shield', targetId: 'A1', earnedAt: 1 } } },
        underwaterProgress: {
            schemaVersion: 1, active: true, introSeen: true, roomId, entryId: 'canal',
            visitedRooms: [roomId], defeatedEncounters: [], openedChests: [], bellNotes: 0, puzzleAttempts: 0,
        } satisfies UnderwaterProgress,
    });
    const enterFight = async () => {
        await page.evaluate(name => (globalThis as any)[name].scene.keys.MenuScene.scene.start('UnderwaterRoomScene'), WORLD);
        await waterReady(page, roomId);
        const target = await page.evaluate(host => {
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            const { x, y } = scene.builder.get(host);
            return { x, y };
        }, rooms.rooms[roomId].encounter.host);
        await tap(page, target.x, target.y);
        // Report the actual game error immediately when a scene fails during creation.
        await expect.poll(async () => page.evaluate(() => document.getElementById('boot-error')?.textContent ||
            ((window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.foxSession ? 'ready' : 'loading')),
            { timeout: 15_000 }).not.toBe('loading');
        await expect(page.locator('#boot-error')).toBeHidden();
    };
    const checkpoint = () => page.evaluate(() => JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!).player.foxAbilityBattle);
    await enterFight();
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
    const first = await checkpoint();
    expect(first.battleId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(first.encounterKey).toContain(rooms.rooms[roomId].encounter.id);
    await tapPracticeControl(page, 'battleFoxshield');
    await expect.poll(checkpoint).toMatchObject({ battleId: first.battleId, ledger: { owners: { A: { used: { shield: true } } } } });
    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await page.reload(); await waitForScene(page, 'MenuScene');
    await enterFight();
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.foxSession.snapshot()))
        .toMatchObject({ battleId: first.battleId, ledger: { owners: { A: { used: { shield: true } } } } });
});

test('production co-op: guest protection, per-player learning and persistent room/chest/puzzle progress', async ({ page }) => {
    await openSeededGame(page, true, {}, {}, { storyProgress: story }, { storyProgress: { ...story, hasWaterBreathingScale: false } });
    await activateCoopSession(page, 'SilverpondTownMockScene');
    await page.evaluate(name => {
        const source = (globalThis as any)[name].scene.getScenes(true).at(-1);
        source.scene.start('UnderwaterRoomScene', { fromSurface: true });
    }, WORLD);
    await confirmDive(page);
    await waterReady(page);
    expect((await snapshot(page)).partyCount).toBe(2);
    await solveChest(page);
    await startFish(page);
    await page.evaluate(name => (globalThis as any)[name].scene.keys.BattleScene.debugInstantWin(), WORLD);
    await waitForScene(page, 'VictoryScene');
    await page.waitForTimeout(1650);
    await page.keyboard.press('Space');
    await waterReady(page);
    await tapRoomHost(page, exitToBell);
    await waterReady(page, 'sp_bell_hub');
    await tapRoomHost(page, 'bellHost');
    await page.waitForFunction(name => (globalThis as any)[name].scene.keys.UnderwaterRoomScene.ui.modal, WORLD);
    await answerPearl(page, true);
    expect(await page.evaluate(name => (globalThis as any)[name].scene.keys.UnderwaterRoomScene.ui.modal.getByName('activePuzzleSolver').getData('solverId'), WORLD)).toBe('B');
    await answerPearl(page, true);
    await tapBellControl(page, 'iconCloseHost');
    const slots = await page.evaluate(() => [0, 1].map(i => JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${i}`)!)));
    for (const slot of slots) {
        expect(slot.player.underwaterProgress).toMatchObject({ roomId: 'sp_bell_hub', bellNotes: 2, openedChests: ['shallows-chest'] });
        const attempts = Object.values(slot.mathStats.masteryData.problemRecords).flatMap((r: any) => r.attempts).filter((a: any) => a.context === 'underwater_bell');
        expect(attempts).toHaveLength(0);
        expect(slot.player.puzzleProgress.results.bell.attempts).toHaveLength(1);
    }
    expect(slots[1].player.storyProgress.hasWaterBreathingScale).toBe(false);
    // Preserve snapshots across a reload (the shared arena harness seeds at each navigation).
    await page.addInitScript(saves => saves.forEach((save, i) => localStorage.setItem(`littleMathAdventure_slot_${i}`, JSON.stringify(save))), slots);
    await page.reload();
    await waitForScene(page, 'MenuScene');
    await page.evaluate(name => (globalThis as any)[name].scene.keys.MenuScene.scene.start('UnderwaterRoomScene'), WORLD);
    await waterReady(page, 'sp_bell_hub');
    expect((await snapshot(page)).progress.bellNotes).toBe(2);
    expect((await snapshot(page)).partyCount).toBe(1);
});

test('losing a production fight recovers in the shallows without replaying looted chests', async ({ page }) => {
    await openSeededGame(page, false, {}, {}, { storyProgress: story });
    await page.evaluate(name => (globalThis as any)[name].scene.keys.MenuScene.scene.start('UnderwaterRoomScene', { fromSurface: true }), WORLD);
    await confirmDive(page);
    await waterReady(page);
    await solveChest(page);
    await startFish(page);
    await page.evaluate(name => (globalThis as any)[name].scene.keys.BattleScene.onDefeat(), WORLD);
    await waterReady(page);
    const state = await snapshot(page);
    expect(state.player.hp).toBe(state.player.maxHp);
    expect(state.progress.openedChests).toEqual(['shallows-chest']);
    expect(state.progress.defeatedEncounters).toEqual([]);
});

test('repair and hints advance the mechanism without manufacturing independent correct answers', async ({ page }) => {
    await openSeededGame(page, false, {}, {}, { storyProgress: story, coins: { copper: 5, silver: 0, gold: 0, pouch: 0 } });
    await page.evaluate(name => (globalThis as any)[name].scene.keys.MenuScene.scene.start('UnderwaterRoomScene', { roomId: 'sp_bell_hub' }), WORLD);
    await confirmDive(page);
    await waterReady(page);
    await page.evaluate(name => (globalThis as any)[name].scene.keys.UnderwaterRoomScene.scene.restart({ roomId: 'sp_bell_hub' }), WORLD);
    await waterReady(page, 'sp_bell_hub');
    await tapRoomHost(page, 'bellHost');
    const attempts = () => page.evaluate(() => {
        const save = JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!);
        return save.player.puzzleProgress?.results.bell?.attempts ?? [];
    });
    await answerPearl(page, false);
    expect(await attempts()).toHaveLength(1);
    await answerPearl(page, true);
    expect(await attempts()).toHaveLength(1);
    expect((await snapshot(page)).progress.bellNotes).toBe(1);
    await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.events.emit('update', 0, 30000); });
    await tapBellControl(page, 'iconFlowHintHost');
    await answerPearl(page, true);
    expect(await attempts()).toHaveLength(2);
    expect((await attempts())[1]).toMatchObject({firstCorrect:true,assisted:true});
    expect((await snapshot(page)).progress).toMatchObject({ bellNotes: 2, assistedPuzzleAttempts: 1 });
    await tapBellControl(page, 'iconCloseHost');
});
