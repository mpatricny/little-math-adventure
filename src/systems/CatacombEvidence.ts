import { getAdvancedProblem, isAdvancedNode } from './AdvancedCurriculum';
import { advancedEvidence } from './AdvancedAssessment';
import {
    ALL_BANDS, ALL_SUB_ATOM_NUMBERS,
    type BandId, type MasteryAttempt, type MasteryData, type MasteryState,
    type PracticeTargetId, type ProblemForm, type SubAtomId,
} from '../types';
import { isLearningBandDeferred } from './LearningProgress';
import { getCatacombPaceTargets } from './MasteryThresholds';
import { catacombEvidenceTimeMs, medianCatacombTime } from './CatacombTiming';
import { trainingHistory } from './TrainingTiming';
import type { CatacombStage } from './CatacombProgress';
import { CATACOMB_ENTRY_ACCURACY, accuracyRequirement, entryReadiness, minimumRequirement, speedRequirement,
    type CatacombEntryReadiness } from './CatacombRequirements';

export type { PracticeRequirement } from './CatacombRequirements';

export type CatacombChallenge = 'fluency_challenge' | 'mastery_challenge';
export interface CatacombReadiness extends CatacombEntryReadiness {
    readonly challenge: CatacombChallenge;
}
/** Includes mastered targets for completion detection, but never placement-only or deferred work. */
export function getOpenPracticeTargets(data: MasteryData): PracticeTargetId[] {
    const floor = Math.max(0, ALL_BANDS.indexOf(data.selectedStartBand ?? 'A'));
    const result: PracticeTargetId[] = [];
    for (const band of ALL_BANDS.slice(floor)) {
        if (!data.bands[band] || data.bands[band].state === 'locked' || isLearningBandDeferred(data, band)) continue;
        for (const n of ALL_SUB_ATOM_NUMBERS) {
            // The learning map introduces comparison after A2, before A3.
            if (band === 'A' && n === 3 && data.comparisonChapter && data.comparisonChapter.status !== 'locked') {
                result.push('comparison_symbols');
            }
            const id = `${band}${n}` as SubAtomId;
            if (data.subAtoms[id] && data.subAtoms[id].state !== 'locked'
                && !(band === 'A' && n > 2 && data.comparisonChapter?.status !== 'complete')) result.push(id);
        }
    }
    return result;
}

export function getPracticeTargetState(data: MasteryData, id: PracticeTargetId): MasteryState {
    if (id !== 'comparison_symbols') return data.subAtoms[id]?.state ?? 'locked';
    const chapter = data.comparisonChapter;
    if (!chapter || chapter.status === 'locked') return 'locked';
    if (chapter.status !== 'complete') return 'training';
    return chapter.masteryChallengeResult === 'pass' ? 'mastery'
        : chapter.fluencyChallengeResult === 'pass' ? 'fluent' : 'secure';
}

interface Attempt {
    sequenceIndex: number; independent: boolean; normalizedTimeMs: number | null;
}

function arithmeticAttempt(problemKey: string, form: ProblemForm | undefined, attempt: MasteryAttempt): Attempt {
    const independent = attempt.correct && !attempt.assisted && !attempt.observation?.assisted;
    return {
        sequenceIndex: attempt.sequenceIndex, independent,
        normalizedTimeMs: independent ? catacombEvidenceTimeMs({ source: 'mastery', problemKey, form,
            responseTimeMs: attempt.observation?.responseTimeMs ?? attempt.responseTimeMs,
            clockUncertain: attempt.observation?.clockQuality === 'uncertain', context: attempt.context }) : null,
    };
}

