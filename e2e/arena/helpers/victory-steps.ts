import type { Page } from 'playwright/test';

export async function victoryStep(page: Page) {
    const handle = await page.waitForFunction(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
        if (!scene?.sys.isActive()) return { kind: 'finished' };
        const root = scene.children.getByName('twoPaths');
        if (!root) return scene.remoteContinueReady ? { kind: 'legacy' } : false;
        const button = root.list.find((o: any) => /^path(Continue|GuildContinue|Progress)$/.test(o.name) && o.input?.enabled);
        if (!button || !root.getData('ready')) return false;
        return { kind: root.getData('kind'), owner: root.getData('owner'), art: root.getData('art'),
            rescued: root.getData('rescued'), button: button.name };
    }, undefined, { timeout: 14000 });
    return handle.jsonValue();
}

/** Follow the shared reward and all personal cards. A first-time offer
 * defaults to continuing progression in scenarios not testing a selection. */
export async function finishVictory(page: Page) {
    const steps = [];
    for (let i = 0; i < 20; i++) {
        const step = await victoryStep(page);
        if (!step || step.kind === 'finished') return steps;
        steps.push(step);
        if (step.kind === 'choice') {
            const point = await page.evaluate(() => {
                const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene;
                const button = scene.children.getByName('twoPaths').getByName('pathProgress');
                return button.getWorldTransformMatrix().transformPoint(0, 0);
            });
            const box = (await page.locator('#game-container canvas').boundingBox())!;
            await page.mouse.click(box.x + point.x * box.width / 1280, box.y + point.y * box.height / 720);
        } else {
            await page.keyboard.press('Space');
            if (step.kind === 'legacy') return steps;
        }
    }
    throw new Error('Victory did not finish: ' + JSON.stringify(steps));
}
