import { wearLook } from '../appearance/PlayerArt';
import { chapterSpeech, stopChapterSpeech } from '../audio/ChapterSpeech';
import { sfx, voice, gameAudio } from '../audio/AudioDirector';
import Phaser from 'phaser';
import { SILVERPOND_ENABLED } from '../config/buildVariant';
import { SceneBuilder } from '../systems/SceneBuilder';
import { GameStateManager } from '../systems/GameStateManager';
import { StorySystem } from '../systems/StorySystem';
import { getPlayerSpriteConfig } from '../utils/characterUtils';
import { GuideConfirmButton } from '../ui/GuideConfirmButton';
import { createZyxDialogPortrait } from '../ui/ZyxDialogPortrait';
import { ForestDirectionPrompt } from '../ui/ForestDirectionPrompt';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { getUnderwaterProgress } from '../systems/UnderwaterProgressSystem';
import { embark } from '../systems/MountainExpedition';
import { hasNextCityAccess } from '../systems/DepthCrystalProgressSystem';
import { UnderwaterUI, waterHost } from '../ui/UnderwaterUI';
import { fitWaterText, UnderwaterButton, waterArtwork } from '../ui/UnderwaterTheme';
import type { SceneAssetPlugin } from '../systems/SceneAssetPlugin';

type ZyxRocketInterludeData = {
    resumeMountain?: boolean;
    arrivedFromForestFilm?: boolean;
    testMode?: boolean;
    machineCompleted?: boolean;
    crystal?: 'forest' | 'depth';
};

type SceneHost = {
    x: number;
    y: number;
    depth: number;
};

const DIALOGUE_PAGES = [
    {
        text: 'MŮJ KRYSTAL',
        iconTexture: 'story-icon-crystal-fell',
        iconSize: 150,
    },
    {
        text: 'PRVNÍ KRYSTAL',
        iconTexture: 'story-icon-machine',
        iconSize: 150,
    },
    {
        text: 'KE STROJI',
        iconTexture: 'forest-crystal-story',
        iconSize: 126,
    },
];

export class ZyxRocketInterludeScene extends Phaser.Scene {
    declare sceneAssets: SceneAssetPlugin;
    private sceneBuilder!: SceneBuilder;
    private testMode = false;
    private machineCompleted = false;
    private depthCrystal = false;
    private dialoguePage = 0;
    private dialoguePanel!: Phaser.GameObjects.Container;
    private dialogueText!: Phaser.GameObjects.Text;
    private dialogueIcon!: Phaser.GameObjects.Image;
    private actionButton!: GuideConfirmButton;

    constructor() {
        super({ key: 'ZyxRocketInterludeScene' });
    }

    init(data: ZyxRocketInterludeData = {}): void {
        CoopSessionManager.getInstance().activatePlayerA();
        this.testMode = data.testMode === true;
        this.depthCrystal = data.crystal === 'depth' || (!data.crystal
            && GameStateManager.getInstance().getPlayer().underwaterProgress?.depthCrystalClaimed === true);
        this.machineCompleted = this.depthCrystal
            ? hasNextCityAccess(GameStateManager.getInstance().getPlayer())
            : data.machineCompleted === true || (!this.testMode
                && StorySystem.getInstance().getProgress().hasInstalledForestCrystal);
        this.dialoguePage = 0;
    }

    preload(): void {
        if (SILVERPOND_ENABLED && !this.depthCrystal && this.machineCompleted) {
            this.sceneAssets.queueSceneTextures('SilverpondTownMockScene');
        }
        if (SILVERPOND_ENABLED && this.depthCrystal && !this.textures.exists('underwater-depth-crystal')) {
            this.load.image('underwater-depth-crystal', `assets/${this.cache.json.get('textures').images['underwater-depth-crystal']}`);
        }
    }

