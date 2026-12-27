import type { MasteryData, SubAtomId } from '../../types';
import { ALL_BANDS } from '../../types';
import type { PuzzleProgress } from '../../types/puzzles';
import { curriculumWebSteps, type NumberWebProfile as PuzzleProfile } from './NumberWebCapabilities';
import ritualSites from '../../../public/assets/data/puzzles/ritual-sites.json';
import tuning from '../../../public/assets/data/puzzles/tuning.json';
import webProgression from '../../../public/assets/data/puzzles/number-web-progression.json';
import { getLearningBand, isLearningBandDeferred } from '../LearningProgress';
import { BAND_RANGES } from '../MathSkillRules';
import {
    evaluateNumberWeb,
    numberWebAnswerChoices,
    generateNumberWeb,
    validateNumberWeb,
    type NumberWebPuzzle,
    type WebMode,
} from './NumberWeb';

export interface WebLearner {
    id: string;
    profile: PuzzleProfile;
}
export interface OwnedWeb {
    analyticsId?: string;
    ownerId: string;
    instanceId: string;
    profile: PuzzleProfile;
    puzzle: NumberWebPuzzle;
    answers: Record<string, number>;
    assisted: boolean;
    completed: boolean;
    first?: { correct: boolean; assisted: boolean };
    submissions: number;
}
interface WebPair {
    id: string;
    siteId: string;
    owners: Record<string, OwnedWeb>;
}
export type BookStage = 'first-step' | 'backward' | 'rungs';
export type BookPhase = 'guided' | 'independent' | 'variation';
export interface NumberWebRound extends WebPair {
    version: 1;
    rewarded: boolean;
    study?: { stage: BookStage; phase: BookPhase; shown?: boolean };
    /** Present only at a creature's home. A book exercise is still one independent web. */
    series?: { id: string; order: string[]; previous: WebPair[] };
}

export const RITUAL_ROUNDS = ritualSites.roundsPerPlayer;
function pairId(root: string, index: number) {
    return index === 0 ? root : root + '/round-' + (index + 1);
}

/** Turn order comes from the signed-in profiles, not the order of object keys after a save transfer. */
export function webTurn(round: NumberWebRound) {
    const order = round.series?.order ?? Object.keys(round.owners);
    const previous = round.series?.previous.length ?? 0;
    const ownerId = order.find((id) => !round.owners[id].completed);
    const solved = previous * order.length + order.filter((id) => round.owners[id].completed).length;
    const total = (round.series ? RITUAL_ROUNDS : 1) * order.length;
    return { ownerId, solved, total, number: previous + 1 };
}

