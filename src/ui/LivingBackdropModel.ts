/**
 * Pure maths behind living backdrops. No Phaser here, so it runs in unit tests.
 *
 * A backdrop profile describes what is painted into one background: where its plants and smoke
 * are, where light plays, where grass grows and where particles appear. All profile coordinates
 * are in the artwork's own pixel space with a top-left origin; the renderer maps them onto
 * wherever the scene draws the picture.
 *
 * The underwater rooms still run on the older UnderwaterBackdropModel; this module covers scenes
 * on land and is laid out so the water effects can move in as further blocks.
 */
export const TAU = Math.PI * 2;
/** Base rhythm in seconds; individual effects run at unrelated multiples so the scene never visibly loops. */
export const BACKDROP_CYCLE = 5.76;

/**
 * A rectangle around one painted plant; `b` is rooted at its bottom edge, `t` hangs from the top.
 * `wave` is how many radians the tip lags behind the root (default: a gentle 1.4).
 */
export type BackdropPlant = [x0: number, y0: number, x1: number, y1: number, amplitude: number, anchor: string, wave?: number];
/** Something long and soft that sways along a painted line: a smoke plume, a rope, a vine. Root first. */
export interface BackdropRibbon { path: Array<[number, number]>; width: [number, number]; amplitude: number; wave: number }
/** A feathered rectangle: `[x0, y0, x1, y1, feather]`. */
export type BackdropRegion = [x0: number, y0: number, x1: number, y1: number, feather: number];
export interface BackdropGlow {
    x: number; y: number; radiusX: number; radiusY: number; core: number;
    color: [number, number, number]; strength: number;
    /** `0.5 + 0.32 sin(k1·φ + a1) + 0.18 sin(k2·φ + a2)` as [k1, a1, k2, a2]. */
    pulse: [number, number, number, number];
    /** Dims and brightens a light that is already painted, as a share of its brightness. */
    breathe?: number;
}
export type BackdropEmitter =
    /** Glowing specks drifting through `box`. `drift` is [x min, x max, y min, y max] in px/s. */
    | { kind: 'motes'; count: number; box: [number, number, number, number]; color: [number, number, number];
        drift: [number, number, number, number]; size: [number, number]; brightness: [number, number] }
    /** Puffs travelling along a sway ribbon (by index) or along their own `path`. */
    | { kind: 'smoke'; ribbon?: number; path?: Array<[number, number]>; width: [number, number]; count: number;
        radius: [number, number]; alpha: [number, number]; seconds: [number, number] }
    /** Short glints at `[x, y, spread]` points. */
    | { kind: 'sparkles'; points: Array<[number, number, number]>; each: number; size: [number, number]; seconds: [number, number] }
    /** Leaves leaving `box` and tumbling down; `drift` is the sideways travel over one fall. */
    | { kind: 'leaves'; box: [number, number, number, number]; count: number; fall: [number, number];
        drift: [number, number]; seconds: [number, number]; size: [number, number] };

export interface BackdropProfile {
    art: { width: number; height: number };
    sway?: { gain: number; limit: number; plants: BackdropPlant[]; ribbons?: BackdropRibbon[]; feather?: number };
    /**
     * Slow patches of light and shadow. `region` confines them and `tone` keeps them off pixels
     * of the wrong colour: `[r, g, b, from, to]` is `smoothstep(from, to, dot(colour, rgb))`.
     */
    dapple?: { strength: number; region?: BackdropRegion; tone?: [number, number, number, number, number] };
    /** Wind running over grass: waves `wavelength` px apart travel in `direction` (-1 left, 1 right). */
    gust?: { region: BackdropRegion; wavelength: number; skew: number; direction: number; bend: number; strength: number;
        seconds: [number, number, number, number] };
    glows?: BackdropGlow[];
    /**
     * Painted clouds drift sideways at `speed` px/s (negative = left). The shader tells sky from
     * everything in front of it by colour: a pixel belongs to the sky when it lies between the
     * clear sky of its row and `cloud`, the lightest cloud colour, within `tolerance` (from, to).
     */
    sky?: { region: BackdropRegion; speed: number; cloud: [number, number, number]; tolerance: [number, number] };
    /** Authored RGB mask: lake surface, falling water, furnace. Stone/dock edges stay black. */
    water?: { mask: string; horizon: number; bend: number; contrast: number; flowBend: number; flowContrast: number };
    /** A fixed stone room: moving overhead light and masked luminous inlays, with no geometry warp. */
    arena?: { mask: string; origin: [number, number]; strength: number; pulse: number; prism?: number };
    particles: BackdropEmitter[];
}
export interface BackdropBox { x: number; y: number; width: number; height: number; depth: number }

