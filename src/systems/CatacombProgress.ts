import type { MasteryData, MasteryState, MathProblem, PlayerState, PracticeTargetId } from '../types';
import type { FoxRuneTier } from '../types/foxAbilities';
import tuning from '../data/fox-speed-levels.json';
import { trainingHistory } from './TrainingTiming';
import { earnedEntry, getCatacombReadiness, getOpenPracticeTargets, getPracticeTargetState, type CatacombChallenge } from './CatacombEvidence';
import { catacombBatchGoal, foxSpeedTarget, getCatacombBatchRules,
    type CatacombBatchAnswer, type CatacombBatchRules, type FoxSpeedStage } from './CatacombBatch';
import { catacombDefinitionWeight, catacombEvidenceTimeMs, catacombProblemWeight, catacombRecordedAttempts, medianCatacombTime } from './CatacombTiming';
import { CATACOMB_ENTRY_ACCURACY, accuracyRequirement, entryReadiness, minimumRequirement, speedRequirement,
    type CatacombEntryReadiness } from './CatacombRequirements';
import { awardFoxRune, getFoxJourney } from './FoxAbilitySystem';
import { ProblemDatabase } from './ProblemDatabase';

export const FOX_SPEED_LEVELS = tuning;
export { foxSpeedTarget, type FoxSpeedStage } from './CatacombBatch';
export type CatacombStage = CatacombChallenge | FoxSpeedStage;
export type LearningStage = MasteryState | FoxSpeedStage;
export const CATACOMB_STAGES: readonly CatacombStage[] = ['fluency_challenge', 'mastery_challenge', 'grandmaster', 'legend'];
export const CATACOMB_STAGE_LABELS: Record<CatacombStage, string> = {
    fluency_challenge: 'Plynulost', mastery_challenge: 'Mistrovství',
    grandmaster: tuning.grandmaster.label, legend: tuning.legend.label,
};
type FoxPlayer = Pick<PlayerState, 'catacombFoxJourney'>;
export interface CatacombStageProgress {
    readonly stage: CatacombStage; readonly completed: boolean; readonly ready: boolean;
    /** Progress of the least fulfilled requirement, used to sort trials. */
    readonly readinessPercent: number;
    readonly speedMs: number | null; readonly targetMs: number;
    readonly lock: 'exam' | 'previous' | 'practice' | null;
    readonly readiness: CatacombEntryReadiness;
}

/** The milestone shown when a child opens a module for the first time. */
export function nextCatacombStage(stages: CatacombStageProgress[]): CatacombStageProgress {
    return stages.find(stage => stage.ready) ?? stages.find(stage => !stage.completed) ?? stages[stages.length - 1];
}

export function learningStage(state: MasteryState, player: FoxPlayer, target: PracticeTargetId): LearningStage {
    const tier = getFoxJourney(player).tiers[target];
    return tier === 2 ? 'legend' : tier === 1 ? 'grandmaster' : state;
}

/** Read-only, shared by the door, learning map, trial admission and reward validation. */
export function catacombProgress(data: MasteryData, player: FoxPlayer, target: PracticeTargetId,
    history = trainingHistory(data)): CatacombStageProgress[] {
    const state = getPracticeTargetState(data, target);
    const tier = getFoxJourney(player).tiers[target] ?? 0;
    const open = getOpenPracticeTargets(data).includes(target);
    const current = catacombRecordedAttempts(data, target, history).slice(-tuning.evidence.recentAttempts);
    const independent = current.filter(attempt => attempt.correct && !attempt.assisted);
    const pace = medianCatacombTime(independent.flatMap(attempt => catacombEvidenceTimeMs(attempt) ?? []));
    return CATACOMB_STAGES.map(stage => {
        if (stage === 'fluency_challenge' || stage === 'mastery_challenge') {
            return stageProgress(stage, getCatacombReadiness(data, target, stage, history.delayed));
        }
        const rank = tuning[stage].runeTier;
        const completed = tier >= rank;
        const prerequisite = minimumRequirement(state === 'training' || state === 'locked' ? 'exam'
            : !open ? 'module' : 'previous-stage', Number(open && state === 'mastery' && (rank === 1 || tier >= 1)), 1);
        const targetMs = foxSpeedTarget(target, stage);
        const accuracy = accuracyRequirement(independent.length, current.length, CATACOMB_ENTRY_ACCURACY[stage]);
        return stageProgress(stage, earnedEntry(data, stage, entryReadiness({ targetId: target, completed, prerequisite,
            speed: speedRequirement(pace, targetMs), accuracy }), (data.openedCatacombSpeed?.[target] ?? 0) >= rank));
    });
}

function stageProgress(stage: CatacombStage, readiness: CatacombEntryReadiness): CatacombStageProgress {
    const { completed, ready, speed, percentage, prerequisite } = readiness;
    return { stage, completed, ready, readiness, speedMs: speed.value, targetMs: speed.target, readinessPercent: percentage,
        lock: completed || ready ? null : !prerequisite.met && prerequisite.id === 'exam' ? 'exam'
            : !prerequisite.met && prerequisite.id === 'previous-stage' ? 'previous' : 'practice' };
}