/** Explicit learner data: never the active global player or the weaker partner's shared profile. */
export function personalWebProfile(mastery: MasteryData, progress?: PuzzleProgress): PuzzleProfile {
    const band = getLearningBand(mastery);
    const profile = {
        band,
        max: BAND_RANGES[band].maxResult,
        crossing: ALL_BANDS.indexOf(band) >= ALL_BANDS.indexOf('E'),
        tier: progress?.results.number_web?.tier ?? 1,
    };
    // Arithmetic in an earlier, smaller domain does not license inverse work in this one.
    const subtraction = mastery.subAtoms[`${profile.band}2`]?.state;
    const atoms = (Object.keys(mastery.subAtoms) as SubAtomId[]).filter(
        (id) =>
            mastery.subAtoms[id]?.state !== 'locked' &&
            !isLearningBandDeferred(mastery, id[0] as typeof band) &&
            !(id[0] === 'A' && Number(id[1]) > 2 && mastery.comparisonChapter?.status !== 'complete'),
    );
    const allowedSteps = curriculumWebSteps(atoms, mastery).filter((k) => {
        const [start, change] = k.split('/').map(Number);
        return start <= profile.max && start + change <= profile.max;
    });
    return {
        ...profile,
        subtraction:
            band < 'F'
                ? subtraction !== undefined && subtraction !== 'locked'
                : allowedSteps.some((k) => k.includes('/-')),
        allowedSteps,
        maxDelta: Math.max(1, ...allowedSteps.map((k) => Math.abs(Number(k.split('/')[1])))),
    };
}
function seedFrom(text: string): number {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
}
export function createNumberWebRound(
    id: string,
    siteId: string,
    learners: WebLearner[],
    options: { templateId?: string; mode?: WebMode; seed?: number; avoidIds?: string[] } = {},
): NumberWebRound {
    if (
        !id ||
        !siteId ||
        !learners.length ||
        learners.length > 2 ||
        new Set(learners.map((x) => x.id)).size !== learners.length ||
        learners.some(
            (x) => !/^[a-zA-Z0-9_-]+$/.test(x.id) || ['__proto__', 'constructor', 'prototype'].includes(x.id),
        )
    )
        throw new Error('Invalid ritual participants');
    const owners: Record<string, OwnedWeb> = {};
    const avoidIds = [...(options.avoidIds ?? [])];
    for (const learner of learners) {
        const policy = webProgression.ritualPolicy;
        const nodesOnly = options.mode === 'nodes',
            palette = options.mode === 'colors';
        const templates = nodesOnly
            ? policy.nodeTemplates
            : policy.templatesByTier[String(learner.profile.tier) as keyof typeof policy.templatesByTier];
        if (options.templateId && !templates.includes(options.templateId)) {
            throw new Error(
                'Ritual requires a complete classic network at this tier. Other exercises belong to Pythia.',
            );
        }
        const puzzle = generateNumberWeb(learner.profile, {
            ...options,
            avoidIds,
            templates,
            progressive: true,
            strategy: 'paths',
            ...(palette
                ? { colorBlanks: [3, 9] }
                : nodesOnly
                  ? { minDepth: 2 }
                  : { minDepth: 2, emptyLegend: true }),
            seed: seedFrom(`${options.seed ?? 0}/${id}/${learner.id}`),
        });
        avoidIds.push(puzzle.id);
        owners[learner.id] = {
            ownerId: learner.id,
            instanceId: `${id}/${learner.id}`,
            profile: structuredClone(learner.profile),
            puzzle,
            answers: {},
            assisted: false,
            completed: false,
            submissions: 0,
        };
    }
    return { version: 1, id, siteId, owners, rewarded: false };
}
/** The previous pairs stay independently verifiable. Never serialize the large
 * curriculum lookup table once per completed puzzle or recursively copy the series. */
function completedPair(round: NumberWebRound): WebPair {
    const owners: Record<string, OwnedWeb> = {};
    for (const [id, owner] of Object.entries(round.owners)) {
        const { allowedSteps: _lookup, ...profile } = owner.profile;
        owners[id] = structuredClone({ ...owner, profile });
    }
    return { id: round.id, siteId: round.siteId, owners };
}

export function createRitualRound(
    id: string,
    siteId: string,
    learners: WebLearner[],
    recent: string[] = [],
    last?: NumberWebRound,
): NumberWebRound {
    if (
        last &&
        (!last.series ||
            last.series.id !== id ||
            last.siteId !== siteId ||
            last.rewarded ||
            validateNumberWebRound(last).length ||
            webTurn(last).ownerId)
    )
        throw new Error('Cannot advance an incomplete or foreign ritual');
    const order = last?.series?.order ?? learners.map((l) => l.id);
    const previous = last?.series ? [...last.series.previous, completedPair(last)] : [];
    const avoidIds = [
        ...recent,
        ...previous.flatMap((pair) => order.map((key) => pair.owners[key].puzzle.id)),
    ];
    const next = createNumberWebRound(pairId(id, previous.length), siteId, learners, { avoidIds });
    next.series = { id, order: [...order], previous };
    for (const owner of Object.values(next.owners))
        owner.puzzle.choices = Array.from({ length: owner.profile.max + 1 }, (_, n) => n);
    const errors = validateNumberWebRound(next);
    if (errors.length) throw new Error(errors.join(', '));
    return next;
}

