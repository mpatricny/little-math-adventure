/**
 * Pure maths for the procedurally drawn mermaid knight: authored poses, blending, arm reach and the
 * soft chains (tail, hair). No DOM and no Phaser, so the motion can be unit tested.
 *
 * Space: rig units, x forward (the way she faces), y down, origin at the hips. Angles are radians and
 * a direction is (cos a, sin a): 0 points forward, PI / 2 down, and a growing angle turns clockwise.
 */

export const TAU = Math.PI * 2;

/** Everything an animator would key. Arms are placed by their hands; the elbows follow. */
export interface MermaidPose {
    rootX: number; rootY: number;
    /** Pitch of the whole body. Positive tips the head forward. */
    lean: number;
    /** Bend of the chest over the hips, and of the head over the chest. */
    torso: number; head: number;
    headX: number; headY: number;
    /** 0 open … 1 closed. */
    blink: number;
    /** 0 calm … 1 determined (slanted lids). */
    brow: number;
    /** 0 closed … 1 shouting. */
    mouth: number;
    /** Sword hand and the direction of the blade, in chest space. */
    swordX: number; swordY: number; swordAim: number;
    /** Which way the sword elbow bends: 1 clockwise from the line shoulder → hand, -1 the other way, 0 straight. */
    swordBend: number;
    /** Shield centre in chest space, its tilt, how much of its face we see, and its size. */
    shieldX: number; shieldY: number; shieldTilt: number; shieldTurn: number; shieldScale: number;
    /** How far the tail sweeps back, how far its root swings forward, and the size of its wave. */
    tailCurl: number; tailLead: number; tailWave: number;
    finSpread: number;
    hairWave: number;
    /** Strength of the sword trail. */
    slash: number;
}

export interface MermaidMotion {
    /** Velocity of the actor in rig units per second (screen pixels divided by the drawing scale). */
    vx: number; vy: number;
    defend?: boolean;
    /**
     * Which way she looks: 1 right, -1 left. Left out, she turns to wherever she is swimming. Given,
     * she keeps looking that way even while she is carried backwards (falling back from an enemy):
     * she then drifts in her resting pose, hair and tail trailing ahead of her, instead of diving
     * away head first.
     */
    face?: number;
}

export const MERMAID_RIG = {
    /** The chest turns about the belt; the head sits on the collar. Chest space starts at the waist. */
    waist: [0, -24], neck: [4, -38], headCentre: [4, -39],
    /** She faces the way her shield arm points: sword in the rear hand, shield in the leading one. */
    swordShoulder: [-20.5, -35], shieldShoulder: [25, -33],
    upperArm: 24, foreArm: 24,
    /** Cartoon arms may grow this much to reach a pose; at this size nobody sees it. */
    stretch: 1.4,
    /** The trail covers this part of the blade, measured from the hand. */
    trailFrom: 40, trailTo: 98,
    tailPoints: 17,
    hairPoints: 13,
    /** Speed at which she is fully in the swimming pose. */
    swimSpeed: 150,
    attackSeconds: 0.9,
    trailSeconds: 0.13,
    /** Everything she can reach in any pose, for sizing a texture: left, top, right, bottom. */
    bounds: [-215, -205, 240, 145],
} as const;

/** One lock of the mane: where it hangs at rest, in head space, and how wide it is. */
interface StrandSpec {
    /** Points the lock passes through, root first. */
    path: number[][];
    width: number;
    phase: number; rate: number;
    /** 0 = deepest in shadow … 2 = on top, in the light. */
    layer: number;
    /**
     * A flick that grows out of another lock: that lock's place in the list and how far along it.
     * It is carried and turned by its parent, so it never hangs in the water on its own.
     */
    parent?: [number, number];
}

/** A drawn-out curve turned into what the chains need: a direction and a length for every link. */
export interface Course {
    angles: Float32Array; lengths: Float32Array;
    length: number;
    startX: number; startY: number;
}

/**
 * Lays `count` points at equal spacing along the smooth curve through `path`. Authoring a lock by
 * the points it passes through is exact; animating it needs angles. This is the bridge.
 */
