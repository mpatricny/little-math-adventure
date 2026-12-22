import type { PlayerState } from '../types';
import type { JourneyState } from './JourneySystem';

export const CAMP_ROOM = 'forest_camp';
export const FOREST_JOURNEY = 'verdant_forest';
const repeatRooms = ['ancient_grove', 'ancient_bridge', 'guardian_lair'];

export interface ForestCamp {
    runId: string;
    owner: string;
    party: string;
    inTown: boolean;
    attempt: number;
    /** Receipts belong to the run, never to an attempt or a puzzle seed. */
    claims: string[];
    inherited?: string[];
}

export type CampJourney = JourneyState & { camp: ForestCamp };
export type ForestReward = 'coins' | 'first' | 'perfect' | 'practice' | 'mana' | 'ritual';

/** Suspended saves from before the receipt ledger only prove rewards for finished objects.
 * A first perfect remains governed by each hero's own permanent defeat history. */
export function legacyCampClaims(run: JourneyState): string[] {
    const claims: string[] = [];
    if (run.roomStates?.ancient_grove?.treant_1?.defeated) {
        claims.push('ancient_grove/treant_1/coins', 'ancient_grove/treant_1/first');
    }
    if (run.roomStates?.ancient_bridge?.bridge_riddle?.completed) claims.push('ancient_bridge/bridge_riddle/mana');
    if (run.roomStates?.guardian_lair?.puzzle_offering?.completed) claims.push('guardian_lair/puzzle_offering/ritual');
    return claims;
}

export function savedCamp(player: PlayerState, party: string): CampJourney | undefined {
    const run = player.forestCamps?.[party];
    if (run?.journeyId !== FOREST_JOURNEY || run.completed || run.failed || !run.camp
        || run.camp.party !== party || run.camp.owner !== player.gameplayProfileId
        || !run.camp.runId || !Array.isArray(run.camp.claims)) return;
    if (run.camp.inTown && !run.unlockedWaypoints?.includes(CAMP_ROOM)) return;
    return run as CampJourney;
}

/** Commit this with the recipient's inventory. A guest may also lead an unrelated expedition. */
export function claimOnce(camp: ForestCamp, player: PlayerState, key: string): boolean {
    if (camp.inherited?.includes(key)) return false;
    let receipts = camp.claims;
    if (player.gameplayProfileId !== camp.owner) {
        if (camp.party !== 'with:' + player.gameplayProfileId) return false;
        const guest = player.forestGuestRewards ??= {};
        if (guest[camp.owner]?.runId !== camp.runId) guest[camp.owner] = { runId: camp.runId, claims: [] };
        receipts = guest[camp.owner].claims;
    }
    if (receipts.includes(key)) return false;
    receipts.push(key);
    return true;
}

export function canRetryAtCamp(run: JourneyState | null, roomId: string): run is CampJourney {
    return !!run?.camp && !run.camp.inTown && !run.completed && run.journeyId === FOREST_JOURNEY
        && run.currentRoom === roomId && repeatRooms.includes(roomId)
        && run.lastSavePoint?.room === CAMP_ROOM && !!run.unlockedWaypoints?.includes(CAMP_ROOM);
}

/** Leave the first bridge, loot, equipment, preparations and learning history intact. */
export function restartAfterCamp(run: CampJourney): void {
    for (const room of repeatRooms) {
        if (run.roomStates) delete run.roomStates[room];
        for (const key of Object.keys(run.puzzles ?? {})) {
            if (key.startsWith(room + ':')) delete run.puzzles![key];
        }
    }
    run.camp.attempt++;
    run.currentRoom = CAMP_ROOM;
    run.failed = false;
}

export function restoreCampHealth(player: PlayerState, hp: number): void {
    player.hp = Math.max(1, Math.min(hp, player.maxHp));
    player.status = 'healthy';
}