    create(data: ZyxRocketInterludeData = {}): void {
        if (!SILVERPOND_ENABLED && this.depthCrystal) {
            this.scene.start('TownScene');
            return;
        }

        // Only a profile load requests this. Returning from the chapter must
        // show the ship and its exits without entering the mountain again.
        if (data.resumeMountain && this.depthCrystal && this.machineCompleted && embark(this)) return;
        this.sceneBuilder = new SceneBuilder(this);
        this.sceneBuilder.buildScene('ZyxRocketInterludeScene');
        this.cameras.main.fadeIn(450, 8, 19, 14);

        // Keep the film's screen direction. A completed return ends at the meeting
        // point. Skipping and loading a claimed save approach it from the left.
        const forestReturn = !this.depthCrystal && !this.machineCompleted;
        const playerEntry = waterHost(this.sceneBuilder, forestReturn ? 'forestPlayerEntryHost' : 'rocketPlayerEntryHost');
        const playerTalk = waterHost(this.sceneBuilder, forestReturn ? 'forestPlayerTalkHost' : 'rocketPlayerTalkHost');
        const zyxHost = waterHost(this.sceneBuilder, forestReturn ? 'forestZyxHost' : 'rocketZyxHost');
        const arrived = this.machineCompleted || (forestReturn && (data.arrivedFromForestFilm === true
            || window.matchMedia('(prefers-reduced-motion: reduce)').matches));
        const playerConfig = getPlayerSpriteConfig(
            GameStateManager.getInstance().getPlayer().characterType
        );
        const playerStart = arrived ? playerTalk : playerEntry;
        const player = this.add.sprite(playerStart.x, playerStart.y, playerConfig.idleTexture)
            .setName('rocketPlayer')
            .setOrigin(0.5, 1)
            .setDepth(playerStart.depth)
            .setFlipX(playerStart.x > zyxHost.x);
        const startAnimation = arrived ? playerConfig.idleAnim : playerConfig.walkAnim;
        if (this.anims.exists(startAnimation)) player.play(startAnimation);
        wearLook(player, GameStateManager.getInstance().getPlayer());

        const zyx = this.add.sprite(
            zyxHost.x,
            zyxHost.y,
            'spritesheet-zyx-transparent2-sheet'
        ).setName('rocketZyx').setOrigin(0.5, 1).setScale(0.38).setDepth(zyxHost.depth);
        if (this.anims.exists('zyx-idle')) zyx.play('zyx-idle');
        this.input.keyboard?.on('keydown-ESC', () => this.scene.start('MenuScene'));

        if (this.depthCrystal) {
            if (!this.textures.exists('underwater-depth-crystal')) {
                new UnderwaterUI(this).dialog('SPOJENÍ', '📶 ↻',
                    'ZKUSIT ZNOVU', () => this.scene.restart({ crystal: 'depth' }));
                return;
            }
            this.createDepthCrystalReturn(player, playerConfig);
            return;
        }

        if (this.machineCompleted) {
            this.createSilverpondExit(player, playerConfig.walkAnim);
            return;
        }

        this.createDialogue();
        this.dialoguePanel.setAlpha(0).setY(this.dialoguePanel.y + 28);
        this.actionButton.root.setAlpha(0).setVisible(false);

        const greet = () => {
            player.setDepth(playerTalk.depth).setFlipX(playerTalk.x > zyxHost.x);
            if (this.anims.exists(playerConfig.idleAnim)) player.play(playerConfig.idleAnim, true);
            this.tweens.add({
                targets: this.dialoguePanel,
                y: this.dialoguePanel.y - 28,
                alpha: 1,
                duration: 420,
                ease: 'Back.easeOut',
            });
            this.actionButton.root.setVisible(true);
            voice(this, 'vo.rocket.1');
            this.tweens.add({
                targets: this.actionButton.root,
                alpha: 1,
                duration: 380,
                delay: 140,
            });
        };
        if (arrived) {
            this.time.delayedCall(800, greet);
        } else {
            this.tweens.add({
                targets: player,
                x: playerTalk.x,
                y: playerTalk.y,
                duration: 1300,
                ease: 'Sine.easeInOut',
                onComplete: greet,
            });
        }
    }

