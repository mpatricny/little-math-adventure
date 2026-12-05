import { describe, expect, it } from 'vitest';
import {
    Arm, Chain, HAIR_LOCKS, MERMAID_RIG, MermaidFrame, MermaidMotion, MermaidRig, TAIL_COURSE, attackWeights, idlePose, layOut, reach, swept,
} from '../../ui/MermaidRigModel';

const STEP = 1 / 60;
const STILL: MermaidMotion = { vx: 0, vy: 0 };

function run(rig: MermaidRig, seconds: number, motion: MermaidMotion = STILL, step = STEP): MermaidRig {
    for (let time = 0; time < seconds - step / 2; time += step) rig.update(step, motion);
    return rig;
}

function chainLength(chain: Chain): number {
    let length = 0;
    for (let index = 1; index < chain.count; index++) {
        length += Math.hypot(chain.x[index] - chain.x[index - 1], chain.y[index] - chain.y[index - 1]);
    }
    return length;
}

/** Where a point of the head or hips ends up on screen, in rig units from the actor. */
function onScreen(frame: MermaidFrame, x: number, y: number, space: 'head' | 'hips'): number[] {
    const turn = (angle: number) => { [x, y] = [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]; };
    if (space === 'head') {
        turn(frame.headAngle); x += frame.headX; y += frame.headY;
        turn(frame.pose.torso); x += MERMAID_RIG.waist[0]; y += MERMAID_RIG.waist[1];
    }
    turn(frame.pose.lean);
    return [frame.pose.rootX + x, frame.pose.rootY + y];
}

const tipOnScreen = (frame: MermaidFrame, chain: Chain, space: 'head' | 'hips') =>
    onScreen(frame, chain.x[chain.count - 1], chain.y[chain.count - 1], space);

const tipX = (chain: Chain) => chain.x[chain.count - 1];
const tipY = (chain: Chain) => chain.y[chain.count - 1];

