import { finishVictory, victoryStep } from '../arena/helpers/victory-steps';
import type { Page } from 'playwright/test';
import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import { tap } from '../underwater/hands-on-helpers';

async function openLair(page: Page, completed: boolean, muted: boolean) {
    await openSeededGame(page, false, {}, {}, {}, {}, '/?renderer=canvas');
    // Also cover a cold start at the shrine without visiting the generic forest room first.
    await page.evaluate(async ({ completed, muted }) => {
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        gameAudio().setVolume('voice', muted ? 0 : 1);
        const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
        const journey = JourneySystem.getInstance();
        journey.startRoomJourney('verdant_forest', 'guardian_lair', true);
        if (completed) journey.setObjectState('guardian_lair', 'puzzle_offering', { completed: true, interacted: true });
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.getScenes(true).at(-1).scene.start('GuardianLairScene');
    }, { completed, muted });
    await waitForScene(page, 'GuardianLairScene');
    await page.waitForFunction(() => !(window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene.cameras.main.fadeEffect.isRunning);
}

async function tapSign(page: Page, sign: string) {
    const pos = await page.evaluate(sign => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).at(-1);
        const root = scene.children.getByName('trail-' + sign);
        return { x: root.x, y: root.y };
    }, sign);
    await tap(page, pos.x, pos.y);
}

test('sliding off the forest exit does not abandon the journey or activate the room beneath', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openSeededGame(page, false, {}, {}, {}, {}, '/?renderer=canvas');
    await page.evaluate(async () => {
        const { JourneySystem } = await import('/src/systems/JourneySystem.ts');
        JourneySystem.getInstance().startRoomJourney('verdant_forest', 'forest_edge', true);
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.getScenes(true).at(-1).scene.start('ForestRoomScene', { roomId: 'forest_edge' });
    });
    await waitForScene(page, 'ForestRoomScene');
    const show = async () => {
        await tapSign(page, 'forest_edge-left');
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRoomScene.children.getByName('gateStay'));
    };
    await show();
    const [leave, stay] = await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRoomScene;
        return ['gateLeave', 'gateStay'].map(id => {
            const node = s.children.getByName(id);
            return { x: node.x, y: node.y, height: node.height };
        });
    });
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.move(box.x + leave.x * box.width / 1280, box.y + leave.y * box.height / 720);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .87, box.y + box.height * .6);
    await page.mouse.up();
    await tapSign(page, 'forest_edge-left');
    await tap(page, stay.x, stay.y + stay.height * .4);
    expect(await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRoomScene;
        return [s.journeySystem.getCurrentRoom(), s.isWalking, !!s.children.getByName('gateStay')];
    })).toEqual(['forest_edge', false, false]);
    await show();
    await tap(page, leave.x, leave.y);
    await waitForScene(page, 'TownScene');
});

test('phone altar keeps the other two gems, validates only on confirmation and records a single first answer', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openLair(page, false, true);
    // The exact board used for the art review. Only this fixture fixes a target.
    const controls = await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene;
        const values = [8, 3, 6, 2, 9, 5];
        s.puzzleInstance.payload = { target: 15, count: 3, values, items: values.map(value => ({ value, emoji: '💎' })) };
        const position = (id: string) => {
            const node = s.sceneBuilder.get(id + 'Host');
            return { x: node.x, y: node.y };
        };
        return {
            confirm: position('ritualButton'),
            gems: values.map((_, i) => position('ritualCrystal' + i)),
            slot: position('ritualSlot2'),
        };
    });
    const read = () => page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene;
        const a = s.altar, p = s.puzzleInstance;
        return {
            choices: p.state.selection, completed: p.completed, first: p.firstCorrect,
            enabled: a.button.input.enabled, sum: a.sum.visible ? a.sum.text : null, pending: a.question.visible,
            tries: s.gameState.getPlayer().puzzleProgress?.results.sum_selection?.attempts.length ?? 0,
        };
    });
    await tapSign(page, 'guardian_lair-right');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene.phase === 'puzzle');
    expect(await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuardianLairScene;
        // The guardian's native pose faces left. The hero's faces right.
        return [s.player.x < s.guardian.x, s.player.flipX, s.guardian.flipX];
    })).toEqual([true, false, false]);
    const { confirm, gems, slot } = controls;
    const gem = (index: number, x = 0, y = 0) => tap(page, gems[index].x + x, gems[index].y + y);
    const check = () => tap(page, confirm.x, confirm.y);
    await check();
    expect(await read()).toMatchObject({ choices: [], enabled: false, tries: 0 });
    await gem(0, -71, 62);
    await gem(3, 69, -55);
    await gem(2);
    expect(await read()).toMatchObject({ choices: [0, 3, 2], enabled: true, pending: true, tries: 0 });
    await check();
    expect(await read()).toMatchObject({ sum: '16', first: false, tries: 1, enabled: false });
    await tap(page, slot.x, slot.y);
    await gem(1);
    await check();
    expect(await read()).toMatchObject({ choices: [0, 3, 1], sum: '13', first: false, tries: 1 });
    await gem(1);
    expect(await read()).toMatchObject({ choices: [0, 3], sum: null, enabled: false });
    await gem(5);
    await check();
    expect(await read()).toMatchObject({ choices: [0, 3, 5], completed: true, first: false, tries: 1 });
    await waitForScene(page, 'BattleScene');
});