    private getHost(id: string, fallback: SceneHost): SceneHost {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(id);
        return {
            x: host?.x ?? fallback.x,
            y: host?.y ?? fallback.y,
            depth: host?.depth ?? fallback.depth,
        };
    }

    /** The second visit is a world interaction: a glowing hatch, not three dialogue pages. */
    private createDepthCrystalReturn(player: Phaser.GameObjects.Sprite, config: ReturnType<typeof getPlayerSpriteConfig>): void {
        const game = GameStateManager.getInstance(), coop = CoopSessionManager.getInstance();
        const eachPlayer = (callback: () => void) => {
            if (coop.isCoopActive()) coop.forBothPlayers(callback);
            else { callback(); game.save(); }
        };
        eachPlayer(() => { getUnderwaterProgress(game.getPlayer()).depthCrystalShipActive = true; });
        const host = (id: string) => waterHost(this.sceneBuilder, id);
        const party = [{ sprite: player, config, destination: host('depthShipPlayerHost') }];
        if (coop.isCoopActive()) {
            coop.activatePlayerB();
            const guestProfile = game.getPlayer();
            const guestConfig = getPlayerSpriteConfig(guestProfile.characterType);
            coop.activatePlayerA();
            const destination = host('depthShipGuestHost');
            const guest = this.add.sprite(this.machineCompleted ? destination.x : player.x + 110,
                destination.y, guestConfig.idleTexture).setOrigin(.5, 1).setFlipX(true).setDepth(destination.depth);
            wearLook(guest, guestProfile);
            party.push({ sprite: guest, config: guestConfig, destination });
        }
        const message = waterArtwork(this, 'silverpond-fairy-title-frame', host('depthShipMessageFrame'));
        const textHost = host('depthShipMessageText');
        const text = this.add.text(textHost.x, textHost.y, this.machineCompleted
            ? 'DVA KRYSTALY'
            : 'KE STROJI', {
            resolution: 2, fontFamily: 'Georgia, serif', fontSize: '25px', color: '#effcfa',
            align: 'center', lineSpacing: 4,
        }).setOrigin(.5).setDepth(textHost.depth).setName('depthShipMessage');
        fitWaterText(text, textHost, 25);
        message.setAlpha(0); text.setAlpha(0);
        const showMessage = () => this.tweens.add({ targets: [message, text], alpha: 1, duration: 400 });

        if (this.machineCompleted) {
            party.forEach(actor => {
                actor.sprite.setPosition(actor.destination.x, actor.destination.y);
                if (this.anims.exists(actor.config.idleAnim)) actor.sprite.play(actor.config.idleAnim);
            });
            showMessage();
            const ui = new UnderwaterUI(this);
            new UnderwaterButton(this, { ...host('depthShipNextCityHost'), name: 'depthShipNextCity',
                label: 'NOVÉ MĚSTO', fontSize: 22, onClick: () => {
                    if (ui.modal || embark(this)) return;
                    ui.explain('NOVÉ MĚSTO', '🏰  ⏳', () => undefined);
                } });
            new UnderwaterButton(this, { ...host('depthShipReturnHost'), name: 'depthShipReturn',
                label: 'SILVERPOND', fontSize: 22, onClick: () => {
                    if (ui.modal) return;
                    eachPlayer(() => { getUnderwaterProgress(game.getPlayer()).depthCrystalShipActive = false; });
                    this.scene.start(game.isPreviewActive() ? 'MenuScene' : 'SilverpondTownMockScene');
                } });
            return;
        }

        const hatch = host('depthShipHatchHost');
        const glow = this.add.ellipse(hatch.x, hatch.y, hatch.width, hatch.height, 0x66edff, .16)
            .setStrokeStyle(3, 0x9ff5ff, .7).setDepth(hatch.depth);
        const symbol = waterArtwork(this, 'underwater-depth-crystal', host('depthShipCrystalHost'));
        const hit = this.add.container(hatch.x, hatch.y).setSize(hatch.width, hatch.height)
            .setDepth(hatch.depth + 2).setName('depthShipHatch');
        const pulse = this.tweens.add({ targets: glow, alpha: .45, duration: 850, yoyo: true, repeat: -1 });
        hit.on('pointerover', () => { pulse.pause(); glow.setAlpha(1); symbol.setAlpha(1); });
        hit.on('pointerout', () => { pulse.resume(); symbol.setAlpha(.9); });
        hit.once('pointerup', () => {
            stopChapterSpeech(this);
            hit.disableInteractive();
            sfx(this, 'ui.confirm');
            party.forEach((actor, index) => {
                if (this.anims.exists(actor.config.walkAnim)) actor.sprite.play(actor.config.walkAnim);
                const arrival = host(index ? 'depthShipGuestHatchArrival' : 'depthShipHatchArrival');
                this.tweens.add({ targets: actor.sprite, x: arrival.x, y: arrival.y, duration: 1100, ease: 'Sine.easeInOut' });
            });
            this.time.delayedCall(1000, () => this.cameras.main.fadeOut(400, 10, 24, 29));
            this.time.delayedCall(1410, () => this.scene.start('ZyxCrystalMachineScene', { crystal: 'depth', testMode: this.testMode }));
        });
        party.forEach((actor, index) => {
            if (this.anims.exists(actor.config.walkAnim)) actor.sprite.play(actor.config.walkAnim);
            this.tweens.add({ targets: actor.sprite, x: actor.destination.x, y: actor.destination.y,
                duration: 1300, ease: 'Sine.easeInOut', onComplete: () => {
                    if (this.anims.exists(actor.config.idleAnim)) actor.sprite.play(actor.config.idleAnim);
                    if (!index) {
                        showMessage();
                        hit.setInteractive({ useHandCursor: true });
                        chapterSpeech(this, 'p12');
                    }
                } });
        });
    }

