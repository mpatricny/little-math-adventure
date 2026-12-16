import { describe, it, expect } from 'vitest';
import {
    restoreRitualNetwork,
    createRitualNetwork,
    discoverRitualSites,
    completeRitualSite,
    syncRitualDiscovery,
    ritualNetworkLinks,
    validateRitualNetwork,
    validateRitualCatalog,
    RITUAL_SITES,
    type RitualDiscovery,
} from '../RitualNetwork';
import {
    createNumberWebRound,
    createRitualRound,
    RITUAL_ROUNDS,
    setNumberWebAnswer,
    submitNumberWeb,
    validateNumberWebRound,
    type NumberWebRound,
} from '../NumberWebSession';
const facts = (fox = false): RitualDiscovery => ({
    unlockedPets: [
        'slime_green',
        'purple_demon',
        'pink_beast',
        'leafy',
        ...(fox ? ['catacomb_creature_A'] : []),
    ],
    ownedPets: [],
    completedArenaLevels: [1, 2],
});
const profile = { band: 'A' as const, max: 5, subtraction: false, crossing: false, tier: 1 as const };
function solved(site: string, owners = ['sun'], count = RITUAL_ROUNDS) {
    const learners = owners.map((id) => ({ id, profile }));
    let r: NumberWebRound | undefined;
    for (let i = 0; i < count; i++) {
        const round = createRitualRound('round-' + site, site, learners, [], r);
        for (const id of owners) {
            const o = round.owners[id];
            for (const k of o.puzzle.unknowns)
                setNumberWebAnswer(round, id, o.instanceId, k, o.puzzle.solution[k]);
            submitNumberWeb(round, id, o.instanceId);
        }
        r = round;
    }
    return r!;
}
describe('ritual geography and route contract', () => {
    it('covers exactly the production pre-forest species and normalizes rescue evidence', () => {
        expect(validateRitualCatalog()).toEqual([]);
        expect(discoverRitualSites(facts())).toHaveLength(6);
        expect(discoverRitualSites(facts(true))).toHaveLength(7);
        expect(
            discoverRitualSites({
                unlockedPets: ['slime_tutorial_defeated', 'catacomb_creature_C'],
                ownedPets: [],
                completedArenaLevels: [],
            }),
        ).toEqual(['slime-spring', 'fox-den']);
        expect(RITUAL_SITES.some((s) => s.petId === 'pet_wolf')).toBe(false);
        expect(
            discoverRitualSites({ unlockedPets: [], ownedPets: [], completedArenaLevels: [1, 2] }),
        ).toHaveLength(6);
    });
    it('has one initial pillar, joins subsequent pillars, and only locates the crystal after all rituals', () => {
        const n = createRitualNetwork(facts(true), ['sun']);
        for (const [i, id] of n.requiredSiteIds.entries()) {
            const r = completeRitualSite(n, id, solved(id));
            expect(r.awakenedNow).toBe(true);
            expect(ritualNetworkLinks(n)).toHaveLength(i);
            expect(n.forestRouteOpened).toBe(i === 6);
            expect(n.forestCrystalLocated).toBe(i === 6);
            expect(validateRitualNetwork(n)).toEqual([]);
            expect(completeRitualSite(n, id, solved(id))).toEqual({ awakenedNow: false, openedNow: false });
        }
        expect(n).not.toHaveProperty('crystalClaimed');
    });
    it('requires the full catalog, including an as yet undiscovered fox', () => {
        const n = createRitualNetwork(facts(), ['sun']);
        expect(n.requiredSiteIds).toHaveLength(7);
        for (const id of n.discoveredSiteIds) completeRitualSite(n, id, solved(id));
        expect(n.forestRouteOpened).toBe(false);
        expect(() => completeRitualSite(n, 'fox-den', solved('fox-den'))).toThrow();
        syncRitualDiscovery(n, facts(true));
        expect(n.forestRouteOpened).toBe(false);
        expect(completeRitualSite(n, 'fox-den', solved('fox-den')).openedNow).toBe(true);
    });
    it('requires both owners and rejects tampered requirements', () => {
        const n = createRitualNetwork(facts(), ['sun', 'moon']),
            id = n.requiredSiteIds[0];
        expect(() => completeRitualSite(n, id, solved(id, ['stranger']))).toThrow();
        expect(() => completeRitualSite(n, id, solved(id, ['sun']))).toThrow();
        const pending = createNumberWebRound('x', id, [
            { id: 'sun', profile },
            { id: 'moon', profile },
        ]);
        const o = pending.owners.sun;
        for (const k of o.puzzle.unknowns)
            setNumberWebAnswer(pending, 'sun', o.instanceId, k, o.puzzle.solution[k]);
        submitNumberWeb(pending, 'sun', o.instanceId);
        expect(() => completeRitualSite(n, id, pending)).toThrow();
        completeRitualSite(n, id, solved(id, ['sun', 'moon']));
        const bad = structuredClone(n);
        bad.requiredSiteIds.pop();
        expect(validateRitualNetwork(bad)).toContain('Missing catalog ritual requirement');
        expect(() => completeRitualSite(bad, id, solved(id, ['sun', 'moon']))).toThrow();
    });
    it('requires three verifiable pairs and never opens a site from a plain web or a copied round', () => {
        const n = createRitualNetwork(facts(), ['sun', 'moon']);
        const id = n.requiredSiteIds[0],
            owners = n.ownerIds;
        expect(RITUAL_ROUNDS).toBe(3);
        for (const count of [1, 2]) {
            const partial = solved(id, owners, count);
            expect(partial.rewarded).toBe(false);
            expect(() => completeRitualSite(n, id, partial)).toThrow();
            partial.rewarded = true;
            expect(() => completeRitualSite(n, id, partial)).toThrow();
        }
        const complete = solved(id, owners);
        for (const damage of [
            (r: NumberWebRound) => {
                delete r.series;
            },
            (r: NumberWebRound) => {
                r.series!.previous[0].owners.sun.answers = {};
            },
            (r: NumberWebRound) => {
                delete r.series!.previous[0].owners.moon;
            },
            (r: NumberWebRound) => {
                r.series!.previous[1] = r.series!.previous[0];
            },
            (r: NumberWebRound) => {
                r.series!.previous[1].siteId = n.requiredSiteIds[1];
            },
            (r: NumberWebRound) => {
                r.series!.order = ['moon', 'moon'];
            },
        ]) {
            const broken = structuredClone(complete);
            damage(broken);
            expect(() => completeRitualSite(n, id, broken)).toThrow();
        }
        expect(n.awakenedSiteIds).toEqual([]);
        expect(validateNumberWebRound(complete)).toEqual([]);
        expect(completeRitualSite(n, id, complete).awakenedNow).toBe(true);
    });
    it('does not require an arena flag once every ritual is complete', () => {
        const n = createRitualNetwork(
            { ...facts(true), completedArenaLevels: [], ownedPets: ['pet_porcupine', 'pet_porcupine2'] },
            ['sun'],
        );
        for (const x of n.requiredSiteIds) completeRitualSite(n, x, solved(x));
        expect(n.forestRouteOpened).toBe(true);
    });
    it('preserves old open routes without claiming or revealing a new crystal', () => {
        const n = createRitualNetwork({ ...facts(), legacyForestOpen: true }, ['sun']);
        expect(n.forestRouteOpened).toBe(true);
        expect(n.forestCrystalLocated).toBe(false);
        expect(validateRitualNetwork(JSON.parse(JSON.stringify(n)))).toEqual([]);
    });
    it('keeps history while allowing a new partner in the next round', () => {
        const n = createRitualNetwork(facts(), ['sun', 'moon']);
        completeRitualSite(n, 'slime-spring', solved('slime-spring', ['sun', 'moon']));
        const next = restoreRitualNetwork(
            facts(),
            ['sun', 'star'],
            [{ siteId: 'slime-spring', roundId: n.completionIds['slime-spring'] }],
        );
        completeRitualSite(next, 'demon-grotto', solved('demon-grotto', ['sun', 'star']));
        expect(next.activationOrder).toEqual(['slime-spring', 'demon-grotto']);
        expect(validateRitualNetwork(next)).toEqual([]);
    });
});
