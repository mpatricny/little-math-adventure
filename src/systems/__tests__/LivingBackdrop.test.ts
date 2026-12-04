/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import textures from '../../../public/assets/data/textures.json';
import profiles from '../../data/living-backdrops.json';
import crashSite from '../../scenes/CrashSiteScene.ts?raw';
import glue from '../../ui/LivingBackdrop.ts?raw';
import { backdropBlocks, backdropFragment, backdropUniforms, type BackdropBlock } from '../../ui/LivingBackdropShader';
import {
    LEAF_TEXTURE, NOISE_MAP, PUFF_TEXTURE, SKY_MAP, SWAY_MAP,
    buildNoiseMap, buildSkyMap, buildSwayMap, createParticles, glowPulse, particleLook, restingPose, seededRandom,
    type BackdropParticle, type BackdropProfile,
} from '../../ui/LivingBackdropModel';

const PROFILES = profiles as unknown as Record<string, BackdropProfile>;
const crash = PROFILES['crash-site-background'];
const stage = (share = 1, additive = true) => ({ frame: { left: 0, top: 0, unit: 1 }, share, additive });
const swayAt = (map: Uint8ClampedArray, profile: BackdropProfile, x: number, y: number, channel = 0) =>
    map[(Math.floor(y / profile.art.height * SWAY_MAP.height) * SWAY_MAP.width + Math.floor(x / profile.art.width * SWAY_MAP.width)) * 4 + channel];
const ofKind = (particles: BackdropParticle[], kind: BackdropParticle['kind']) => particles.filter(particle => particle.kind === kind);
const declared = (fragment: string) => [...fragment.matchAll(/uniform \w+ (u[A-Z]\w*)/g)].map(match => match[1]);

describe('living backdrop: authored data', () => {
    it('animates the crash site, the first place a new player sees', () => {
        expect(crash).toBeDefined();
        expect(textures.images).toHaveProperty('crash-site-background');
        expect(crashSite).toContain("BG_KEY = 'crash-site-background'");
        expect(crashSite).toContain('LivingBackdrop.create(this, bgKey');
    });

    it('describes everything in the artwork\'s own pixels', () => {
        for (const [key, entry] of Object.entries(PROFILES)) {
            const { width, height } = entry.art;
            for (const [x0, y0, x1, y1, amplitude, anchor] of entry.sway?.plants ?? []) {
                expect(x1 - x0, key).toBeGreaterThan(10);
                expect(y1 - y0, key).toBeGreaterThan(10);
                // A foreground tuft may be rooted just below the frame, never far outside it.
                expect(x0).toBeGreaterThanOrEqual(0); expect(x1).toBeLessThanOrEqual(width + 12);
                expect(y0).toBeGreaterThanOrEqual(0); expect(y1).toBeLessThanOrEqual(height + 12);
                expect(amplitude).toBeGreaterThan(0); expect(amplitude * entry.sway!.gain).toBeLessThanOrEqual(SWAY_MAP.maxAmplitude);
                expect(['b', 't']).toContain(anchor);
            }
            for (const ribbon of entry.sway?.ribbons ?? []) {
                expect(ribbon.path.length, key).toBeGreaterThan(1);
                expect(ribbon.amplitude * entry.sway!.gain).toBeLessThanOrEqual(SWAY_MAP.maxAmplitude);
                expect(ribbon.wave).toBeLessThanOrEqual(SWAY_MAP.maxLag);
            }
            for (const region of [entry.dapple?.region, entry.gust?.region, entry.sky?.region]) if (region) {
                expect(region[0]).toBeLessThan(region[2]); expect(region[1]).toBeLessThan(region[3]); expect(region[4]).toBeGreaterThan(0);
            }
            // The shader carries two glows; more lights need a baked map.
            expect(entry.glows?.length ?? 0).toBeLessThanOrEqual(2);
            for (const emitter of entry.particles) if (emitter.kind === 'smoke') {
                expect(emitter.path ?? entry.sway?.ribbons?.[emitter.ribbon!]?.path, `${key}: smoke needs a path`).toBeDefined();
            }
        }
    });

    it('keeps the motion small: this is the backdrop of a maths game', () => {
        for (const entry of Object.values(PROFILES)) {
            expect(entry.sway?.limit ?? 0).toBeLessThanOrEqual(5);
            expect(entry.dapple?.strength ?? 0).toBeLessThanOrEqual(0.15);
            expect(entry.gust?.bend ?? 0).toBeLessThanOrEqual(2);
            expect(entry.gust?.strength ?? 0).toBeLessThanOrEqual(0.1);
            // Clouds drift; a cloud that races is weather, and weather is a distraction.
            expect(Math.abs(entry.sky?.speed ?? 0)).toBeLessThanOrEqual(8);
        }
    });
});

