import { test as base, expect, type Page } from 'playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fightWithAnswers } from '../underwater/hands-on-helpers';
import sites from '../../public/assets/data/puzzles/silverpond-sites.json';
import layouts from '../../public/assets/data/scenes.json';
import type { PlayerState } from '../../src/types';

export const town = 'SilverpondTownMockScene';
export const forge = 'SilverpondCrystalForgeMockScene';
export const book = 'SilverpondPythiaWorkshopMockScene';
export const swim = 'UnderwaterRoomScene';
export const test = base.extend<{ errors: string[] }>({
    errors: [
        async ({ page }, use) => {
            const errors: string[] = [];
            page.on('pageerror', (e) => errors.push(String(e.stack)));
            page.on('console', (m) => {
                if (m.type() === 'error') errors.push(m.text());
            });
            page.on('response', (r) => {
                if (r.status() >= 400 && r.url().includes('/assets/'))
                    errors.push(r.status() + ' ' + r.url());
            });
            await use(errors);
            expect(errors, errors.join('\n')).toEqual([]);
        },
        { auto: true },
    ],
});
export const step = async (page: Page, id: string) => {
    const b = page.locator('.pythia-atelier #' + id);
    if (test.info().project.use.hasTouch) await b.tap();
    else await b.click();
};
export async function scene(page: Page, key: string) {
    if (!new URL(page.url()).searchParams.has('silverpond')) {
        // The canvas switches scenes before the loading overlay releases input.
        // Wait for both in the same frame so the first tap reaches the game.
        const ready = page.locator('body').filter({ hasNot: page.locator('.scene-loading') });
        await ready.locator('canvas[data-scene="' + key + '"]').first().waitFor({ timeout: 75_000 });
        return;
    }
    await page.waitForFunction((k) => (window as any).__LITTLE_MATH_GAME__?.scene.isActive(k), key, {
        timeout: 75_000,
    });
}
export async function view(page: Page, id: string) {
    await expect(page.locator('.pythia-atelier')).toHaveAttribute('data-page', id);
}
export async function open(page: Page, phase: string, duo = false) {
    const tablet = test.info().project.use.hasTouch;
    await page.addInitScript(() => {
        localStorage.setItem('littleMathAdventure_slot_0', 'unrelated-slot');
        localStorage.setItem('littleMathAdventure_activeSlot', '4');
    });
    await page.goto('/?silverpond=' + phase + (duo ? '&coop=1' : '') + (tablet ? '&renderer=canvas' : ''));
    await scene(page, ['swim', 'guardian', 'pearl'].includes(phase) ? swim : town);
    await page.evaluate((blind) => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.registry.set('hidePythiaWords', blind);
        if (blind) game.sound.mute = true;
    }, !!tablet);
    if (['swim', 'guardian', 'pearl'].includes(phase)) await waterReady(page);
    await page.waitForTimeout(770);
}
export async function waterReady(page: Page) {
    await page.waitForFunction(
        () => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.scene.isActive() && s.party?.length && !s.busy();
        },
        null,
        { timeout: 75_000 },
    );
}
export async function snap(page: Page, id: string, delay = 180) {
    if (!process.env.LAKE_SHOTS) return;
    await page.waitForTimeout(delay);
    const dir = join(process.env.LAKE_SHOTS!, test.info().project.name);
    await mkdir(dir, { recursive: true });
    await page.screenshot({ path: join(dir, id + '.jpg'), quality: 95 });
}
export async function tap(page: Page, x: number, y: number) {
    const box = (await page.locator('canvas').first().boundingBox())!;
    const point = [box.x + (x / 1280) * box.width, box.y + (y / 720) * box.height] as const;
    if (test.info().project.use.hasTouch) await page.touchscreen.tap(...point);
    else await page.mouse.click(...point);
}
export async function host(page: Page, key: keyof typeof layouts.scenes, id: string) {
    type Position = { id: string; x: number; y: number };
    const layout = layouts.scenes[key] as { elements?: Position[]; ui?: Position[] };
    const at = [...(layout.elements ?? []), ...(layout.ui ?? [])].find(el => el.id === id);
    if (!at) throw new Error('Missing host ' + key + '/' + id);
    await tap(page, at.x, at.y);
}
export async function saved(page: Page, slot = 0): Promise<PlayerState> {
    // The packaged game has no source modules or exposed game singleton. Its
    // isolated guest test reads the same persisted slot the menu will load.
    if (!new URL(page.url()).searchParams.has('silverpond')) {
        return page.evaluate(
            (slot) => JSON.parse(localStorage.getItem('littleMathAdventure_slot_' + slot)!).player,
            slot,
        );
    }
    return page.evaluate(
        async (slot) => (await import('/src/systems/SaveSystem.ts')).SaveSystem.readSnapshot(slot).player,
        slot,
    );
}
export async function cut(page: Page, n: number) {
    if ((await page.locator('.geode-forge').getAttribute('data-page')) === 'shelf') {
        if (!(await page.locator('#recipe-' + n).count())) await step(page, 'next');
        await step(page, 'recipe-' + n);
    }
    await view(page, 'forge');
    await snap(page, 'bench-' + n);
    const w = (await saved(page)).silverpondRituals!.forge.work!;
    expect(w.id).toBe(sites.sites[n].petId);
    // Solve the generated triangles from the clues. Only touch the real bank,
    // cutting, merging and checking buttons. No state is injected after initial load.
    const values = [...w.q.preset];
    for (let i = 0; i < w.q.links.length; i++)
        for (const [a, b, c] of w.q.links) {
            if (values[a] != null && values[b] != null) values[c] = values[a]! + values[b]!;
            if (values[c] != null && values[b] != null) values[a] = values[c]! - values[b]!;
            if (values[c] != null && values[a] != null) values[b] = values[c]! - values[a]!;
        }
    const bag = async () => {
        const p = await saved(page);
        const ws = p.silverpondRituals!.forge.work!;
        return ws.pieces.flatMap((id, i) =>
            ws.ids.includes(i) ? [] : [p.crystals!.crystals.find((c) => c.id === id)!.value],
        );
    };
    async function split(source: number, part: number) {
        const small = Math.min(part, source - part);
        await step(page, 'split');
        await step(page, 'bank-' + source);
        await step(page, 'pair-' + small);
        // Crossing into subtraction during the arena run adds a real follow-up
        // exercise. A beginner's split commits at the previous tap.
        await expect(page.locator('.geode-forge [id^="pair-"]')).toHaveCount(0);
        if (await page.locator('.geode-forge [id^="result-"]').count()) {
            await step(page, 'result-' + (source - small));
        }
    }
    for (const [i, id] of w.q.slots.entries()) {
        const value = values[id]!;
        if (w.ids[i] !== null) continue;
        for (let moves = 0; moves < 16; moves++) {
            const chips = await bag();
            if (chips.includes(value)) break;
            const bigger = chips.find((c) => c > value);
            if (bigger) {
                await split(bigger, value);
            } else {
                const exact = chips.find((a, j) => chips.some((b, k) => k !== j && a + b === value));
                if (exact || chips[0] + chips[1] <= value) {
                    const a = exact ?? chips[0],
                        b = exact ? value - exact : chips[1];
                    await step(page, 'merge');
                    await step(page, 'bank-' + a);
                    await step(page, 'bank-' + b);
                    await step(page, 'result-' + (a + b));
                } else {
                    await split(chips[1], value - chips[0]);
                }
            }
        }
        await step(page, 'bank-' + value);
        await step(page, 'slot-' + i);
    }
    await step(page, 'test');
    await expect(page.locator('#take')).toBeVisible();
    await snap(page, 'cut-' + n);
    expect((await saved(page)).crystals?.crystals.filter((c) => c.ritualPetId === w.id)).toHaveLength(1);
    await step(page, 'take');
    await scene(page, book);
    await view(page, 'guide');
    await expect(page.locator('.pythia-atelier')).toHaveAttribute('data-site', sites.sites[n].id);
    await snap(page, 'book-' + n, 640);
    await step(page, 'atlas');
    await view(page, 'map');
    await expect(page.locator('#enter')).toBeEnabled();
    await snap(page, 'map-' + n, 540);
}

