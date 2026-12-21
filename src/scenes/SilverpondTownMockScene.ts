import { lakeGuide } from '../audio/LakeGuide';
import { LAKE_HEART, LAKE_SURFACE, hasLakePearl, lakeAwake, lakeKnown } from '../systems/SilverpondRituals';
import { ritualCrystal } from '../systems/forge/GeodeSystem';
import { gameAudio, voice } from '../audio/AudioDirector';
import type { PlayerState } from '../types';
import { chapterSpeech, stopChapterSpeech } from '../audio/ChapterSpeech';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { followTownFox } from '../appearance/TownFox';
import { wearLook } from '../appearance/PlayerArt';
import Phaser from 'phaser';
import { DEV_TOOLS_ENABLED } from '../config/buildVariant';
import { SceneBuilder } from '../systems/SceneBuilder';
import { WalkingSceneHud } from '../ui/WalkingSceneHud';
import { GameStateManager } from '../systems/GameStateManager';
import { StorySystem } from '../systems/StorySystem';
import { hasGuildNews } from '../systems/GuildNotices';
import { shouldBackfillLakeFairyReward } from '../systems/SilverpondProgressSystem';
import { hasUnseenSilverpondQuest } from '../systems/SilverpondQuestProgress';
import { needsDepthCrystalShipReturn, hasNextCityAccess } from '../systems/DepthCrystalProgressSystem';
import { UnderwaterButton } from '../ui/UnderwaterTheme';
import { getPlayerSpriteConfig, type PlayerSpriteConfig } from '../utils/characterUtils';
import { canClaimDepthCrystal, canEnterUnderwater, hasBeenUnderwater } from '../systems/UnderwaterProgressSystem';
import { MedievalActionButton } from '../ui/MedievalActionButton';
import { recoverTownPlayers } from '../systems/TownRecoverySystem';
import { SilverpondTownAtmosphere } from '../ui/SilverpondTownAtmosphere';

type DoorConfig = {
    hostId: string;
    message: string;
    archRatio: number;
    destinationScene?: string;
};

type HostLayout = {
    x: number;
    y: number;
    width: number;
    height: number;
    depth: number;
    scale: number;
    scaleX: number;
    scaleY: number;
};

const DOOR_GLOW_COLOR = 0x92eeff;

const DOORS: DoorConfig[] = [
    {
        hostId: 'shopDoorHost',
        message: 'OBCHOD',
        archRatio: 0.24,
        destinationScene: 'SilverpondShopMockScene',
    },
    {
        hostId: 'guildDoorHost',
        message: 'CECH',
        archRatio: 0.48,
        destinationScene: 'SilverpondGuildMockScene',
    },
    {
        hostId: 'workshopDoorHost',
        message: 'DÍLNA PYTHIE',
        archRatio: 0.45,
        destinationScene: 'SilverpondPythiaWorkshopMockScene',
    },
    {
        hostId: 'forgeDoorHost',
        message: 'BRUSÍRNA',
        archRatio: 0.42,
        destinationScene: 'SilverpondCrystalForgeMockScene',
    },
    {
        hostId: 'arenaGateHost',
        message: 'VODNÍ ARÉNA',
        archRatio: 0.48,
        destinationScene: 'SilverpondArenaMockScene',
    },
];

/**
 * Production Silverpond town hub. The legacy scene key is retained so existing
 * scene-editor data and saves remain compatible.
 */
export class SilverpondTownMockScene extends Phaser.Scene {
    atmosphere?: SilverpondTownAtmosphere;
    private sceneBuilder!: SceneBuilder;
    private walkers: { actor: Phaser.GameObjects.Sprite; config: PlayerSpriteConfig; floor: number }[] = [];
    private walkingHud!: WalkingSceneHud;
    private toast?: Phaser.GameObjects.Text;
    private doorGlows = new Map<string, Phaser.GameObjects.Graphics>();
    private hoveredDoors = new Set<string>();

