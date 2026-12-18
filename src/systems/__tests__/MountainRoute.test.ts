import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../types';
import { mountainCheckpoint, mountainParty, mountainScope } from '../MountainRoute';
import { getUnderwaterProgress } from '../UnderwaterProgressSystem';

function player(id: string) {
    const hero = { gameplayProfileId: id } as PlayerState;
    Object.assign(getUnderwaterProgress(hero), {
        depthCrystalInstalled: true, depthCrystalClaimed: true, depthCrystalShipActive: false,
    });
    hero.kamenohradVyprava = { receipts: {}, routes: {} };
    return hero;
}

const city = { updated: 100, checkpoint: JSON.stringify({ route: 'Scenar.html?boj=hra#dva/K00', data: {} }) };
const solo = { updated: 200, checkpoint: JSON.stringify({ route: 'Cesta.html?solo#lake', data: {} }) };

describe('saved expedition routing', () => {
    it('recognizes the legacy key in either selection order and keeps a newer solo route separate', () => {
        const a = player('abc'), b = player('de');
        const routes = a.kamenohradVyprava!.routes!;
        routes['party.3-abc.2-de'] = city;
        expect(mountainParty(a)).toBeNull();
        routes[mountainScope(['abc'])] = solo;
        expect(mountainParty(a)).toEqual({ reverse: false, resume: true });
        expect(mountainParty(a, b)).toEqual({ reverse: false, resume: true });
        expect(mountainParty(b, a)).toEqual({ reverse: true, resume: true });
        expect(mountainParty(b)).toBeNull();
        expect(mountainParty(a, player('different'))).toBeNull();
        expect(mountainParty(a, player('abc'))).toBeNull();
    });

    it('keeps the original seats on a deliberate return, and prefers the selected order when both exist', () => {
        const a = player('a'), b = player('b');
        a.kamenohradVyprava!.routes!['party.1-a.1-b'] = { ...city, atShip: true };
        expect(mountainParty(b, a)).toEqual({ reverse: true, resume: false });
        b.kamenohradVyprava!.routes!['party.1-b.1-a'] = city;
        expect(mountainParty(b, a)).toEqual({ reverse: false, resume: true });
    });

    it('leaves invalid checkpoints and unfinished earlier chapters on their normal path', () => {
        const a = player('a');
        expect(mountainCheckpoint({ ...city, checkpoint: '{' })).toBeNull();
        expect(mountainCheckpoint({ ...city, checkpoint: '{"route":"https://invalid.example","data":{}}' })).toBeNull();
        a.kamenohradVyprava!.routes!['party.1-a'] = solo;
        a.underwaterProgress!.active = true;
        expect(mountainParty(a)).toBeNull();
        a.underwaterProgress!.active = false;
        a.underwaterProgress!.depthCrystalInstalled = false;
        expect(mountainParty(a)).toBeNull();
    });
});
