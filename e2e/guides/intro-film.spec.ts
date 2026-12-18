import type { Page } from 'playwright/test';
import { expect, openSeededGame, test, waitForScene } from '../arena/helpers/arena-harness';

async function openIntro(page: Page) {
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.getScenes(true).at(-1).scene.start('ComicScene', {});
    });
    await waitForScene(page, 'ComicScene');
}

async function filmPlaying(page: Page) {
    await page.waitForFunction(() => {
        const film = (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene.film;
        return film?.picture.metadata?.mediaTime > 0.2 && !film.picture.video.paused;
    }, null, { timeout: 12_000 });
}

async function tap(page: Page, x: number, y: number) {
    const box = (await page.locator('#game-container > canvas').boundingBox())!;
    const point = { x: box.x + x * box.width / 1280, y: box.y + y * box.height / 720 };
    if (test.info().project.use.hasTouch) await page.touchscreen.tap(point.x, point.y);
    else {
        await page.mouse.move(point.x, point.y);
        await page.evaluate(() => new Promise(resolve => (window as any).__LITTLE_MATH_GAME__.events.once('poststep', resolve)));
        await page.mouse.click(point.x, point.y, { delay: 100 });
    }
}

test.beforeEach(async ({ page }, info) => {
    await openSeededGame(page, false, {}, {}, {}, {}, info.project.name.includes('canvas') ? '/?renderer=canvas' : '/');
    await page.evaluate(async () => {
        (await import('/src/systems/GameStateManager.ts')).GameStateManager.getInstance().loadSlot(0);
    });
    await page.keyboard.press('Shift'); // A real gesture unlocks the game mixer.
});

test('movie shares the game mixer, resumes in sync and hands off once to the short slime guide', async ({ page }) => {
    await openIntro(page);
    await filmPlaying(page);
    const mix = await page.evaluate(async () => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        const scene = game.scene.keys.ComicScene;
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        audio.setVolume('music', 0);
        await new Promise(resolve => game.events.once('poststep', resolve));
        const sound = scene.film.sound;
        return {
            music: audio.snapshot().music, decks: audio.snapshot().decks.length,
            channels: Object.fromEntries(sound.tracks.map((t: any) => [t.channel, !!t.source && t.gain.gain.value > 0])),
            texture: scene.film.picture.videoTexture.key,
        };
    });
    expect(mix).toMatchObject({ music: null, decks: 0, channels: { voice: true, music: false, effects: true } });
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.pause('ComicScene'));
    await page.waitForFunction(() => {
        const film = (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene.film;
        return film.picture.video.paused && film.sound.tracks.every((track: any) => !track.source);
    });
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.keys.ComicScene.film.picture.video.currentTime = 31;
        game.scene.resume('ComicScene');
    });
    await page.waitForFunction(() => {
        const film = (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene.film;
        const sound = film.sound;
        return film.picture.metadata.mediaTime > 31 && sound.tracks.every((track: any) => track.source)
            && Math.abs(sound.context.currentTime - sound.startedAt - film.picture.video.currentTime) < 0.15;
    });
    await waitForScene(page, 'CrashSiteScene');
    await expect.poll(() => page.evaluate(async () => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        return { picture: game.scene.keys.CrashSiteScene.isDialogOpen, music: audio.snapshot().music,
            voices: audio.snapshot().events.filter(e => e.id.startsWith('vo.crash.')).map(e => e.id) };
    })).toEqual({ picture: true, music: 'm10_zyx_hope', voices: ['vo.crash.help'] });
    expect(await page.evaluate(key => (window as any).__LITTLE_MATH_GAME__.textures.exists(key), mix.texture)).toBe(false);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.children
        .getByName('pictureDialog')?.getByName('pictureDialogConfirm')?.getData('ready'));
    await tap(page, 640, 480);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.slime?.visible);
    await tap(page, 750, 580);
    await waitForScene(page, 'BattleScene');
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.sys.settings.data.mode))
        .toBe('tutorial');
});

test('a tap reveals OK, skipping keeps the full introduction, and Escape works on replay', async ({ page }) => {
    await openIntro(page);
    await filmPlaying(page);
    await tap(page, 600, 400);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene.confirmButton.root.visible);
    await tap(page, 1080, 640);
    await waitForScene(page, 'CrashSiteScene');
    await tap(page, 450, 560);
    await expect.poll(() => page.evaluate(async () => {
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        return audio.snapshot().events.filter(e => e.id.startsWith('vo.crash.')).map(e => e.id);
    })).toEqual(['vo.crash.hello']);
    await openIntro(page);
    await filmPlaying(page);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'CrashSiteScene');
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.CrashSiteScene.introWatched)).toBe(false);
});

test('reduced motion and rejected video both keep the illustrated introduction playable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openIntro(page);
    const panel = () => page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene;
        return { film: !!s.film, index: s.currentPanelIndex, visible: s.currentPanel?.alpha === 1,
            motion: s.currentPanel && s.tweens.isTweening(s.currentPanel) };
    });
    await expect.poll(panel).toMatchObject({ film: false, index: 0, visible: true, motion: false });
    await tap(page, 1080, 640);
    await expect.poll(panel).toMatchObject({ index: 1, visible: true, motion: false });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => {
        HTMLVideoElement.prototype.play = () => Promise.reject(new DOMException('Autoplay blocked', 'NotAllowedError'));
    });
    await openIntro(page);
    await expect.poll(panel).toMatchObject({ film: false, index: 0, visible: true, motion: true });
    await tap(page, 1080, 640);
    await expect.poll(panel).toMatchObject({ index: 1, visible: true });
});

test('a muted film survives a game pause and a decode error continues at the slime panel', async ({ page }) => {
    await page.evaluate(async () => {
        const audio = (await import('/src/audio/AudioDirector.ts')).gameAudio();
        for (const channel of ['voice', 'music', 'effects'] as const) audio.setVolume(channel, 0);
    });
    await openIntro(page);
    await filmPlaying(page);
    const paused = await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.pause();
        const film = game.scene.keys.ComicScene.film;
        return { paused: film.picture.video.paused, tracks: film.sound.tracks.length };
    });
    expect(paused).toEqual({ paused: true, tracks: 0 });
    await page.evaluate(() => {
        const game = (window as any).__LITTLE_MATH_GAME__;
        game.scene.keys.ComicScene.film.picture.video.currentTime = 22;
        game.resume();
    });
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene.film.lastFrame > 22);
    await page.evaluate(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene;
        s.film.picture.video.dispatchEvent(new Event('error'));
    });
    await page.waitForFunction(() => {
        const s = (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene;
        return !s.film && s.currentPanelIndex === 4 && s.currentPanel?.alpha === 1;
    });
    await tap(page, 1080, 640);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.ComicScene.currentPanelIndex === 5);
});
