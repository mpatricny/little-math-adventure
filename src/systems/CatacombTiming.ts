import type { MasteryData, MathProblem, PracticeTargetId, ProblemDefinition } from '../types';
import tuning from '../data/fox-speed-levels.json';
import { getAdvancedProblem, isAdvancedNode } from './AdvancedCurriculum';
import { isArithmeticTiming, type LearningHistoryAttempt } from './LearningHistory';
import { trainingHistory } from './TrainingTiming';
import { isGenuineThreeOperandProblem } from './ProblemComplexity';
import { ProblemDatabase } from './ProblemDatabase';

const weights = tuning.trial.timeWeights;
const MAX_CATACOMB_EVIDENCE_TIME_MS = 20000;

export function catacombProblemWeight(problem: MathProblem): number {
    if (problem.comparisonMeta) return problem.comparisonMeta.representation === 'expression' ? weights.expressionVsNumber : weights.standard;
    if (problem.problemType === 'comparison_eq_vs_eq') {
        return problem.operator3 && problem.operand4 !== undefined ? weights.expressionVsExpression : weights.expressionVsNumber;
    }
    if (problem.problemType === 'comparison') return weights.expressionVsNumber;
    if (isGenuineThreeOperandProblem(problem)) return weights.threeOperands;
    return problem.problemType === 'missing_operand' ? weights.missingPart : weights.standard;
}

function formWeight(form: string | undefined, threeOperands = false): number {
    if (form === 'compare_equation_vs_equation' || form === 'compare_eq_eq') return weights.expressionVsExpression;
    if (form === 'compare_equation_vs_number' || form === 'compare_eq_num') return weights.expressionVsNumber;
    if (threeOperands) return weights.threeOperands;
    return form === 'missing_part' ? weights.missingPart : weights.standard;
}

export function catacombDefinitionWeight(definition: ProblemDefinition): number {
    return formWeight(definition.form, !!definition.operator2 && definition.operand3 !== undefined);
}

/** Convert base pace to the equivalent duration for a concrete task displayed alongside it. */
export function catacombTimeForProblem(basePaceMs: number | null, example: MathProblem | ProblemDefinition): number | null {
    if (basePaceMs === null) return null;
    return basePaceMs * ('id' in example ? catacombProblemWeight(example) : catacombDefinitionWeight(example));
}

type TimedAttempt = Pick<LearningHistoryAttempt, 'source' | 'problemKey' | 'responseTimeMs' | 'form' | 'clockUncertain' | 'context'>
    & { overLimit?: boolean };

/** Express a solve as milliseconds per ordinary problem, using the same weights as the dealt trial. */
export function catacombEvidenceTimeMs(attempt: TimedAttempt, maximumMs = MAX_CATACOMB_EVIDENCE_TIME_MS): number | null {
    if (attempt.overLimit || attempt.clockUncertain || !isArithmeticTiming(attempt.context)
        || !Number.isFinite(attempt.responseTimeMs) || attempt.responseTimeMs <= 0) return null;
    const definition = attempt.source === 'mastery' ? ProblemDatabase.getInstance().getProblemByKey(attempt.problemKey) : undefined;
    const weight = attempt.source === 'comparison'
        ? /^comparison[:_]expression_/.test(attempt.problemKey) ? weights.expressionVsNumber : weights.standard
        : definition ? catacombDefinitionWeight(definition) : formWeight(attempt.form ?? attempt.problemKey.split(':').pop());
    const normalized = attempt.responseTimeMs / weight;
    return normalized <= maximumMs ? normalized : null;
}

/** Real module answers, including wrong answers and answers whose clock is unavailable. */
export function catacombRecordedAttempts(data: MasteryData, target: PracticeTargetId, history = trainingHistory(data)) {
    const advanced = isAdvancedNode(target);
    return history.attempts.filter(attempt =>
        (target === 'comparison_symbols' ? attempt.source === 'comparison' || attempt.form?.startsWith('compare_') : attempt.subAtomId === target)
        && (!advanced || getAdvancedProblem(attempt.problemKey)?.advanced?.role === 'target'));
}

export function catacombTimedAttempts(data: MasteryData, target: PracticeTargetId, maximumMs: number, history = trainingHistory(data)) {
    return catacombRecordedAttempts(data, target, history).flatMap(attempt => {
        const normalizedTimeMs = catacombEvidenceTimeMs(attempt, maximumMs);
        return normalizedTimeMs === null ? [] : [{ ...attempt, normalizedTimeMs }];
    });
}

export function medianCatacombTime(times: number[]): number | null {
    const sorted = [...times].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    if (!sorted.length) return null;
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
