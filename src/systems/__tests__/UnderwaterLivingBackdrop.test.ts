/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import layouts from '../../../public/assets/data/scenes.json';
import rooms from '../../../public/assets/data/underwater-rooms.json';
import profiles from '../../data/underwater-backdrops.json';
import glue from '../../ui/UnderwaterLivingBackdrop.ts?raw';
import { LIVING_BACKDROP_FRAGMENT } from '../../ui/UnderwaterBackdropShader';
import {
    BACKDROP_CYCLE, NOISE_MAP, RAY_MAP, SWAY_MAP, TAU,
    bubblePose, buildNoiseMap, buildRayMap, buildSwayMap, causticTimes, createBubbles, createMotes, motePose,
    paintBubble, rayEnvelope, seededRandom, BUBBLE_TEXTURE,
    type BackdropBox, type BackdropProfile,
} from '../../ui/UnderwaterBackdropModel';

type Element = { id: string; x: number; y: number; width?: number; height?: number; depth?: number };
const PROFILES = profiles as unknown as Record<string, BackdropProfile>;
const profile = PROFILES['underwater-lake-heart-bg'];
const layoutOf = (name: string) => (layouts.scenes as unknown as Record<string, { elements: Element[] }>)[name].elements;
const livingRooms = Object.values(rooms.rooms).filter(room => PROFILES[room.background]);

describe('living underwater backdrop: authored data', () => {
    it('animates the final room of the lake', () => {
        expect(livingRooms.map(room => room.layout)).toContain('UnderwaterLakeHeart');
    });

    it('keeps every bubble vent as an editable host inside the painting', () => {
        for (const room of livingRooms) {
            const elements = layoutOf(room.layout), background = elements.find(e => e.id === 'background')!;
            const effects = elements.find(e => e.id === 'waterEffectsHost')!;
            for (const vent of PROFILES[room.background].bubbles.vents) {
                const host = elements.find(e => e.id === vent.host)!;
                expect(host, `${room.layout}:${vent.host}`).toBeDefined();
                // Bubbles start at the bottom centre of the box and rise through its height.
                expect(host.width).toBeGreaterThan(0);
                expect(host.height).toBeGreaterThan(100);
                expect(Math.abs(host.x - background.x)).toBeLessThan(background.width! / 2);
                expect(host.y + host.height! / 2).toBeLessThanOrEqual(background.y + background.height! / 2);
                expect(host.y - host.height! / 2).toBeGreaterThanOrEqual(background.y - background.height! / 2);
                expect(host.depth).toBe(effects.depth);
                expect(vent.count).toBeGreaterThan(0);
                expect(vent.radius[0]).toBeLessThan(vent.radius[1]);
            }
        }
    });

    it('describes plants, light and floor in the artwork\'s own pixels', () => {
        for (const [key, entry] of Object.entries(PROFILES)) {
            const { width, height } = entry.art;
            for (const [x0, y0, x1, y1, amplitude, anchor] of entry.sway.plants) {
                expect(x1 - x0, key).toBeGreaterThan(10);
                expect(y1 - y0, key).toBeGreaterThan(10);
                // A foreground weed may be rooted just below the frame, never far outside it.
                expect(x0).toBeGreaterThanOrEqual(0); expect(x1).toBeLessThanOrEqual(width + 12);
                expect(y0).toBeGreaterThanOrEqual(0); expect(y1).toBeLessThanOrEqual(height + 12);
                expect(amplitude).toBeGreaterThan(0); expect(amplitude * entry.sway.gain).toBeLessThanOrEqual(SWAY_MAP.maxAmplitude);
                expect(['b', 't']).toContain(anchor);
            }
            expect(entry.light.origin[1]).toBeLessThan(0);
            expect(entry.floor.horizon).toBeLessThan(entry.floor.start);
            expect(entry.floor.start).toBeLessThan(entry.floor.full);
            expect(entry.floor.full).toBeLessThan(height);
            expect(entry.glows.length).toBeLessThanOrEqual(2);
        }
    });

    it('feeds every uniform the shader declares, and declares every uniform it is fed', () => {
        const declared = [...LIVING_BACKDROP_FRAGMENT.matchAll(/uniform \w+ (u[A-Z]\w*)/g)].map(match => match[1]);
        expect(declared.length).toBeGreaterThan(10);
        for (const name of declared) {
            // Glow colours are addressed through a template (uGlow${index}Color).
            const fed = /^uGlow\dColor$/.test(name) ? /uGlow\$\{index\}Color/.test(glue) : new RegExp(`\\b${name}\\b`).test(glue);
            expect(fed, name).toBe(true);
        }
        for (const [, name] of glue.matchAll(/^\s+(u[A-Z]\w*): /gm)) expect(declared, name).toContain(name);
        // The caustic maths needs real 32-bit floats; the renderer checks for them before compiling.
        expect(LIVING_BACKDROP_FRAGMENT).toContain('precision highp float');
        expect(glue).toContain('gl.HIGH_FLOAT');
    });
});

