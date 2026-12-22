import tuning from '../data/personal-bonuses.json';
import { ProblemDatabase } from './ProblemDatabase';
import type { MasteryData, MathProblem, PlayerState, PracticeTargetId } from '../types';
import { TrainingTiming, trainingHistory, timingGroup, validReferenceTime as timed, type TimingWindows } from './TrainingTiming';
import { getPracticeSelection } from './PracticeProgress';
import { catacombTimedAttempts, medianCatacombTime } from './CatacombTiming';
import { CATACOMB_STAGES, catacombProgress, nextCatacombStage, type CatacombStageProgress } from './CatacombProgress';

export const PERSONAL_BONUS_CONFIG = tuning;
export interface BattleAnswerEvidence {
    problem: MathProblem;
    correct: boolean;
    responseTimeMs: number;
    assisted: boolean;
    defense: boolean;
}
export interface PersonalAnswerBonus {
    damage: number;
    baselineMs: number | null;
    quick: boolean;
}
export interface PracticeImprovementReward {
    mana: number;
    /** Battle-local evidence, also available before a historical pace exists. */
    independentAnswers?: number;
    /** The shared qualification, including clock validity; presentation never re-derives it. */
    improved?: boolean;
    targetId?: PracticeTargetId;
    measuredAnswers: number;
    accuracy: number;
    /** Weighted by each task's own frozen reference, not by the difficulty mix. */
    improvement: number | null;
}

export interface PracticeSpeedSnapshot {
    readonly medianMs: number | null;
    readonly milestoneMs: number | null;
    readonly targetMs: number;
    readonly door: 'locked' | 'open' | 'complete';
    /** Older checkpoints stored raw time and did not record condition-by-condition evidence. */
    readonly milestone?: CatacombStageProgress;
    /** Base pace in milliseconds per ordinary task, not raw elapsed time across mixed tasks. */
    readonly clock?: 'normalized';
}

type PracticePaceSnapshot = PracticeSpeedSnapshot & { readonly milestone: CatacombStageProgress; readonly clock: 'normalized' };

export interface PracticeVictoryResult extends PracticeImprovementReward {
    readonly journey?: { readonly targetId: PracticeTargetId; readonly before?: PracticePaceSnapshot;
        readonly after: PracticePaceSnapshot };
}

export function practiceSpeedSnapshot(data: MasteryData, player: Pick<PlayerState, 'catacombFoxJourney'>, target: PracticeTargetId,
    history = trainingHistory(data)): PracticePaceSnapshot {
    const milestone = nextCatacombStage(catacombProgress(data, player, target, history));
    // Personal pace includes slower children. The door uses the actual trial's stricter evidence.
    const times = catacombTimedAttempts(data, target, tuning.maximumReferenceTimeMs, history).slice(-20)
        .filter(a => a.correct && !a.assisted).map(a => a.normalizedTimeMs);
    return {
        medianMs: medianCatacombTime(times), clock: 'normalized', milestone,
        milestoneMs: milestone.speedMs, targetMs: milestone.targetMs,
        door: milestone.completed ? 'complete' : milestone.ready ? 'open' : 'locked',
    };
}

export interface PersonalBattleBonusCheckpoint {
    version: 1;
    baselines: Array<[string, number]>;
    /** Optional for battles saved before per-form delay detection. */
    timingWindows?: TimingWindows;
    practiceTarget?: PracticeTargetId;
    practiceBefore?: PracticeSpeedSnapshot;
    answers: number;
    independentCorrect: number;
    independentAnswers?: number;
    ratios: number[];
    invalidTiming: boolean;
    claimed: boolean;
}

function groupForProblem(problem: MathProblem): string | null {
    if (problem.comparisonMeta) {
        if (problem.comparisonMeta.exam || problem.comparisonMeta.diagnosticMode) return null;
        return `comparison:${problem.comparisonMeta.stage}`;
    }
    if (!problem.masteryKey) return null;
    // The catalog stores the form used by learning history. Serialized keys
    // can end in a short alias (compare_eq_num, compare_eq_eq).
    const definition = ProblemDatabase.getInstance().getProblemByKey(problem.masteryKey);
    if (definition) return definition.subAtomId + ':' + definition.form;
    // Older problems can outlive their catalog entry.
    return timingGroup(problem.masteryKey);
}

