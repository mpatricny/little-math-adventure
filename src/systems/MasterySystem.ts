import { knownAdvancedArithmetic } from './AdvancedReview';
import { advancedCoopWindow, advancedEvidence, advancedExamPlan, advancedIndependent, distinctAdvancedSuccesses, drawAdvancedCoopKeys } from './AdvancedAssessment';
import { drawAdvancedExamKeys, isAdvancedNode } from './AdvancedCurriculum';
import { advancedIntroduction, advancedNodeReady, advancedProgressTarget, drawAdvancedKeys, focusAdvancedExamRetry, recordAdvancedAttempt } from './AdvancedScheduler';
import {
    BandId, SubAtomId, SubAtomNumber, ProblemForm, ExamType, MasteryTargetId,
    MasteryData, SubAtomState, MasteryAttempt, ProblemDefinition,
    TrialTier, ExamConfig, EXAM_CONFIGS, MathProblem,
    ALL_BANDS, ALL_SUB_ATOM_NUMBERS, ALL_PROBLEM_FORMS,
} from '../types';
import { ensureAdvancedLearningBands, getLearningBand, getLearningFrontier, getLearningLevel, isLearningBandDeferred } from './LearningProgress';
import { GameStateManager } from './GameStateManager';
import { ProblemDatabase } from './ProblemDatabase';
import { ManaSystem } from './ManaSystem';
import { CrystalSystem } from './CrystalSystem';
import { ProgressionSystem } from './ProgressionSystem';
import { consumeObservation, observationKey } from '../telemetry/ProblemObservation';
import { DailyProgressSystem } from './DailyProgressSystem';
import { isArithmeticTiming, retainLearningHistory } from './LearningHistory';
import { classifyTrainingTimes, trainingHistory } from './TrainingTiming';
import { getCatacombReadiness, reconcilePracticeSelection } from './PracticeProgress';
import { rememberCatacombEntries } from './CatacombProgress';
import { CoopSessionManager } from './CoopSessionManager';
import { drawPracticeProblemKeys } from './PracticeProblems';
import { generateComparisonPracticeProblem } from './ComparisonLearningSystem';
import { canDrawPracticeNumbers, practiceNumberMask, recentPracticeNumbers, rememberPracticeNumbers } from './PracticeNumberLimits';

import { getThresholdsForSubAtom } from './MasteryThresholds';
import { getPlayerAttackProblemCount } from './CombatAttackSystem';
import {
    calculateSubAtomExamProgress,
    SubAtomExamProgress,
} from './ExamProgress';
import {
    applyComparisonExamResult as applyChapterExamResult,
    createInitialComparisonChapterState,
    generateComparisonExamProblems as createComparisonExamProblems,
    generateComparisonTrainingProblems as createComparisonTrainingProblems,
    getCurrentComparisonStage,
    markComparisonStageIntroSeen,
    ensureComparisonChapter,
    needsComparisonStageIntro,
    recordComparisonAttempt as recordChapterAttempt,
    comparisonChapterProgress,
} from './ComparisonLearningSystem';

// Non-difficulty thresholds (stay global)
const SLOW_POOL_THRESHOLD_MS = 15000;
const RT_IGNORE_THRESHOLD_MS = 20000; // Don't track RT above this (likely a pause)
const COOP_AUTO_PROMOTION_RT_MS = 15000;

// Problem form weights by phase
const FORM_WEIGHTS: Record<string, Record<ProblemForm, number>> = {
    T1: { result_unknown: 70, missing_part: 30, compare_equation_vs_number: 0,  compare_equation_vs_equation: 0  },
    T2: { result_unknown: 40, missing_part: 30, compare_equation_vs_number: 30, compare_equation_vs_equation: 0  },
    S:  { result_unknown: 30, missing_part: 30, compare_equation_vs_number: 40, compare_equation_vs_equation: 0  },
    FM: { result_unknown: 25, missing_part: 25, compare_equation_vs_number: 25, compare_equation_vs_equation: 25 },
};

// Stat rewards per exam tier (same values as old ProgressionSystem TRIAL_TIER_REWARDS)
const MASTERY_EXAM_REWARDS: Record<TrialTier, { hp: number; atk: number; mana: number }> = {
    none:   { hp: 0, atk: 0, mana: 0 },
    bronze: { hp: 1, atk: 0, mana: 0 },
    silver: { hp: 1, atk: 1, mana: 0 },
    gold:   { hp: 1, atk: 1, mana: 2 },
};

interface ScopedMasteryAttempt {
    attempt: MasteryAttempt;
    subAtomId: SubAtomId;
    form: ProblemForm;
}

/**
 * MasterySystem: handles state machine, fight scheduling, and analytics
 * for the mastery-based progression system.
 */
export class MasterySystem {
    private static instance: MasterySystem;
    private gameState: GameStateManager;
    private problemDb: ProblemDatabase;
    private activeData: MasteryData | null = null;

    private constructor() {
        this.gameState = GameStateManager.getInstance();
        this.problemDb = ProblemDatabase.getInstance();
    }

    static getInstance(): MasterySystem {
        if (!MasterySystem.instance) {
            MasterySystem.instance = new MasterySystem();
        }
        return MasterySystem.instance;
    }

    /** Reset singleton (for testing or when GameStateManager resets) */
    static destroyInstance(): void {
        MasterySystem.instance = null as any;
    }

    /**
     * Set which player's mastery data to use (for co-op per-player isolation).
     * Pass null to revert to GameStateManager default.
     */
    setActiveData(data: MasteryData | null): void {
        this.activeData = data;
        if (data) {
            ensureAdvancedLearningBands(data);
            this.ensureComparisonChapter(data);
        }
    }

    private get data(): MasteryData {
        const data = this.activeData ?? this.gameState.getMasteryData();
        this.ensureComparisonChapter(data);
        return data;
    }

    private ensureComparisonChapter(data: MasteryData): void {
        ensureComparisonChapter(data);
    }

    getComparisonChapterState() {
        return this.data.comparisonChapter ?? createInitialComparisonChapterState();
    }

    isComparisonChapterComplete(): boolean {
        return this.getComparisonChapterState().status === 'complete';
    }

    shouldTrainComparisonChapter(): boolean {
        return this.getComparisonChapterState().status === 'training';
    }

    getCurrentComparisonStage() {
        return getCurrentComparisonStage(this.getComparisonChapterState());
    }

    needsComparisonStageIntro(): boolean {
        return needsComparisonStageIntro(this.getComparisonChapterState());
    }

    markComparisonStageIntroSeen(): void {
        markComparisonStageIntroSeen(this.getComparisonChapterState());
    }

    generateComparisonTrainingProblems(count: number, diagnosticMode = false): MathProblem[] {
        return createComparisonTrainingProblems(this.getComparisonChapterState(), count, diagnosticMode);
    }

    generateComparisonExamProblems(count = EXAM_CONFIGS.comparison_chapter.itemCount): MathProblem[] {
        return createComparisonExamProblems(this.getComparisonChapterState(), count);
    }

    /** All three combat actions practice the active chapter, including the wait for its exam. */
    generateComparisonBattleProblems(count: number): MathProblem[] | null {
        const chapter = this.getComparisonChapterState();
        if (chapter.status !== 'training' && chapter.status !== 'exam_ready') return null;
        return createComparisonTrainingProblems(chapter, count);
    }

    /** Null means Dál; otherwise every combat source uses this child's selected skill. */
    drawPracticeBattleProblems(count: number, fromKey: (key: string) => MathProblem | null): MathProblem[] | null {
        const data = this.data;
        const selection = reconcilePracticeSelection(data, CoopSessionManager.getInstance().getFoxProgressForMastery(data));
        if (selection.mode === 'progress') return null;
        const size = Number.isFinite(count) ? Math.max(0, Math.min(20, Math.floor(count))) : 0;
        if (selection.targetId === 'comparison_symbols') {
            const chapter = this.getComparisonChapterState();
            const savedCursor = this.data.practice?.comparisonCursor;
            const seed = Math.max(this.data.globalSolveSequence, Number.isSafeInteger(savedCursor) ? savedCursor! : 0);
            const recent = recentPracticeNumbers(this.data);
            const problems = Array.from({ length: size }, (_, index) => {
                const problem = generateComparisonPracticeProblem(chapter, seed + index,
                    candidate => canDrawPracticeNumbers(practiceNumberMask(candidate), recent));
                rememberPracticeNumbers(recent, practiceNumberMask(problem));
                return problem;
            });
            this.data.practice!.comparisonCursor = seed + size;
            this.data.practice!.recentNumberMasks = recent;
            return problems;
        }
        return drawPracticeProblemKeys(this.data, selection.targetId, size)
            .map(fromKey).filter((problem): problem is MathProblem => problem !== null);
    }

    recordComparisonSolve(problem: MathProblem, correct: boolean, responseTimeMs: number, assisted: boolean): void {
        const data = this.data;
        retainLearningHistory(data);
        data.globalSolveSequence++;
        recordChapterAttempt(
            this.getComparisonChapterState(),
            problem,
            correct,
            responseTimeMs,
            assisted,
            data.globalSolveSequence,
        );
        const attempt=this.getComparisonChapterState().attempts.at(-1);
        if(attempt){const key=observationKey(problem);attempt.observation=consumeObservation(key,
            `comparison:${attempt.sequenceIndex}:${attempt.timestamp}:${key}`);}
        const history = classifyTrainingTimes(retainLearningHistory(data));
        rememberCatacombEntries(data, CoopSessionManager.getInstance().getFoxProgressForMastery(data), ['comparison_symbols'], history);
        // Co-op checkpoints use their explicit player tracks in CoopSessionManager.
        if (!this.activeData) this.gameState.save();
    }

