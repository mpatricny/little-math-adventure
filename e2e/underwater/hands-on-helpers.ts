import type { Page } from 'playwright/test';

export async function tap(page: Page, x: number, y: number): Promise<void> {
    await page.waitForTimeout(90);
    const box = await page.locator('canvas').boundingBox();
    if (!box) throw new Error('Missing game canvas');
    await page.touchscreen.tap(box.x + x / 1280 * box.width, box.y + y / 720 * box.height);
}

/** Opens the chest of the room the hero is in and solves its word lock. */
export async function solveChest(page: Page): Promise<void> {
    await tapRoomHost(page, await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.room.chest.host as string));
    await solveOpenChest(page);
}

export async function solveOpenChest(page: Page, onSolved?: () => Promise<void>): Promise<void> {
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest);
    const length = await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest.clues.length);
    for (let i = 0; i < length; i++) {
        const wheel = await page.evaluate(i => {
            const chest = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest;
            const choices = chest.options[i];
            const answer = [...chest.clues].sort((a: any, b: any) => a.value - b.value).map((clue: any) => clue.letter);
            const host = chest.builder.get(`wordWheel${i}Host`);
            return { x: host.x, y: host.y, turns: (choices.indexOf(answer[i]) - choices.indexOf(chest.letters[i]) + choices.length) % choices.length };
        }, i);
        for (let turn = 0; turn < wheel.turns; turn++) {
            await tap(page, wheel.x, wheel.y);
            await page.waitForFunction(i => !(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest.wheels[i].animating, i);
        }
    }
    const unlock = await page.evaluate(() => {
        const host = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.wordChest.builder.get('iconUnlockHost');
        return { x: host.x as number, y: host.y as number };
    });
    await tap(page, unlock.x, unlock.y);
    await onSolved?.();
    await page.waitForFunction(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s.progress().openedChests.includes(s.room.chest.id) && !s.ui.modal;
    });
}

export async function answerPearl(page: Page, correct: boolean, waitForNext = true): Promise<void> {
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.bellPuzzle?.phase === 'building');
    const data = await page.evaluate(correct => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const p = s.bellPuzzle, c = p.challenge;
        let plan = c.solutions[0];
        if (!correct) {
            plan = c.cards.flatMap((_: number, i: number) => c.cards.map((__: number, j: number) => [i, j]))
                .find(([i, j]: number[]) => i !== j && !c.solutions.some(([a, b]: number[]) => a === i && b === j));
        }
        const point = (id: string) => { const h = p.builder.get(id); return { x: h.x, y: h.y }; };
        return { attempt: s.progress().puzzleAttempts,
            clear: p.selected.flatMap((v: number | null, i: number) => v === null ? [] : [point(`flowStep${i}Host`)]),
            cards: plan.map((i: number) => point(`flowCard${i}Host`)), bell: point('bellInstrumentHost') };
    }, correct);
    for (const point of [...data.clear, ...data.cards]) await tap(page, point.x, point.y);
    await tap(page, data.bell.x, data.bell.y);
    await page.waitForFunction(attempt => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.progress().puzzleAttempts === attempt + 1, data.attempt);
    if (waitForNext) await page.waitForFunction(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return !s.bellPuzzle || s.bellPuzzle.phase === 'building';
    });
}

/** Taps a named element of the room's own layout, wherever the scene editor has put it. */
export async function tapRoomHost(page: Page, id: string): Promise<void> {
    const point = await page.evaluate(id => {
        const host = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.builder.get(id);
        if (!host) throw new Error(`The room has no element called ${id}`);
        return { x: host.x as number, y: host.y as number };
    }, id);
    await tap(page, point.x, point.y);
}

/** Acknowledges the picture that explains the dive, the way a child would: by tapping its OK. */
export async function confirmDive(page: Page): Promise<void> {
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui?.confirmation?.enabled);
    const point = await page.evaluate(() => {
        const root = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.confirmation.root;
        return { x: root.x as number, y: root.y as number };
    });
    await tap(page, point.x, point.y);
}

/**
 * Fights the running battle to its end through the math board: starts every attack, gives the right answer
 * to every problem (blocks included) and presses on after each one, as the board now asks. Returns how many
 * answers it gave; the caller checks which scene the battle ended in.
 *
 * The guardians are balanced for a hero in full gear and take a hundred answers or more to bring down, so
 * a test that is about what a victory leads to passes `enemyHp` to start them nearly beaten. Nothing else
 * about the battle is touched.
 */
export async function fightWithAnswers(page: Page, options: { enemyHp?: number; speed?: number; timeout?: number; usePotion?:boolean } = {}): Promise<number> {
    await page.waitForFunction(() => {
        const battle = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return battle.scene.isActive() && battle.battleState?.enemies?.length > 0 && Boolean(battle.mathBoard);
    });
    if (options.enemyHp !== undefined) await page.evaluate(hp => {
        const battle = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        battle.battleState.enemies.forEach((enemy: any) => { enemy.hp = Math.min(enemy.hp, hp); });
    }, options.enemyHp);
    let answers = 0;
    const until = Date.now() + (options.timeout ?? 60_000);
    while (Date.now() < until) {
        const step = await page.evaluate(({speed,usePotion}) => {
            const battle = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            if (!battle.scene.isActive()) return 'over';
            battle.time.timeScale = speed; battle.tweens.timeScale = speed;
            const board = battle.mathBoard;
            if (board.getContainer().visible) {
                const problem = board.problems[board.currentProblemIndex];
                if (board.acceptingAnswer && problem) { board.submitChoice(problem.choices.indexOf(problem.answer)); return 'answered'; }
                // One problem at a time: the board waits for its arrow before it shows the next.
                board.sequentialView?.advance();
            } else if (['player_turn', 'player_b_turn'].includes(battle.battleState.phase)) {
                if (usePotion) {
                    const state = battle.battleState;
                    const health = state.phase === 'player_turn' ? state.playerHp : state.playerBHp;
                    const owner = battle.gameState.getPlayer();
                    if (owner.potions && health <= owner.maxHp * .34) battle.usePotion();
                }
                battle.onAttackClicked();
            }
            else if (['pet_turn', 'pet_b_turn'].includes(battle.battleState.phase)) battle.onPetAttackClicked();
            return 'waiting';
        }, {speed:options.speed ?? 4,usePotion:options.usePotion});
        if (step === 'over') break;
        if (step === 'answered') answers++;
        await page.waitForTimeout(120);
    }
    return answers;
}
