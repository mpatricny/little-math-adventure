import type { Page } from 'playwright/test';
import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import film from '../../src/data/forest-film.json';

async function tap(page: Page, id?: string) {
    const { x, y } = await page.evaluate(id => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        const { x, y } = id ? s.sceneBuilder.get(id) : { x: 360, y: 450 };
        const box = s.game.canvas.getBoundingClientRect();
        return { x: box.x + x * box.width / 1280, y: box.y + y * box.height / 720 };
    }, id);
    if (test.info().project.use.hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y, { delay: 100 });
}

async function openReward(page: Page, { mute = false, claimed = false, characterType = 'girl_knight' } = {}) {
    await openSeededGame(page, false, {}, {}, {
        characterType,
        storyProgress: { hasCompletedIntro: true, hasDefeatedVerdantGuardian: true, hasClaimedForestCrystal: claimed },
        defeatedBosses: ['verdant_guardian'],
    }, {}, test.info().project.name.includes('canvas') ? '/?renderer=canvas' : '/');
    await page.keyboard.press('Shift');
    await page.evaluate(async mute => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        (await import('/src/systems/GameStateManager.ts')).GameStateManager.getInstance().loadSlot(0);
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        if (mute) for (const c of ['voice', 'music', 'effects'] as const) audio.setVolume(c, 0);
        game.scene.getScenes(true).at(-1).scene.start('ForestCrystalRewardScene', {});
    }, mute);
}

async function startReturn(page: Page, mute = false) {
    await openReward(page, { mute });
    await waitForScene(page, 'ForestCrystalRewardScene');
    // Loading a save after a guardian defeat goes straight to the film.
    expect(await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        const save = JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!);
        return { playing: !!(scene.film || scene.children.getByName('forestFilmStill')),
            claimed: save.player.storyProgress.hasClaimedForestCrystal };
    })).toEqual({ playing: true, claimed: true });
}

async function playing(page: Page) {
    await page.waitForFunction(() => {
        const film = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene.film;
        return film?.picture.metadata?.mediaTime > 0.18 && !film.picture.video.paused;
    }, null, { timeout: 15000 });
}

async function arrival(page: Page) {
    await waitForScene(page, 'ZyxRocketInterludeScene');
    return page.evaluate(async () => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        const scene = game.scene.keys.ZyxRocketInterludeScene;
        const hero = scene.children.getByName('rocketPlayer'), zyx = scene.children.getByName('rocketZyx');
        const story = (await import('/src/systems/StorySystem.ts')).StorySystem.getInstance().getProgress();
        return {
            facingRight: !hero.flipX, fromLeft: hero.x < zyx.x,
            arrived: hero.x === scene.sceneBuilder.get('forestPlayerTalkHost').x,
            claimed: story.hasClaimedForestCrystal, installed: story.hasInstalledForestCrystal,
            film: !!game.scene.keys.ForestCrystalRewardScene.film,
        };
    });
}

const atShip = { fromLeft: true, facingRight: true, arrived: true, claimed: true, installed: false, film: false };

test('forest film plays the full journey once, restores the mix and ends before installation', async ({ page }) => {
    await startReturn(page);
    await playing(page);
    const first = await page.evaluate(async () => {
        const g = (window as any).__LITTLE_MATH_GAME__, s = g.scene.keys.ForestCrystalRewardScene;
        const { picture, sound } = s.film;
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio().snapshot();
        return {
            source: new URL(picture.video.src).pathname,
            channels: sound.tracks.filter((track: any) => !!track.source).map((track: any) => track.channel).sort(),
            texture: picture.videoTexture.key, ambience: audio.ambience, music: audio.music, decks: audio.decks,
            skip: s.children.getByName('forestFilmConfirm').visible,
        };
    });
    expect(first).toMatchObject({ source: film.video, channels: ['effects', 'music', 'voice'],
        ambience: null, music: null, decks: [], skip: false });
    await page.evaluate(() => {
        (window as any).__LITTLE_MATH_GAME__.scene.pause('ForestCrystalRewardScene');
    });
    await page.waitForFunction(() => {
        const film = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene.film;
        return film.picture.video.paused && film.sound.tracks.every((track: any) => !track.source);
    });
    await page.evaluate(() => {
        (window as any).__LITTLE_MATH_GAME__.scene.resume('ForestCrystalRewardScene');
    });
    await playing(page);
    await page.waitForFunction(async () => {
        const film = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene.film;
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio().snapshot();
        return audio.music === null && audio.ambience === null && film.sound.tracks.every((t: any) => !!t.source);
    });
    expect(await arrival(page)).toEqual(atShip);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxRocketInterludeScene.actionButton.root.alpha === 1);
    const after = await page.evaluate(async key => {
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio().snapshot();
        return {
            music: audio.music, texture: (window as any).__LITTLE_MATH_GAME__.textures.exists(key),
            cues: audio.events.filter(e => ['vo.forest.crystal', 'vo.rocket.1'].includes(e.id)).map(e => e.id),
        };
    }, first.texture);
    expect(after).toEqual({ music: 'm10_zyx_hope', texture: false, cues: ['vo.rocket.1'] });
});

