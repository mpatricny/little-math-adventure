import Phaser from 'phaser';
import { SceneDebugger } from '../systems/SceneDebugger';
import { GameStateManager } from '../systems/GameStateManager';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { SceneBuilder } from '../systems/SceneBuilder';
import { auditUnderwaterLayout } from '../ui/UnderwaterTheme';
import { victoryDestination, type VictoryDestination } from '../loading/victory-destination';
import { BattleVictoryView } from '../ui/BattleVictoryView';
import { createVictoryFrame } from '../ui/VictoryFrame';
import { CharacterType, Crystal } from '../types';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { RemoteInputService } from '../remote/RemoteInputService';
import { RemoteCommand } from '../remote/types';
import { legacyArenaEncounterId } from '../systems/ArenaProgressSystem';
import { PracticeVictoryView, isPracticeVictory } from '../ui/PracticeVictoryView';
import type { PracticeVictoryResult } from '../systems/PersonalBattleBonuses';
import { gameAudio } from '../audio/AudioDirector';
import { MathoriaNarration } from '../audio/MathoriaNarration';
import { rewardSummary, rewardVoice, victoryReceipt, type MathoriaProgressAdvice } from '../systems/MathoriaFeedback';
import { createMathoriaProgressCue } from '../ui/MathoriaResultCues';

export interface VictoryLoot {
    crystalDrops: Crystal[];
    crystalLabels: string[];
    crystalOverflow: boolean;
    arenaMana?: number;
    completedWaves?: boolean[];
    firstArenaCompletion?: boolean;
    unlockedPet?: { name: string; spriteKey: string; animPrefix: string } | null;
}

export interface VictoryData extends VictoryLoot {
    // Navigation after dismiss
    returnScene: string;
    returnData: Record<string, unknown>;

    // Rewards
    goldReward: number;
    practiceReward?: PracticeVictoryResult;
    practiceRewardA?: PracticeVictoryResult;
    practiceRewardB?: PracticeVictoryResult;
    mathoriaFeedback?: boolean;
    /** Frozen after the battle's final updates; card changes only read this receipt. */
    mathoriaProgress?: (MathoriaProgressAdvice | undefined)[];
    enemyName?: string;
    foes?: { id: string; name: string; spriteKey: string }[];
    battleBackground?: string | null;
    personalLoot?: [VictoryLoot, VictoryLoot];

    // First-defeat tracking
    isFirstDefeat: boolean;
    isPerfectDefeat: boolean;
    wasPerfectBefore: boolean;

    // Enemy sprite for transformation display
    enemySpriteKey?: string;
    enemyAnimPrefix?: string;

    // Arena-specific
    arenaCompleted?: boolean;
    arenaWave?: number;
    arenaCity?: string;
    arenaLevel?: number;
    cityArenaLevel?: number;
    nextArenaLevel?: number;
    nextCityArenaLevel?: number;

    // Co-op specific
    coopMode?: boolean;
    playerAName?: string;
    playerBName?: string;
    playerACharacterType?: CharacterType;
    playerBCharacterType?: CharacterType;
    goldRewardA?: number;
    goldRewardB?: number;
}

export class VictoryScene extends Phaser.Scene {
    private victoryData!: VictoryData;
    private gameState!: GameStateManager;
    private remoteInput = RemoteInputService.getInstance();
    private unsubscribeRemoteCommand: (() => void) | null = null;
    private remoteContinueReady = false;
    private result?: BattleVictoryView | PracticeVictoryView;
    private destination!: VictoryDestination;
    private narration?: MathoriaNarration;
    private progressCue?: Phaser.GameObjects.Container;
    private narratedOwners = new Set<number>();
    private celebration: Promise<void> = Promise.resolve();

    private builder!: SceneBuilder;

    constructor() {
        super({ key: 'VictoryScene' });
    }

    init(data: VictoryData): void {
        this.victoryData = data;
        this.gameState = GameStateManager.getInstance();
        this.remoteContinueReady = false;
        this.result = undefined;
        this.narratedOwners = new Set();
        this.progressCue = undefined;
        this.destination = victoryDestination(this, data);

        // Handle arena completion
        if (data.arenaCompleted) {
            if (data.coopMode) {
                // Co-op: update both players' arena state
                const coop = CoopSessionManager.getInstance();
                coop.forBothPlayers(() => {
                    const player = this.gameState.getPlayer();
                    player.arena.isActive = false;
                    player.arena.currentBattle = 0;
                    if (data.nextArenaLevel !== undefined) {
                        player.arena.arenaLevel = Math.max(
                            player.arena.arenaLevel || 1,
                            data.nextArenaLevel,
                        );
                    }
                    player.arena.currentEncounterId = legacyArenaEncounterId(player.arena.arenaLevel, 0);
                    ProgressionSystem.fullHeal(player);
                });
            } else {
                const player = this.gameState.getPlayer();
                player.arena.isActive = false;
                player.arena.currentBattle = 0;
                if (data.nextArenaLevel !== undefined) {
                    player.arena.arenaLevel = Math.max(
                        player.arena.arenaLevel || 1,
                        data.nextArenaLevel,
                    );
                }
                player.arena.currentEncounterId = legacyArenaEncounterId(player.arena.arenaLevel, 0);
                ProgressionSystem.fullHeal(player);
                this.gameState.save();
            }
        }
    }