export function layOut(path: number[][], count: number): Course {
    const dense: number[][] = [];
    const at = (index: number) => path[Math.min(path.length - 1, Math.max(0, index))];
    for (let span = 0; span < path.length - 1; span++) {
        const [a, b, c, d] = [at(span - 1), at(span), at(span + 1), at(span + 2)];
        for (let step = 0; step < 16; step++) {
            const t = step / 16, t2 = t * t, t3 = t2 * t;
            // Catmull-Rom: passes through b and c, steered by their neighbours.
            dense.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2
                + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
        }
    }
    dense.push(path[path.length - 1]);
    const run = [0];
    for (let index = 1; index < dense.length; index++) {
        run.push(run[index - 1] + Math.hypot(dense[index][0] - dense[index - 1][0], dense[index][1] - dense[index - 1][1]));
    }
    const total = run[run.length - 1], points: number[][] = [];
    for (let index = 0, cursor = 1; index < count; index++) {
        const want = total * index / (count - 1);
        while (cursor < run.length - 1 && run[cursor] < want) cursor++;
        const k = (want - run[cursor - 1]) / (run[cursor] - run[cursor - 1] || 1);
        points.push([0, 1].map(axis => dense[cursor - 1][axis] + (dense[cursor][axis] - dense[cursor - 1][axis]) * k));
    }
    const angles = new Float32Array(count - 1), lengths = new Float32Array(count - 1);
    let length = 0;
    for (let index = 0; index < count - 1; index++) {
        const dx = points[index + 1][0] - points[index][0], dy = points[index + 1][1] - points[index][1];
        let angle = Math.atan2(dy, dx);
        // Keep turning the same way round instead of jumping by a full turn.
        if (index > 0) while (angle - angles[index - 1] > Math.PI) angle -= TAU;
        if (index > 0) while (angle - angles[index - 1] < -Math.PI) angle += TAU;
        angles[index] = angle; lengths[index] = Math.hypot(dx, dy); length += lengths[index];
    }
    return { angles, lengths, length, startX: path[0][0], startY: path[0][1] };
}

const HAIR_STRANDS: StrandSpec[] = [
    // Deep in shadow: a curtain behind the neck and one lock down each side of the back.
    { path: [[0, 12], [0, 50], [2, 86]], width: 38, phase: 2.2, rate: 1, layer: 0 },
    { path: [[-18, 20], [-26, 50], [-31, 78], [-27, 100]], width: 16, phase: 1.7, rate: 1.07, layer: 0 },
    { path: [[16, 20], [24, 50], [30, 78], [30, 98]], width: 15, phase: 4.6, rate: 0.93, layer: 0 },
    // Middle: behind her rear arm, and behind the shield arm.
    { path: [[-30, 16], [-42, 40], [-48, 64], [-46, 86], [-40, 101]], width: 13, phase: 3.0, rate: 1.03, layer: 1 },
    { path: [[-42, 8], [-56, 30], [-64, 54], [-62, 78], [-54, 98]], width: 15, phase: 0.6, rate: 0.97, layer: 1 },
    { path: [[30, 10], [40, 32], [46, 56], [46, 78], [50, 92]], width: 13, phase: 4.1, rate: 1.13, layer: 1 },
    // In the light. Behind her, one heavy lock swells outwards and turns in under itself …
    { path: [[-50, -6], [-60, 8], [-76, 24], [-85, 40], [-87, 56], [-84, 68], [-76, 73]], width: 14.5, phase: 5.2, rate: 1.19, layer: 2 },
    // … and two crescents flick out from beneath it, one above the other.
    { path: [[-50, 74], [-64, 87], [-80, 93], [-97.5, 89]], width: 9.5, phase: 2.6, rate: 0.9, layer: 2, parent: [4, 0.72] },
    { path: [[-34, 92], [-45, 104], [-56, 109], [-64, 108]], width: 9, phase: 0.2, rate: 1.09, layer: 2, parent: [3, 0.9] },
    // Ahead of her the hair clings to her head, then swells out beside the shield and ends in a flick.
    { path: [[30, 4], [36, 22], [46, 34], [58, 42], [64, 52], [63, 62], [58, 70]], width: 13, phase: 3.4, rate: 0.87, layer: 2 },
    { path: [[50, 70], [61, 81], [69, 87], [75, 88]], width: 7, phase: 1.1, rate: 1.21, layer: 2, parent: [9, 0.95] },
];

/** The points a course passes through when nothing moves it. */
function restPoints(course: Course): { x: Float32Array; y: Float32Array } {
    const count = course.angles.length + 1, x = new Float32Array(count), y = new Float32Array(count);
    x[0] = course.startX; y[0] = course.startY;
    for (let index = 0; index < count - 1; index++) {
        x[index + 1] = x[index] + Math.cos(course.angles[index]) * course.lengths[index];
        y[index + 1] = y[index] + Math.sin(course.angles[index]) * course.lengths[index];
    }
    return { x, y };
}

