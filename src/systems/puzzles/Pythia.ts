import { LAKE_SITES, lakeHistory, lakeKnown, lakeAwake, lakeSite, lakeReadyForRitual } from '../SilverpondRituals';
import { ritualCrystal } from '../forge/GeodeSystem';
import type { MasteryData, PetDefinition, PlayerState } from '../../types';
import pets from '../../../public/assets/data/pets.json';
import progression from '../../../public/assets/data/puzzles/number-web-progression.json';
import { newMathoriaProgress, ritualDraftKey } from '../MathoriaProgress';
import { ManaSystem } from '../ManaSystem';
import { generateNumberWeb, numberWebIndex, type NumberWebPuzzle } from './NumberWeb';
import {
    createRitualRound,
    webTurn,
    personalWebProfile,
    recordPersonalWebFirst,
    submitNumberWeb,
    validateNumberWebRound,
    type BookStage,
    type NumberWebRound,
    type WebLearner,
} from './NumberWebSession';
import {
    RITUAL_MAP,
    RITUAL_SITES,
    completeRitualSite,
    restoreRitualNetwork,
    type RitualSite,
} from './RitualNetwork';

export const RITUAL_MANA = RITUAL_MAP.manaCost;
export const LESSON_MANA = RITUAL_MAP.practiceMana;
export { POTION_COPPER } from '../MathoriaProgress';
export const BOOK = 'pythia';
export const residents = RITUAL_SITES.map((site) => {
    const pet = pets.find((p) => p.id === site.petId) as PetDefinition;
    return { ...site, petName: pet.name };
});
export const lakeResidents = LAKE_SITES.map(site => ({
    ...site, petName: pets.find(p => p.id === site.petId)!.name,
}));
export interface Reader {
    id: string;
    player: PlayerState;
    mastery: MasteryData;
}
function history(p: PlayerState) {
    return (p.mathoriaRituals ??= newMathoriaProgress());
}

export function networkFor(player: PlayerState, owners: string[]) {
    const saved = history(player);
    return restoreRitualNetwork(
        {
            unlockedPets: player.unlockedPets,
            ownedPets: player.ownedPets,
            perfectDefeats: player.perfectDefeats,
            completedArenaLevels: player.arena?.completedArenaLevels ?? [],
            legacyForestOpen: saved.legacyForest,
        },
        owners,
        saved.completed,
    );
}

export function ritualAccess(player: PlayerState, site: RitualSite) {
    const crystal = !!ritualCrystal(player, site.petId);
    const lake = lakeSite(site.id);
    const known = lake ? lakeKnown(player, lake) : networkFor(player, ['reader']).discoveredSiteIds.includes(site.id);
    const awake = lake ? lakeAwake(player, lake.id) || (lake.unlock === 'heart' && !!player.underwaterProgress?.depthCrystalClaimed)
        : history(player).completed.some((c) => c.siteId === site.id);
    const mechanism = !lake || lakeReadyForRitual(player, lake);
    const mana = ManaSystem.getMana(player);
    return {
        known,
        awake,
        crystal,
        mana,
        mechanism,
        ready: known && !awake && mechanism && crystal && mana >= RITUAL_MANA,
    };
}

function learner(reader: Reader): WebLearner {
    return { id: reader.id, profile: personalWebProfile(reader.mastery, reader.player.puzzleProgress) };
}

