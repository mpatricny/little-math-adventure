import type { MasteryData, Crystal, PlayerState } from '../../types';
import type { ArenaCrystalBonus } from '../../types/encounters';
import { LAKE_SITES, lakeHistory, lakeKnown, lakePet, type WorkshopRegion } from '../SilverpondRituals';
import tuning from '../../data/geodes.json';
import encounters from '../../../public/assets/data/encounters.json';
import sites from '../../../public/assets/data/puzzles/ritual-sites.json';
import { CATACOMB_FOX_PET, hasCatacombFox } from '../CatacombPetProgress';
import { DailyProgressSystem } from '../DailyProgressSystem';
import { ManaSystem } from '../ManaSystem';
import { curriculum, poolFor, sum, type Course, type Decks, type Geode, type Sockets } from './geodes.js';

export interface ForgeProgress {
    version: 1;
    decks: Decks;
    work?: {
        analyticsId?: string;
        analyticsSubmitted?: boolean;
        analyticsAssisted?: boolean;
        id: string;
        q: Geode;
        ids: Sockets;
        undo: { ids: Sockets; bag: number[] }[];
        // The ids above are indexes within these physical pieces. New winnings
        // append without invalidating the board. Never undo across a new award.
        pieces: string[];
    };
}
type Plan = { course: Course; prices: Record<string, number>; pieces: Record<string, number[]> };

// Hamilton-style allocation with a one-piece minimum. The order of the shares
// is stable so the encounter editor can reference individual physical pieces.
function distribute(total: number, weights: number[], course: Course) {
    const denominator = sum(weights);
    const values = weights.map(() => 1);
    for (let n = values.length; n < total; n++) {
        const deficits = values.map((value, i) =>
            course.combos.has(value + 1) ? weights[i] * total - value * denominator : -Infinity,
        );
        const best = Math.max(...deficits);
        if (!Number.isFinite(best)) throw Error('Geode exceeds available denominations');
        values[deficits.indexOf(best)]++;
    }
    return values;
}

// Share only immutable arithmetic and generated pools. Draw order and all
// physical pieces are personal, even for two children with the same profile.
const plans = new Map<string, Plan>();
const lakeRecipes = Object.fromEntries(LAKE_SITES.map(site => [site.petId, site]));
export function forgePlan(mastery: MasteryData, player?: PlayerState, region: WorkshopRegion = 'mathoria'): Plan {
    const course = curriculum(mastery, player?.puzzleProgress);
    const { band, max, subtraction, allowedSteps } = course.profile;
    const key = JSON.stringify([region, course.key, band, max, subtraction, allowedSteps]);
    const cached = plans.get(key);
    if (cached) return cached;
    const prices: Plan['prices'] = {},
        pieces: Plan['pieces'] = {};
    for (const [id, recipe] of Object.entries(region === 'silverpond' ? lakeRecipes : tuning.recipes)) {
        let cost = Math.min(tuning.targets[band][recipe.rank], max);
        while (cost >= 5 && poolFor(course, cost).length < 2) cost--;
        if (cost < 5) throw Error('No supported geode for ' + course.key);
        prices[id] = cost;
        pieces[id] = distribute(cost, recipe.shares, course);
    }
    const result = { course, prices, pieces };
    if (plans.size >= 4) plans.delete(plans.keys().next().value!);
    plans.set(key, result);
    return result;
}

export function personalDrop(
    source: NonNullable<ArenaCrystalBonus['geode']>,
    mastery: MasteryData,
    player: PlayerState,
) {
    return forgePlan(mastery, player).pieces[source.petId][source.index];
}

export function inventory(player: PlayerState) {
    return (player.crystals ??= { crystals: [], maxCapacity: 60 }).crystals;
}
export function loose(c: Crystal) {
    return c.mathoria && !c.locked && !c.ritualPetId && c.tier === 'shard';
}
export function lakeLoose(c: Crystal) {
    return !c.mathoria && !c.locked && !c.ritualPetId && c.tier === 'shard';
}
export function finishedGem(petId: string, value: number): Crystal {
    const gem = { ...piece(value), id: 'geode-' + petId + '-' + value, ritualPetId: petId };
    if (lakePet(petId)) delete gem.mathoria;
    return gem;
}
export function ritualCrystal(player: PlayerState, petId: string) {
    return player.crystals?.crystals.find(
        (c) =>
            c.ritualPetId === petId &&
            !!c.mathoria === !lakePet(petId) &&
            !c.locked &&
            c.tier === 'shard' &&
            c.id === 'geode-' + petId + '-' + c.value &&
            Number.isSafeInteger(c.value) &&
            c.value >= 5 &&
            c.value <= 50,
    );
}
export function piece(value: number): Crystal {
    const id = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    return { id, tier: 'shard', mathoria: true, value, locked: false, createdAt: Date.now() };
}
export function givePiece(player: PlayerState, value: number) {
    const shard = piece(value);
    inventory(player).push(shard);
    DailyProgressSystem.recordCrystal(player);
    return shard;
}
/** Called inside the same first-rescue transaction that equips the fox. */
export function foxFind(player: PlayerState, mastery: MasteryData) {
    const values = forgePlan(mastery, player).pieces[CATACOMB_FOX_PET];
    for (const value of values) givePiece(player, value);
    ManaSystem.add(player, tuning.firstFoxMana);
    return { values: [...values], mana: tuning.firstFoxMana };
}

