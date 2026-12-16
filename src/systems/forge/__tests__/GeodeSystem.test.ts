import { describe, expect, it } from 'vitest';
import encounters from '../../../../public/assets/data/encounters.json';
import type { PlayerState, SubAtomId } from '../../../types';
import type { ArenaCrystalBonus } from '../../../types/encounters';
import { awardCatacombFoxVictory, CATACOMB_FOX_PET } from '../../CatacombPetProgress';
import { canVisitForest } from '../../MathoriaProgress';
import { openWeb, ritualAccess, submitWeb, type Reader } from '../../puzzles/Pythia';
import { RITUAL_ROUNDS, setNumberWebAnswer } from '../../puzzles/NumberWebSession';
import { webReviewMastery, WEB_PROGRESS_MODULES } from '../../puzzles/NumberWebProgression';
import { forgeSession, type ForgeSession } from '../ForgeSession';
import {
    forgePlan,
    foxFind,
    givePiece,
    inventory,
    loose,
    personalDrop,
    piece,
    prepareForge,
    ritualCrystal,
} from '../GeodeSystem';
import { derive, draw, fits, poolFor, sum, type Decks } from '../geodes.js';

function profile(level: SubAtomId = 'A1'): Reader {
    const player = {
        mana: 0,
        ownedPets: [],
        unlockedPets: [],
        perfectDefeats: [],
        arena: { completedArenaLevels: [] },
        geodeForge: { version: 1, decks: {} },
    } as unknown as PlayerState;
    return { player, mastery: webReviewMastery(level), id: 'child' };
}
function firstWins(r: Reader, visit?: (stage: string) => void) {
    const p = r.player;
    const sources = new Set<string>();
    for (const a of Object.values(encounters.scenes.ArenaScene.arenas)) {
        if (a.cityId !== 'mathoria' || a.level > 2) continue;
        for (const wave of a.waves) {
            const drops = [...wave.completionBonus.firstCompletion.crystals] as ArenaCrystalBonus[];
            p.unlockedPets.push(...wave.enemies.map((enemy) => enemy.enemyId));
            p.arena.encounterResults ??= {};
            p.arena.encounterResults[wave.id] = {
                completed: true,
                perfectWave: false,
                crystalsEarned: drops.reduce((n, drop) => n + drop.count, 0),
            };
            if (wave.id === a.metadata.completionEncounterId) {
                p.arena.completedArenaLevels.push(a.level);
                drops.push(...(a.metadata.completionBonus.crystals as ArenaCrystalBonus[]));
            }
            for (const drop of drops) {
                if (drop.geode) {
                    expect(drop.count).toBe(1);
                    const key = drop.geode.petId + '/' + drop.geode.index;
                    expect(sources.has(key)).toBe(false);
                    sources.add(key);
                    givePiece(p, personalDrop(drop.geode, r.mastery, p));
                } else {
                    expect(drop.tier).toBe('special_porcupine');
                    inventory(p).push({ ...piece(1), tier: drop.tier });
                }
            }
            if (p.arena.completedArenaLevels.includes(1)) visit?.(wave.id);
        }
    }
    expect(awardCatacombFoxVictory(p).petUnlocked).toBe(true);
    foxFind(p, r.mastery);
    visit?.('fox');
    expect(p.ownedPets).toEqual([CATACOMB_FOX_PET]);
    expect(p.activePet).toBe(CATACOMB_FOX_PET);
    expect(awardCatacombFoxVictory(p).petUnlocked).toBe(false);
}

function awaken(r: Reader, a: ForgeSession['animals'][number]) {
    const start = r.player.mana!;
    const seen = new Set<string>();
    for (let i = 0; i < RITUAL_ROUNDS; i++) {
        const round = openWeb([r], a.site.id, 'ritual-' + a.index)!;
        expect(round.series!.previous).toHaveLength(i);
        expect(r.player.mana).toBe(start);
        const o = round.owners[r.id];
        seen.add(o.puzzle.id);
        for (const k of o.puzzle.unknowns) setNumberWebAnswer(round, r.id, o.instanceId, k, o.puzzle.solution[k]);
        expect(submitWeb([r], round, r.id, 3000)?.ritualCompletedNow).toBe(i + 1 === RITUAL_ROUNDS);
    }
    expect(seen.size).toBe(RITUAL_ROUNDS);
}

// Construct each solution using only legal operations on the physical winnings.
function solve(s: ForgeSession) {
    const w = s.state.work!;
    const bag = () => s.state.book.bag;
    const free = (n: number, except = -1) =>
        bag().findIndex((v, i) => v === n && i !== except && !w.ids.includes(i));
    for (let i = 0; i < bag().length; i++) {
        while (bag()[i] > 1) {
            const pair = s.course.combos.get(bag()[i])![0];
            if (!s.reshape([i], pair)) throw Error('Rejected split');
        }
    }
    function make(n: number): void {
        if (n === 1) return;
        const [a, b] = s.course.combos.get(n)![0];
        make(a);
        make(b);
        const first = free(a);
        if (!s.reshape([first, free(b, first)], [n])) throw Error('Rejected merge');
    }
    for (const { id, value } of derive(w.q, s.course)) {
        make(value);
        expect(s.place(free(value), w.q.slots.indexOf(id))).toBe(true);
    }
}

