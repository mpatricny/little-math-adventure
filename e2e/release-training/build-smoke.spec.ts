import { test, expect } from 'playwright/test';
import { isolateDevProfile } from '../helpers/isolated-dev-profile';

test('one missing hashed scene module during rollout gets a fresh document and preserves storage', async ({ page }) => {
    await isolateDevProfile(page);
    let attempts = 0;
    await page.route(/\/assets\/pilotScenes-[\w-]+\.js$/, route => ++attempts === 1
        ? route.fulfill({ status: 404 }) : route.continue());
    await page.addInitScript(() => {
        const key = 'rollout-marker';
        localStorage.setItem(key, String(Number(localStorage.getItem(key)) + 1));
    });
    await page.goto('/?renderer=canvas');
    await expect(page.locator('canvas[data-scene="MenuScene"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#boot-error')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('rollout-marker'))).toBe('2');
    expect(attempts).toBe(2);
});

for (const canvas of [false, true]) test(`packaged pilot opens and normally refreshes in ${canvas ? 'tablet Canvas' : 'desktop WebGL'}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
        if (new URL(response.url()).pathname.startsWith('/assets/') && !response.ok()) {
            errors.push(`asset ${response.status()}: ${new URL(response.url()).pathname}`);
        }
    });
    await isolateDevProfile(page);
    await page.setViewportSize(canvas ? { width: 1024, height: 768 } : { width: 1280, height: 720 });
    await page.goto(canvas ? '/?renderer=canvas' : '/');
    await expect(page.locator('canvas[data-scene="MenuScene"]')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#boot-error')).toBeHidden();
    await page.evaluate(() => localStorage.setItem('release-smoke-marker', 'keep'));
    await page.reload();
    await expect(page.locator('canvas[data-scene="MenuScene"]')).toBeVisible({ timeout: 60_000 });
    expect(await page.evaluate(() => localStorage.getItem('release-smoke-marker'))).toBe('keep');
    expect(errors).toEqual([]);
});

for (const canvas of [false, true]) test(`UI templates recover before menu entry in ${canvas ? 'tablet Canvas' : 'desktop WebGL'}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await isolateDevProfile(page);
    await page.setViewportSize(canvas ? { width: 1024, height: 768 } : { width: 1280, height: 720 });
    let attempts = 0, unavailable = true;
    await page.route('**/assets/data/ui-element-templates.json', route => {
        attempts++;
        return unavailable ? route.fulfill({ status: 503, body: 'temporary outage' }) : route.continue();
    });
    await page.goto(canvas ? '/?renderer=canvas' : '/');
    const retry = page.getByRole('button', { name: 'Zkusit znovu', exact: true });
    await expect(retry).toBeVisible();
    expect(attempts).toBe(2); // One automatic retry before asking the player.
    await expect(page.locator('canvas[data-scene="MenuScene"]')).toHaveCount(0);
    // The existing icon explains the action with the caption hidden and no sound.
    await page.locator('.scene-loading').evaluate(element => {
        const caption = element.querySelector<HTMLElement>('[style*="Georgia"]');
        if (caption) caption.style.visibility = 'hidden';
    });
    await page.screenshot({ path: `artifacts/loading-recovery/${canvas ? 'tablet' : 'desktop'}-retry.png` });
    unavailable = false;
    await retry.click();
    await expect(page.locator('canvas[data-scene="MenuScene"]')).toBeVisible();
    await expect(page.locator('.scene-loading')).toHaveCount(0);
    expect(attempts).toBe(3);
    expect(errors).toEqual([]);
    await page.screenshot({ path: `artifacts/loading-recovery/${canvas ? 'tablet' : 'desktop'}-recovered.png` });
});

test('one transient UI template failure recovers automatically', async ({ page }) => {
    await isolateDevProfile(page);
    let attempts = 0;
    await page.route('**/assets/data/ui-element-templates.json', route => ++attempts === 1
        ? route.fulfill({ status: 503 }) : route.continue());
    await page.goto('/');
    await expect(page.locator('canvas[data-scene="MenuScene"]')).toBeVisible();
    expect(attempts).toBe(2);
    await expect(page.getByRole('button', { name: 'Zkusit znovu', exact: true })).toBeHidden();
});

test('a stalled optional font cannot keep the packaged game at startup', async ({ page }) => {
    await isolateDevProfile(page);
    await page.addInitScript(() => { document.fonts.load = () => new Promise(() => {}); });
    await page.goto('/');
    await expect(page.locator('canvas[data-scene="MenuScene"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.scene-loading')).toHaveCount(0);
});
