import { test, expect, openSeededGame, waitForScene, activateCoopSession } from '../arena/helpers/arena-harness';
import { tap, solveOpenChest } from './hands-on-helpers';
import { mkdir, writeFile } from 'node:fs/promises';
import rooms from '../../public/assets/data/underwater-rooms.json';
const out = 'artifacts/underwater-waymarks-v2/runtime';
const base = {
    schemaVersion: 1, active: true, introSeen: true, roomId: 'sp_reed_garden', entryId: 'bell', visitedRooms: [],
    defeatedEncounters: ['silverpond-garden-patrol'], openedChests: [], bellNotes: 3, puzzleAttempts: 3
};
async function installPointerTrace(page) {
    await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const hotspot = scene.mechanismHotspot;
        const rows = (window as any).__waterPointerTrace = [];
        const record = (event, pointer?) => rows.push({
            event,
            time: performance.now(),
            pointer: pointer?.id,
            down: pointer?.isDown,
            x: pointer?.x,
            y: pointer?.y,
            pressed: hotspot.pressedPointer,
            busy: scene.busy(),
            bookOpen: scene.hud.isBookOpen(),
            shieldVisible: scene.hud.characterBook.root.visible,
            shieldAlpha: scene.hud.characterBook.root.alpha,
            partyX: scene.party[0].x,
            over: pointer ? scene.input._over[pointer.id]?.map(object => object.name || object.type) : [],
        });
        for (const event of ['pointerdown', 'pointerup', 'pointerout', 'pointerover', 'pointerupoutside']) {
            for (const target of [hotspot.root, hotspot.markerTarget].filter(Boolean)) {
                target.on(event, pointer => record('mechanism:' + event, pointer));
            }
            scene.input.on(event, pointer => record('scene:' + event, pointer));
        }
        for (const event of ['mousedown', 'mouseup', 'touchstart', 'touchend']) {
            document.addEventListener(event, () => record('dom:' + event), true);
        }
        (window as any).__recordWaterPointer = record;
    });
}

test.afterEach(async ({ page }, testInfo) => {
    const trace = await page.evaluate(() => (window as any).__waterPointerTrace).catch(() => undefined);
    if (trace) {
        await writeFile(`${out}/pointer-${testInfo.repeatEachIndex}-${testInfo.status}.json`, JSON.stringify(trace, null, 2));
    }
});

async function ready(page, room = 'sp_reed_garden') {
    await page.waitForFunction(id => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s?.scene.isActive() && s.roomId === id && s.party.length && !s.revealing && !s.transitioning && !s.ui.modal;
    }, room);
}
async function start(page, renderer = 'webgl') {
    await mkdir(out, {
        recursive: true
    });
    await openSeededGame(page, false, {}, {}, {
        storyProgress: {
            hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true
        }, underwaterProgress: base
    });
    if (renderer === 'canvas') {
        await page.goto('/?renderer=canvas');
        await waitForScene(page, 'MenuScene');
        await page.setViewportSize({
            width: 1024, height: 768
        });
    }
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'));
    await ready(page);
}
async function hostTap(page, id, puzzle = false, touch = true) {
    const h = await page.evaluate(({ id, puzzle }) => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const h = (puzzle ? s.currentPuzzle.builder : s.builder).get(id);
        return {
            x: h.x, y: h.y
        };
    }, {
        id, puzzle
    });
    if (touch) await tap(page, h.x, h.y);
    else {
        const box = (await page.locator('canvas').boundingBox())!;
        await page.mouse.move(box.x + h.x / 1280 * box.width, box.y + h.y / 720 * box.height);
        // Keep movement and press in separate game frames. Otherwise the drag
        // threshold can include movement from the preceding card's position.
        const nextFrame = () => page.evaluate(() => new Promise<void>(resolve => {
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            scene.events.once('postupdate', () => resolve());
        }));
        await nextFrame();
        await page.mouse.down();
        await nextFrame();
        await page.mouse.up();
        await nextFrame();
    }
}