/** Encodings shared by the map builders and the fragment shader. */
export const SWAY_MAP = { width: 320, height: 180, maxAmplitude: 6, phaseMin: -0.5, phaseRange: 7, maxLag: 8 } as const;
/** Radians a plant's tip lags behind its root unless it says otherwise. */
export const PLANT_WAVE = 1.4;
/** Noise maps store `0.5 + field / NOISE_RANGE`. */
export const NOISE_RANGE = 6;
export const NOISE_MAP = { width: 128, height: 72 } as const;
/** The sky map is twice this tall: the cloudless sky on top, the open-sky mask below it. */
export const SKY_MAP = { width: 320, height: 180 } as const;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothstep = (edge0: number, edge1: number, value: number) => {
    const t = clamp((value - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
};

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

/** A polyline measured once, so points along it and distances to it are cheap. */
export interface BackdropTrack { points: Array<[number, number]>; starts: number[]; length: number }
export interface TrackPoint { x: number; y: number; normalX: number; normalY: number }

export function buildTrack(points: Array<[number, number]>): BackdropTrack {
    const starts = [0];
    for (let index = 1; index < points.length; index++)
        starts.push(starts[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]));
    return { points, starts, length: starts[starts.length - 1] };
}

/** Position and unit normal at `along` (0 = root, 1 = tip). */
export function trackPoint(track: BackdropTrack, along: number, out: TrackPoint): TrackPoint {
    const distance = clamp(along) * track.length;
    let segment = 0;
    while (segment < track.points.length - 2 && track.starts[segment + 1] < distance) segment++;
    const [ax, ay] = track.points[segment], [bx, by] = track.points[segment + 1];
    const span = track.starts[segment + 1] - track.starts[segment] || 1, t = (distance - track.starts[segment]) / span;
    out.x = ax + (bx - ax) * t; out.y = ay + (by - ay) * t;
    out.normalX = -(by - ay) / span; out.normalY = (bx - ax) / span;
    return out;
}

function nearestOnTrack(track: BackdropTrack, x: number, y: number): { distance: number; along: number } {
    let best = Infinity, along = 0;
    for (let segment = 0; segment < track.points.length - 1; segment++) {
        const [ax, ay] = track.points[segment], [bx, by] = track.points[segment + 1];
        const dx = bx - ax, dy = by - ay, span = dx * dx + dy * dy || 1;
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / span);
        const distance = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        if (distance >= best) continue;
        best = distance;
        along = (track.starts[segment] + Math.sqrt(span) * t) / track.length;
    }
    return { distance: best, along };
}

/** How far outside a ribbon's painted width its motion still reaches, so soft edges move with it. */
const RIBBON_FEATHER = 12;

/**
 * Bakes everything that sways into one small texture: R = amplitude, G = phase, B = lag behind the root.
 * The shader then needs a single lookup per pixel instead of evaluating each plant.
 */