    applyComparisonExamResult(correctCount: number, tierOverride?: TrialTier, sessionOnly = false) {
        const tier = tierOverride ?? this.computeExamTier(correctCount, 'comparison_chapter');
        const state = this.getComparisonChapterState();
        const wasComplete = state.status === 'complete';
        applyChapterExamResult(state, tier);
        if (state.status === 'complete') this.unlockA3AfterComparison();
        const statGains = (!sessionOnly && tier !== 'none')
            ? this.applyStatRewards(tier)
            : { hpGain: 0, attackGain: 0, manaGain: 0 };
        if (!sessionOnly) this.updatePlayerLevel();
        return { tier, stateChanged: !wasComplete && state.status === 'complete', ...statGains };
    }

    // ========================================
    // State Queries
    // ========================================

    /** Honor an explicit unfinished-band repair, otherwise use the highest unlocked band. */
    getCurrentBand(): BandId {
        return getLearningBand(this.data);
    }

    /** Current arithmetic module, shared by combat and mana collection. */
    getFrontierSubAtom(): SubAtomId {
        return getLearningFrontier(this.data);
    }

    getNumberIntroduction(problem: MathProblem, onComplete: () => void) {
        const intro = problem.masteryKey && advancedIntroduction(this.data, problem.masteryKey);
        if (!intro) return undefined;
        return { lines: intro.lines, complete: () => { intro.complete(); onComplete(); } };
    }

    /** Base problems from the active hero's power, in solo and co-op alike. */
    getProblemsPerTurn(): number {
        const player = this.gameState.getPlayer();
        return getPlayerAttackProblemCount(player.attack);
    }

    /** Calculate player level from mastery progress */
    getPlayerLevel(): number {
        return getLearningLevel(this.data);
    }

    // ========================================
    // Rolling Stats (computed from problemRecords)
    // ========================================

    /** Last 20 first-attempt accuracy for a sub-atom */
    getLast20Accuracy(subAtomId: SubAtomId): number {
        const attempts = this.getRecentFirstAttempts(subAtomId, 20);
        if (attempts.length === 0) return 0;
        const correct = attempts.filter(a => a.correct).length;
        return correct / attempts.length;
    }

    /** Last 10 first-attempt accuracy for a specific form */
    getFormAccuracy(subAtomId: SubAtomId, form: ProblemForm): number {
        const attempts = this.getRecentFirstAttemptsForForm(subAtomId, form, 10);
        if (attempts.length === 0) return 0;
        const correct = attempts.filter(a => a.correct).length;
        return correct / attempts.length;
    }

    private responseTimes(attempts: MasteryAttempt[], delayed = trainingHistory(this.data).delayed): number[] {
        return attempts.filter(a => a.correct && isArithmeticTiming(a.context) && a.responseTimeMs <= RT_IGNORE_THRESHOLD_MS
            && !delayed.has(a.sequenceIndex)).map(a => a.responseTimeMs);
    }

    /** Median response time of last 20 correct first-attempts */
    getMedianRT(subAtomId: SubAtomId): number {
        const attempts = this.getRecentFirstAttempts(subAtomId, 20);
        const correctTimes = this.responseTimes(attempts);

        if (correctTimes.length === 0) return Infinity;
        return this.median(correctTimes);
    }

    /** Per-form median response time */
    getFormMedianRT(subAtomId: SubAtomId, form: ProblemForm): number {
        const attempts = this.getRecentFirstAttemptsForForm(subAtomId, form, 10);
        const correctTimes = this.responseTimes(attempts);

        if (correctTimes.length === 0) return Infinity;
        return this.median(correctTimes);
    }

    /** Average RT for a specific problem key (for [improve] pool ordering) */
    getAverageRT(problemKey: string, delayed?: Set<number>): number {
        const record = this.data.problemRecords[problemKey];
        if (!record || record.attempts.length === 0) return Infinity;
        const correctTimes = this.responseTimes(record.attempts, delayed);
        if (correctTimes.length === 0) return Infinity;
        return correctTimes.reduce((sum, t) => sum + t, 0) / correctTimes.length;
    }

    /** Count how many forms have >= N successful solves */
    getFormsWithSolves(subAtomId: SubAtomId, minSolves: number): number {
        return this.getSuccessfulSolvesByForm(subAtomId).filter(solves => solves >= minSolves).length;
    }

    private getSuccessfulSolvesByForm(subAtomId: SubAtomId): number[] {
        const data = this.data;
        return ALL_PROBLEM_FORMS.map(form => {
            const problems = this.problemDb.getProblemsForForm(subAtomId, form);
            let formSolves = 0;
            for (const p of problems) {
                const record = data.problemRecords[p.key];
                if (record) {
                    formSolves += record.attempts.filter(a => a.correct).length;
                }
            }
            return formSolves;
        });
    }

    // ========================================
    // Exam Eligibility
    // ========================================

    /** Check if sub-atom exam is available */
    checkExamEligibility(subAtomId: SubAtomId): boolean {
        if (!this.isSubAtomAvailable(subAtomId)) return false;
        const sa = this.data.subAtoms[subAtomId];
        if (sa.state !== 'training') return false;

        return this.getSubAtomExamProgress(subAtomId).ready;
    }

    /** Progress toward the standard exam for one training sub-atom. */
    getSubAtomExamProgress(subAtomId: SubAtomId): SubAtomExamProgress {
        const sa = this.data.subAtoms[subAtomId];
        if (isAdvancedNode(subAtomId)) {
            const evidence = advancedEvidence(this.data, subAtomId);
            const recent = evidence.slice(-20);
            const accuracy = recent.length ? recent.filter(advancedIndependent).length / recent.length : 0;
            const progress = calculateSubAtomExamProgress(subAtomId, evidence.filter(e => e.attempt.correct).length,
                accuracy, distinctAdvancedSuccesses(evidence));
            if (progress.ready && !advancedNodeReady(this.data, subAtomId)) return { ...progress, ready: false, percentage: 99 };
            return progress;
        }
        return calculateSubAtomExamProgress(
            subAtomId,
            sa.successfulSolves,
            this.getLast20Accuracy(subAtomId),
            this.getSuccessfulSolvesByForm(subAtomId),
        );
    }

    /** Progress for the training sub-atom currently blocking the next exam. */
    getNextSubAtomExamProgress(): SubAtomExamProgress | null {
        const targetId = this.getFrontierSubAtom();
        if (this.data.subAtoms[targetId].state !== 'training') return null;
        return this.getSubAtomExamProgress(targetId);
    }

    getComparisonExamProgress() {
        const chapter = this.getComparisonChapterState();
        if (chapter.status !== 'training' && chapter.status !== 'exam_ready') return null;
        return {
            targetId: 'comparison_symbols' as const,
            percentage: Math.floor(comparisonChapterProgress(chapter) * 100),
        };
    }

    /** Chapter answers and later mixed comparison practice share challenge eligibility. */
    private getComparisonChallengeAttempts() {
        const chapter = this.getComparisonChapterState().attempts
            .filter(attempt => !attempt.diagnosticMode)
            .map(attempt => ({ ...attempt, form: attempt.representation as string }));
        const review = Object.values(this.data.problemRecords)
            .filter(record => record.form === 'compare_equation_vs_number' || record.form === 'compare_equation_vs_equation')
            .flatMap(record => record.attempts.map(attempt => ({ ...attempt, assisted: false, exam: !['battle', 'battle_block', 'battle_sword', 'battle_pet'].includes(attempt.context), form: record.form as string })));
        return [...chapter, ...review].sort((a, b) => a.sequenceIndex - b.sequenceIndex);
    }

    private comparisonChallengeRelevant(type: 'fluency_challenge' | 'mastery_challenge'): boolean {
        const chapter = this.getComparisonChapterState();
        if (chapter.status !== 'complete') return false;
        return type === 'fluency_challenge'
            ? chapter.fluencyChallengeResult !== 'pass'
            : chapter.fluencyChallengeResult === 'pass' && chapter.masteryChallengeResult !== 'pass';
    }

    checkComparisonChallengeEligibility(type: 'fluency_challenge' | 'mastery_challenge', delayed?: Set<number>): boolean {
        return getCatacombReadiness(this.data, 'comparison_symbols', type, delayed).ready;
    }

    /** Check if fluency challenge is available */
    checkFluencyEligibility(subAtomId: SubAtomId, delayed?: Set<number>): boolean {
        return getCatacombReadiness(this.data, subAtomId, 'fluency_challenge', delayed).ready;
    }

    /** Check if mastery challenge is available */
    checkMasteryChallengeEligibility(subAtomId: SubAtomId, delayed?: Set<number>): boolean {
        return getCatacombReadiness(this.data, subAtomId, 'mastery_challenge', delayed).ready;
    }

    /** Check if band gate exam is available */
    getBandGateEligibility(bandId: BandId): boolean {
        if (isLearningBandDeferred(this.data, bandId)) return false;
        if (bandId === 'A' && !this.isComparisonChapterComplete()) return false;
        for (const num of ALL_SUB_ATOM_NUMBERS) {
            const id = `${bandId}${num}` as SubAtomId;
            const state = this.data.subAtoms[id].state;
            if (state === 'locked' || state === 'training') return false;
        }
        return this.data.bands[bandId].gateExamBestMedal === null
            || this.data.bands[bandId].state === 'training';
    }