test('one tap reveals OK, a deliberate skip walks in from the left with the saved crystal', async ({ page }) => {
    await startReturn(page, true);
    await playing(page);
    await tap(page);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene
        .children.getByName('forestFilmConfirm').visible);
    await tap(page, 'forestFilmConfirmHost');
    expect(await arrival(page)).toEqual({ ...atShip, arrived: false });
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxRocketInterludeScene.actionButton.root.visible);
    expect(await arrival(page)).toEqual(atShip);
});

test('an already claimed save reaches Zyx in the chosen outfit without replaying the reward', async ({ page }) => {
    const movies: string[] = [];
    page.on('request', request => {
        if (request.resourceType() === 'media' && new URL(request.url()).pathname === film.video) movies.push(request.url());
    });
    await openReward(page, { mute: true, claimed: true, characterType: 'boy_knight' });
    expect(await arrival(page)).toEqual({ ...atShip, arrived: false });
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxRocketInterludeScene.actionButton.root.visible);
    expect(await arrival(page)).toEqual(atShip);
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ZyxRocketInterludeScene
        .children.getByName('rocketPlayer').anims.currentAnim.key)).toBe('boy-knight-idle');
    expect(movies).toEqual([]);
});

test('slow scene timers cannot leave OK over the film or trap a player on a stalled frame', async ({ page }) => {
    await startReturn(page, true);
    await playing(page);
    await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        // The game is still in the foreground. Simulate a decoder that stops
        // delivering pictures without sending the browser's error event.
        scene.time.timeScale = 0.01;
        scene.film.picture.video.pause();
    });
    await tap(page);
    const visible = (shown: boolean) => page.waitForFunction(shown => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        return scene.film && scene.children.getByName('forestFilmConfirm').visible === shown;
    }, shown, { timeout: 6000 });
    await visible(true);
    await visible(false);
    await page.waitForFunction(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        return !scene.film && scene.children.getByName('forestFilmStill') && scene.children.getByName('forestFilmConfirm').visible;
    }, null, { timeout: 8000 });
    await page.evaluate(() => { (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene.time.timeScale = 1; });
    await page.keyboard.press('Escape');
    expect(await arrival(page)).toEqual({ ...atShip, arrived: false });
});

test('reduced motion follows the stills without loading a video or replaying the walk', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const requested: string[] = [];
    page.on('request', request => { if (request.resourceType() === 'media' && new URL(request.url()).pathname === film.video) requested.push(request.url()); });
    await startReturn(page);
    for (let frame = 0; frame < 4; frame++) {
        await page.waitForFunction(index => {
            const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
            return !scene.film && Number(scene.children.getByName('forestFilmStill')?.frame.name) === index;
        }, frame);
        // Artificially slow the animation clock. The stills must continue
        // at the same pace as the guardian's recordings on slow devices.
        if (frame === 0 || frame === 3) await page.evaluate(scale => {
            (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene.time.timeScale = scale;
        }, frame === 0 ? 0.01 : 1);
    }
    expect(await arrival(page)).toEqual(atShip);
    expect(requested).toEqual([]);
});

test('an interrupted film continues with the matching still and Escape leaves the reward intact', async ({ page }) => {
    await startReturn(page, true);
    await playing(page);
    await page.evaluate(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        scene.film.picture.video.currentTime = 8.5;
    });
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene
        .film?.picture.metadata.mediaTime > 8.5);
    await page.evaluate(() => {
        (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene.film.picture.video.dispatchEvent(new Event('error'));
    });
    await page.waitForFunction(() => {
        const scene = (window as any).__LITTLE_MATH_GAME__.scene.keys.ForestCrystalRewardScene;
        return !scene.film && Number(scene.children.getByName('forestFilmStill')?.frame.name) === 2;
    });
    await page.keyboard.press('Escape');
    expect(await arrival(page)).toEqual({ ...atShip, arrived: false });
});