    constructor() {
        super({ key: 'SilverpondTownMockScene' });
    }

    create(): void {
        this.input.enabled = true;
        const coop = CoopSessionManager.getInstance();
        coop.activatePlayerA();
        recoverTownPlayers();
        this.sceneBuilder = new SceneBuilder(this);
        this.sceneBuilder.buildScene('SilverpondTownMockScene');
        this.cameras.main.fadeIn(300, 8, 30, 35);

        const gameState = GameStateManager.getInstance();
        if (needsDepthCrystalShipReturn(gameState.getPlayer())) {
            this.scene.start('ZyxRocketInterludeScene');
            return;
        }
        const mill = LAKE_SURFACE.find(site => site.biome === 'zatoka')!;
        this.atmosphere = new SilverpondTownAtmosphere(this, this.sceneBuilder, lakeAwake(gameState.getPlayer(), mill.id));
        const story = StorySystem.getInstance();
        if (story.getProgress().hasUnlockedSilverpond) {
            // Reaching this scene is the persistent regional checkpoint.
            gameState.save();
        }
        if (shouldBackfillLakeFairyReward(gameState.getPlayer())) {
            story.completeLakeFairyQuest();
        }

        const local = gameState.getPlayer();
        const guest = coop.readPartnerSnapshot();
        const party = guest ? [local, guest] : [local];
        this.createPlayers(party);
        // The greeting is shared, so it only makes sense before either hero's first dive.
        if (!party.some(hasBeenUnderwater)) {
            this.time.delayedCall(600, () => {
                if (!gameAudio().voiceBusy) voice(this, 'vo.silverpond.enter', true);
            });
        }
        if (hasNextCityAccess(local)) {
            new UnderwaterButton(this, { ...this.requireHost('depthShipEntryHost'), name: 'depthShipEntry',
                label: 'ZYXOVA LOĎ', fontSize: 20,
                onClick: () => this.scene.start('ZyxRocketInterludeScene', { crystal: 'depth' }) });
        }
        DOORS.forEach((config) => this.createDoorInteraction(config));
        this.createGuildNotification();
        const arrival = this.sys.settings.data as {pearlArrival?:boolean};
        const pearlArrival = arrival.pearlArrival;
        delete arrival.pearlArrival;
        const withPearl = hasLakePearl(local);
        if (withPearl || canClaimDepthCrystal(local)) {
            const cut = !withPearl || !!ritualCrystal(local, LAKE_HEART.petId);
            const door = cut ? 'workshopDoorHost' : 'forgeDoorHost';
            this.time.delayedCall(560,()=>{
                if (!this.input.enabled) return;
                this.flashDoor(door);
                if (!cut && pearlArrival)
                    lakeGuide(this,'back');
            });
        }
        if (canEnterUnderwater(local)) {
            let heardBoots = false;
            const player = gameState.getPlayer();
            if (!player.underwaterProgress?.introSeen) {
                // Give the existing town greeting and the fox artwork time to finish.
                this.time.delayedCall(3350, () => {
                    if (!this.children.getByName('townFox') || gameState.getPlayer() !== player) return;
                    const cue = player.characterType === 'boy_knight' ? 's02' : 's01';
                    chapterSpeech(this, cue, {
                        valid: () => this.input.enabled && !this.walkingHud.isBookOpen() && !this.walkingHud.isMenuOpen()
                            && !this.walkers.some(({ actor }) => this.tweens.isTweening(actor)),
                        complete: () => { heardBoots = cue === 's01'; },
                    });
                });
            }
            const host = this.requireHost('underwaterEntryHost');
            new MedievalActionButton(this, {
                ...host, label: 'PONOŘIT SE', layout:'icon', normalIcon:{texture:'silverpond-water-breathing-scale'},
                accent: 0x76e7df, labelFontSize: 19, labelMaxWidth:133,labelCenterRatio:.635,
                name: 'underwaterEntry',
                onClick: () => {
                    if (!this.input.enabled) return;
                    this.input.enabled = false;
                    this.scene.start('UnderwaterRoomScene', { fromSurface: true, heardBoots: heardBoots && gameState.getPlayer() === player });
                },
            });
        } else if (local.storyProgress?.hasWaterBreathingScale) {
            const complete = LAKE_SURFACE.filter(s => lakeAwake(local,s.id)).length;
            const next = LAKE_SURFACE.find(s=>!lakeAwake(local,s.id)&&lakeKnown(local,s));
            const host = this.requireHost('underwaterEntryHost');
            new MedievalActionButton(this, {
                ...host, name:'lakeRituals', label:`RITUÁLY ${complete}/${LAKE_SURFACE.length}`,
                normalIcon: {texture:'silverpond-water-breathing-scale'}, layout:'icon', accent:0x76e7df,labelFontSize:18, labelMaxWidth:133,labelCenterRatio:.635,
                onClick:()=>{
                    if(!this.input.enabled) return;
                    this.input.enabled=false;
                    this.scene.start('SilverpondPythiaWorkshopMockScene',{ritualPetId:next?.petId});
                }
            });
        }
        this.walkingHud = new WalkingSceneHud(this, {
            onMenu: () => this.quitToMenu(),
        });

        this.input.keyboard?.on('keydown-ESC', () => {
            if (!this.walkingHud.closeBook()) this.quitToMenu();
        });
        if (DEV_TOOLS_ENABLED) {
            this.input.keyboard?.on('keydown-R', () => {
                this.scene.start('SilverpondFairyRewardScene', { testMode: true });
            });
        }
        this.time.delayedCall(250, () => {
            this.showToast('SILVERPOND', 1900);
        });
    }

