import { showScenePuzzle } from '../telemetry/PuzzleTracking';
import { ForestTrail, type TrailSign } from '../ui/ForestTrail';
import { wearLook } from '../appearance/PlayerArt';
import { sfx, voice } from '../audio/AudioDirector';
import { circleMusic, sceneCue } from '../audio/SceneAudioPlugin';
import { acquirePuzzle, recordPuzzleAnswer } from '../systems/puzzles/PuzzleService';
import { forestOffering, restoreForestOffering } from '../systems/puzzles/ForestOffering';
import type { PuzzleInstance, SumPuzzle } from '../types/puzzles';
import Phaser from 'phaser';
import { GameStateManager } from '../systems/GameStateManager';
import { JourneySystem } from '../systems/JourneySystem';
import { preloadForestRooms, resolveForestRoomSceneKey } from '../systems/ForestRoomRouting';
import { SceneBuilder } from '../systems/SceneBuilder';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { getPlayerSpriteConfig, type PlayerSpriteConfig } from '../utils/characterUtils';
import { WalkingSceneHud } from '../ui/WalkingSceneHud';
import { ForestAltar } from '../ui/ForestAltar';
import { forestLight } from '../ui/ForestLight';
import type { EnemyDefinition } from '../types';

type LairPhase = 'idle' | 'walking' | 'puzzle' | 'ritual' | 'transition';

type HostLayout = {
    x: number;
    y: number;
    depth: number;
    scale?: number;
    width?: number;
    height?: number;
};

type GuardianLairMockData = {
    mockBattleResult?: 'victory' | 'defeat';
    roomId?: string;
    fromDirection?: 'left' | 'right' | 'up' | 'down';
};

type RitualPuzzleData = {
    healPercent: number;
    potionRefill: boolean;
    bossAttackReduction: number;
};

const DEFAULT_RITUAL_REWARDS = {
    healPercent: 20,
    potionRefill: true,
    bossAttackReduction: 1,
};

/** The shrine and its preview share the offering, choreography and battle transition. */
abstract class GuardianLairRitualScene extends Phaser.Scene {
    private puzzleInstance!: PuzzleInstance<SumPuzzle>;
    private readonly gameState = GameStateManager.getInstance();
    private readonly journeySystem = JourneySystem.getInstance();
    private readonly isMockScene: boolean;
    private sceneBuilder!: SceneBuilder;
    private playerConfig!: PlayerSpriteConfig;
    private player!: Phaser.GameObjects.Sprite;
    private walkingHud!: WalkingSceneHud;
    private guardian!: Phaser.GameObjects.Sprite;
    private guardianDef!: EnemyDefinition;
    private altarInteractionZone!: Phaser.GameObjects.Zone;
    private altarIdleGlow!: Phaser.GameObjects.Container;
    private hintText!: Phaser.GameObjects.Text;
    private altar?: ForestAltar;
    private ritualData!: RitualPuzzleData;
    private phase: LairPhase = 'idle';
    private mockBattleResult?: 'victory' | 'defeat';
    private ritualAlreadyCompleted = false;
    private backSign?: TrailSign;
    private onwardSign?: TrailSign;

    protected constructor(sceneKey: string, isMockScene: boolean) {
        super({ key: sceneKey });
        this.isMockScene = isMockScene;
    }

    preload(): void {
        preloadForestRooms(this);
        if (!this.cache.json.has('forestPuzzles')) {
            this.load.json('forestPuzzles', 'assets/data/forest-puzzles.json');
        }
    }

    init(data: GuardianLairMockData = {}): void {
        this.phase = 'idle';
        this.mockBattleResult = data.mockBattleResult;
        this.ritualAlreadyCompleted = !this.isMockScene
            && this.journeySystem.getObjectState('guardian_lair', 'puzzle_offering')?.completed === true;
    }