function attemptsFor(data: MasteryData, id: PracticeTargetId): Attempt[] {
    if (isAdvancedNode(id)) return advancedEvidence(data, id).map(entry =>
        arithmeticAttempt(entry.key, getAdvancedProblem(entry.key)?.form, entry.attempt));
    const arithmetic = Object.entries(data.problemRecords)
        .filter(([, record]) => id === 'comparison_symbols' ? record.form.startsWith('compare_') : record.subAtomId === id)
        .flatMap(([key, record]) => record.attempts.filter(attempt => !attempt.synthetic)
            .map(attempt => arithmeticAttempt(record.problemKey ?? key, record.form, attempt)));
    const chapter = id === 'comparison_symbols' ? (data.comparisonChapter?.attempts ?? [])
        .filter(attempt => !attempt.diagnosticMode).map(attempt => ({
            sequenceIndex: attempt.sequenceIndex,
            independent: attempt.correct && !attempt.assisted && !attempt.observation?.assisted,
            normalizedTimeMs: catacombEvidenceTimeMs({ source: 'comparison', problemKey: `comparison:${attempt.stage}`,
                responseTimeMs: attempt.observation?.responseTimeMs ?? attempt.responseTimeMs,
                clockUncertain: attempt.observation?.clockQuality === 'uncertain', context: attempt.context }),
        })) : [];
    return [...arithmetic, ...chapter].sort((a, b) => a.sequenceIndex - b.sequenceIndex);
}

/** This is also the runtime unlock predicate: UI does not estimate eligibility separately. */
export function getCatacombReadiness(data: MasteryData, targetId: PracticeTargetId, challenge: CatacombChallenge,
    delayed = trainingHistory(data).delayed): CatacombReadiness {
    const mastery = challenge === 'mastery_challenge';
    const comparison = targetId === 'comparison_symbols';
    const targetMs = getCatacombPaceTargets(targetId)[challenge];
    const attempts = attemptsFor(data, targetId);
    const recent = attempts.slice(-20);
    const correct = (a: Attempt) => a.independent;
    const measuredSpeed = (sample: Attempt[]) => speedRequirement(
        medianCatacombTime(sample.flatMap(a => a.independent && !delayed.has(a.sequenceIndex)
            && a.normalizedTimeMs !== null ? [a.normalizedTimeMs] : [])), targetMs);
    // Preserve the existing chapter evidence window; arithmetic uses its latest 20 answers.
    const speed = measuredSpeed(comparison ? attempts : recent);
    const accuracy = accuracyRequirement(recent.filter(correct).length, recent.length, CATACOMB_ENTRY_ACCURACY[challenge]);
    const state = getPracticeTargetState(data, targetId);
    // Trial eligibility retains its existing rules; placement limits only the practice picker.
    const accessible = comparison ? data.comparisonChapter?.status === 'complete'
        : state !== 'locked' && !isLearningBandDeferred(data, targetId[0] as BandId)
            && !(targetId[0] === 'A' && Number(targetId[1]) > 2 && data.comparisonChapter?.status !== 'complete');
    const completed = state === 'mastery' || (!mastery && state === 'fluent');
    const prerequisite = minimumRequirement(!accessible && state !== 'training' && state !== 'locked' ? 'module'
        : state === 'training' || state === 'locked' ? 'exam' : 'previous-stage',
    Number(accessible && (completed || state === (mastery ? 'fluent' : 'secure'))), 1);
    const previous = comparison ? data.comparisonChapter : data.subAtoms[targetId];
    const entered = (mastery ? previous?.masteryChallengeResult : previous?.fluencyChallengeResult) === 'fail';
    return { ...earnedEntry(data, challenge, entryReadiness({ targetId, completed, prerequisite, speed, accuracy }), entered), challenge };
}


/** A ticket is personal and valid for exactly one stage. A deferred band's
 * prerequisite still wins. Historical admission need not invent any scores. */
export function earnedEntry(data: MasteryData, stage: CatacombStage, live: CatacombEntryReadiness,
    entered: boolean): CatacombEntryReadiness {
    if (live.completed || !live.prerequisiteMet) return live;
    const pass = data.catacombEntries?.[live.targetId];
    if (pass?.stage === stage && pass.readiness?.targetId === live.targetId && pass.readiness.ready) {
        return pass.readiness;
    }
    return entered && !live.ready ? { ...live, ready: true, percentage: 100, missing: [] } : live;
}