    /** Check if band mastery challenge is available */
    checkBandMasteryEligibility(bandId: BandId): boolean {
        if (isLearningBandDeferred(this.data, bandId)) return false;
        if (bandId === 'A' && !this.isComparisonChapterComplete()) return false;
        const band = this.data.bands[bandId];
        if (band.state !== 'fluent') return false;

        let fluentCount = 0;
        let masteryCount = 0;
        for (const num of ALL_SUB_ATOM_NUMBERS) {
            const id = `${bandId}${num}` as SubAtomId;
            const state = this.data.subAtoms[id].state;
            if (state === 'fluent' || state === 'mastery') fluentCount++;
            if (state === 'mastery') masteryCount++;
        }

        return fluentCount === 4 && masteryCount >= 3;
    }

    // ========================================
    // Stat Rewards
    // ========================================

    /** Apply stat rewards for an exam tier. Returns the gains applied. */
    applyStatRewards(tier: TrialTier): { hpGain: number; attackGain: number; manaGain: number } {
        const rewards = MASTERY_EXAM_REWARDS[tier];
        if (rewards.hp === 0 && rewards.atk === 0 && rewards.mana === 0) {
            return { hpGain: 0, attackGain: 0, manaGain: 0 };
        }

        const player = this.gameState.getPlayer();
        if (rewards.hp > 0) { player.maxHp += rewards.hp; player.hp += rewards.hp; }
        if (rewards.atk > 0) { player.attack += rewards.atk; }
        if (rewards.mana > 0) { ManaSystem.add(player, rewards.mana); }

        return { hpGain: rewards.hp, attackGain: rewards.atk, manaGain: rewards.mana };
    }

    /** Apply mastery-specific rewards: shard(9), 10 mana, 10 coins. No stat gains. */
    private applyMasteryRewards(): { hpGain: number; attackGain: number; manaGain: number; shardGain: number; coinGain: number } {
        const player = this.gameState.getPlayer();
        const shard = CrystalSystem.generateCrystal('shard', 9);
        CrystalSystem.addToInventory(player, shard);
        ManaSystem.add(player, 10);
        ProgressionSystem.awardBattleCoin(player, 10);
        return { hpGain: 0, attackGain: 0, manaGain: 10, shardGain: 9, coinGain: 10 };
    }

    /** Compute exam tier from correct count using EXAM_CONFIGS thresholds.
     *  Response time is recorded for learning analytics, but never affects the medal.
     *  For pass/fail exams (fluency, mastery, band_mastery), returns 'gold' on pass, 'none' on fail.
     */
    computeExamTier(correctCount: number, examType: ExamType): TrialTier {
        const config = EXAM_CONFIGS[examType];
        // Pass/fail exams
        if (config.passThreshold !== undefined && !config.bronzeThreshold) {
            return correctCount >= config.passThreshold ? 'gold' : 'none';
        }
        // Medal exams
        if (config.goldThreshold && correctCount >= config.goldThreshold) return 'gold';
        if (config.silverThreshold && correctCount >= config.silverThreshold) return 'silver';
        if (config.bronzeThreshold && correctCount >= config.bronzeThreshold) return 'bronze';
        return 'none';
    }

    // ========================================
    // Exam Results
    // ========================================

    /** Apply result of a sub-atom exam */
    applyExamResult(subAtomId: SubAtomId, correctCount: number, tierOverride?: TrialTier, sessionOnly: boolean = false): { tier: TrialTier; stateChanged: boolean; hpGain: number; attackGain: number; manaGain: number } {
        this.assertLearningBandActive(subAtomId[0] as BandId);
        const config = EXAM_CONFIGS.sub_atom;
        const tier = tierOverride ?? this.computeTier(correctCount, config);
        const sa = this.data.subAtoms[subAtomId];
        let stateChanged = false;

        if (tier === 'none' && !sessionOnly) focusAdvancedExamRetry(this.data, subAtomId, 'exam', config.itemCount);

        // Update best medal
        if (sa.examBestMedal === null || this.tierRank(tier) > this.tierRank(sa.examBestMedal)) {
            sa.examBestMedal = tier;
        }

        if (sa.state === 'training' && tier !== 'none') {
            const previousFrontier = this.getFrontierSubAtom();
            if (tier === 'gold') {
                sa.state = 'fluent'; // Gold directly → Fluent
            } else {
                sa.state = 'secure'; // Bronze/Silver → Secure
            }
            stateChanged = true;
            this.onSubAtomStateChange(subAtomId);
            if (this.getFrontierSubAtom() !== previousFrontier) {
                // The unanswered cache was scheduled for the previous lesson.
                // Keep answer history and retry/slow evidence for mixed review.
                this.data.currentPool = [];
                this.data.currentPoolIndex = 0;
                this.data.lastPoolProblems = [];
            }
            if (!sessionOnly) {
                DailyProgressSystem.recordMilestone(
                    this.gameState.getPlayer(),
                    `${subAtomId}: ${sa.state === 'fluent' ? 'Plynulost' : 'Jistota'}`,
                );
            }
        }

        const statGains = (!sessionOnly && tier !== 'none')
            ? this.applyStatRewards(tier)
            : { hpGain: 0, attackGain: 0, manaGain: 0 };
        if (!sessionOnly) {
            this.updatePlayerLevel();
        }
        return { tier, stateChanged, ...statGains };
    }

    /** Apply result of fluency challenge */
    applyFluencyResult(subAtomId: SubAtomId | 'comparison_symbols', correctCount: number, sessionOnly: boolean = false): { passed: boolean; stateChanged: boolean; hpGain: number; attackGain: number; manaGain: number } {
        if (subAtomId === 'comparison_symbols') return this.applyComparisonChallengeResult('fluency_challenge', correctCount, sessionOnly);
        this.assertLearningBandActive(subAtomId[0] as BandId);
        const config = EXAM_CONFIGS.fluency_challenge;
        const passed = correctCount >= (config.passThreshold ?? config.itemCount);
        const sa = this.data.subAtoms[subAtomId];
        let stateChanged = false;

        sa.fluencyChallengeResult = passed ? 'pass' : 'fail';
        if (!passed && !sessionOnly) focusAdvancedExamRetry(this.data, subAtomId, 'fluency', config.itemCount);

        if (passed && sa.state === 'secure') {
            sa.state = 'fluent';
            stateChanged = true;
            this.onSubAtomStateChange(subAtomId);
            if (!sessionOnly) {
                DailyProgressSystem.recordMilestone(this.gameState.getPlayer(), `${subAtomId}: Plynulost`);
            }
        }

        const statGains = (!sessionOnly && passed)
            ? this.applyStatRewards('bronze')
            : { hpGain: 0, attackGain: 0, manaGain: 0 };
        if (!sessionOnly) {
            this.updatePlayerLevel();
        }
        return { passed, stateChanged, ...statGains };
    }

    /** Apply result of mastery challenge */
    applyMasteryResult(subAtomId: SubAtomId | 'comparison_symbols', correctCount: number, sessionOnly: boolean = false): { passed: boolean; stateChanged: boolean; hpGain: number; attackGain: number; manaGain: number; shardGain: number; coinGain: number } {
        if (subAtomId === 'comparison_symbols') return this.applyComparisonChallengeResult('mastery_challenge', correctCount, sessionOnly);
        this.assertLearningBandActive(subAtomId[0] as BandId);
        const config = EXAM_CONFIGS.mastery_challenge;
        const passed = correctCount >= (config.passThreshold ?? config.itemCount);
        const sa = this.data.subAtoms[subAtomId];
        let stateChanged = false;

        sa.masteryChallengeResult = passed ? 'pass' : 'fail';
        if (!passed && !sessionOnly) focusAdvancedExamRetry(this.data, subAtomId, 'mastery_challenge', config.itemCount);

        if (passed && sa.state === 'fluent') {
            sa.state = 'mastery';
            stateChanged = true;
            this.onSubAtomStateChange(subAtomId);
            if (!sessionOnly) {
                DailyProgressSystem.recordMilestone(this.gameState.getPlayer(), `${subAtomId}: Mistrovství`);
            }
        }

        const masteryRewards = (!sessionOnly && passed)
            ? this.applyMasteryRewards()
            : { hpGain: 0, attackGain: 0, manaGain: 0, shardGain: 0, coinGain: 0 };
        if (!sessionOnly) {
            this.updatePlayerLevel();
        }
        return { passed, stateChanged, ...masteryRewards };
    }

    private applyComparisonChallengeResult(type: 'fluency_challenge' | 'mastery_challenge', correctCount: number, sessionOnly: boolean) {
        const config = EXAM_CONFIGS[type];
        const passed = correctCount >= (config.passThreshold ?? config.itemCount);
        const chapter = this.getComparisonChapterState();
        const field = type === 'fluency_challenge' ? 'fluencyChallengeResult' : 'masteryChallengeResult';
        const stateChanged = passed && chapter[field] !== 'pass';
        // A failed replay never takes away an already earned challenge.
        if (chapter[field] !== 'pass') chapter[field] = passed ? 'pass' : 'fail';
        const rewards = { hpGain: 0, attackGain: 0, manaGain: 0, shardGain: 0, coinGain: 0 };
        if (!sessionOnly && passed) {
            Object.assign(rewards, type === 'fluency_challenge' ? this.applyStatRewards('bronze') : this.applyMasteryRewards());
            if (stateChanged) DailyProgressSystem.recordMilestone(this.gameState.getPlayer(), type === 'fluency_challenge' ? 'Porovnávání: Plynulost' : 'Porovnávání: Mistrovství');
        }
        if (!sessionOnly) this.updatePlayerLevel();
        return { passed, stateChanged, ...rewards };
    }

