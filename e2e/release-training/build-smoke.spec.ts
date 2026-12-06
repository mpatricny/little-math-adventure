import { test, expect } from 'playwright/test';
import { isolateDevProfile } from '../helpers/isolated-dev-profile';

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