describe('living backdrop: shader', () => {
    it('declares exactly the uniforms each profile feeds', () => {
        for (const [key, entry] of Object.entries(PROFILES)) for (const debug of [false, true]) {
            const blocks = backdropBlocks(entry, debug);
            expect(declared(backdropFragment(blocks)).sort(), key).toEqual(Object.keys(backdropUniforms(entry, blocks)).sort());
        }
    });

    it('leaves out every block a profile does not use', () => {
        const bare: BackdropProfile = { art: crash.art, particles: [] };
        expect(backdropBlocks(bare)).toEqual([]);
        expect(declared(backdropFragment([]))).toEqual(['uArt', 'uPhase']);
        const grassOnly = backdropBlocks({ ...bare, gust: crash.gust });
        expect(grassOnly).toEqual(['gust']);
        const fragment = backdropFragment(grassOnly);
        expect(fragment).not.toContain('iChannel1');
        expect(fragment).not.toContain('uDapple');
        expect(fragment).toContain('uGustPhase');
    });

    it('never uses a name its variant has not declared', () => {
        const all: BackdropBlock[] = ['sway', 'sky', 'dapple', 'dappleRegion', 'dappleTone', 'glows', 'gust', 'water', 'arena'];
        const variants: BackdropBlock[][] = [[], ['arena'], ['arena','dapple'], ['water'], ['water', 'sway'], ['sway'], ['sky'], ['dapple'], ['dapple', 'dappleTone'], ['dapple', 'dappleRegion'], ['glows'], ['gust'], all];
        for (const blocks of variants) for (const debug of [false, true]) {
            const fragment = backdropFragment(debug ? [...blocks, 'debug'] : blocks), body = fragment.slice(fragment.indexOf('void main()'));
            const uniforms = declared(fragment);
            for (const [name] of body.matchAll(/\bu[A-Z]\w*/g)) expect(uniforms, `${blocks.join('+')}: ${name}`).toContain(name);
            // Locals a block introduces must not leak into variants without that block.
            for (const [local, owner] of [['sway.', 'sway'], ['meadow', 'gust'], ['lit', 'dapple'], ['skyArea', 'sky']] as const)
                if (!blocks.includes(owner)) expect(body, `${blocks.join('+')}: ${local}`).not.toMatch(new RegExp(`\\b${local.replace('.', '\\.')}`));
        }
    });

    it('is animated only through uniforms some variant declares', () => {
        const known = declared(backdropFragment(['sway', 'sky', 'dapple', 'dappleRegion', 'dappleTone', 'glows', 'gust', 'water', 'arena']));
        const animated = [...glue.matchAll(/uniforms\.(u[A-Z]\w*)/g)].map(match => match[1]);
        expect(animated.length).toBeGreaterThan(2);
        for (const name of animated) expect(known, name).toContain(name);
        expect(glue).toContain('uGlow${index}Color');
        // Sub-pixel bends far from the origin need real 32-bit floats; the renderer checks before compiling.
        expect(backdropFragment([])).toContain('precision highp float');
        expect(glue).toContain('gl.HIGH_FLOAT');
    });
});

