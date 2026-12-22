import Phaser from 'phaser';
import { chapterSpeech } from '../audio/ChapterSpeech';
import { gameAudio } from '../audio/AudioDirector';
import { MathoriaNarration } from '../audio/MathoriaNarration';
import { trialCue } from '../ui/paths/PathSpeech';
import type { MathProblem, PetDefinition, PracticeTargetId } from '../types';
import { MathEngine } from '../systems/MathEngine';
import { MasterySystem } from '../systems/MasterySystem';
import { generateComparisonExamProblems } from '../systems/ComparisonLearningSystem';
import { SceneBuilder } from '../systems/SceneBuilder';
import { CatacombTrialUI, type CatacombRewardView } from '../ui/CatacombTrialUI';
import type { FoxRewardArrival } from '../ui/CatacombProgressOverlay';
import { awardCatacombFoxVictory, getPetAttackPower, hasCatacombFox, CATACOMB_FOX_PET } from '../systems/CatacombPetProgress';
import { foxFind } from '../systems/forge/GeodeSystem';
import { admitFoxSpeedTrial, catacombProgress, completeFoxSpeedTrial, type FoxSpeedStage, type FoxTrialAdmission } from '../systems/CatacombProgress';
import { CatacombBatch, catacombBatchGoal, getCatacombBatchRules } from '../systems/CatacombBatch';
import { getCatacombReadiness, type CatacombChallenge } from '../systems/PracticeProgress';
import { getFoxJourney } from '../systems/FoxAbilitySystem';
import { getFoxLessonProgress } from '../systems/FoxLessons';
import { CatacombTrialOwner } from '../systems/CatacombTrialOwner';
import { recordCatacombTrial } from '../systems/CatacombTrialHistory';
import { ObservatoryRound } from '../ui/ObservatoryRound';
import type { MathBoardFirstAnswer } from '../ui/MathBoard';

interface CatacombInitData {
    examType: CatacombChallenge;
    subAtomId: PracticeTargetId;
    returnScene?: string;
    speedStage?: FoxSpeedStage;
    ownerSlot?: number;
}

/** Each module trial is one timed constellation. All rewards belong to its admitted player. */
export class CatacombTrialScene extends Phaser.Scene {
    private args!: CatacombInitData;
    private owner!: CatacombTrialOwner;
    private sceneBuilder!: SceneBuilder;
    private round?: ObservatoryRound;
    private resultShown = false;
    private reward: CatacombRewardView | null = null;
    private trialEvidenceId = '';
    private admission: FoxTrialAdmission | null = null;

    constructor() { super({ key: 'CatacombTrialScene' }); }

    init(data: CatacombInitData): void {
        this.args = data;
        this.resultShown = false;
        this.reward = null;
        this.trialEvidenceId = Phaser.Utils.String.UUID();
        this.admission = null;
    }