function restoreBefore(before: PracticeSpeedSnapshot | undefined, target: PracticeTargetId | undefined): PracticePaceSnapshot | undefined {
    if (!before || !target || !timed(before.targetMs) || (before.medianMs !== null && !timed(before.medianMs))
        || (before.milestoneMs !== null && !timed(before.milestoneMs)) || !['locked', 'open', 'complete'].includes(before.door)) return undefined;
    const milestone = before.milestone;
    // Raw legacy measurements cannot be compared to weighted pace or reconstructed from today's history.
    const validDetail = before.clock === 'normalized' && milestone && CATACOMB_STAGES.includes(milestone.stage)
        && milestone.readiness?.targetId === target && Array.isArray(milestone.readiness.requirements)
        && milestone.readiness.requirements.length === 3
        && Array.isArray(milestone.readiness.missing)
        && milestone.speedMs === before.milestoneMs && milestone.targetMs === before.targetMs;
    return validDetail ? structuredClone({ ...before, milestone, clock: 'normalized' }) : undefined;
}

/** One child, one fight. Snapshot before generating tasks or recording this fight's answers. */
export class PersonalBattleBonuses {
    private readonly baselines: Map<string, number>;
    private timing: TrainingTiming;
    private practiceTarget?: PracticeTargetId;
    private practiceBefore?: PracticePaceSnapshot;
    private answers = 0;
    private independentCorrect = 0;
    private independentAnswers = 0;
    private ratios: number[] = [];
    private invalidTiming = false;
    private claimed = false;

    constructor(data: MasteryData, player: Pick<PlayerState, 'catacombFoxJourney'> = {}, phase: 'start' | 'resume' = 'start') {
        // BattleScene resolves the next target once, before freezing the bonus baseline.
        // A saved or already-started activity must use its recorded target.
        const selection = data.practice?.mode === 'practice' && data.practice.targetId
            ? { mode: 'practice' as const, targetId: data.practice.targetId } : getPracticeSelection(data, player);
        const history = trainingHistory(data);
        if (selection.mode === 'practice') {
            this.practiceTarget = selection.targetId;
            if (phase === 'start') this.practiceBefore = practiceSpeedSnapshot(data, player, selection.targetId, history);
        }
        this.timing = history.timing;
        // Only the delay detector advances during play. The comparison for this battle stays fixed.
        this.baselines = this.timing.baselines();
    }

    exportCheckpoint(): PersonalBattleBonusCheckpoint {
        return { version: 1, baselines: Array.from(this.baselines), timingWindows: this.timing.snapshot(), practiceTarget: this.practiceTarget,
            practiceBefore: this.practiceBefore && structuredClone(this.practiceBefore),
            answers: this.answers, independentCorrect: this.independentCorrect, independentAnswers: this.independentAnswers, ratios: [...this.ratios],
            invalidTiming: this.invalidTiming, claimed: this.claimed };
    }