describe('living backdrop: sway map', () => {
    const map = buildSwayMap(crash, seededRandom(11));

    it('moves the trees and the smoke, never the wreck or the open sky', () => {
        expect(swayAt(map, crash, 500, 120)).toBeGreaterThan(20);   // crown of the big tree
        expect(swayAt(map, crash, 95, 400)).toBeGreaterThan(20);    // smoke plume
        expect(swayAt(map, crash, 330, 520)).toBe(0);               // hull of the ship
        expect(swayAt(map, crash, 427, 552)).toBe(0);               // its lamp
        expect(swayAt(map, crash, 1000, 200)).toBe(0);              // sky and clouds
    });

    it('holds roots still and lets tips travel furthest', () => {
        for (const plant of crash.sway!.plants) {
            const [x0, y0, x1, y1, , anchor] = plant;
            // Each plant on its own: where rectangles overlap, motions add up by design.
            const own = buildSwayMap({ ...crash, sway: { ...crash.sway!, plants: [plant], ribbons: [] } }, seededRandom(11));
            const x = (x0 + x1) / 2, span = y1 - y0;
            const root = anchor === 't' ? y0 + span * 0.06 : y1 - span * 0.06, tip = anchor === 't' ? y1 - span * 0.25 : y0 + span * 0.25;
            if (root < 0 || root >= crash.art.height) continue;
            expect(swayAt(own, crash, x, root), `${plant}`).toBeLessThan(swayAt(own, crash, x, tip));
        }
    });

    it('lets smoke wander more the further it has risen, in a wave that runs up the plume', () => {
        const [plume] = crash.sway!.ribbons!;
        const own = buildSwayMap({ ...crash, sway: { ...crash.sway!, plants: [], ribbons: [plume] } }, seededRandom(11));
        const at = (index: number, channel = 0) => swayAt(own, crash, plume.path[index][0], plume.path[index][1], channel);
        expect(at(0)).toBeLessThan(8);              // the source stays on the wreck
        expect(at(5)).toBeGreaterThan(at(1));
        expect(at(8)).toBeGreaterThan(at(1));
        expect(at(8, 2)).toBeGreaterThan(at(4, 2)); // lag grows along the plume
        expect(at(4, 2)).toBeGreaterThan(at(1, 2));
        expect(swayAt(own, crash, 300, 300)).toBe(0);
    });

    it('is identical on every device', () => {
        expect(buildSwayMap(crash, seededRandom(11))).toEqual(map);
    });

    it('builds centred, full-range noise for the shader to decode', () => {
        const noise = buildNoiseMap(seededRandom(23));
        expect(noise.length).toBe(NOISE_MAP.width * NOISE_MAP.height * 4);
        let sum = 0, min = 255, max = 0;
        for (let index = 0; index < noise.length; index += 4) { sum += noise[index]; min = Math.min(min, noise[index]); max = Math.max(max, noise[index]); }
        expect(Math.abs(sum / (noise.length / 4) - 127.5)).toBeLessThan(3);
        expect(min).toBeLessThan(60); expect(max).toBeGreaterThan(195);
    });
});

describe('living backdrop: sky map', () => {
    // A synthetic picture: a blue sky that pales towards the horizon, one cloud and a tree on the left.
    const { width, height } = SKY_MAP;
    const skyAt = (row: number) => [100 + 40 * row / height, 190 + 30 * row / height, 245 - 8 * row / height];
    const inCloud = (column: number, row: number) => ((column - 200) / 40) ** 2 + ((row - 40) / 12) ** 2 < 1;
    const inTree = (column: number, row: number) => column < 90 && row > 20;
    const thumbnail = new Uint8ClampedArray(width * height * 4);
    for (let row = 0; row < height; row++) for (let column = 0; column < width; column++)
        thumbnail.set([...(inTree(column, row) ? [70, 120, 55] : inCloud(column, row) ? crash.sky!.cloud : skyAt(row)), 255], (row * width + column) * 4);
    const profile: BackdropProfile = { art: { width: 1280, height: 720 }, particles: [], sky: { ...crash.sky!, region: [-100, -100, 1380, 420, 20] } };
    const map = buildSkyMap(profile, thumbnail);
    const plate = (column: number, row: number) => [0, 1, 2].map(offset => map[(row * width + column) * 4 + offset]);
    const open = (column: number, row: number) => map[((height + row) * width + column) * 4];

    it('paints the sky back in under a cloud', () => {
        expect(map.length).toBe(width * height * 2 * 4);
        plate(200, 40).forEach((value, offset) => expect(Math.abs(value - skyAt(40)[offset]), `channel ${offset}`).toBeLessThan(6));
        plate(260, 80).forEach((value, offset) => expect(Math.abs(value - skyAt(80)[offset])).toBeLessThan(6));
    });

    it('guesses the sky behind a tree from the sky beside it', () => {
        plate(30, 60).forEach((value, offset) => expect(Math.abs(value - skyAt(60)[offset])).toBeLessThan(14));
    });

    it('marks open sky, and closes it off towards anything painted in front', () => {
        expect(open(250, 60)).toBeGreaterThan(250);
        expect(open(200, 40)).toBeGreaterThan(250);     // a cloud is sky too
        expect(open(40, 60)).toBe(0);                   // inside the tree
        expect(open(90, 60)).toBeLessThan(40);          // right at its edge
        expect(open(93, 60)).toBeGreaterThan(open(90, 60));
        expect(open(100, 60)).toBeGreaterThan(240);     // some 40 artwork pixels away the sky is open again
        expect(open(250, 150)).toBe(0);                 // below the sky region
    });
});

