/**
 * Pure maths behind the living underwater backdrop. No Phaser here, so it runs in unit tests.
 *
 * A backdrop profile describes what is painted into one background: where its plants are, where
 * the light comes from and where the floor lies. All profile coordinates are in the artwork's
 * own pixel space with a top-left origin; the renderer maps them onto the scene element.
 */
export const TAU = Math.PI * 2;
/** Base rhythm in seconds; individual effects run at unrelated multiples so the scene never visibly loops. */
export const BACKDROP_CYCLE = 5.76;

export type BackdropPlant = [x0: number, y0: number, x1: number, y1: number, amplitude: number, anchor: string];
export interface BackdropGlow {
    x: number; y: number; radiusX: number; radiusY: number; core: number;
    color: [number, number, number]; strength: number;
    /** `0.5 + 0.32 sin(k1·φ + a1) + 0.18 sin(k2·φ + a2)` as [k1, a1, k2, a2]. */
    pulse: [number, number, number, number];
}
export interface BackdropBubbles {
    vents: Array<{ host: string; count: number; radius: [number, number]; wobble: number }>;
    loose: { count: number; radius: [number, number]; rise: [number, number] };
    large: { count: number; radius: [number, number]; rise: number };
    motes: number;
    /** Artist-tuned opacity and slower drift for a shallower, quieter room. */
    alpha?: number;
    timeScale?: number;
    moteScale?: number;
    moteAlpha?: number;
}
export type BackdropPolygon = Array<[number, number]>;
export interface BackdropFlow {
    host: string;
    direction: [number, number];
    wavelength: number;
    strength: number;
    idleStrength?: number;
    period?: number;
    refraction?: number;
    contrast?: number;
    /** Optional arrival ID: the room enables this current from its existing progression state. */
    arrival?: string;
}
export interface BackdropProfile {
    art: { width: number; height: number };
    /** Rectangles around each painted plant; `b` is rooted at its bottom edge, `t` hangs from the top. */
    sway: { gain: number; limit: number; plants: BackdropPlant[]; exclude?: BackdropPolygon[]; feather?: number };
    light: { origin: [number, number]; spread: number; depthFade: number; strength: number; color: [number, number, number]; angle?: number };
    gap: { top: [number, number]; bottom: [number, number]; width: [number, number]; strength: number };
    dapple: { strength: number; outsideMask?: number };
    floor: { horizon: number; start: number; full: number; centerX: number; depth: number; cell: number; stretch: number; strength: number; end?: [number, number] };
    glows: BackdropGlow[];
    bubbles: BackdropBubbles;
    /** Opaque RGB map: R = water/light, G = paving, B = moving streams. */
    regionTexture?: string;
    /** Stationary editor layers to composite once before lighting, e.g. the erased painted bell. */
    baseLayers?: string[];
    surface?: { depth: number; strength: number };
    flows?: BackdropFlow[];
    timeScale?: number;
    /** Removes baked shafts only in WebGL, then replaces them with independently moving light. */
    sunShafts?: {
        cleanPlateHost: string;
        strength: number;
        drift: number;
        /** Surface x, downward slope dx/dy, half-width, visible depth, in art pixels. Up to six. */
        beams: Array<[number, number, number, number]>;
    };
}
export interface BackdropBox { x: number; y: number; width: number; height: number; depth: number }