    private createDialogue(): void {
        const host = (id: string) => waterHost(this.sceneBuilder, id);
        const panel = host('zyxDialogueHost');
        this.dialoguePanel = this.add.container(0, 0).setDepth(panel.depth)
            .setData('safeArea', host('zyxDialogueSafeHost'));
        const frame = waterArtwork(this, 'zyx-dialog-frame-story', panel).setName('zyxDialogFrame');
        const portrait = createZyxDialogPortrait(this, host('zyxDialoguePortraitHost'));
        const speakerHost = host('zyxDialogueSpeakerHost');
        const speaker = this.add.text(speakerHost.x, speakerHost.y, 'ZYX', {
            resolution: 2,
            fontFamily: 'Palatino Linotype, Book Antiqua, Georgia, serif',
            fontSize: '27px',
            fontStyle: 'bold',
            color: '#9cecf0',
            stroke: '#1a1010',
            strokeThickness: 4,
            letterSpacing: 2,
        }).setOrigin(0.5).setDepth(speakerHost.depth);
        const iconFrameHost = host('zyxDialogueIllustrationFrameHost');
        const iconFrame = this.add.graphics().setDepth(iconFrameHost.depth);
        iconFrame.fillStyle(0x14231c, 0.98);
        iconFrame.lineStyle(3, 0x8b6837, 1);
        const { x, y, width, height } = iconFrameHost;
        iconFrame.fillRoundedRect(x - width / 2, y - height / 2, width, height, 17);
        iconFrame.strokeRoundedRect(x - width / 2, y - height / 2, width, height, 17);
        this.dialogueIcon = waterArtwork(this, DIALOGUE_PAGES[0].iconTexture, host('zyxDialogueIllustrationHost'));
        const title = host('zyxDialogueTitleHost');
        this.dialogueText = this.add.text(title.x, title.y, DIALOGUE_PAGES[0].text, {
            resolution: 2,
            fontFamily: 'Georgia, serif',
            fontSize: '30px',
            color: '#f5edd8',
            stroke: '#160e0b',
            strokeThickness: 2,
        }).setOrigin(0.5).setDepth(title.depth);
        const crystal = waterArtwork(this, 'forest-crystal-story', host('zyxDialogueCrystalHost'));
        this.dialoguePanel.add([
            frame,
            portrait,
            speaker,
            iconFrame,
            this.dialogueIcon,
            this.dialogueText,
            crystal,
        ]);
        this.dialoguePanel.sort('depth');

        const buttonHost = this.getHost('zyxDialogueButtonHost', { x: 1035, y: 664, depth: 110 });
        const buttonDef = this.sceneBuilder.getElementDef('zyxDialogueButtonHost');
        this.actionButton = new GuideConfirmButton(this, {
            name: 'zyxDialogueActionButton',
            x: buttonHost.x,
            y: buttonHost.y,
            depth: buttonHost.depth,
            width: buttonDef?.width ?? 260,
            height: buttonDef?.height ?? 104,
            onConfirm: () => this.advanceDialogue(),
        });
    }