/** Run at evidence changes and activity boundaries, never when inspecting a profile. */
export function rememberCatacombEntries(data: MasteryData, player: FoxPlayer,
    targets: PracticeTargetId[] = getOpenPracticeTargets(data), history = trainingHistory(data)): void {
    for (const id of targets) {
        const stages = catacombProgress(data, player, id, history);
        const previous = data.catacombEntries?.[id];
        const unlocked = stages.find(s => s.ready && !s.completed);
        if (unlocked && previous?.stage !== unlocked.stage) {
            (data.catacombEntries ??= {})[id] = { stage: unlocked.stage, earnedAt: Date.now(), readiness: unlocked.readiness };
        } else if (previous && stages.some(s => s.stage === previous.stage && s.completed)) {
            delete data.catacombEntries![id];
        }
    }
}

export type FoxTrialAnswer = CatacombBatchAnswer;
export interface FoxTrialAdmission {
    readonly data: MasteryData; readonly player: FoxPlayer; readonly target: PracticeTargetId;
    readonly stage: FoxSpeedStage; readonly targetMs: number; readonly budgetMs: number; readonly evidenceId: string;
    readonly rules: CatacombBatchRules; readonly questionKeys: readonly string[]; readonly firstEntry: boolean;
}

const admittedTrials = new WeakSet<FoxTrialAdmission>();

function isSpeedTrialQuestion(problem: MathProblem | undefined, target: PracticeTargetId): boolean {
    if (!problem) return false;
    if (target === 'comparison_symbols') {
        const meta = problem.comparisonMeta;
        return !!meta && meta.chapterId === target && meta.exam === true && !problem.masteryKey
            && problem.problemType === 'comparison' && problem.id.startsWith(`comparison_${meta.stage}_`)
            && problem.answer === (meta.leftValue === meta.rightValue ? 1 : meta.leftValue < meta.rightValue ? 0 : 2);
    }
    if (!problem.masteryKey || problem.comparisonMeta) return false;
    const def = ProblemDatabase.getInstance().getProblemByKey(problem.masteryKey);
    return !!def && def.subAtomId === target && (!def.advanced || def.advanced.role === 'target')
        && def.answer === problem.answer && catacombDefinitionWeight(def) === catacombProblemWeight(problem);
}

export function admitFoxSpeedTrial(data: MasteryData, player: FoxPlayer, target: PracticeTargetId,
    stage: FoxSpeedStage, evidenceId: string, questions: readonly MathProblem[]): FoxTrialAdmission | null {
    if (!evidenceId?.trim() || questions?.length !== catacombBatchGoal(stage).total) return null;
    for (const problem of questions) if (!isSpeedTrialQuestion(problem, target)) return null;
    const progress = catacombProgress(data, player, target).find(item => item.stage === stage)!;
    if (!progress.ready) return null;
    rememberCatacombEntries(data, player, [target]);
    const rules = Object.freeze(getCatacombBatchRules(data, target, stage, questions));
    const questionKeys = Object.freeze(questions.map(p => p.masteryKey ?? p.id));
    const rank = tuning[stage].runeTier as FoxRuneTier;
    const firstEntry = (data.openedCatacombSpeed?.[target] ?? 0) < rank;
    if (firstEntry) (data.openedCatacombSpeed ??= {})[target] = rank;
    const admission = Object.freeze({ data, player, target, stage, evidenceId, questionKeys, rules, firstEntry,
        targetMs: progress.targetMs, budgetMs: rules.budgetMs });
    admittedTrials.add(admission);
    return admission;
}
/** A fresh completed trial is required. Reading old speed evidence never creates rewards. */
export function completeFoxSpeedTrial(data: MasteryData, player: FoxPlayer, target: PracticeTargetId,
    stage: FoxSpeedStage, answers: readonly FoxTrialAnswer[], evidenceId: string, earnedAt: number,
    admission: FoxTrialAdmission | null = null): boolean {
    // Trial answers rotate the history window. Keep the eligibility demonstrated at admission.
    if (!admission || !admittedTrials.has(admission) || admission.data !== data || admission.player !== player || admission.target !== target
        || admission.stage !== stage || admission.evidenceId !== evidenceId || getPracticeTargetState(data, target) !== 'mastery') return false;
    if (answers.length !== admission.rules.total || !admission.questionKeys.every((key, i) => {
        const answer = answers[i];
        return answer?.problemKey === key && typeof answer.correct === 'boolean'
            && Number.isFinite(answer.responseTimeMs) && answer.responseTimeMs > 0;
    })) return false;
    if (answers.filter(a => a.correct).length < admission.rules.required
        || answers.reduce((total, a) => total + a.responseTimeMs, 0) >= admission.budgetMs) return false;
    const awarded = awardFoxRune(player, target, tuning[stage].runeTier as FoxRuneTier, { evidenceId, earnedAt });
    if (awarded) admittedTrials.delete(admission);
    return awarded;
}
