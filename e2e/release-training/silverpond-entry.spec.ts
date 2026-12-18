import { test, expect, type Page } from 'playwright/test';
import { makeSaveSlot } from '../arena/helpers/arena-harness';
import { isolateDevProfile } from '../helpers/isolated-dev-profile';
import { book, cut, forge, host, ritual, saved, scene, snap, step, tap, town, view } from '../silverpond/lake-steps';
import layouts from '../../public/assets/data/scenes.json';
import encounters from '../../public/assets/data/encounters.json';
import sites from '../../public/assets/data/puzzles/silverpond-sites.json';

// The same static pilot assets as the website, with local-only storage. Play
// through the menu and the doors. No debug URL, scene jumps or state setters.
test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block' });

const shore = sites.sites.findIndex(s => s.biome === 'zatoka');
const firstArena = Object.values(encounters.scenes.ArenaScene.arenas)
    .find(a => a.cityId === 'silverpond' && a.cityArenaLevel === 1)!;
const firstWave = firstArena.waves[0];
const ship = 'ZyxRocketInterludeScene';

async function resume(page: Page) {
    await scene(page, 'MenuScene');
    await page.waitForTimeout(500);
    await host(page, 'MenuScene', 'btnContinue');
    await scene(page, 'MenuNewScene');
    await page.waitForTimeout(520);
    const solo = layouts.scenes.PlayersHubLayout.elements.find(e => e.id === 'solo')!;
    await tap(page, 640 + solo.x, 360 + solo.y);
}

async function start(page: Page, rescued: boolean) {
    await isolateDevProfile(page);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {
        if (r.status() >= 400 && new URL(r.url()).pathname.startsWith('/assets/')) errors.push(r.url());
    });
    const data = makeSaveSlot('Eva', 'girl_knight', {
        arenaLevel: firstArena.level,
        completedArenaLevels: Object.values(encounters.scenes.ArenaScene.arenas)
            .filter(a => a.level < firstArena.level).map(a => a.level),
        encounterResults: rescued ? {
            [firstWave.id]: { completed: true, perfectWave: false, crystalsEarned: 1 },
        } : {},
    }, {
        mana: 0,
        storyProgress: { hasCompletedIntro: true, hasDefeatedVerdantGuardian: true, hasClaimedForestCrystal: true,
            hasInstalledForestCrystal: true, hasUnlockedSilverpond: rescued },
        unlockedPets: rescued ? firstWave.enemies.map(enemy => enemy.enemyId) : [],
    });
    await page.addInitScript(slot => {
        if (localStorage.getItem('littleMathAdventure_slot_0') !== null) return;
        localStorage.setItem('littleMathAdventure_slot_0', JSON.stringify(slot));
        localStorage.setItem('littleMathAdventure_activeSlot', '0');
    }, data);
    await page.goto('/?renderer=canvas');
    await resume(page);
    return errors;
}

test('the forest rocket opens Silverpond, its own portal and a saved town return', async ({ page }) => {
    test.setTimeout(155_000);
    const errors = await start(page, false);
    await scene(page, ship);
    await page.waitForTimeout(1050);
    await snap(page, 'rocket-exit');
    await host(page, ship, 'rocketSilverpondExitHost');
    await scene(page, town);
    await page.waitForTimeout(670);
    expect((await saved(page)).storyProgress?.hasUnlockedSilverpond).toBe(true);
    await snap(page, 'arrival');
    await host(page, town, 'workshopDoorHost');
    await scene(page, book);
    await view(page, 'room');
    await step(page, 'travel');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeDisabled();
    await expect(page.locator('#dive')).toHaveCount(0);
    await snap(page, 'first-visit', 720);
    await page.reload();
    await resume(page);
    await scene(page, town);
    expect((await saved(page)).silverpondRituals?.completed).toHaveLength(0);
    expect(errors).toEqual([]);
});

test('a returning player cuts the first stone and wakes the mill through the ordinary doors', async ({ page }) => {
    test.setTimeout(210_000);
    const errors = await start(page, true);
    await scene(page, town);
    await page.waitForTimeout(670);
    await host(page, town, 'forgeDoorHost');
    await scene(page, forge);
    await view(page, 'shelf');
    await expect(page.locator('[id^="recipe-"]')).toHaveCount(1);
    await cut(page, shore);
    await ritual(page, shore, false);
    await page.reload();
    await resume(page);
    await scene(page, town);
    const child = await saved(page);
    expect(child.silverpondRituals?.completed.map(c => c.siteId)).toEqual([sites.sites[shore].id]);
    expect(child.mana).toBe(0);
    expect(child.mathoriaRituals?.completed ?? []).toHaveLength(0);
    await page.waitForTimeout(700);
    await host(page, town, 'workshopDoorHost');
    await scene(page, book);
    await view(page, 'room');
    await step(page, 'travel');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeDisabled();
    await snap(page, 'mill-resumed', 940);
    expect(errors).toEqual([]);
});
