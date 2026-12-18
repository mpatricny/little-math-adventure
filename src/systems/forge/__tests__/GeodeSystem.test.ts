import { describe, expect, it } from 'vitest';
import encounters from '../../../../public/assets/data/encounters.json';
import type { PlayerState, SubAtomId } from '../../../types';
import type { ArenaCrystalBonus } from '../../../types/encounters';
import { awardCatacombFoxVictory, CATACOMB_FOX_PET } from '../../CatacombPetProgress';
import { canVisitForest } from '../../MathoriaProgress';
import { openWeb, ritualAccess, submitWeb, RITUAL_MANA, type Reader } from '../../puzzles/Pythia';
import { RITUAL_ROUNDS, setNumberWebAnswer, webTurn } from '../../puzzles/NumberWebSession';
import { webReviewMastery, WEB_PROGRESS_MODULES } from '../../puzzles/NumberWebProgression';
import {
    LAKE_GUARDIAN, LAKE_HEART, LAKE_SITES, hasLakePearl, lakeHistory, lakeKnown,
    lakeSealReady, lakeSurfaceReady, migrateLakeProgress, newLakeProgress,
} from '../../SilverpondRituals';
import {
    UNDERWATER_ROOMS, canEnterUnderwater, claimUnderwaterDepthCrystal, getUnderwaterProgress,
} from '../../UnderwaterProgressSystem';
import { forgeSession, type ForgeSession } from '../ForgeSession';
import {
    forgePlan,
    foxFind,
    givePiece,
    inventory,
    loose,
    lakeLoose,
    prepareLakeForge,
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

const surfaceArenas = Object.values(encounters.scenes.ArenaScene.arenas)
    .filter(a => a.cityId === 'silverpond').map(a => a.level);
function lakeReader(level?: SubAtomId) {
    const r = profile(level);
    r.player.arena.completedArenaLevels = [...surfaceArenas];
    r.player.storyProgress = { hasWaterBreathingScale:true } as PlayerState['storyProgress'];
    r.player.silverpondRituals = newLakeProgress();
    r.player.mana = 30;
    return r;
}
function restoreWater(p: PlayerState) {
    const water = getUnderwaterProgress(p);
    for(const room of Object.values(UNDERWATER_ROOMS)) {
        if(room.mechanism) (water.restoredMechanisms ??= []).push(room.mechanism.id);
        if(room.encounter && room.encounter.id !== LAKE_GUARDIAN)
            water.defeatedEncounters.push(room.encounter.id);
    }
    return water;
}
function lakeBench(r: Reader) {
    return forgeSession(r.player,r.mastery,()=>{},'silverpond');
}

describe('Silverpond — geology, rituals and permanent progress', () => {
    it('can visit another home mid-ritual and resume the right child after saving', () => {
        const a = lakeReader('A1');
        const b = { ...lakeReader('E2'), id: 'guest' };
        const readers = [a, b];
        for (const index of [0, 1]) {
            const bench = lakeBench(a);
            const target = bench.animals[index];
            expect(bench.start(target)).toBe(true);
            solve(bench);
            expect(bench.settle(target)).toBe('cut');
        }
        const start = a.player.mana!;
        const partner = b.player.mana;
        const [mill, baths] = LAKE_SITES;
        for (let turn = 0; turn < 2 * RITUAL_ROUNDS; turn++) {
            if (turn === 3) {
                expect(openWeb(readers, baths.id, 'baths')?.siteId).toBe(baths.id);
                for (const reader of readers) {
                    reader.player = JSON.parse(JSON.stringify(reader.player));
                    migrateLakeProgress(reader.player);
                }
            }
            const round = openWeb(readers, mill.id, 'mill-' + turn)!;
            const { id } = readers[turn % 2];
            expect(webTurn(round)).toMatchObject({ ownerId: id, solved: turn, total: 6 });
            expect(round.owners[a.id].profile.max).toBe(5);
            expect(round.owners[b.id].profile.max).toBe(20);
            expect(a.player.mana).toBe(start);
            const owner = round.owners[id];
            for (const key of owner.puzzle.unknowns)
                setNumberWebAnswer(round, id, owner.instanceId, key, owner.puzzle.solution[key]);
            expect(submitWeb(readers, round, id, 2300)?.correct).toBe(true);
            expect(submitWeb(readers, round, id, 2300)).toBeNull();
        }
        expect(a.player.mana).toBe(start - RITUAL_MANA);
        expect(b.player.mana).toBe(partner);
        for (const { player } of readers) {
            expect(lakeHistory(player).completed).toEqual([{ siteId: mill.id, roundId: 'mill-0' }]);
            expect(player.puzzleProgress?.results.number_web?.attempts).toHaveLength(3);
            expect(player.mathoriaRituals?.completed).toEqual([]);
        }
    });
    it.each(WEB_PROGRESS_MODULES)('has eight playable cuts, five surface rites, two seals and one heart at %s', level => {
        const r = lakeReader(level);
        const p = r.player;
        const reserve = [piece(3), {...piece(1), locked:true, mathoria:undefined}];
        inventory(p).push(...reserve);
        expect(lakeBench(r).animals.filter(a=>a.known)).toHaveLength(5);
        expect(canEnterUnderwater(p)).toBe(false);
        for (const [i, site] of LAKE_SITES.entries()) {
            if (i===5) {
                expect(canEnterUnderwater(p)).toBe(true);
                restoreWater(p);
                expect(lakeSealReady(p,'shell')).toBe(false);
                expect(lakeSealReady(p,'current')).toBe(false);
            }
            if (site.unlock==='heart') {
                expect(lakeKnown(p,site)).toBe(false);
                expect(hasLakePearl(p)).toBe(false);
                expect(lakeSealReady(p,'current')).toBe(true);
                expect(lakeSealReady(p,'shell')).toBe(true);
                getUnderwaterProgress(p).defeatedEncounters.push(LAKE_GUARDIAN);
                expect(hasLakePearl(p)).toBe(true);
                expect(claimUnderwaterDepthCrystal(p)).toBe(false);
            }
            const s = lakeBench(r);
            const animal = s.animals[i];
            expect(animal.known,site.petId).toBe(true);
            expect(ritualAccess(p,site).ready).toBe(false);
            expect(s.start(animal)).toBe(true);
            expect(poolFor(s.course,animal.cost).length).toBeGreaterThan(1);
            solve(s);
            expect(s.settle(animal)).toBe('cut');
            expect(s.settle(animal)).toBe(false);
            expect(ritualAccess(p,site).ready).toBe(true);
            if(i===7) expect(claimUnderwaterDepthCrystal(p)).toBe(false);
            awaken(r,animal);
            expect(ritualAccess(p,site).ready).toBe(false);
            if(i<4) expect(canEnterUnderwater(p)).toBe(false);
            expect(p.mathoriaRituals?.completed??[]).toEqual([]);
            expect(lakeHistory(p).completed).toHaveLength(i+1);
            r.player = structuredClone(p);
            migrateLakeProgress(r.player);
            expect(r.player.silverpondRituals?.legacyDive).toBeUndefined();
            expect(lakeBench(r).canMake(animal)).toBe(false);
            r.player = p;
        }
        expect(hasLakePearl(p)).toBe(false);
        expect(claimUnderwaterDepthCrystal(p)).toBe(true);
        expect(claimUnderwaterDepthCrystal(p)).toBe(false);
        expect(p.underwaterProgress?.depthCrystalInstalled).toBeFalsy();
        prepareLakeForge(p,r.mastery);
        expect(inventory(p).filter(lakeLoose)).toEqual([]);
        expect(inventory(p)).toEqual(expect.arrayContaining(reserve));
        expect(inventory(p).filter(c=>c.ritualPetId)).toHaveLength(LAKE_SITES.length);
    });
    it('never counts a scale or a partially restored machine as a new ritual', () => {
        const r=lakeReader();
        const p=r.player;
        const water=restoreWater(p);
        water.restoredMechanisms=[];
        migrateLakeProgress(p);
        expect(lakeSurfaceReady(p)).toBe(false);
        for(const site of LAKE_SITES.filter(s=>['current','shell'].includes(s.unlock))){
            const s=lakeBench(r);
            const a=s.animals[site.prop];
            expect(s.start(a)).toBe(true);
            solve(s);
            s.settle(a);
            expect(ritualAccess(p,site)).toMatchObject({crystal:true,known:true,mechanism:false,ready:false});
            expect(openWeb([r],site.id,'too-early')).toBeNull();
        }
    });
    it('grandfathers the actual access in a pre-ritual save once and never gives out a second pearl', () => {
        const r=lakeReader();
        const p=r.player;
        const water=restoreWater(p);
        water.defeatedEncounters.push(LAKE_GUARDIAN);
        water.depthCrystalClaimed=true;
        delete p.silverpondRituals;
        migrateLakeProgress(p);
        expect(canEnterUnderwater(p)).toBe(true);
        expect(lakeSealReady(p,'current')).toBe(true);
        expect(lakeSealReady(p,'shell')).toBe(true);
        expect(hasLakePearl(p)).toBe(false);
        expect(ritualAccess(p,LAKE_HEART).awake).toBe(true);
        expect(claimUnderwaterDepthCrystal(p)).toBe(false);
        const s=lakeBench(r);
        expect(s.canMake(s.animals[LAKE_HEART.prop])).toBe(false);
    });
});