// These are the approved spreads. Reverse reasoning is offered only when the child knows it.
// The index rejects a shape if the current repertoire cannot supply all its arithmetic.
const pages: Record<BookStage, [string, string[]][]> = {
    'first-step': [
        ['p3', ['n:b', 'n:c', 'r:blue']],
        ['p3-blue', ['n:a', 'n:b', 'r:red']],
    ],
    backward: [
        ['p4', ['n:b', 'n:d', 'r:red', 'r:blue']],
        ['p4-blue', ['n:a', 'n:c', 'r:red', 'r:blue']],
    ],
    rungs: [
        ['ladder', ['n:a', 'n:b', 'n:c', 'n:d', 'n:e']],
        ['ladder-blue', ['n:a', 'n:b', 'n:c', 'n:d', 'n:f']],
    ],
};
function pageOptions([template, unknownKeys]: [string, string[]]) {
    return { templates: [template], unknownKeys, progressive: true, strategy: 'paths' as const };
}
export function demonstration(owner: WebLearner, current: NumberWebPuzzle): NumberWebPuzzle {
    const template = current.template.id;
    const options = pageOptions([template, current.unknowns]);
    const pool = numberWebIndex(owner.profile, options);
    const example = pool.firstAssignment(template, 1, 1);
    if (example >= 0 && pool.at(example).id !== current.id) return pool.at(example);
    // A legacy draft may be the only legal grid at this level. Use a smaller
    // worked example instead of ever disclosing the child's whole solution.
    if (pool.count < 2)
        return generateNumberWeb(owner.profile, { ...pageOptions(pages['first-step'][0]), seed: 1, avoidIds: [current.id] });
    return generateNumberWeb(owner.profile, { ...options, seed: 1, avoidIds: [current.id] });
}
function schoolExercise(reader: Reader, profile: WebLearner['profile']): {
    puzzle: NumberWebPuzzle; study?: NumberWebRound['study'];
} {
    const saved = history(reader.player);
    const practice: [string, string[]][] = [];
    for (const stage of progression.pythiaLesson.stages as BookStage[]) {
        const [page, reverse] = pages[stage];
        const options = pageOptions(page);
        const pool = numberWebIndex(profile, options);
        // Reserve separate puzzles for the demonstration, the guided turn and
        // the independent turn. Revisit deferred stages as arithmetic expands.
        if (pool.count < 3 || (stage === 'backward' && !profile.subtraction)) continue;
        const phase = saved.school?.[stage] ?? 'guided';
        if (phase === 'passed') {
            practice.push(page);
            if (numberWebIndex(profile, pageOptions(reverse)).count > 1) practice.push(reverse);
            continue;
        }
        const demo = Math.max(0, pool.firstAssignment(page[0], 1, 1));
        const first = phase === 'variation' ? pool.firstAssignment(page[0], 0, 2)
            : pool.firstAssignment(page[0], phase === 'guided' ? 2 : 3, 1);
        const recent = saved.recentWebs;
        const puzzle = first >= 0 && first !== demo && pool.at(first).id !== recent.at(-1)
            ? pool.at(first)
            : generateNumberWeb(profile, { ...options, avoidIds: [...recent, pool.at(demo).id] });
        return { puzzle, study: { stage, phase } };
    }
    if (!practice.length) throw new Error('No supported Pythia exercise for this arithmetic profile');
    const page = practice[saved.lessons % practice.length];
    return { puzzle: generateNumberWeb(profile, { ...pageOptions(page), avoidIds: saved.recentWebs }) };
}
function makeLesson(id: string, reader: Reader): NumberWebRound {
    const { profile } = learner(reader);
    const { puzzle, study } = schoolExercise(reader, profile);
    return {
        version: 1,
        siteId: BOOK,
        study,
        id,
        rewarded: false,
        owners: {
            [reader.id]: {
                ownerId: reader.id,
                profile,
                instanceId: id + '/' + reader.id,
                puzzle,
                answers: {},
                submissions: 0,
                assisted: false,
                completed: false,
            },
        },
    };
}

function sameParticipants(round: NumberWebRound, readers: Reader[]) {
    const ids = Object.keys(round.owners);
    return ids.length === readers.length && ids.every((id) => readers.some((r) => id === r.id));
}

/** The active book owner supplies the catalyst and mana. Their co-op partner has a separate
 * validated web. A lesson is always personal and awards mana only to the reader. */
export function openWeb(readers: Reader[], siteId: string, id: string): NumberWebRound | null {
    const lake = lakeSite(siteId);
    const site = lake ?? residents.find((s) => s.id === siteId);
    const player = readers[0].player,
        saved = lake ? lakeHistory(player) : history(player);
    if (siteId !== BOOK && (!site || !ritualAccess(player, site).ready)) return null;
    const slot = site ? 'ritual' : 'lesson';
    const participants = site ? readers : readers.slice(0, 1);
    const draft = saved[slot];
    function canResume(round: NumberWebRound) {
        if (
            round.rewarded ||
            round.siteId !== siteId ||
            validateNumberWebRound(round).length ||
            !sameParticipants(round, participants)
        )
            return false;
        // An older unfinished single-round save is the first pair. If the second
        // player went first on the old free-choice screen, honour that first turn.
        if (site && !round.series) {
            const order = participants.map((r) => r.id);
            if (order.length === 2 && round.owners[order[1]].completed) order.reverse();
            round.series = { id: round.id, order, previous: [] };
        }
        return site ? !!webTurn(round).ownerId : !round.series;
    }
    if (draft && canResume(draft)) return draft;
    // A trip to another home, the forge or a lesson must not erase a child's
    // answers. A new, untouched pair still carries the work from earlier rounds.
    if (
        site &&
        draft &&
        !draft.rewarded &&
        !validateNumberWebRound(draft).length &&
        (draft.series?.previous.length ||
            Object.values(draft.owners).some(
                (o) => o.assisted || o.submissions > 0 || Object.keys(o.answers).length > 0,
            ))
    ) {
        const paused = structuredClone(draft);
        for (const owner of Object.values(paused.owners)) delete owner.profile.allowedSteps;
        const group = ritualDraftKey(draft.siteId, Object.keys(draft.owners));
        (saved.paused ??= {})[group] = paused;
    }
    const key = ritualDraftKey(
        siteId,
        participants.map((r) => r.id),
    );
    const resume = site && saved.paused?.[key];
    if (resume) {
        delete saved.paused![key];
        if (canResume(resume)) {
            for (const participant of participants) {
                resume.owners[participant.id].profile.allowedSteps =
                    learner(participant).profile.allowedSteps;
            }
            if (!validateNumberWebRound(resume).length) {
                saved.ritual = resume;
                return resume;
            }
        }
    }
    const round = site
        ? createRitualRound(
              id,
              siteId,
              participants.map(learner),
              participants.flatMap((r) => history(r.player).recentWebs),
          )
        : makeLesson(id, readers[0]);
    if (!site) {
        const owner = round.owners[readers[0].id];
        owner.puzzle.choices = Array.from({ length: owner.profile.max + 1 }, (_, n) => n);
        const errors = validateNumberWebRound(round);
        if (errors.length) throw new Error(errors.join(', '));
    }
    saved[slot] = round;
    return round;
}