describe('living backdrop: particles', () => {
    const particles = createParticles(crash, stage(), seededRandom(7));
    const pose = restingPose();
    const emitter = <K extends BackdropParticle['kind']>(kind: K) => crash.particles.filter(entry => entry.kind === kind) as Array<Extract<BackdropProfile['particles'][number], { kind: K }>>;

    it('creates the authored amounts, and a thinner set without glowing kinds for slow renderers', () => {
        expect(ofKind(particles, 'smoke')).toHaveLength(emitter('smoke').reduce((sum, entry) => sum + entry.count, 0));
        expect(ofKind(particles, 'sparkles')).toHaveLength(emitter('sparkles').reduce((sum, entry) => sum + entry.points.length * entry.each, 0));
        expect(ofKind(particles, 'leaves')).toHaveLength(emitter('leaves').reduce((sum, entry) => sum + entry.count, 0));
        expect(ofKind(particles, 'motes')).toHaveLength(emitter('motes')[0].count);
        const canvas = createParticles(crash, stage(0.4, false), seededRandom(7));
        expect(ofKind(canvas, 'motes')).toHaveLength(0);
        expect(ofKind(canvas, 'sparkles')).toHaveLength(0);
        expect(ofKind(canvas, 'smoke').length).toBeGreaterThan(3);
        expect(ofKind(canvas, 'smoke').length).toBeLessThan(ofKind(particles, 'smoke').length);
        expect(canvas.length).toBeLessThan(15);
    });

    it('lays itself out the same on every device', () => {
        const again = createParticles(crash, stage(), seededRandom(7));
        expect(again.map(particle => ({ ...particle.pose(3.3, restingPose()) }))).toEqual(particles.map(particle => ({ ...particle.pose(3.3, restingPose()) })));
    });

    it('follows the artwork wherever the scene draws it', () => {
        const moved = createParticles(crash, { frame: { left: 100, top: 50, unit: 0.5 }, share: 1, additive: true }, seededRandom(7));
        particles.forEach((particle, index) => {
            const here = { ...particle.pose(2.2, restingPose()) }, there = moved[index].pose(2.2, restingPose());
            expect(there.x).toBeCloseTo(100 + here.x * 0.5, 4);
            expect(there.y).toBeCloseTo(50 + here.y * 0.5, 4);
        });
    });

    it('sends smoke from the wreck up the painted plume, swelling and thinning as it goes', () => {
        const [plume] = crash.sway!.ribbons!, [fromX, fromY] = plume.path[0], [toX, toY] = plume.path[plume.path.length - 1];
        const smoke = ofKind(particles, 'smoke').slice(0, emitter('smoke')[0].count);
        for (const puff of smoke) {
            // Sample one whole life: it must start at the wreck, end at the tip and never pop in or out.
            let start = { ...pose }, end = { ...pose }, minLife = Infinity, maxLife = -Infinity;
            for (let step = 0; step < 4000; step++) {
                const seconds = step * 0.005, state = puff.pose(seconds, pose);
                const travelled = Math.hypot(state.x - fromX, state.y - fromY) / Math.hypot(toX - fromX, toY - fromY);
                if (travelled < minLife) { minLife = travelled; start = { ...state }; }
                if (travelled > maxLife) { maxLife = travelled; end = { ...state }; }
            }
            expect(Math.hypot(start.x - fromX, start.y - fromY)).toBeLessThan(30);
            expect(Math.hypot(end.x - toX, end.y - toY)).toBeLessThan(60);
            expect(start.alpha).toBeLessThan(0.03);
            expect(end.alpha).toBeLessThan(0.03);
            expect(end.radius).toBeGreaterThan(start.radius * 1.5);
        }
        // Smoke never hides the scene: every puff stays translucent.
        for (let seconds = 0; seconds < 12; seconds += 0.1) for (const puff of smoke) expect(puff.pose(seconds, pose).alpha).toBeLessThanOrEqual(0.4);
    });

    it('lets crystals glint briefly and rest in between', () => {
        for (const sparkle of ofKind(particles, 'sparkles')) {
            let lit = 0, peak = 0;
            const samples = 2000;
            for (let step = 0; step < samples; step++) {
                const { alpha } = sparkle.pose(step * 0.01, pose);
                if (alpha > 0.02) lit++;
                peak = Math.max(peak, alpha);
            }
            expect(peak).toBeGreaterThan(0.9);
            expect(lit / samples).toBeLessThan(0.3);
        }
    });

    it('drops leaves downwind without a visible jump', () => {
        const shortestFall = Math.min(...emitter('leaves').map(entry => entry.fall[0]));
        for (const leaf of ofKind(particles, 'leaves')) {
            let previous = { ...leaf.pose(0, pose) }, jumps = 0, lowest = -Infinity, highest = Infinity;
            for (let step = 1; step < 3000; step++) {
                const state = leaf.pose(step * 0.01, pose);
                // Its life restarts at the top; that step must be invisible on both sides.
                if (Math.hypot(state.x - previous.x, state.y - previous.y) > 20) { jumps++; expect(Math.max(state.alpha, previous.alpha)).toBeLessThan(0.05); }
                lowest = Math.max(lowest, state.y); highest = Math.min(highest, state.y);
                expect(Math.abs(state.flip)).toBeLessThanOrEqual(1);
                previous = { ...state };
            }
            expect(jumps).toBeGreaterThan(0);
            expect(lowest - highest).toBeGreaterThan(shortestFall * 0.9);
            expect(lowest).toBeLessThan(crash.art.height);
        }
        // The smoke leans left, so the wind blows left: leaves and motes must agree with it.
        for (const entry of emitter('leaves')) expect(entry.drift[1]).toBeLessThan(0);
        expect(emitter('motes')[0].drift[1]).toBeLessThan(0);
        expect(crash.gust!.direction).toBe(-1);
    });

    it('keeps drifting motes dim and inside the wood', () => {
        const [config] = emitter('motes');
        for (const mote of ofKind(particles, 'motes')) for (let seconds = 0; seconds < 16; seconds += 0.25) {
            const state = mote.pose(seconds, pose);
            expect(state.alpha).toBeLessThanOrEqual(0.56);
            expect(state.x).toBeGreaterThan(config.box[0] - 80); expect(state.x).toBeLessThan(config.box[2] + 80);
        }
    });
});