    private createPlayers(party: readonly PlayerState[]): void {
        this.walkers = [];
        for (const [index, player] of party.entries()) {
            const spawn = this.sceneBuilder.getZone(index ? 'playerBSpawn' : 'playerSpawn');
            if (!spawn) throw new Error('Missing Silverpond player spawn ' + index);
            const config = getPlayerSpriteConfig(player.characterType);
            const actor = this.add.sprite(spawn.x, spawn.y, config.idleTexture, 0)
                .setOrigin(0.5, 1).setScale(0.44).setDepth(18 - index);
            if (this.anims.exists(config.idleAnim)) actor.play(config.idleAnim);
            wearLook(actor, player);
            followTownFox(actor, player, index ? -1 : 1, x => this.roadHeight(x));
            this.walkers.push({ actor, config, floor: spawn.y });
        }
    }

    private createDoorInteraction(config: DoorConfig): void {
        const host = this.requireHost(config.hostId);
        const width = host.width * Math.abs(host.scaleX);
        const height = host.height * Math.abs(host.scaleY);
        const glow = this.add.graphics()
            .setPosition(host.x, host.y)
            .setDepth(host.depth)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0);

        this.drawDoorGlow(glow, width, height, config.archRatio);
        this.doorGlows.set(config.hostId, glow);

        const hitArea = this.add.zone(host.x, host.y, width, height)
            .setOrigin(0.5)
            .setDepth(host.depth + 2);
        hitArea.setSize(width, height);
        hitArea.setInteractive({ useHandCursor: true });

