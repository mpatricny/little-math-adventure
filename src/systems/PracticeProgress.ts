import type { LearningMode, MasteryData, MasteryState, PlayerState, PracticeTargetId } from '../types';
import { getFoxJourney } from './FoxAbilitySystem';
import { trainingHistory } from './TrainingTiming';
import { catacombProgress, nextCatacombStage } from './CatacombProgress';
import { getCatacombReadiness, getOpenPracticeTargets, getPracticeTargetState, type CatacombReadiness } from './CatacombEvidence';

export * from './CatacombEvidence';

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

export function getPracticeTargets(data: MasteryData): PracticeTarget[] {
    const { delayed } = trainingHistory(data);
    return getOpenPracticeTargets(data).map(targetId => {
        const state = getPracticeTargetState(data, targetId);
        return { targetId, state, completed: state === 'mastery', readiness: getCatacombReadiness(data, targetId,
            state === 'fluent' || state === 'mastery' ? 'mastery_challenge' : 'fluency_challenge', delayed) };
    }).sort((a, b) => Number(a.completed) - Number(b.completed)
        || Number(b.readiness.ready) - Number(a.readiness.ready)
        || Number(b.readiness.prerequisiteMet) - Number(a.readiness.prerequisiteMet)
        || b.readiness.percentage - a.readiness.percentage
        || a.targetId.localeCompare(b.targetId));
}

/** A completed fox trial leaves the history intact, but has no row in the hall. */
export function visibleCatacombTargets(data: MasteryData, player: FoxProgress): PracticeTargetId[] {
    const { tiers } = getFoxJourney(player);
    return getOpenPracticeTargets(data).filter(id => tiers[id] !== 2);
}

export function preferredPracticeTarget(data: MasteryData, player: FoxProgress = {}): PracticeTargetId | undefined {
    const map = getOpenPracticeTargets(data);
    const history = trainingHistory(data);
    const tiers = getFoxJourney(player).tiers;
    // Older expeditions sometimes saved only the guild pin. It can supply
    // the starting position once, never override a later choice or a Legend.
    const last = data.practice?.targetId ?? data.practice?.lastTargetId ?? data.practice?.pinnedTargetId;
    const start = last ? Math.max(0, map.indexOf(last)) : 0;
    for (let i = 0; i < map.length; i++) {
        const id = map[(start + i) % map.length];
        if (tiers[id] === 2 || getPracticeTargetState(data, id) === 'training') continue;
        const next = nextCatacombStage(catacombProgress(data, player, id, history));
        if (!next.completed && !next.ready && next.readiness.prerequisiteMet) return id;
    }
    return undefined;
}

export function getPracticeSelection(data: MasteryData, player: FoxProgress = {}): PracticeSelection {
    // Legacy defaultMode was a guild override. The last confirmed mode now wins.
    const mode = data.practice?.mode ?? data.practice?.defaultMode;
    const targetId = mode === 'practice' ? preferredPracticeTarget(data, player) : undefined;
    return targetId ? { mode: 'practice', targetId } : { mode: 'progress' };
}

export function setPracticeSelection(data: MasteryData, mode: LearningMode, targetId?: PracticeTargetId, player: FoxProgress = {}): boolean {
    if (mode !== 'progress' && mode !== 'practice') return false;
    const old = data.practice;
    if (targetId && preferredPracticeTarget({ ...data, practice: { mode, targetId } }, player) !== targetId) return false;
    const target = mode === 'practice' ? targetId ?? preferredPracticeTarget(data, player) : undefined;
    if (mode === 'practice' && !target) return false;
    const same = old?.mode === mode && old.targetId === target;
    data.practice = { mode, ...(target ? { targetId: target } : {}),
        lastTargetId: target ?? old?.targetId ?? old?.lastTargetId,
        introductionSeen: old?.introductionSeen === true,
        recentNumberMasks: old?.recentNumberMasks,
        ...(same ? { pool: old?.pool, comparisonCursor: old?.comparisonCursor } : {}) };
    return true;
}

// Freezing is scoped to the live profile object. Restored fights use their checkpoint.
const active = new WeakMap<MasteryData, PracticeSelection>();
export function holdPracticeSelection(data: MasteryData, selection: PracticeSelection): () => void {
    active.set(data, selection);
    return () => { if (active.get(data) === selection) active.delete(data); };
}

export function reconcilePracticeSelection(data: MasteryData, player: FoxProgress = {}): PracticeSelection {
    const held = active.get(data);
    if (held) return held;
    const selection = getPracticeSelection(data, player);
    const old = data.practice;
    if (old && (old.defaultMode || old.pinnedTargetId || old.mode !== selection.mode
        || old.targetId !== (selection.mode === 'practice' ? selection.targetId : undefined))) {
        setPracticeSelection(data, selection.mode, undefined, player);
    }
    return selection;
}

export function getPracticeOverview(data: MasteryData, _level: number, player: FoxProgress = {}): PracticeOverview {
    const targets = getPracticeTargets(data);
    const remaining = targets.filter(t => !t.completed);
    const practiceTargetId = preferredPracticeTarget(data, player);
    return { selection: getPracticeSelection(data, player), practiceTargetId, available: !!practiceTargetId,
        allMastered: targets.length > 0 && !remaining.length, remainingCount: remaining.length, targets,
        recommendations: targets.filter(t => t.targetId === practiceTargetId),
        introductionSeen: data.practice?.introductionSeen === true,
        introductionAvailable: !!practiceTargetId && !data.practice?.introductionSeen };
}