type WebResult = ReturnType<typeof submitNumberWeb> & { nextRound?: NumberWebRound };

export function submitWeb(
    readers: Reader[],
    round: NumberWebRound,
    ownerId: string,
    elapsedMs: number,
): WebResult | null {
    const isLesson = round.siteId === BOOK;
    const slot = isLesson ? 'lesson' : 'ritual';
    const group = isLesson ? readers.slice(0, 1) : readers;
    const reader = group.find((r) => r.id === ownerId);
    const lake = lakeSite(round.siteId);
    const player = group[0].player,
        saved = lake ? lakeHistory(player) : history(player);
    const site = lake ?? residents.find((s) => s.id === round.siteId);
    // Check the live save again, including resources, *before* accepting a final answer.
    if (
        !reader ||
        saved[slot] !== round ||
        round.rewarded ||
        validateNumberWebRound(round).length ||
        !sameParticipants(round, group) ||
        webTurn(round).ownerId !== ownerId ||
        (isLesson ? !!round.series : !site || !round.series || !ritualAccess(player, site).ready)
    )
        return null;
    const owner = round.owners[ownerId];
    const answer = submitNumberWeb(round, ownerId, owner.instanceId);
    if (!answer.accepted) return answer;
    if (answer.first) {
        const progress = (reader.player.puzzleProgress ??= { version: 1, active: {}, results: {} });
        recordPersonalWebFirst({ id: ownerId, progress }, owner, Math.max(0, elapsedMs));
    }
    if (!answer.correct) return answer;
    const recent = history(reader.player).recentWebs;
    recent.push(owner.puzzle.id);
    if (recent.length > 12) recent.shift();
    if (!answer.ritualCompletedNow) {
        // The next player in this pair already has an independent web. After
        // the pair, draw the next one from each learner's updated skill tier.
        // Persist it before the UI handoff, even if the child leaves immediately.
        const nextRound = webTurn(round).ownerId
            ? round
            : createRitualRound(
                  round.series!.id,
                  round.siteId,
                  group.map(learner),
                  group.flatMap((r) => history(r.player).recentWebs),
                  round,
              );
        saved.ritual = nextRound;
        return { ...answer, nextRound };
    }
    if (site) {
        // The shared session has validated every owner's three submissions.
        // Only the village network can reveal the forest, the lake has its own gates.
        if (!lake) completeRitualSite(networkFor(player, group.map(r => r.id)), site.id, round);
        ManaSystem.spend(player, RITUAL_MANA);
        for (const member of group) {
            const memberHistory = lake ? lakeHistory(member.player) : history(member.player);
            // Helping does not reveal a creature the second child has yet to meet.
            const { known, awake } = ritualAccess(member.player, site);
            if (known && !awake) memberHistory.completed.push({ siteId: site.id, roundId: round.series!.id });
            if (memberHistory.ritual?.siteId === site.id) delete memberHistory.ritual;
            for (const [key, draft] of Object.entries(memberHistory.paused ?? {})) {
                if (draft.siteId === site.id) delete memberHistory.paused![key];
            }
        }
    } else {
        const progress = history(player);
        progress.lessons++;
        if (round.study) {
            const { stage, phase } = round.study;
            const school = progress.school ??= {};
            if (phase === 'guided') school[stage] = 'independent';
            else if (phase === 'variation') school[stage] = 'passed';
            else if (owner.first?.correct && !owner.first.assisted)
                school[stage] = stage === 'first-step' ? 'variation' : 'passed';
        }
        ManaSystem.add(player, LESSON_MANA);
        delete saved.lesson;
    }
    return answer;
}