describe('mermaid rig', () => {
    it('floats in place without drifting away', () => {
        const rig = new MermaidRig();
        for (let frame = 0; frame < 900; frame++) {
            const { pose, facing } = rig.update(STEP, STILL);
            expect(Math.abs(pose.rootX)).toBeLessThan(2);
            expect(Math.abs(pose.rootY)).toBeLessThan(4);
            expect(Math.abs(pose.lean)).toBeLessThan(0.05);
            expect(facing).toBeCloseTo(1, 5);
        }
    });

    it('keeps the tail and every lock of hair at its authored length in any pose', () => {
        const rig = new MermaidRig();
        const check = () => {
            expect(chainLength(rig.frame.tail)).toBeCloseTo(TAIL_COURSE.length, 2);
            rig.frame.hair.forEach((lock, index) => expect(chainLength(lock)).toBeCloseTo(HAIR_LOCKS[index].course.length, 2));
        };
        run(rig, 1); check();
        run(rig, 1.5, { vx: 220, vy: -90 }); check();
        rig.attack(); run(rig, 0.3); check();
        run(rig, 0.6, { vx: 0, vy: 0, defend: true }); check();
    });

    it('never jumps between two frames, whatever she is asked to do', () => {
        const rig = new MermaidRig();
        const script: Array<[number, MermaidMotion, (() => void)?]> = [
            [1, STILL], [1.2, { vx: 230, vy: 0 }], [0.2, STILL, () => rig.attack()], [0.9, STILL],
            [0.6, { vx: 0, vy: 0, defend: true }], [0.5, { vx: 0, vy: 0, defend: true }, () => rig.hit()],
            [1, { vx: -230, vy: -120 }], [0.4, { vx: 60, vy: 230 }, () => rig.attack()], [1, STILL],
        ];
        const moved = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        let before = { ...rig.frame.pose }, facing = rig.frame.facing;
        let head = onScreen(rig.frame, 0, 0, 'head'), tail = tipOnScreen(rig.frame, rig.frame.tail, 'hips');
        let locks = rig.frame.hair.map(lock => tipOnScreen(rig.frame, lock, 'head'));
        for (const [seconds, motion, begin] of script) {
            begin?.();
            for (let time = 0; time < seconds; time += STEP) {
                const frame = rig.update(STEP, motion), pose = frame.pose;
                // No frame may cover more than about a third of the largest authored change.
                expect(Math.abs(pose.rootX - before.rootX)).toBeLessThan(11);
                expect(Math.abs(pose.lean - before.lean)).toBeLessThan(0.2);
                expect(Math.abs(pose.torso - before.torso)).toBeLessThan(0.16);
                expect(Math.abs(pose.head - before.head)).toBeLessThan(0.13);
                expect(Math.abs(pose.shieldX - before.shieldX)).toBeLessThan(13);
                expect(Math.abs(frame.facing - facing)).toBeLessThan(0.6);
                // Soft parts are carried by the head and lag behind it; a flip would move far more than that.
                const nowHead = onScreen(frame, 0, 0, 'head'), nowTail = tipOnScreen(frame, frame.tail, 'hips');
                const carried = 2 * moved(nowHead, head) + 16;
                frame.hair.forEach((lock, index) => {
                    const tip = tipOnScreen(frame, lock, 'head');
                    // A flick rides on the end of another lock, so it whips a little further than its parent.
                    expect(moved(tip, locks[index])).toBeLessThan(HAIR_LOCKS[index].parent ? carried * 1.3 : carried);
                    locks[index] = tip;
                });
                expect(moved(nowTail, tail)).toBeLessThan(16);
                before = { ...pose }; facing = frame.facing; head = nowHead; tail = nowTail;
            }
        }
    });

    it('tips forward, straightens the tail and lets the hair stream behind when she swims', () => {
        const idle = run(new MermaidRig(), 2), swim = run(new MermaidRig(), 2, { vx: 220, vy: 0 });
        expect(swim.frame.pose.lean).toBeGreaterThan(0.65);
        expect(swim.frame.pose.tailWave).toBeGreaterThan(idle.frame.pose.tailWave * 2);
        // On screen a lock points from its root to its tip: mostly down at rest, almost straight back at speed.
        const heading = (rig: MermaidRig) => {
            // Lock 4 hangs behind her back.
            const lock = rig.frame.hair[4], pose = rig.frame.pose, turn = pose.lean + pose.torso + pose.head;
            const dx = tipX(lock) - lock.x[0], dy = tipY(lock) - lock.y[0];
            return Math.atan2(dx * Math.sin(turn) + dy * Math.cos(turn), dx * Math.cos(turn) - dy * Math.sin(turn));
        };
        expect(heading(idle)).toBeGreaterThan(1.3);
        expect(heading(idle)).toBeLessThan(2.6);
        expect(Math.abs(Math.abs(heading(swim)) - Math.PI)).toBeLessThan(0.45);
    });

    it('swims freely: upright on the way up, nose down on the way down, never upside down', () => {
        const level = run(new MermaidRig(), 2, { vx: 200, vy: 0 }).frame.pose.lean;
        const up = run(new MermaidRig(), 2, { vx: 30, vy: -220 }).frame.pose.lean;
        const down = run(new MermaidRig(), 2, { vx: 30, vy: 220 }).frame.pose.lean;
        expect(up).toBeLessThan(0.3);
        expect(down).toBeGreaterThan(level);
        expect(down).toBeLessThan(1.2);
    });

    it('turns to face the way she swims', () => {
        const rig = run(new MermaidRig(), 1, { vx: 200, vy: 0 });
        expect(rig.frame.facing).toBeCloseTo(1, 3);
        let previous = rig.frame.facing;
        for (let frame = 0; frame < 30; frame++) {
            const facing = rig.update(STEP, { vx: -200, vy: 0 }).facing;
            expect(facing).toBeLessThanOrEqual(previous);
            previous = facing;
        }
        expect(previous).toBeLessThan(-0.95);
        // Standing still keeps the last direction.
        expect(run(rig, 1).frame.facing).toBeLessThan(-0.99);
    });

    it('keeps facing an enemy while she falls back, drifting instead of diving away', () => {
        // Held facing right and carried left: no turn, no forward dive, hair pushed ahead of her.
        const back = run(new MermaidRig(), 1.5, { vx: -220, vy: 0, face: 1 });
        const still = run(new MermaidRig(), 1.5, { vx: 0, vy: 0, face: 1 });
        expect(back.frame.facing).toBeCloseTo(1, 3);
        expect(back.frame.pose.lean).toBeLessThan(0.2);
        expect(tipX(back.frame.hair[4])).toBeGreaterThan(tipX(still.frame.hair[4]) + 8);
        // Sinking on the way back (the arc home from a strike) must not tip her into a dive either.
        expect(run(new MermaidRig(), 1.5, { vx: -220, vy: 200, face: 1 }).frame.pose.lean).toBeLessThan(0.2);
        // Held facing and travelling that way is ordinary swimming.
        expect(run(new MermaidRig(), 1.5, { vx: 220, vy: 0, face: 1 }).frame.pose.lean).toBeGreaterThan(0.65);
        // A held facing turns her on the spot.
        expect(run(new MermaidRig(), 1, { vx: 0, vy: 0, face: -1 }).frame.facing).toBeLessThan(-0.99);
    });

    it('winds up before the stroke, overshoots a little and hands the pose back', () => {
        expect(attackWeights(0.21).wind).toBeGreaterThan(0.99);
        expect(attackWeights(0.21).strike).toBe(0);
        expect(Math.max(...[0.28, 0.3, 0.32, 0.34].map(t => attackWeights(t).strike))).toBeGreaterThan(1.02);
        expect(attackWeights(0.4).strike).toBeCloseTo(1, 5);
        expect(attackWeights(1).out).toBe(0);
        expect(attackWeights(0.1).slash).toBe(0);
        expect(attackWeights(0.25).slash).toBeGreaterThan(0.9);
    });

    it('raises the sword, brings it down ahead of her and returns to exactly the idle pose', () => {
        const rig = run(new MermaidRig(), 1), twin = run(new MermaidRig(), 1);
        const rest = rig.frame.pose.swordAim;
        expect(rig.attack()).toBe(true);
        expect(rig.attack()).toBe(false);
        run(rig, 0.19); run(twin, 0.19);
        expect(rig.frame.pose.swordAim).toBeLessThan(rest - 0.3);
        expect(rig.frame.pose.rootX).toBeLessThan(-5);
        expect(rig.frame.trailCount).toBe(0);
        expect(rig.striking).toBe(false);
        // At rest and in the wind-up the sword is behind the shield; in the stroke it passes in front.
        expect(rig.frame.swordInFront).toBe(false);
        run(rig, 0.1); run(twin, 0.1);
        expect(rig.frame.pose.swordAim).toBeGreaterThan(0.2);
        expect(rig.frame.pose.rootX).toBeGreaterThan(12);
        expect(rig.frame.pose.mouth).toBeGreaterThan(0.8);
        expect(rig.frame.trailCount).toBeGreaterThan(3);
        expect(rig.striking).toBe(true);
        expect(rig.frame.swordInFront).toBe(true);
        run(rig, 0.06); run(twin, 0.06);
        run(rig, 0.6); run(twin, 0.6);
        expect(rig.attackProgress).toBe(1);
        expect(rig.frame.trailCount).toBe(0);
        expect(rig.frame.swordInFront).toBe(false);
        const reference = idlePose(1 + 0.19 + 0.1 + 0.06 + 0.6, { ...twin.frame.pose });
        for (const key of ['rootX', 'rootY', 'lean', 'torso', 'swordX', 'swordY', 'swordAim', 'shieldX', 'tailCurl'] as const) {
            expect(rig.frame.pose[key]).toBeCloseTo(twin.frame.pose[key], 6);
            expect(rig.frame.pose[key]).toBeCloseTo(reference[key], 2);
        }
        expect(rig.attack()).toBe(true);
    });

    it('brings the shield in front to guard, and a blow flashes it and rocks her back', () => {
        const rig = run(new MermaidRig(), 1);
        const rest = rig.frame.pose.shieldY;
        run(rig, 0.4, { vx: 0, vy: 0, defend: true });
        // The shield is already on her leading arm; guarding lifts it in front of her face and braces it.
        expect(rig.frame.pose.shieldY).toBeLessThan(rest - 12);
        expect(rig.frame.pose.shieldScale).toBeGreaterThan(1.05);
        const braced = rig.frame.pose.rootX;
        rig.hit();
        rig.update(STEP, { vx: 0, vy: 0, defend: true });
        expect(rig.frame.flash).toBeGreaterThan(0.7);
        expect(rig.frame.pose.rootX).toBeLessThan(braced - 4);
        expect(rig.frame.pose.blink).toBe(1);
        run(rig, 0.5, { vx: 0, vy: 0, defend: true });
        expect(rig.frame.flash).toBeLessThan(0.01);
        expect(rig.frame.pose.rootX).toBeCloseTo(braced, 0);
        run(rig, 0.6);
        expect(Math.abs(rig.frame.pose.shieldY - rest)).toBeLessThan(2);
    });

    it('lets water turn a strand like a weathervane: hardest across it, never past the limit, never flipping', () => {
        const down = Math.PI / 2;
        expect(swept(down, 0, 0, 0.01, 1.35)).toBe(down);
        // Moving forward pushes a hanging strand back; moving up pushes a trailing strand down.
        expect(swept(down, 200, 0, 0.01, 1.35)).toBeGreaterThan(down + 0.8);
        expect(swept(Math.PI, 0, -200, 0.01, 1.35)).toBeLessThan(Math.PI - 0.8);
        // Water along the strand does not turn it at all, however fast.
        expect(swept(down, 0, 900, 0.01, 1.35)).toBeCloseTo(down, 9);
        expect(swept(down, 0, -900, 0.01, 1.35)).toBeCloseTo(down, 9);
        let previous = swept(down, -900, 0, 0.01, 1.35);
        for (let flow = -880; flow <= 900; flow += 20) {
            const angle = swept(down, flow, 0, 0.01, 1.35);
            expect(angle).toBeGreaterThanOrEqual(previous);
            expect(angle - previous).toBeLessThan(0.21);
            expect(Math.abs(angle - down)).toBeLessThanOrEqual(1.35);
            previous = angle;
        }
    });

    it('reaches with both arms: the hand stays on its target and the arm grows only as far as allowed', () => {
        const arm: Arm = { shoulderX: 0, shoulderY: 0, elbowX: 0, elbowY: 0, handX: 0, handY: 0 };
        const upper = () => Math.hypot(arm.elbowX - arm.shoulderX, arm.elbowY - arm.shoulderY);
        const fore = () => Math.hypot(arm.handX - arm.elbowX, arm.handY - arm.elbowY);
        const natural = MERMAID_RIG.upperArm + MERMAID_RIG.foreArm;
        reach(arm, 12, -29, 26, -22);
        expect([arm.handX, arm.handY]).toEqual([26, -22]);
        expect(upper()).toBeCloseTo(MERMAID_RIG.upperArm, 4);
        expect(fore()).toBeCloseTo(MERMAID_RIG.foreArm, 4);
        expect(arm.elbowY).toBeGreaterThan(-29);
        reach(arm, 0, 0, natural * 1.2, 0);
        expect(arm.handX).toBeCloseTo(natural * 1.2, 4);
        expect(upper()).toBeGreaterThan(MERMAID_RIG.upperArm);
        expect(upper()).toBeLessThanOrEqual(MERMAID_RIG.upperArm * MERMAID_RIG.stretch + 1e-6);
        reach(arm, 0, 0, natural * 3, 0);
        expect(arm.handX).toBeCloseTo(natural * 0.995 * MERMAID_RIG.stretch, 3);
        // The elbow can be sent to either side of the arm, or anywhere between, without changing the hand.
        reach(arm, 0, 0, 30, 0, 1);
        const below = arm.elbowY;
        reach(arm, 0, 0, 30, 0, -1);
        expect(arm.elbowY).toBeCloseTo(-below, 6);
        expect(below).toBeGreaterThan(10);
        reach(arm, 0, 0, 30, 0, 0);
        expect(arm.elbowY).toBeCloseTo(0, 6);
        expect(arm.handX).toBe(30);
    });

    it('turns a drawn curve into evenly spaced links that follow it', () => {
        // A quarter circle of radius 50, given by five points on it.
        const arc = [0, 1, 2, 3, 4].map(step => [50 * Math.cos(step * Math.PI / 8), 50 * Math.sin(step * Math.PI / 8)]);
        const course = layOut(arc, 13);
        expect(course.startX).toBe(50);
        expect(course.length).toBeGreaterThan(50 * Math.PI / 2 * 0.985);
        expect(course.length).toBeLessThan(50 * Math.PI / 2 * 1.002);
        let x = course.startX, y = course.startY;
        course.angles.forEach((angle, index) => {
            expect(course.lengths[index]).toBeCloseTo(course.lengths[0], 1);
            // It keeps turning the same way, never sharply.
            if (index > 0) expect(angle - course.angles[index - 1]).toBeGreaterThan(0);
            if (index > 0) expect(angle - course.angles[index - 1]).toBeLessThan(0.25);
            x += Math.cos(angle) * course.lengths[index]; y += Math.sin(angle) * course.lengths[index];
            expect(Math.abs(Math.hypot(x, y) - 50)).toBeLessThan(1.5);
        });
        expect(course.angles[11] - course.angles[0]).toBeCloseTo(Math.PI / 2 * 11 / 12, 0);
        expect(Math.hypot(x, y - 50)).toBeLessThan(1);
        // A curve that winds past half a turn keeps turning the same way instead of jumping back.
        const hook = layOut([[0, 0], [0, 40], [-10, 60], [-30, 62], [-38, 48], [-30, 38]], 13);
        hook.angles.forEach((angle, index) => { if (index > 0) expect(Math.abs(angle - hook.angles[index - 1])).toBeLessThan(1.2); });
        expect(hook.angles[hook.angles.length - 1]).toBeGreaterThan(Math.PI);
    });

    it('rests the hair and tail exactly on the curves they were drawn with', () => {
        const rig = new MermaidRig();
        const frame = rig.rest();
        const end = (chain: Chain) => [chain.x[chain.count - 1], chain.y[chain.count - 1]];
        // Nothing sways in the rest pose, so every chain ends where its curve was drawn to end.
        HAIR_LOCKS.forEach((lock, index) => {
            const [x, y] = end(frame.hair[index]), [wantX, wantY] = lock.path[lock.path.length - 1];
            expect(Math.hypot(x - wantX, y - wantY)).toBeLessThan(1.5);
        });
        const [tailX, tailY] = end(frame.tail);
        expect(Math.hypot(tailX + 51, tailY - 63.5)).toBeLessThan(1);
    });

    it('carries each flick of hair on the lock it grows from', () => {
        const flicks = HAIR_LOCKS.map((lock, index) => ({ lock, index })).filter(entry => entry.lock.parent);
        expect(flicks.length).toBeGreaterThanOrEqual(3);
        const gap = (rig: MermaidRig, index: number) => {
            const [parentIndex, at] = HAIR_LOCKS[index].parent!, parent = rig.frame.hair[parentIndex], flick = rig.frame.hair[index];
            const place = Math.round(at * (parent.count - 1));
            return Math.hypot(flick.x[0] - parent.x[place], flick.y[0] - parent.y[place]);
        };
        const still = run(new MermaidRig(), 1.5), swimming = run(new MermaidRig(), 1.5, { vx: 230, vy: -60 });
        for (const { lock, index } of flicks) {
            // Parents are listed before their flicks, because a flick is placed from its parent's finished chain.
            expect(lock.parent![0]).toBeLessThan(index);
            // However far the parent is swept, the flick's root stays the same short step from it.
            expect(Math.abs(gap(swimming, index) - gap(still, index))).toBeLessThan(4);
            expect(gap(swimming, index)).toBeLessThan(20);
        }
        // And the parent really has moved: this is not passing because nothing happened.
        const [parentIndex] = flicks[0].lock.parent!;
        const before = still.frame.hair[parentIndex], after = swimming.frame.hair[parentIndex];
        expect(Math.hypot(after.x[12] - before.x[12], after.y[12] - before.y[12])).toBeGreaterThan(30);
    });

    it('holds the authored model-sheet pose on request', () => {
        const rig = run(new MermaidRig(), 2.3, { vx: 140, vy: 40 });
        const frame = rig.rest();
        expect(frame.pose.rootX).toBe(0);
        expect(frame.pose.lean).toBe(0);
        expect(frame.pose.swordAim).toBeCloseTo(-1.942, 6);
        // Shield on the leading arm, sword in the rear hand, and the sword drawn behind the shield.
        expect(frame.pose.shieldX).toBeGreaterThan(0);
        expect(frame.pose.swordX).toBeLessThan(0);
        expect(frame.swordInFront).toBe(false);
        expect(frame.sword.handX).toBeCloseTo(frame.pose.swordX, 9);
        expect(frame.sword.handY).toBeCloseTo(frame.pose.swordY, 9);
    });

    it('ends in the same pose at 30 and at 60 frames a second', () => {
        const smooth = run(new MermaidRig(), 2, { vx: 180, vy: -60 }), coarse = run(new MermaidRig(), 2, { vx: 180, vy: -60 }, 1 / 30);
        expect(coarse.frame.pose.lean).toBeCloseTo(smooth.frame.pose.lean, 1);
        expect(coarse.frame.pose.rootY).toBeCloseTo(smooth.frame.pose.rootY, 0);
        expect(Math.hypot(tipX(coarse.frame.tail) - tipX(smooth.frame.tail), tipY(coarse.frame.tail) - tipY(smooth.frame.tail))).toBeLessThan(6);
        expect(Math.hypot(tipX(coarse.frame.hair[4]) - tipX(smooth.frame.hair[4]), tipY(coarse.frame.hair[4]) - tipY(smooth.frame.hair[4]))).toBeLessThan(6);
    });

    it('blinks now and then, and the same seed blinks at the same moments', () => {
        const blinks = (seed: number) => {
            const rig = new MermaidRig(seed), moments: number[] = [];
            let closed = false;
            for (let frame = 0; frame < 1200; frame++) {
                const shut = rig.update(STEP, STILL).pose.blink > 0.5;
                if (shut && !closed) moments.push(frame);
                closed = shut;
            }
            return moments;
        };
        const first = blinks(3);
        expect(first.length).toBeGreaterThanOrEqual(3);
        expect(first.length).toBeLessThanOrEqual(12);
        expect(blinks(3)).toEqual(first);
        expect(blinks(4)).not.toEqual(first);
    });

    it('stays inside the drawing bounds a texture is sized from', () => {
        const [left, top, right, bottom] = MERMAID_RIG.bounds;
        const rig = new MermaidRig();
        const inside = () => {
            const { pose, tail } = rig.frame;
            const cos = Math.cos(pose.lean), sin = Math.sin(pose.lean);
            for (let index = 0; index < tail.count; index++) {
                const x = pose.rootX + tail.x[index] * cos - tail.y[index] * sin, y = pose.rootY + tail.x[index] * sin + tail.y[index] * cos;
                expect(x).toBeGreaterThan(left + 40); expect(x).toBeLessThan(right - 40);
                expect(y).toBeGreaterThan(top + 20); expect(y).toBeLessThan(bottom - 20);
            }
            for (let index = 0; index < rig.frame.trailCount; index++) {
                const reachX = rig.frame.trail[index * 4] + Math.cos(rig.frame.trail[index * 4 + 2]) * MERMAID_RIG.trailTo;
                const reachY = rig.frame.trail[index * 4 + 1] + Math.sin(rig.frame.trail[index * 4 + 2]) * MERMAID_RIG.trailTo;
                expect(reachX).toBeLessThan(right); expect(reachY).toBeLessThan(bottom); expect(reachY).toBeGreaterThan(top);
            }
        };
        for (const motion of [STILL, { vx: 240, vy: 0 }, { vx: 60, vy: 240 }, { vx: 60, vy: -240 }]) {
            for (let frame = 0; frame < 150; frame++) { if (frame === 90) rig.attack(); rig.update(STEP, motion); inside(); }
        }
    });
});
