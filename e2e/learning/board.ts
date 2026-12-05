import type { Page } from 'playwright/test';
import { tapNamed } from '../catacombs/helpers/observatory';

/**
 * Where a math board lives under `game.scene.keys`, for example `BattleScene.mathBoard` or
 * `GuildScene.illustratedTrialBoard`.
 *
 * Every board a player meets now shows one problem at a time on the illustrated parchment: three or
 * four answer buttons, and after each answer an arrow that must be pressed before the next problem
 * (or the end of the batch) comes.
 */
export type BoardPath = string;

type Pointer = 'mouse' | 'touch';

async function press(page: Page, point: { x: number; y: number }, pointer: Pointer): Promise<void> {
    // Phaser commits new hit areas at the end of the frame that created them.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const box = (await page.locator('canvas').first().boundingBox())!;
    const x = box.x + point.x * box.width / 1280, y = box.y + point.y * box.height / 720;
    if (pointer === 'touch') await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
}

/** Waits until the board takes an answer to its current problem. */
export async function boardReady(page: Page, path: BoardPath): Promise<void> {
    await page.waitForFunction(path => {
        const board = path.split('.').reduce((o: any, key: string) => o?.[key], (window as any).__LITTLE_MATH_GAME__.scene.keys);
        return board?.acceptingAnswer === true;
    }, path);
}

/** The middle of one answer button of the current problem, in game coordinates (1280 x 720). */
export async function answerPoint(page: Page, path: BoardPath, choice: number | 'right' | 'wrong'): Promise<{ x: number; y: number; index: number }> {
    await boardReady(page, path);
    return page.evaluate(({ path, choice }) => {
        const board = path.split('.').reduce((o: any, key: string) => o[key], (window as any).__LITTLE_MATH_GAME__.scene.keys);
        const problem = board.problems[board.currentProblemIndex];
        const index = typeof choice === 'number' ? choice
            : problem.choices.findIndex((value: number) => (value === problem.answer) === (choice === 'right'));
        const matrix = board.sequentialView.buttons[index].root.getWorldTransformMatrix();
        return { x: matrix.tx as number, y: matrix.ty as number, index };
    }, { path, choice });
}

/** Presses one answer of the current problem with a real pointer and returns which one it was. */
export async function pressAnswer(page: Page, path: BoardPath, choice: number | 'right' | 'wrong' = 'right',
    pointer: Pointer = 'mouse'): Promise<number> {
    const point = await answerPoint(page, path, choice);
    await press(page, point, pointer);
    return point.index;
}

/** Waits for the board's arrow to be offered after an answer and presses it. */
export async function pressNext(page: Page, path: BoardPath, pointer: Pointer = 'mouse'): Promise<void> {
    await page.waitForFunction(path => {
        const board = path.split('.').reduce((o: any, key: string) => o?.[key], (window as any).__LITTLE_MATH_GAME__.scene.keys);
        const view = board?.sequentialView;
        return view?.state.pendingNext === true && view.next.enabled === true;
    // A wrong comparison is first played out on its pictures, which can take several seconds.
    }, path, { timeout: 20_000 });
    const point = await page.evaluate(path => {
        const board = path.split('.').reduce((o: any, key: string) => o[key], (window as any).__LITTLE_MATH_GAME__.scene.keys);
        const matrix = board.sequentialView.next.root.getWorldTransformMatrix();
        return { x: matrix.tx as number, y: matrix.ty as number };
    }, path);
    await press(page, point, pointer);
}

/**
 * Answers through the board's own entry point (the one mouse, touch and the phone controller all end in)
 * and then lets the answer's feedback finish, for tests that are about what an answer does rather than
 * about the pointer. `time` fixes how long the answer is counted to have taken.
 */
export async function submitAnswer(page: Page, path: BoardPath, choice: number | 'right' | 'wrong' = 'right',
    time?: number): Promise<number> {
    await boardReady(page, path);
    return page.evaluate(({ path, choice, time }) => {
        const board = path.split('.').reduce((o: any, key: string) => o[key], (window as any).__LITTLE_MATH_GAME__.scene.keys);
        const problem = board.problems[board.currentProblemIndex];
        const index = typeof choice === 'number' ? choice
            : problem.choices.findIndex((value: number) => (value === problem.answer) === (choice === 'right'));
        if (time !== undefined) board.activeTimeMs = time;
        board.submitChoice(index);
        return index as number;
    }, { path, choice, time });
}

/**
 * Waits for the first turn of a battle that has just been started. Players who have been shown the
 * two paths are first asked whether to train or to go on; every one of them goes on.
 */
export async function beginBattle(page: Page): Promise<void> {
    await page.waitForFunction(() => {
        const battle = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return battle.battleState?.phase === 'player_turn' || battle.practiceChoice?.state.screen === 'choice';
    });
    const asked = await page.evaluate(() =>
        ((window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.practiceChoice?.state.choices.length ?? 0) as number);
    if (asked) {
        for (const player of asked > 1 ? ['A', 'B'] : ['Solo']) await tapNamed(page, 'practiceChoiceProgress' + player);
        await tapNamed(page, 'practiceChoiceConfirm');
    }
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
}
