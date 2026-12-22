import type { Page } from 'playwright/test';
import { expect, openSeededGame, test, waitForScene } from '../arena/helpers/arena-harness';
import { tapNamed } from './helpers/observatory';

type Stage = 'mastery_challenge' | 'grandmaster' | 'legend';

async function evidence(page: Page, stage: Stage, correct: number, total: number, responseTimeMs = 3100) {
    await page.evaluate(async ({ stage, correct, total, responseTimeMs }) => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { awardFoxRune } = await import('/src/systems/FoxAbilitySystem.ts');
        const state = GameStateManager.getInstance(), data = state.getMasteryData();
        // Each case models a different profile before admitting a trial.
        delete data.catacombEntries;
        data.subAtoms.A1.state = stage === 'mastery_challenge' ? 'fluent' : 'mastery';
        data.practice = { mode: 'practice', targetId: 'A1', pinnedTargetId: 'A1', introductionSeen: true };
        const key = 'A1:2+3:result_unknown';
        data.problemRecords = { [key]: { subAtomId: 'A1', problemKey: key, form: 'result_unknown',
            attempts: Array.from({ length: total }, (_, i) => ({ timestamp: Date.now(),
                sequenceIndex: ++data.globalSolveSequence, context: 'battle', correct: i < correct, responseTimeMs })) } };
        state.getPlayer().catacombFoxJourney = undefined;
        if (stage === 'legend') awardFoxRune(state.getPlayer(), 'A1', 1, { evidenceId: 'isolated-prior-stage', earnedAt: Date.now() });
        state.save();
    }, { stage, correct, total, responseTimeMs });
}

async function refresh(page: Page) {
    await page.evaluate(async () => {
        const { CatacombProgressOverlay } = await import('/src/ui/CatacombProgressOverlay.ts');
        CatacombProgressOverlay.forScene((window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene).show('A1', 0);
    });
    await hallReady(page);
}

async function hallReady(page: Page) {
    await page.waitForFunction(() => {
        const panel = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.children.getByName('catacombProgress');
        return panel?.list.some((item: any) => item.getByName?.('twoPaths')?.getData('ready'));
    }, undefined, { timeout: 8000 });
}

const inspect = (page: Page) => page.evaluate(() => {
    const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;
    const root = scene.children.getByName('catacombProgress'), nodes: any[] = [];
    const walk = (node: any) => { if (!node.visible) return; nodes.push(node); node.list?.forEach(walk); };
    walk(root);
    const named = (name: string) => nodes.find(node => node.name === name);
    const label = named('pathAccuracyValue'), goal = named('pathAccuracyGoal'), speed = named('pathSpeedValue');
    const door = named('catacombEnterTrial'), action = door ?? named('catacombBack');
    const track = named('pathAccuracyTrack').data.getAll();
    const outside = (text: any) => {
        const h = text.getData('safeRegion'), bounds = text.getBounds();
        return bounds.left < h.x - h.width / 2 - 1 || bounds.right > h.x + h.width / 2 + 1
            || bounds.top < h.y - h.height / 2 - 1 || bounds.bottom > h.y + h.height / 2 + 1;
    };
    return {
        label: [label.text, goal.text], accuracy: { ...track, stage: action.getData('stage') },
        ready: action.getData('ready'), enabled: Boolean(door?.input?.enabled),
        track, speedMet: named('pathSpeedTrack').getData('met'),
        overflow: [label, goal, speed, named('pathSpeedGoal')].some(outside),
        resolutions: [label.style.resolution, label.frame.source.resolution],
        aligned: Math.abs(speed.x - label.x) < 1 && speed.getBounds().bottom < label.getBounds().top,
        missing: nodes.filter(n => n.texture?.key === '__MISSING').map(n => n.name),
    };
});

async function openCatacombs(page: Page, renderer: 'webgl' | 'canvas') {
    if (renderer === 'canvas') {
        await page.setViewportSize({ width: 1024, height: 768 });
        await page.addInitScript(() => {
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: any[]) {
                return kind.includes('webgl') ? null : (original as any).call(this, kind, ...args);
            } as typeof original;
        });
    }
    await openSeededGame(page, false, {}, {}, { name: 'Kitten', profileAppearanceIndex: 0,
        unlockedPets: ['catacomb_creature_A'], ownedPets: ['pet_catacomb_A'] });
    await page.evaluate(async () => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        GameStateManager.getInstance().loadSlot(0);
        for (const channel of ['voice', 'music', 'effects'] as const) gameAudio().setVolume(channel, 0);
    });
    await evidence(page, 'mastery_challenge', 16, 20);
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('GuildScene'));
    await waitForScene(page, 'GuildScene');
    await tapNamed(page, 'catacombDoorway');
    await tapNamed(page, 'catacombModule:A1');
    await hallReady(page);
}