/** Encodings shared by the map builders and the fragment shader. */
export const SWAY_MAP = { width: 320, height: 180, maxAmplitude: 4, phaseMin: -0.5, phaseRange: 7 } as const;
/** Noise maps store `0.5 + field / NOISE_RANGE`. */
export const NOISE_RANGE = 6;
export const NOISE_MAP = { width: 128, height: 72 } as const;
/** Ray noise covers the angle range ±`angle` radians around straight down. */
export const RAY_MAP = { width: 1024, height: 4, angle: 1.25 } as const;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothstep = (edge0: number, edge1: number, value: number) => {
    const t = clamp((value - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
};

/** Winding parity; used to keep rigid architecture out of the plant displacement map. */
export function insidePolygon(x: number, y: number, polygon: BackdropPolygon): boolean {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

/** Mulberry32: tiny, fast and identical on every device, so the scene is laid out the same everywhere. */
export function seededRandom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const between = (random: () => number, min: number, max: number) => min + (max - min) * random();
function gaussian(random: () => number): number {
    let u = 0;
    while (u === 0) u = random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * random());
}

/**
 * Bakes every plant rectangle into one small texture: R = sway amplitude, G = phase, B = height above the root.
 * The shader then needs a single lookup per pixel instead of evaluating each plant.
 */
export function buildSwayMap(profile: BackdropProfile, random: () => number): Uint8ClampedArray {
    const { width: mapWidth, height: mapHeight, maxAmplitude, phaseMin, phaseRange } = SWAY_MAP;
    const { width: artWidth, height: artHeight } = profile.art;
    const stepX = artWidth / mapWidth, stepY = artHeight / mapHeight;
    const amplitude = new Float32Array(mapWidth * mapHeight);
    const phase = new Float32Array(mapWidth * mapHeight);
    const lift = new Float32Array(mapWidth * mapHeight);
    for (const [x0, y0, x1, y1, strength, anchor] of profile.sway.plants) {
        const rooted = anchor !== 't';
        const centerX = (x0 + x1) / 2, centerY = (y0 + y1) / 2;
        // The feathered edge sits outside the plant, so its tips still move at full strength.
        const radiusX = (x1 - x0) / 2 + 12, radiusY = (y1 - y0) / 2 + 14;
        // Neighbouring plants share a phase that drifts across the scene like one slow current.
        const plantPhase = TAU * 0.9 * centerX / artWidth + (random() - 0.5);
        const pad = Math.max(14, profile.sway.feather ?? 0);
        const left = Math.max(0, Math.floor((x0 - pad) / stepX)), right = Math.min(mapWidth, Math.ceil((x1 + pad) / stepX));
        const top = Math.max(0, Math.floor((y0 - (rooted ? 14 : 4)) / stepY));
        const bottom = Math.min(mapHeight, Math.ceil((y1 + (rooted ? 4 : 14)) / stepY));
        for (let row = top; row < bottom; row++) for (let column = left; column < right; column++) {
            const x = (column + 0.5) * stepX, y = (row + 0.5) * stepY;
            if (profile.sway.exclude?.some(polygon => insidePolygon(x, y, polygon))) continue;
            const distance = Math.cbrt(Math.abs((x - centerX) / radiusX) ** 3 + Math.abs((y - centerY) / radiusY) ** 3);
            const outside = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
            const mask = profile.sway.feather
                ? 1 - smoothstep(0, profile.sway.feather, outside)
                : 1 - smoothstep(0.55, 1, distance);
            if (mask <= 0) continue;
            const height = clamp((rooted ? y1 - y : y - y0) / (y1 - y0));
            const weight = strength * mask * height ** 1.25;
            const index = row * mapWidth + column;
            amplitude[index] += weight; phase[index] += weight * plantPhase; lift[index] += weight * height;
        }
    }
    const pixels = new Uint8ClampedArray(mapWidth * mapHeight * 4);
    for (let index = 0; index < amplitude.length; index++) {
        const weight = amplitude[index], moving = weight > 1e-4;
        const still = TAU * 0.9 * ((index % mapWidth) + 0.5) / mapWidth;
        pixels[index * 4] = 255 * Math.min(weight, maxAmplitude) / maxAmplitude;
        pixels[index * 4 + 1] = 255 * ((moving ? phase[index] / weight : still) - phaseMin) / phaseRange;
        pixels[index * 4 + 2] = 255 * (moving ? lift[index] / weight : 0);
        pixels[index * 4 + 3] = 255;
    }
    return pixels;
}

function blur(values: Float32Array, width: number, height: number, sigma: number, horizontal: boolean): Float32Array {
    const radius = Math.ceil(sigma * 3), kernel = new Float32Array(radius * 2 + 1);
    let total = 0;
    for (let offset = -radius; offset <= radius; offset++) total += kernel[offset + radius] = Math.exp(-offset * offset / (2 * sigma * sigma));
    const out = new Float32Array(values.length);
    const length = horizontal ? width : height, stride = horizontal ? 1 : width;
    for (let line = 0; line < (horizontal ? height : width); line++) {
        const start = horizontal ? line * width : line;
        for (let position = 0; position < length; position++) {
            let sum = 0;
            for (let offset = -radius; offset <= radius; offset++) {
                // Wrapping keeps the statistics even at the border; the seam is never sampled across.
                const source = ((position + offset) % length + length) % length;
                sum += values[start + source * stride] * kernel[offset + radius];
            }
            out[start + position * stride] = sum / total;
        }
    }
    return out;
}

/** White noise low-passed with a gaussian, normalised to zero mean and unit deviation. */
export function smoothField(width: number, height: number, sigma: number, random: () => number): Float32Array {
    let field = new Float32Array(width * height);
    for (let index = 0; index < field.length; index++) field[index] = gaussian(random);
    field = blur(field, width, height, sigma, true);
    if (height > 1) field = blur(field, width, height, sigma, false);
    let mean = 0, variance = 0;
    for (const value of field) mean += value / field.length;
    for (const value of field) variance += (value - mean) ** 2 / field.length;
    const deviation = Math.sqrt(variance) || 1;
    return field.map(value => (value - mean) / deviation);
}

const encodeNoise = (value: number) => 255 * (0.5 + value / NOISE_RANGE);

/** Three independent soft fields (features ≈ 70 art pixels) for the drifting light patches. */
export function buildNoiseMap(random: () => number): Uint8ClampedArray {
    const { width, height } = NOISE_MAP;
    const fields = [0, 1, 2].map(() => smoothField(width, height, 7, random));
    const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let index = 0; index < width * height; index++)
        for (let channel = 0; channel < 3; channel++) pixels[index * 4 + channel] = encodeNoise(fields[channel][index]);
    return pixels;
}

/**
 * God rays are 1-D noise over the angle from the light. Row pair 0 holds a static band and one
 * rotating pair, row pair 1 a second rotating pair; mixing them over time lets rays kindle and fade.
 */
export function buildRayMap(random: () => number): Uint8ClampedArray {
    const { width, height } = RAY_MAP;
    const perRadian = width / (RAY_MAP.angle * 2);
    const band = () => {
        const wide = smoothField(width, 1, 0.034 * perRadian, random), thin = smoothField(width, 1, 0.011 * perRadian, random);
        return wide.map((value, index) => 0.68 * value + 0.32 * thin[index]);
    };
    const bands = [0, 1, 2, 3, 4].map(band);
    const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
        const first = row < height / 2 ? 0 : 3;
        for (let channel = 0; channel < 3; channel++) {
            const source = bands[first + channel];
            pixels[(row * width + column) * 4 + channel] = source ? encodeNoise(source[column]) : 128;
        }
    }
    return pixels;
}

