import { test, expect, openSeededGame, waitForScene, activateCoopSession } from '../arena/helpers/arena-harness';
import { clickGamePoint, nextBattleControl } from '../helpers/battle-controls';
import { seedModuleEvidence, solve, tapNamed, waitForQuestion } from './helpers/observatory';
import type { Page } from 'playwright/test';

const foxOwner = { unlockedPets: ['catacomb_creature_A'], ownedPets: ['pet_catacomb_A'], activePet: 'pet_catacomb_A' };
const shot = (page: Page, name: string) => page.screenshot({ path: `artifacts/fox-progression/${name}.png` });

async function clickPoint(page: Page, point: { x: number; y: number }) {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(box.x + point.x * box.width / 1280, box.y + point.y * box.height / 720);
}

/** Starts one module trial of A1; the trial is today's timed constellation. */
async function startTrial(page: Page, examType: string) {
    await page.evaluate(examType => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.getScenes(true).at(-1).scene.start('CatacombTrialScene', { examType, subAtomId: 'A1' });
    }, examType);
    await waitForScene(page, 'CatacombTrialScene');
    await waitForQuestion(page);
}

/** Answers every question of the running trial correctly with real touches and waits for the verdict. */
async function passTrial(page: Page): Promise<number> {
    const total = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round.batch.rules.total as number);
    for (let i = 0; i < total; i++) await solve(page);
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene;
        return s.resultShown && Boolean(s.children.getByName('catacombTrialPanel'));
    });
    return total;
}

async function startBattle(page: Page, defense = 2) {
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.getScenes(true).at(-1).scene.start('BattleScene', { fromArena: true, arenaLevel: 1, wave: 0 });
    });
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
    await page.evaluate(defense => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        b.battleState.enemies.forEach((e: any) => { e.hp = e.maxHp = 1000; e.defense = defense; });
    }, defense);
}

async function petAttack(page: Page, owner: 'A' | 'B', power: number, name: string) {
    await page.evaluate(async owner => {
        const { ProblemDatabase } = await import('/src/systems/ProblemDatabase.ts');
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        b.setPhase(owner === 'A' ? 'pet_turn' : 'pet_b_turn');
        // Fix only the exercise draw after switching owner; exercise the complete attack path.
        const key = ProblemDatabase.getInstance().getProblemsForForm('A1', 'result_unknown')[0].key;
        b.getCoopSafeMasterySystem().drawFromReviewPool = () => [key];
    }, owner);
    // On the companion's turn the dock's one action button is hers and its badge carries her attack.
    expect(await page.evaluate(() => {
        const dock = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleActionDock;
        return { actor: dock.attackRoot.getData('actorKind'), pet: dock.attackRoot.getData('petId'), power: dock.powerBadge.text.text };
    })).toEqual({ actor: 'pet', pet: 'pet_catacomb_A', power: String(power) });
    await shot(page, `${name}-dock`);
    await clickPoint(page, await page.evaluate(() => {
        const root = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleActionDock.attackRoot;
        return { x: root.x, y: root.y };
    }));
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.acceptingAnswer);
    const before = await page.evaluate(() => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        const { hp, defense } = b.battleState.enemies[0];
        return { hp, defense, power: b.petMathProblem.damageMultiplier as number };
    });
    expect(before.power).toBe(power);
    await shot(page, `${name}-problem`);
    // The right answer, then the board's arrow: only then does she strike.
    await expect.poll(async () => {
        const control = await nextBattleControl(page);
        if (control.kind === 'answer' || control.kind === 'next') await clickGamePoint(page, control);
        return page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.enemies[0].hp);
    }, { timeout: 20_000 }).toBe(before.hp - Math.max(0, power - before.defense));
    // Wait for the real attack return before starting the next owner's turn.
    await page.waitForFunction(() => !['pet_attack', 'pet_b_attack', 'pet_math', 'pet_b_math'].includes((window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase));
}

test('a saved, untrained fox displays and deals one attack', async ({ page }) => {
    await openSeededGame(page, false, {}, {}, { ...foxOwner, catacombFoxBonus: 0 });
    await startBattle(page, 0);
    await petAttack(page, 'A', 1, 'rescued-fox');
});