describe('living underwater backdrop: sway map', () => {
    it('does not pin the tip of a tall reed while its middle bends', () => {
        const bell = PROFILES['underwater-bell-bg'];
        const plant = [400, 100, 440, 340, 3.2, 'b'] as const;
        const map = buildSwayMap({ ...bell, sway: { ...bell.sway, plants: [[...plant]], exclude: [] } }, seededRandom(11));
        const at = (y: number) => map[(Math.floor(y / bell.art.height * SWAY_MAP.height) * SWAY_MAP.width
            + Math.floor(420 / bell.art.width * SWAY_MAP.width)) * 4];
        expect(at(104)).toBeGreaterThan(180);
        expect(at(104)).toBeGreaterThan(at(200) * 1.5);
        expect(at(336)).toBeLessThan(5);
    });
    const map = buildSwayMap(profile, seededRandom(11));
    const at = (x: number, y: number) => {
        const column = Math.floor(x / profile.art.width * SWAY_MAP.width), row = Math.floor(y / profile.art.height * SWAY_MAP.height);
        return map[(row * SWAY_MAP.width + column) * 4];
    };

    it('moves only the painted plants', () => {
        let moving = 0;
        for (let index = 0; index < map.length; index += 4) if (map[index] > 0) moving++;
        const share = moving / (SWAY_MAP.width * SWAY_MAP.height);
        expect(share).toBeGreaterThan(0.03);
        expect(share).toBeLessThan(0.2);
        // Open floor, the altar plinth and the cliff face stay perfectly still.
        for (const [x, y] of [[640, 620], [1005, 470], [640, 250], [60, 60]]) expect(at(x, y), `${x},${y}`).toBe(0);
    });

    it('holds roots still and lets tips travel furthest', () => {
        for (const plant of profile.sway.plants) {
            const [x0, y0, x1, y1, , anchor] = plant;
            if (y1 > profile.art.height) continue;
            // Neighbouring plants overlap in the scene, so each one is judged on its own.
            const alone = buildSwayMap({ ...profile, sway: { ...profile.sway, plants: [plant] } }, seededRandom(11));
            const amplitude = (y: number) => alone[(Math.floor(y / profile.art.height * SWAY_MAP.height) * SWAY_MAP.width
                + Math.floor((x0 + x1) / 2 / profile.art.width * SWAY_MAP.width)) * 4];
            const root = anchor === 't' ? y0 + 2 : y1 - 2, tip = anchor === 't' ? y1 - 6 : y0 + 6;
            expect(amplitude(root), `root of plant at ${x0}`).toBeLessThan(12);
            expect(amplitude(tip), `tip of plant at ${x0}`).toBeGreaterThan(amplitude(root) + 30);
        }
    });

    it('is identical on every device', () => {
        expect(buildSwayMap(profile, seededRandom(11))).toEqual(map);
    });
});

describe('living underwater backdrop: light', () => {
    it('builds centred, full-range noise for the shader to decode', () => {
        for (const [name, pixels, size] of [
            ['noise', buildNoiseMap(seededRandom(23)), NOISE_MAP.width * NOISE_MAP.height],
            ['rays', buildRayMap(seededRandom(37)), RAY_MAP.width * RAY_MAP.height],
        ] as const) {
            expect(pixels.length, name).toBe(size * 4);
            let sum = 0, low = 255, high = 0;
            for (let index = 0; index < pixels.length; index += 4) {
                sum += pixels[index]; low = Math.min(low, pixels[index]); high = Math.max(high, pixels[index]);
                expect(pixels[index + 3]).toBe(255);
            }
            expect(Math.abs(sum / size - 127.5), name).toBeLessThan(4);
            expect(high - low, name).toBeGreaterThan(60);
        }
    });

    it('lights the middle of the fissure more than the corners, fading with depth', () => {
        const centre = rayEnvelope(profile, profile.light.origin[0], 100);
        expect(centre).toBeGreaterThan(0.9);
        expect(rayEnvelope(profile, 40, 100)).toBeLessThan(0.05);
        expect(rayEnvelope(profile, profile.light.origin[0], 700)).toBeLessThan(centre * 0.6);
    });

    it('lets one caustic iteration complete a turn while the others return to where they began', () => {
        const start = causticTimes(0.4), later = causticTimes(0.4 + TAU);
        expect(later[0] - start[0]).toBeCloseTo(-TAU);
        for (let index = 1; index < 5; index++) expect(later[index]).toBeCloseTo(start[index]);
    });
});