function current(round: NumberWebRound, ownerId: string, instanceId: string): OwnedWeb {
    if (!Object.prototype.hasOwnProperty.call(round.owners, ownerId)) throw new Error('Unknown ritual owner');
    const owner = round.owners[ownerId];
    if (owner.ownerId !== ownerId || owner.instanceId !== instanceId)
        throw new Error('Stale or foreign puzzle event');
    return owner;
}
export function setNumberWebAnswer(
    round: NumberWebRound,
    ownerId: string,
    instanceId: string,
    key: string,
    value: number | null,
): void {
    const owner = current(round, ownerId, instanceId);
    if (owner.completed || (round.series && webTurn(round).ownerId !== ownerId)) return;
    if (
        !owner.puzzle.unknowns.includes(key) ||
        (value !== null &&
            (!Number.isSafeInteger(value) || !numberWebAnswerChoices(owner.puzzle, key).includes(value)))
    )
        throw new Error('Invalid answer edit');
    if (value === null) delete owner.answers[key];
    else owner.answers[key] = value;
}
export function markNumberWebAssisted(round: NumberWebRound, ownerId: string, instanceId: string): void {
    const owner = current(round, ownerId, instanceId);
    if (!owner.completed && (!round.series || webTurn(round).ownerId === ownerId)) owner.assisted = true;
}
/** Only an explicit complete submission counts. A correction cannot become a second first answer. */
export function submitNumberWeb(
    round: NumberWebRound,
    ownerId: string,
    instanceId: string,
): {
    accepted: boolean;
    correct: boolean;
    first: boolean;
    badEdges: number[];
    ritualCompletedNow: boolean;
} {
    const owner = current(round, ownerId, instanceId);
    if (!validateNumberWeb(owner.puzzle, owner.profile).valid)
        throw new Error('Invalid saved number-web puzzle');
    if (owner.completed || (round.series && webTurn(round).ownerId !== ownerId))
        return {
            accepted: false,
            correct: owner.completed,
            first: false,
            badEdges: [],
            ritualCompletedNow: false,
        };
    const result = evaluateNumberWeb(owner.puzzle, owner.answers);
    if (!result.complete)
        return {
            accepted: false,
            correct: false,
            first: false,
            badEdges: result.badEdges,
            ritualCompletedNow: false,
        };
    const first = !owner.first;
    owner.first ??= { correct: result.correct, assisted: owner.assisted };
    owner.submissions++;
    owner.completed = result.correct;
    const turn = webTurn(round);
    const ritualCompletedNow = !round.rewarded && turn.solved === turn.total;
    if (ritualCompletedNow) round.rewarded = true;
    return { accepted: true, correct: result.correct, first, badEdges: result.badEdges, ritualCompletedNow };
}
/** Called once, with the owner's explicit progress object, after that owner's first submission. */
export function recordPersonalWebFirst(
    learner: { id: string; progress: PuzzleProgress },
    instance: OwnedWeb,
    elapsedMs: number,
): void {
    if (learner.id !== instance.ownerId) throw new Error('Foreign learner progress');
    const progress = learner.progress;
    if (!instance.first || !Number.isFinite(elapsedMs) || elapsedMs < 0)
        throw new Error('No valid first submission');
    // Each live session also checks its exact active round. Keep bounded receipts for retries,
    // never persist a duplicate of an advanced learner's thousands of arithmetic steps per answer.
    const receipts = (progress.numberWebReceipts ??= []);
    if (
        receipts.includes(instance.instanceId) ||
        progress.active[`number-web:receipt:${instance.instanceId}`]
    )
        return;
    receipts.push(instance.instanceId);
    if (receipts.length > 32) receipts.shift();
    const result = (progress.results.number_web ??= { tier: 1, attempts: [] });
    result.attempts.push({
        firstCorrect: instance.first.correct,
        assisted: instance.first.assisted,
        elapsedMs,
    });
    if (result.attempts.length >= tuning.adaptation.window) {
        const good = result.attempts.filter((x) => x.firstCorrect && !x.assisted).length,
            bad = result.attempts.filter((x) => !x.firstCorrect).length;
        if (good >= tuning.adaptation.promoteSuccesses)
            result.tier = Math.min(3, result.tier + 1) as PuzzleProfile['tier'];
        else if (bad >= tuning.adaptation.demoteErrors)
            result.tier = Math.max(1, result.tier - 1) as PuzzleProfile['tier'];
        result.attempts = [];
    }
}
function validatePair(round: WebPair): string[] {
    if (
        !round ||
        typeof round.id !== 'string' ||
        !round.id ||
        typeof round.siteId !== 'string' ||
        !round.siteId ||
        !round.owners ||
        typeof round.owners !== 'object' ||
        Array.isArray(round.owners)
    )
        return ['Malformed round'];
    const errors: string[] = [],
        entries = Object.entries(round.owners);
    if (!entries.length || entries.length > 2) errors.push('Invalid participant count');
    const ids = new Set<string>();
    for (const [id, owner] of entries) {
        if (
            !owner ||
            !/^[a-zA-Z0-9_-]+$/.test(id) ||
            ['__proto__', 'constructor', 'prototype'].includes(id) ||
            owner.ownerId !== id ||
            owner.instanceId !== `${round.id}/${id}` ||
            ids.has(owner.instanceId)
        ) {
            errors.push('Invalid ownership');
            continue;
        }
        ids.add(owner.instanceId);
        if (!validateNumberWeb(owner.puzzle, owner.profile).valid) {
            errors.push(`Invalid puzzle: ${id}`);
            continue;
        }
        if (
            typeof owner.assisted !== 'boolean' ||
            typeof owner.completed !== 'boolean' ||
            (owner.first !== undefined &&
                (!owner.first ||
                    typeof owner.first.correct !== 'boolean' ||
                    typeof owner.first.assisted !== 'boolean' ||
                    (owner.first.assisted && !owner.assisted) ||
                    (owner.first.correct && !owner.completed)))
        )
            errors.push(`Invalid attempt flags: ${id}`);
        const answer = evaluateNumberWeb(owner.puzzle, owner.answers);
        if (answer.invalidKeys.length || (owner.completed && !answer.correct))
            errors.push(`Invalid draft: ${id}`);
        if (
            !Number.isSafeInteger(owner.submissions) ||
            owner.submissions < 0 ||
            Boolean(owner.first) !== owner.submissions > 0 ||
            (owner.completed && !owner.first) ||
            (owner.first?.correct && owner.submissions !== 1) ||
            (owner.completed && owner.first?.correct === false && owner.submissions < 2)
        )
            errors.push(`Invalid attempt history: ${id}`);
    }
    return errors;
}

