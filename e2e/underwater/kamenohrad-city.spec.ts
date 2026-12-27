import { expect, test, type Page } from 'playwright/test';
import guild from '../../docs/design-drafts/silverpond-passage-v4/revize/varianty/cech/scenes.json';

function city(page: Page, touch = false) {
    const town = page.frameLocator('#kamenohrad').frameLocator('iframe').first();
    const desk = town.frameLocator('.practiceBoard');
    const canvas = desk.locator('canvas');
    const state = () => expect.poll(() => desk.locator('body').evaluate(b => JSON.parse(b.dataset.state ?? '{}')));
    const tap = async (x: number, y: number) => {
        const box = (await canvas.boundingBox())!;
        const point = [box.x + x * box.width / 1280, box.y + y * box.height / 720] as const;
        if (touch) await page.touchscreen.tap(...point);
        else await page.mouse.click(...point, { delay: 75 });
    };
    const checkSize = async () => expect(await canvas.boundingBox()).toEqual(await town.locator('.practiceBoard').boundingBox());
    return { town, canvas, state, tap, checkSize };
}

test('K03 fits the whole guild and switches to the second learning map', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/?zkouska=cech&renderer=canvas');
    const { state, tap, checkSize } = city(page, info.project.use.hasTouch);
    await state().toMatchObject({ phase: 'hall', owner: 1 });
    await checkSize();
    const click = async (id: string) => {
        const host = guild.elements.find(h => h.id === id)!;
        await tap(host.x, host.y);
    };
    await click('coopSwitchHost');
    await state().toMatchObject({ phase: 'hall', owner: 2 });
    await page.screenshot({ path: `artifacts/coop-v2/${info.project.name}-guild.png` });
    await click('learningButtonHost');
    await state().toMatchObject({ phase: 'learning', viewOwner: 2 });
    expect(errors).toEqual([]);
});

// Keep both outer frames in the test. The standalone counter cannot exercise
// the family ledger, room dimensions or checkpoint recovery.
test('K02 gives each player a token and remembers the greeting and both exchanges', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/?zkouska=zbrojnice&renderer=canvas');
    const { town, canvas, state, tap, checkSize } = city(page, info.project.use.hasTouch);
    const lab = town.locator('.authorLab');
    const control = async (id: string) => {
        const hit = town.locator(`[data-control="${id}"]`);
        await expect(hit).toBeVisible();
        const box = (await hit.boundingBox())!;
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    await control('work');
    await expect(lab).toHaveAttribute('data-speech', 'k02.1');
    await control('market');
    await state().toMatchObject({ owner: 1, courier: true, phase: 'stock' });
    await checkSize();
    await tap(155, 525);
    await state().toMatchObject({ owner: 2, courier: true });
    for (const owner of [2, 1]) {
        if (owner === 1) {
            await tap(155, 525);
            await state().toMatchObject({ owner, courier: true });
        }
        await tap(167, 190);
        await state().toMatchObject({ owner, phase: 'payment' });
        await page.screenshot({ path: `artifacts/coop-v2/${info.project.name}-token-${owner}.png` });
        await tap(520, 660);
        await state().toMatchObject({ owner, courier: false, redeemed: 'sword-amber' });
    }
    await tap(82, 645);
    await expect(canvas).toHaveCount(0);
    await page.reload();
    await expect(lab).toHaveAttribute('data-speech', 'k02.4');
    await expect(town.locator('[data-control=work]')).toHaveCount(0);
    await control('market');
    const stats = [{ weapon: 'sword-amber', coins: 0, mana: 17 }, { weapon: 'sword-amber', coins: 0, mana: 38 }];
    await state().toMatchObject({ owner: 1, courier: false, stats });
    await tap(155, 525);
    await state().toMatchObject({ owner: 2, courier: false, stats });
    expect(errors).toEqual([]);
});