    create(): void {
        const data = this.victoryData;
        this.builder = new SceneBuilder(this);
        this.builder.buildScene('VictoryScene');
        const mathoria = data.mathoriaFeedback || data.arenaCity === 'mathoria';
        this.narration = new MathoriaNarration();
        let celebrationCanceled = false;
        const cancelNarration = () => {
            celebrationCanceled = true; this.narration?.cancel();
            if (mathoria) gameAudio().cancel(gameAudio());
        };
        this.events.on('pause', cancelNarration).on('sleep', cancelNarration);
        // The BattleScene-owned jingle deliberately crosses the scene boundary.
        // Await its download and actual ending, then the milestone, once per result.
        this.celebration = mathoria ? (async () => {
            await gameAudio().afterEffects(['reward.victory']);
            if (!celebrationCanceled && this.sys.isActive() && data.arenaCompleted) {
                await gameAudio().effect('reward.milestone', this);
            }
        })() : Promise.resolve();
        const refreshRemoteFeedback = () => { if (this.remoteContinueReady) this.publishRemoteVictoryState(); };
        const forward = createVictoryFrame(this, this.builder, data, this.destination, () => this.returnToNextScene());
        const rewards = data.coopMode ? [data.practiceRewardA, data.practiceRewardB] : [data.practiceReward];
        const owners = data.personalLoot || rewards.some(isPracticeVictory) ? rewards.length : 1;
        let owner = -1;
        const showOwner = (index: number) => {
            if (index === owner || index >= owners) return;
            this.narration?.cancel();
            this.progressCue?.destroy();
            owner = index;
            this.result?.destroy();
            const reward = rewards[index];
            this.result = isPracticeVictory(reward)
                ? new PracticeVictoryView(this, this.builder, data, index, reward, showOwner)
                : new BattleVictoryView(this, this.builder, data, this.destination, index, showOwner);
            if (mathoria) {
                const receipt = victoryReceipt(data, index, isPracticeVictory(reward) ? false : undefined);
                const advice = receipt.shared ? undefined : data.mathoriaProgress?.[index];
                this.progressCue = createMathoriaProgressCue(this, this.builder, advice);
                if (!this.narratedOwners.has(index)) {
                    this.narratedOwners.add(index);
                    const rewardId = rewardVoice(receipt);
                    const ids = [rewardId, advice && `vo.mathoria.progress.${advice.kind}`].filter((id): id is string => !!id);
                    void this.narration?.play(ids, () => this.celebration, id => {
                        if (id === rewardId) this.result?.highlightRewards();
                    });
                }
            }
            refreshRemoteFeedback();
        };
        showOwner(Math.max(0, rewards.findIndex(isPracticeVictory)));
        this.time.delayedCall(1500, () => {
            this.remoteContinueReady = true;
            forward.setEnabled(true);
            this.publishRemoteVictoryState();
        });
        const keyboardContinue = () => this.returnToNextScene();
        const firstOwner = () => showOwner(0);
        const secondOwner = () => showOwner(1);
        const keyboard = this.input.keyboard;
        keyboard?.on('keydown-SPACE', keyboardContinue).on('keydown-ENTER', keyboardContinue)
            .on('keydown-LEFT', firstOwner).on('keydown-RIGHT', secondOwner);
        this.events.on('wake', refreshRemoteFeedback);
        this.unsubscribeRemoteCommand = this.remoteInput.onCommand(command => this.handleRemoteCommand(command));
        this.events.once('shutdown', () => {
            cancelNarration();
            this.events.off('pause', cancelNarration).off('sleep', cancelNarration);
            this.unsubscribeRemoteCommand?.();
            this.unsubscribeRemoteCommand = null;
            this.events.off('wake', refreshRemoteFeedback);
            keyboard?.off('keydown-SPACE', keyboardContinue).off('keydown-ENTER', keyboardContinue)
                .off('keydown-LEFT', firstOwner).off('keydown-RIGHT', secondOwner);
        });
        new SceneDebugger(this, 'VictoryScene');
    }

    auditLayout(): string[] { return auditUnderwaterLayout(this); }

    private returnToNextScene(): void {
        if (!this.remoteContinueReady || !this.sys.isActive()) return;
        this.remoteContinueReady = false;
        this.narration?.cancel();
        // Also cancel a pending/playing cross-scene victory tail when skipped.
        if (this.victoryData.mathoriaFeedback || this.victoryData.arenaCity === 'mathoria') gameAudio().cancel(gameAudio());
        this.scene.start(this.victoryData.returnScene, this.victoryData.returnData);
    }

    private handleRemoteCommand(command: RemoteCommand): void {
        if (command.type === 'continue' && this.remoteContinueReady) {
            this.returnToNextScene();
        }
    }

    private publishRemoteVictoryState(): void {
        if (!this.remoteInput.getRoom()) return;

        const reward = this.result?.remoteSummary() ?? rewardSummary(this.victoryData, 0);
        this.remoteInput.publishState({
            screen: 'feedback',
            title: this.victoryData.arenaCompleted ? 'Aréna dokončena' : 'Vítězství',
            subtitle: reward,
            actions: [
                {
                    id: 'continue',
                    label: 'Pokračovat',
                    command: { type: 'continue' },
                },
            ],
        });
    }
}