    create(): void {
        this.sceneBuilder = new SceneBuilder(this);
        this.sceneBuilder.buildScene('GuardianLairScene');
        this.ritualData = this.loadRitualData();

        if (!this.isMockScene) {
            this.journeySystem.setCurrentRoom('guardian_lair');
        }

        this.createHint();
        this.createPlayer();
        this.createGuardian();
        this.setupAltarInteraction();
        this.setupGroundMovement();
        this.walkingHud = new WalkingSceneHud(this);

        if (this.ritualAlreadyCompleted) this.restoreCompletedRitual();

        const trail = new ForestTrail(this, 'guardian_lair');
        this.backSign = trail.sign('left', { onFollow: () => this.goBack() });
        this.onwardSign = trail.sign(this.ritualAlreadyCompleted ? 'awake' : 'right', {
            onFollow: () => {
                if (this.phase !== 'idle') return;
                if (this.ritualAlreadyCompleted) this.startRealBattle();
                else this.walkToActivation();
            },
        });
        // Phaser retains a stopped scene. Release the per-pixel light buffers with this visit.
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.altar = undefined;
            this.backSign = this.onwardSign = undefined;
        });
        this.input.keyboard?.on('keydown-ESC', () => {
            if (!this.walkingHud.closeBook()) this.goBack();
        });

        if (this.mockBattleResult) {
            const result = this.mockBattleResult === 'victory'
                ? 'Strážce poražen'
                : 'Strážce odolal';
            this.showHint(result, this.mockBattleResult === 'victory' ? '#a8edb2' : '#ffb0a5', 3600);
        }

        this.cameras.main.fadeIn(250, 0, 0, 0);
    }

    private goBack(): void {
        if (this.phase !== 'idle' && this.phase !== 'puzzle') return;
        if (this.isMockScene) this.scene.start('MenuScene');
        else {
            const forestRooms = this.cache.json.get('forestRooms');
            const exits = forestRooms.rooms.guardian_lair.exits;
            const back = exits.find((exit: { direction: string }) => exit.direction === 'left');
            if (back) this.scene.start(resolveForestRoomSceneKey(forestRooms, back.targetRoom), {
                roomId: back.targetRoom, fromDirection: 'right',
            });
        }
    }

    private getHost(id: string, fallback: HostLayout): HostLayout {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(id);
        const definition = this.sceneBuilder.getElementDef(id);
        return {
            x: host?.x ?? fallback.x,
            y: host?.y ?? fallback.y,
            depth: host?.depth ?? fallback.depth,
            scale: definition?.scale ?? fallback.scale,
            width: definition?.width ?? fallback.width,
            height: definition?.height ?? fallback.height,
        };
    }

    private loadRitualData(): RitualPuzzleData {
        const puzzles = this.cache.json.get('forestPuzzles');
        const config = puzzles?.puzzles?.crystal_offering;
        this.puzzleInstance = restoreForestOffering(acquirePuzzle(
            this.isMockScene ? {} : this.journeySystem.getPuzzleStore(), 'guardian_lair:offering', 'sum_selection', forestOffering,
        ));

        return {
            healPercent: config?.successBonus?.healPercent ?? DEFAULT_RITUAL_REWARDS.healPercent,
            potionRefill: config?.successBonus?.potionRefill ?? DEFAULT_RITUAL_REWARDS.potionRefill,
            bossAttackReduction: config?.successBonus?.bossAtkReduction
                ?? DEFAULT_RITUAL_REWARDS.bossAttackReduction,
        };
    }

    private createHint(): void {
        const host = this.getHost('hintHost', { x: 640, y: 126, depth: 120 });
        this.hintText = this.add.text(host.x, host.y, '', {
            resolution: 2,
            fontSize: '21px',
            fontFamily: 'Georgia, serif',
            color: '#d8f5ea',
            fontStyle: 'bold',
            stroke: '#102019',
            strokeThickness: 5,
            align: 'center',
        }).setOrigin(0.5).setDepth(host.depth).setAlpha(0);
    }

    private createPlayer(): void {
        const host = this.getHost('roomPlayerHost', { x: 235, y: 555, depth: 10 });
        this.playerConfig = getPlayerSpriteConfig(this.gameState.getPlayer().characterType);
        this.player = this.add.sprite(host.x, host.y, this.playerConfig.idleTexture)
            .setScale(1)
            .setDepth(host.depth);
        if (this.anims.exists(this.playerConfig.idleAnim)) this.player.play(this.playerConfig.idleAnim);
        wearLook(this.player, this.gameState.getPlayer());
    }

    private createGuardian(): void {
        const enemies = this.cache.json.get('enemies') as EnemyDefinition[];
        const guardianDef = enemies.find(enemy => enemy.id === 'verdant_guardian');
        if (!guardianDef) throw new Error('verdant_guardian is missing from enemies.json');
        this.guardianDef = guardianDef;

        const host = this.getHost('roomGuardianHost', {
            x: 1035,
            y: 475,
            depth: 8,
            scale: guardianDef.scale ?? 1,
        });
        this.guardian = this.add.sprite(host.x, host.y, guardianDef.spriteKey)
            .setScale(host.scale ?? guardianDef.scale ?? 1)
            .setDepth(host.depth)
            .setAlpha(0.58)
            .setTint(0x64736c)
            // The guardian's original sheet faces left, toward the hero.
            .setFlipX(host.x < this.player.x);

        this.tweens.add({
            targets: this.guardian,
            alpha: 0.68,
            duration: 1700,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });
    }

    private setupAltarInteraction(): void {
        const zone = this.sceneBuilder.getZone('altarInteractionZone')
            ?? { x: 640, y: 355, width: 350, height: 300 };
        const seal = this.getHost('altarSealHost', { x: 640, y: 283, depth: 12 });

        this.altarInteractionZone = this.add.zone(
            zone.x,
            zone.y,
            zone.width ?? 350,
            zone.height ?? 300,
        ).setDepth(seal.depth + 1).setInteractive({ useHandCursor: true });

        const rim = this.add.circle(0, 0, 36, 0xffaa24, .12)
            .setStrokeStyle(3, 0xffdc83, .96).setBlendMode(Phaser.BlendModes.ADD);
        const glint = this.add.container(0, 0, [
            forestLight(this, 24, -27, 69), forestLight(this, -27, 23, 45),
            forestLight(this, 14, -33, 17), forestLight(this, -18, 31, 14),
        ]);
        this.altarIdleGlow = this.add.container(seal.x, seal.y, [
            forestLight(this, 0, 0, 189).setAlpha(.38), rim, glint,
        ]).setDepth(seal.depth);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            this.tweens.add({ targets: glint, angle: 360, duration: 6300, repeat: -1 });
            this.tweens.add({
                targets: this.altarIdleGlow, alpha: .58, duration: 1100,
                yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
            });
        }

        this.altarInteractionZone.on('pointerover', () => {
            if (this.phase !== 'idle') return;
            this.tweens.killTweensOf(this.altarIdleGlow);
            this.tweens.add({
                targets: this.altarIdleGlow,
                alpha: 1,
                duration: 150,
            });
        });
        this.altarInteractionZone.on('pointerout', () => {
            if (this.phase !== 'idle') return;
            this.tweens.killTweensOf(this.altarIdleGlow);
            this.tweens.add({
                targets: this.altarIdleGlow,
                alpha: 0.46,
                duration: 180,
                onComplete: () => {
                    if (this.phase !== 'idle') return;
                    this.tweens.add({
                        targets: this.altarIdleGlow,
                        alpha: 0.68,
                        duration: 1100,
                        yoyo: true,
                        repeat: -1,
                        ease: 'Sine.easeInOut',
                    });
                },
            });
        });
        this.altarInteractionZone.on('pointerdown', () => this.walkToActivation());
    }

    private setupGroundMovement(): void {
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.phase !== 'idle') return;
            if (this.input.hitTestPointer(pointer).length > 0) return;
            if (pointer.y >= 540 && pointer.y < 700) {
                this.walkTo(pointer.x, Math.min(pointer.y, 610));
            }
        });
    }

    private walkToActivation(): void {
        if (this.phase !== 'idle') return;
        const target = this.getHost('altarInteractionHost', { x: 465, y: 585, depth: 10 });
        this.phase = 'walking';
        if (!this.isMockScene) {
            this.journeySystem.setObjectState('guardian_lair', 'puzzle_offering', {
                interacted: true,
            });
        }
        this.altarInteractionZone.disableInteractive();
        this.tweens.killTweensOf(this.altarIdleGlow);
        this.tweens.add({ targets: this.altarIdleGlow, alpha: 0.18, duration: 220 });
        this.walkTo(target.x, target.y, () => this.openRitual(), false);
    }

    private walkTo(
        targetX: number,
        targetY: number,
        onComplete?: () => void,
        enableInputAfter = true,
    ): void {
        this.input.enabled = false;
        const dx = targetX - this.player.x;
        const dy = targetY - this.player.y;
        const duration = Math.max(180, Math.hypot(dx, dy) / 350 * 1000);

        this.player.setFlipX(dx < 0);
        if (this.anims.exists(this.playerConfig.walkAnim)) this.player.play(this.playerConfig.walkAnim);

        this.tweens.add({
            targets: this.player,
            x: targetX,
            y: targetY,
            duration,
            ease: 'Linear',
            onComplete: () => {
                if (this.anims.exists(this.playerConfig.idleAnim)) this.player.play(this.playerConfig.idleAnim);
                if (enableInputAfter) this.input.enabled = true;
                onComplete?.();
            },
        });
    }

    private openRitual(): void {
        if (this.ritualAlreadyCompleted || (this.phase !== 'idle' && this.phase !== 'walking')) return;
        this.phase = 'puzzle';
        if (!this.isMockScene) showScenePuzzle(this, this.puzzleInstance);
        this.backSign?.setVisible(false);
        this.onwardSign?.setVisible(false);
        this.altarInteractionZone.disableInteractive();
        this.tweens.killTweensOf([this.altarIdleGlow, this.guardian, this.hintText]);
        this.altarIdleGlow.setAlpha(0);
        this.hintText.setAlpha(0);
        this.input.enabled = true;
        sceneCue(this, circleMusic);
        voice(this, 'vo.forest.offering', true);

        // Use the player's actual appearance and the same guardian on the two banks.
        this.player.setFlipX(false);
        this.placeAtBank(this.player, 'ritualHeroHost');
        this.placeAtBank(this.guardian, 'ritualKeeperHost');
        this.guardian.setFlipX(this.guardian.x < this.player.x);
        this.altar = new ForestAltar(this, this.sceneBuilder, this.puzzleInstance, 'selection', correct => {
            if (this.phase !== 'puzzle') return;
            recordPuzzleAnswer(this.puzzleInstance, correct, false, this.isMockScene ? null : this.gameState.getPlayer());
            if (!correct) {
                sfx(this, 'math.retry');
                return;
            }

            this.phase = 'ritual';
            sfx(this, 'puzzle.solved');
            if (!this.isMockScene) this.applyProductionRitualSuccess();
            this.time.delayedCall(800, () => this.playRitual());
        });
    }

    private placeAtBank(actor: Phaser.GameObjects.Sprite, hostId: string): void {
        const node = this.sceneBuilder.get<Phaser.GameObjects.Container>(hostId)!;
        const box = this.sceneBuilder.getElementDef(hostId)!;
        actor.setPosition(node.x, node.y).setDepth(node.depth).setAlpha(1).clearTint()
            .setScale(Math.min(box.width! / actor.width, box.height! / actor.height));
    }

    private applyProductionRitualSuccess(): void {
        if (this.ritualAlreadyCompleted) return;
        this.ritualAlreadyCompleted = true;
        this.journeySystem.setObjectState('guardian_lair', 'puzzle_offering', {
            interacted: true,
            completed: true,
            looted: true,
        });

        // The boss debuff is earned every attempt. Consumables and healing are one receipt per hero.
        const claim = () => {
            if (!this.journeySystem.claimForestReward('guardian_lair', 'puzzle_offering', 'ritual')) return;
            const player = this.gameState.getPlayer();
            const health = Math.floor(player.maxHp * this.ritualData.healPercent / 100);
            player.hp = Math.min(player.maxHp, player.hp + health);
            if (this.ritualData.potionRefill && player.potions === 0) player.potions = 1;
        };
        const coop = CoopSessionManager.getInstance();
        if (coop.isCoopActive()) {
            coop.forBothPlayers(claim);
            coop.activatePlayerA();
        } else {
            claim();
            this.gameState.save();
        }
        this.walkingHud.refresh();
    }

    private restoreCompletedRitual(): void {
        const awakenedHost = this.getHost('roomGuardianAwakenedHost', {
            x: this.guardian.x,
            y: this.guardian.y,
            depth: this.guardian.depth,
            scale: this.guardianDef.scale ?? 1,
        });
        this.altarInteractionZone.disableInteractive();
        this.tweens.killTweensOf([this.altarIdleGlow, this.guardian]);
        this.altarIdleGlow.setVisible(false);
        this.guardian
            .clearTint()
            .setAlpha(1)
            .setScale(awakenedHost.scale ?? this.guardianDef.scale ?? 1)
            .setInteractive({ useHandCursor: true });
        const idleAnimation = `${this.guardianDef.animPrefix ?? this.guardianDef.id}-idle`;
        if (this.anims.exists(idleAnimation)) this.guardian.play(idleAnimation);
        this.guardian.on('pointerdown', () => {
            if (this.phase !== 'idle') return;
            this.guardian.disableInteractive();
            this.startRealBattle();
        });
        this.showHint('Strážce čeká', '#9ff6b0', 2400);
    }

    private playRitual(): void {
        this.input.enabled = false;
        const target = this.getHost('altarSealHost', { x: 640, y: 283, depth: 12 });
        this.altar?.release(target.x, target.y);

        // Dissolve the close-up into the shrine before the awakening.
        this.tweens.add({
            targets: [this.player, this.guardian], alpha: 0, duration: 230,
            onComplete: () => {
                const hero = this.getHost('altarInteractionHost', { x: 465, y: 585, depth: 10 });
                const keeper = this.getHost('roomGuardianHost', { x: 1035, y: 475, depth: 8 });
                this.player.setPosition(hero.x, hero.y).setScale(hero.scale ?? 1).setDepth(hero.depth);
                this.guardian.setPosition(keeper.x, keeper.y).setDepth(keeper.depth)
                    .setScale(keeper.scale ?? this.guardianDef.scale ?? 1).setTint(0x64736c);
                this.tweens.add({ targets: this.player, alpha: 1, duration: 290 });
                this.tweens.add({ targets: this.guardian, alpha: 0.62, duration: 290 });
            },
        });

        const light = this.add.circle(target.x, target.y, 18, 0x9ffff0, 0.82)
            .setDepth(40)
            .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
            targets: light,
            scale: 10,
            alpha: 0,
            duration: 1050,
            delay: 380,
            ease: 'Cubic.easeOut',
            onComplete: () => light.destroy(),
        });

        this.time.delayedCall(720, () => this.awakenGuardian());
    }

    private awakenGuardian(): void {
        sfx(this, 'combat.phase');
        sceneCue(this, 'm06_guardian');
        const awakenedHost = this.getHost('roomGuardianAwakenedHost', {
            x: this.guardian.x,
            y: this.guardian.y,
            depth: this.guardian.depth,
            scale: this.guardianDef.scale ?? 1,
        });
        this.tweens.killTweensOf(this.guardian);
        this.guardian.clearTint();
        const idleAnimation = `${this.guardianDef.animPrefix ?? this.guardianDef.id}-idle`;
        if (this.anims.exists(idleAnimation)) this.guardian.play(idleAnimation);

        this.tweens.add({
            targets: this.guardian,
            alpha: 1,
            scale: awakenedHost.scale ?? this.guardianDef.scale ?? 1,
            duration: 760,
            ease: 'Back.easeOut',
        });
        this.cameras.main.shake(520, 0.004);

        this.time.delayedCall(1250, () => this.moveToBattleSpawns());
    }

    private moveToBattleSpawns(): void {
        this.phase = 'transition';
        const playerSpawn = this.getHost('battlePlayerHost', { x: 267, y: 478, depth: 10 });
        const guardianSpawn = this.getHost('battleGuardianHost', {
            x: 899,
            y: 484,
            depth: 9,
            scale: this.guardianDef.scale ?? 1,
        });
        this.player.setDepth(playerSpawn.depth);
        this.guardian
            .setDepth(guardianSpawn.depth)
            .setScale(guardianSpawn.scale ?? this.guardianDef.scale ?? 1);

        let completedMoves = 0;
        const completeMove = () => {
            completedMoves++;
            if (completedMoves === 2) this.startRealBattle();
        };

        this.walkTo(playerSpawn.x, playerSpawn.y, completeMove, false);
        this.tweens.add({
            targets: this.guardian,
            x: guardianSpawn.x,
            y: guardianSpawn.y,
            scale: 1.2,
            duration: 820,
            ease: 'Sine.easeInOut',
            onComplete: completeMove,
        });
    }

    private startRealBattle(): void {
        this.phase = 'transition';
        this.cameras.main.fadeOut(260, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => {
            this.scene.start('BattleScene', {
                mode: 'journey',
                encounterId: 'forest-room-guardian-boss',
                returnScene: this.isMockScene ? 'GuardianLairMockScene' : 'ForestRoomScene',
                returnData: this.isMockScene
                    ? {}
                    : {
                        roomId: 'guardian_lair',
                        defeatedObjectId: 'boss_guardian',
                    },
                backgroundKey: 'guardian-lair-mock-bg',
                mockMode: this.isMockScene,
                storyVictory: 'forest-crystal',
                ritualBossAttackReduction: this.ritualData.bossAttackReduction,
            });
        });
    }

    private showHint(text: string, color: string, duration?: number): void {
        this.hintText.setText(text).setColor(color);
        this.tweens.killTweensOf(this.hintText);
        this.tweens.add({
            targets: this.hintText,
            alpha: 1,
            duration: 180,
            onComplete: duration
                ? () => this.tweens.add({
                    targets: this.hintText,
                    alpha: 0,
                    duration: 260,
                    delay: duration,
                })
                : undefined,
        });
    }
}

export class GuardianLairScene extends GuardianLairRitualScene {
    constructor() {
        super('GuardianLairScene', false);
    }
}

export class GuardianLairMockScene extends GuardianLairRitualScene {
    constructor() {
        super('GuardianLairMockScene', true);
    }
}
