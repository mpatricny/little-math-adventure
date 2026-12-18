import { describe, it, expect, vi } from 'vitest';
import { finishedGem } from '../../forge/GeodeSystem';

vi.mock('phaser', () => ({ default: { Utils: { String: { UUID: () => crypto.randomUUID() } } } }));
import type { PlayerState, SubAtomId } from '../../../types';
import { canVisitForest, migrateMathoriaProgress, newMathoriaProgress } from '../../MathoriaProgress';
import {
    BOOK,
    LESSON_MANA,
    RITUAL_MANA,
    demonstration,
    networkFor,
    openWeb,
    residents,
    ritualAccess,
    submitWeb,
    type Reader,
} from '../Pythia';
import { webReviewMastery } from '../NumberWebProgression';
import { workedExample, TeachingSequence, workshopTour, clip } from '../../../ui/pythia/Teaching';
import audio from '../../../../public/assets/data/audio.json';
import {
    createNumberWebRound,
    personalWebProfile,
    submitNumberWeb,
    webTurn,
    markNumberWebAssisted,
    setNumberWebAnswer,
    type NumberWebRound,
    validateNumberWebRound,
} from '../NumberWebSession';

function reader(id = 'one', level: SubAtomId = 'A1'): Reader {
    const player = {
        unlockedPets: [],
        ownedPets: [],
        mana: RITUAL_MANA,
        crystals: { crystals: [], maxCapacity: 60 },
        arena: { completedArenaLevels: [] },
        mathoriaRituals: newMathoriaProgress(),
    } as unknown as PlayerState;
    return { id, player, mastery: webReviewMastery(level) };
}
function solve(group: Reader[], r: NumberWebRound, who = group[0].id) {
    const o = r.owners[who];
    for (const k of o.puzzle.unknowns) setNumberWebAnswer(r, who, o.instanceId, k, o.puzzle.solution[k]);
    return submitWeb(group, r, who, 3000);
}
function supply(p: PlayerState, n: number) {
    p.crystals!.crystals.push(finishedGem(residents[n].petId, 5));
}
describe('Pythia in Mathoria', () => {
    it('points to the available actions first and only introduces a usable portal', () => {
        const { player } = reader();
        const guide = {
            player, lake: false, forgeOpen: false, bought: false,
            access: (site: typeof residents[number]) => ritualAccess(player, site),
        };
        const tour = () => workshopTour(guide, residents);
        const lines = () => tour()?.steps.map(s => s.line);
        const intro = tour()!;
        expect(lines()).toEqual(['hello', 'later', 'book', 'bottle', 'fox', 'start']);
        guide.bought = true;
        expect(lines()).toEqual(['welcome', 'later', 'book', 'fox', 'start']);
        player.unlockedPets.push('slime_green');
        guide.forgeOpen = true;
        expect(lines()).toContain('forge');
        supply(player, 0);
        player.mana = 0;
        expect(lines()).toContain('mana');
        player.seenGuides = intro.seen;
        expect(tour()).toBeUndefined();
        expect(workshopTour(guide, residents, true)).toMatchObject({ seen: [] });
        expect(workshopTour(guide, residents, true)?.steps.map(step => step.line)).toContain('book');
        player.mana = RITUAL_MANA;
        expect(lines()).toEqual(['portal']);
        expect(workshopTour(guide, residents, true)).toEqual(tour());
        player.seenGuides = tour()!.seen;
        expect(tour()).toBeUndefined();
        expect(workshopTour(guide, residents, true)).toMatchObject({ seen: [], steps: [{ line: 'portal' }] });
        player.seenGuides = [];
        guide.lake = true;
        expect(tour()).toBeUndefined();
    });

    it('keeps the first triangle separate from both pupil turns and changes the red jump', () => {
        const a = reader();
        const first = openWeb([a], BOOK, 'guided')!;
        const owner = first.owners.one;
        const demo = demonstration({ id: a.id, profile: owner.profile }, owner.puzzle);
        expect(demo.givens).toEqual({ 'n:a': 1, 'r:red': 1 });
        const steps = workedExample(demo, owner.profile);
        expect(steps.map(s => s.line).filter(Boolean)).toEqual(['one', 'two', 'three', 'direct', 'double']);
        expect(steps.reduce((n, step) => n + step.seconds, 0)).toBeCloseTo(24.5);
        const seq = new TeachingSequence(steps);
        const visit = { narrate: vi.fn(), preloadLine: vi.fn(), speaking: false };
        let last;
        while (seq.advance(0.1, visit)) {
            last = seq.frame(demo, owner.profile.max);
            if (seq.step.line === 'direct') expect(last.answers).toEqual({ 'n:b': 2, 'n:c': 3 });
        }
        expect(last).toMatchObject({ answers: { 'n:b': 2, 'n:c': 3, 'r:blue': 2 }, confirm: true });
        expect(owner.answers).toEqual({});
        expect(a.player.puzzleProgress).toBeUndefined();
        expect(a.player.mana).toBe(RITUAL_MANA);
        for (const [phase, base, step] of [['guided', 2, 1], ['independent', 3, 1], ['variation', 0, 2]] as const) {
            const r = openWeb([a], BOOK, phase)!;
            expect(r.study).toMatchObject({ stage: 'first-step', phase });
            expect(r.owners.one.puzzle.givens).toEqual({ 'n:a': base, 'r:red': step });
            expect(solve([a], r)?.correct).toBe(true);
        }
        expect(a.player.mathoriaRituals!.school).toEqual({ 'first-step': 'passed' });
        expect(a.player.mana).toBe(RITUAL_MANA + 3 * LESSON_MANA);
        expect(openWeb([a], BOOK, 'practice')!.study).toBeUndefined();
    });

    it('retries an assisted or corrected independent turn with a fresh task', () => {
        const a = reader();
        solve([a], openWeb([a], BOOK, 'guided')!);
        const helped = openWeb([a], BOOK, 'helped')!;
        markNumberWebAssisted(helped, a.id, helped.owners.one.instanceId);
        solve([a], helped);
        const retry = openWeb([a], BOOK, 'retry')!;
        expect(retry.study?.phase).toBe('independent');
        expect(retry.owners.one.puzzle.id).not.toBe(helped.owners.one.puzzle.id);
        const { puzzle, instanceId } = retry.owners.one;
        for (const key of puzzle.unknowns) setNumberWebAnswer(retry, a.id, instanceId, key, 0);
        expect(submitWeb([a], retry, a.id, 1000)?.correct).toBe(false);
        solve([a], retry);
        const clean = openWeb([a], BOOK, 'clean')!;
        expect(clean.study?.phase).toBe('independent');
        expect(clean.owners.one.puzzle.id).not.toBe(puzzle.id);
        solve([a], clean);
        expect(openWeb([a], BOOK, 'changed')!.study?.phase).toBe('variation');
    });

    it('matches every later walkthrough to the exercise and defers unsupported arithmetic', () => {
        const a = reader('one', 'A1');
        const saved = a.player.mathoriaRituals!;
        saved.school = { 'first-step': 'passed' };
        a.player.puzzleProgress = { version: 1, active: {}, results: { number_web: { tier: 2, attempts: [] } } };
        const easy = openWeb([a], BOOK, 'easy')!;
        expect(easy.study).toBeUndefined();
        solve([a], easy);
        a.mastery = webReviewMastery('B2');
        for (const [stage, template, line] of [['backward', 'p4', 'back'], ['rungs', 'ladder', 'grid']]) {
            const ids = new Set<string>();
            for (const phase of ['guided', 'independent']) {
                const r = openWeb([a], BOOK, stage + phase)!;
                expect(r.study).toMatchObject({ stage, phase });
                const { puzzle, profile } = r.owners.one;
                const demo = demonstration({ id: a.id, profile }, puzzle);
                expect(demo.template.id).toBe(template);
                expect(puzzle.template.id).toBe(template);
                ids.add(puzzle.id);
                ids.add(demo.id);
                const steps = workedExample(demo, profile);
                const lines = steps.flatMap(s => s.line ?? []);
                expect(lines).toContain(line);
                expect(new Set(lines).size).toBe(lines.length);
                expect(steps.flatMap(s => s.fill ?? []).sort()).toEqual([...demo.unknowns].sort());
                for (const s of steps) if (s.line) expect(s.seconds).toBeGreaterThan(audio.assets[clip(s.line)].duration);
                expect(solve([a], r)?.correct).toBe(true);
            }
            expect(ids.size).toBe(3);
        }
        expect(saved.school).toEqual({ 'first-step': 'passed', backward: 'passed', rungs: 'passed' });
    });
    it('never counts a preview, bad answer or duplicate as another mana reward and persists one first attempt', () => {
        const a = reader(),
            p = a.player,
            r = openWeb([a], BOOK, 'learn')!,
            owner = r.owners.one;
        expect(owner.puzzle.unknowns.length).toBeGreaterThanOrEqual(3);
        expect(demonstration({ id: a.id, profile: owner.profile }, owner.puzzle).id).not.toEqual(
            owner.puzzle.id,
        );
        markNumberWebAssisted(r, a.id, owner.instanceId);
        expect(submitWeb([a], r, a.id, 30)?.accepted).toBe(false);
        for (const k of owner.puzzle.unknowns) setNumberWebAnswer(r, a.id, owner.instanceId, k, 0);
        expect(submitWeb([a], r, a.id, 230)?.correct).toBe(false);
        expect(p.mana).toBe(RITUAL_MANA);
        const resumed: Reader = JSON.parse(JSON.stringify(a));
        const active = openWeb([resumed], BOOK, 'another')!;
        expect(active).toEqual(r);
        expect(solve([resumed], active)?.correct).toBe(true);
        expect(solve([resumed], active)).toBeNull();
        expect(resumed.player.mana).toBe(RITUAL_MANA + LESSON_MANA);
        expect(resumed.player.puzzleProgress?.results.number_web?.attempts).toEqual([
            { firstCorrect: false, assisted: true, elapsedMs: 230 },
        ]);
        expect(openWeb([resumed], BOOK, 'another')!.owners.one.puzzle.id).not.toBe(owner.puzzle.id);
    });
    it('filters by rescue, signed personal crystal, and current mana even after admission', () => {
        const a = reader(),
            p = a.player,
            site = residents[0];
        supply(p, 0);
        expect(openWeb([a], site.id, 'hidden')).toBeNull();
        p.unlockedPets.push('slime_green');
        const crystal = p.crystals!.crystals[0];
        crystal.value++;
        expect(ritualAccess(p, site).ready).toBe(false);
        crystal.value--;
        crystal.tier = 'fragment';
        expect(ritualAccess(p, site).ready).toBe(false);
        crystal.tier = 'shard';
        crystal.locked = true;
        expect(ritualAccess(p, site).ready).toBe(false);
        crystal.locked = false;
        const start = openWeb([a], site.id, 'real')!;
        expect(solve([a], start)?.ritualCompletedNow).toBe(false);
        const middle = openWeb([a], site.id, 'revisit')!;
        expect(webTurn(middle)).toMatchObject({ number: 2, solved: 1, total: 3 });
        expect(solve([a], start)).toBeNull();
        const r = solve([a], middle)!.nextRound!;
        expect(webTurn(r)).toMatchObject({ number: 3, solved: 2 });
        expect(p.mana).toBe(RITUAL_MANA);
        expect(ritualAccess(p, site).awake).toBe(false);
        p.mana!--;
        expect(solve([a], r)).toBeNull();
        p.mana!++;
        crystal.locked = true;
        expect(solve([a], r)).toBeNull();
        crystal.locked = false;
        expect(solve([a], r)?.ritualCompletedNow).toBe(true);
        expect(solve([a], r)).toBeNull();
        expect(p.mana).toBe(0);
        expect(p.crystals!.crystals).toEqual([crystal]);
        expect(ritualAccess(p, site).awake).toBe(true);
        p.mana = RITUAL_MANA;
        expect(openWeb([a], site.id, 'replay')).toBeNull();
        p.arena.completedArenaLevels = [1, 2];
        p.ownedPets.push('pet_porcupine2');
        expect(ritualAccess(p, residents[5]).ready).toBe(false);
        supply(p, 5);
        expect(ritualAccess(p, residents[5]).ready).toBe(true);
    });
    it('restores both children’s work after changing sites without keeping multiple curriculum tables', () => {
        const a = reader(),
            b = reader('two', 'E2'),
            group = [a, b];
        a.player.arena.completedArenaLevels = [1];
        supply(a.player, 0);
        supply(a.player, 1);
        const first = openWeb(group, residents[0].id, 'spring')!;
        expect(solve(group, first)?.ritualCompletedNow).toBe(false);
        const child = first.owners.two;
        const key = child.puzzle.unknowns[0];
        setNumberWebAnswer(first, b.id, child.instanceId, key, child.puzzle.solution[key]);
        const second = openWeb(group, residents[1].id, 'cave')!;
        expect(second.siteId).toBe(residents[1].id);
        expect(
            Object.values(a.player.mathoriaRituals!.paused!)[0].owners.two.profile.allowedSteps,
        ).toBeUndefined();
        expect(solve(group, first, b.id)).toBeNull();
        const restored = JSON.parse(JSON.stringify(group));
        const active = openWeb(restored, first.siteId, 'unused')!;
        expect(active.id).toBe(first.id);
        expect(active.owners.one.completed).toBe(true);
        expect(active.owners.two.answers).toEqual({ [key]: child.puzzle.solution[key] });
        const secondPair = solve(restored, active, b.id)!.nextRound!;
        expect(secondPair.series!.previous).toHaveLength(1);
        // Leaving directly on the handoff must keep the new, still-empty pair.
        openWeb(restored, residents[1].id, 'trip');
        const back = openWeb(restored, first.siteId, 'return')!;
        expect(back.id).toBe(secondPair.id);
        expect(back.series!.previous[0].owners[b.id].profile.allowedSteps).toBeUndefined();
        expect(webTurn(back)).toEqual({ ownerId: a.id, solved: 2, total: 6, number: 2 });
        expect(restored[0].player.mana).toBe(RITUAL_MANA);
        expect(solve(restored, back)?.ritualCompletedNow).toBe(false);
        const last = solve(restored, back, b.id)!.nextRound!;
        expect(solve(restored, last)?.ritualCompletedNow).toBe(false);
        expect(solve(restored, last, b.id)?.ritualCompletedNow).toBe(true);
        expect(restored[0].player.mana).toBe(0);
    });
    it('keeps solo and different teams separate on the same site, including after reload', () => {
        const a = reader(),
            b = reader('two'),
            c = reader('three'),
            site = residents[0];
        a.player.unlockedPets.push('slime_green');
        supply(a.player, 0);
        const first = openWeb([a, b], site.id, 'ada-borek')!;
        solve([a, b], first);
        const alone = openWeb([a], site.id, 'alone')!;
        expect(webTurn(alone)).toEqual({ ownerId: a.id, number: 1, total: 3, solved: 0 });
        const next = solve([a], alone)!.nextRound!;
        const team = openWeb([a, c], site.id, 'ada-culik')!;
        expect(webTurn(team).solved).toBe(0);
        solve([a, c], team);
        a.player = JSON.parse(JSON.stringify(a.player));
        migrateMathoriaProgress(a.player);
        expect(openWeb([a, b], site.id, 'back')).toEqual(first);
        expect(openWeb([a, c], site.id, 'changed')).toEqual(team);
        const solo = openWeb([a], site.id, 'solo')!;
        expect(solo).toEqual(next);
        expect(a.player.mana).toBe(RITUAL_MANA);
        const last = solve([a], solo)!.nextRound!;
        expect(solve([a], last)!.ritualCompletedNow).toBe(true);
        expect(a.player.mathoriaRituals!.paused).toEqual({});
        expect(a.player.mana).toBe(0);
    });
    it.each([1, 2])('opens the forest only after all seven full rituals for %i player(s)', (count) => {
        const group = [reader(), reader('two', 'E2')].slice(0, count);
        const ids = group.map((r) => r.id);
        const sponsor = group[0].player;
        for (const { player } of group) {
            player.mana = player === sponsor ? RITUAL_MANA * residents.length : 0;
            player.arena.completedArenaLevels = [1, 2];
            player.unlockedPets.push('catacomb_creature_A');
            expect(canVisitForest(player)).toBe(false);
        }
        for (const [i, site] of residents.entries()) {
            supply(sponsor, i);
            const turns = [...ids, ...ids, ...ids];
            for (const [step, id] of turns.entries()) {
                const r = openWeb(group, site.id, 'home' + i)!;
                expect(webTurn(r)).toMatchObject({ ownerId: id, solved: step, total: turns.length });
                expect(sponsor.mana).toBe((residents.length - i) * RITUAL_MANA);
                for (const { player } of group) {
                    expect(player.mathoriaRituals!.completed).toHaveLength(i);
                    expect(canVisitForest(player)).toBe(false);
                }
                expect(solve(group, r, id)?.ritualCompletedNow).toBe(step + 1 === turns.length);
            }
            for (const { player } of group) {
                expect(canVisitForest(player)).toBe(i === 6);
                expect(networkFor(player, ids).forestCrystalLocated).toBe(i === 6);
            }
        }
        for (const { player } of group) {
            expect(player.mana).toBe(0);
            expect(player.puzzleProgress?.numberWebReceipts).toHaveLength(21);
            expect(player.storyProgress?.hasClaimedForestCrystal).toBeFalsy();
            expect(canVisitForest(JSON.parse(JSON.stringify(player)))).toBe(true);
        }
    });
    it('keeps individual profiles and first answers, charging the sponsoring player only after both solve', () => {
        const a = reader(),
            b = reader('two', 'E2'),
            group = [a, b];
        for (const { player } of group) player.unlockedPets.push('slime_green');
        supply(a.player, 0);
        const seen = new Set<string>();
        for (const [i, id] of [a.id, b.id, a.id, b.id, a.id, b.id].entries()) {
            const r = openWeb(group, residents[0].id, 'duo')!;
            expect(webTurn(r)).toEqual({ ownerId: id, solved: i, total: 6, number: Math.floor(i / 2) + 1 });
            expect(r.owners.one.profile.max).toBe(5);
            expect(r.owners.two.profile.max).toBe(20);
            expect(validateNumberWebRound(r)).toEqual([]);
            seen.add(r.owners[id].puzzle.id);
            expect(a.player.mana).toBe(RITUAL_MANA);
            expect(a.player.mathoriaRituals!.completed).toEqual([]);
            expect(solve([a], r)).toBeNull();
            expect(solve(group, r, id)?.ritualCompletedNow).toBe(i === 5);
            expect(solve(group, r, id)).toBeNull();
            if (i === 0) expect(b.player.puzzleProgress).toBeUndefined();
        }
        expect(seen.size).toBe(6);
        expect(a.player.mana).toBe(0);
        expect(b.player.mana).toBe(RITUAL_MANA);
        for (const { player } of group) {
            expect(ritualAccess(player, residents[0]).awake).toBe(true);
            expect(player.mathoriaRituals!.completed).toEqual([{ siteId: residents[0].id, roundId: 'duo' }]);
            expect(player.puzzleProgress?.results.number_web?.attempts).toHaveLength(3);
            expect(player.mathoriaRituals!.recentWebs).toHaveLength(3);
        }
    });
    it('keeps seat order by profile after each reload and gives two beginners three distinct webs apiece', () => {
        const a = reader('7'),
            b = reader('2');
        a.player.unlockedPets.push('slime_green');
        supply(a.player, 0);
        const seen = new Map([
            [a.id, new Set<string>()],
            [b.id, new Set<string>()],
        ]);
        let group = [a, b];
        for (const [i, id] of [a.id, b.id, a.id, b.id, a.id, b.id].entries()) {
            group = JSON.parse(JSON.stringify(group)) as Reader[];
            const r = openWeb(group, residents[0].id, 'same-level')!;
            expect(webTurn(r)).toMatchObject({ ownerId: id, solved: i, total: 6 });
            expect(r.owners[a.id].puzzle.id).not.toBe(r.owners[b.id].puzzle.id);
            seen.get(id)!.add(r.owners[id].puzzle.id);
            expect(solve(group, r, id)?.ritualCompletedNow).toBe(i === 5);
        }
        expect([...seen.values()].map((webs) => webs.size)).toEqual([3, 3]);
    });
    it('never skips an inactive child, a mistake or a demo, even on the last turn', () => {
        const a = reader('7'),
            b = reader('2'),
            group = [a, b];
        a.player.unlockedPets.push('slime_green');
        supply(a.player, 0);
        const site = residents[0],
            r = openWeb(group, site.id, 'same')!;
        const waiting = r.owners[b.id];
        expect(webTurn(r).ownerId).toBe(a.id);
        markNumberWebAssisted(r, b.id, waiting.instanceId);
        expect(solve(group, r, b.id)).toBeNull();
        expect(waiting).toMatchObject({ answers: {}, submissions: 0, assisted: false });
        expect(submitNumberWeb(r, b.id, waiting.instanceId).accepted).toBe(false);
        for (const id of [a.id, b.id, a.id, b.id, a.id])
            expect(solve(group, openWeb(group, site.id, 'resume')!, id)?.ritualCompletedNow).toBe(false);
        const last = openWeb(group, site.id, 'again')!;
        const o = last.owners[b.id];
        expect(webTurn(last)).toMatchObject({ solved: 5, ownerId: b.id });
        markNumberWebAssisted(last, b.id, o.instanceId);
        expect(submitWeb(group, last, b.id, 0)?.accepted).toBe(false);
        for (const k of o.puzzle.unknowns) setNumberWebAnswer(last, b.id, o.instanceId, k, 0);
        expect(submitWeb(group, last, b.id, 75)).toMatchObject({ correct: false, ritualCompletedNow: false });
        expect(a.player.mana).toBe(RITUAL_MANA);
        expect(webTurn(last)).toMatchObject({ solved: 5, ownerId: b.id });
        expect(solve(group, last, a.id)).toBeNull();
        const loaded = JSON.parse(JSON.stringify(group)) as Reader[];
        const restored = openWeb(loaded, site.id, 'back')!;
        expect(restored).toEqual(last);
        expect(solve(loaded, restored, b.id)?.ritualCompletedNow).toBe(true);
        expect(loaded[1].player.mathoriaRituals!.completed).toEqual([]);
        expect(loaded[1].player.puzzleProgress!.results.number_web!.attempts).toHaveLength(3);
        expect(loaded[1].player.puzzleProgress!.results.number_web!.attempts.at(-1)).toEqual({
            firstCorrect: false,
            assisted: true,
            elapsedMs: 75,
        });
    });
    it('adopts an older unfinished pair, including a partner who previously chose to go first', () => {
        const a = reader(),
            b = reader('two'),
            group = [a, b];
        a.player.unlockedPets.push('slime_green');
        supply(a.player, 0);
        const legacy = createNumberWebRound(
            'old',
            residents[0].id,
            group.map((r) => ({ id: r.id, profile: personalWebProfile(r.mastery) })),
        );
        const o = legacy.owners.two;
        for (const k of o.puzzle.unknowns)
            setNumberWebAnswer(legacy, b.id, o.instanceId, k, o.puzzle.solution[k]);
        submitNumberWeb(legacy, b.id, o.instanceId);
        a.player.mathoriaRituals!.ritual = legacy;
        const first = openWeb(group, legacy.siteId, 'new')!;
        expect(first.id).toBe('old');
        expect(webTurn(first)).toMatchObject({ solved: 1, total: 6, ownerId: a.id });
        const second = solve(group, first, a.id)!.nextRound!;
        expect(webTurn(second)).toMatchObject({ solved: 2, total: 6, ownerId: b.id });
    });
    it.each(['A1', 'B1', 'C2', 'D1', 'E3', 'F1', 'G1', 'H4'] as SubAtomId[])(
        'produces legitimate, progressive numeric tasks at %s',
        (level) => {
            const a = reader('one', level);
            for (let i = 0; i < 6; i++) {
                const r = openWeb([a], BOOK, 'task' + i)!;
                expect(validateNumberWebRound(r)).toEqual([]);
                const { profile, puzzle } = r.owners.one;
                expect(puzzle.unknowns.filter((k) => k.startsWith('n:')).length).toBeGreaterThanOrEqual(2);
                expect(puzzle.choices).toHaveLength(profile.max + 1);
                expect(solve([a], r)?.correct).toBe(true);
            }
        },
    );
    it('migrates journeys already played, clears obsolete unvisited arrows and rejects duplicate receipts', () => {
        const p = reader().player;
        delete p.mathoriaRituals;
        p.townProgress = {
            unlockedBuildings: ['witch', 'forest-exit'],
            revealedBuildings: ['witch', 'forest-exit'],
            visitedBuildings: [],
            totalWavesCompleted: 10,
            wavesAfterForgeUnlock: 4,
        };
        p.arena.completedArenaLevels = [1, 2];
        const old = structuredClone(p);
        old.townProgress!.visitedBuildings.push('forest-exit');
        migrateMathoriaProgress(p);
        migrateMathoriaProgress(old);
        expect(canVisitForest(p)).toBe(false);
        expect(p.townProgress.revealedBuildings).toEqual(['witch']);
        expect(canVisitForest(old)).toBe(true);
        expect(old.mathoriaRituals!.completed).toEqual([]);
        p.mathoriaRituals!.completed = Array(7).fill({ siteId: residents[0].id, roundId: 'a' });
        migrateMathoriaProgress(p);
        expect(canVisitForest(p)).toBe(false);
        expect(p.mathoriaRituals!.completed).toHaveLength(1);
    });
});
