import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerState } from '../../types';
import { JourneySystem } from '../JourneySystem';

const fixture = vi.hoisted(() => ({
    players: [] as PlayerState[], active: 0, coop: false, save: vi.fn(),
}));
vi.mock('../GameStateManager', () => ({ GameStateManager: {
    getInstance: () => ({ getPlayer: () => fixture.players[fixture.active], save: fixture.save }),
} }));
vi.mock('../CoopSessionManager', () => ({ CoopSessionManager: {
    getInstance: () => ({
        isCoopActive: () => fixture.coop,
        readPartnerSnapshot: () => fixture.coop ? fixture.players[1 - fixture.active] : null,
        savePartnerHealth: (id: string, before: number, hp: number) => {
            const guest = fixture.players[1];
            if (guest.gameplayProfileId !== id || guest.hp !== before || !fixture.save()) return false;
            guest.hp = hp;
            return true;
        },
        resetBattleState: vi.fn(),
        forBothPlayers: (action: () => void) => {
            for (const index of [0, 1]) { fixture.active = index; action(); }
            fixture.active = 0;
        },
        activatePlayerA: () => { fixture.active = 0; },
        activatePlayerB: () => { fixture.active = 1; },
    }),
} }));
vi.mock('../ProgressionSystem', () => ({ ProgressionSystem: {
    spendCoins: vi.fn(), awardBattleCoin: (p: PlayerState, amount: number) => { p.coins.copper += amount; },
} }));

function reloadJourney() {
    (JourneySystem as any).instance = undefined;
    return JourneySystem.getInstance();
}

function reachedCamp() {
    const journey = JourneySystem.getInstance();
    journey.startRoomJourney('verdant_forest', 'forest_edge', true);
    journey.setObjectState('forest_edge', 'wolf_1', { interacted: true, defeated: true });
    journey.setObjectState('forest_riddle', 'bridge', { interacted: true, completed: true });
    journey.setObjectState('forest_camp', 'chest_simple', { interacted: true, looted: true });
    journey.addRewards(0, 40);
    journey.setCurrentRoom('forest_camp');
    journey.unlockWaypoint('forest_camp');
    return journey;
}

beforeEach(() => {
    fixture.active = 0;
    fixture.coop = false;
    fixture.save.mockReset().mockReturnValue(true);
    fixture.players = [7, 11].map((hp, index) => ({
        gameplayProfileId: 'player-' + index,
        hp, maxHp: 20, attack: 4, equippedWeapon: 'sword_reinforced',
        coins: { copper: 0, silver: 0, gold: 0, pouch: 0 },
    } as PlayerState));
    reloadJourney();
});

describe('forest camp / town round trip', () => {
    it('persists the reached camp and all run progress across a reload without charging or rolling back town changes', () => {
        let journey = reachedCamp();
        const before = structuredClone(journey.getJourneyState()!);
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(true);
        expect(journey.hasActiveJourney()).toBe(false);
        expect(fixture.save).toHaveBeenCalled();
        expect(fixture.players[0].suspendedForestJourney?.roomStates).toEqual(before.roomStates);
        fixture.players = JSON.parse(JSON.stringify(fixture.players));
        const player = fixture.players[0];
        player.hp = 20; // Town healing must not be reverted to the checkpoint's 7 HP.
        player.equippedWeapon = 'sword_iron';
        const townPlayer = structuredClone(player);
        journey = reloadJourney();
        expect(journey.getTownReturnWaypoint('other_journey')).toBeNull();
        expect(journey.getTownReturnWaypoint('verdant_forest')).toBe('forest_camp');
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(true);
        expect(journey.getJourneyState()).toMatchObject({
            currentRoom: 'forest_camp', roomStates: before.roomStates, totalGold: 40,
            startedAt: before.startedAt, unlockedWaypoints: ['forest_camp'],
        });
        const { suspendedForestJourney: _, ...expectedPlayer } = townPlayer;
        const { forestCamps, ...after } = player;
        expect(after).toEqual(expectedPlayer);
        expect(forestCamps?.solo).toMatchObject({ totalGold: 40, lastSavePoint: { room: 'forest_camp', hp: 20 } });
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(false);
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(true);
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(true);
        expect(journey.getJourneyState()?.totalGold).toBe(40);
        expect(journey.isObjectLooted('forest_camp', 'chest_simple')).toBe(true);
    });

    it('stores a co-op world only on A and never resumes another profile’s checkpoint', () => {
        fixture.coop = true;
        const journey = reachedCamp();
        const otherRun = { ...structuredClone(journey.getJourneyState()!), journeyId: 'other_run' };
        fixture.players[1].suspendedForestJourney = otherRun;
        fixture.active = 1;
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(true);
        expect(fixture.active).toBe(0);
        expect(fixture.players[0].suspendedForestJourney?.lastSavePoint).toMatchObject({ hp: 7, hpB: 11 });
        expect(fixture.players[1].suspendedForestJourney).toEqual(otherRun);
        fixture.coop = false;
        fixture.active = 1;
        expect(journey.getTownReturnWaypoint('verdant_forest')).toBeNull();
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(false);
        fixture.active = 0;
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(true);
        expect(fixture.players[1].suspendedForestJourney).toEqual(otherRun);
    });

    it('does not pause an unreached waypoint, a different room or a completed/failed run', () => {
        const journey = JourneySystem.getInstance();
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(false);
        journey.startRoomJourney('verdant_forest', 'forest_edge', true);
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(false);
        journey.setCurrentRoom('forest_camp');
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(false);
        journey.unlockWaypoint('forest_camp');
        journey.getJourneyState()!.completed = true;
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(false);
        journey.getJourneyState()!.completed = false;
        journey.getJourneyState()!.failed = true;
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(false);
        expect(fixture.players[0].suspendedForestJourney).toBeUndefined();
    });
});