/** How strongly the light shafts reach a point of the artwork (0…1). */
export function rayEnvelope(profile: BackdropProfile, x: number, y: number): number {
    const { origin, spread, depthFade } = profile.light;
    const angle = (Math.atan2(x - origin[0], y - origin[1]) - (profile.light.angle ?? 0)) / spread;
    return Math.exp(-angle * angle) * (1 - depthFade * smoothstep(0, 1, y / profile.art.height));
}

/** Per-iteration times of the caustic pattern: one iteration completes a turn, the others only wobble. */
export function causticTimes(phase: number, out: number[] = []): number[] {
    out[0] = -phase;
    out[1] = 1.3 + 0.9 * Math.sin(phase + 0.5);
    out[2] = 2.1 + 0.5 * Math.sin(phase + 2.0);
    out[3] = 0.7 + 0.4 * Math.sin(phase + 3.5);
    out[4] = 4.2 + 0.8 * Math.sin(phase + 5.0);
    return out;
}

export interface BubbleSpec {
    x: number; y: number; radius: number; rise: number; period: number; phase: number;
    wobble: number; wobbleRate: number; wobblePhase: number; drift: number; brightness: number; depth: number;
}
export interface ParticlePose { x: number; y: number; radius: number; alpha: number }

function bubble(random: () => number, x: number, y: number, radius: [number, number], rise: number,
    spread: number, wobble: number, depth: number): BubbleSpec {
    const size = between(random, radius[0], radius[1]);
    return {
        x: x + gaussian(random) * spread, y: y + between(random, -4, 4), radius: size,
        // Larger bubbles travel further before they dissolve.
        rise: rise * between(random, 0.7, 1.1) * (0.6 + 0.4 * size / radius[1]),
        period: BACKDROP_CYCLE * between(random, 0.85, 1.35), phase: random(),
        wobble: wobble * between(random, 0.5, 1.3), wobbleRate: between(random, 1.5, 4), wobblePhase: between(random, 0, TAU),
        drift: gaussian(random) * 9, brightness: between(random, 0.7, 1), depth,
    };
}