describe('Srdce geody', () => {
    it.each(WEB_PROGRESS_MODULES)(
        'pays exactly for all seven cuts on %s without perfect rewards',
        (level) => {
            const r = profile(level),
                p = r.player;
            firstWins(r);
            const plan = forgePlan(r.mastery, p);
            const bag = inventory(p).filter(loose);
            expect(sum(bag.map((c) => c.value))).toBe(sum(Object.values(plan.prices)));
            expect(bag.length).toBe(Object.values(plan.pieces).flat().length);
            const s = forgeSession(p, r.mastery, () => {});
            expect(s.state.book.bag).toEqual(bag.map((c) => c.value));
            for (const a of [...s.animals].reverse()) {
                expect(a.known).toBe(true);
                expect(ritualAccess(p, a.site).ready).toBe(false);
                expect(s.start(a)).toBe(true);
                const pool = poolFor(s.course, a.cost);
                expect(pool.length).toBeGreaterThan(1);
                for (const q of pool) {
                    expect(q.preset[q.heart]).toBe(a.cost);
                    const path = derive(q, s.course);
                    const values = q.slots.map((i) => path.find((v) => v.id === i)!.value);
                    expect(
                        fits(
                            q,
                            values,
                            values.map((_, i) => i),
                        ),
                    ).toBe(true);
                    expect(Math.max(...values, ...q.preset.map((n) => n ?? 0))).toBeLessThanOrEqual(
                        s.course.profile.max,
                    );
                }
                solve(s);
                expect(s.settle(a)).toBe('cut');
                expect(s.settle(a)).toBe(false);
                expect(ritualCrystal(p, a.id)?.value).toBe(a.cost);
                expect(ritualAccess(p, a.site).ready).toBe(true);
                awaken(r, a);
            }
            expect(canVisitForest(p)).toBe(true);
            prepareForge(p, r.mastery);
            expect(inventory(p)).toHaveLength(7);
            expect(inventory(p).filter(loose)).toHaveLength(0);
        },
    );
    it('draws all boards before repeating and remembers the last board on reload', () => {
        for (const level of WEB_PROGRESS_MODULES) {
            const r = profile(level);
            const { course, prices } = forgePlan(r.mastery, r.player);
            let decks: Decks = {};
            for (const cost of new Set(Object.values(prices))) {
                const pool = poolFor(course, cost);
                const drawn = pool.map(() => draw(course, cost, decks, () => 0.5));
                expect(new Set(drawn).size).toBe(pool.length);
                decks = JSON.parse(JSON.stringify(decks));
                expect(draw(course, cost, decks, () => 0.5)).not.toBe(drawn.at(-1));
            }
        }
    });
    it('can cut each new recipe immediately, even when moving from 5 to 20 between arenas', () => {
        const r = profile(),
            p = r.player;
        const cuts: number[] = [];
        firstWins(r, () => {
            const winnings = structuredClone(inventory(p));
            const s = forgeSession(p, r.mastery, () => {});
            expect(inventory(p)).toEqual(winnings);
            for (const a of s.animals.filter((a) => a.known && !s.ready(a))) {
                expect(s.canMake(a), a.name).toBe(true);
                expect(s.start(a)).toBe(true);
                solve(s);
                expect(s.settle(a)).toBe('cut');
                awaken(r, a);
                cuts.push(a.cost);
            }
            if (cuts.length === 3) r.mastery = webReviewMastery('D2');
        });
        expect(cuts).toHaveLength(7);
        expect(cuts.slice(0, 3)).toEqual([5, 5, 5]);
        expect(cuts.slice(3).every((n) => n > 5)).toBe(true);
        expect(inventory(p).filter(loose)).toHaveLength(0);
        expect(canVisitForest(p)).toBe(true);
    });
    it('never spends reserved pieces, loses new loot to undo, or accepts an invalid split', () => {
        const r = profile(),
            p = r.player;
        firstWins(r);
        const s = forgeSession(p, r.mastery, () => {});
        const a = s.animals[0];
        s.start(a);
        expect(s.reshape([1], [2, 3])).toBe(false);
        expect(s.reshape([1, 1], [8])).toBe(false);
        expect(s.reshape([1], [2, 2])).toBe(true);
        expect(s.undo()).toBe(true);
        expect(s.place(1, 0)).toBe(true);
        expect(s.reshape([1], [2, 2])).toBe(false);
        expect(s.settle(a)).toBe(false);
        givePiece(p, 2);
        const resumed = forgeSession(JSON.parse(JSON.stringify(p)), r.mastery, () => {});
        expect(resumed.state.work!.ids[0]).toBe(1);
        expect(resumed.undo()).toBe(false);
        expect(resumed.state.book.bag.at(-1)).toBe(2);
        expect(resumed.place(1, null)).toBe(true);
        expect(resumed.reshape([1], [2, 2])).toBe(true);
    });
    it('keeps finished gems across band changes and reconciles old first clears once', () => {
        const r = profile(),
            p = r.player;
        delete p.geodeForge;
        p.arena.completedArenaLevels = [1, 2];
        awardCatacombFoxVictory(p);
        const s = forgeSession(p, r.mastery, () => {});
        const fox = s.animals.find((a) => a.id === CATACOMB_FOX_PET)!;
        expect(s.start(fox)).toBe(true);
        solve(s);
        expect(s.settle(fox)).toBe('cut');
        const next = webReviewMastery('D2');
        const updated = forgeSession(p, next, () => {});
        const before = structuredClone(p);
        prepareForge(p, next);
        expect(p).toEqual(before);
        expect(ritualCrystal(p, fox.id)?.value).toBe(fox.cost);
        expect(sum(updated.state.book.bag)).toBe(
            sum(updated.animals.filter((a) => !updated.ready(a)).map((a) => a.cost)),
        );
        expect(p.mana).toBe(s.payout());
    });
});