    /** Apply result of band gate exam */
    applyBandGateResult(bandId: BandId, correctCount: number, tierOverride?: TrialTier, sessionOnly: boolean = false): { tier: TrialTier; stateChanged: boolean; hpGain: number; attackGain: number; manaGain: number } {
        this.assertLearningBandActive(bandId);
        const config = EXAM_CONFIGS.band_gate;
        const tier = tierOverride ?? this.computeTier(correctCount, config);
        const band = this.data.bands[bandId];
        let stateChanged = false;

        if (tier === 'none' && !sessionOnly) focusAdvancedExamRetry(this.data, bandId, 'band_gate', config.itemCount);
        if (band.gateExamBestMedal === null || this.tierRank(tier) > this.tierRank(band.gateExamBestMedal)) {
            band.gateExamBestMedal = tier;
        }

        if (band.state === 'training' && tier !== 'none') {
            band.state = 'secure';
            stateChanged = true;
            this.onBandStateChange(bandId);
            if (!sessionOnly) {
                DailyProgressSystem.recordMilestone(this.gameState.getPlayer(), `Pásmo ${bandId}: Jistota`);
            }
        }

        const statGains = (!sessionOnly && tier !== 'none')
            ? this.applyStatRewards(tier)
            : { hpGain: 0, attackGain: 0, manaGain: 0 };
        if (!sessionOnly) {
            this.updatePlayerLevel();
        }
        return { tier, stateChanged, ...statGains };
    }

    /** Apply result of band mastery challenge */
    applyBandMasteryResult(bandId: BandId, correctCount: number, sessionOnly: boolean = false): { passed: boolean; stateChanged: boolean; hpGain: number; attackGain: number; manaGain: number; shardGain: number; coinGain: number } {
        this.assertLearningBandActive(bandId);
        const config = EXAM_CONFIGS.band_mastery;
        const passed = correctCount >= (config.passThreshold ?? config.itemCount);
        const band = this.data.bands[bandId];
        let stateChanged = false;

        band.bandMasteryChallengeResult = passed ? 'pass' : 'fail';
        if (!passed && !sessionOnly) focusAdvancedExamRetry(this.data, bandId, 'band_gate', config.itemCount);

        if (passed && band.state === 'fluent') {
            band.state = 'mastery';
            stateChanged = true;
            if (!sessionOnly) {
                DailyProgressSystem.recordMilestone(this.gameState.getPlayer(), `Pásmo ${bandId}: Mistrovství`);
            }
        }

        const masteryRewards = (!sessionOnly && passed)
            ? this.applyMasteryRewards()
            : { hpGain: 0, attackGain: 0, manaGain: 0, shardGain: 0, coinGain: 0 };
        if (!sessionOnly) {
            this.updatePlayerLevel();
        }
        return { passed, stateChanged, ...masteryRewards };
    }

    // ========================================
    // Record Solve
    // ========================================

    /** Record a problem solve from battle or exam */
    recordSolve(
        problemKey: string,
        correct: boolean,
        responseTimeMs: number,
        context: MasteryAttempt['context'],
        assisted = false,
    ): void {
        const problem = this.problemDb.getProblemByKey(problemKey);
        if (!problem) return;

        const data = this.data;
        data.globalSolveSequence++;

        // Ensure problem record exists
        if (!data.problemRecords[problemKey]) {
            data.problemRecords[problemKey] = {
                problemKey,
                subAtomId: problem.subAtomId,
                form: problem.form,
                attempts: [],
            };
        }

        // Add attempt
        const attempt: MasteryAttempt = {
            timestamp: Date.now(),
            correct,
            responseTimeMs,
            context,
            sequenceIndex: data.globalSolveSequence,
        };
        attempt.observation=consumeObservation(problemKey,`mastery:${attempt.sequenceIndex}:${attempt.timestamp}:${problemKey}`,context);
        attempt.assisted = assisted || attempt.observation?.assisted === true;
        data.problemRecords[problemKey].attempts.push(attempt);
        const history = classifyTrainingTimes(retainLearningHistory(data));
        const overLimit = history.delayed.has(attempt.sequenceIndex);
        recordAdvancedAttempt(data, problem, attempt, overLimit);

        // Update sub-atom stats
        const sa = data.subAtoms[problem.subAtomId];
        if (correct) {
            sa.successfulSolves++;
        }
        sa.fightsSinceSeen = 0;

        // Update retry/slow pools
        if (!correct) {
            if (!data.retryPool.includes(problemKey)) {
                data.retryPool.push(problemKey);
            }
        } else {
            // Remove from retry pool on correct answer
            data.retryPool = data.retryPool.filter(k => k !== problemKey);
        }

        // Planning, dragging and navigating a boat or watching a water mechanism is application time, not fact retrieval latency.
        if (!overLimit && isArithmeticTiming(context) && responseTimeMs > SLOW_POOL_THRESHOLD_MS && correct) {
            if (!data.slowPool.includes(problemKey)) {
                data.slowPool.push(problemKey);
            }
        } else if (!overLimit && isArithmeticTiming(context) && correct && responseTimeMs <= SLOW_POOL_THRESHOLD_MS) {
            // Remove from slow pool if answered fast enough
            data.slowPool = data.slowPool.filter(k => k !== problemKey);
        }

        // Check automatic state transitions
        this.checkAutomaticTransitions(problem.subAtomId);
        rememberCatacombEntries(data, CoopSessionManager.getInstance().getFoxProgressForMastery(data),
            problem.form.startsWith('compare_') ? [problem.subAtomId, 'comparison_symbols'] : [problem.subAtomId], history);
        if (!this.activeData) this.gameState.save();
    }

    // ========================================
    // Pool Generation & Drawing
    // ========================================

    /**
     * Generate a new pool of 10 problem keys.
     * Called when currentPool is exhausted.
     */
    generatePool(): string[] {
        const data = this.data;
        // Paused later-band practice must survive a temporary return to an earlier band.
        data.retryPool = data.retryPool.filter(key => this.isProblemKeyAllowed(key) || this.isDeferredProblemKey(key));
        data.slowPool = data.slowPool.filter(key => this.isProblemKeyAllowed(key) || this.isDeferredProblemKey(key));
        data.currentPool = data.currentPool.filter(key => this.isProblemKeyAllowed(key));
        const pool: string[] = [];
        const used = new Set<string>();

        // [retry] up to 3 from retryPool
        const retryProblems = data.retryPool.filter(key => this.isProblemKeyAllowed(key)).slice(0, 3);
        for (const key of retryProblems) {
            if (pool.length >= 10) break;
            pool.push(key);
            used.add(key);
        }

        // [slow] up to 3 from slowPool
        for (const key of data.slowPool.filter(key => this.isProblemKeyAllowed(key))) {
            if (pool.length >= 10) break;
            if (used.has(key)) continue;
            pool.push(key);
            used.add(key);
            if (pool.length - retryProblems.length >= 3) break;
        }

        // [current] 6 from frontier sub-atom
        const frontier = this.getFrontierSubAtom();
        const currentProblems = this.selectCurrentProblems(frontier, 6, used, data.lastPoolProblems);
        for (const key of currentProblems) {
            if (pool.length >= 10) break;
            pool.push(key);
            used.add(key);
        }

        // [improve] 2 from same-band Secure-not-Fluent sub-atoms
        const band = this.getCurrentBand();
        const improveProblems = this.selectImproveProblems(band, 2, used);
        for (const key of improveProblems) {
            if (pool.length >= 10) break;
            pool.push(key);
            used.add(key);
        }

        // [review] 1 from Fluent sub-atoms
        const reviewProblems = this.selectReviewProblems('fluent', 1, used);
        for (const key of reviewProblems) {
            if (pool.length >= 10) break;
            pool.push(key);
            used.add(key);
        }

        // [master] 1 from Mastery sub-atoms
        const masterProblems = this.selectReviewProblems('mastery', 1, used);
        for (const key of masterProblems) {
            if (pool.length >= 10) break;
            pool.push(key);
            used.add(key);
        }

        // If pool is not full, loop through categories again
        while (pool.length < 10) {
            const fillProblems = this.selectCurrentProblems(frontier, 10 - pool.length, used, []);
            if (fillProblems.length === 0) break; // Can't generate more
            for (const key of fillProblems) {
                if (pool.length >= 10) break;
                pool.push(key);
                used.add(key);
            }
        }

        // Post-process: enforce max 1 zero-problem across the entire pool
        // (individual selection stages track zeros locally, but across stages
        // duplicates can slip through)
        let poolZeroCount = 0;
        for (let i = pool.length - 1; i >= 0; i--) {
            const prob = this.problemDb.getProblemByKey(pool[i]);
            if (prob && this.hasZero(prob)) {
                poolZeroCount++;
                if (poolZeroCount > 1) {
                    pool.splice(i, 1);
                }
            }
        }

        // Save as current pool
        data.lastPoolProblems = [...data.currentPool];
        data.currentPool = pool;
        data.currentPoolIndex = 0;

        console.log(`[MasterySystem] Generated pool of ${pool.length} problems, frontier=${frontier}, band=${band}`);
        return pool;
    }