// Reconcile earlier wins at the current arithmetic level, without replaying
// a victory, adding mana, or replacing a finished animal crystal. Only the
// difference is supplied. Optional perfect rewards never gate a ritual.
const arenas = Object.values(encounters.scenes.ArenaScene.arenas).filter(
    (a) => a.cityId === 'mathoria' && a.level <= sites.lastCatalogArena,
);
export function prepareForge(player: PlayerState, mastery: MasteryData) {
    const plan = forgePlan(mastery, player);
    const list = inventory(player);
    const old = !player.geodeForge;
    player.geodeForge ??= { version: 1, decks: {} };
    const complete = (level: number) =>
        player.arena?.completedArenaLevels?.includes(level) ||
        player.unlockedPets.includes('arena_level_' + level);
    const earned: number[] = [];
    function include(drops: { geode?: { petId: string; index: number }; tier: string }[]) {
        for (const { geode } of drops) {
            if (geode) {
                earned.push(plan.pieces[geode.petId][geode.index]);
            }
        }
    }
    for (const arena of arenas) {
        const all = complete(arena.level);
        for (const wave of arena.waves) {
            if (all || player.arena?.encounterResults?.[wave.id]?.completed)
                include(wave.completionBonus.firstCompletion.crystals);
        }
        if (all) include(arena.metadata.completionBonus.crystals);
    }
    if (hasCatacombFox(player)) {
        earned.push(...plan.pieces[CATACOMB_FOX_PET]);
    }
    const paid = sum(sites.sites.map(({ petId }) => (ritualCrystal(player, petId) ? plan.prices[petId] : 0)));
    const budget = sum(earned) - paid;
    // In saves from before the regional marker, underwater finds have no
    // provenance. Leave that inventory intact once Silverpond is accessible.
    if (old && !player.storyProgress?.hasUnlockedSilverpond && !player.underwaterProgress) {
        let missing = budget - sum(list.filter(loose).map((c) => c.value));
        for (const c of list) {
            if (!c.mathoria && !c.locked && c.tier === 'shard' && !c.ritualPetId && c.value <= missing) {
                c.mathoria = true;
                missing -= c.value;
            }
        }
    }
    reconcile(list, plan.course, earned, budget, false);
    // Old saves may have spent the unique seal on a retired amulet.
    if (
        complete(2) &&
        !ritualCrystal(player, 'pet_porcupine2') &&
        !list.some((c) => c.tier === 'special_porcupine')
    )
        list.push({ ...piece(1), tier: 'special_porcupine' });
    return plan;
}

/** A rescue makes its own material available. Count normal wave and exploration shards
 * first. Reopening the bench, undo and changing course never duplicate a rescued animal. */
export function prepareLakeForge(player: PlayerState, mastery: MasteryData) {
    const plan = forgePlan(mastery, player, 'silverpond');
    lakeHistory(player);
    const earned = LAKE_SITES.filter(site => lakeKnown(player, site) &&
        !ritualCrystal(player, site.petId) && !player.silverpondRituals?.completed.some(c => c.siteId === site.id) &&
        !(site.unlock === 'heart' && player.underwaterProgress?.depthCrystalClaimed))
        .flatMap(site => plan.pieces[site.petId]);
    reconcile(inventory(player), plan.course, earned, sum(earned), true);
    return plan;
}

function reconcile(list: Crystal[], course: Course, earned: number[], budget: number, lake: boolean) {
    const eligible = lake ? lakeLoose : loose;
    // A transfer from a higher band, or a legacy denomination, may need
    // smaller pieces. Preserve its value and leave locked/story items alone.
    const sizes = [...course.combos.keys()].reverse();
    function make(total: number) {
        while (total > 0) {
            const value = sizes.find((v) => v <= total)!;
            const chip = piece(value);
            if (lake) delete chip.mathoria;
            list.push(chip);
            total -= value;
        }
    }
    for (const c of list.filter(eligible)) {
        if (!course.combos.has(c.value)) {
            list.splice(list.indexOf(c), 1);
            if (Number.isSafeInteger(c.value) && c.value > 0 && c.value <= 100) make(c.value);
        }
    }
    // Restore the same denominations as the first clears, up to the exact deficit.
    let deficit = budget - sum(list.filter(eligible).map((c) => c.value));
    for (const value of earned) {
        if (deficit <= 0) break;
        make(Math.min(value, deficit));
        deficit -= value;
    }
}