describe('living underwater backdrop: bubbles', () => {
    const field: BackdropBox = { x: 640, y: 360, width: 1280, height: 720, depth: 30 };
    const vents: BackdropBox[] = profile.bubbles.vents.map((_, index) => ({ x: 200 + index * 120, y: 400, width: 24, height: 400, depth: 30 + index }));
    const bubbles = createBubbles(profile.bubbles, vents, field, seededRandom(7));
    const pose = { x: 0, y: 0, radius: 0, alpha: 0 };

    it('creates the authored amount and a thinner set for slow renderers', () => {
        const authored = profile.bubbles.vents.reduce((sum, vent) => sum + vent.count, 0) + profile.bubbles.loose.count + profile.bubbles.large.count;
        expect(bubbles).toHaveLength(authored);
        const light = createBubbles(profile.bubbles, vents, field, seededRandom(7), 0.4);
        expect(light.length).toBeLessThan(authored * 0.5);
        expect(light.length).toBeGreaterThanOrEqual(profile.bubbles.vents.length + 2);
    });

    it('skips vents a layout does not provide', () => {
        const partial = createBubbles(profile.bubbles, [vents[0]], field, seededRandom(7));
        expect(partial).toHaveLength(profile.bubbles.vents[0].count + profile.bubbles.loose.count + profile.bubbles.large.count);
    });

    it('does not invent a large bubble when a quiet room sets that group to zero', () => {
        const empty = { ...profile.bubbles, vents: [], loose: { ...profile.bubbles.loose, count: 0 }, large: { ...profile.bubbles.large, count: 0 } };
        expect(createBubbles(empty, [], field, seededRandom(7))).toEqual([]);
        expect(createBubbles(profile.bubbles, vents, field, seededRandom(7), 0)).toEqual([]);
    });

    it('starts each vent bubble at the bottom of its box and inherits the host depth', () => {
        const first = bubbles.slice(0, profile.bubbles.vents[0].count);
        for (const bubble of first) {
            expect(Math.abs(bubble.x - vents[0].x)).toBeLessThan(vents[0].width);
            expect(Math.abs(bubble.y - (vents[0].y + vents[0].height / 2))).toBeLessThanOrEqual(4);
            expect(bubble.rise).toBeLessThanOrEqual(vents[0].height * 1.1);
            expect(bubble.depth).toBe(vents[0].depth);
        }
    });

    it('rises, never pops into view, and restarts unseen', () => {
        for (const bubble of bubbles) {
            const birth = -bubble.phase * bubble.period;
            let previousY = Infinity;
            for (let step = 0; step <= 100; step++) {
                // Stay a hair inside one life so rounding cannot wrap into the neighbouring one.
                bubblePose(bubble, birth + bubble.period * (1 + Math.min(0.999999, Math.max(0.000001, step / 100))), pose);
                expect(pose.y).toBeLessThanOrEqual(previousY);
                expect(pose.alpha).toBeGreaterThanOrEqual(0); expect(pose.alpha).toBeLessThanOrEqual(1);
                if (step === 0 || step === 100) expect(pose.alpha).toBeLessThan(0.001);
                previousY = pose.y;
            }
            expect(bubble.period).toBeGreaterThan(BACKDROP_CYCLE * 0.8);
        }
    });

    it('drifts motes without a visible jump and keeps them dim', () => {
        const motes = createMotes(profile.bubbles.motes, field, (x, y) => rayEnvelope(profile, x, y), seededRandom(7));
        expect(motes).toHaveLength(profile.bubbles.motes);
        for (const mote of motes) {
            const birth = -mote.phase * mote.period + mote.period;
            expect(motePose(mote, birth + mote.period * 0.000001, pose).alpha).toBeLessThan(0.001);
            expect(motePose(mote, birth + mote.period * 0.5, pose).alpha).toBeLessThanOrEqual(0.55);
            expect(motePose(mote, birth + mote.period * 0.999999, pose).alpha).toBeLessThan(0.001);
        }
    });

    it('paints a transparent-cornered bubble with a visible rim and glint', () => {
        for (const reference of [1.8, 4.5]) {
            const pixels = paintBubble(reference), { size, radius } = BUBBLE_TEXTURE;
            const alpha = (x: number, y: number) => pixels[(Math.round(y) * size + Math.round(x)) * 4 + 3];
            expect(alpha(0, 0)).toBe(0); expect(alpha(size - 1, size - 1)).toBe(0);
            const rim = alpha(size / 2, size / 2 - radius * 0.82), middle = alpha(size / 2 + radius * 0.2, size / 2 + radius * 0.2);
            expect(rim).toBeGreaterThan(middle + 40);
            expect(alpha(size / 2 - radius * 0.36, size / 2 - radius * 0.36)).toBeGreaterThan(150);
        }
    });
});

describe('bell courtyard atmosphere', () => {
    const bell = PROFILES['underwater-bell-bg'];
    it('directs the shallow sunlight from the top left', () => {
        const y = 250;
        const centre = bell.light.origin[0] + Math.tan(bell.light.angle!) * (y - bell.light.origin[1]);
        expect(rayEnvelope(bell, centre, y)).toBeGreaterThan(rayEnvelope(bell, 1000, y) * 4);
    });
    it('keeps the bell, supporting tower, stone arch and floor rigid', () => {
        const map = buildSwayMap(bell, seededRandom(11));
        for (const [x, y] of [[658, 316], [560, 250], [730, 190], [1080, 230], [250, 400], [640, 590]]) {
            const offset = (Math.floor(y / bell.art.height * SWAY_MAP.height) * SWAY_MAP.width + Math.floor(x / bell.art.width * SWAY_MAP.width)) * 4;
            expect(map[offset], `rigid artwork at ${x},${y}`).toBe(0);
        }
    });
});
