import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import rooms from '../../../public/assets/data/forest-rooms.json';
import layouts from '../../../public/assets/data/scenes.json';
import textures from '../../../public/assets/data/textures.json';

const signs = layouts.scenes.ForestTrailOverlay.elements;
const cards = new Map(signs.map(s => [s.id, s]));
const source = (key: keyof typeof textures.images) => sharp('public/assets/' + textures.images[key]);

describe('forest wayfinding', () => {
    it('has a stable, reachable touch area for each route, before and after the ritual', () => {
        const expected = Object.entries(rooms.rooms).flatMap(([room, { exits }]) =>
            exits.map(exit => room + '-' + exit.direction));
        expected.push('guardian_lair-right', 'guardian_lair-awake');
        expect([...cards.keys()].sort()).toEqual(expected.sort());
        expect(signs).toHaveLength(expected.length);
        for (const sign of signs) {
            expect(Math.min(sign.width, sign.height) * 568 / 1280, sign.id).toBeGreaterThanOrEqual(44);
            expect(sign.x - sign.width / 2).toBeGreaterThanOrEqual(0);
            expect(sign.y - sign.height / 2).toBeGreaterThan(115); // below the shared HUD
            expect(sign.x + sign.width / 2).toBeLessThanOrEqual(1280);
            expect(sign.y + sign.height / 2).toBeLessThanOrEqual(720);
            if (!sign.id.endsWith('-left')) {
                const back = cards.get(sign.id.split('-')[0] + '-left');
                if (back) expect(sign.x - back.x).toBeGreaterThan((sign.width + back.width) / 2);
            }
        }
        const altar = layouts.scenes.GuardianLairScene.zones.find(z => z.id === 'altarInteractionZone')!;
        const toAltar = cards.get('guardian_lair-right')!;
        expect(toAltar.x + toAltar.width / 2).toBeLessThan(altar.x - altar.width / 2);
    });

    it('keeps cancelling an exit and abandoning a journey on separate phone targets', () => {
        const parts = layouts.scenes.ForestGateOverlay.elements;
        const leave = parts.find(p => p.id === 'gateLeave')!;
        const stay = parts.find(p => p.id === 'gateStay')!;
        const warning = parts.find(p => p.id === 'gateWarning')!;
        const shade = parts.find(p => p.id === 'gateShade')!;
        expect(stay.x - leave.x).toBeGreaterThan((leave.width + stay.width) / 2);
        for (const action of [leave, stay]) {
            expect(Math.min(action.width, action.height) * 568 / 1280).toBeGreaterThanOrEqual(44);
            expect(action.y - action.height / 2).toBeGreaterThan(warning.y + warning.height / 2);
            expect(action.depth).toBeGreaterThan(shade.depth);
        }
        expect(shade.depth).toBeGreaterThan(cards.get('forest_edge-left')!.depth);
    });

    it('never sends the player back into a one-way bridge from its far bank', () => {
        for (const room of Object.values(rooms.rooms)) {
            for (const exit of room.exits) {
                if (exit.targetRoom === 'forest_gate') continue;
                expect(exit.targetRoom in rooms.rooms).toBe(true);
                if (exit.direction === 'left') {
                    const target = rooms.rooms[exit.targetRoom as keyof typeof rooms.rooms];
                    expect('sceneClass' in target && target.sceneClass === 'ForestRiddleScene').toBe(false);
                }
            }
        }
    });

    it('keeps the active, idle and relief layers registered', async () => {
        for (const [a, b] of [
            ['forest-trail-ivory', 'forest-trail-gold'],
            ['forest-altar-gem', 'forest-altar-gem-lit'],
            ['forest-altar-check-off', 'forest-altar-check'],
        ] as const) {
            const alpha = (key: typeof a | typeof b) => source(key).extractChannel('alpha').raw().toBuffer();
            expect((await alpha(a)).equals(await alpha(b)), a).toBe(true);
        }
        for (const key of ['forest-trail-ivory', 'forest-trail-plaque', 'forest-trail-chain',
            'forest-altar-gem', 'forest-altar-stone'] as const) {
            const { width, height } = await source(key).metadata();
            const surface = source(`${key}-surface`);
            expect(await surface.metadata()).toMatchObject({ width, height });
            const stats = await surface.stats();
            for (const channel of stats.channels.slice(0, 2)) {
                expect(channel.max - channel.min, key).toBeGreaterThan(50);
            }
            if (key.startsWith('forest-trail')) expect(stats.channels[2].stdev).toBeGreaterThan(2);
        }
    });
});