/**
 * Vent boxes come from the scene layout: bubbles start at the bottom centre and rise through the
 * box height. Loose and large bubbles are scattered over `field`. `share` thins everything out
 * for slow renderers.
 */
export function createBubbles(config: BackdropBubbles, vents: Array<BackdropBox | undefined>, field: BackdropBox,
    random: () => number, share = 1): BubbleSpec[] {
    const count = (full: number) => full > 0 && share > 0 ? Math.max(1, Math.round(full * share)) : 0;
    const bubbles: BubbleSpec[] = [];
    config.vents.forEach((vent, index) => {
        const box = vents[index];
        if (!box) return;
        for (let i = 0; i < count(vent.count); i++)
            bubbles.push(bubble(random, box.x, box.y + box.height / 2, vent.radius, box.height, box.width / 6, vent.wobble, box.depth));
    });
    const left = field.x - field.width / 2, top = field.y - field.height / 2, scale = field.height / 720;
    for (let i = 0; i < count(config.loose.count); i++)
        bubbles.push(bubble(random, left + field.width * between(random, 0.02, 0.98), top + field.height * between(random, 0.36, 1.01),
            config.loose.radius, between(random, config.loose.rise[0], config.loose.rise[1]) * scale, 0, 3, field.depth));
    for (let i = 0; i < count(config.large.count); i++)
        bubbles.push(bubble(random, left + field.width * between(random, 0.15, 0.9), top + field.height * between(random, 0.85, 0.98),
            config.large.radius, config.large.rise * scale, 0, 5, field.depth));
    return bubbles;
}

/** A bubble fades in, rises with a growing wobble and dissolves; its life restarts invisibly. */
export function bubblePose(spec: BubbleSpec, seconds: number, out: ParticlePose): ParticlePose {
    const life = (seconds / spec.period + spec.phase) % 1;
    out.alpha = smoothstep(0, 0.06, life) * (1 - smoothstep(0.72, 1, life)) * spec.brightness;
    out.x = spec.x + spec.wobble * Math.sin(TAU * spec.wobbleRate * life + spec.wobblePhase) * (0.3 + 0.7 * life) + spec.drift * life;
    out.y = spec.y - spec.rise * (0.2 * life * life + 0.8 * life);
    out.radius = spec.radius * (0.85 + 0.3 * life);
    return out;
}

export interface MoteSpec {
    x: number; y: number; driftX: number; driftY: number; period: number; phase: number;
    size: number; twinkle: number; twinklePhase: number; brightness: number;
}