    /** Keep the original battle's reference, even if learning history advanced before reload. */
    restoreCheckpoint(value: PersonalBattleBonusCheckpoint): boolean {
        if (value?.version !== 1 || !Array.isArray(value.baselines)
            || !value.baselines.every(entry => Array.isArray(entry) && entry.length === 2
                && typeof entry[0] === 'string' && entry[0].length > 0 && timed(entry[1]))
            || new Set(value.baselines.map(entry => entry[0])).size !== value.baselines.length
            || (value.practiceTarget !== undefined && value.practiceTarget !== 'comparison_symbols'
                && !/^[A-H][1-4]$/.test(value.practiceTarget))
            || !Number.isInteger(value.answers) || value.answers < 0
            || !Number.isInteger(value.independentCorrect) || value.independentCorrect < 0
            || value.independentCorrect > value.answers || !Array.isArray(value.ratios)
            || value.ratios.length > value.independentCorrect || !value.ratios.every(ratio => Number.isFinite(ratio) && ratio > 0)
            || (value.independentAnswers !== undefined && (!Number.isInteger(value.independentAnswers) || value.independentAnswers < 0))
            || typeof value.invalidTiming !== 'boolean' || typeof value.claimed !== 'boolean') return false;
        const timing = value.timingWindows === undefined ? this.timing : TrainingTiming.restore(value.timingWindows);
        if (!timing) return false;
        this.timing = timing;
        this.baselines.clear();
        value.baselines.forEach(([group, time]) => this.baselines.set(group, time));
        this.practiceTarget = value.practiceTarget;
        this.practiceBefore = restoreBefore(value.practiceBefore, value.practiceTarget);
        this.answers = value.answers; this.independentCorrect = value.independentCorrect;
        this.independentAnswers = value.independentAnswers ?? 0;
        this.ratios = [...value.ratios]; this.invalidTiming = value.invalidTiming; this.claimed = value.claimed;
        return true;
    }

    /** Called once by MathBoard's first-answer gate, including wrong and shield answers. */
    answer(evidence: BattleAnswerEvidence): PersonalAnswerBonus {
        const { problem, correct, responseTimeMs, assisted, defense } = evidence;
        const group = groupForProblem(problem);
        const baselineMs = group ? this.baselines.get(group) ?? null : null;
        const independent = correct && !assisted;
        if (group && independent) this.independentAnswers++;
        const delayed = group !== null && this.timing.record(group, responseTimeMs, independent);
        const measured = independent && !delayed && timed(responseTimeMs) && baselineMs !== null;
        const quick = measured && responseTimeMs < baselineMs;
        const target = problem.comparisonMeta ? 'comparison_symbols' : problem.masteryKey?.split(':')[0];
        if (group && this.practiceTarget && target === this.practiceTarget) {
            this.answers++;
            if (independent) this.independentCorrect++;
            // Delays still count towards accuracy. An invalid clock invalidates the reward.
            if (!Number.isFinite(responseTimeMs) || responseTimeMs <= 0) this.invalidTiming = true;
            else if (measured) this.ratios.push(responseTimeMs / baselineMs);
        }
        return { damage: quick && !defense ? tuning.quickAttackDamage : 0, baselineMs, quick };
    }

    summary(won: boolean): PracticeImprovementReward {
        const accuracy = this.answers ? this.independentCorrect / this.answers : 0;
        const improvement = this.ratios.length
            ? 1 - this.ratios.reduce((sum, ratio) => sum + ratio, 0) / this.ratios.length : null;
        const earned = won && this.practiceTarget && !this.invalidTiming
            && this.ratios.length >= tuning.minimumPracticeAnswers
            && accuracy >= tuning.minimumPracticeAccuracy
            && improvement !== null && improvement + Number.EPSILON >= tuning.minimumImprovement;
        return { mana: earned ? tuning.practiceMana : 0, improved: !!earned, independentAnswers: this.independentAnswers, targetId: this.practiceTarget,
            measuredAnswers: this.ratios.length, accuracy, improvement };
    }

    /** Freeze the result after the owner's final mastery updates. Rendering it has no side effects. */
    victoryResult(reward: PracticeImprovementReward, data: MasteryData, player: Pick<PlayerState, 'catacombFoxJourney'>): PracticeVictoryResult {
        if (!this.practiceTarget) return reward;
        return { ...reward, journey: { targetId: this.practiceTarget, before: this.practiceBefore && structuredClone(this.practiceBefore),
            after: practiceSpeedSnapshot(data, player, this.practiceTarget) } };
    }

    /** Receipt and mana are saved in the same player snapshot by the caller. */
    claim(player: PlayerState, battleId: string, won: boolean, addMana: (amount: number) => void): PracticeImprovementReward {
        const result = this.summary(won);
        if (this.claimed || player.lastPracticeManaBattleId === battleId) return { ...result, mana: 0 };
        this.claimed = true;
        if (result.mana > 0) {
            player.lastPracticeManaBattleId = battleId;
            addMana(result.mana);
        }
        return result;
    }
}