async function independentActionCollisions(page) {
    return page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const targets = scene.hotspots.flatMap(hotspot => [hotspot.root, hotspot.markerTarget]
            .filter(target => target?.input?.enabled && !['hint', 'none'].includes(target.getData('waterAction')))
            .map(target => ({
                owner: hotspot.root.name,
                name: target.name,
                action: target.getData('waterAction'),
                left: target.x - target.width / 2,
                right: target.x + target.width / 2,
                top: target.y - target.height / 2,
                bottom: target.y + target.height / 2,
            })));
        return targets.flatMap((a, index) => targets.slice(index + 1)
            .filter(b => a.owner !== b.owner
                && Math.min(a.right, b.right) > Math.max(a.left, b.left)
                && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top))
            .map(b => [a.name, a.action, b.name, b.action]));
    });
}

for (const renderer of ['webgl', 'canvas'])
    test(`v2 waymarks garden real solve, press cancellation and separate body, marker and gate targets — ${renderer}`, async ({ page }) => {
        await start(page, renderer);
        if (renderer === 'canvas' && process.env.WATER_POINTER_TRACE === '1') await installPointerTrace(page);
        await page.locator('canvas').screenshot({
            path: `${out}/${renderer}-garden-approved.png`
        });
        expect(await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.hotspots.map(h => [h.root.getData('waterPurpose'), h.root.getData('waterMarker')]);
        })).toEqual([['exit', 'arrow'], ['exit', null], ['exit', null], ['mechanism', 'hand']]);
        const canvas = (await page.locator('canvas').boundingBox())!;
        const marker = await page.evaluate(() => {
            const h = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.builder.get('mechanismMarkerHost');
            return { x: h.x, y: h.y };
        });
        const x = canvas.x + marker.x / 1280 * canvas.width, y = canvas.y + marker.y / 720 * canvas.height;
        const interact = (id, puzzle = false) => hostTap(page, id, puzzle, renderer === 'canvas');
        const before = await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return {
                s: s.mechanismHotspot.root.getBounds(), x: s.party[0].x
            };
        });
        await page.mouse.move(x, y);
        await page.waitForTimeout(200);
        await page.locator('canvas').screenshot({
            path: `${out}/${renderer}-garden-hover.png`
        });
        await page.mouse.down();
        await page.locator('canvas').screenshot({
            path: `${out}/${renderer}-garden-pressed.png`
        });
        await page.mouse.move(5, 5);
        await page.mouse.up();
        await page.waitForTimeout(250);
        expect(await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return {
                s: s.mechanismHotspot.root.getBounds(), x: s.party[0].x, modal: !!s.ui.modal
            };
        })).toEqual({
            ...before, modal: false
        });
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.hud.openBook());
        await page.waitForTimeout(200);
        await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.hud.closeBook());
        await page.mouse.up();
        expect(await page.evaluate(() => !!(window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle)).toBe(false);
        // closeBook starts a fade. Its input shield still intercepts touches until
        // the book container is hidden; the next tap must follow that real state.
        await page.waitForFunction(() => !(window as any).__LITTLE_MATH_GAME__
            .scene.keys.UnderwaterRoomScene.hud.characterBook.root.visible);
        await page.evaluate(() => (window as any).__recordWaterPointer?.('test:book-input-shield-removed'));
        const gap = { x: canvas.x + 700 / 1280 * canvas.width, y: canvas.y + 445 / 720 * canvas.height };
        if (renderer === 'canvas') await page.touchscreen.tap(gap.x, gap.y);
        else await page.mouse.click(gap.x, gap.y);
        expect(await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return { room: s.roomId, modal: !!s.ui.modal };
        })).toEqual({ room: 'sp_reed_garden', modal: false });
        await interact('mechanismMarkerHost');
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle?.phase === 'building');
        const plan = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.challenge.solutions[0]);
        for (const [index, card] of plan.entries()) {
            await interact(`currentCard${card}Host`, true);
            expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__
                .scene.keys.UnderwaterRoomScene.currentPuzzle.selected)).toEqual([
                ...plan.slice(0, index + 1), ...Array(2 - index).fill(null),
            ]);
        }
        await interact('iconCurrentRunHost', true);
        await ready(page);
        expect(await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return {
                s: s.mechanismHotspot.root.getData('waterMarker'), icons: s.exits.map(e => e.hotspot.root.getData('waterMarker')), shown: s.progress().revealedPassages
            };
        })).toMatchObject({
            s: 'replay', icons: ['arrow', 'arrow', 'arrow'], shown: expect.arrayContaining(['sp_reed_garden:shrine', 'sp_reed_garden:canal'])
        });
        await page.locator('canvas').screenshot({
            path: `${out}/${renderer}-garden-restored.png`
        });
        const reward = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.player().mana);
        expect(await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.exits.map(exit => exit.blockers.map(layer => layer.visible));
        })).toEqual([[], [false], [false]]);
        await interact('mechanismMarkerHost');
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle?.phase === 'building');
        const replayPlan = await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle.challenge.solutions[0]);
        for (const card of replayPlan) await interact(`currentCard${card}Host`, true);
        await interact('iconCurrentRunHost', true);
        await ready(page);
        expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.player().mana)).toBe(reward);
        await interact('mechanismHitHost');
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.currentPuzzle);
        await interact('iconCloseHost', true);
        await ready(page);
        await interact('exitShrineMarkerHost');
        await ready(page, 'sp_shell_shrine');
    });