export const HAIR_LOCKS = HAIR_STRANDS.map(strand => {
    const course = layOut(strand.path, MERMAID_RIG.hairPoints);
    return { ...strand, course, rest: restPoints(course) };
});

/** The tail at rest, in hips space: stout under the skirt, turning back into the narrow stem of the fin. */
const TAIL_PATH = [[8, 6], [9, 22], [3, 37], [-9.5, 50.5], [-28, 59], [-51, 63.5]];
const TAIL_HALF = [22, 23.5, 22.5, 19.5, 11.5, 5.7];
export const TAIL_COURSE = layOut(TAIL_PATH, MERMAID_RIG.tailPoints);

export interface Chain {
    x: Float32Array; y: Float32Array; half: Float32Array;
    count: number; layer: number;
}

export interface Arm {
    shoulderX: number; shoulderY: number;
    elbowX: number; elbowY: number;
    handX: number; handY: number;
}

/** One finished frame: the pose plus everything that follows from it. */
export interface MermaidFrame {
    pose: MermaidPose;
    /** -1 … 1; the painter mirrors the drawing with it, so a turn passes through a thin profile. */
    facing: number;
    /** Head centre in chest space and its tilt. */
    headX: number; headY: number; headAngle: number;
    /** In hips space. */
    tail: Chain;
    finX: number; finY: number; finAngle: number;
    /** In head space. */
    hair: Chain[];
    /** In chest space. */
    sword: Arm; shield: Arm;
    /** The sword passes in front of the shield while it is ahead of it, and behind it at rest. */
    swordInFront: boolean;
    /** Sideways drift of the skirt hem. */
    skirt: number;
    /** Where the sword has just been, in actor space: hand x, hand y, direction of the blade, age in seconds. */
    trail: Float32Array; trailCount: number;
    /** 1 right after a blow lands on the shield, fading to 0. */
    flash: number;
}

const REST: MermaidPose = {
    rootX: 0, rootY: 0, lean: 0, torso: 0, head: 0, headX: 0, headY: 0,
    blink: 0, brow: 0, mouth: 0,
    swordX: -51.5, swordY: -3.4, swordAim: -1.942, swordBend: -1,
    shieldX: 48.6, shieldY: 12, shieldTilt: 0, shieldTurn: 1, shieldScale: 1,
    tailCurl: 1, tailLead: 0, tailWave: 0.12, finSpread: 1,
    hairWave: 1, slash: 0,
};

/** Shield tucked along her side like a board, sword levelled ahead of her like a lance. */
const SWIM: MermaidPose = {
    ...REST,
    lean: 0.78, torso: -0.1, head: -0.42,
    swordX: 8, swordY: 8, swordAim: -0.76, swordBend: 1,
    shieldX: 24, shieldY: 6, shieldTilt: 0.85, shieldTurn: 0.85,
    tailCurl: 0.22, tailWave: 0.4, finSpread: 0.8, hairWave: 0.6,
};

/** She coils back behind the shield and draws the sword further behind her … */
const WINDUP: Partial<MermaidPose> = {
    rootX: -9, rootY: -3, lean: -0.2, torso: -0.18, head: 0.12,
    swordX: -52, swordY: -24, swordAim: -2.55, swordBend: -1,
    shieldX: 48, shieldY: 5, shieldTilt: 0.06, shieldTurn: 1,
    tailCurl: 1.2, tailLead: -0.25, tailWave: 0.05, brow: 1,
};

/** … then the blade comes over the top while the shield swings clear and she darts forward. */
const STRIKE: Partial<MermaidPose> = {
    rootX: 22, rootY: 3, lean: 0.3, torso: 0.24, head: -0.2,
    swordX: 30, swordY: -22, swordAim: 0.4, swordBend: 1,
    shieldX: 6, shieldY: 16, shieldTilt: -0.95, shieldTurn: 0.78,
    tailCurl: 0.45, tailLead: 0.3, tailWave: 0.3, finSpread: 0.75,
    brow: 1, mouth: 1,
};

const GUARD: Partial<MermaidPose> = {
    rootX: -5, rootY: 0, lean: -0.1, torso: 0.14, head: 0.02, headX: -1, headY: 3,
    swordX: -48, swordY: 0, swordAim: -1.82, swordBend: -1,
    shieldX: 40, shieldY: -6, shieldTilt: 0.04, shieldTurn: 1, shieldScale: 1.1,
    tailCurl: 0.85, tailLead: -0.4, tailWave: 0.07, brow: 0.7,
};