    private fitDialogueIcon(size: number): void {
        const box = waterHost(this.sceneBuilder, 'zyxDialogueIllustrationHost');
        this.dialogueIcon.setScale(Math.min(size / this.dialogueIcon.width, size / this.dialogueIcon.height,
            box.width / this.dialogueIcon.width, box.height / this.dialogueIcon.height));
    }

    private advanceDialogue(): void {
        gameAudio().cancel(this);
        sfx(this, 'ui.page');
        if (!SILVERPOND_ENABLED && this.machineCompleted) {
            this.actionButton.setEnabled(false);
            this.cameras.main.fadeOut(350, 7, 16, 12);
            this.time.delayedCall(360, () => this.scene.start('TownScene'));
            return;
        }

        if (this.dialoguePage >= DIALOGUE_PAGES.length - 1) {
            this.actionButton.setEnabled(false);
            this.cameras.main.fadeOut(350, 7, 16, 12);
            this.time.delayedCall(360, () => {
                this.scene.start('ZyxCrystalMachineScene', { testMode: this.testMode });
            });
            return;
        }

        this.dialoguePage += 1;
        const nextPage = DIALOGUE_PAGES[this.dialoguePage];
        this.actionButton.setEnabled(false);
        this.tweens.add({
            targets: [this.dialogueText, this.dialogueIcon],
            alpha: 0,
            duration: 150,
            onComplete: () => {
                this.dialogueText.setText(nextPage.text);
                voice(this, `vo.rocket.${this.dialoguePage + 1}`);
                this.dialogueIcon.setTexture(nextPage.iconTexture);
                this.fitDialogueIcon(nextPage.iconSize);
                this.tweens.add({
                    targets: [this.dialogueText, this.dialogueIcon],
                    alpha: 1,
                    duration: 220,
                    onComplete: () => this.actionButton.setEnabled(true),
                });
            },
        });
    }

    private createSilverpondExit(
        player: Phaser.GameObjects.Sprite,
        walkAnimation: string
    ): void {
        if (!SILVERPOND_ENABLED) {
            this.createDialogue();
            this.dialogueText.setText('MATHORIA ČEKÁ');
            this.dialogueIcon.setTexture('forest-crystal-story');
            this.fitDialogueIcon(126);
            return;
        }

        const host = this.getHost('rocketSilverpondExitHost', { x: 1160, y: 520, depth: 70 });
        const prompt = new ForestDirectionPrompt(this, {
            x: host.x,
            y: host.y,
            depth: host.depth,
            label: 'SILVERPOND',
            onClick: () => {
                prompt.setEnabled(false);
                if (!this.testMode) {
                    StorySystem.getInstance().completeForestMilestone('silverpond');
                }
                if (this.anims.exists(walkAnimation)) player.play(walkAnimation);
                player.setFlipX(false);
                this.tweens.add({
                    targets: player,
                    x: 1360,
                    duration: 1150,
                    ease: 'Sine.easeInOut',
                    onComplete: () => {
                        this.cameras.main.fadeOut(350, 8, 19, 14);
                        this.time.delayedCall(360, () => {
                            this.scene.start('SilverpondTownMockScene');
                        });
                    },
                });
            },
        });

        prompt.root.setAlpha(0);
        this.tweens.add({
            targets: prompt.root,
            alpha: 1,
            duration: 450,
            delay: 200,
        });
    }
}
