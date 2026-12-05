import { describe, expect, it, vi } from 'vitest';
import type { PlayerState } from '../../types';
import { UNDERWATER_ROOMS, getUnderwaterProgress } from '../UnderwaterProgressSystem';
import { underwaterHotspotState } from '../UnderwaterHotspotState';
import scenes from '../../../public/assets/data/scenes.json';
import { dissolveUnderwaterKelpLayers } from '../../ui/UnderwaterWorldFX';

vi.mock('phaser', () => ({ default: {} }));
const expectedDirections: Record<string, string[]> = {
    sp_post_wreck: ['left', 'right', 'straight'],
    sp_wreck_hold: ['left'],
    sp_shallows: ['left', 'right'],
    sp_bell_hub: ['left', 'straight', 'right', 'left'], sp_reed_garden: ['left', 'right', 'straight'],
    sp_sunken_canal: ['left', 'right', 'right', 'left'], sp_shell_shrine: ['left', 'right'],
    sp_current_chamber: ['left', 'right'], sp_glow_grotto: ['left'], sp_depth_gate: ['left', 'right'],
    sp_lake_heart: ['left'],
};

describe('approved underwater v2 layers and input layout', () => {
    it('never draws a chest icon while preserving locked, puzzle, claim and claimed actions', () => {
        const player = {} as PlayerState;
        const p = getUnderwaterProgress(player);
        expect(underwaterHotspotState(player, 'sp_post_wreck', { kind: 'chest' })).toMatchObject({ icon: null, action: 'hint' });
        p.defeatedEncounters.push('silverpond-wreck-watch');
        expect(underwaterHotspotState(player, 'sp_post_wreck', { kind: 'chest' })).toMatchObject({ icon: null, action: 'claim' });
        expect(underwaterHotspotState(player, 'sp_sunken_canal', { kind: 'chest' })).toMatchObject({ icon: null, action: 'puzzle' });
        p.openedChests.push('canal-cache');
        expect(underwaterHotspotState(player, 'sp_sunken_canal', { kind: 'chest' })).toMatchObject({ icon: null, action: 'none' });
    });

    it('authors all 25 directions and pearls, with one tailored layer per locked doorway', () => {
        let count = 0;
        for (const [id, room] of Object.entries(UNDERWATER_ROOMS)) {
            const elements = (scenes.scenes as any)[room.layout].elements;
            const find = (name: string) => elements.find((element: any) => element.id === name);
            expect(find('chestMarkerHost')).toBeUndefined();
            room.exits.forEach((exit, index) => {
                count++;
                const marker = find(exit.host.replace('Host', 'MarkerHost'));
                expect(marker.data.waymarkDirection).toBe(expectedDirections[id][index]);
                const pearls = marker.data.pearlHosts.map(find);
                expect(pearls.length).toBeGreaterThanOrEqual(3);
                expect(pearls.length).toBeLessThanOrEqual(4);
                expect(pearls.every((pearl: any) => pearl && pearl.y < marker.y)).toBe(true);
                expect(pearls[0].y).toBeLessThan(pearls.at(-1).y);
                if (marker.data.waymarkDirection === 'straight') {
                    expect(new Set(pearls.map((pearl: any) => pearl.x)).size).toBe(1);
                } else if (marker.data.waymarkDirection === 'left') {
                    expect(pearls[0].x).toBeLessThan(pearls.at(-1).x);
                } else {
                    expect(pearls[0].x).toBeGreaterThan(pearls.at(-1).x);
                }
                if (exit.requiresBell || exit.requiresEncounter || exit.requiresMechanism || exit.requiresSeals || exit.requiresShortcut) {
                    const kelp = find(exit.host.replace('Host', 'KelpHost'));
                    const cross = find(exit.host.replace('Host', 'CrossHost'));
                    expect(kelp).toBeDefined();
                    expect(cross).toBeUndefined();
                    expect(kelp.asset).toMatch(/^underwater\.gates-v4\./);
                }
            });
        }
        expect(count).toBe(25);
    });

    it('keeps the garden gate touch area apart from the shell and adjacent replay touch area', () => {
        const elements = scenes.scenes.UnderwaterReedGarden.elements;
        const box = (name: string) => {
            const h = elements.find(e => e.id === name)!;
            return {
                left: h.x - Math.max(55, h.width!) / 2,
                right: h.x + Math.max(55, h.width!) / 2,
                top: h.y - Math.max(55, h.height!) / 2,
                bottom: h.y + Math.max(55, h.height!) / 2,
            };
        };
        const gate = box('exitShrineMarkerHost');
        const shell = box('mechanismHitHost');
        const replay = box('mechanismMarkerHost');
        expect(gate.bottom).toBeLessThan(shell.top);
        expect(gate.right).toBeLessThan(replay.left);
        expect(shell.top).toBeGreaterThan(445);
    });

    it('waits for both dissolve callbacks and delivers completion once even if a callback repeats', () => {
        const timers: Array<{ delay: number; callback: () => void }> = [];
        const image = {
            setScale() { return this; },
            setDepth() { return this; },
            setCrop() { return this; },
        };
        const scene = {
            add: { image: () => image },
            tweens: { add: () => undefined },
            time: {
                delayedCall: (delay: number, callback: () => void) => timers.push({ delay, callback }),
            },
        };
        const layer = (key: string) => ({
            width: 300, height: 560, scaleX: .3, depth: 30, x: 640, y: 380,
            displayWidth: 90, displayHeight: 168, texture: { key }, setVisible: vi.fn(),
            getData: () => undefined,
        });
        const a = layer('kelp');
        const b = layer('cross');
        const done = vi.fn();
        dissolveUnderwaterKelpLayers(scene as any, [a, b] as any, done);
        const complete = timers.filter(timer => timer.delay === 2800);
        expect(complete).toHaveLength(2);
        complete[0].callback();
        expect(done).not.toHaveBeenCalled();
        complete[1].callback();
        expect(done).toHaveBeenCalledTimes(1);
        complete[1].callback();
        expect(done).toHaveBeenCalledTimes(1);
    });
});