        hitArea
            .on('pointerover', () => {
                this.hoveredDoors.add(config.hostId);
                this.tweenGlow(glow, 1, 140);
            })
            .on('pointerout', () => {
                this.hoveredDoors.delete(config.hostId);
                this.tweenGlow(glow, 0, 180);
            })
            .on('pointerdown', () => {
                this.tweenGlow(glow, 1, 80);
            })
            .on('pointerup', () => {
                this.walkToDestination(config, host.x);
            });
    }

    private drawDoorGlow(
        graphics: Phaser.GameObjects.Graphics,
        width: number,
        height: number,
        archRatio: number
    ): void {
        graphics.fillStyle(DOOR_GLOW_COLOR, 0.05);
        this.traceDoorArch(graphics, width, height, archRatio);
        graphics.fillPath();

        [
            { width: 14, alpha: 0.04 },
            { width: 8, alpha: 0.08 },
            { width: 3, alpha: 0.72 },
        ].forEach((stroke) => {
            graphics.lineStyle(stroke.width, DOOR_GLOW_COLOR, stroke.alpha);
            this.traceDoorArch(graphics, width, height, archRatio);
            graphics.strokePath();
        });
    }

    private traceDoorArch(
        graphics: Phaser.GameObjects.Graphics,
        width: number,
        height: number,
        archRatio: number
    ): void {
        const left = -width / 2;
        const right = width / 2;
        const top = -height / 2;
        const bottom = height / 2;
        const archHeight = Math.min(width * archRatio, height * 0.5);
        const archCenterY = top + archHeight;

        graphics.beginPath();
        graphics.moveTo(left, bottom);
        graphics.lineTo(left, archCenterY);

        for (let pointIndex = 0; pointIndex <= 24; pointIndex++) {
            const angle = Math.PI + (Math.PI * pointIndex) / 24;
            graphics.lineTo(
                Math.cos(angle) * (width / 2),
                archCenterY + Math.sin(angle) * archHeight
            );
        }

        graphics.lineTo(right, bottom);
        graphics.closePath();
    }

    private tweenGlow(
        glow: Phaser.GameObjects.Graphics,
        alpha: number,
        duration: number
    ): void {
        this.tweens.killTweensOf(glow);
        this.tweens.add({
            targets: glow,
            alpha,
            duration,
            ease: 'Sine.easeOut',
        });
    }

    private roadHeight(x: number): number {
        const bend = this.sceneBuilder.getZone('arenaWalkBend')!;
        const gate = this.sceneBuilder.getZone('arenaWalkEnd')!;
        return (gate.y - bend.y) * Phaser.Math.Clamp((x - bend.x) / Math.max(1, gate.x - bend.x), 0, 1);
    }

    private walkToDestination(door: DoorConfig, targetX: number): void {
        stopChapterSpeech(this);
        // Leave the two walking lanes parallel. Changing direction never swaps
        // which child owns an actor or a save slot.
        const party = this.walkers;
        const split = party.length > 1 ? 35 : 0;
        // At the raised portal the first child stops on the threshold. Leave
        // the outside edge of the road clear for the fox beside them.
        const middle = Math.min(targetX, this.sceneBuilder.getZone('arenaWalkEnd')!.x - split);
        const targets = party.map((_, i) => Phaser.Math.Clamp(middle + (i ? -split : split), 55, 1225));
        const distance = Math.max(...party.map(({ actor }, i) => Math.abs(actor.x - targets[i])));
        const duration = Phaser.Math.Clamp(distance * 1.5, 260, 900);
        let arrived = 0;
        for (const [i, { actor, config, floor }] of party.entries()) {
            this.tweens.killTweensOf(actor);
            actor.setFlipX(targets[i] < actor.x);
            if (this.anims.exists(config.walkAnim)) actor.play(config.walkAnim, true);
            this.tweens.add({
                targets: actor, x: targets[i], duration, ease: 'Sine.easeInOut',
                onUpdate: () => {
                    actor.y = floor + this.roadHeight(actor.x);
                },
                onComplete: () => {
                    actor.setFlipX(false);
                    if (this.anims.exists(config.idleAnim)) actor.play(config.idleAnim);
                    if (++arrived < party.length) return;
                    this.showToast(door.message);
                    this.flashDoor(door.hostId);
                    if (door.destinationScene) {
                        this.input.enabled = false;
                        this.cameras.main.fadeOut(280, 8, 30, 35);
                        // A fresh door visit has no explicit wave or recipe. Phaser keeps
                        // settings.data from the previous visit when no data is passed.
                        this.time.delayedCall(300, () => this.scene.start(door.destinationScene, {}));
                    }
                },
            });
        }
    }

    private flashDoor(hostId: string): void {
        const glow = this.doorGlows.get(hostId);
        if (!glow) return;

        this.tweens.killTweensOf(glow);
        glow.setAlpha(1);
        this.tweens.add({
            targets: glow,
            alpha: this.hoveredDoors.has(hostId) ? 1 : 0,
            delay: 230,
            duration: 260,
            ease: 'Sine.easeOut',
        });
    }

    private createGuildNotification(): void {
        const host = this.requireHost('guildNotificationHost');
        const root = this.add.container(host.x, host.y).setDepth(host.depth);
        const shouldShow = hasUnseenSilverpondQuest(GameStateManager.getInstance().getPlayer()) || hasGuildNews();
        const normal = this.add.image(0, 0, 'silverpond-guild-notification-normal')
            .setScale(host.scale);
        const active = this.add.image(0, 0, 'silverpond-guild-notification-active')
            .setScale(host.scale)
            .setAlpha(0.15);
        const exclamation = this.add.text(0, 1, '!', {
            fontFamily: 'Arial, sans-serif',
            fontSize: `${Math.round(host.width * 0.46)}px`,
            fontStyle: 'bold',
            color: '#fff7cf',
            stroke: '#164b5b',
            strokeThickness: 3,
        }).setOrigin(0.5);
        const hitArea = this.add.zone(0, 0, host.width, host.height);
        hitArea.setSize(host.width, host.height);
        hitArea.setInteractive({ useHandCursor: true });

        root.add([normal, active, exclamation, hitArea]);
        root.setVisible(shouldShow);

        if (!shouldShow) return;

        this.tweens.add({
            targets: active,
            alpha: 1,
            duration: 720,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1,
        });
        this.tweens.add({
            targets: exclamation,
            alpha: 0.72,
            duration: 720,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1,
        });

        hitArea.on('pointerup', () => {
            const guildHost = this.requireHost('guildDoorHost');
            this.walkToDestination(DOORS[1], guildHost.x);
        });
    }

    private showToast(message: string, hold = 1400): void {
        const host = this.requireHost('toastHost');
        this.toast?.destroy();

        const toast = this.add.text(host.x, host.y, message, {
            resolution: 2,
            fontFamily: 'Palatino Linotype, Book Antiqua, Georgia, serif',
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#efffff',
            backgroundColor: '#102b31e8',
            stroke: '#071c21',
            strokeThickness: 3,
            padding: { x: 16, y: 8 },
        }).setOrigin(0.5).setDepth(host.depth);
        this.toast = toast;

        this.tweens.add({
            targets: toast,
            alpha: 0,
            y: host.y - 8,
            delay: hold,
            duration: 360,
            ease: 'Sine.easeIn',
            onComplete: () => {
                toast.destroy();
                if (this.toast === toast) this.toast = undefined;
            },
        });
    }

    private requireHost(id: string): HostLayout {
        const object = this.sceneBuilder.get<Phaser.GameObjects.Container>(id);
        const definition = this.sceneBuilder.getElementDef(id);
        if (!object || !definition) {
            throw new Error(`SilverpondTownMockScene is missing the ${id} host`);
        }

        return {
            x: object.x,
            y: object.y,
            width: definition.width ?? 80,
            height: definition.height ?? 80,
            depth: object.depth,
            scale: definition.scale ?? 1,
            scaleX: definition.scaleX ?? definition.scale ?? 1,
            scaleY: definition.scaleY ?? definition.scale ?? 1,
        };
    }

    private quitToMenu(): void {
        GameStateManager.getInstance().save();
        this.scene.start('MenuScene');
    }
}
