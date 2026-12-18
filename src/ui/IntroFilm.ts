import Phaser from 'phaser';
import { gameAudio } from '../audio/AudioDirector';
import type { FilmSoundtrack } from '../audio/FilmSoundtrack';
import film from '../data/intro-film.json';
import { SceneLoadingScreen } from '../loading/SceneLoadingScreen';
import type { WaterHost } from './SceneLayoutHost';

/** Owns one showing of the opening film, including its non-Phaser audio and temporary texture. */
export class IntroFilm {
    private readonly picture: Phaser.GameObjects.Video;
    private sound?: FilmSoundtrack;
    private loading?: SceneLoadingScreen;
    private lastFrame = -1;
    private waiting = 0;
    private ready = false;
    private disposed = false;

    constructor(private scene: Phaser.Scene, host: WaterHost, onEnd: () => void, private onFailure: (time: number) => void) {
        const events = Phaser.GameObjects.Events;
        this.picture = scene.add.video(host.x, host.y).setName('introFilm').setDepth(host.depth).setVisible(false);
        this.picture.once(events.VIDEO_CREATED, (_: unknown, width: number, height: number) => {
            this.picture.setScale(Math.min(host.width / width, host.height / height)).setVisible(true);
            this.loading?.destroy();
            this.loading = undefined;
        });
        this.picture.once(events.VIDEO_COMPLETE, onEnd);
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
        scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    }

    async play(): Promise<void> {
        // loadURL(..., true) sets autoplay before the stems have decoded.
        this.picture.loadURL(film.video).pause();
        const video = this.picture.video;
        if (!video) return this.fail();
        video.muted = true;
        this.sound = gameAudio().beginFilm();
        await this.sound?.load(film);
        if (this.disposed) return;
        this.ready = true;
        this.resume();
    }

    private update(_time: number, delta: number): void {
        const video = this.picture.video;
        if (!video || document.hidden) return;
        const frame = this.picture.metadata?.mediaTime ?? -1;
        if (frame !== this.lastFrame) {
            this.lastFrame = frame;
            this.waiting = 0;
        } else {
            this.waiting += delta;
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
        if (!this.disposed) this.onFailure(Math.max(0, this.lastFrame));
    }

    destroy(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.scene.events.off(Phaser.Scenes.Events.PAUSE, this.pause, this);
        this.scene.events.off(Phaser.Scenes.Events.RESUME, this.resume, this);
        this.scene.game.events.off(Phaser.Core.Events.PAUSE, this.pause, this);
        this.scene.game.events.off(Phaser.Core.Events.RESUME, this.resume, this);
        this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
        this.loading?.destroy();
        this.sound?.destroy();
        const texture = this.picture.videoTexture;
        this.picture.destroy();
        if (texture && this.scene.textures.exists(texture.key)) this.scene.textures.remove(texture.key);
    }
}