test('return from a saved guardian room to the grove and point out its blocking enemy', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openLair(page, true, true);
    await tapSign(page, 'guardian_lair-left');
    await waitForScene(page, 'ForestRoomScene');
    await tapSign(page, 'ancient_grove-right');
    expect(await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestRoomScene;
        return [scene.roomId, scene.isWalking, scene.children.getByName('trail-ancient_grove-right').getData('locked')];
    })).toEqual(['ancient_grove', false, true]);
});

for (const muted of [false, true]) {
    test('guardian plays phase voices only with speech enabled, and keeps the same fight · ' + (muted ? 'silent' : 'spoken'), async ({ page }) => {
        await openLair(page, true, muted);
        await tapSign(page, 'guardian_lair-awake');
        await waitForScene(page, 'BattleScene');
        if (await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.awaitingPracticeChoice)) {
            await tap(page, 640, 630);
        }
        const waitTurn = (phase: number) => page.waitForFunction(phase => {
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            return b.currentBossPhase === phase && b.battleState.phase === 'player_turn' && !b.foxBossTransition && !b.awaitingPracticeChoice;
        }, phase, { timeout: 35_000 });
        const hit = async (mistake = false) => page.evaluate(mistake => {
            // Supply a completed math batch's damage. Play the real hit, regeneration, transition, shield and counter.
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            const enemy = b.battleState.enemies[0];
            b.battleState.damageDealt = enemy.hp + enemy.defense;
            b.lastAnswerCorrect = !mistake;
            b.setPhase('player_attack');
        }, mistake);
        const voices = () => page.evaluate(async () => {
            const { gameAudio } = await import('/src/audio/AudioDirector.ts');
            const audio = gameAudio();
            return {
                busy: audio.voiceBusy,
                ids: audio.snapshot().events.filter(e => e.type === 'voice' && e.id.startsWith('vo.verdant.')).map(e => e.id),
            };
        });
        await waitTurn(0);
        if (!muted) await expect.poll(async () => (await voices()).ids).toEqual(['vo.verdant.wake']);
        await expect.poll(async () => (await voices()).busy).toBe(false);
        for (const phase of [1, 2]) {
            await hit(phase === 1);
            await page.waitForFunction(phase => {
                const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
                return b.currentBossPhase === phase && b.foxBossTransition?.applied;
            }, phase, { timeout: 30_000 });
            const phaseState = await page.evaluate(() => {
                const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
                const visible = b.children.list.filter((x: any) => x.type === 'Text' && x.visible && x.alpha > 0);
                return { hp: b.battleState.enemies[0].hp, labels: visible.map((x: any) => x.text).join(' ') };
            });
            expect(phaseState.hp).toBeGreaterThan(0);
            expect(phaseState.labels).not.toMatch(/Vzdor|Zuřivost|Last Stand|Vengeful|[Ff]áz[ei]/);
            await waitTurn(phase);
            await expect.poll(async () => (await voices()).busy).toBe(false);
        }
        await hit();
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.lastStandTriggered);
        expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.enemies[0].hp)).toBe(1);
        await waitTurn(2);
        await expect.poll(async () => (await voices()).busy).toBe(false);
        expect((await voices()).ids).toEqual(muted ? [] : [
            'vo.verdant.wake', 'vo.verdant.fury', 'vo.verdant.strike', 'vo.verdant.stand', 'vo.verdant.saved',
        ]);
        await hit();
        await waitForScene(page, 'VictoryScene');
        expect((await victoryStep(page)).kind).toBe('shared');
        const receipt = await page.evaluate(async () => {
            const { StorySystem } = await import('/src/systems/StorySystem.ts');
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
            const { x, y } = scene.children.getByName('twoPaths').getByName('pathContinue');
            return { x, y, next: scene.victoryData.returnScene, coins: scene.victoryData.goldReward,
                claimed: StorySystem.getInstance().getProgress().hasClaimedForestCrystal };
        });
        expect(receipt.next).toBe('ForestCrystalRewardScene');
        expect(receipt.coins).toBeGreaterThan(0);
        expect(receipt.claimed).toBe(false);
        await tap(page, receipt.x, receipt.y);
        await finishVictory(page);
        await waitForScene(page, 'ForestCrystalRewardScene');
        await page.waitForFunction(() => {
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
            return scene.film?.picture.metadata?.mediaTime > 0.35 || scene.children.getByName('forestFilmStill');
        });
        const mix = await page.evaluate(async () => {
            const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio().snapshot();
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
            if (!scene.game.device.video.mp4) return { stills: !!scene.children.getByName('forestFilmStill') };
            const tracks = scene.film?.sound?.tracks;
            return { music: audio.music, ambience: audio.ambience, decks: audio.decks,
                voice: tracks?.some((t: any) => t.channel === 'voice' && !!t.source) };
        });
        if ('stills' in mix) expect(mix.stills).toBe(true);
        else expect(mix).toEqual({ music: null, ambience: null, decks: [], voice: !muted });
    });
}
