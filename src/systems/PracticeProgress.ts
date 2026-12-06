import { getAdvancedProblem, isAdvancedNode } from './AdvancedCurriculum';
import { advancedEvidence } from './AdvancedAssessment';
import {
    ALL_BANDS, ALL_SUB_ATOM_NUMBERS,
    type BandId, type LearningMode, type MasteryAttempt, type MasteryData, type MasteryState,
    type PlayerState, type PracticeTargetId, type ProblemForm, type SubAtomId,
} from '../types';
import { getFoxJourney } from './FoxAbilitySystem';
import { getLearningBand, isLearningBandDeferred } from './LearningProgress';
import { getCatacombPaceTargets } from './MasteryThresholds';
import { catacombEvidenceTimeMs, medianCatacombTime } from './CatacombTiming';
import { CATACOMB_ENTRY_ACCURACY, accuracyRequirement, entryReadiness, minimumRequirement, speedRequirement,
    type CatacombEntryReadiness } from './CatacombRequirements';

export type { PracticeRequirement } from './CatacombRequirements';

export type CatacombChallenge = 'fluency_challenge' | 'mastery_challenge';
export interface CatacombReadiness extends CatacombEntryReadiness {
    readonly challenge: CatacombChallenge;
}
export interface PracticeTarget {
    targetId: PracticeTargetId;
    state: MasteryState;
    /** Existing mastery is retained; practising it never re-awards the old trial. */
    completed: boolean;
    readiness: CatacombReadiness;
}
export type PracticeSelection = { mode: 'progress' } | { mode: 'practice'; targetId: PracticeTargetId };
type FoxProgress = Pick<PlayerState, 'catacombFoxJourney'>;
export interface PracticeOverview {
    selection: PracticeSelection;
    /** Valid module a compact Trénovat toggle would resume, even while Dál is selected. */
    practiceTargetId?: PracticeTargetId;
    available: boolean;
    allMastered: boolean;
    remainingCount: number;
    introductionAvailable: boolean;
    introductionSeen: boolean;
    /** All valid targets, including mastered modules for voluntary maintenance. */
    targets: PracticeTarget[];
    recommendations: PracticeTarget[];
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
export function getCatacombReadiness(data: MasteryData, targetId: PracticeTargetId, challenge: CatacombChallenge): CatacombReadiness {
    const mastery = challenge === 'mastery_challenge';
    const comparison = targetId === 'comparison_symbols';
    const targetMs = getCatacombPaceTargets(targetId)[challenge];
    const attempts = attemptsFor(data, targetId);
    const recent = attempts.slice(-20);
    const correct = (a: Attempt) => a.independent;
    const measuredSpeed = (sample: Attempt[]) => speedRequirement(
        medianCatacombTime(sample.flatMap(a => a.independent && a.normalizedTimeMs !== null ? [a.normalizedTimeMs] : [])), targetMs);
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
    return { ...entryReadiness({ targetId, completed, prerequisite, speed, accuracy }), challenge };
}

export function getPracticeTargets(data: MasteryData): PracticeTarget[] {
    return getOpenPracticeTargets(data).map(targetId => {
        const state = getPracticeTargetState(data, targetId);
        return { targetId, state, completed: state === 'mastery', readiness: getCatacombReadiness(data, targetId,
            state === 'fluent' || state === 'mastery' ? 'mastery_challenge' : 'fluency_challenge') };
    }).sort((a, b) => Number(a.completed) - Number(b.completed)
        || Number(b.readiness.ready) - Number(a.readiness.ready)
        || Number(b.readiness.prerequisiteMet) - Number(a.readiness.prerequisiteMet)
        || b.readiness.percentage - a.readiness.percentage
        || a.targetId.localeCompare(b.targetId));
}

export function preferredPracticeTarget(data: MasteryData, player: FoxProgress = {}): PracticeTargetId | undefined {
    const open = getOpenPracticeTargets(data);
    const pinned = data.practice?.pinnedTargetId;
    if (pinned && open.includes(pinned)) return pinned;
    const { tiers } = getFoxJourney(player);
    return open.find(target => tiers[target] !== 2);
}

export function getPracticeSelection(data: MasteryData, player: FoxProgress = {}): PracticeSelection {
    const targetId = data.practice?.mode === 'practice' ? preferredPracticeTarget(data, player) : undefined;
    return targetId ? { mode: 'practice', targetId } : { mode: 'progress' };
}

/** Mutates only preference and unanswered practice cache, never earned progress or the progression pool. */
export function setPracticeSelection(data: MasteryData, mode: LearningMode, targetId?: PracticeTargetId, player: FoxProgress = {}): boolean {
    if (mode !== 'progress' && mode !== 'practice') return false;
    if (targetId && !getOpenPracticeTargets(data).includes(targetId)) return false;
    const target = mode === 'practice' ? targetId ?? preferredPracticeTarget(data, player) : undefined;
    if (mode === 'practice' && !target) return false;
    const same = data.practice?.mode === mode && data.practice?.targetId === target;
    data.practice = { mode, ...(target ? { targetId: target } : {}),
        pinnedTargetId: targetId ?? data.practice?.pinnedTargetId,
        defaultMode: data.practice?.defaultMode,
        lastTargetId: target ?? data.practice?.targetId ?? data.practice?.lastTargetId,
        introductionSeen: data.practice?.introductionSeen === true,
        recentNumberMasks: data.practice?.recentNumberMasks,
        ...(same ? { pool: data.practice?.pool, comparisonCursor: data.practice?.comparisonCursor } : {}) };
    return true;
}

/** A new automatic target starts a fresh practice pool, without pinning that target. */
export function reconcilePracticeSelection(data: MasteryData, player: FoxProgress = {}): PracticeSelection {
    const selection = getPracticeSelection(data, player);
    if (data.practice?.mode === 'practice' && (selection.mode === 'progress' || selection.targetId !== data.practice.targetId)) {
        setPracticeSelection(data, selection.mode, undefined, player);
    }
    return selection;
}

export function getPracticeOverview(data: MasteryData, level: number, player: FoxProgress = {}): PracticeOverview {
    const targets = getPracticeTargets(data);
    const band = getLearningBand(data);
    const unfinished = targets.filter(target => !target.completed);
    const olderUnmastered = unfinished.some(target => (target.targetId === 'comparison_symbols' ? 'A' : target.targetId[0]) < band);
    const practiceTargetId = preferredPracticeTarget(data, player);
    const defaultMode = data.practice?.defaultMode ?? data.practice?.mode;
    const selection: PracticeSelection = defaultMode === 'practice' && practiceTargetId
        ? { mode: 'practice', targetId: practiceTargetId } : { mode: 'progress' };
    return { selection, practiceTargetId, available: !!practiceTargetId,
        allMastered: targets.length > 0 && unfinished.length === 0,
        remainingCount: unfinished.length, targets, recommendations: (unfinished.length ? unfinished : targets).slice(0, 3),
        introductionSeen: data.practice?.introductionSeen === true,
        introductionAvailable: targets.length > 0 && data.practice?.introductionSeen !== true && (level >= 5 || olderUnmastered) };
}
