import type { PlayerState, PetDefinition } from '../types';
import type { ForgeProgress } from './forge/GeodeSystem';
import type { MathoriaProgress } from './MathoriaProgress';
import { ritualDraftKey } from './MathoriaProgress';
import { isPetUnlocked } from './PetCatalog';
import lake from '../../public/assets/data/puzzles/silverpond-sites.json';
import rooms from '../../public/assets/data/underwater-rooms.json';
import encounters from '../../public/assets/data/encounters.json';
import pets from '../../public/assets/data/pets.json';
import enemies from '../../public/assets/data/enemies.json';

export type WorkshopRegion = 'mathoria' | 'silverpond';
export type LakeSeal = 'current' | 'shell';
export type LakeProgress = Pick<
    MathoriaProgress,
    'version' | 'completed' | 'ritual' | 'paused' | 'lesson'
> & {
    forge: ForgeProgress;
    /** Compatibility is granted once at migration. New wins never set it. */
    legacyDive?: true;
    legacySeals?: LakeSeal[];
};
export const LAKE_SITES = lake.sites;
export type LakeSite = (typeof LAKE_SITES)[number];
export const LAKE_SURFACE = LAKE_SITES.filter((s) => s.unlock === 'surface');
export const LAKE_HEART = LAKE_SITES.find((s) => s.unlock === 'heart')!;
export const LAKE_GUARDIAN = rooms.rooms.sp_lake_heart.encounter.id;
const species = new Map(pets.map((p) => [p.id, p as PetDefinition]));
const base = new Map(enemies.map((e) => [e.id, e.baseEnemyId ?? e.id]));
const fights = Object.values(encounters.scenes.UnderwaterRoomScene.rooms).flatMap((r) => r.encounters);
const arenas = Object.values(encounters.scenes.ArenaScene.arenas).filter((a) => a.cityId === 'silverpond');
const seals = Object.values(rooms.rooms).flatMap((r) =>
    'mechanism' in r && 'seal' in r.mechanism
        ? [{ id: r.mechanism.id, key: r.mechanism.seal as LakeSeal }]
        : [],
);

export function lakeSite(id: string) {
    return LAKE_SITES.find((s) => s.id === id);
}
export function lakePet(id: string) {
    return LAKE_SITES.find((s) => s.petId === id);
}
export function newLakeProgress(): LakeProgress {
    return { version: 1, completed: [], forge: { version: 1, decks: {} } };
}
export function lakeHistory(player: PlayerState) {
    return (player.silverpondRituals ??= newLakeProgress());
}
export function lakeAwake(player: Pick<PlayerState, 'silverpondRituals'>, id: string) {
    return player.silverpondRituals?.completed.some((c) => c.siteId === id && !!c.roundId) === true;
}
export function lakeSurfaceReady(player: Pick<PlayerState, 'silverpondRituals'>) {
    return (
        player.silverpondRituals?.legacyDive === true || LAKE_SURFACE.every((s) => lakeAwake(player, s.id))
    );
}
export function guardianCalmed(player: PlayerState) {
    return !!player.underwaterProgress?.defeatedEncounters.includes(LAKE_GUARDIAN);
}
/** The unique raw pearl is a story receipt. No farmable second item on reload or on the trip to the bench. */
export function hasLakePearl(player: PlayerState) {
    return (
        guardianCalmed(player) &&
        !player.underwaterProgress?.depthCrystalClaimed &&
        !player.underwaterProgress?.depthCrystalInstalled &&
        !lakeAwake(player, LAKE_HEART.id)
    );
}
export function lakeMechanismReady(player: PlayerState, kind: string) {
    return seals.some((s) => s.key === kind && player.underwaterProgress?.restoredMechanisms?.includes(s.id));
}
export function lakeSealReady(player: PlayerState, key: LakeSeal) {
    return (
        lakeMechanismReady(player, key) &&
        (player.silverpondRituals?.legacySeals?.includes(key) ||
            LAKE_SITES.some((s) => s.unlock === key && lakeAwake(player, s.id)))
    );
}
export function lakeKnown(player: PlayerState, site: LakeSite) {
    if (lakeAwake(player, site.id)) return true;
    if (site.unlock === 'heart')
        return guardianCalmed(player) || !!player.underwaterProgress?.depthCrystalClaimed;
    const pet = species.get(site.petId)!;
    const found = (e: { enemyId: string }) => base.get(e.enemyId) === pet.unlockedByEnemy;
    return (
        isPetUnlocked(pet, player) ||
        arenas.some((a) =>
            a.waves.some(
                (w) =>
                    w.enemies.some(found) &&
                    (player.arena?.completedArenaLevels?.includes(a.level) ||
                        player.unlockedPets?.includes('arena_level_' + a.level) ||
                        player.arena?.encounterResults?.[w.id]?.completed),
            ),
        ) ||
        fights.some(
            (f) => f.enemies.some(found) && player.underwaterProgress?.defeatedEncounters.includes(f.id),
        )
    );
}
export function lakeReadyForRitual(player: PlayerState, site: LakeSite) {
    if (site.unlock === 'surface') return true;
    if (site.unlock === 'heart') return hasLakePearl(player);
    return lakeMechanismReady(player, site.unlock);
}
export function lakeNetwork(player: PlayerState) {
    const ids = LAKE_SITES.filter((s) => lakeKnown(player, s)).map((s) => s.id);
    const order = lakeHistory(player)
        .completed.filter((c) => ids.includes(c.siteId))
        .map((c) => c.siteId);
    return {
        discoveredSiteIds: ids,
        awakenedSiteIds: order,
        activationOrder: order,
        forestCrystalLocated: false,
    };
}

export function migrateLakeProgress(player: PlayerState) {
    const old = player.silverpondRituals;
    const data = old?.version === 1 ? old : newLakeProgress();
    const water = player.underwaterProgress;
    if (!old) {
        if (
            player.storyProgress?.hasWaterBreathingScale ||
            water?.active ||
            water?.visitedRooms?.length ||
            water?.depthCrystalClaimed ||
            water?.depthCrystalInstalled ||
            arenas.some(
                (a) => a.cityArenaLevel === 3 && player.arena?.completedArenaLevels?.includes(a.level),
            )
        ) {
            data.legacyDive = true;
        }
        const keys = seals.filter((s) => water?.restoredMechanisms?.includes(s.id)).map((s) => s.key);
        if (keys.length) data.legacySeals = keys;
    }
    const seen = new Set<string>();
    data.completed = (Array.isArray(data.completed) ? data.completed : []).filter((c) => {
        if (!c || !lakeSite(c.siteId) || seen.has(c.siteId) || typeof c.roundId !== 'string' || !c.roundId)
            return false;
        seen.add(c.siteId);
        return true;
    });
    if (data.forge?.version !== 1 || !data.forge.decks) data.forge = newLakeProgress().forge;
    if (data.ritual && (!lakeSite(data.ritual.siteId) || seen.has(data.ritual.siteId))) delete data.ritual;
    for (const [key, draft] of Object.entries(data.paused ?? {})) {
        if (
            !draft?.owners ||
            draft.rewarded ||
            !lakeSite(draft.siteId) ||
            seen.has(draft.siteId) ||
            key !== ritualDraftKey(draft.siteId, Object.keys(draft.owners))
        )
            delete data.paused![key];
    }
    player.silverpondRituals = data;
}
