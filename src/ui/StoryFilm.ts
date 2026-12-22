import Phaser from 'phaser';
import { gameAudio } from '../audio/AudioDirector';
import type { FilmSoundtrack } from '../audio/FilmSoundtrack';
import { SceneLoadingScreen } from '../loading/SceneLoadingScreen';
import type { WaterHost } from './SceneLayoutHost';

type StoryFilmOptions = {
    name: string;
    source: { video: string; voice: string; music: string; effects: string };
    confirm: Phaser.GameObjects.Container;
    onSkip: () => void;
    onEnd: () => void;
    onFailure: (time: number) => void;
};

/** Movies and their stills follow real time, even if Phaser smooths slow
 * frames. Count only the time this scene is active in the foreground. */
export function onFilmTime(scene: Phaser.Scene, advance: (elapsed: number) => void): () => void {
    let previous: number | undefined;
    const reset = () => { previous = undefined; };
    const tick = (time: number) => {
        if (document.hidden) return reset();
        const elapsed = Math.max(0, time - (previous ?? time));
        previous = time;
        advance(elapsed);
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.on(Phaser.Scenes.Events.PAUSE, reset);
    scene.game.events.on(Phaser.Core.Events.PAUSE, reset);
    return () => {
        scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
        scene.events.off(Phaser.Scenes.Events.PAUSE, reset);
        scene.game.events.off(Phaser.Core.Events.PAUSE, reset);
    };
}

/** Owns one showing, including the temporary texture, skip gestures and soundtrack. */
export class StoryFilm {
    private readonly picture: Phaser.GameObjects.Video;
    private sound?: FilmSoundtrack;
    private loading?: SceneLoadingScreen;
    private lastFrame = -1;
    private waiting = 0;
    private ready = false;
    private disposed = false;
    private readonly stopClock: () => void;
    private skipRemaining = 0;

    constructor(private scene: Phaser.Scene, host: WaterHost, private options: StoryFilmOptions) {
        const events = Phaser.GameObjects.Events;
        options.confirm.setVisible(false);
        scene.input.on('pointerdown', this.revealSkip, this);
        scene.input.on('pointermove', this.revealSkip, this);
        scene.input.keyboard?.on('keydown-ESC', options.onSkip);
        this.picture = scene.add.video(host.x, host.y).setName(options.name).setDepth(host.depth).setVisible(false);
        this.picture.once(events.VIDEO_CREATED, (_: unknown, width: number, height: number) => {
            this.picture.setScale(Math.min(host.width / width, host.height / height)).setVisible(true);
            this.loading?.destroy();
            this.loading = undefined;
        });
        this.picture.once(events.VIDEO_COMPLETE, options.onEnd);
        this.picture.once(events.VIDEO_UNSUPPORTED, this.fail, this);
        this.picture.once(events.VIDEO_LOCKED, this.fail, this);
        this.picture.on(events.VIDEO_ERROR, (_: unknown, error: Event | DOMException) => {
            // Pausing while play() is pending rejects it. Resume will retry at the same time.
            if ('name' in error && error.name === 'AbortError') return;
            this.fail();
        });
        scene.events.on(Phaser.Scenes.Events.PAUSE, this.pause, this);
        scene.events.on(Phaser.Scenes.Events.RESUME, this.resume, this);
        scene.game.events.on(Phaser.Core.Events.PAUSE, this.pause, this);
        scene.game.events.on(Phaser.Core.Events.RESUME, this.resume, this);
        this.stopClock = onFilmTime(scene, elapsed => this.update(elapsed));
    }

    private revealSkip(): void {
        this.options.confirm.setVisible(true);
        this.skipRemaining = 3500;
    }

    async play(): Promise<void> {
        // loadURL(..., true) sets autoplay before the stems have decoded.
        this.picture.loadURL(this.options.source.video).pause();
        const video = this.picture.video;
        if (!video) return this.fail();
        video.muted = true;
        this.sound = gameAudio().beginFilm();
        await this.sound?.load(this.options.source);
        if (this.disposed) return;
        this.ready = true;
        this.resume();
    }

    private update(elapsed: number): void {
        const video = this.picture.video;
        if (!video) return;
        if (this.skipRemaining > 0) {
            this.skipRemaining -= elapsed;
            if (this.skipRemaining <= 0) this.options.confirm.setVisible(false);
        }
        const frame = this.picture.metadata?.mediaTime ?? -1;
        if (frame !== this.lastFrame) {
            this.lastFrame = frame;
            this.waiting = 0;
        } else {
            this.waiting += elapsed;
            if (this.waiting > 8000) return this.fail();
            if (frame < 0 && this.waiting > 500) this.loading ??= new SceneLoadingScreen(this.scene);
        }
        if (frame >= 0) this.sound?.sync(video);
    }

    private pause(): void {
        this.picture.pause();
        this.sound?.pause();
    }

    private resume(): void {
        if (this.ready && !document.hidden && !this.scene.game.isPaused && !this.scene.sys.isPaused()) {
            this.picture.resume();
        }
    }

    private fail(): void {
        if (!this.disposed) this.options.onFailure(Math.max(0, this.lastFrame));
    }

    destroy(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.scene.input.off('pointerdown', this.revealSkip, this);
        this.scene.input.off('pointermove', this.revealSkip, this);
        this.scene.input.keyboard?.off('keydown-ESC', this.options.onSkip);
        this.scene.events.off(Phaser.Scenes.Events.PAUSE, this.pause, this);
        this.scene.events.off(Phaser.Scenes.Events.RESUME, this.resume, this);
        this.scene.game.events.off(Phaser.Core.Events.PAUSE, this.pause, this);
        this.scene.game.events.off(Phaser.Core.Events.RESUME, this.resume, this);
        this.stopClock();
        this.loading?.destroy();
        this.sound?.destroy();
        const texture = this.picture.videoTexture;
        this.picture.destroy();
        if (texture && this.scene.textures.exists(texture.key)) this.scene.textures.remove(texture.key);
    }
}