    /** Returns null for ordinary A–E sources. Advanced defense draws from familiar
     * facts without consuming any pending anchor, transfer or attack slot. */
    drawKnownAdvancedBlockKeys(count: number): string[] | null {
        const data = this.data;
        const selection = reconcilePracticeSelection(data, CoopSessionManager.getInstance().getFoxProgressForMastery(data));
        const practice = selection.mode === 'practice';
        const id = selection.mode === 'practice' ? selection.targetId : this.getFrontierSubAtom();
        if (!isAdvancedNode(id)) return null;

        const candidates = this.shuffle(knownAdvancedArithmetic(data, id, false, practice));
        const recent = recentPracticeNumbers(data);
        const keys: string[] = [];
        for (const problem of candidates) {
            if (keys.length >= count) break;
            const mask = practiceNumberMask(problem);
            if (practice && !canDrawPracticeNumbers(mask, recent)) continue;
            keys.push(problem.key);
            if (practice) rememberPracticeNumbers(recent, mask);
        }
        if (practice && data.practice) data.practice.recentNumberMasks = recent;
        return keys;
    }

    /** Draw from [review] pool (Fluent sub-atoms). Does NOT consume from main battle pool. */
    drawFromReviewPool(count: number): string[] {
        return this.selectReviewProblems('fluent', count, new Set());
    }

    /** Draw from [master] pool (Mastery sub-atoms). Does NOT consume from main battle pool. */
    drawFromMasterPool(count: number): string[] {
        return this.selectReviewProblems('mastery', count, new Set());
    }

    /**
     * Build a short, non-consuming preparation set at the player's current edge.
     * Retry and slow items come first, followed by frontier and consolidation work.
     */
    drawPreparationProblems(count: number): string[] {
        const targetCount = Math.max(0, Math.min(5, Math.round(count)));
        if (targetCount === 0) return [];
        const node = this.getFrontierSubAtom();
        if (isAdvancedNode(node)) return drawAdvancedKeys(this.data, node, targetCount);

        const data = this.data;
        const used = new Set<string>();
        const result: string[] = [];
        const add = (keys: string[]): void => {
            for (const key of keys) {
                if (result.length >= targetCount) break;
                if (used.has(key) || !this.isProblemKeyAllowed(key)) continue;
                used.add(key);
                result.push(key);
            }
        };

        add(data.retryPool.filter(key => this.isProblemKeyAllowed(key)).slice(0, 2));
        add(data.slowPool.filter(key => this.isProblemKeyAllowed(key)).slice(0, 2));

        // Selectors reserve candidates in their input set. Only add() commits a
        // choice here, otherwise every selected key looks like a duplicate.
        const frontier = this.getFrontierSubAtom();
        add(this.selectCurrentProblems(frontier, targetCount - result.length, new Set(used), []));
        add(this.selectImproveProblems(this.getCurrentBand(), targetCount - result.length, new Set(used)));
        add(this.selectReviewProblems('fluent', targetCount - result.length, new Set(used)));
        add(this.selectReviewProblems('mastery', targetCount - result.length, new Set(used)));

        return result.slice(0, targetCount);
    }

    /** Expose mastery RT threshold for block quick-bonus calculation.
     *  Scales per sub-atom difficulty when masteryKey is provided. */
    getMasteryRTThreshold(masteryKey?: string): number {
        const subAtomId = masteryKey?.split(':')[0];
        return getThresholdsForSubAtom(subAtomId).masteryRT;
    }

    /**
     * Draw next `count` problem keys from the current pool.
     * If pool is exhausted, generates a new one.
     */
    drawFromPool(count: number): string[] {
        const data = this.data;
        const node = this.getFrontierSubAtom();
        if (isAdvancedNode(node)) {
            const exam = this.pendingAdvancedCoopKeys(count);
            return [...exam, ...drawAdvancedKeys(data, advancedProgressTarget(data, node), count - exam.length)];
        }
        const result: string[] = [];

        // Saves created by older builds can still contain forms that are no
        // longer legal (comparison before the chapter or A3 missing-part).
        // Sanitize only the unconsumed tail so an update cannot surface one of
        // those stale entries before the next pool regeneration.
        const remainingPool = data.currentPool
            .slice(data.currentPoolIndex)
            .filter(key => this.isProblemKeyAllowed(key));
        if (remainingPool.length !== data.currentPool.length - data.currentPoolIndex) {
            data.currentPool = remainingPool;
            data.currentPoolIndex = 0;
        }

        for (let i = 0; i < count; i++) {
            if (data.currentPoolIndex >= data.currentPool.length || data.currentPool.length === 0) {
                this.generatePool();
            }
            if (data.currentPoolIndex < data.currentPool.length) {
                result.push(data.currentPool[data.currentPoolIndex]);
                data.currentPoolIndex++;
            }
        }

        return result;
    }

    /** Called after each fight to update fightsSinceSeen counters */
    recordFightEnd(): void {
        const data = this.data;
        data.fightCount++;

        for (const band of ALL_BANDS) {
            if (isLearningBandDeferred(data, band)) continue;
            for (const num of ALL_SUB_ATOM_NUMBERS) {
                const id = `${band}${num}` as SubAtomId;
                const sa = data.subAtoms[id];
                if (sa.state !== 'locked') {
                    sa.fightsSinceSeen++;
                }
            }
        }
    }

    /** Get speed bonus charges for a response time (fills the speed charge bar).
     *  Thresholds scale per sub-atom difficulty (extracted from masteryKey). */
    getSpeedBonus(responseTimeMs: number, masteryKey?: string): { charges: number; type: 'none' | 'swift' | 'lightning' } {
        const subAtomId = masteryKey?.split(':')[0];
        const thresholds = getThresholdsForSubAtom(subAtomId);

        if (responseTimeMs <= thresholds.lightningHitRT) {
            return { charges: 2, type: 'lightning' };
        } else if (responseTimeMs <= thresholds.swiftHitRT) {
            return { charges: 1, type: 'swift' };
        }
        return { charges: 0, type: 'none' };
    }

    // ========================================
    // Exam Problem Generation
    // ========================================

    /** Generate problem keys for a sub-atom exam (8 items) */
    generateSubAtomExamProblems(subAtomId: SubAtomId): string[] {
        const itemCount = EXAM_CONFIGS.sub_atom.itemCount;
        if (isAdvancedNode(subAtomId)) return drawAdvancedExamKeys(subAtomId, itemCount);
        if (!this.isComparisonChapterComplete() && (subAtomId === 'A1' || subAtomId === 'A2')) {
            return this.generateBalancedProblemKeys(subAtomId, itemCount, ['result_unknown', 'missing_part']);
        }
        if (subAtomId[1] === '3') {
            return this.generateBalancedProblemKeys(subAtomId, itemCount, ['result_unknown', 'compare_equation_vs_number']);
        }
        return this.generateBalancedProblemKeys(
            subAtomId,
            itemCount,
            ['result_unknown', 'missing_part', 'compare_equation_vs_number'],
        );
    }

    /** Generate a form-balanced fluency/mastery challenge of the requested length. */
    generateChallengeProblemKeys(subAtomId: SubAtomId, count: number, examType: ExamType = 'mastery_challenge'): string[] {
        if (isAdvancedNode(subAtomId)) return drawAdvancedExamKeys(subAtomId, count);
        // Fluency challenge: player is secure, hasn't seen compare_equation_vs_equation yet
        // Mastery challenge: player is fluent, all 4 forms available
        const desiredForms: ProblemForm[] = examType === 'fluency_challenge'
            ? ['result_unknown', 'missing_part', 'compare_equation_vs_number']
            : ALL_PROBLEM_FORMS;
        const forms = desiredForms.filter(form => this.isFormAllowed(subAtomId, form));
        return this.generateBalancedProblemKeys(subAtomId, count, forms);
    }

    /** Generate problem keys for band gate exam (12 items: 3 per sub-atom) */
    generateBandGateProblems(bandId: BandId): string[] {
        const plan = advancedExamPlan('band_gate', bandId);
        if (plan.length) return this.shuffle(plan.flatMap(q => drawAdvancedExamKeys(q.node, q.count)));
        const problems: string[] = [];
        for (const num of ALL_SUB_ATOM_NUMBERS) {
            const subAtomId = `${bandId}${num}` as SubAtomId;
            const forms = (['result_unknown', 'missing_part', 'compare_equation_vs_number'] as ProblemForm[])
                .filter(form => this.isFormAllowed(subAtomId, form));
            problems.push(...this.generateBalancedProblemKeys(subAtomId, 3, forms));
        }
        return this.shuffle(problems);
    }

    /** Generate a 14-item band mastery challenge with every sub-atom represented. */
    generateBandMasteryProblems(bandId: BandId): string[] {
        const plan = advancedExamPlan('band_mastery', bandId);
        if (plan.length) return this.shuffle(plan.flatMap(q => drawAdvancedExamKeys(q.node, q.count)));
        const problems: string[] = [];
        const perSubAtom = [4, 4, 3, 3];
        for (const [index, num] of ALL_SUB_ATOM_NUMBERS.entries()) {
            const subAtomId = `${bandId}${num}` as SubAtomId;
            const forms = ALL_PROBLEM_FORMS.filter(form => this.isFormAllowed(subAtomId, form));
            problems.push(...this.generateBalancedProblemKeys(subAtomId, perSubAtom[index], forms));
        }
        return this.shuffle(problems);
    }

    // ========================================
    // Available Exams for Guild
    // ========================================

    inspectRoute(data: MasteryData) {
        const inspector = new MasterySystem();
        inspector.activeData = structuredClone(data);
        const progress = inspector.getComparisonExamProgress() ?? inspector.getNextSubAtomExamProgress();
        return { progress, exams: inspector.getAvailableExams() };
    }

