import { describe, expect, it } from 'vitest';
import encounters from '../../../../public/assets/data/encounters.json';
import enemies from '../../../../public/assets/data/enemies.json';
import type { EnemyDefinition } from '../../../types';
import { createEncounterCatalog } from '../../../systems/EncounterCatalog';
import { rescueArt } from '../RescueArt';
import { rescueRoster, rescueStyle } from '../RescueRoster';
import catalog from '../rescues.json';

const foe = (id: string) => ({ id, name: id, spriteKey: id });
const rooms = (mountainRoom: string, count: number) => rescueRoster({
    returnScene: 'MountainRoomScene', mountainRoom, foes: Array(count).fill(foe('slime_green')),
});

describe('Rescued friends on the shared victory panel', () => {
    it('has both expressions and matching normal maps for every reachable artwork', () => {
        const ids = new Set(Object.values(catalog.groups).flat());
        expect(ids.size).toBe(54);
        expect(Object.keys(rescueArt)).toHaveLength(ids.size * 4);
        for (const id of ids) {
            expect([0, 1]).toContain(rescueStyle(id).rest);
            for (const part of ['a0', 'n0', 'a1', 'n1']) {
                expect(rescueArt['./art/rescue/' + id + '-' + part + '.webp']).toBeTruthy();
            }
        }
    });
    it('covers every core enemy, the two companion-only appearances and all upper rooms', () => {
        for (const id of [...enemies.map(e => e.id), 'pet_porcupine', 'pet_porcupine2']) {
            expect(rescueRoster({ returnScene: 'TownScene', foes: [foe(id)] }), id).toHaveLength(1);
        }
        for (const room of Object.keys(encounters.mountain.rooms)) expect(rooms(room, 1), room).toHaveLength(1);
    });
    for (const mode of ['solo', 'coop'] as const) {
        it('keeps combat order and repeated guests across all ' + mode + ' waves', () => {
            const source = createEncounterCatalog(encounters, { core: enemies as unknown as EnemyDefinition[] });
            for (const arenaLevel of source.getArenaLevels()) {
                source.getArena(arenaLevel).waves.forEach((_, waveIndex) => {
                    const { enemies } = source.resolveArenaWave({ arenaLevel, waveIndex, mode });
                    const foes = enemies.map(e => foe(e.id));
                    const actual = rescueRoster({ returnScene: 'ArenaScene', foes });
                    expect(actual).toHaveLength(foes.length);
                    expect(actual).toEqual(foes.map(f => (catalog.groups as Record<string, number[]>)[f.id][0]));
                });
            }
        });
    }
    it('uses the room occupants over borrowed combat stats, and leaves the mine clear', () => {
        expect(rooms('M04', 2)).toEqual([42, 42]);
        expect(rooms('N06', 2)).toEqual([49, 47]);
        expect(rooms('D07', 2)).toEqual([46, 50]);
        expect(rescueRoster({ returnScene: 'MiningBoard', mountainRoom: 'M04', foes: [foe('slime_green')] })).toEqual([]);
    });
});