export function buildSwayMap(profile: BackdropProfile, random: () => number): Uint8ClampedArray {
    const { width: mapWidth, height: mapHeight, maxAmplitude, phaseMin, phaseRange, maxLag } = SWAY_MAP;
    const { width: artWidth, height: artHeight } = profile.art;
    const stepX = artWidth / mapWidth, stepY = artHeight / mapHeight;
    const amplitude = new Float32Array(mapWidth * mapHeight);
    const phase = new Float32Array(mapWidth * mapHeight);
    const lag = new Float32Array(mapWidth * mapHeight);
    const columns = (from: number, to: number) => [Math.max(0, Math.floor(from / stepX)), Math.min(mapWidth, Math.ceil(to / stepX))];
    const rows = (from: number, to: number) => [Math.max(0, Math.floor(from / stepY)), Math.min(mapHeight, Math.ceil(to / stepY))];
    for (const [x0, y0, x1, y1, strength, anchor, wave = PLANT_WAVE] of profile.sway?.plants ?? []) {
        const rooted = anchor !== 't';
        const centerX = (x0 + x1) / 2, centerY = (y0 + y1) / 2;
        // The feathered edge sits outside the plant, so its tips still move at full strength.
        const radiusX = (x1 - x0) / 2 + 12, radiusY = (y1 - y0) / 2 + 14;
        // Neighbouring plants share a phase that drifts across the scene like one slow current.
        const plantPhase = TAU * 0.9 * centerX / artWidth + (random() - 0.5);
        const pad = Math.max(14, profile.sway?.feather ?? 0);
        const [left, right] = columns(x0 - pad, x1 + pad);
        const [top, bottom] = rows(y0 - (rooted ? 14 : 4), y1 + (rooted ? 4 : 14));
        for (let row = top; row < bottom; row++) for (let column = left; column < right; column++) {
            const x = (column + 0.5) * stepX, y = (row + 0.5) * stepY;
            const distance = Math.cbrt(Math.abs((x - centerX) / radiusX) ** 3 + Math.abs((y - centerY) / radiusY) ** 3);
            const outside = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
            const mask = profile.sway?.feather
                ? 1 - smoothstep(0, profile.sway.feather, outside)
                : 1 - smoothstep(0.55, 1, distance);
            if (mask <= 0) continue;
            const height = clamp((rooted ? y1 - y : y - y0) / (y1 - y0));
            const weight = strength * mask * height ** 1.25;
            const index = row * mapWidth + column;
            amplitude[index] += weight; phase[index] += weight * plantPhase; lag[index] += weight * wave * height;
        }
    }
    for (const ribbon of profile.sway?.ribbons ?? []) {
        const track = buildTrack(ribbon.path);
        const ribbonPhase = TAU * 0.9 * ribbon.path[0][0] / artWidth + (random() - 0.5);
        const reach = Math.max(ribbon.width[0], ribbon.width[1]) + RIBBON_FEATHER;
        const xs = ribbon.path.map(point => point[0]), ys = ribbon.path.map(point => point[1]);
        const [left, right] = columns(Math.min(...xs) - reach, Math.max(...xs) + reach);
        const [top, bottom] = rows(Math.min(...ys) - reach, Math.max(...ys) + reach);
        for (let row = top; row < bottom; row++) for (let column = left; column < right; column++) {
            const { distance, along } = nearestOnTrack(track, (column + 0.5) * stepX, (row + 0.5) * stepY);
            const half = ribbon.width[0] + (ribbon.width[1] - ribbon.width[0]) * along + RIBBON_FEATHER;
            const mask = 1 - smoothstep(0.55, 1, distance / half);
            if (mask <= 0) continue;
            // The source stays put; a third of the way along the ribbon is free to wander.
            const weight = ribbon.amplitude * mask * smoothstep(0, 0.3, along) * (0.55 + 0.45 * along);
            const index = row * mapWidth + column;
            amplitude[index] += weight; phase[index] += weight * ribbonPhase; lag[index] += weight * ribbon.wave * along;
        }
    }
    const pixels = new Uint8ClampedArray(mapWidth * mapHeight * 4);
    for (let index = 0; index < amplitude.length; index++) {
        const weight = amplitude[index], moving = weight > 1e-4;
        const still = TAU * 0.9 * ((index % mapWidth) + 0.5) / mapWidth;
        pixels[index * 4] = 255 * Math.min(weight, maxAmplitude) / maxAmplitude;
        pixels[index * 4 + 1] = 255 * ((moving ? phase[index] / weight : still) - phaseMin) / phaseRange;
        pixels[index * 4 + 2] = 255 * (moving ? lag[index] / weight : 0) / maxLag;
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

/** Three independent soft fields (features ≈ 70 art pixels) for the drifting light patches. */
export function buildNoiseMap(random: () => number): Uint8ClampedArray {
    const { width, height } = NOISE_MAP;
    const fields = [0, 1, 2].map(() => smoothField(width, height, 7, random));
    const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let index = 0; index < width * height; index++)
        for (let channel = 0; channel < 3; channel++) pixels[index * 4 + channel] = 255 * (0.5 + fields[channel][index] / NOISE_RANGE);
    return pixels;
}

/** Gaussian blur that repeats the edge instead of wrapping: a picture's left side knows nothing of its right. */
function soften(values: Float32Array, width: number, height: number, sigma: number, horizontal: boolean): Float32Array {
    const radius = Math.ceil(sigma * 2.5), kernel = new Float32Array(radius * 2 + 1);
    let total = 0;
    for (let offset = -radius; offset <= radius; offset++) total += kernel[offset + radius] = Math.exp(-offset * offset / (2 * sigma * sigma));
    const out = new Float32Array(values.length), length = horizontal ? width : height, stride = horizontal ? 1 : width;
    for (let line = 0; line < (horizontal ? height : width); line++) {
        const start = horizontal ? line * width : line;
        for (let position = 0; position < length; position++) {
            let sum = 0;
            for (let offset = -radius; offset <= radius; offset++)
                sum += values[start + clamp(position + offset, 0, length - 1) * stride] * kernel[offset + radius];
            out[start + position * stride] = sum / total;
        }
    }
    return out;
}

/**
 * Reads the sky out of a thumbnail of the artwork (SKY_MAP-sized RGBA) so the shader can move its clouds.
 *
 * Top half: the sky as it would look without clouds, filled in from the clear blue around them.
 * Bottom half: 1 in open sky, falling to 0 next to anything painted in front of it. A cloud that
 * was half hidden behind a tree fades out there instead of ending in the tree's outline.
 */
export function buildSkyMap(profile: BackdropProfile, thumbnail: ArrayLike<number>): Uint8ClampedArray {
    const { width, height } = SKY_MAP, sky = profile.sky!, size = width * height;
    const scaleX = width / profile.art.width, scaleY = height / profile.art.height;
    const inRegion = (column: number, row: number) => column + 0.5 >= sky.region[0] * scaleX && column + 0.5 <= sky.region[2] * scaleX
        && row + 0.5 >= sky.region[1] * scaleY && row + 0.5 <= sky.region[3] * scaleY;
    const channel = (index: number, offset: number) => thumbnail[index * 4 + offset] / 255;
    // Clear sky is the bluest part of each row; clouds and haze are paler, everything else is not blue at all.
    const clean = new Float32Array(size), rowColor: Array<[number, number, number] | undefined> = [];
    for (let row = 0; row < height; row++) {
        const blues: number[] = [];
        for (let column = 0; column < width; column++) {
            const index = row * width + column, blue = channel(index, 2) - channel(index, 0);
            if (inRegion(column, row) && blue > 0.2) blues.push(blue);
        }
        if (blues.length < 8) continue;
        blues.sort((a, b) => a - b);
        const bluest = blues[Math.floor(blues.length * 0.85)], sum = [0, 0, 0];
        let count = 0;
        for (let column = 0; column < width; column++) {
            const index = row * width + column;
            if (!inRegion(column, row) || channel(index, 2) - channel(index, 0) < bluest - 0.06) continue;
            clean[index] = 1; count++;
            for (let offset = 0; offset < 3; offset++) sum[offset] += channel(index, offset);
        }
        rowColor[row] = [sum[0] / count, sum[1] / count, sum[2] / count];
    }
    // Rows without any sky borrow the nearest row that has some.
    const known = rowColor.map((color, row) => color ? row : -1).filter(row => row >= 0);
    const nearest = (row: number) => rowColor[known.reduce((best, candidate) => Math.abs(candidate - row) < Math.abs(best - row) ? candidate : best, known[0] ?? 0)] ?? [0.5, 0.7, 0.9];
    const spread = (values: Float32Array) => soften(soften(values, width, height, 36, true), width, height, 2, false);
    const weight = spread(clean);
    const plate = [0, 1, 2].map(offset => {
        const blurred = spread(Float32Array.from(clean, (value, index) => value * channel(index, offset)));
        // Far from any clear sky the estimate falls back to the colour of its row.
        return Float32Array.from(blurred, (value, index) => (value + 0.02 * nearest(Math.floor(index / width))[offset]) / (weight[index] + 0.02));
    });
    // Sky and cloud lie on the line from the clear sky to the lightest cloud; anything off it stands in front.
    const open = new Float32Array(size);
    for (let index = 0; index < size; index++) {
        if (!inRegion(index % width, Math.floor(index / width))) continue;
        const toCloud = [0, 1, 2].map(offset => sky.cloud[offset] / 255 - plate[offset][index]);
        const away = [0, 1, 2].map(offset => channel(index, offset) - plate[offset][index]);
        const length = toCloud[0] ** 2 + toCloud[1] ** 2 + toCloud[2] ** 2 || 1e-4;
        const amount = clamp((away[0] * toCloud[0] + away[1] * toCloud[1] + away[2] * toCloud[2]) / length, 0, 1.2);
        open[index] = Math.hypot(away[0] - amount * toCloud[0], away[1] - amount * toCloud[1], away[2] - amount * toCloud[2]) < sky.tolerance[1] ? 1 : 0;
    }
    const clearance = soften(soften(open, width, height, 3, true), width, height, 3, false);
    const pixels = new Uint8ClampedArray(size * 8).fill(255);
    for (let index = 0; index < size; index++) {
        for (let offset = 0; offset < 3; offset++) {
            pixels[index * 4 + offset] = 255 * plate[offset][index];
            pixels[(size + index) * 4 + offset] = 255 * smoothstep(0.6, 0.97, clearance[index]);
        }
    }
    return pixels;
}

/** The two halves of a glow's pulse: `level` scales the added light, `swing` (-1…1) breathes a painted one. */
export function glowPulse(glow: BackdropGlow, phase: number): { level: number; swing: number } {
    const wave = 0.32 * Math.sin(glow.pulse[0] * phase + glow.pulse[1]) + 0.18 * Math.sin(glow.pulse[2] * phase + glow.pulse[3]);
    return { level: glow.strength * (0.5 + wave), swing: 2 * wave };
}

/** `radius` is in artwork pixels; `flip` (-1…1) squashes the sprite sideways, as a tumbling leaf does. */
export interface ParticlePose { x: number; y: number; radius: number; alpha: number; angle: number; flip: number }
export const restingPose = (): ParticlePose => ({ x: 0, y: 0, radius: 0, alpha: 0, angle: 0, flip: 1 });

export interface MoteSpec {
    x: number; y: number; driftX: number; driftY: number; period: number; phase: number;
    size: number; wobble: number; twinkle: number; twinklePhase: number; brightness: number;
}

/** A speck drifts through its spot, twinkles, and is invisible when its life wraps around. */
export function motePose(spec: MoteSpec, seconds: number, out: ParticlePose): ParticlePose {
    const life = (seconds / spec.period + spec.phase) % 1;
    out.x = spec.x + spec.driftX * (life - 0.5) * spec.period + spec.wobble * Math.sin(TAU * 2 * life + spec.twinklePhase);
    out.y = spec.y + spec.driftY * (life - 0.5) * spec.period;
    out.alpha = Math.sin(Math.PI * life) ** 1.5 * (0.6 + 0.4 * Math.sin(TAU * spec.twinkle * life + spec.twinklePhase)) * spec.brightness * 0.55;
    out.radius = spec.size;
    out.angle = 0; out.flip = 1;
    return out;
}

export interface SmokeSpec {
    track: BackdropTrack; width: [number, number]; offset: number; period: number; phase: number;
    radius: number; grow: number; alpha: number; wobble: number; wobbleRate: number; wobblePhase: number; angle: number; spin: number;
}

/** A puff leaves the source small and dense, drifts along the plume, swells and thins out. */
export function smokePose(spec: SmokeSpec, seconds: number, out: ParticlePose, point: TrackPoint): ParticlePose {
    const life = (seconds / spec.period + spec.phase) % 1;
    trackPoint(spec.track, life, point);
    const half = spec.width[0] + (spec.width[1] - spec.width[0]) * life;
    const side = spec.offset * half + spec.wobble * Math.sin(TAU * spec.wobbleRate * life + spec.wobblePhase) * life;
    out.x = point.x + point.normalX * side; out.y = point.y + point.normalY * side;
    out.radius = spec.radius * (1 + (spec.grow - 1) * life);
    out.alpha = smoothstep(0, 0.14, life) * (1 - smoothstep(0.5, 1, life)) * spec.alpha;
    out.angle = spec.angle + spec.spin * life; out.flip = 1;
    return out;
}

export interface SparkleSpec { x: number; y: number; period: number; phase: number; size: number; window: number; spin: number }

/** A glint flares for a fraction of its period and is gone for the rest. */
export function sparklePose(spec: SparkleSpec, seconds: number, out: ParticlePose): ParticlePose {
    const flare = ((seconds / spec.period + spec.phase) % 1) / spec.window;
    const shine = flare < 1 ? Math.sin(Math.PI * flare) : 0;
    out.x = spec.x; out.y = spec.y;
    out.alpha = shine * shine;
    out.radius = spec.size * (0.45 + 0.55 * shine);
    out.angle = spec.spin * flare; out.flip = 1;
    return out;
}

export interface LeafSpec {
    x: number; y: number; fall: number; drift: number; period: number; phase: number; size: number;
    sway: number; swayRate: number; swayPhase: number; tumble: number;
}

/** A leaf lets go, rocks from side to side while it falls and turns over as it goes. */
export function leafPose(spec: LeafSpec, seconds: number, out: ParticlePose): ParticlePose {
    const life = (seconds / spec.period + spec.phase) % 1;
    const rock = TAU * spec.swayRate * life + spec.swayPhase;
    out.x = spec.x + spec.drift * life + spec.sway * Math.sin(rock);
    out.y = spec.y + spec.fall * (0.75 * life + 0.25 * life * life);
    out.alpha = smoothstep(0, 0.08, life) * (1 - smoothstep(0.82, 1, life));
    out.radius = spec.size;
    out.angle = 0.5 + 0.9 * Math.cos(rock);
    out.flip = Math.cos(TAU * spec.tumble * life + spec.swayPhase);
    return out;
}

/** One animated sprite of the backdrop. `look` names its painted texture (see `particleLook`). */
export interface BackdropParticle {
    kind: BackdropEmitter['kind'];
    look: string;
    pose: (seconds: number, out: ParticlePose) => ParticlePose;
}
export interface ParticleStage {
    /** Artwork pixels to scene pixels. */
    frame: { left: number; top: number; unit: number };
    /** Thins every emitter out for slow renderers. */
    share: number;
    /** False where additive blending is too slow (Canvas): glowing kinds are left out. */
    additive: boolean;
}

/**
 * Turns the authored emitters into particles. One random stream runs through all of them in the
 * authored order, so a profile lays itself out identically on every device.
 */
export function createParticles(profile: BackdropProfile, stage: ParticleStage, random: () => number): BackdropParticle[] {
    const { left, top, unit } = stage.frame;
    const count = (full: number) => Math.max(1, Math.round(full * stage.share));
    const sceneX = (x: number) => left + x * unit, sceneY = (y: number) => top + y * unit;
    const particles: BackdropParticle[] = [];
    for (const emitter of profile.particles) {
        if (emitter.kind === 'motes') {
            if (!stage.additive) continue;
            const [x0, y0, x1, y1] = emitter.box, { drift, size, brightness } = emitter;
            for (let i = 0; i < emitter.count; i++) {
                const spec: MoteSpec = {
                    x: sceneX(between(random, x0, x1)), y: sceneY(between(random, y0, y1)),
                    driftX: between(random, drift[0], drift[1]) * unit, driftY: between(random, drift[2], drift[3]) * unit,
                    period: BACKDROP_CYCLE * between(random, 0.9, 1.4), phase: random(), size: between(random, size[0], size[1]), wobble: 2 * unit,
                    twinkle: 1 + Math.floor(random() * 3), twinklePhase: between(random, 0, TAU),
                    brightness: between(random, brightness[0], brightness[1]),
                };
                particles.push({ kind: 'motes', look: `mote:${emitter.color.join(',')}`, pose: (seconds, out) => motePose(spec, seconds, out) });
            }
        } else if (emitter.kind === 'smoke') {
            const path = emitter.path ?? profile.sway?.ribbons?.[emitter.ribbon ?? 0]?.path;
            if (!path) continue;
            const track = buildTrack(path.map(([x, y]) => [sceneX(x), sceneY(y)] as [number, number]));
            const point: TrackPoint = { x: 0, y: 0, normalX: 0, normalY: 0 };
            for (let i = 0; i < count(emitter.count); i++) {
                const spec: SmokeSpec = {
                    track, width: [emitter.width[0] * unit, emitter.width[1] * unit], offset: clamp(gaussian(random) * 0.4, -0.9, 0.9),
                    period: between(random, emitter.seconds[0], emitter.seconds[1]), phase: random(),
                    radius: between(random, emitter.radius[0], emitter.radius[1]), grow: between(random, 1.7, 2.5),
                    alpha: between(random, emitter.alpha[0], emitter.alpha[1]),
                    wobble: between(random, 3, 9) * unit, wobbleRate: between(random, 0.8, 2.2), wobblePhase: between(random, 0, TAU),
                    angle: between(random, 0, TAU), spin: between(random, -0.9, 0.9),
                };
                particles.push({ kind: 'smoke', look: random() < 0.5 ? 'puff-0' : 'puff-1', pose: (seconds, out) => smokePose(spec, seconds, out, point) });
            }
        } else if (emitter.kind === 'sparkles') {
            if (!stage.additive) continue;
            for (const [x, y, spread] of emitter.points) for (let i = 0; i < emitter.each; i++) {
                const spec: SparkleSpec = {
                    x: sceneX(x + gaussian(random) * spread * 0.5), y: sceneY(y + gaussian(random) * spread * 0.5),
                    period: between(random, emitter.seconds[0], emitter.seconds[1]), phase: random(),
                    size: between(random, emitter.size[0], emitter.size[1]), window: between(random, 0.14, 0.24), spin: between(random, -0.5, 0.5),
                };
                particles.push({ kind: 'sparkles', look: 'sparkle', pose: (seconds, out) => sparklePose(spec, seconds, out) });
            }
        } else {
            for (let i = 0; i < count(emitter.count); i++) {
                const spec: LeafSpec = {
                    x: sceneX(between(random, emitter.box[0], emitter.box[2])), y: sceneY(between(random, emitter.box[1], emitter.box[3])),
                    fall: between(random, emitter.fall[0], emitter.fall[1]) * unit, drift: between(random, emitter.drift[0], emitter.drift[1]) * unit,
                    period: between(random, emitter.seconds[0], emitter.seconds[1]), phase: random(),
                    size: between(random, emitter.size[0], emitter.size[1]), sway: between(random, 8, 18) * unit,
                    swayRate: between(random, 2.2, 3.6), swayPhase: between(random, 0, TAU), tumble: 1 + Math.floor(random() * 3),
                };
                particles.push({ kind: 'leaves', look: random() < 0.6 ? 'leaf-0' : 'leaf-1', pose: (seconds, out) => leafPose(spec, seconds, out) });
            }
        }
    }
    return particles;
}

export const MOTE_TEXTURE = { size: 24, sigma: 4 } as const;
export const PUFF_TEXTURE = { size: 96, radius: 34 } as const;
export const SPARKLE_TEXTURE = { size: 64, radius: 24 } as const;
export const LEAF_TEXTURE = { size: 48, radius: 18 } as const;

/** Paints a square texture pixel by pixel; colours are stored un-premultiplied, as a canvas expects. */
function eachPixel(size: number, paint: (dx: number, dy: number) => [number, number, number, number]): Uint8ClampedArray {
    const pixels = new Uint8ClampedArray(size * size * 4);
    for (let row = 0; row < size; row++) for (let column = 0; column < size; column++)
        pixels.set(paint(column + 0.5 - size / 2, row + 0.5 - size / 2), (row * size + column) * 4);
    return pixels;
}

export function paintMote(color: [number, number, number]): Uint8ClampedArray {
    const { size, sigma } = MOTE_TEXTURE;
    return eachPixel(size, (dx, dy) => [...color, 255 * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma))]);
}