    /** Get all available exams for the Guild scene */
    getAvailableExamsForData(data: MasteryData): ReturnType<MasterySystem['getAvailableExams']> {
        // Use the exact admission rules on an inspection copy. Presentation must
        // never switch the active child or hydrate the live learning profile.
        const inspector = new MasterySystem();
        inspector.activeData = structuredClone(data);
        return inspector.getAvailableExams();
    }

    getAvailableExams(): Array<{ type: ExamType; targetId: MasteryTargetId; label: string }> {
        const exams: Array<{ type: ExamType; targetId: MasteryTargetId; label: string }> = [];

        if (this.getComparisonChapterState().status === 'exam_ready') {
            exams.push({
                type: 'comparison_chapter',
                targetId: 'comparison_symbols',
                label: 'Zkouška porovnávání',
            });
        }

        const { delayed } = trainingHistory(this.data);
        for (const type of ['fluency_challenge', 'mastery_challenge'] as const) {
            if (this.checkComparisonChallengeEligibility(type, delayed)) {
                exams.push({ type, targetId: 'comparison_symbols', label: type === 'fluency_challenge' ? 'Porovnávání: plynulost' : 'Porovnávání: mistrovství' });
            }
        }

        for (const band of ALL_BANDS) {
            for (const num of ALL_SUB_ATOM_NUMBERS) {
                const id = `${band}${num}` as SubAtomId;
                if (this.checkExamEligibility(id)) {
                    exams.push({ type: 'sub_atom', targetId: id, label: `Zkouška ${id}` });
                }
                if (this.checkFluencyEligibility(id, delayed)) {
                    exams.push({ type: 'fluency_challenge', targetId: id, label: `Plynulost ${id}` });
                }
                if (this.checkMasteryChallengeEligibility(id, delayed)) {
                    exams.push({ type: 'mastery_challenge', targetId: id, label: `Mistrovství ${id}` });
                }
            }

            if (this.getBandGateEligibility(band)) {
                exams.push({ type: 'band_gate', targetId: band, label: `Brána ${band}` });
            }
            if (this.checkBandMasteryEligibility(band)) {
                exams.push({ type: 'band_mastery', targetId: band, label: `Mistrovství pásma ${band}` });
            }
        }

        return exams;
    }

    /**
     * Co-op auto-promotion:
     * 1. Capture a baseline the first time a target becomes exam-eligible.
     * 2. Require an extra exam-sized buffer of in-scope attempts after that baseline.
     * 3. Auto-award the fixed co-op outcome when that buffer is strong enough.
     */
    applyCoopAutoPromotions(sessionOnly: boolean = false): Array<{ type: ExamType; targetId: MasteryTargetId }> {
        const promotions: Array<{ type: ExamType; targetId: MasteryTargetId }> = [];
        const candidates = this.getCoopAutoPromotionCandidates();
        const { delayed } = trainingHistory(this.data);

        for (const candidate of candidates) {
            // Keep a paused checkpoint, but never award E while D is still required.
            if (candidate.targetId !== 'comparison_symbols'
                && isLearningBandDeferred(this.data, candidate.targetId[0] as BandId)) continue;
            const key = this.getCoopAutoPromotionKey(candidate.type, candidate.targetId);
            const baseline = this.data.coopAutoPromotionBases[key];

            if (!this.isCoopAutoPromotionStageRelevant(candidate.type, candidate.targetId)) {
                delete this.data.coopAutoPromotionBases[key];
                continue;
            }

            if (baseline === undefined) {
                if (this.isCoopAutoPromotionEligible(candidate.type, candidate.targetId, delayed)) {
                    this.data.coopAutoPromotionBases[key] = this.data.globalSolveSequence;
                }
                continue;
            }

            if (!this.isCoopAutoPromotionReady(candidate.type, candidate.targetId, baseline, delayed)) {
                continue;
            }

            switch (candidate.type) {
                case 'comparison_chapter':
                    this.applyComparisonExamResult(EXAM_CONFIGS.comparison_chapter.silverThreshold || 0, 'silver', sessionOnly);
                    break;
                case 'sub_atom':
                    this.applyExamResult(candidate.targetId as SubAtomId, EXAM_CONFIGS.sub_atom.silverThreshold || 0, 'silver', sessionOnly);
                    break;
                case 'fluency_challenge':
                    this.applyFluencyResult(candidate.targetId as SubAtomId, EXAM_CONFIGS.fluency_challenge.passThreshold || 0, sessionOnly);
                    break;
                case 'mastery_challenge':
                    this.applyMasteryResult(candidate.targetId as SubAtomId, EXAM_CONFIGS.mastery_challenge.passThreshold || 0, sessionOnly);
                    break;
                case 'band_gate':
                    this.applyBandGateResult(candidate.targetId as BandId, EXAM_CONFIGS.band_gate.silverThreshold || 0, 'silver', sessionOnly);
                    break;
                case 'band_mastery':
                    this.applyBandMasteryResult(candidate.targetId as BandId, EXAM_CONFIGS.band_mastery.passThreshold || 0, sessionOnly);
                    break;
            }

            delete this.data.coopAutoPromotionBases[key];
            promotions.push(candidate);
        }

        return promotions;
    }

    // ========================================
    // Struggle Detection
    // ========================================

    /**
     * Check if the player is struggling at their current band.
     * Returns info about suggested drop band, or null if not struggling.
     *
     * Criteria (ALL must be true):
     * - Current band > A (can't drop below A)
     * - Frontier sub-atom getLast20Accuracy() < 0.50
     * - Frontier sub-atom successfulSolves >= 10 (enough data)
     * - fightCount - lastStruggleOfferFight >= 5 (prevent nagging)
     */
    checkPlayerStruggling(): { struggling: boolean; suggestedBand: BandId } | null {
        const currentBand = this.getCurrentBand();

        // Can't drop below A
        if (currentBand === 'A') return null;

        const data = this.data;
        const frontier = this.getFrontierSubAtom();
        const frontierState = data.subAtoms[frontier];

        // Need enough data to judge
        if (frontierState.successfulSolves < 10) return null;

        // Check accuracy
        const accuracy = this.getLast20Accuracy(frontier);
        if (accuracy >= 0.50) return null;

        // Prevent nagging (at least 5 fights since last offer)
        const lastOffer = data.lastStruggleOfferFight ?? 0;
        if (data.fightCount - lastOffer < 5) return null;

        // Player is struggling — suggest dropping to previous band
        const prevIndex = ALL_BANDS.indexOf(currentBand) - 1;
        const suggestedBand = ALL_BANDS[prevIndex];

        return { struggling: true, suggestedBand };
    }

    // ========================================
    // Private helpers
    // ========================================

    private getCoopAutoPromotionCandidates(): Array<{ type: ExamType; targetId: MasteryTargetId }> {
        const candidates: Array<{ type: ExamType; targetId: MasteryTargetId }> = [
            { type: 'comparison_chapter', targetId: 'comparison_symbols' },
            { type: 'fluency_challenge', targetId: 'comparison_symbols' },
            { type: 'mastery_challenge', targetId: 'comparison_symbols' },
        ];

        for (const band of ALL_BANDS) {
            for (const num of ALL_SUB_ATOM_NUMBERS) {
                const subAtomId = `${band}${num}` as SubAtomId;
                candidates.push({ type: 'sub_atom', targetId: subAtomId });
                candidates.push({ type: 'fluency_challenge', targetId: subAtomId });
                candidates.push({ type: 'mastery_challenge', targetId: subAtomId });
            }

            candidates.push({ type: 'band_gate', targetId: band });
            candidates.push({ type: 'band_mastery', targetId: band });
        }

        return candidates;
    }

    private getCoopAutoPromotionKey(type: ExamType, targetId: MasteryTargetId): string {
        return `${type}:${targetId}`;
    }

    private isCoopAutoPromotionEligible(type: ExamType, targetId: MasteryTargetId, delayed: Set<number>): boolean {
        if (targetId === 'comparison_symbols' && (type === 'fluency_challenge' || type === 'mastery_challenge')) return this.checkComparisonChallengeEligibility(type, delayed);
        switch (type) {
            case 'comparison_chapter':
                return this.getComparisonChapterState().status === 'exam_ready';
            case 'sub_atom':
                return this.checkExamEligibility(targetId as SubAtomId);
            case 'fluency_challenge':
                return this.checkFluencyEligibility(targetId as SubAtomId, delayed);
            case 'mastery_challenge':
                return this.checkMasteryChallengeEligibility(targetId as SubAtomId, delayed);
            case 'band_gate':
                return this.getBandGateEligibility(targetId as BandId);
            case 'band_mastery':
                return this.checkBandMasteryEligibility(targetId as BandId);
        }
    }

    private isCoopAutoPromotionStageRelevant(type: ExamType, targetId: MasteryTargetId): boolean {
        if (targetId === 'comparison_symbols' && (type === 'fluency_challenge' || type === 'mastery_challenge')) return this.comparisonChallengeRelevant(type);
        switch (type) {
            case 'comparison_chapter':
                return this.getComparisonChapterState().status === 'exam_ready';
            case 'sub_atom':
                return this.data.subAtoms[targetId as SubAtomId].state === 'training';
            case 'fluency_challenge':
                return this.data.subAtoms[targetId as SubAtomId].state === 'secure';
            case 'mastery_challenge':
                return this.data.subAtoms[targetId as SubAtomId].state === 'fluent';
            case 'band_gate':
                return this.data.bands[targetId as BandId].state === 'training';
            case 'band_mastery':
                return this.data.bands[targetId as BandId].state === 'fluent';
        }
    }