test('v2 waymarks cover every room, completed actions and both arrivals without input', async ({ page }) => {
    await start(page);
    const ids = Object.keys(rooms.rooms);
    for (const id of ids) {
        await page.evaluate(async (id) => {
            const { UNDERWATER_ROOMS, getUnderwaterProgress } = await import('/src/systems/UnderwaterProgressSystem.ts');
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene, p = getUnderwaterProgress(s.player());
            p.defeatedEncounters = Object.values(UNDERWATER_ROOMS).flatMap(r => r.encounter ? [r.encounter.id] : []);
            p.restoredMechanisms = Object.values(UNDERWATER_ROOMS).flatMap(r => r.mechanism ? [r.mechanism.id] : []);
            p.revealedPassages = Object.entries(UNDERWATER_ROOMS).flatMap(([rid, r]) => r.exits.map(e => rid + ':' + e.id));
            s.scene.restart({
                roomId: id, entryId: 'test'
            });
        }, id);
        await ready(page, id);
        const actual = await page.evaluate(() => {
            const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            return s.hotspots.map(h => ({
                purpose: h.root.getData('waterPurpose'), icon: h.root.getData('waterMarker'), action: h.root.getData('waterAction'), interactive: !!h.root.input?.enabled, w: h.root.width, h: h.root.height
            }));
        });
        expect(actual.filter(h => h.purpose === 'exit').every(h => h.icon === 'arrow' && h.action === 'enter')).toBe(true);
        expect(actual.filter(h => h.purpose === 'arrival').every(h => !h.icon && !h.interactive && h.action === 'none')).toBe(true);
        expect(actual.every(h => h.w >= 55 && h.h >= 55)).toBe(true);
        expect(await independentActionCollisions(page), id).toEqual([]);
        await page.locator('canvas').screenshot({
            path: `${out}/room-${id}.png`
        });
    }
});


test('v2 guest context keeps host-world badges and blockers in agreement', async ({ page }) => {
    const hero = {
        storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true },
        underwaterProgress: base,
    };
    await openSeededGame(page, true, {}, {}, hero, hero);
    await activateCoopSession(page, 'UnderwaterRoomScene');
    await ready(page);
    const actual = await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { CoopSessionManager } = await import('/src/systems/CoopSessionManager.ts');
        const { getUnderwaterProgress } = await import('/src/systems/UnderwaterProgressSystem.ts');
        const state = GameStateManager.getInstance();
        const coop = CoopSessionManager.getInstance();
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const host = getUnderwaterProgress(state.getPlayer());
        host.restoredMechanisms = ['garden-current'];
        host.revealedPassages = ['sp_reed_garden:canal', 'sp_reed_garden:shrine'];
        state.save();
        coop.activatePlayerB();
        const guest = getUnderwaterProgress(state.getPlayer());
        guest.restoredMechanisms = [];
        guest.defeatedEncounters = [];
        scene.refreshExits();
        scene.refreshHotspots();
        const result = {
            active: coop.getActivePlayer(),
            icons: scene.exits.map(exit => exit.hotspot.root.getData('waterMarker')),
            blockers: scene.exits.filter(exit => exit.blockers.length).map(exit => exit.blockers.map(layer => layer.visible)),
            mechanism: scene.mechanismHotspot.root.getData('waterMarker'),
            guestRestored: [...guest.restoredMechanisms],
        };
        coop.activatePlayerA();
        return result;
    });
    expect(actual).toEqual({
        active: 'B',
        icons: ['arrow', 'arrow', 'arrow'],
        blockers: [[false], [false]],
        mechanism: 'replay',
        guestRestored: [],
    });
});