export async function ritual(
    page: Page,
    n: number,
    duo: boolean,
    wrong = false,
    finish: 'direct' | 'resume' = 'direct',
) {
    await step(page, 'enter');
    await view(page, 'ritual');
    const stage = page.locator('.pythia-stage'),
        total = duo ? 6 : 3;
    const before = (await saved(page)).mana!;
    for (let j = 0; j < total; j++) {
        await expect(stage).toHaveAttribute('data-phase', 'play');
        await expect(stage).toHaveAttribute('data-solved', String(j));
        await expect(stage).toHaveAttribute('data-total', String(total));
        await expect(stage).toHaveAttribute('data-turn', duo && j % 2 ? 'moon' : 'sun');
        const p = await saved(page);
        expect(p.mana).toBe(before);
        expect(p.silverpondRituals!.completed.some((c) => c.siteId === sites.sites[n].id)).toBe(false);
        const round = p.silverpondRituals!.ritual!;
        const o = round.owners[round.series!.order[duo ? j % 2 : 0]];
        if (j === 0 || j === 1 || j === total - 1) await snap(page, 'ritual-' + n + '-' + j, 400);
        for (const [i, key] of o.puzzle.unknowns.entries()) {
            const val = o.puzzle.solution[key];
            const put = async (v: number) => {
                await step(page, 'slot-' + key.replace(':', '-'));
                if (o.profile.max <= 10) await step(page, 'answer-' + v);
                else await page.keyboard.type(String(v));
            };
            await put(wrong && j === 0 && !i ? (val === 1 ? 2 : 1) : val);
        }
        await step(page, 'awaken');
        if (wrong && j === 0) {
            await expect(stage).toHaveAttribute('data-solved', '0');
            await snap(page, 'wrong-' + n);
            const first = o.puzzle.unknowns[0];
            await step(page, 'slot-' + first.replace(':', '-'));
            await step(page, 'answer-' + o.puzzle.solution[first]);
            await step(page, 'awaken');
        }
    }
    await expect(stage).toHaveAttribute('data-phase', 'complete');
    await expect(stage).toHaveAttribute('data-solved', String(total));
    await snap(page, 'lit-' + n, 2240);
    for (let i = 0; i < (duo ? 2 : 1); i++) {
        const player = await saved(page, i);
        expect(
            player.silverpondRituals!.completed.filter((c) => c.siteId === sites.sites[n].id),
        ).toHaveLength(1);
        if (!i) expect(player.mana).toBe(before - 4);
    }
    await expect(page.locator('#awaken')).toHaveAccessibleName(n === 7 ? 'K srdci' : 'Mapa');
    if (finish === 'resume') {
        await step(page, 'back-map');
        await view(page, 'map');
        await expect(page.locator('#enter')).toBeEnabled();
        await snap(page, 'heart-map', 1500);
        await page.reload();
        await scene(page, town);
        await page.waitForTimeout(730);
        await host(page, town, 'workshopDoorHost');
        await scene(page, book);
        await view(page, 'room');
        await step(page, 'travel');
        await view(page, 'map');
        await expect(page.locator('#pet7')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('#enter')).toBeEnabled();
        await snap(page, 'heart-restored');
        await step(page, 'heartCrystal');
    } else await step(page, 'awaken');
    if (n === 7) {
        await scene(page, swim);
        await waterReady(page);
    } else {
        await view(page, 'map');
        await snap(page, 'awake-' + n, 1810);
    }
}