    private pendingAdvancedCoopKeys(count: number): string[] {
        // The active override is set only for a co-op participant. Historic checkpoints can survive into solo.
        if (!this.activeData) return [];
        const band = this.getCurrentBand();
        for (const type of ['band_gate', 'sub_atom', 'band_mastery', 'fluency_challenge', 'mastery_challenge'] as const) {
            for (const [key, baseline] of Object.entries(this.data.coopAutoPromotionBases)) {
                const [savedType, target] = key.split(':');
                if (savedType !== type || target[0] !== band || !this.isCoopAutoPromotionStageRelevant(type, target as MasteryTargetId)) continue;
                const plan = advancedExamPlan(type, target);
                if (plan.length) {
                    const evidence = advancedEvidence(this.data, target, baseline).filter(e => e.attempt.context.startsWith('battle'));
                    return drawAdvancedCoopKeys(plan, evidence, count);
                }
            }
        }
        return [];
    }

    private isCoopAutoPromotionReady(type: ExamType, targetId: MasteryTargetId, baseline: number, delayed: Set<number>): boolean {
        const config = EXAM_CONFIGS[type];
        if (targetId === 'comparison_symbols') {
            const buffer = (type === 'comparison_chapter' ? this.getComparisonChapterState().attempts : this.getComparisonChallengeAttempts())
                .filter(attempt => !attempt.exam && attempt.sequenceIndex > baseline)
                .slice(-config.itemCount);
            if (buffer.length < config.itemCount) return false;
            const correct = buffer.filter(attempt => attempt.correct && !attempt.assisted).length;
            const threshold = config.silverThreshold ?? config.passThreshold ?? config.bronzeThreshold ?? config.itemCount;
            const times = buffer.filter(a => a.correct && !delayed.has(a.sequenceIndex)).map(a => a.responseTimeMs);
            return correct >= threshold && times.length > 0 && this.median(times) <= COOP_AUTO_PROMOTION_RT_MS;
        }
        const plan = advancedExamPlan(type, targetId);
        if (plan.length) {
            const evidence = advancedEvidence(this.data, targetId, baseline).filter(e => e.attempt.context.startsWith('battle'));
            const buffer = advancedCoopWindow(plan, evidence);
            if (buffer.length !== config.itemCount) return false;
            const correct = buffer.filter(advancedIndependent);
            const times = correct.filter(e => !delayed.has(e.attempt.sequenceIndex)).map(e => e.attempt.responseTimeMs);
            const threshold = config.silverThreshold ?? config.passThreshold ?? config.itemCount;
            return correct.length >= threshold && times.length > 0 && times.every(t => t > 0 && Number.isFinite(t))
                && this.median(times) <= COOP_AUTO_PROMOTION_RT_MS
                && plan.every(q => [0, 1].every(group => correct.some(e => e.node === q.node && e.group === group)));
        }
        const buffer = this.getScopedAttemptsSince(type, targetId, baseline).slice(-config.itemCount);

        if (buffer.length < config.itemCount) {
            return false;
        }

        const correctCount = buffer.filter(entry => entry.attempt.correct).length;
        const correctThreshold = config.silverThreshold ?? config.passThreshold ?? config.bronzeThreshold ?? config.itemCount;
        if (correctCount < correctThreshold) {
            return false;
        }

        if (this.getScopedMedianRT(buffer, delayed) > COOP_AUTO_PROMOTION_RT_MS) {
            return false;
        }

        switch (type) {
            case 'sub_atom':
                return this.getDistinctCorrectForms(buffer) >= 2;
            case 'comparison_chapter':
                return false; // This exam only has the comparison_symbols target, handled above.
            case 'fluency_challenge':
                return this.getScopedFormsWithAccuracy(buffer, 0.80) >= 2;
            case 'mastery_challenge':
                return this.getScopedFormsWithAccuracy(buffer, 0.90) >= 2;
            case 'band_gate':
            case 'band_mastery':
                return true;
        }
    }

    private getScopedAttemptsSince(type: ExamType, targetId: MasteryTargetId, baseline: number): ScopedMasteryAttempt[] {
        const attempts: ScopedMasteryAttempt[] = [];

        for (const record of Object.values(this.data.problemRecords)) {
            const inScope = type === 'band_gate' || type === 'band_mastery'
                ? record.subAtomId[0] === targetId
                : record.subAtomId === targetId;

            if (!inScope) continue;

            for (const attempt of record.attempts) {
                if (attempt.sequenceIndex > baseline) {
                    attempts.push({
                        attempt,
                        subAtomId: record.subAtomId,
                        form: record.form,
                    });
                }
            }
        }

        attempts.sort((a, b) => a.attempt.sequenceIndex - b.attempt.sequenceIndex);
        return attempts;
    }

    private getScopedMedianRT(attempts: ScopedMasteryAttempt[], delayed: Set<number>): number {
        const correctTimes = this.responseTimes(attempts.map(entry => entry.attempt), delayed);

        if (correctTimes.length === 0) return Infinity;
        return this.median(correctTimes);
    }

    private getDistinctCorrectForms(attempts: ScopedMasteryAttempt[]): number {
        return new Set(
            attempts
                .filter(entry => entry.attempt.correct)
                .map(entry => entry.form)
        ).size;
    }

    private getScopedFormsWithAccuracy(attempts: ScopedMasteryAttempt[], threshold: number): number {
        let count = 0;

        for (const form of ALL_PROBLEM_FORMS) {
            const formAttempts = attempts.filter(entry => entry.form === form);
            if (formAttempts.length === 0) continue;

            const correct = formAttempts.filter(entry => entry.attempt.correct).length;
            if ((correct / formAttempts.length) >= threshold) {
                count++;
            }
        }

        return count;
    }

    /** Check transitions that can happen automatically (without exams) */
    private checkAutomaticTransitions(subAtomId: SubAtomId): void {
        // Band state transitions based on sub-atom states
        const bandId = subAtomId[0] as BandId;
        this.checkBandFluency(bandId);
    }

    /** Check if band should become Fluent (3 of 4 sub-atoms Fluent+) */
    private checkBandFluency(bandId: BandId): void {
        const band = this.data.bands[bandId];
        if (band.state !== 'secure') return;

        let fluentCount = 0;
        for (const num of ALL_SUB_ATOM_NUMBERS) {
            const id = `${bandId}${num}` as SubAtomId;
            const state = this.data.subAtoms[id].state;
            if (state === 'fluent' || state === 'mastery') fluentCount++;
        }

        if (fluentCount >= 3) {
            band.state = 'fluent';
        }
    }

    /** Called when a sub-atom changes state — may unlock next sub-atom */
    private onSubAtomStateChange(subAtomId: SubAtomId): void {
        const bandId = subAtomId[0] as BandId;
        const num = parseInt(subAtomId[1]) as SubAtomNumber;

        // Unlock next sub-atom if this one became Secure+
        const sa = this.data.subAtoms[subAtomId];
        if (sa.state === 'secure' || sa.state === 'fluent' || sa.state === 'mastery') {
            if (subAtomId === 'A2' && !this.isComparisonChapterComplete()) {
                const chapter = this.getComparisonChapterState();
                if (chapter.status === 'locked') chapter.status = 'training';
                this.checkBandFluency(bandId);
                return;
            }
            const nextNum = (num + 1) as SubAtomNumber;
            if (nextNum <= 4) {
                const nextId = `${bandId}${nextNum}` as SubAtomId;
                if (this.data.subAtoms[nextId].state === 'locked') {
                    this.data.subAtoms[nextId].state = 'training';
                }
            }
        }

        // Check band-level transitions
        this.checkBandFluency(bandId);
    }

    private unlockA3AfterComparison(): void {
        const a2 = this.data.subAtoms.A2;
        const a2Ready = a2.state === 'secure' || a2.state === 'fluent' || a2.state === 'mastery';
        if (a2Ready && this.data.subAtoms.A3.state === 'locked') {
            this.data.subAtoms.A3.state = 'training';
        }
    }

    /** Called when a band changes state — may unlock next band */
    private onBandStateChange(bandId: BandId): void {
        if (this.data.requiredBand === bandId) {
            delete this.data.requiredBand;
            this.data.currentPool = [];
            this.data.currentPoolIndex = 0;
            this.data.lastPoolProblems = [];
        }
        ensureAdvancedLearningBands(this.data);
        const bandIndex = ALL_BANDS.indexOf(bandId);
        if (bandIndex < ALL_BANDS.length - 1) {
            const nextBand = ALL_BANDS[bandIndex + 1];
            const nextBandState = this.data.bands[nextBand];
            if (nextBandState.state === 'locked') {
                nextBandState.state = 'training';
                // Unlock first sub-atom
                const firstSubAtom = `${nextBand}1` as SubAtomId;
                if (this.data.subAtoms[firstSubAtom].state === 'locked') {
                    this.data.subAtoms[firstSubAtom].state = 'training';
                }
            }
        }
    }

    /** Update player level based on mastery progress */
    updatePlayerLevel(): void {
        const player = this.gameState.getPlayer();
        player.level = this.getPlayerLevel();
    }

