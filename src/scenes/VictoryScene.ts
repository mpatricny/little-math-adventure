import type { ActivityResult } from '../systems/ActivityProgress';
import { PathFlow } from '../ui/paths/PathFlow';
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
import { practiceGoalVoice, rewardSummary, rewardVoice, victoryReceipt, type MathoriaProgressAdvice } from '../systems/MathoriaFeedback';
import { createMathoriaProgressCue } from '../ui/MathoriaResultCues';
import { visiblePlayerIdentity, type PlayerIdentity } from '../systems/PlayerIdentity';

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
    learningResults?: ActivityResult[];
    mathoriaFeedback?: boolean;
    /** Frozen after the battle's final updates; card changes only read this receipt. */
    mathoriaProgress?: (MathoriaProgressAdvice | undefined)[];
    enemyName?: string;
    foes?: { id: string; name: string; spriteKey: string }[];
    mountainRoom?: string;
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
    /** Frozen profile identities in the same order as their credited loot. */
    readonly players?: readonly [PlayerIdentity, PlayerIdentity?];
    /** Frozen save locations in the same order as the profile identities. */
    readonly ownerSlots?: readonly [number | null, (number | null)?];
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
    private cancelResultAudio?: () => void;
    private selectedOwner = -1;

    private builder!: SceneBuilder;

    constructor() {
        super({ key: 'VictoryScene' });
    }

    init(data: VictoryData): void {
        this.gameState = GameStateManager.getInstance();
        const coop = CoopSessionManager.getInstance();
        this.victoryData = { ...data, ownerSlots: data.ownerSlots ?? (data.coopMode
            ? [coop.getPlayerASlotIndex(), coop.getPlayerBSlotIndex()] : [this.gameState.getActiveSlotIndex()]) };
        this.remoteContinueReady = false;
        this.result = undefined;
        this.selectedOwner = -1;
        this.narratedOwners = new Set();
        this.progressCue = undefined;
        this.destination = victoryDestination(this, data);

        // Handle arena completion
        if (data.arenaCompleted) {
            if (data.coopMode) {
                // Co-op: update both players' arena state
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
        const audio = gameAudio();
        this.narration = new MathoriaNarration();
        let celebrationCanceled = false;
        const cancelNarration = () => {
            celebrationCanceled = true;
            this.narration?.cancel();
            audio.cancel(audio);
            audio.cancel(this);
        };
        this.cancelResultAudio = cancelNarration;
        this.events.on('pause', cancelNarration).on('sleep', cancelNarration);
        // The BattleScene-owned jingle deliberately crosses the scene boundary.
        // Await its download and actual ending, then the milestone, once per result.
        const celebration = (async () => {
            await audio.afterEffects(['reward.victory']);
            if (!celebrationCanceled && this.sys.isActive() && data.arenaCompleted) {
                await audio.effect('reward.milestone', this);
            }
        })();
        const count = data.coopMode ? 2 : 1;
        if (data.learningResults?.length === count && data.players?.length === count
            && data.learningResults.every((r, i) => r.after.slot === (data.ownerSlots?.[i] ?? -1))
            && (!data.coopMode || data.personalLoot)) {
            let choice = false;
            const flow = new PathFlow(this, data, this.destination, {
                afterJingle: () => celebration,
                visible: step => {
                    this.selectedOwner = step.owner;
                    choice = step.kind === 'choice';
                    if (!choice) this.publishRemoteVictoryState();
                    else if (this.remoteInput.getRoom()) this.remoteInput.publishState({
                        screen: 'feedback', owner: visiblePlayerIdentity(data.players![step.owner]!), title: 'Dvě cesty',
                        actions: [
                            { id: 'answerChoice', label: 'Trénovat', command: { type: 'answerChoice', index: 0 } },
                            { id: 'answerChoice', label: 'Dál', command: { type: 'answerChoice', index: 1 } },
                        ],
                    });
                },
                finish: () => { this.remoteContinueReady = true; this.returnToNextScene(); },
            });
            this.unsubscribeRemoteCommand = this.remoteInput.onCommand(command => {
                if (choice && command.type === 'answerChoice' && command.index < 2) flow.select(command.index ? 'progress' : 'practice');
                else if (command.type === 'continue') flow.advance();
            });
            this.events.once('shutdown', () => {
                cancelNarration();
                this.unsubscribeRemoteCommand?.();
                this.unsubscribeRemoteCommand = null;
                this.events.off('pause', cancelNarration).off('sleep', cancelNarration);
            });
            return;
        }
        const refreshRemoteFeedback = () => { if (this.remoteContinueReady) this.publishRemoteVictoryState(); };
        const forward = createVictoryFrame(this, this.builder, data, this.destination, () => this.returnToNextScene());
        const rewards = data.coopMode ? [data.practiceRewardA, data.practiceRewardB] : [data.practiceReward];
        const owners = data.personalLoot ? rewards.length : 1;
        const showOwner = (index: number) => {
            if (index === this.selectedOwner || index >= owners) return;
            this.narration?.cancel();
            this.progressCue?.destroy();
            this.selectedOwner = index;
            this.result?.destroy();
            const receipt = victoryReceipt(data, index);
            const reward = receipt.shared ? undefined : rewards[index];
            const result = isPracticeVictory(reward)
                ? new PracticeVictoryView(this, this.builder, data, index, reward, showOwner)
                : new BattleVictoryView(this, this.builder, data, this.destination, index, showOwner);
            this.result = result;
            const advice = mathoria && !receipt.shared ? data.mathoriaProgress?.[index] : undefined;
            this.progressCue = isPracticeVictory(reward) ? undefined : createMathoriaProgressCue(this, this.builder, advice);
            if (!this.narratedOwners.has(index)) {
                const rewardId = rewardVoice(receipt);
                const goalId = practiceGoalVoice(reward?.journey?.after.milestone?.readiness)
                    ?? (advice && `vo.mathoria.progress.${advice.kind}`);
                const ids = [rewardId, goalId].filter((id): id is string => !!id);
                void this.narration?.play(ids, () => celebration, id => {
                    if (id === rewardId && this.sys.isActive()) result.highlightRewards();
                }, () => this.narratedOwners.add(index));
            }
            refreshRemoteFeedback();
        };
        showOwner(owners > 1 ? Math.max(0, rewards.findIndex(isPracticeVictory)) : 0);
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
            this.cancelResultAudio = undefined;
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
        this.cancelResultAudio?.();
        this.scene.start(this.victoryData.returnScene, this.victoryData.returnData);
    }

    private handleRemoteCommand(command: RemoteCommand): void {
        if (command.type === 'continue' && this.remoteContinueReady) {
            this.returnToNextScene();
        }
    }

    private publishRemoteVictoryState(): void {
        if (!this.remoteInput.getRoom()) return;

        const index = Math.max(0, this.selectedOwner);
        const { identity } = victoryReceipt(this.victoryData, index);
        const reward = this.result?.remoteSummary() ?? rewardSummary(this.victoryData, index);
        this.remoteInput.publishState({
            screen: 'feedback',
            owner: identity && visiblePlayerIdentity(identity),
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