    create(): void {
        this.owner = new CatacombTrialOwner(this.args.ownerSlot);
        if (!this.owner.activate()) { this.leave(); return; }
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.round = undefined; this.owner.release(); });
        const { subAtomId, speedStage, examType } = this.args;
        if (!speedStage && !this.challengeReadiness().ready) { this.leave(); return; }
        const { total } = catacombBatchGoal(speedStage ?? examType);
        const mastery = MasterySystem.getInstance();
        const chapter = subAtomId === 'comparison_symbols' ? mastery.getComparisonChapterState() : undefined;
        const draw = chapter && { ...chapter };
        const problems = draw ? generateComparisonExamProblems(draw, total)
            : this.generateArithmeticProblems(total);
        if (problems.length !== total) { this.leave(); return; }
        if (speedStage) {
            this.admission = admitFoxSpeedTrial(this.owner.data, this.owner.player, subAtomId, speedStage, this.trialEvidenceId, problems);
            if (!this.admission) { this.leave(); return; }
            if (this.admission.firstEntry) this.owner.save();
        }
        if (chapter && draw) chapter.examRotation = draw.examRotation;
        const rules = this.admission?.rules ?? getCatacombBatchRules(this.owner.data, subAtomId, examType, problems);
        this.sceneBuilder = new SceneBuilder(this);
        this.sceneBuilder.buildScene('CatacombTrialScene');
        this.sceneBuilder.get<Phaser.GameObjects.Image>('catacombBattleBackground')?.setVisible(false);
        const ownsFox = hasCatacombFox(this.owner.player);
        this.round = new ObservatoryRound(this, this.sceneBuilder, rules, problems, speedStage ? 'rune' : ownsFox ? 'attack' : 'rescue', {
            look: this.owner.player.heroLook,
            telemetryContext: this.args.examType === 'fluency_challenge' ? 'fluency' : 'mastery_challenge',
            onAnswer: answer => this.recordAnswer(answer),
            onResolve: batch => this.resolve(batch, problems),
            onFinish: batch => this.finish(batch), onExit: () => this.leave(),
        });
    }

    private generateArithmeticProblems(total: number): MathProblem[] {
        const mastery = MasterySystem.getInstance();
        const { subAtomId, examType } = this.args;
        if (subAtomId === 'comparison_symbols') return [];
        const engine = new MathEngine(this.registry);
        const keys = mastery.generateChallengeProblemKeys(subAtomId, total, examType);
        return keys.map(key => engine.generateProblemFromKey(key, 'practice')).filter((p): p is MathProblem => p !== null);
    }

    private recordAnswer({ problem, correct, responseTimeMs, assisted }: MathBoardFirstAnswer): void {
        if (!this.owner.isCurrent()) { this.round?.destroy(); this.leave(); return; }
        const mastery = MasterySystem.getInstance();
        if (problem.masteryKey) {
            const context = this.args.examType === 'fluency_challenge' ? 'fluency' : 'mastery_challenge';
            mastery.recordSolve(problem.masteryKey, correct, responseTimeMs, context, assisted);
        }
        if (problem.comparisonMeta) mastery.recordComparisonSolve(problem, correct, responseTimeMs, assisted);
        // recordSolve and recordComparisonSolve already checkpoint the solo player.
        // A co-op attempt lives in the participant's separate mastery state.
        if (this.owner.participant) this.owner.save();
    }

    private challengeReadiness() {
        return getCatacombReadiness(this.owner.data, this.args.subAtomId, this.args.examType);
    }

    private canRecordChallengeResult(): boolean {
        // The admitted round can update the rolling evidence before it finishes.
        const readiness = this.challengeReadiness();
        return readiness.prerequisiteMet && !readiness.completed;
    }

    private resolve(batch: CatacombBatch, problems: readonly MathProblem[]): boolean {
        if (!this.owner.isCurrent()) return false;
        const { subAtomId, speedStage, examType } = this.args;
        const player = this.owner.player;
        const data = this.owner.data;
        const applyChallenge = () => {
            const mastery = MasterySystem.getInstance();
            return examType === 'fluency_challenge' ? mastery.applyFluencyResult(subAtomId, batch.correctCount)
                : mastery.applyMasteryResult(subAtomId, batch.correctCount);
        };
        if (!batch.passed) {
            if (speedStage) recordCatacombTrial(data, subAtomId, speedStage, this.trialEvidenceId, problems, batch, false);
            // A timed-out incomplete set can already have enough correct answers to pass the count-only API.
            else if (this.canRecordChallengeResult() && batch.correctCount < batch.rules.required) applyChallenge();
            this.owner.save();
            return false;
        }
        this.reward = this.owner.commitReward<CatacombRewardView | null>(() => {
            if (speedStage) {
                const before = getFoxJourney(player).points;
                const granted = completeFoxSpeedTrial(data, player, subAtomId, speedStage,
                    batch.answers, this.trialEvidenceId, Date.now(), this.admission);
                recordCatacombTrial(data, subAtomId, speedStage, this.trialEvidenceId, problems, batch, granted);
                return granted ? { kind: 'ability', before, after: getFoxJourney(player).points } : null;
            }
            if (!this.canRecordChallengeResult()) return null;
            const fox = (this.cache.json.get('pets') as PetDefinition[]).find(pet => pet.id === CATACOMB_FOX_PET);
            if (!fox) return null;
            const before = getPetAttackPower(fox, player);
            if (!applyChallenge().stateChanged) return null;
            const { petUnlocked } = awardCatacombFoxVictory(player);
            const find = petUnlocked ? foxFind(player, data) : undefined;
            return { kind: petUnlocked ? 'rescue' : 'attack', before, after: getPetAttackPower(fox, player), find };
        });
        return this.reward !== null;
    }

    private finish(batch: CatacombBatch): void {
        if (this.resultShown) return;
        this.resultShown = true;
        if (!this.owner.isCurrent()) { this.leave(); return; }
        const { subAtomId, returnScene, speedStage } = this.args;
        const reward = this.reward;
        const lesson = reward && getFoxLessonProgress(this.owner.player, this.owner.data);
        const next = lesson && lesson.ready && lesson.next && lesson.targetId
            ? { ability: lesson.next, targetId: lesson.targetId, ownerSlot: this.owner.slot, returnScene }
            : undefined;
        const arrival: FoxRewardArrival | undefined = reward ? { slot: this.owner.slot, target: subAtomId, reward } : undefined;
        const retryAvailable = !reward && (speedStage
            ? catacombProgress(this.owner.data, this.owner.player, subAtomId).some(stage => stage.stage === speedStage && stage.ready)
            : this.challengeReadiness().ready);
        const ui = new CatacombTrialUI(this, this.sceneBuilder);
        ui.showResult(batch, reward, () => this.leave(arrival),
            () => this.scene.restart({ ...this.args, ownerSlot: this.owner.slot }),
            {
                unconfirmed: batch.passed && !reward,
                retryAvailable,
                ...(next ? { lesson: { ability: next.ability, start: () => this.scene.start('FoxLessonScene', next) } } : {}),
            });
        const cue = trialCue(batch.passed, reward, speedStage);
        if (cue) {
            const narration = new MathoriaNarration();
            const cancel = () => narration.cancel();
            this.events.on('pause', cancel).on('sleep', cancel);
            this.events.once('shutdown', () => {
                cancel();
                this.events.off('pause', cancel).off('sleep', cancel);
            });
            void narration.play([cue], () => gameAudio().afterEffects(['reward.victory', 'math.correct', 'math.retry']));
        } else if (reward?.kind === 'rescue') chapterSpeech(this, 'h01', {
            afterEffects: ['reward.victory'], valid: () => this.owner.isCurrent(),
        });
    }

    private leave(foxReward?: FoxRewardArrival): void { this.scene.start(this.args.returnScene ?? 'GuildScene', { foxReward }); }
}