function arrive() {
    const journey = JourneySystem.getInstance();
    journey.startRoomJourney('verdant_forest', 'forest_edge', true);
    journey.setObjectState('forest_riddle', 'bridge_riddle', { completed: true });
    expect(journey.arriveAtCamp()).toBe(true);
    return journey;
}

function reloadProfiles() {
    fixture.players = JSON.parse(JSON.stringify(fixture.players));
    return reloadJourney();
}

describe('campfire checkpoint', () => {
    it('can reload a cold arrival and only announces a successfully saved fire', () => {
        let journey = arrive();
        expect(journey.getJourneyState()?.lastSavePoint?.room).toBe('forest_edge');
        expect(journey.openCampChest('chest_simple', 40)).toBe(false);
        expect(journey.restAtCamp(100)).toBe(false);
        expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(false);
        expect(journey.retryFromCamp('forest_camp')).toBe(false);
        fixture.save.mockReturnValueOnce(false);
        expect(journey.lightCampfire()).toBe(false);
        journey = reloadProfiles();
        expect(journey.resumeForestCamp()).toBe(true);
        expect(journey.isWaypointUnlocked('forest_camp')).toBe(false);
        expect(journey.lightCampfire()).toBe(true);
        expect(journey.lightCampfire()).toBe(false);
        expect(fixture.players[0].hp).toBe(7);
        expect(journey.getJourneyState()?.lastSavePoint).toMatchObject({ room: 'forest_camp', hp: 7 });
        expect(journey.restAtCamp(100)).toBe(true);
        expect(journey.getJourneyState()?.lastSavePoint?.hp).toBe(20);
        journey = reloadProfiles();
        expect(journey.resumeForestCamp()).toBe(true);
        expect(journey.lightCampfire()).toBe(false);
    });

    it.each(['solo', 'guest', 'host'])('retries healing without losing the previous checkpoint if saving fails on %s', seat => {
        fixture.coop = seat !== 'solo';
        const journey = arrive();
        expect(journey.lightCampfire()).toBe(true);
        const point = structuredClone(journey.getJourneyState()?.lastSavePoint);
        if (seat === 'host') fixture.save.mockReturnValueOnce(true);
        fixture.save.mockReturnValueOnce(false);
        expect(journey.restAtCamp(100)).toBe(false);
        expect(fixture.players.map(p => p.hp)).toEqual([7, 11]);
        expect(journey.getJourneyState()?.lastSavePoint).toEqual(point);
        expect(journey.restAtCamp(100)).toBe(true);
        expect(fixture.players.map(p => p.hp)).toEqual([20, fixture.coop ? 20 : 11]);
        expect(journey.getJourneyState()?.lastSavePoint?.hp).toBe(20);
    });

    it('does not duplicate the chest, town visit or final purse, including a failed save', () => {
        let journey = arrive();
        journey.lightCampfire();
        fixture.save.mockReturnValueOnce(false);
        expect(journey.openCampChest('chest_simple', 40)).toBe(false);
        expect(journey.openCampChest('chest_simple', 40)).toBe(true);
        for (let i = 0; i < 2; i++) {
            fixture.save.mockReturnValueOnce(false);
            expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(false);
            expect(journey.getTownReturnWaypoint('verdant_forest')).toBeNull();
            expect(journey.pauseRoomJourneyAtWaypoint('forest_camp')).toBe(true);
            journey = reloadProfiles();
            expect(journey.resumeForestCamp()).toBe(false);
            fixture.players[0].equippedWeapon = 'sword_iron';
            fixture.save.mockReturnValueOnce(false);
            expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(false);
            expect(journey.getTownReturnWaypoint('verdant_forest')).toBe('forest_camp');
            expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(true);
            expect(journey.getTownReturnWaypoint('verdant_forest')).toBeNull();
            expect(journey.openCampChest('chest_simple', 40)).toBe(false);
            expect(journey.getJourneyState()?.totalGold).toBe(40);
            expect(fixture.players[0].coins.copper).toBe(0);
        }
        journey.completeRoomJourney();
        journey.completeRoomJourney();
        expect(fixture.players[0].coins.copper).toBe(40);
        expect(reloadProfiles().resumeForestCamp()).toBe(false);
    });

    it('a restart preserves the attempt, actual defeat resets both puzzles and the enemy but keeps receipts', () => {
        let journey = arrive();
        journey.lightCampfire();
        const store = journey.getPuzzleStore();
        for (const key of ['forest_riddle:bridge', 'ancient_bridge:bridge', 'guardian_lair:offering']) {
            store[key] = { completed: true } as typeof store[string];
        }
        journey.setCurrentRoom('ancient_grove');
        journey.setObjectState('ancient_grove', 'treant_1', { defeated: true });
        expect(journey.claimForestReward('ancient_grove', 'treant_1', 'coins')).toBe(true);
        journey.setCurrentRoom('ancient_bridge');
        journey.setObjectState('ancient_bridge', 'bridge_riddle', { completed: true });
        expect(journey.claimForestReward('ancient_bridge', 'bridge_riddle', 'mana')).toBe(true);
        journey.setCurrentRoom('guardian_lair');
        journey.setObjectState('guardian_lair', 'puzzle_offering', { completed: true });
        expect(journey.claimForestReward('guardian_lair', 'puzzle_offering', 'ritual')).toBe(true);
        journey = reloadProfiles();
        expect(journey.resumeForestCamp()).toBe(true);
        expect(journey.isObjectDefeated('ancient_grove', 'treant_1')).toBe(true);
        expect(journey.getPuzzleStore()['guardian_lair:offering']).toBeTruthy();
        const player = fixture.players[0];
        player.potions = 0;
        player.maxHp = 6;
        player.hp = 0;
        player.foxAbilityBattle = {} as PlayerState['foxAbilityBattle'];
        journey.setCurrentRoom('guardian_lair');
        expect(journey.retryFromCamp('guardian_lair')).toBe(true);
        expect(journey.retryFromCamp('guardian_lair')).toBe(false);
        expect(player).toMatchObject({ hp: 6, status: 'healthy', potions: 0 });
        expect(player.foxAbilityBattle).toBeUndefined();
        journey = reloadProfiles();
        expect(journey.resumeForestCamp()).toBe(true);
        expect(journey.getJourneyState()?.camp?.attempt).toBe(2);
        expect(Object.keys(journey.getPuzzleStore())).toEqual(['forest_riddle:bridge']);
        expect(journey.getObjectState('forest_riddle', 'bridge_riddle')?.completed).toBe(true);
        expect(journey.isObjectDefeated('ancient_grove', 'treant_1')).toBe(false);
        expect(journey.getObjectState('ancient_bridge', 'bridge_riddle')).toBeUndefined();
        expect(journey.getObjectState('guardian_lair', 'puzzle_offering')).toBeUndefined();
        expect(journey.openCampChest('chest_simple', 40)).toBe(true);
        journey.setCurrentRoom('ancient_grove');
        expect(journey.claimForestReward('ancient_grove', 'treant_1', 'coins')).toBe(false);
        expect(journey.claimForestReward('ancient_grove', 'treant_1', 'perfect')).toBe(true);
        expect(journey.claimForestReward('ancient_grove', 'treant_1', 'perfect')).toBe(false);
        journey.setCurrentRoom('ancient_bridge');
        expect(journey.claimForestReward('ancient_bridge', 'bridge_riddle', 'mana')).toBe(false);
        journey.setCurrentRoom('guardian_lair');
        expect(journey.claimForestReward('guardian_lair', 'puzzle_offering', 'ritual')).toBe(false);
    });

    it('separates solo, pair, replacement guest, and per-hero battle receipts', () => {
        const solo = arrive();
        solo.lightCampfire();
        solo.openCampChest('chest_simple', 40);
        fixture.coop = true;
        let journey = arrive();
        journey.lightCampfire();
        expect(journey.getJourneyState()?.lastSavePoint).toMatchObject({ hp: 7, hpB: 11 });
        journey.setCurrentRoom('ancient_grove');
        for (const i of [0, 1]) {
            fixture.active = i;
            expect(journey.claimForestReward('ancient_grove', 'treant_1', 'coins')).toBe(true);
            fixture.players[i].hp = 0;
        }
        expect(journey.retryFromCamp('ancient_grove')).toBe(true);
        expect(fixture.players.map(p => p.hp)).toEqual([7, 11]);
        expect(fixture.active).toBe(0);
        fixture.players[1].gameplayProfileId = 'replacement';
        expect(reloadProfiles().resumeForestCamp()).toBe(false);
        fixture.players[1].gameplayProfileId = 'player-1';
        journey = reloadProfiles();
        expect(journey.resumeForestCamp()).toBe(true);
        expect(journey.getJourneyState()?.totalGold).toBe(0);
        fixture.players[1].maxHp = 24;
        expect(journey.restAtCamp(100)).toBe(true);
        expect(journey.getJourneyState()?.lastSavePoint).toMatchObject({ hp: 20, hpB: 24 });
        journey.setCurrentRoom('ancient_grove');
        for (const i of [0, 1]) {
            fixture.active = i;
            expect(journey.claimForestReward('ancient_grove', 'treant_1', 'coins')).toBe(false);
        }
        fixture.active = 0;
        fixture.coop = false;
        journey = reloadProfiles();
        expect(journey.resumeForestCamp()).toBe(true);
        expect(journey.getJourneyState()?.totalGold).toBe(40);
    });

    it('imports a previously reached waypoint without speech or paying the old tree or chest', () => {
        let journey = reachedCamp();
        journey.setObjectState('ancient_grove', 'treant_1', { defeated: true });
        journey.pauseRoomJourneyAtWaypoint('forest_camp');
        journey = reloadProfiles();
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(true);
        expect(journey.arriveAtCamp()).toBe(true);
        expect(journey.lightCampfire()).toBe(false);
        expect(journey.openCampChest('chest_simple', 40)).toBe(false);
        journey.setCurrentRoom('ancient_grove');
        expect(journey.claimForestReward('ancient_grove', 'treant_1', 'coins')).toBe(false);
        journey.setCurrentRoom('ancient_bridge');
        expect(journey.claimForestReward('ancient_bridge', 'bridge_riddle', 'mana')).toBe(true);
    });

    it('never leaves a gap between consuming a legacy town save and loading its lit camp', () => {
        let journey = reachedCamp();
        journey.pauseRoomJourneyAtWaypoint('forest_camp');
        journey = reloadProfiles();
        fixture.save.mockReturnValueOnce(false);
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(false);
        expect(journey.getTownReturnWaypoint('verdant_forest')).toBe('forest_camp');
        expect(fixture.players[0].forestCamps).toBeUndefined();
        expect(journey.resumeRoomJourneyFromTown('verdant_forest')).toBe(true);
        // Aborted scene transition. No arriveAtCamp() call before the next reload.
        journey = reloadProfiles();
        expect(journey.resumeForestCamp()).toBe(true);
        expect(journey.lightCampfire()).toBe(false);
        expect(journey.getJourneyState()?.totalGold).toBe(40);
        expect(journey.openCampChest('chest_simple', 40)).toBe(false);
    });
});