describe('living backdrop: painted looks', () => {
    const alphaAt = (pixels: Uint8ClampedArray, size: number, x: number, y: number) => pixels[(y * size + x) * 4 + 3];

    it('paints every look a profile asks for, with transparent corners', () => {
        const looks = new Set(createParticles(crash, stage(), seededRandom(7)).map(particle => particle.look));
        expect(looks.size).toBeGreaterThanOrEqual(5);
        for (const name of looks) {
            const look = particleLook(name), pixels = look.paint();
            expect(pixels.length, name).toBe(look.size * look.size * 4);
            for (const [x, y] of [[0, 0], [look.size - 1, 0], [0, look.size - 1], [look.size - 1, look.size - 1]])
                expect(alphaAt(pixels, look.size, x, y), name).toBe(0);
            expect(alphaAt(pixels, look.size, look.size / 2, look.size / 2), name).toBeGreaterThan(150);
        }
        expect(() => particleLook('confetti')).toThrow();
    });

    it('paints smoke grey and leaves green or yellow, so no renderer needs tinting', () => {
        const puff = particleLook('puff-0').paint(), centre = (PUFF_TEXTURE.size / 2 * PUFF_TEXTURE.size + PUFF_TEXTURE.size / 2) * 4;
        expect(Math.abs(puff[centre] - puff[centre + 1])).toBeLessThan(4);
        expect(puff[centre]).toBeLessThan(150);
        const leaf = particleLook('leaf-0').paint(), middle = ((LEAF_TEXTURE.size / 2 + 3) * LEAF_TEXTURE.size + LEAF_TEXTURE.size / 2) * 4;
        expect(leaf[middle + 1]).toBeGreaterThan(leaf[middle]);
        expect(leaf[middle + 1]).toBeGreaterThan(leaf[middle + 2]);
        expect(particleLook('mote:255,242,186').additive).toBe(true);
        expect(particleLook('puff-1').additive).toBe(false);
    });
});

describe('living backdrop: lights', () => {
    it('breathes a painted lamp both ways and never adds negative light', () => {
        const [lamp] = crash.glows!;
        expect(lamp.breathe).toBeGreaterThan(0);
        let low = Infinity, high = -Infinity;
        for (let phase = 0; phase < Math.PI * 2; phase += 0.01) {
            const { level, swing } = glowPulse(lamp, phase);
            expect(level).toBeGreaterThanOrEqual(0); expect(level).toBeLessThanOrEqual(lamp.strength);
            low = Math.min(low, swing); high = Math.max(high, swing);
        }
        expect(low).toBeLessThan(-0.5); expect(high).toBeGreaterThan(0.5);
        expect(low).toBeGreaterThanOrEqual(-1); expect(high).toBeLessThanOrEqual(1);
    });
});