/** Drifting specks of sediment, brighter where `light` says the shafts fall. */
export function createMotes(count: number, field: BackdropBox, light: (x: number, y: number) => number, random: () => number): MoteSpec[] {
    const left = field.x - field.width / 2, top = field.y - field.height / 2;
    return Array.from({ length: count }, () => {
        const x = left + field.width * random(), y = top + field.height * 0.89 * random();
        return {
            x, y, driftX: between(random, 4, 13), driftY: between(random, -2.5, 4),
            period: BACKDROP_CYCLE * between(random, 0.9, 1.4), phase: random(), size: between(random, 0.65, 1.15),
            twinkle: 1 + Math.floor(random() * 3), twinklePhase: between(random, 0, TAU),
            brightness: between(random, 0.35, 0.8) * (0.35 + 0.65 * light(x, y)),
        };
    });
}

export function motePose(spec: MoteSpec, seconds: number, out: ParticlePose): ParticlePose {
    const life = (seconds / spec.period + spec.phase) % 1;
    out.x = spec.x + spec.driftX * (life - 0.5) * spec.period + 2 * Math.sin(TAU * 2 * life + spec.twinklePhase);
    out.y = spec.y + spec.driftY * (life - 0.5) * spec.period;
    out.alpha = Math.sin(Math.PI * life) ** 1.5 * (0.6 + 0.4 * Math.sin(TAU * spec.twinkle * life + spec.twinklePhase)) * spec.brightness * 0.55;
    out.radius = spec.size;
    return out;
}

/** Texture radius of the painted bubble; game objects scale it down to a few pixels. */
export const BUBBLE_TEXTURE = { size: 64, radius: 24 } as const;
export const MOTE_TEXTURE = { size: 24, sigma: 4 } as const;

/**
 * A bubble is a rim that is brighter towards the surface plus one specular glint.
 * `reference` is the on-screen radius the proportions are tuned for: tiny bubbles need a
 * relatively thicker rim to stay visible.
 */
export function paintBubble(reference: number): Uint8ClampedArray {
    const { size, radius } = BUBBLE_TEXTURE, scale = radius / reference;
    const rimWidth = (0.26 + 0.34 / reference) * radius, glint = (0.22 + 0.28 / reference) * radius;
    const pixels = new Uint8ClampedArray(size * size * 4);
    for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
        const dx = column + 0.5 - size / 2, dy = row + 0.5 - size / 2, distance = Math.hypot(dx, dy);
        const disk = clamp((radius - distance) / scale + 0.5);
        const rim = Math.exp(-(((distance - 0.82 * radius) / rimWidth) ** 2)) * disk;
        const body = clamp(0.10 * disk + 0.58 * rim * (0.62 + 0.38 * clamp(-dy / radius, -1, 1)));
        const spec = clamp(0.9 * Math.min(1, reference / 1.6)
            * Math.exp(-((dx + 0.36 * radius) ** 2 + (dy + 0.36 * radius) ** 2) / (glint * glint)) * disk);
        const alpha = body + spec - body * spec;
        const index = (row * size + column) * 4;
        // Glint (white) over the pale blue body, stored un-premultiplied as a canvas expects.
        [0.62, 0.86, 1].forEach((channel, offset) => {
            pixels[index + offset] = alpha > 0 ? 255 * (channel * body * (1 - spec) + spec) / alpha : 255;
        });
        pixels[index + 3] = 255 * alpha;
    }
    return pixels;
}

export function paintMote(): Uint8ClampedArray {
    const { size, sigma } = MOTE_TEXTURE;
    const pixels = new Uint8ClampedArray(size * size * 4);
    for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
        const distance = Math.hypot(column + 0.5 - size / 2, row + 0.5 - size / 2);
        pixels.set([168, 224, 255, 255 * Math.exp(-distance * distance / (2 * sigma * sigma))], (row * size + column) * 4);
    }
    return pixels;
}
