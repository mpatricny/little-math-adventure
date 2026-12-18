import { lakeSealReady } from './SilverpondRituals';
import type { PlayerState } from '../types';
import {
    UNDERWATER_ROOMS, canClaimDepthCrystal, canUseUnderwaterExit, canRestoreUnderwaterMechanism,
    canOpenUnderwaterChest, getUnderwaterProgress,
} from './UnderwaterProgressSystem';

export type UnderwaterHotspotTarget =
    | { kind: 'exit' | 'arrival'; id: string }
    | { kind: 'mechanism' | 'bell' | 'chest' | 'guardian' | 'rest' | 'crystal' };
export type UnderwaterWaymarkIcon = 'arrow' | 'hand' | 'replay' | 'sword' | 'heart';

export interface UnderwaterHotspotState {
    purpose: UnderwaterHotspotTarget['kind'];
    state: 'available' | 'blocked' | 'revealing' | 'complete' | 'replay' | 'arrival';
    icon: UnderwaterWaymarkIcon | null;
    action: 'enter' | 'puzzle' | 'battle' | 'rest' | 'claim' | 'resonate' | 'hint' | 'none';
    flow?: boolean;
}

/** The host world's actual click rules also own every idle visual indication. */
export function underwaterHotspotState(
    player: PlayerState,
    roomId: string,
    target: UnderwaterHotspotTarget,
): UnderwaterHotspotState {
    const room = UNDERWATER_ROOMS[roomId];
    const progress = getUnderwaterProgress(player);
    const state = (
        status: UnderwaterHotspotState['state'],
        icon: UnderwaterWaymarkIcon | null,
        action: UnderwaterHotspotState['action'],
    ): UnderwaterHotspotState => ({ purpose: target.kind, state: status, icon, action });

    if (!room) return state('complete', null, 'none');
    if (target.kind === 'arrival') {
        const arrival = room.arrivals?.find(arrival => arrival.id === target.id);
        const flow = !!arrival && !!progress.restoredMechanisms?.includes(arrival.requiresMechanism);
        if (flow && lakeSealReady(player, 'current'))
            return { ...state('available', 'arrow', 'enter'), flow };
        return { ...state('arrival', null, 'none'), flow };
    }
    if (target.kind === 'exit') {
        const exit = room.exits.find(exit => exit.id === target.id);
        if (!exit) return state('complete', null, 'none');
        if (!canUseUnderwaterExit(player, roomId, target.id)) return state('blocked', null, 'hint');
        const gated = exit.requiresBell || exit.requiresShortcut || exit.requiresMechanism
            || exit.requiresEncounter || exit.requiresSeals;
        if (gated && !progress.revealedPassages?.includes(`${roomId}:${target.id}`)) {
            return state('revealing', null, 'none');
        }
        return state('available', 'arrow', 'enter');
    }
    if (target.kind === 'mechanism') {
        if (!room.mechanism) return state('complete', null, 'none');
        if (!canRestoreUnderwaterMechanism(player, roomId)) return state('blocked', null, 'hint');
        return progress.restoredMechanisms?.includes(room.mechanism.id)
            ? state('replay', 'replay', 'puzzle')
            : state('available', 'hand', 'puzzle');
    }
    if (target.kind === 'bell') {
        if (!room.puzzle) return state('complete', null, 'none');
        if (progress.bellNotes >= room.puzzle.requiredNotes) return state('complete', null, 'resonate');
        return state('available', 'hand', 'puzzle');
    }
    if (target.kind === 'chest') {
        if (!room.chest || progress.openedChests.includes(room.chest.id)) return state('complete', null, 'none');
        if (!canOpenUnderwaterChest(player, roomId)) return state('blocked', null, 'hint');
        return state('available', null, room.chest.lock === 'none' ? 'claim' : 'puzzle');
    }
    if (target.kind === 'guardian') {
        if (!room.encounter || progress.defeatedEncounters.includes(room.encounter.id)) {
            return state('complete', null, 'none');
        }
        return state('available', 'sword', 'battle');
    }
    if (target.kind === 'rest') {
        if (!room.rest) return state('complete', null, 'none');
        if (room.rest.requiresEncounter && !progress.defeatedEncounters.includes(room.rest.requiresEncounter)) {
            return state('blocked', null, 'hint');
        }
        return state('available', 'heart', 'rest');
    }
    if (!room.finale || progress.depthCrystalClaimed) return state('complete', null, 'none');
    if (canClaimDepthCrystal(player)) {
        return state('available', 'hand', 'claim');
    }
    return state('blocked', null, 'none');
}
