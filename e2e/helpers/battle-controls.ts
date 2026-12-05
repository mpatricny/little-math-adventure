import type { Page } from 'playwright/test';

/** What a player would press next in the running battle, at game coordinates (1280 x 720). */
export type BattleControl =
    | { kind: 'done' }
    | { kind: 'wait'; phase: string }
    | { kind: 'attack' | 'next'; x: number; y: number; phase: string }
    | { kind: 'answer'; x: number; y: number; phase: string; player?: 'A' | 'B'; problem: any };

/**
 * Reads the one control that moves the battle on right now: the attack button on a hero's turn, the
 * right answer while the math board waits for one, or the board's arrow once an answer has been shown.
 * It only reports where the control is; the test presses it, so the game's own input path is exercised.
 */
export function nextBattleControl(page: Page): Promise<BattleControl> {
    return page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        const battle = game.scene.keys.BattleScene;
        if (!game.scene.isActive('BattleScene') || battle.battleState.phase === 'victory') return { kind: 'done' as const };
        const phase = battle.battleState.phase as string, board = battle.mathBoard;
        const middle = (object: any) => {
            const matrix = object.getWorldTransformMatrix();
            return { x: matrix.tx as number, y: matrix.ty as number };
        };
        if (board?.container.visible) {
            const problem = board.problems[board.currentProblemIndex];
            const index = problem ? problem.choices.indexOf(problem.answer) : -1;
            const player = battle.coopSession?.getActivePlayer?.() as 'A' | 'B' | undefined;
            if (board.sequential) {
                // One problem at a time: after each answer the board waits for its arrow.
                const view = board.sequentialView;
                if (view.state.pendingNext && view.next.enabled) return { kind: 'next' as const, phase, ...middle(view.next.root) };
                const button = view.buttons[index];
                if (board.acceptingAnswer && button?.enabled) return { kind: 'answer' as const, phase, player, problem, ...middle(button.root) };
            } else {
                const button = board.problemRows[board.currentProblemIndex]?.buttons[index];
                if (button?.getData('bg')?.input?.enabled) {
                    const bounds = button.getBounds();
                    return { kind: 'answer' as const, phase, player, problem, x: bounds.centerX as number, y: bounds.centerY as number };
                }
            }
            return { kind: 'wait' as const, phase };
        }
        if (phase === 'player_turn' || phase === 'player_b_turn') {
            const root = battle.battleActionDock.attackRoot;
            return { kind: 'attack' as const, phase, x: root.x as number, y: root.y as number };
        }
        return { kind: 'wait' as const, phase };
    });
}

/** Presses a point given in game coordinates with the mouse. */
export async function clickGamePoint(page: Page, point: { x: number; y: number }): Promise<void> {
    const box = (await page.locator('canvas').first().boundingBox())!;
    await page.mouse.click(box.x + point.x * box.width / 1280, box.y + point.y * box.height / 720);
}
