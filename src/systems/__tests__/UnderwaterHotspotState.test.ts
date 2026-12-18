import { lakeHistory, LAKE_HEART, LAKE_SITES } from '../SilverpondRituals';
import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../../types';
import { UNDERWATER_ROOMS, canUseUnderwaterExit, getUnderwaterProgress } from '../UnderwaterProgressSystem';
import { underwaterHotspotState } from '../UnderwaterHotspotState';
import scenes from '../../../public/assets/data/scenes.json';
const player = () => ({
    underwaterProgress: {
        schemaVersion: 1, active: true, roomId: 'sp_reed_garden', entryId: 'bell', introSeen: true,
        visitedRooms: [], defeatedEncounters: [], openedChests: [], bellNotes: 3, puzzleAttempts: 0
    }
} as unknown as PlayerState);
describe('underwater truthful idle waymarks', () => {
    it('keeps the approved garden arrow, available shell and two real locks in agreement with click rules', () => {
        const p = player(), progress = getUnderwaterProgress(p);
        expect(underwaterHotspotState(p, 'sp_reed_garden', {
            kind: 'mechanism'
        })).toMatchObject({
            state: 'blocked', icon: null, action: 'hint'
        });
        progress.defeatedEncounters.push('silverpond-garden-patrol');
        expect(underwaterHotspotState(p, 'sp_reed_garden', {
            kind: 'mechanism'
        })).toMatchObject({
            state: 'available', icon: 'hand', action: 'puzzle'
        });
        expect(underwaterHotspotState(p, 'sp_reed_garden', {
            kind: 'exit', id: 'bell'
        })).toMatchObject({
            icon: 'arrow', action: 'enter'
        });
        for (const id of ['canal', 'shrine'])
            expect(underwaterHotspotState(p, 'sp_reed_garden', {
                kind: 'exit', id
            })).toMatchObject({
                icon: null, action: 'hint'
            });
        progress.restoredMechanisms = ['garden-current'];
        expect(canUseUnderwaterExit(p, 'sp_reed_garden', 'shrine')).toBe(true);
        expect(underwaterHotspotState(p, 'sp_reed_garden', {
            kind: 'exit', id: 'shrine'
        })).toMatchObject({
            state: 'revealing', icon: null, action: 'none'
        });
        progress.revealedPassages = ['sp_reed_garden:shrine'];
        expect(underwaterHotspotState(p, 'sp_reed_garden', {
            kind: 'exit', id: 'shrine'
        })).toMatchObject({
            icon: 'arrow', action: 'enter'
        });
    });
    it('never offers a solved bell, claimed chest or unavailable final crystal as another puzzle', () => {
        const p = player(), progress = getUnderwaterProgress(p);
        expect(underwaterHotspotState(p, 'sp_bell_hub', {
            kind: 'bell'
        })).toMatchObject({
            state: 'complete', icon: null, action: 'resonate'
        });
        expect(underwaterHotspotState(p, 'sp_lake_heart', {
            kind: 'crystal'
        })).toMatchObject({
            icon: null, action: 'none'
        });
        progress.defeatedEncounters.push('silverpond-depth-guardian');
        expect(underwaterHotspotState(p, 'sp_lake_heart', {kind:'crystal'}))
            .toMatchObject({state:'blocked',icon:null,action:'none'});
        lakeHistory(p).completed.push({siteId:LAKE_HEART.id,roundId:'solved'});
        expect(underwaterHotspotState(p, 'sp_lake_heart', {
            kind: 'crystal'
        })).toMatchObject({
            icon: 'hand', action: 'claim'
        });
        progress.depthCrystalClaimed = true;
        expect(underwaterHotspotState(p, 'sp_lake_heart', {
            kind: 'crystal'
        })).toMatchObject({
            icon: null, action: 'none'
        });
        progress.openedChests.push('canal-cache');
        expect(underwaterHotspotState(p, 'sp_sunken_canal', {
            kind: 'chest'
        })).toMatchObject({
            state: 'complete', icon: null, action: 'none'
        });
    });
    it('covers all 25 exits and both currents before and after the seahorse ritual', () => {
        const p = player(), progress = getUnderwaterProgress(p);
        progress.defeatedEncounters = Object.values(UNDERWATER_ROOMS).flatMap(r => r.encounter ? [r.encounter.id] : []);
        progress.restoredMechanisms = Object.values(UNDERWATER_ROOMS).flatMap(r => r.mechanism ? [r.mechanism.id] : []);
        for (const arrival of UNDERWATER_ROOMS.sp_bell_hub.arrivals!) {
            expect(underwaterHotspotState(p,'sp_bell_hub',{kind:'arrival',id:arrival.id}))
                .toMatchObject({state:'arrival',icon:null,action:'none',flow:true});
        }
        for(const site of LAKE_SITES.filter(s=>['shell','current'].includes(s.unlock)))
            lakeHistory(p).completed.push({siteId:site.id,roundId:'done-'+site.id});
        let exits = 0, arrivals = 0;
        for (const [id, room] of Object.entries(UNDERWATER_ROOMS)) {
            const layout = (scenes.scenes as unknown as Record<string, {
                elements: {
                    id: string;
                    width?: number;
                    height?: number;
                }[];
            }>)[room.layout];
            for (const exit of room.exits) {
                exits++;
                expect(canUseUnderwaterExit(p, id, exit.id)).toBe(true);
                (progress.revealedPassages ??= []).push(`${id}:${exit.id}`);
                expect(underwaterHotspotState(p, id, {
                    kind: 'exit', id: exit.id
                })).toMatchObject({
                    icon: 'arrow', action: 'enter'
                });
                const host = layout.elements.find(h => h.id === exit.host.replace('Host', 'MarkerHost'));
                expect(host?.width).toBeGreaterThanOrEqual(55);
                expect(Math.max(55,host?.height ?? 0)*.8).toBeGreaterThanOrEqual(44);
            }
            for (const arrival of room.arrivals ?? []) {
                arrivals++;
                expect(underwaterHotspotState(p, id, {
                    kind: 'arrival', id: arrival.id
                })).toMatchObject({
                    state: 'available', icon: 'arrow', action: 'enter', flow: true
                });
            }
            if (room.mechanism)
                expect(underwaterHotspotState(p, id, {
                    kind: 'mechanism'
                })).toMatchObject({
                    state: 'replay', icon: 'replay', action: 'puzzle'
                });
        }
        expect(exits).toBe(25);
        expect(arrivals).toBe(2);
    });
    it('derives co-op availability from the supplied host world without adding progress to the guest', () => {
        const host = player(), guest = player(), before = JSON.stringify(guest);
        getUnderwaterProgress(host).defeatedEncounters.push('silverpond-garden-patrol');
        expect(underwaterHotspotState(host, 'sp_reed_garden', {
            kind: 'mechanism'
        }).action).toBe('puzzle');
        expect(underwaterHotspotState(guest, 'sp_reed_garden', {
            kind: 'mechanism'
        }).action).toBe('hint');
        expect(JSON.stringify(guest)).toBe(before);
    });
});