/** A puff of smoke: a few soft lobes that merge into one lumpy cloud, darkest where it is densest. */
export function paintPuff(seed: number): Uint8ClampedArray {
    const { size, radius } = PUFF_TEXTURE, random = seededRandom(seed);
    const lobes = Array.from({ length: 7 }, () => {
        const angle = between(random, 0, TAU), reach = between(random, 0, 0.5) * radius;
        return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, sigma: between(random, 0.26, 0.4) * radius };
    });
    return eachPixel(size, (dx, dy) => {
        let density = 0;
        for (const lobe of lobes) density += Math.exp(-((dx - lobe.x) ** 2 + (dy - lobe.y) ** 2) / (2 * lobe.sigma * lobe.sigma));
        // Fades to nothing well inside the texture, so a scaled puff never shows a square edge.
        const alpha = clamp(density * 0.75) * (1 - smoothstep(0.75, 1.25, Math.hypot(dx, dy) / radius));
        const tone = 96 + 38 * clamp(1.2 - density * 0.5) + 10 * clamp(-dy / radius, -1, 1);
        return [tone, tone, tone + 6, 255 * alpha];
    });
}

/** A four-pointed glint: a bright core with thin arms. */
export function paintSparkle(): Uint8ClampedArray {
    const { size, radius } = SPARKLE_TEXTURE;
    const arm = (along: number, across: number) => Math.exp(-Math.abs(along) / (0.34 * radius)) * Math.exp(-(across * across) / (2 * (0.05 * radius) ** 2));
    return eachPixel(size, (dx, dy) => {
        const core = Math.exp(-(dx * dx + dy * dy) / (2 * (0.13 * radius) ** 2));
        const edge = 1 - smoothstep(0.8, 1.2, Math.hypot(dx, dy) / radius);
        return [246, 250, 255, 255 * clamp(core + 0.85 * arm(dx, dy) + 0.85 * arm(dy, dx)) * edge];
    });
}