test('v2 blocked room catalog and visible hint at the actual locked prerequisite', async ({ page }) => {
    await start(page);
    for (const id of Object.keys(rooms.rooms)) {
        await page.evaluate(id => {
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
            const progress = scene.player().underwaterProgress;
            progress.defeatedEncounters = [];
            progress.restoredMechanisms = [];
            progress.openedChests = [];
            progress.revealedPassages = [];
            progress.bellNotes = 0;
            progress.depthCrystalClaimed = false;
            const game = (window as any).__LITTLE_MATH_GAME__;
            game.scene.getScenes(true)[0].scene.start('UnderwaterRoomScene', { roomId: id, entryId: 'test' });
        }, id);
        await ready(page, id);
        expect(await independentActionCollisions(page), id).toEqual([]);
        await page.locator('canvas').screenshot({ path: `${out}/blocked-${id}.png` });
        if (id === 'sp_reed_garden') {
            const mechanismPosition = await page.evaluate(() => {
                const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
                const host = scene.builder.get('mechanismHost');
                return { x: host.x, y: host.y };
            });
            await hostTap(page, 'exitShrineHost');
            expect(await page.evaluate(() => {
                const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
                const hint = scene.children.list.find(object => object.name === 'underwaterBlockedHint');
                return { x: hint?.x, y: hint?.y, target: hint?.getData('target'), modal: !!scene.ui.modal };
            })).toEqual({ ...mechanismPosition, target: 'mechanismInteract', modal: false });
            await page.locator('canvas').screenshot({ path: `${out}/garden-blocked-hint.png` });
        }
        if (rooms.rooms[id].encounter) {
            // Blocked door/body hints may overlap their prerequisite creature.
            // Its visible sword must still start the actual encounter.
            await hostTap(page, 'guardianMarkerHost');
            await waitForScene(page, 'BattleScene');
        }
    }
});

test('v2 chest has no marker hit target and pays once through its visible body', async ({ page }) => {
    await start(page);
    await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const progress = scene.progress();
        progress.defeatedEncounters.push('silverpond-canal-blockade');
        progress.bellNotes = 0;
        scene.scene.restart({ roomId: 'sp_sunken_canal', entryId: 'test' });
    });
    await ready(page, 'sp_sunken_canal');
    const chestState = () => page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        const chest = scene.hotspots.find(hotspot => hotspot.root.getData('waterPurpose') === 'chest');
        return {
            icon: chest.root.getData('waterMarker'),
            action: chest.root.getData('waterAction'),
            marker: !!chest.markerTarget,
            markerPlaceholder: !!scene.builder.get('chestMarkerHost'),
            opened: scene.progress().openedChests.filter(id => id === scene.room.chest.id).length,
            mana: scene.player().mana,
            coins: scene.player().coins,
        };
    });
    expect(await chestState()).toMatchObject({ icon: null, action: 'puzzle', marker: false, markerPlaceholder: false, opened: 0 });
    // The old marker was at445/486, above the new body target. It is empty now.
    await tap(page, 445, 486);
    expect(await page.evaluate(() => !!(window as any).__LITTLE_MATH_GAME__
        .scene.keys.UnderwaterRoomScene.ui.modal)).toBe(false);
    await hostTap(page, 'chestHitHost');
    await solveOpenChest(page);
    const claimed = await chestState();
    expect(claimed).toMatchObject({ icon: null, action: 'none', marker: false, opened: 1 });
    await page.locator('canvas').screenshot({ path: `${out}/canal-chest-claimed.png` });
    await hostTap(page, 'chestHitHost');
    expect(await chestState()).toEqual(claimed);
});