for (const renderer of ['canvas', 'webgl']) test(`fox gains +1 on repeated fluency/mastery runs, reloads and attacks: ${renderer}`, async ({ page }) => {
    await openSeededGame(page, false, {}, {}, { ...foxOwner, seenGuides: ['pythia.intro.v1'], catacombPetUpgrades: { A: 2, B: 4 } });
    if (renderer === 'canvas') { await page.goto('/?renderer=canvas'); await waitForScene(page, 'MenuScene'); }
    // A1 is ready for its fluency trial; passing it makes it ready for the mastery trial.
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const state = GameStateManager.getInstance();
        state.loadSlot(0);
        Object.assign(state.getMasteryData()!.subAtoms.A1, { state: 'secure', examBestMedal: 'gold' });
        state.save();
    });
    await seedModuleEvidence(page, 'A1');
    for (const [index, exam] of ['fluency_challenge', 'mastery_challenge'].entries()) {
        await startTrial(page, exam);
        const total = await passTrial(page);
        const reward = await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene;
            const panel = s.children.getByName('catacombTrialPanel');
            const find = (o: any, name: string): any => o.name === name ? o : o.list?.map((child: any) => find(child, name)).find(Boolean);
            const detail = find(panel, 'observatoryResultDetail'), score = find(panel, 'observatoryResultScore');
            return { outcome: panel.getData('outcome'), detail: detail?.text, score: score.text, fits: [detail, score].every(t => {
                const host = t.getData('safeRegion'), bounds = t.getBounds();
                return bounds.width <= host.width && bounds.height <= host.height && t.frame.source.resolution === 2;
            }), saved: JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!).player.catacombFoxBonus };
        });
        expect(reward).toEqual({ outcome: 'won', detail: `Útok ${5 + index} → ${6 + index}`, score: `${total}/${total}`, fits: true, saved: 5 + index });
        await shot(page, `${renderer}-reward-${index + 1}`);
        await page.setViewportSize({ width: 1024, height: 768 });
        await page.waitForTimeout(250);
        await shot(page, `${renderer}-reward-${index + 1}-tablet`);
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.waitForTimeout(250);
        await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene;
            // A round that reports its end a second time cannot pay twice.
            s.finish(s.round.batch, s.round.questions); s.finish(s.round.batch, s.round.questions);
        });
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!).player.catacombFoxBonus)).toBe(5 + index);
        await tapNamed(page, index === 1 ? 'catacombSecondary' : 'catacombPrimary');
        await waitForScene(page, 'GuildScene');
    }

    await page.evaluate(() => sessionStorage.setItem('lma-e2e-preserve-saves', 'true'));
    await page.reload(); await waitForScene(page, 'MenuScene');
    expect(await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        return GameStateManager.getInstance().getPlayer().catacombFoxBonus;
    })).toBe(6);
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('PythiaWorkshopScene'));
    await waitForScene(page, 'PythiaWorkshopScene');
    await page.locator('.pythia-atelier #guide').click();
    await expect(page.locator('.pythia-atelier')).toHaveAttribute('data-site', 'fox-den');
    await expect(page.locator('#companion')).toHaveCount(0);
    await shot(page, `${renderer}-workshop`);
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.PythiaWorkshopScene.scene.start('TownScene'));
    await waitForScene(page, 'TownScene');
    const book = await page.evaluate(async () => {
        const { WalkingSceneHud } = await import('/src/ui/WalkingSceneHud.ts');
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        return (WalkingSceneHud.prototype as any).createPlayerView.call({ scene: (window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene }, GameStateManager.getInstance().getPlayer());
    });
    expect(book.petAttack).toBe(7);
    await startBattle(page);
    await petAttack(page, 'A', 7, `${renderer}-trained-fox`);
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.cache.json.get('pets').find((p: any) => p.id === 'pet_catacomb_A').damageMultiplier)).toBe(1);
});

test('co-op foxes keep their owners’ saved attack and subtract enemy defense once', async ({ page }) => {
    await openSeededGame(page, true, {}, {}, { ...foxOwner, catacombFoxBonus: 2 }, { ...foxOwner, catacombFoxBonus: 7 });
    await activateCoopSession(page);
    await startBattle(page);
    await petAttack(page, 'A', 3, 'coop-A');
    await petAttack(page, 'B', 8, 'coop-B');
    expect(await page.evaluate(() => [0, 1].map(slot => JSON.parse(localStorage.getItem(`littleMathAdventure_slot_${slot}`)!).player.catacombFoxBonus))).toEqual([2, 7]);
});
