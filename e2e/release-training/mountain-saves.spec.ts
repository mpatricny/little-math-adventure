import { test, expect } from 'playwright/test';
import { makeSaveSlot } from '../arena/helpers/arena-harness';
import { isolateDevProfile } from '../helpers/isolated-dev-profile';
import { tap } from '../underwater/hands-on-helpers';
import scenes from '../../public/assets/data/scenes.json';

// Use the unmodified pilot bundle. Both browser contexts are empty to begin
// with. Only this in-memory family endpoint can transfer data between them.
test('Kamenohrad keeps the party checkpoint and credits each answer once on a second tablet', async ({ browser, baseURL }) => {
    test.setTimeout(155_000);
    const familyId = '526c1fcb-aa59-4694-9916-0e61feaf2325';
    const profiles = [0, 1].map(slot => ({
        slot, revision: 1, id: '656c1fcb-aa59-4694-9916-0e61feaf232' + slot,
    }));
    const saves = profiles.map(({ slot, id }) => makeSaveSlot(slot ? 'Borek' : 'Ada', slot ? 'boy_knight' : 'girl_knight', {}, {
        profileAppearanceIndex: slot, gameplayProfileId: id, mana: slot ? 38 : 17,
        storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true, hasInstalledForestCrystal: true },
        underwaterProgress: { schemaVersion: 1, active: false, introSeen: true, roomId: 'sp_lake_heart', entryId: 'gate',
            visitedRooms: ['sp_lake_heart'], defeatedEncounters: ['silverpond-depth-guardian'], openedChests: [],
            bellNotes: 3, puzzleAttempts: 3, depthCrystalClaimed: true, depthCrystalInstalled: true, depthCrystalShipActive: true },
        equippedWeapon: 'sword_silverpond_depth', equippedShield: 'shield_silverpond_depth',
    }));
    const errors: string[] = [];
    for (const returning of [false, true]) {
        // Existing parties can have a valid route even when the last town is Silverpond.
        if (returning) for (const save of saves) save.player.underwaterProgress!.depthCrystalShipActive = false;
        const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 1024, height: 768 }, serviceWorkers: 'block' });
        try {
            await isolateDevProfile(page);
            page.on('pageerror', e => errors.push(e.message));
            await page.route(/\/v1\/family-saves(?:\/[^/?]+)?$/, async route => {
                const req = route.request(), path = new URL(req.url()).pathname;
                if (path === '/v1/family-saves') return route.fulfill({ json: { familyId, profiles } });
                const row = profiles.find(p => path.endsWith('/' + p.id));
                if (!row) return route.fulfill({ status: 404 });
                if (req.method() === 'GET') return route.fulfill({ json: { save: saves[row.slot], revision: row.revision } });
                const { save, baseRevision } = req.postDataJSON();
                if (req.method() !== 'PUT' || save?.player?.gameplayProfileId !== row.id || baseRevision !== row.revision) {
                    errors.push('Invalid family write');
                    return route.fulfill({ status: 409 });
                }
                saves[row.slot] = save;
                return route.fulfill({ json: { revision: ++row.revision } });
            });
            await page.addInitScript(() => localStorage.setItem('kamenohrad.zvuk', '0'));
            await page.goto('/?renderer=canvas');
            const control = async (scene: string, layout: string, id: string, settle = 480) => {
                await page.locator('canvas[data-scene="' + scene + '"]').waitFor({ timeout: 45_000 });
                await page.waitForTimeout(settle);
                const def = (scenes.scenes as any)[layout];
                const { x, y } = [...def.elements ?? [], ...def.ui ?? []].find(e => e.id === id);
                const relative = layout === 'PlayersHubLayout';
                await tap(page, relative ? x + 640 : x, relative ? y + 360 : y);
            };
            await control('MenuScene', 'MenuScene', 'btnCoop');
            await control('CoopSetupScene', 'PlayersHubLayout', 'playerCard2');
            await control('CoopSetupScene', 'PlayersHubLayout', 'coopStart');
            if (!returning) await control('ZyxRocketInterludeScene', 'ZyxRocketInterludeScene', 'depthShipNextCityHost', 1250);
            const shell = page.frameLocator('#kamenohrad'), room = shell.frameLocator('iframe');
            await expect(shell.locator('iframe')).toHaveCSS('opacity', '1', { timeout: 38_000 });
            await expect(room.locator('canvas').first()).toBeVisible();
            const start = await room.locator('body').evaluate((_el, again) => {
                const { expedition, progress, study } = (parent as any).kamenohradStudio.connect(window);
                const result = {
                    flag: progress.getItem('saved-test-marker'),
                    players: expedition.profiles.map((p: any) => [p.displayName, p.mathStats.totalAttempts, p.kit.mana]),
                };
                if (!again) {
                    progress.setItem('saved-test-marker', 'loaded');
                    for (const i of [0, 1]) expedition.wind(i, { correct: i === 0, responseTimeMs: 3900, a: 2, op: '+', b: 2 });
                    study.focus({ kind: 'web', room: 'T01', index: 0, owner: 0, profile: { band: 'E', tier: 3 }, slots: 3 });
                    study.answer(true);
                }
                return result;
            }, returning);
            const expected = returning ? 1 : 0;
            expect(start.players).toEqual([['Ada', expected, 17], ['Borek', expected, 38]]);
            if (returning) expect(start.flag).toBe('loaded');
            await expect.poll(() => saves.map(s => {
                const ledger = s.player.kamenohradVyprava as any;
                return [s.mathStats.totalAttempts, s.mathStats.correctAnswers, ledger?.exercises?.length ?? 0,
                    JSON.stringify(ledger?.routes ?? {}).includes('saved-test-marker')];
            }), { timeout: 22_000 }).toEqual([[1, 1, 1, true], [1, 0, 0, false]]);
            await expect(shell.locator('output')).toBeHidden();
            if (returning) {
                await shell.locator('#tripPause').tap();
                await shell.locator('#tripShip').tap();
                await expect(page.locator('#kamenohrad')).toHaveCount(0);
                await expect.poll(() => Object.values(saves[0].player.kamenohradVyprava!.routes!)[0]?.atShip,
                    { timeout: 15_000 }).toBe(true);
            }
            expect(errors).toEqual([]);
        } finally {
            await page.close();
        }
    }
});
