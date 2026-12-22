import Phaser from 'phaser';
import { voice } from '../audio/AudioDirector';
import { sceneCue } from '../audio/SceneAudioPlugin';
import forestFilm from '../data/forest-film.json';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { SceneBuilder } from '../systems/SceneBuilder';
import { StorySystem } from '../systems/StorySystem';
import { GuideConfirmButton } from '../ui/GuideConfirmButton';
import { waterHost } from '../ui/SceneLayoutHost';
import { onFilmTime, StoryFilm } from '../ui/StoryFilm';

/** VictoryScene shows the receipt. This scene also resumes old saves after the guardian. */
export class ForestCrystalRewardScene extends Phaser.Scene {
    private sceneBuilder!: SceneBuilder;
    private testMode = false;
    private film?: StoryFilm;

    constructor() {
        super({ key: 'ForestCrystalRewardScene' });
    }

    init(data: { testMode?: boolean } = {}): void {
        CoopSessionManager.getInstance().activatePlayerA();
        this.testMode = data.testMode === true;
    }

    create(): void {
        if (!this.testMode) {
            const story = StorySystem.getInstance();
            if (story.getProgress().hasClaimedForestCrystal) {
                this.scene.start('ZyxRocketInterludeScene', { crystal: 'forest' });
                return;
            }
            // Persist the handoff before playback. Skipping or reloading never repeats
            // the battle payout, and installation still belongs to the machine puzzle.
            story.completeForestMilestone('crystal');
        }
        this.sceneBuilder = new SceneBuilder(this);
        this.sceneBuilder.buildScene('ForestCrystalRewardScene');
        // SceneAudioPlugin binds sceneCue on CREATE. Take over the mix on that
        // same event, after its listener, before the first rendered frame.
        this.events.once(Phaser.Scenes.Events.CREATE, this.playReturnToZyx, this);
    }

    private playReturnToZyx(): void {
        const host = waterHost(this.sceneBuilder, 'forestFilmHost');
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let leaving = false;
        let stopPanels: (() => void) | undefined;
        const stop = () => {
            stopPanels?.();
            stopPanels = undefined;
            this.film?.destroy();
            this.film = undefined;
            this.input.keyboard?.off('keydown-ESC', skip);
        };
        const finish = (arrived: boolean) => {
            if (leaving) return;
            leaving = true;
            stop();
            this.scene.start('ZyxRocketInterludeScene', {
                testMode: this.testMode, crystal: 'forest', arrivedFromForestFilm: arrived || reduced,
            });
        };
        const skip = () => finish(false);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
        this.add.rectangle(host.x, host.y, host.width, host.height, 0x000000).setDepth(host.depth);
        const confirm = new GuideConfirmButton(this, {
            ...waterHost(this.sceneBuilder, 'forestFilmConfirmHost'),
            name: 'forestFilmConfirm', onConfirm: skip,
        });

        const stills = (time: number) => {
            if (leaving) return;
            stop();
            if (!this.textures.exists('forest-film-panels')) return skip();
            sceneCue(this);
            confirm.root.setVisible(true);
            this.input.keyboard?.once('keydown-ESC', skip);
            // Same four cuts at 24 fps. Continue at the appropriate picture on a decode error.
            const starts = [0, 96, 184, 268, 384];
            const panel = this.add.image(host.x, host.y, 'forest-film-panels')
                .setName('forestFilmStill').setDepth(host.depth);
            panel.setScale(Math.min(host.width / panel.width, host.height / panel.height));
            let index = starts.slice(1, -1).filter(frame => time * 24 >= frame).length;
            let position = starts[index];
            const show = () => {
                panel.setFrame(index);
                if (index === 0) voice(this, 'vo.verdant.thanks');
                if (index === 1) voice(this, 'vo.verdant.return');
            };
            show();
            stopPanels = onFilmTime(this, elapsed => {
                position += elapsed * 24 / 1000;
                if (position < starts[index + 1]) return;
                index++;
                if (index === starts.length - 1) return finish(true);
                show();
            });
        };

        if (reduced || !this.game.device.video.mp4) return stills(0);
        sceneCue(this, null);
        this.film = new StoryFilm(this, host, {
            name: 'forestFilm', source: forestFilm, confirm: confirm.root,
            onEnd: () => finish(true), onSkip: skip, onFailure: stills,
        });
        void this.film.play();
    }
}