const TAIL_WAVES = 0.9, HAIR_WAVES = 0.85;
const FLOW_SECONDS = [0.1, 0.22, 0.42];

function clamp(value: number, low: number, high: number): number {
    return value < low ? low : value > high ? high : value;
}

function smoothstep(from: number, to: number, value: number): number {
    const t = clamp((value - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}

/** Share of the remaining distance covered in `dt` by something that settles in about `seconds`. */
function ease(dt: number, seconds: number): number {
    return 1 - Math.exp(-dt / seconds);
}

export function seededRandom(seed: number): () => number {
    let state = seed >>> 0 || 1;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function mix(pose: MermaidPose, target: Partial<MermaidPose>, weight: number): void {
    if (weight === 0) return;
    for (const key in target) {
        const name = key as keyof MermaidPose;
        pose[name] += (target[name]! - pose[name]) * weight;
    }
}

/** Floating in place: a slow bob that the chest, head and arms each answer a little later. */
export function idlePose(seconds: number, pose: MermaidPose): MermaidPose {
    Object.assign(pose, REST);
    const breath = seconds * TAU / 3.1;
    pose.rootX = 1.2 * Math.sin(seconds * TAU / 5.3);
    pose.rootY = -3.5 * Math.sin(breath);
    pose.lean = 0.03 * Math.sin(seconds * TAU / 4.3 + 1);
    pose.torso = 0.03 * Math.sin(breath - 0.9);
    pose.head = 0.035 * Math.sin(breath - 1.6);
    pose.headY = 0.6 * Math.sin(breath - 1.2);
    pose.swordY += 1.5 * Math.sin(breath - 2);
    pose.swordAim += 0.04 * Math.sin(breath - 2.4);
    pose.shieldY += 1.2 * Math.sin(breath - 1.8);
    pose.shieldTilt += 0.03 * Math.sin(breath - 2.2);
    pose.finSpread += 0.08 * Math.sin(seconds * TAU / 2.6);
    return pose;
}

/** Swimming: the body follows the tail beat, and its pitch follows the direction of travel. */
export function swimPose(tailPhase: number, climb: number, pose: MermaidPose): MermaidPose {
    Object.assign(pose, SWIM);
    // Climbing straightens her up; a dive tips her less, so the face never ends upside down.
    pose.lean = clamp(SWIM.lean + (climb < 0 ? 0.62 : 0.3) * climb, 0.05, 1.1) + 0.05 * Math.sin(tailPhase + 0.6);
    pose.rootY = 1.5 * Math.sin(tailPhase);
    pose.torso += 0.04 * Math.sin(tailPhase + 1.4);
    pose.head -= 0.03 * Math.sin(tailPhase + 2) + 0.2 * climb;
    return pose;
}

function easeOutBack(t: number): number {
    const overshoot = 1.25, u = t - 1;
    return 1 + (overshoot + 1) * u * u * u + overshoot * u * u;
}

/** How much of each attack pose is in play at `progress` (0 … 1) through the attack. */
export function attackWeights(progress: number): { wind: number; strike: number; out: number; slash: number } {
    const t = clamp(progress, 0, 1);
    const windT = clamp(t / 0.22, 0, 1);
    // Quick, but it starts from rest: she may be asked to strike straight out of a fast swim.
    const wind = 1 - (1 - windT ** 1.5) ** 2.5;
    // The stroke gathers speed over its first frames before it overshoots; a stroke that covers
    // half its arc in one frame reads as a pop, not as speed.
    const strike = t < 0.22 ? 0 : easeOutBack(clamp((t - 0.22) / 0.14, 0, 1) ** 1.6);
    const out = t < 0.5 ? 1 : 1 - smoothstep(0.5, 1, t);
    const slash = t < 0.22 || t > 0.46 ? 0 : 1 - ((t - 0.22) / 0.24) ** 2;
    return { wind, strike, out, slash };
}

/**
 * Two-bone reach. `bend` says which side of the line shoulder → hand the elbow goes to: 1 is
 * clockwise, -1 the other way. A pose keys it like any other value, so the elbow swings through
 * the straight arm instead of snapping from one side to the other.
 */
export function reach(arm: Arm, shoulderX: number, shoulderY: number, handX: number, handY: number, bend = 1): Arm {
    const { upperArm, foreArm, stretch } = MERMAID_RIG;
    let dx = handX - shoulderX, dy = handY - shoulderY;
    let distance = Math.hypot(dx, dy) || 1e-6;
    const natural = (upperArm + foreArm) * 0.995;
    const grow = clamp(distance / natural, 1, stretch);
    if (distance > natural * grow) {
        const k = natural * grow / distance;
        dx *= k; dy *= k; distance *= k;
    }
    const upper = upperArm * grow, fore = foreArm * grow;
    // Where the two bones meet when the elbow is fully bent to one side: along the line, then off it.
    const along = (upper * upper - fore * fore + distance * distance) / (2 * distance);
    const off = Math.sqrt(Math.max(0, upper * upper - along * along)) * clamp(bend, -1, 1);
    arm.shoulderX = shoulderX; arm.shoulderY = shoulderY;
    arm.elbowX = shoulderX + (dx * along - dy * off) / distance; arm.elbowY = shoulderY + (dy * along + dx * off) / distance;
    arm.handX = shoulderX + dx; arm.handY = shoulderY + dy;
    return arm;
}

/**
 * Water pushing on a soft strand turns it like a weathervane: hardest across it, not at all along
 * it, and never past `limit`. Adding the push to the strand's direction instead looks the same in a
 * calm swim but flips the strand whenever the two cancel, which a sword lunge does every time.
 */
export function swept(angle: number, flowX: number, flowY: number, strength: number, limit: number): number {
    const push = strength * (Math.sin(angle) * flowX - Math.cos(angle) * flowY);
    return angle + limit * Math.tanh(push / limit);
}

export function tailHalfWidth(u: number): number {
    const f = clamp(u, 0, 1) * (TAIL_HALF.length - 1), index = Math.min(TAIL_HALF.length - 2, Math.floor(f));
    return TAIL_HALF[index] + (TAIL_HALF[index + 1] - TAIL_HALF[index]) * (f - index);
}

function newChain(count: number, layer = 0): Chain {
    return { x: new Float32Array(count), y: new Float32Array(count), half: new Float32Array(count), count, layer };
}

function newArm(): Arm {
    return { shoulderX: 0, shoulderY: 0, elbowX: 0, elbowY: 0, handX: 0, handY: 0 };
}

const TRAIL_SAMPLES = 12;

export class MermaidRig {
    readonly frame: MermaidFrame = {
        pose: { ...REST }, facing: 1, headX: 0, headY: 0, headAngle: 0,
        tail: newChain(MERMAID_RIG.tailPoints), finX: 0, finY: 0, finAngle: 0,
        hair: HAIR_LOCKS.map(lock => newChain(MERMAID_RIG.hairPoints, lock.layer)),
        sword: newArm(), shield: newArm(), swordInFront: false, skirt: 0,
        trail: new Float32Array(TRAIL_SAMPLES * 4), trailCount: 0, flash: 0,
    };

    private seconds = 0;
    private tailPhase = 0;
    private hairPhase = 0;
    private swim = 0;
    private climb = 0;
    private guard = 0;
    private attackAt = -Infinity;
    private hitAt = -Infinity;
    private facingTarget = 1;
    private blinkAt: number;
    private readonly random: () => number;
    private readonly swimming: MermaidPose = { ...REST };
    /** Velocity of the head and hips, each remembered at three speeds: x0, y0, x1, y1, x2, y2. */
    private readonly headFlow = new Float32Array(6);
    private readonly hipsFlow = new Float32Array(6);
    private readonly last = { headX: 0, headY: 0, hipsX: 0, hipsY: 0, known: false };

    constructor(seed = 7) {
        this.random = seededRandom(seed);
        this.blinkAt = 1.2 + this.random() * 2;
        this.update(0);
    }

    /** Starts the sword stroke. Returns false while an earlier stroke is still landing. */
    attack(): boolean {
        if (this.attackProgress < 0.55) return false;
        this.attackAt = this.seconds;
        return true;
    }

    /** A blow lands on her: the shield flashes and the body rocks back. */
    hit(): void {
        this.hitAt = this.seconds;
    }

    /** 0 … 1 through the current stroke, 1 when idle. */
    get attackProgress(): number {
        return clamp((this.seconds - this.attackAt) / MERMAID_RIG.attackSeconds, 0, 1);
    }

    /** The moment the blade is at full reach; a scene can time its damage numbers to it. */
    get striking(): boolean {
        const progress = this.attackProgress;
        return progress > 0.3 && progress < 0.5;
    }

    /** The model-sheet pose: exactly as authored, with nothing swaying. For stills and for comparing art. */
    rest(): MermaidFrame {
        Object.assign(this.frame.pose, REST);
        this.frame.pose.tailWave = 0; this.frame.pose.hairWave = 0;
        this.frame.flash = 0;
        this.solve(0, { vx: 0, vy: 0 });
        return this.frame;
    }

    update(dt: number, motion: MermaidMotion = { vx: 0, vy: 0 }): MermaidFrame {
        const step = clamp(dt, 0, 0.05);
        this.seconds += step;
        const frame = this.frame, pose = frame.pose;

        if (motion.face) this.facingTarget = Math.sign(motion.face);
        else if (Math.abs(motion.vx) > 12) this.facingTarget = Math.sign(motion.vx);
        // Only travel towards where she looks counts as swimming.
        const ahead = motion.face ? Math.max(0, motion.vx * this.facingTarget) : Math.abs(motion.vx);
        // Carried backwards she neither swims nor dives, however much she rises or sinks on the way.
        const afloat = motion.face ? 1 - smoothstep(10, 80, -motion.vx * this.facingTarget) : 1;
        const speed = Math.hypot(ahead, motion.vy) * afloat;
        this.swim += (smoothstep(10, MERMAID_RIG.swimSpeed * 0.8, speed) - this.swim) * ease(step, 0.16);
        frame.facing += (this.facingTarget - frame.facing) * ease(step, 0.055);
        this.climb += (Math.atan2(motion.vy * afloat, ahead + 40) - this.climb) * ease(step, 0.2);
        this.guard += ((motion.defend ? 1 : 0) - this.guard) * ease(step, motion.defend ? 0.05 : 0.1);

        const progress = (this.seconds - this.attackAt) / MERMAID_RIG.attackSeconds;
        const attack = progress >= 0 && progress < 1 ? attackWeights(progress) : undefined;
        // One clock per soft part, advanced by a blended rate, so a change of pace never jumps.
        const beat = 0.36 + (1.7 - 0.36) * this.swim + (attack ? 1.4 * attack.strike * attack.out : 0);
        this.tailPhase = (this.tailPhase + step * TAU * beat) % TAU;
        this.hairPhase = (this.hairPhase + step * TAU * (0.3 + 0.6 * this.swim)) % (TAU * 1000);

        idlePose(this.seconds, pose);
        mix(pose, swimPose(this.tailPhase, this.climb, this.swimming), this.swim);
        if (attack) {
            const restAim = pose.swordAim;
            mix(pose, WINDUP, attack.wind * attack.out);
            mix(pose, STRIKE, attack.strike * attack.out);
            // After the stroke the blade keeps turning the way it was going (down, behind her and up
            // again) instead of coming back the way it came, across her face.
            if (progress > 0.5) pose.swordAim = STRIKE.swordAim! + (restAim + TAU - STRIKE.swordAim!) * (1 - attack.out);
            pose.slash = attack.slash;
        }
        mix(pose, GUARD, this.guard);

        const sinceHit = this.seconds - this.hitAt;
        frame.flash = 0;
        if (sinceHit >= 0 && sinceHit < 0.7) {
            // The blow arrives within a frame or two, then rings out.
            const ring = Math.exp(-sinceHit / 0.11), swing = Math.cos(sinceHit * TAU * 4.5) * (1 - Math.exp(-sinceHit / 0.012));
            pose.rootX -= 12 * ring * swing;
            pose.lean -= 0.12 * ring * swing;
            pose.shieldTilt += 0.12 * ring * Math.sin(sinceHit * TAU * 9);
            pose.blink = Math.max(pose.blink, ring > 0.5 ? 1 : 0);
            frame.flash = Math.exp(-sinceHit / 0.07);
        }

        if (this.seconds > this.blinkAt + 0.16) this.blinkAt = this.seconds + 1.8 + this.random() * 3.2;
        const lid = (this.seconds - this.blinkAt) / 0.16;
        if (lid >= 0 && lid <= 1) pose.blink = Math.max(pose.blink, 1 - Math.abs(lid * 2 - 1));

        this.solve(step, motion);
        return frame;
    }

    private solve(step: number, motion: MermaidMotion): void {
        const frame = this.frame, pose = frame.pose;
        const [waistX, waistY] = MERMAID_RIG.waist, [neckX, neckY] = MERMAID_RIG.neck;
        const [centreX, centreY] = MERMAID_RIG.headCentre;
        const cosHead = Math.cos(pose.head), sinHead = Math.sin(pose.head);
        frame.headAngle = pose.head;
        frame.headX = neckX + pose.headX + centreX * cosHead - centreY * sinHead;
        frame.headY = neckY + pose.headY + centreX * sinHead + centreY * cosHead;

        const cosTorso = Math.cos(pose.torso), sinTorso = Math.sin(pose.torso);
        const cosLean = Math.cos(pose.lean), sinLean = Math.sin(pose.lean);
        // Chest space → actor space, for anything that has to know where it really is.
        const actorX = (x: number, y: number) => {
            const hx = waistX + x * cosTorso - y * sinTorso, hy = waistY + x * sinTorso + y * cosTorso;
            return pose.rootX + hx * cosLean - hy * sinLean;
        };
        const actorY = (x: number, y: number) => {
            const hx = waistX + x * cosTorso - y * sinTorso, hy = waistY + x * sinTorso + y * cosTorso;
            return pose.rootY + hx * sinLean + hy * cosLean;
        };

        // Hair and tail do not follow the body at once: each remembers where the water was pushed.
        const headX = actorX(frame.headX, frame.headY), headY = actorY(frame.headX, frame.headY);
        const travelX = motion.vx * this.facingTarget, travelY = motion.vy;
        const last = this.last;
        const rate = step > 0 && last.known ? 1 / step : 0;
        const headVX = clamp(travelX + (headX - last.headX) * rate, -900, 900);
        const headVY = clamp(travelY + (headY - last.headY) * rate, -900, 900);
        const hipsVX = clamp(travelX + (pose.rootX - last.hipsX) * rate, -900, 900);
        const hipsVY = clamp(travelY + (pose.rootY - last.hipsY) * rate, -900, 900);
        last.headX = headX; last.headY = headY; last.hipsX = pose.rootX; last.hipsY = pose.rootY; last.known = true;
        for (let index = 0; index < 3; index++) {
            const k = ease(step, FLOW_SECONDS[index]);
            this.headFlow[index * 2] += (headVX - this.headFlow[index * 2]) * k;
            this.headFlow[index * 2 + 1] += (headVY - this.headFlow[index * 2 + 1]) * k;
            this.hipsFlow[index * 2] += (hipsVX - this.hipsFlow[index * 2]) * k;
            this.hipsFlow[index * 2 + 1] += (hipsVY - this.hipsFlow[index * 2 + 1]) * k;
        }

        this.solveTail(cosLean, sinLean);
        this.solveHair(pose.lean + pose.torso + pose.head);

        const [swordX, swordY] = MERMAID_RIG.swordShoulder, [shieldX, shieldY] = MERMAID_RIG.shieldShoulder;
        reach(frame.sword, swordX, swordY, pose.swordX, pose.swordY, pose.swordBend);
        reach(frame.shield, shieldX, shieldY, pose.shieldX, pose.shieldY);
        frame.swordInFront = pose.swordX > pose.shieldX - 6;

        const drift = this.hipsFlow[2] * cosLean + this.hipsFlow[3] * sinLean;
        frame.skirt = clamp(-drift * 0.035, -7, 7) + 1.2 * Math.sin(this.seconds * TAU / 2.6);

        this.solveTrail(step, actorX, actorY);
    }

    private solveTail(cosLean: number, sinLean: number): void {
        const { tail, pose } = this.frame, flow = this.hipsFlow, course = TAIL_COURSE;
        const count = tail.count;
        let x = course.startX, y = course.startY, angle = Math.PI / 2;
        for (let index = 0; index < count; index++) {
            const u = index / (count - 1);
            tail.x[index] = x; tail.y[index] = y; tail.half[index] = tailHalfWidth(u);
            if (index === count - 1) break;
            // `tailCurl` scales how far the authored shape turns away from hanging straight down.
            angle = Math.PI / 2 + (course.angles[index] - Math.PI / 2) * pose.tailCurl + pose.tailLead * (1 - 0.6 * u)
                + pose.tailWave * (0.25 + 0.75 * u) * Math.sin(this.tailPhase - TAU * TAIL_WAVES * u);
            // The water holds the tail back: bend it against the remembered motion of the hips.
            const slot = u < 0.5 ? 0 : 2, blend = u < 0.5 ? u * 2 : u * 2 - 1;
            const fx = flow[slot] + (flow[slot + 2] - flow[slot]) * blend;
            const fy = flow[slot + 1] + (flow[slot + 3] - flow[slot + 1]) * blend;
            angle = swept(angle, fx * cosLean + fy * sinLean, -fx * sinLean + fy * cosLean, 0.0035 * u, 0.6);
            x += Math.cos(angle) * course.lengths[index]; y += Math.sin(angle) * course.lengths[index];
        }
        this.frame.finX = tail.x[count - 1]; this.frame.finY = tail.y[count - 1];
        // The fin is the last to hear about the wave, so it flicks after the tail has turned.
        this.frame.finAngle = angle + pose.tailWave * 1.1 * Math.sin(this.tailPhase - TAU * TAIL_WAVES * 1.25);
    }

    private solveHair(headTurn: number): void {
        const { hair, pose } = this.frame, flow = this.headFlow;
        const cos = Math.cos(headTurn), sin = Math.sin(headTurn);
        const pull = Math.min(1, Math.hypot(flow[2], flow[3]) * 0.005);
        HAIR_LOCKS.forEach((lock, which) => {
            const chain = hair[which], count = chain.count, course = lock.course;
            const straight = course.angles[Math.floor((count - 1) * 0.6)];
            let x = course.startX, y = course.startY, carried = 0;
            if (lock.parent) {
                // A flick keeps its place and its angle relative to the lock it grows from.
                const parent = hair[lock.parent[0]], rest = HAIR_LOCKS[lock.parent[0]].rest;
                const f = lock.parent[1] * (count - 1), at = Math.min(count - 2, Math.floor(f)), k = f - at;
                carried = Math.atan2(parent.y[at + 1] - parent.y[at], parent.x[at + 1] - parent.x[at])
                    - Math.atan2(rest.y[at + 1] - rest.y[at], rest.x[at + 1] - rest.x[at]);
                carried = Math.atan2(Math.sin(carried), Math.cos(carried));
                const dx = course.startX - (rest.x[at] + (rest.x[at + 1] - rest.x[at]) * k);
                const dy = course.startY - (rest.y[at] + (rest.y[at + 1] - rest.y[at]) * k);
                x = parent.x[at] + (parent.x[at + 1] - parent.x[at]) * k + dx * Math.cos(carried) - dy * Math.sin(carried);
                y = parent.y[at] + (parent.y[at + 1] - parent.y[at]) * k + dx * Math.sin(carried) + dy * Math.cos(carried);
            }
            for (let index = 0; index < count; index++) {
                const u = index / (count - 1);
                chain.x[index] = x; chain.y[index] = y;
                // Narrower where it leaves the head (the outer locks hardly at all, so they carry on the
                // outline of the cap), full for most of its length, then a pointed tip.
                const root = lock.layer === 2 ? (lock.width < 10 ? 0.25 : 0.8) : 0.4;
                chain.half[index] = lock.width * (root + (1 - root) * smoothstep(0, 0.25, u)) * (1 - smoothstep(0.7, 1, u) ** 1.6);
                if (index === count - 1) break;
                // At speed the hooked tip is pulled straight; at rest it keeps the shape it was drawn with.
                let angle = carried + course.angles[index] + (straight - course.angles[index]) * 0.7 * pull * smoothstep(0.6, 1, u)
                    + pose.hairWave * 0.13 * (0.2 + 0.8 * u) * Math.sin(this.hairPhase * lock.rate - TAU * HAIR_WAVES * u + lock.phase);
                const slot = u < 0.5 ? 0 : 2, blend = u < 0.5 ? u * 2 : u * 2 - 1;
                const fx = flow[slot] + (flow[slot + 2] - flow[slot]) * blend;
                const fy = flow[slot + 1] + (flow[slot + 3] - flow[slot + 1]) * blend;
                angle = swept(angle, fx * cos + fy * sin, -fx * sin + fy * cos, 0.0105 * (0.25 + 0.75 * u), 1.35);
                x += Math.cos(angle) * course.lengths[index]; y += Math.sin(angle) * course.lengths[index];
            }
        });
    }

    private solveTrail(step: number, actorX: (x: number, y: number) => number, actorY: (x: number, y: number) => number): void {
        const frame = this.frame, pose = frame.pose, trail = frame.trail;
        let kept = 0;
        for (let index = 0; index < frame.trailCount; index++) {
            const age = trail[index * 4 + 3] + step;
            if (age > MERMAID_RIG.trailSeconds) continue;
            for (let field = 0; field < 3; field++) trail[kept * 4 + field] = trail[index * 4 + field];
            trail[kept * 4 + 3] = age;
            kept++;
        }
        if (pose.slash > 0.02) {
            if (kept === TRAIL_SAMPLES) { trail.copyWithin(0, 4); kept--; }
            trail.set([actorX(pose.swordX, pose.swordY), actorY(pose.swordX, pose.swordY), pose.swordAim + pose.torso + pose.lean, 0], kept * 4);
            kept++;
        }
        frame.trailCount = kept;
    }
}