// Keep independent readiness scenarios in fresh browser contexts. A single
// seven-screenshot Canvas test exhausted its cumulative CI timeout after the
// legend checks; each scenario still has the same bounded timeout and assertions.
for (const renderer of ['webgl', 'canvas'] as const) test.describe(`catacomb accuracy in ${renderer}`, () => {
    test.beforeEach(async ({ page }) => {
        await test.step('open the real catacomb door with muted audio', () => openCatacombs(page, renderer));
    });

    test('mastery needs both 85 percent accuracy and speed', async ({ page }, testInfo) => {
        expect(await inspect(page)).toMatchObject({ label: ['80 %', '85 %'],
            accuracy: { target: .85, value: .8, met: false, stage: 'mastery_challenge' }, ready: false,
            enabled: false, overflow: false, resolutions: [2, 2], aligned: true, missing: [] });
        expect((await inspect(page)).speedMet).toBe(true);
        await page.screenshot({ path: testInfo.outputPath('mastery-accuracy-pending.png') });

        // At the exact new boundary the real door and displayed bar agree.
        await evidence(page, 'mastery_challenge', 17, 20);
        await refresh(page);
        expect(await inspect(page)).toMatchObject({ label: ['85 %', '85 %'], accuracy: { met: true },
            track: { met: true, progress: 1 }, ready: true, enabled: true, overflow: false });
        await page.screenshot({ path: testInfo.outputPath('mastery-ready.png') });

        // Accuracy can pass independently while speed still blocks entry.
        await evidence(page, 'mastery_challenge', 17, 20, 6000);
        await refresh(page);
        expect(await inspect(page)).toMatchObject({ label: ['85 %', '85 %'], accuracy: { met: true }, ready: false, enabled: false });
        expect((await inspect(page)).speedMet).toBe(false);
        await page.screenshot({ path: testInfo.outputPath('mastery-speed-pending.png') });
    });

    test('grandmaster and legend use the approved accuracy boundaries', async ({ page }, testInfo) => {
        for (const [stage, correct, total, label] of [
            ['grandmaster', 22, 25, ['88 %', '88 %']], ['legend', 18, 20, ['90 %', '90 %']],
        ] as const) {
            await test.step(stage, async () => {
                await evidence(page, stage, correct - 1, total, 2700);
                await refresh(page);
                expect(await inspect(page)).toMatchObject({ accuracy: { stage, met: false }, ready: false, enabled: false, overflow: false });
                await evidence(page, stage, correct, total, 2700);
                await refresh(page);
                expect(await inspect(page)).toMatchObject({ label, accuracy: { stage, met: true }, ready: true, enabled: true, overflow: false });
                await page.screenshot({ path: testInfo.outputPath(stage + '-ready.png') });
            });
        }
    });

    test('empty evidence and pre-reader feedback keep the approved layout', async ({ page }, testInfo) => {
        await evidence(page, 'mastery_challenge', 0, 0);
        await refresh(page);
        expect(await inspect(page)).toMatchObject({ label: ['–', '85 %'], accuracy: { value: null, progress: 0 }, ready: false, overflow: false });
        await page.screenshot({ path: testInfo.outputPath('no-evidence.png') });

        await evidence(page, 'mastery_challenge', 16, 20);
        await refresh(page);
        const words = await page.evaluate(() => {
            const root = (window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.children.getByName('catacombProgress');
            const hidden: any[] = [];
            const hide = (node: any) => {
                if (node.type === 'Text' && (node.getData('practiceWord') || /\p{L}/u.test(node.text) && !node.text.endsWith(' s'))) { node.setVisible(false); hidden.push(node); }
                node.list?.forEach(hide);
            };
            hide(root);
            return hidden.length;
        });
        expect(words).toBeGreaterThan(0);
        expect((await inspect(page)).label).toEqual(['80 %', '85 %']);
        await page.screenshot({ path: testInfo.outputPath('no-words-muted.png') });
    });
});