export async function fromAtlas(page: Page, index: number, duo = false) {
    await step(page, 'pet' + index);
    await expect(page.locator('#enter')).toBeDisabled();
    await step(page, 'getCrystal');
    await scene(page, forge);
    await view(page, 'forge');
    await cut(page, index);
    await ritual(page, index, duo);
}

export async function confirmDive(page: Page) {
    await scene(page, swim);
    await page.waitForFunction(
        () => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui?.confirmation?.enabled,
    );
    await snap(page, 'shallows-confirm');
    const [x, y] = await page.evaluate(() => {
        const root = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.ui.confirmation.root;
        return [root.x, root.y];
    });
    await tap(page, x, y);
    await snap(page, 'jump', 870);
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s.party?.length && !s.transitioning && s.roomId === 'sp_shallows';
    });
    await snap(page, 'swimmers', 1880);
}

export async function activeHost(page: Page, key: string, id: string, scope = 'sceneBuilder') {
    const [x, y] = await page.evaluate(
        async ([key, id, scope]) => {
            const game = (window as any).__LITTLE_MATH_GAME__;
            // Claim dialogs and the ship hatch enable input during a frame.
            // Phaser registers their hit areas in the following PRE_UPDATE.
            // Wait even when optional review screenshots are switched off.
            await new Promise<void>(resolve => game.events.once('poststep', () => resolve()));
            const s = game.scene.keys[key];
            const host = (scope === 'ui' ? s.ui.builder : (s[scope]?.builder ?? s[scope])).get(id);
            return [host.x, host.y];
        },
        [key, id, scope],
    );
    await tap(page, x, y);
}
export async function install(page: Page, duo: boolean) {
    await activeHost(page, swim, 'modalNextHost', 'ui');
    const ship = 'ZyxRocketInterludeScene',
        machine = 'ZyxCrystalMachineScene';
    await scene(page, ship);
    await page.waitForFunction(
        () =>
            (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxRocketInterludeScene.children.getByName(
                'depthShipHatch',
            )?.input?.enabled,
    );
    await snap(page, 'ship', 500);
    await activeHost(page, ship, 'depthShipHatchHost');
    await scene(page, machine);
    await page.waitForTimeout(500);
    const solution = await page.evaluate(() => {
        const p = (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxCrystalMachineScene.puzzleInstance
            .payload;
        for (let a = 0; a < 6; a++)
            for (let b = a + 1; b < 6; b++)
                for (let c = b + 1; c < 6; c++)
                    if (p.values[a] + p.values[b] + p.values[c] === p.target) return [a, b, c];
        throw Error('Missing target triple');
    });
    for (const i of solution) await activeHost(page, machine, 'machineNumber' + (i + 1) + 'Host');
    await page.waitForFunction(
        () => (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxCrystalMachineScene.phase === 'calibrated',
    );
    await snap(page, 'calibrated');
    await activeHost(page, machine, 'machineCrystalHost');
    await page.waitForFunction(
        () =>
            (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxCrystalMachineScene.phase ===
            'crystal-selected',
    );
    await activeHost(page, machine, 'machineDepthSlotHost');
    await page.waitForFunction(
        () => (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxCrystalMachineScene.actionEnabled,
    );
    expect((await saved(page)).underwaterProgress?.depthCrystalInstalled).toBeFalsy();
    await activeHost(page, machine, 'machineActionHost');
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxCrystalMachineScene;
        return s.phase === 'activated' && s.actionEnabled;
    });
    for (let i = 0; i < (duo ? 2 : 1); i++)
        expect((await saved(page, i)).underwaterProgress?.depthCrystalInstalled).toBe(true);
    await activeHost(page, machine, 'machineActionHost');
    await scene(page, ship);
    await snap(page, 'installed', 720);
}
export async function fight(page: Page, id: string) {
    await scene(page, 'BattleScene');
    // Longer runs may unlock the real practice selector mid-chapter. Use its
    // existing progress path and confirm it for both children before starting.
    await page.waitForFunction(
        () => {
            const battle = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            return battle.practiceChoice?.action?.root || battle.battleState?.phase === 'player_turn';
        },
        null,
        { timeout: 75_000 },
    );
    const choice = await page.evaluate(() => {
        const panel = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.practiceChoice;
        if (!panel) return null;
        const point = (button: any) => {
            const { x, y } = button.root.getWorldTransformMatrix().transformPoint(0, 0);
            return [x, y] as const;
        };
        return [
            ...['ProgressSolo', 'ProgressA', 'ProgressB'].flatMap((id) => {
                const control = panel.controls.get(id);
                return control ? [point(control)] : [];
            }),
            point(panel.action),
        ];
    });
    if (choice) {
        await snap(page, id + '-choice', 460);
        for (const [x, y] of choice) {
            await tap(page, x, y);
            await page.waitForTimeout(210);
        }
        await page.waitForFunction(
            () =>
                (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState?.phase ===
                'player_turn',
        );
    }
    await snap(page, id, 500);
    const log = setInterval(async () => {
        const status = await page
            .evaluate(() => {
                const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
                return [
                    b.battleState.phase,
                    b.battleState.playerHp,
                    b.currentBossPhase,
                    b.battleState.enemies.map((e: any) => e.hp),
                    b.mathBoard?.acceptingAnswer,
                ];
            })
            .catch(() => null);
        if (status) console.log(id, JSON.stringify(status));
    }, 20000);
    try {
        expect(await fightWithAnswers(page, { timeout: 380000, usePotion: true })).toBeGreaterThan(0);
    } finally {
        clearInterval(log);
    }
    await scene(page, 'VictoryScene');
    await page.waitForFunction(
        () => (window as any).__LITTLE_MATH_GAME__.scene.keys.VictoryScene.remoteContinueReady,
    );
    await snap(page, id + '-won');
    await page.keyboard.press('Space');
}

export async function arenaButton(page: Page, key: string) {
    const [x, y] = await page.evaluate((k) => {
        const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.SilverpondArenaMockScene[k].getBounds();
        return [b.centerX, b.centerY];
    }, key);
    await tap(page, x, y);
}