/** Reload retains the actual answers. A counter or an unchecked earlier pair is never evidence of success. */
export function validateNumberWebRound(round: NumberWebRound): string[] {
    if (!round || round.version !== 1 || typeof round.rewarded !== 'boolean') return ['Malformed round'];
    const errors = validatePair(round);
    if (errors.length) return errors;
    const series = round.series;
    if (series !== undefined) {
        if (
            !series ||
            typeof series.id !== 'string' ||
            !series.id ||
            !Array.isArray(series.previous) ||
            series.previous.length >= RITUAL_ROUNDS ||
            !Array.isArray(series.order) ||
            series.order.length !== Object.keys(round.owners).length ||
            new Set(series.order).size !== series.order.length ||
            series.order.some((id) => typeof id !== 'string' || !Object.hasOwn(round.owners, id)) ||
            round.id !== pairId(series.id, series.previous.length)
        )
            return ['Invalid ritual sequence'];
        for (const [i, pair] of series.previous.entries()) {
            if (
                validatePair(pair).length ||
                pair.siteId !== round.siteId ||
                pair.id !== pairId(series.id, i) ||
                Object.keys(pair.owners).length !== series.order.length ||
                !series.order.every((id) => pair.owners[id]?.completed)
            )
                return ['Invalid earlier ritual round'];
        }
        const [first, second] = series.order;
        if (second && round.owners[second].completed && !round.owners[first].completed)
            errors.push('Out-of-order ritual turn');
    }
    const turn = webTurn(round);
    if (round.rewarded !== (turn.solved === turn.total)) errors.push('Reward disagrees with participants');
    return errors;
}
