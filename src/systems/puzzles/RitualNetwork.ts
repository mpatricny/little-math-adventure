import catalog from '../../../public/assets/data/puzzles/ritual-sites.json';
import pets from '../../../public/assets/data/pets.json';
import encounters from '../../../public/assets/data/encounters.json';
import { isPetUnlocked } from '../PetCatalog';
import type { PetDefinition } from '../../types';
import { RITUAL_ROUNDS, validateNumberWebRound, type NumberWebRound } from './NumberWebSession';

export const RITUAL_SITES = catalog.sites;
export const RITUAL_MAP = catalog;
export type RitualSite = (typeof RITUAL_SITES)[number];
export interface RitualDiscovery {
    unlockedPets: string[];
    ownedPets: string[];
    perfectDefeats?: string[];
    completedArenaLevels: number[];
    /** A migration decision for a save whose route was already available, not an arena shortcut. */
    legacyForestOpen?: boolean;
}
export interface RitualNetwork {
    /** Participant identities are locked for the current round, never for a future partner. */
    version: 1;
    ownerIds: string[];
    discoveredSiteIds: string[];
    requiredSiteIds: string[];
    awakenedSiteIds: string[];
    activationOrder: string[];
    completionIds: Record<string, string>;
    forestRouteOpened: boolean;
    forestCrystalLocated: boolean;
    legacyRoute: boolean;
}
const ids = RITUAL_SITES.map((s) => s.id);
const knownId = (id: unknown): id is string => typeof id === 'string' && ids.includes(id);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
const validIds = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every(knownId) && new Set(v).size === v.length;

/** Coverage is derived from the production encounter and pet catalogs, not a second enemy roster. */
export function preForestPetIds(): string[] {
    const roster = new Set(
        Object.values(encounters.scenes.ArenaScene.arenas)
            .filter((a) => a.cityId === 'mathoria' && a.level <= catalog.lastCatalogArena)
            .flatMap((a) => a.waves.flatMap((w) => w.enemies.map((e) => e.enemyId))),
    );
    return pets
        .filter(
            (p) =>
                (p.unlockedByEnemy && roster.has(p.unlockedByEnemy)) ||
                (p.unlockedByArenaLevel !== undefined && p.unlockedByArenaLevel <= catalog.lastCatalogArena) ||
                p.unlockedByArenaLevels?.every((n) => n <= catalog.lastCatalogArena) ||
                p.id === 'pet_catacomb_A',
        )
        .map((p) => p.id);
}
export function validateRitualCatalog(): string[] {
    const errors: string[] = [],
        expected = preForestPetIds();
    if (!Number.isSafeInteger(RITUAL_ROUNDS) || RITUAL_ROUNDS < 1) errors.push('Invalid ritual round count');
    if (
        !same(
            expected,
            RITUAL_SITES.map((s) => s.petId),
        )
    )
        errors.push('Ritual sites do not cover the pre-forest pet catalog');
    if (new Set(ids).size !== ids.length || new Set(RITUAL_SITES.map((s) => s.petId)).size !== ids.length)
        errors.push('Duplicate ritual site or species');
    for (const s of RITUAL_SITES) {
        if (
            !pets.some((p) => p.id === s.petId) ||
            !Number.isFinite(s.map.x) ||
            !Number.isFinite(s.map.y) ||
            s.map.x < 70 ||
            s.map.x > catalog.mapSize.width - 70 ||
            s.map.y < 70 ||
            s.map.y > catalog.mapSize.height - 70
        )
            errors.push(`Invalid site ${s.id}`);
        for (const other of RITUAL_SITES)
            if (s !== other && Math.hypot(s.map.x - other.map.x, s.map.y - other.map.y) < 170)
                errors.push('Overlapping map targets');
    }
    return [...new Set(errors)];
}
/** Rescued/rewarded evidence also works when an old save lacks arena_level_N tokens. */
export function discoverRitualSites(facts: RitualDiscovery): string[] {
    const player = { ...facts, arena: { completedArenaLevels: facts.completedArenaLevels } };
    return RITUAL_SITES.filter((site) =>
        isPetUnlocked(pets.find((p) => p.id === site.petId) as PetDefinition, player),
    ).map((s) => s.id);
}
export function createRitualNetwork(facts: RitualDiscovery, ownerIds: string[]): RitualNetwork {
    if (
        !ownerIds.length ||
        ownerIds.length > 2 ||
        new Set(ownerIds).size !== ownerIds.length ||
        ownerIds.some((x) => !/^[a-zA-Z0-9_-]+$/.test(x) || ['__proto__', 'constructor', 'prototype'].includes(x))
    )
        throw new Error('Invalid ritual owners');
    const discovered = discoverRitualSites(facts),
        legacy = facts.legacyForestOpen === true;
    return {
        version: 1,
        ownerIds: [...ownerIds],
        discoveredSiteIds: discovered,
        requiredSiteIds: [...ids],
        awakenedSiteIds: [],
        activationOrder: [],
        completionIds: {},
        forestRouteOpened: legacy,
        forestCrystalLocated: false,
        legacyRoute: legacy,
    };
}