    /** Select [current] problems from frontier sub-atom */
    private selectCurrentProblems(
        subAtomId: SubAtomId,
        count: number,
        used: Set<string>,
        lastPool: string[]
    ): string[] {
        const sa = this.data.subAtoms[subAtomId];
        const phase = this.getPhase(sa);
        const weights = FORM_WEIGHTS[phase];

        // Build weighted form selection
        const result: string[] = [];
        let zeroCount = 0; // Max 1 problem with 0

        const allProblems = this.problemDb.getAllProblems(subAtomId);
        if (allProblems.length === 0) return result;

        // Sort by form weight (highest first) then by RT (highest first)
        const { delayed } = trainingHistory(this.data);
        const candidates = allProblems
            .filter(p => this.isProblemAllowed(p) && !used.has(p.key) && !lastPool.includes(p.key))
            .map(p => ({
                problem: p,
                weight: weights[p.form],
                avgRT: this.getAverageRT(p.key, delayed),
            }))
            .filter(c => c.weight > 0);

        // Select 2 with highest average RT first
        candidates.sort((a, b) => b.avgRT - a.avgRT);
        const highRT = candidates.slice(0, 2);
        for (const c of highRT) {
            if (result.length >= count) break;
            if (this.hasZero(c.problem) && zeroCount >= 1) continue;
            if (this.hasZero(c.problem)) zeroCount++;
            result.push(c.problem.key);
            used.add(c.problem.key);
        }

        // Fill rest weighted by form
        const remaining = candidates.filter(c => !used.has(c.problem.key));
        this.shuffle(remaining);

        // Weighted selection
        for (const c of remaining) {
            if (result.length >= count) break;
            if (this.hasZero(c.problem) && zeroCount >= 1) continue;
            if (this.hasZero(c.problem)) zeroCount++;
            // Weighted probability check
            if (Math.random() * 100 < c.weight) {
                result.push(c.problem.key);
                used.add(c.problem.key);
            }
        }

        // If still not enough, just fill from remaining
        for (const c of remaining) {
            if (result.length >= count) break;
            if (used.has(c.problem.key)) continue;
            if (this.hasZero(c.problem) && zeroCount >= 1) continue;
            if (this.hasZero(c.problem)) zeroCount++;
            result.push(c.problem.key);
            used.add(c.problem.key);
        }

        return result;
    }

    /** Select [improve] problems from Secure-not-Fluent sub-atoms */
    private selectImproveProblems(band: BandId, count: number, used: Set<string>): string[] {
        const result: string[] = [];
        const subAtoms: SubAtomId[] = [];

        // Find Secure-not-Fluent sub-atoms in this band
        for (const num of ALL_SUB_ATOM_NUMBERS) {
            const id = `${band}${num}` as SubAtomId;
            if (this.data.subAtoms[id].state === 'secure') {
                subAtoms.push(id);
            }
        }

        if (subAtoms.length === 0) return result;

        // Alternate between sub-atoms, ordered by avg RT (highest first)
        const { delayed } = trainingHistory(this.data);
        let saIndex = 0;
        for (let i = 0; i < count * 3 && result.length < count; i++) {
            const saId = subAtoms[saIndex % subAtoms.length];
            const problems = this.problemDb.getAllProblems(saId)
                .filter(p => this.isProblemAllowed(p) && !used.has(p.key))
                .sort((a, b) => this.getAverageRT(b.key, delayed) - this.getAverageRT(a.key, delayed));

            if (problems.length > 0) {
                // Never-seen first, then highest RT
                const neverSeen = problems.find(p => !this.data.problemRecords[p.key]);
                const pick = neverSeen || problems[0];
                result.push(pick.key);
                used.add(pick.key);
            }
            saIndex++;
        }

        return result;
    }

    /** Select [review] or [master] problems from sub-atoms with given state */
    private selectReviewProblems(state: 'fluent' | 'mastery', count: number, used: Set<string>): string[] {
        const result: string[] = [];
        const { delayed } = trainingHistory(this.data);

        for (const band of [this.getCurrentBand()]) {
            for (const num of ALL_SUB_ATOM_NUMBERS) {
                if (result.length >= count) break;
                const id = `${band}${num}` as SubAtomId;
                if (this.data.subAtoms[id].state !== state) continue;

                const problems = this.problemDb.getAllProblems(id)
                    .filter(p => this.isProblemAllowed(p) && !used.has(p.key))
                    .sort((a, b) => this.getAverageRT(b.key, delayed) - this.getAverageRT(a.key, delayed));

                // Never-seen first, then highest RT
                const neverSeen = problems.find(p => !this.data.problemRecords[p.key]);
                const pick = neverSeen || problems[0];
                if (pick) {
                    result.push(pick.key);
                    used.add(pick.key);
                }
            }
        }

        return result;
    }

    private generateBalancedProblemKeys(subAtomId: SubAtomId, count: number, forms: ProblemForm[]): string[] {
        // Some modules have no questions for a permitted form, or fewer than
        // its nominal share. Deal from the remaining real pools instead of
        // returning an incomplete trial that immediately sends the child back.
        const pools = forms.filter(form => this.isFormAllowed(subAtomId, form)).map(form =>
            this.shuffle(this.problemDb.getProblemsForForm(subAtomId, form)
                .filter(problem => this.isProblemAllowed(problem) && !this.hasZero(problem))));
        const problems: string[] = [];
        while (problems.length < count && pools.some(pool => pool.length > 0)) {
            for (const pool of pools) {
                if (problems.length >= count) break;
                const problem = pool.pop();
                if (problem) problems.push(problem.key);
            }
        }
        return this.shuffle(problems);
    }

    private isFormAllowed(subAtomId: SubAtomId, form: ProblemForm): boolean {
        if (!isAdvancedNode(subAtomId) && subAtomId[1] === '3' && form === 'missing_part') return false;
        if (!this.isComparisonChapterComplete() && form.startsWith('compare_')) return false;
        return true;
    }

    private isProblemAllowed(problem: ProblemDefinition): boolean {
        return this.isSubAtomAvailable(problem.subAtomId) && this.isFormAllowed(problem.subAtomId, problem.form);
    }

    private isSubAtomAvailable(subAtomId: SubAtomId): boolean {
        const state = this.data.subAtoms[subAtomId]?.state;
        return state !== undefined && state !== 'locked'
            && !isLearningBandDeferred(this.data, subAtomId[0] as BandId)
            && !(subAtomId[0] === 'A' && Number(subAtomId[1]) > 2 && !this.isComparisonChapterComplete());
    }

    private isProblemKeyAllowed(key: string): boolean {
        const problem = this.problemDb.getProblemByKey(key);
        return problem !== undefined && problem.bandId === this.getCurrentBand() && this.isProblemAllowed(problem);
    }

    private isDeferredProblemKey(key: string): boolean {
        const problem = this.problemDb.getProblemByKey(key);
        return problem !== undefined && isLearningBandDeferred(this.data, problem.bandId);
    }

    private assertLearningBandActive(band: BandId): void {
        if (isLearningBandDeferred(this.data, band)) throw new Error('Finish the required learning band first.');
    }

    /** Determine phase for form weight selection */
    private getPhase(sa: SubAtomState): string {
        if (sa.state === 'training') {
            return sa.successfulSolves < 10 ? 'T1' : 'T2';
        }
        if (sa.state === 'secure') return 'S';
        return 'FM'; // fluent or mastery
    }

    /** Check if a problem contains 0 as any operand or has a zero answer */
    private hasZero(p: ProblemDefinition): boolean {
        const answerIsZero = (p.form === 'result_unknown' || p.form === 'missing_part') && p.answer === 0;
        return p.operand1 === 0 || p.operand2 === 0 || p.operand3 === 0 || p.operand4 === 0 || answerIsZero;
    }

    /** Get recent first-attempt entries for a sub-atom (most recent first) */
    private getRecentFirstAttempts(subAtomId: SubAtomId, count: number): MasteryAttempt[] {
        const allAttempts: MasteryAttempt[] = [];
        for (const record of Object.values(this.data.problemRecords)) {
            if (record.subAtomId === subAtomId && record.attempts.length > 0) {
                // First attempt for each problem appearance = the attempt itself
                // (we track all attempts, but for stats we use the first per solve)
                allAttempts.push(...record.attempts);
            }
        }
        // Sort by sequenceIndex descending and take last N
        allAttempts.sort((a, b) => b.sequenceIndex - a.sequenceIndex);
        return allAttempts.slice(0, count);
    }

    /** Get recent first-attempt entries for a specific form */
    private getRecentFirstAttemptsForForm(subAtomId: SubAtomId, form: ProblemForm, count: number): MasteryAttempt[] {
        const allAttempts: MasteryAttempt[] = [];
        for (const record of Object.values(this.data.problemRecords)) {
            if (record.subAtomId === subAtomId && record.form === form && record.attempts.length > 0) {
                allAttempts.push(...record.attempts);
            }
        }
        allAttempts.sort((a, b) => b.sequenceIndex - a.sequenceIndex);
        return allAttempts.slice(0, count);
    }

    /** Compute exam tier from correct count */
    private computeTier(correctCount: number, config: ExamConfig): TrialTier {
        if (config.goldThreshold && correctCount >= config.goldThreshold) return 'gold';
        if (config.silverThreshold && correctCount >= config.silverThreshold) return 'silver';
        if (config.bronzeThreshold && correctCount >= config.bronzeThreshold) return 'bronze';
        return 'none';
    }

    private tierRank(tier: TrialTier): number {
        switch (tier) {
            case 'none': return 0;
            case 'bronze': return 1;
            case 'silver': return 2;
            case 'gold': return 3;
        }
    }

    private median(values: number[]): number {
        if (values.length === 0) return 0;
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }

    private shuffle<T>(arr: T[]): T[] {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }
}