/** A leaf seen flat: pointed at both ends with a darker midrib. `variant` 0 is green, 1 has turned yellow. */
export function paintLeaf(variant: number): Uint8ClampedArray {
    const { size, radius } = LEAF_TEXTURE;
    const [red, green, blue] = variant === 0 ? [92, 148, 58] : [176, 168, 62];
    return eachPixel(size, (dx, dy) => {
        const along = clamp((dx + radius) / (2 * radius));
        const half = 0.42 * radius * Math.sin(Math.PI * along) ** 0.8;
        const inside = Math.abs(dx) < radius ? clamp(half - Math.abs(dy) + 0.5) : 0;
        const rib = 1 - 0.3 * clamp(1.4 - Math.abs(dy));
        const shade = rib * (0.9 + 0.2 * clamp(-dy / radius, -1, 1));
        return [red * shade, green * shade, blue * shade, 255 * inside];
    });
}

/** How a particle texture is painted and scaled. `radius` is the texture radius that stands for 1 px of pose radius. */
export interface ParticleLook { size: number; radius: number; additive: boolean; paint: () => Uint8ClampedArray }

export function particleLook(name: string): ParticleLook {
    const [family, detail] = name.split(':');
    if (family === 'mote')
        return { size: MOTE_TEXTURE.size, radius: MOTE_TEXTURE.sigma, additive: true, paint: () => paintMote(detail.split(',').map(Number) as [number, number, number]) };
    if (family === 'puff-0' || family === 'puff-1')
        return { size: PUFF_TEXTURE.size, radius: PUFF_TEXTURE.radius, additive: false, paint: () => paintPuff(family === 'puff-0' ? 5 : 19) };
    if (family === 'sparkle') return { size: SPARKLE_TEXTURE.size, radius: SPARKLE_TEXTURE.radius, additive: true, paint: paintSparkle };
    if (family === 'leaf-0' || family === 'leaf-1')
        return { size: LEAF_TEXTURE.size, radius: LEAF_TEXTURE.radius, additive: false, paint: () => paintLeaf(family === 'leaf-0' ? 0 : 1) };
    throw new Error(`Unknown particle look: ${name}`);
}