/** Rebuild the map from the compact save, never from a saved unlocked flag or a count. */
export function restoreRitualNetwork(
    facts: RitualDiscovery,
    ownerIds: string[],
    completed: { siteId: string; roundId: string }[],
): RitualNetwork {
    const state = createRitualNetwork(facts, ownerIds);
    for (const { siteId, roundId } of completed) {
        if (!knownId(siteId) || !roundId || state.awakenedSiteIds.includes(siteId)) continue;
        if (!state.discoveredSiteIds.includes(siteId)) state.discoveredSiteIds.push(siteId);
        awaken(state, siteId, roundId);
    }
    return state;
}
function awaken(state: RitualNetwork, siteId: string, roundId: string): boolean {
    state.awakenedSiteIds.push(siteId);
    state.activationOrder.push(siteId);
    state.completionIds[siteId] = roundId;
    if (!ids.every((id) => state.awakenedSiteIds.includes(id))) return false;
    const openedNow = !state.forestRouteOpened;
    state.forestRouteOpened = true;
    state.forestCrystalLocated = true; // Locating the crystal never claims the guardian's reward.
    return openedNow;
}
export function syncRitualDiscovery(state: RitualNetwork, facts: RitualDiscovery): void {
    if (validateRitualNetwork(state).length) throw new Error('Invalid ritual state');
    for (const id of discoverRitualSites(facts))
        if (!state.discoveredSiteIds.includes(id)) state.discoveredSiteIds.push(id);
}
export function completeRitualSite(
    state: RitualNetwork,
    siteId: string,
    round: NumberWebRound,
): { awakenedNow: boolean; openedNow: boolean } {
    if (validateRitualNetwork(state).length) throw new Error('Invalid ritual state');
    if (
        validateNumberWebRound(round).length ||
        !knownId(siteId) ||
        !state.discoveredSiteIds.includes(siteId) ||
        round.siteId !== siteId ||
        !same(Object.keys(round.owners), state.ownerIds) ||
        !round.series ||
        round.series.previous.length !== RITUAL_ROUNDS - 1 ||
        !round.rewarded
    )
        throw new Error('Ritual needs every round completed by every owner');
    if (state.awakenedSiteIds.includes(siteId)) return { awakenedNow: false, openedNow: false };
    return { awakenedNow: true, openedNow: awaken(state, siteId, round.series.id) };
}
/** Each new pillar joins its nearest earlier pillar. One pillar has no fake second endpoint. */
export function ritualNetworkLinks(state: RitualNetwork): Array<{ from: string; to: string }> {
    return state.activationOrder.slice(1).map((id, i) => {
        const site = RITUAL_SITES.find((s) => s.id === id)!;
        const nearest = state.activationOrder
            .slice(0, i + 1)
            .map((prev) => RITUAL_SITES.find((s) => s.id === prev)!)
            .sort(
                (a, b) =>
                    Math.hypot(a.map.x - site.map.x, a.map.y - site.map.y) -
                    Math.hypot(b.map.x - site.map.x, b.map.y - site.map.y),
            )[0];
        return { from: nearest.id, to: id };
    });
}
export function validateRitualNetwork(state: RitualNetwork): string[] {
    if (
        !state ||
        state.version !== 1 ||
        !Array.isArray(state.ownerIds) ||
        !state.ownerIds.length ||
        state.ownerIds.length > 2 ||
        state.ownerIds.some(
            (x) =>
                typeof x !== 'string' ||
                !/^[a-zA-Z0-9_-]+$/.test(x) ||
                ['__proto__', 'constructor', 'prototype'].includes(x),
        ) ||
        new Set(state.ownerIds).size !== state.ownerIds.length
    )
        return ['Malformed ritual ownership'];
    if (
        ![state.discoveredSiteIds, state.requiredSiteIds, state.awakenedSiteIds, state.activationOrder].every(
            validIds,
        ) ||
        !state.completionIds ||
        typeof state.completionIds !== 'object' ||
        Array.isArray(state.completionIds) ||
        [state.forestRouteOpened, state.forestCrystalLocated, state.legacyRoute].some((x) => typeof x !== 'boolean')
    )
        return ['Malformed ritual state'];
    const errors: string[] = [];
    if (
        !same(state.awakenedSiteIds, state.activationOrder) ||
        state.awakenedSiteIds.some(
            (id) =>
                !state.discoveredSiteIds.includes(id) ||
                !state.completionIds[id] ||
                typeof state.completionIds[id] !== 'string',
        ) ||
        Object.keys(state.completionIds).some((id) => !state.awakenedSiteIds.includes(id))
    )
        errors.push('Inconsistent ritual history');
    if (!same(state.requiredSiteIds, ids)) errors.push('Missing catalog ritual requirement');
    const complete = same(state.awakenedSiteIds, ids);
    if (state.forestRouteOpened !== (state.legacyRoute || complete) || state.forestCrystalLocated !== complete)
        errors.push('Inconsistent forest revelation');
    return errors;
}
