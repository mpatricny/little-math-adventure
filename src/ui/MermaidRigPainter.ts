/**
 * Draws one frame of the mermaid knight with Canvas 2D paths. No images: every shape is a path, so
 * the same code serves a preview page, a Phaser CanvasTexture or an offline sheet export.
 *
 * The caller sets the transform so that one rig unit is as many pixels as it wants; the origin is
 * the actor's hips. The canvas must be clear wherever she is not: cast shadows and the paper grain
 * are painted "onto what is already there", which only works if nothing else is.
 *
 * Shading is soft throughout: gradients and faint layered strokes rather than a hard second tone,
 * and the ink of each surface is a dark shade of that surface rather than black.
 */
import { Chain, MERMAID_RIG, MermaidFrame, TAU } from './MermaidRigModel';

/** Colours and line weights. A different hero is a different look, not different code. */
export interface MermaidLook {
    /** Ink widths in screen pixels; the painter converts them for the zoom it is told. */
    linePx: number; detailPx: number;
    inkHair: string; inkSkin: string; inkMetal: string; inkGold: string; inkCloth: string;
    inkTail: string; inkFin: string; inkWood: string; inkLeather: string;
    skin: string; skinShade: string; neck: string; eye: string; mouth: string;
    hairLight: string; hair: string; hairShade: string; hairDeep: string; hairLine: string;
    gold: string; goldShade: string; goldLight: string;
    /** The brighter gold of the armour's trim. */
    gilt: string; giltShade: string; giltLight: string;
    steel: string; steelShade: string; steelLight: string;
    plate: string; plateShade: string; plateLight: string;
    navy: string;
    leather: string; leatherLight: string;
    bronze: string; bronzeShade: string; bronzeLight: string;
    cloth: string; clothLight: string; clothFold: string; clothShade: string;
    tail: string; tailShade: string; tailLight: string; scale: string;
    fin: string; finShade: string; finLight: string;
    blade: string; bladeShade: string; bladeLine: string;
    rim: string; rimLight: string; rimShade: string;
    wood: string; woodDark: string; woodSeam: string;
    boss: string; bossLight: string; bossShade: string;
    gem: string; clip: string; clipLight: string;
}

export const MERMAID_GIRL: MermaidLook = {
    linePx: 3.1, detailPx: 1.3,
    inkHair: '#4a1020', inkSkin: '#4f2a1c', inkMetal: '#2c2e36', inkGold: '#4f300f', inkCloth: '#5f5140',
    inkTail: '#1e3442', inkFin: '#8f5f66', inkWood: '#2f1b14', inkLeather: '#2e1a10',
    skin: '#e6b08e', skinShade: '#c79068', neck: '#b47c58', eye: '#17121a', mouth: '#5a2e28',
    hairLight: '#f4666e', hair: '#cf4a5c', hairShade: '#a83a4c', hairDeep: '#7a2836', hairLine: '#8e2240',
    gold: '#e4aa62', goldShade: '#b97f45', goldLight: '#f8d49a',
    gilt: '#eebc4e', giltShade: '#c58f2c', giltLight: '#fbe392',
    steel: '#c3ced8', steelShade: '#93a2b1', steelLight: '#eef3f7',
    plate: '#e9eef2', plateShade: '#b3bfca', plateLight: '#fbfdfe',
    navy: '#2a3350',
    leather: '#7d5234', leatherLight: '#9c6b46',
    bronze: '#7e4e2a', bronzeShade: '#55331c', bronzeLight: '#b98250',
    cloth: '#f4ecd6', clothLight: '#fcf7e8', clothFold: '#e3d7b9', clothShade: '#cbbd9a',
    tail: '#5d7f9c', tailShade: '#364d5f', tailLight: '#7da2c2', scale: '#3a5366',
    fin: '#ecc6c2', finShade: '#cf9299', finLight: '#f6ddd9',
    blade: '#ece2d6', bladeShade: '#c9b2aa', bladeLine: '#9d8782',
    rim: '#8490a0', rimLight: '#b0bac4', rimShade: '#66727e',
    wood: '#96604a', woodDark: '#855241', woodSeam: '#6e3b24',
    boss: '#e9b070', bossLight: '#fce0a8', bossShade: '#b07a44',
    gem: '#93a7ba', clip: '#7f8488', clipLight: '#8a6a48',
};

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

const leftX = new Float32Array(48), leftY = new Float32Array(48);
const rightX = new Float32Array(48), rightY = new Float32Array(48);
const point = { x: 0, y: 0 };
/** Ink widths in rig units for the frame being painted, and whether soft shading is on. */
const pen = { line: 1.1, detail: 0.6, fine: 0.4, soft: true };

/** `#rrggbb` with an alpha, for gradients that fade a colour in. */
function tint(hex: string, alpha: number): string {
    const value = parseInt(hex.slice(1), 16);
    return `rgba(${value >> 16},${(value >> 8) & 255},${value & 255},${alpha})`;
}

/** Fill, optional detail clipped to the shape, then the ink line on top. */
function part(ctx: Ctx, ink: string, paint: Paint, trace: () => void, detail?: () => void, line = pen.line): void {
    ctx.beginPath(); trace();
    ctx.fillStyle = paint; ctx.fill();
    if (detail) {
        ctx.save(); ctx.clip(); detail(); ctx.restore();
        ctx.beginPath(); trace();
    }
    ctx.strokeStyle = ink; ctx.lineWidth = line; ctx.stroke();
}

/** A limb or band: a thick inked line. */
function band(ctx: Ctx, ink: string, color: string, width: number, trace: () => void, line = pen.line): void {
    ctx.beginPath(); trace();
    ctx.strokeStyle = ink; ctx.lineWidth = width + line * 2; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

function stroke(ctx: Ctx, color: string, width: number, trace: () => void): void {
    ctx.beginPath(); trace();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

function fill(ctx: Ctx, paint: Paint, trace: () => void): void {
    ctx.beginPath(); trace();
    ctx.fillStyle = paint; ctx.fill();
}

/** A line with a soft edge: a few passes, wide and faint to narrow and firm. */
function soft(ctx: Ctx, color: string, width: number, alpha: number, trace: () => void): void {
    ctx.beginPath(); trace();
    if (!pen.soft) { ctx.strokeStyle = tint(color, alpha * 0.6); ctx.lineWidth = width * 0.75; ctx.stroke(); return; }
    ctx.strokeStyle = tint(color, alpha * 0.45);
    for (let pass = 0; pass < 3; pass++) { ctx.lineWidth = width * (1 - pass * 0.3); ctx.stroke(); }
}

/** A soft-edged patch of colour: strongest in the middle, nothing at the rim. */
function blob(ctx: Ctx, color: string, alpha: number, x: number, y: number, rx: number, ry: number, turn = 0): void {
    if (!pen.soft) {
        // The cheap stand-in: a flat patch of the same colour, smaller and fainter.
        ctx.beginPath(); ctx.ellipse(x, y, rx * 0.62, ry * 0.62, turn, 0, TAU);
        ctx.fillStyle = tint(color, alpha * 0.5); ctx.fill();
        return;
    }
    ctx.save();
    ctx.translate(x, y); ctx.rotate(turn); ctx.scale(rx, ry);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, tint(color, alpha)); glow.addColorStop(1, tint(color, 0));
    ctx.fillStyle = glow; ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
}

let grain: HTMLCanvasElement | undefined;

/**
 * A small sheet of slow, cloudy noise: patches of faint white and faint black. Stretched over the
 * whole figure it breaks up the clean gradients the way a brush would, for the price of one image.
 */
function grainSheet(): HTMLCanvasElement {
    if (grain) return grain;
    const size = 176, sheet = document.createElement('canvas');
    sheet.width = sheet.height = size;
    // Kept in ordinary memory, not on the graphics card: laying a card-backed sheet onto a
    // processor-drawn canvas copies it back every frame, which cost 60 ms where this costs nothing.
    const pen2 = sheet.getContext('2d', { willReadFrequently: true })!, image = pen2.createImageData(size, size);
    let state = 20241;
    const next = () => { state = (state * 16807) % 2147483647; return state / 2147483647 * 2 - 1; };
    const lattice = (cells: number) => Array.from({ length: (cells + 1) * (cells + 1) }, next);
    const coarse = lattice(30), fine = lattice(72);
    const sample = (grid: number[], cells: number, x: number, y: number) => {
        const fx = x / size * cells, fy = y / size * cells, ix = Math.floor(fx), iy = Math.floor(fy);
        const kx = fx - ix, ky = fy - iy, sx = kx * kx * (3 - 2 * kx), sy = ky * ky * (3 - 2 * ky);
        const at = (cx: number, cy: number) => grid[cy * (cells + 1) + cx];
        return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
    };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const value = sample(coarse, 30, x, y) * 0.6 + sample(fine, 72, x, y) * 0.4, index = (y * size + x) * 4;
        image.data[index] = image.data[index + 1] = image.data[index + 2] = value > 0 ? 255 : 0;
        image.data[index + 3] = Math.min(1, Math.abs(value) * 1.8) * 12;
    }
    pen2.putImageData(image, 0, 0);
    return grain = sheet;
}

function ramp(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, ...stops: Array<[number, string]>): CanvasGradient {
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    return gradient;
}

/** The armour's trim: a broad band of bright gold with a firm dark edge and a light along its upper side. */
function gilt(ctx: Ctx, look: MermaidLook, width: number, trace: () => void): void {
    stroke(ctx, look.inkGold, width + pen.detail * 2.4, trace);
    stroke(ctx, look.giltShade, width, trace);
    stroke(ctx, look.gilt, width * 0.68, trace);
    soft(ctx, look.giltLight, width * 0.3, 0.75, trace);
}

/** The two edges of a chain, a half width away from its centre line. */
function edges(chain: Chain): void {
    const last = chain.count - 1;
    for (let index = 0; index <= last; index++) {
        const before = Math.max(0, index - 1), after = Math.min(last, index + 1);
        let dx = chain.x[after] - chain.x[before], dy = chain.y[after] - chain.y[before];
        const length = Math.hypot(dx, dy) || 1;
        dx /= length; dy /= length;
        const half = chain.half[index];
        leftX[index] = chain.x[index] + dy * half; leftY[index] = chain.y[index] - dx * half;
        rightX[index] = chain.x[index] - dy * half; rightY[index] = chain.y[index] + dx * half;
    }
}

/** Closed outline of the chain whose edges were just computed, rounded through the midpoints. */
function traceRibbon(ctx: Ctx, count: number, cap = 0): void {
    const last = count - 1;
    ctx.moveTo(leftX[0], leftY[0]);
    for (let index = 1; index < last; index++) {
        ctx.quadraticCurveTo(leftX[index], leftY[index], (leftX[index] + leftX[index + 1]) / 2, (leftY[index] + leftY[index + 1]) / 2);
    }
    ctx.lineTo(leftX[last], leftY[last]);
    if (cap) {
        // A rounded end: bulge past the last point, along the way the chain was heading.
        const middleX = (leftX[last] + rightX[last]) / 2, middleY = (leftY[last] + rightY[last]) / 2;
        const dx = rightY[last] - leftY[last], dy = leftX[last] - rightX[last], reach = cap / (Math.hypot(dx, dy) || 1);
        ctx.quadraticCurveTo(middleX + dx * reach, middleY + dy * reach, rightX[last], rightY[last]);
    } else ctx.lineTo(rightX[last], rightY[last]);
    for (let index = last - 1; index > 0; index--) {
        ctx.quadraticCurveTo(rightX[index], rightY[index], (rightX[index] + rightX[index - 1]) / 2, (rightY[index] + rightY[index - 1]) / 2);
    }
    ctx.lineTo(rightX[0], rightY[0]);
    ctx.closePath();
}

/** A place on a chain: `u` along it, `t` across it (-1 right edge … 1 left edge). */
function onChain(chain: Chain, u: number, t: number): { x: number; y: number } {
    const f = Math.min(Math.max(u, 0), 1) * (chain.count - 1);
    const index = Math.min(chain.count - 2, Math.floor(f)), k = f - index;
    let dx = chain.x[index + 1] - chain.x[index], dy = chain.y[index + 1] - chain.y[index];
    const length = Math.hypot(dx, dy) || 1;
    dx /= length; dy /= length;
    const half = (chain.half[index] + (chain.half[index + 1] - chain.half[index]) * k) * t;
    point.x = chain.x[index] + (chain.x[index + 1] - chain.x[index]) * k + dy * half;
    point.y = chain.y[index] + (chain.y[index + 1] - chain.y[index]) * k - dx * half;
    return point;
}

/** Half width of a chain at `u` along it. */
function onChainHalf(chain: Chain, u: number): number {
    const f = Math.min(Math.max(u, 0), 1) * (chain.count - 1), index = Math.min(chain.count - 2, Math.floor(f));
    return chain.half[index] + (chain.half[index + 1] - chain.half[index]) * (f - index);
}

/** A line that runs along a chain at a fixed place across it. */
function traceAlong(ctx: Ctx, chain: Chain, from: number, to: number, across: number, steps = 8): void {
    for (let step = 0; step <= steps; step++) {
        const p = onChain(chain, from + (to - from) * step / steps, across);
        step === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    }
}

// ───────────────────────────────────────────────────────────────────────── hair

/**
 * The mane is overlapping locks that must read as one mass of hair. A heavy ink line is laid under
 * all of them first, so only the outline of their union shows; then each lock is painted back to
 * front with a fine line of its own, strands along its length and soft light and shade.
 */
function paintMane(ctx: Ctx, frame: MermaidFrame, look: MermaidLook): void {
    ctx.strokeStyle = look.inkHair; ctx.lineWidth = pen.line * 2;
    for (const lock of frame.hair) {
        edges(lock);
        ctx.beginPath(); traceRibbon(ctx, lock.count); ctx.stroke();
    }
    // The long hair hangs in the shade of her head; only the crown is in full light.
    const tones = [look.hairDeep, '#8a2e3e', '#9c3547'];
    for (let layer = 0; layer < tones.length; layer++) {
        for (const lock of frame.hair) {
            if (lock.layer !== layer) continue;
            edges(lock);
            ctx.beginPath(); traceRibbon(ctx, lock.count);
            ctx.fillStyle = tones[layer]; ctx.fill();
            if (layer === 0) continue;
            // `outer` is the side of the lock that faces away from her body and catches the light.
            const outer = lock.x[4] < 0 ? -1 : 1, width = lock.half[5];
            ctx.save(); ctx.clip();
            // Broad streaks: light where the lock turns to the light, darker where it turns away.
            soft(ctx, look.hair, width * 0.5, layer === 2 ? 0.45 : 0.2, () => traceAlong(ctx, lock, 0.04, 0.7, 0.42 * outer, 10));
            soft(ctx, tones[layer - 1], width * 0.6, 0.65, () => traceAlong(ctx, lock, 0.05, 1, -0.55 * outer, 10));
            soft(ctx, tones[layer - 1], width * 0.4, 0.45, () => traceAlong(ctx, lock, 0.45, 1, 0.1 * outer, 8));
            ctx.restore();
            ctx.beginPath(); traceRibbon(ctx, lock.count);
            ctx.strokeStyle = tint(look.inkHair, 0.85); ctx.lineWidth = pen.detail; ctx.stroke();
            // Crisp lines along the lock split it into the strands it is made of.
            ctx.strokeStyle = look.hairLine; ctx.lineWidth = pen.fine * 1.6;
            ctx.beginPath(); traceAlong(ctx, lock, 0.14, 0.9, -0.36 * outer, 10); ctx.stroke();
            ctx.beginPath(); traceAlong(ctx, lock, 0.3, 0.84, 0.22 * outer, 10); ctx.stroke();
        }
    }
    // Form shadows over the whole mass: close to her body, behind the sword and the ear, behind the
    // shield and her face, and under the curls where the locks end.
    ctx.save();
    ctx.beginPath();
    for (const lock of frame.hair) { edges(lock); traceRibbon(ctx, lock.count); }
    ctx.clip();
    blob(ctx, look.hairDeep, 0.8, 2, 78, 62, 60);
    blob(ctx, look.hairDeep, 0.55, -66, 62, 26, 50);
    blob(ctx, look.hairDeep, 0.7, -54, 22, 13, 32);
    blob(ctx, look.hairDeep, 0.8, 38, 34, 12, 50);
    blob(ctx, look.hairDeep, 0.5, -74, 100, 24, 15);
    ctx.fillStyle = ramp(ctx, 0, 50, 0, 120, [0, tint(look.hairDeep, 0)], [1, tint(look.hairDeep, 0.6)]);
    ctx.fillRect(-160, 0, 320, 200);
    ctx.restore();
}

/** Hair on the skull: a rounded puff behind, a fringe swept back over the forehead, a curtain beside the face. */
function traceCap(ctx: Ctx): void {
    ctx.moveTo(-60, 10);
    traceCrown(ctx);
    ctx.lineTo(44, 24);
    traceCurtain(ctx, false);
    traceFringe(ctx);
    ctx.lineTo(-56, 7);
    ctx.closePath();
}

function traceCrown(ctx: Ctx): void {
    ctx.bezierCurveTo(-68, 4, -70, -2, -69.5, -8);
    ctx.bezierCurveTo(-67, -18, -66.5, -27, -62.3, -34.5);
    ctx.bezierCurveTo(-59, -46, -48, -56, -26, -58);
    ctx.bezierCurveTo(-8, -62, 14, -61, 28, -52);
    ctx.bezierCurveTo(40, -44, 47, -24, 46, -2);
}

/** Inner edge of the hair that hangs beside the face on the leading side, from its foot up to the hairline. */
function traceCurtain(ctx: Ctx, start: boolean): void {
    start ? ctx.moveTo(32, 27) : ctx.lineTo(32, 27);
    ctx.bezierCurveTo(32, 14, 30.5, 0, 26, -12.5);
    ctx.bezierCurveTo(23.5, -18, 20.5, -23, 16.8, -26.4);
}

/** Lower edge of the fringe, sweeping from the hairline back and down into the side hair above the ear. */
function traceFringe(ctx: Ctx): void {
    ctx.bezierCurveTo(10.8, -19.8, -4, -8.5, -15, -2.3);
    ctx.bezierCurveTo(-21, 0.5, -26, 3, -29, 9.5);
    ctx.quadraticCurveTo(-33, 2.5, -40, 1);
    ctx.lineTo(-46, 2);
}

// ───────────────────────────────────────────────────────────────────────── head

function paintEye(ctx: Ctx, frame: MermaidFrame, look: MermaidLook, x: number, y: number, rx: number, ry: number, nose: number): void {
    const open = 1 - frame.pose.blink;
    if (open < 0.3) {
        stroke(ctx, look.eye, pen.detail * 1.6, () => { ctx.moveTo(x - rx, y + 2); ctx.quadraticCurveTo(x, y + 5.5, x + rx, y + 2); });
        return;
    }
    fill(ctx, look.eye, () => ctx.ellipse(x, y + ry * (1 - open) * 0.6, rx, ry * open, 0, 0, TAU));
    // One short lash at the upper corner.
    stroke(ctx, look.eye, pen.detail, () => { ctx.moveTo(x + rx * 0.5, y - ry * 0.82); ctx.lineTo(x + rx * 0.5 + 2.4, y - ry * 0.82 - 2.2); });
    const brow = frame.pose.brow;
    if (brow > 0.05) {
        // A slanted lid, lower towards the nose, turns the round eye into a determined one.
        const top = y - ry - 3.5, inner = y - ry + brow * ry * 0.8, outer = y - ry + brow * ry * 0.2;
        const noseX = x + nose * (rx + 2), earX = x - nose * (rx + 2);
        fill(ctx, look.skin, () => { ctx.moveTo(earX, top); ctx.lineTo(noseX, top); ctx.lineTo(noseX, inner); ctx.lineTo(earX, outer); ctx.closePath(); });
        stroke(ctx, look.eye, pen.detail * 1.5, () => { ctx.moveTo(noseX, inner); ctx.lineTo(earX, outer); });
    }
}

function traceSkull(ctx: Ctx): void {
    ctx.moveTo(-3, -32);
    ctx.bezierCurveTo(17, -32, 32, -19, 32, -1);
    ctx.bezierCurveTo(32, 19, 20, 30.6, -1, 30.6);
    ctx.bezierCurveTo(-24, 30.6, -38, 20, -38, -1);
    ctx.bezierCurveTo(-38, -19, -24, -32, -3, -32);
}

/** Short locks sweep back from the brow and trail the head on a turn. */
function shortHair(ctx: Ctx, look: MermaidLook, phase: number): void {
    ctx.save();
    const sheen = ramp(ctx, 0, -68, 0, 7, [0, look.hairLight], [.32, look.hair], [1, look.hairShade]);
    const tip = 4 * Math.sin(phase);
    const locks = new Path2D(`M-49,1 Q-65,-6 -63,-28 Q-71,-25 -74,-42 Q-61,-34 -58,-47
        Q-65,-45 -68,-62 Q-50,-51 -39,-58 Q-43,-59 -47,${-72+tip} Q-35,-65 -17,-68
        C24,-74 49,-52 46,-17 Q48,-9 41,-4 Q32,-18 16,-29 Q8,-18 22,-12
        Q0,-11 -11,-22 Q-18,-20 -13,-12 Q-35,-13 -35,9 L-41,15 Q-41,-6 -49,1 Z`);
    ctx.fillStyle = sheen; ctx.fill(locks); ctx.strokeStyle = look.inkHair; ctx.lineWidth = pen.line; ctx.stroke(locks);
    ctx.clip(locks);
    ctx.fillStyle = look.hairLight;
    ctx.fill(new Path2D('M-54 -49 Q-14 -73 23 -48 Q0 -53 -10 -45 L-4 -41 Q-35 -37 -54 -49'));
    ctx.strokeStyle = look.hairLine; ctx.lineWidth = pen.detail;
    ctx.stroke(new Path2D('M17 -28 Q-20 -17 -53 -34 M-36 -19 Q-55 -17 -61 -25 M37 -15 Q37 -36 18 -44'));
    ctx.restore();
}

function paintHead(ctx: Ctx, frame: MermaidFrame, look: MermaidLook, crop?: number): void {
    const pose = frame.pose;
    const ear = () => ctx.ellipse(-46.8, 8.6, 6.8, 9.5, -0.1, 0, TAU);

    // Ear and skull share one outline. The ear sits in the shade of the hair.
    ctx.strokeStyle = look.inkSkin; ctx.lineWidth = pen.line * 2;
    ctx.beginPath(); ear(); ctx.stroke();
    ctx.beginPath(); traceSkull(ctx); ctx.stroke();
    fill(ctx, '#c88262', ear);
    ctx.beginPath(); traceSkull(ctx); ctx.fillStyle = look.skin; ctx.fill();
    ctx.save(); ctx.clip();
    // The fringe and the hair beside the face throw a band of shadow along the hairline; the jaw turns under.
    soft(ctx, look.skinShade, 17, 0.7, () => { traceCurtain(ctx, true); traceFringe(ctx); });
    stroke(ctx, look.skinShade, 11, () => { traceCurtain(ctx, true); traceFringe(ctx); });
    soft(ctx, look.skinShade, 5, 0.7, () => { ctx.moveTo(-22, 30.5); ctx.quadraticCurveTo(-1, 33.5, 20, 29); });
    blob(ctx, '#f3c6a8', 0.5, 2, 16, 16, 9);
    ctx.restore();
    // The fold inside the ear.
    stroke(ctx, tint(look.inkSkin, 0.75), pen.detail, () => { ctx.moveTo(-44.6, 3.6); ctx.bezierCurveTo(-51, 5, -51, 13, -45.6, 14.6); });
    stroke(ctx, tint(look.inkSkin, 0.5), pen.fine * 1.4, () => { ctx.moveTo(-45.4, 8); ctx.quadraticCurveTo(-48, 9.6, -46, 11.6); });

    paintEye(ctx, frame, look, -17, 9, 5, 8.6, 1);
    paintEye(ctx, frame, look, 18, 9, 5, 8.6, -1);
    if (pose.mouth > 0.15) {
        part(ctx, look.inkSkin, look.mouth, () => ctx.ellipse(6.4, 24, 2.4, 0.8 + 3 * pose.mouth, 0, 0, TAU), undefined, pen.detail);
    } else fill(ctx, look.mouth, () => ctx.ellipse(6.4, 24, 0.95, 0.75, 0, 0, TAU));

    if (crop !== undefined) { shortHair(ctx, look, crop); return; }
    // Cap of hair: lit from above, darker where it turns under, inked only where it meets air or skin.
    ctx.beginPath(); traceCap(ctx);
    ctx.fillStyle = ramp(ctx, 0, -62, 0, 16, [0, look.hairLight], [0.3, look.hairLight], [0.8, look.hair], [1, look.hair]);
    ctx.fill();
    ctx.save(); ctx.clip();
    soft(ctx, look.hairShade, 13, 1, () => { traceCurtain(ctx, true); traceFringe(ctx); });
    blob(ctx, look.hairShade, 0.7, 40, 8, 9, 26);
    // The back of the head turns away from the light, below a band of light across the crown and the puff.
    blob(ctx, look.hairShade, 1, -62, -6, 24, 30);
    blob(ctx, look.hairLight, 0.6, -17, -47, 32, 10, -0.1);
    blob(ctx, look.hairLight, 0.55, -52, -40, 9, 9, 0.5);
    // Crisp strokes sweep from the parting back into the puff, and down the hair beside the face.
    stroke(ctx, look.hairLine, pen.fine * 1.7, () => {
        ctx.moveTo(16.8, -26.4); ctx.bezierCurveTo(22, -34, 20, -45, 12, -55);
        ctx.moveTo(14, -34); ctx.bezierCurveTo(-2, -32, -24, -22, -44, -4);
        ctx.moveTo(11, -43); ctx.bezierCurveTo(-8, -43, -36, -36, -58, -12);
        ctx.moveTo(6, -52); ctx.bezierCurveTo(-14, -53, -44, -47, -66, -20);
        ctx.moveTo(26, -44); ctx.bezierCurveTo(36, -36, 40, -20, 39, 2);
        ctx.moveTo(36, -22); ctx.bezierCurveTo(38, -8, 38, 8, 37, 24);
    });
    ctx.restore();
    // The crown is inked only between the places where the outer locks of the mane take over its outline.
    ctx.strokeStyle = look.inkHair; ctx.lineWidth = pen.line;
    ctx.beginPath();
    ctx.moveTo(-69.5, -6); ctx.bezierCurveTo(-67, -18, -66.5, -27, -62.3, -34.5);
    ctx.bezierCurveTo(-59, -46, -48, -56, -26, -58);
    ctx.bezierCurveTo(-8, -62, 14, -61, 28, -52);
    ctx.bezierCurveTo(39, -45, 46, -27, 46.3, -8);
    ctx.stroke();
    ctx.beginPath(); traceCurtain(ctx, true); traceFringe(ctx); ctx.stroke();

    // Tiara: a crescent of brushed gold, broad over the crown and drawn out to a point at each end, where a
    // lock of hair lies over it so the ends seem to be tucked in.
    const tiara = () => {
        ctx.moveTo(-42.3, -42.5);
        ctx.bezierCurveTo(-44, -78.5, 39, -79.5, 34.4, -39.7);
        ctx.bezierCurveTo(27, -66, -31, -66.9, -42.3, -42.5);
        ctx.closePath();
    };
    part(ctx, look.inkGold, ramp(ctx, 0, -70, 0, -44, [0, '#f0c888'], [0.35, '#dba45c'], [1, '#b47f40']), tiara, () => {
        // Darker along the lower edge, a soft light just under the upper one.
        stroke(ctx, '#b07a28', 3, () => { ctx.moveTo(34.4, -39.7); ctx.bezierCurveTo(27, -66, -31, -66.9, -42.3, -42.5); });
        soft(ctx, '#fbe2b0', 2.4, 0.7, () => { ctx.moveTo(-38, -54); ctx.bezierCurveTo(-32, -71.5, 26, -72.5, 31, -52); });
    });
    const gemX = -1.9, gemY = -64.2;
    part(ctx, look.inkMetal, look.gem, () => ctx.ellipse(gemX, gemY, 3.4, 3.2, 0, 0, TAU), () => blob(ctx, '#ffffff', 0.8, gemX - 1, gemY - 1.1, 1.9, 1.5), pen.detail * 1.2);
    // A strand of hair lies across each point, painted exactly like the cap around it, so the ends of the
    // tiara disappear into the hair.
    const capPaint = ramp(ctx, 0, -62, 0, 16, [0, look.hairLight], [0.3, look.hairLight], [0.8, look.hair], [1, look.hair]);
    for (const side of [-1, 1]) {
        const x = side < 0 ? -42.3 : 34.4, y = side < 0 ? -42.5 : -39.7;
        fill(ctx, capPaint, () => {
            ctx.moveTo(x - side * 8, y - 3.4);
            ctx.quadraticCurveTo(x - side * 0.5, y - 6.4, x + side * 6, y - 1.5);
            ctx.lineTo(x + side * 7, y + 6); ctx.lineTo(x - side * 9, y + 4);
            ctx.closePath();
        });
        stroke(ctx, look.inkHair, pen.detail * 1.3, () => { ctx.moveTo(x - side * 8, y - 3.4); ctx.quadraticCurveTo(x - side * 0.5, y - 6.4, x + side * 6, y - 1.5); });
    }

    // The tiara's clip: a flat tapered barrette, brown on top and grey beneath, pointing out past the hair.
    part(ctx, look.inkMetal, look.clip, () => {
        ctx.moveTo(43, -8.2); ctx.quadraticCurveTo(53, -8.4, 61.5, -4.4);
        ctx.quadraticCurveTo(53, -1.6, 43, -1.2); ctx.closePath();
    }, () => {
        fill(ctx, look.clipLight, () => { ctx.moveTo(43, -9); ctx.quadraticCurveTo(53, -9.2, 62, -4.8); ctx.quadraticCurveTo(53, -5.4, 43, -4.8); ctx.closePath(); });
    }, pen.detail * 1.2);
}

// ───────────────────────────────────────────────────────────────────────── tail

/**
 * A narrow leaf of a lobe standing up from the end of the tail, and a low fan ending in three rounded
 * fingers. The origin is the end of the tail, x runs on along it. Traced open: its root lies on the tail.
 */
function traceFin(ctx: Ctx, spread: number): void {
    ctx.moveTo(-2.6, 8);
    ctx.bezierCurveTo(-3.5, 22 * spread, -1, 40 * spread, 4.8, 53.4 * spread);
    ctx.quadraticCurveTo(6.5, 57 * spread, 8.7, 57.4 * spread);
    ctx.bezierCurveTo(10.5, 57 * spread, 11, 55 * spread, 11.5, 52.5 * spread);
    ctx.bezierCurveTo(13, 45 * spread, 19, 37 * spread, 25.2, 31.9 * spread);
    ctx.bezierCurveTo(31, 31 * spread, 38, 29.5 * spread, 42.3, 26.9 * spread);
    ctx.quadraticCurveTo(44.2, 23.6 * spread, 38.6, 20.6 * spread);
    ctx.bezierCurveTo(41.5, 21.4 * spread, 45, 19.6 * spread, 45.3, 16.3 * spread);
    ctx.quadraticCurveTo(45.2, 13.2 * spread, 38.2, 12.7 * spread);
    ctx.bezierCurveTo(40.5, 13 * spread, 43.5, 12 * spread, 43.5, 9.6 * spread);
    ctx.bezierCurveTo(43, 6.5 * spread, 40.5, 5 * spread, 37.5, 4.2 * spread);
    ctx.bezierCurveTo(34, 2.4, 33, 1, 31.3, 0.3);
    ctx.bezierCurveTo(22, -2.5, 14, -3.6, 6.8, -4.5);
    ctx.lineTo(-0.2, -4.3);
}

function paintTail(ctx: Ctx, frame: MermaidFrame, look: MermaidLook): void {
    const tail = frame.tail, spread = frame.pose.finSpread;
    edges(tail);
    part(ctx, look.inkTail, look.tail, () => traceRibbon(ctx, tail.count), () => {
        // Light on the outer curve, shade gathering along the underside, the skirt's shadow under its hem.
        soft(ctx, look.tailLight, 18, 0.8, () => traceAlong(ctx, tail, 0.02, 0.5, 0.66, 10));
        soft(ctx, look.tailShade, 9, 0.5, () => traceAlong(ctx, tail, 0.12, 1, -0.88, 12));
        ctx.fillStyle = ramp(ctx, 0, 28, 0, 70, [0, tint(look.tailShade, 0)], [1, look.tailShade]);
        ctx.fillRect(-70, 28, 120, 60);
        ctx.fillStyle = ramp(ctx, 0, 14, 0, 31, [0, '#22323f'], [1, tint('#22323f', 0)]);
        ctx.fillRect(-50, 0, 100, 34);
        // Scales in offset rows: only the lower edge of each is drawn, under a soft highlight, and they
        // fade away where the tail narrows towards the fin.
        for (let row = 0; row < 7; row++) {
            const u = 0.03 + row * 0.128, half = onChainHalf(tail, u), step = 12.4 / half;
            const strength = 1 - Math.min(1, Math.max(0, (u - 0.6) / 0.3));
            if (strength < 0.05) continue;
            for (let t = (row % 2 ? step / 2 : 0) - step * 3; t <= 1.2; t += step) {
                if (t < -1.2) continue;
                const middle = onChain(tail, u + 0.04, t);
                blob(ctx, look.tailLight, 0.55 * strength, middle.x, middle.y, 7.4, 5.6);
                ctx.beginPath();
                for (let turn = 0; turn <= 6; turn++) {
                    const angle = turn / 6 * Math.PI;
                    const p = onChain(tail, u + 0.11 * Math.sin(angle), t + step * 0.5 * Math.cos(angle));
                    turn === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
                }
                ctx.strokeStyle = tint('#46647e', 0.9 * strength); ctx.lineWidth = pen.fine * 1.6; ctx.stroke();
            }
        }
    });

    // The fin grows out of the narrow end of the tail and lies over it.
    ctx.save();
    ctx.translate(frame.finX, frame.finY); ctx.rotate(frame.finAngle);
    ctx.beginPath(); traceFin(ctx, spread); ctx.closePath();
    ctx.fillStyle = look.fin; ctx.fill();
    ctx.save(); ctx.clip();
    // A soft membrane: the tall lobe pale, the root and the low fan dusty rose, rays fanning out from the root.
    blob(ctx, look.finLight, 1, 6, 40 * spread, 10, 22);
    blob(ctx, look.finShade, 1, 0, 2, 20, 16);
    blob(ctx, look.finShade, 0.6, 30, 12 * spread, 22, 13);
    blob(ctx, look.finLight, 0.6, 41, 20 * spread, 7, 9);
    for (const [x, y] of [[3, 46], [7.5, 54], [10.5, 46], [17, 37], [30, 29], [40, 25.5], [43.5, 16.5], [41.5, 10], [33, 2.4], [20, -1.6]]) {
        soft(ctx, look.finShade, 2.6, 0.6, () => { ctx.moveTo(0.5, 1.5); ctx.quadraticCurveTo(x * 0.42, y * 0.52 * spread, x, y * spread); });
        stroke(ctx, tint(look.inkFin, 0.4), pen.fine, () => { ctx.moveTo(2, 1.5 + y * 0.06); ctx.quadraticCurveTo(x * 0.44, y * 0.52 * spread, x * 0.95, y * 0.95 * spread); });
    }
    ctx.restore();
    stroke(ctx, look.inkFin, pen.line, () => traceFin(ctx, spread));
    ctx.restore();
}

// ───────────────────────────────────────────────────────────────────────── body

function paintSkirt(ctx: Ctx, frame: MermaidFrame, look: MermaidLook): void {
    const sway = frame.skirt;
    const hem = (x: number) => x + sway * (0.5 + (x < 0 ? 0.5 : 0.2));
    // A flared skirt of ivory cloth: soft pleats running down to a hem that falls in scallops.
    const folds = [-32, -20, -7, 6, 19, 31], drop = [17, 18.6, 17.4, 19, 17.6, 16.2];
    part(ctx, look.inkCloth, ramp(ctx, 0, -22, 0, 22, [0, look.clothLight], [0.6, look.cloth], [1, look.clothFold]), () => {
        ctx.moveTo(-24, -21); ctx.lineTo(24, -21);
        ctx.quadraticCurveTo(31, -4, hem(folds[5]), drop[5]);
        for (let fold = 4; fold >= 0; fold--) {
            ctx.quadraticCurveTo((hem(folds[fold]) + hem(folds[fold + 1])) / 2, Math.max(drop[fold], drop[fold + 1]) + 4.2, hem(folds[fold]), drop[fold]);
        }
        ctx.quadraticCurveTo(-31, -4, -24, -21);
        ctx.closePath();
    }, () => {
        // Each pleat is round: light down its middle, soft shade where it turns into the next.
        for (let fold = 1; fold < 5; fold++) {
            const top = folds[fold] * 0.72;
            soft(ctx, look.clothShade, 5, 0.75, () => { ctx.moveTo(top, -8); ctx.quadraticCurveTo((top + hem(folds[fold])) / 2 - 0.6, 6, hem(folds[fold]), drop[fold] + 2); });
        }
        ctx.fillStyle = ramp(ctx, 0, -22, 0, -10, [0, tint(look.clothShade, 0.9)], [1, tint(look.clothShade, 0)]);
        ctx.fillRect(-40, -22, 80, 13);
        ctx.fillStyle = ramp(ctx, 12, 0, 34, 0, [0, tint(look.clothShade, 0)], [1, tint(look.clothShade, 0.9)]);
        ctx.fillRect(12, -22, 26, 48);
        stroke(ctx, tint(look.inkCloth, 0.75), pen.fine * 1.5, () => {
            for (let fold = 1; fold < 5; fold++) { const top = folds[fold] * 0.72; ctx.moveTo(top, -6); ctx.quadraticCurveTo((top + hem(folds[fold])) / 2 - 0.6, 6, hem(folds[fold]), drop[fold]); }
        });
    });
    // A rounded panel over each hip, edged in gold, and two gold tabs hanging from the belt between them.
    for (const side of [-1, 1]) {
        const x = (offset: number) => side * offset + (side < 0 ? sway * 0.3 : sway * 0.15);
        const panel = () => {
            ctx.moveTo(side * 24, -21); ctx.lineTo(side * 10, -21);
            ctx.bezierCurveTo(x(9), -12, x(11), -4, x(17), 0);
            ctx.bezierCurveTo(x(23), 3, x(29), -1, x(30.5), -8);
            ctx.quadraticCurveTo(side * 29, -15, side * 24, -21);
            ctx.closePath();
        };
        part(ctx, look.inkCloth, look.clothLight, panel, () => blob(ctx, look.clothFold, 0.8, x(24), -12, 8, 10));
        // The gold runs along the panel's edge, so it is laid over the edge rather than clipped to the panel.
        gilt(ctx, look, 3.4, () => { ctx.moveTo(side * 10.4, -20); ctx.bezierCurveTo(x(9.4), -12, x(11.4), -4.4, x(17), -0.6); ctx.bezierCurveTo(x(23), 2.4, x(28.6), -1.4, x(30), -8); });
    }
    gilt(ctx, look, 2.6, () => { ctx.moveTo(-5, -21); ctx.lineTo(-6.4 + sway * 0.2, -8); });
    gilt(ctx, look, 2.6, () => { ctx.moveTo(6, -21); ctx.lineTo(7 + sway * 0.2, -8); });
}

/** A shoulder plate: a round dome. */
function tracePauldron(ctx: Ctx, x: number, y: number): void {
    ctx.ellipse(x, y, 12.2, 11, 0, 0, TAU);
}

function paintTorso(ctx: Ctx, frame: MermaidFrame, look: MermaidLook): void {
    const { sword, shield } = frame;
    // Sleeves of pale steel down to the elbows.
    for (const arm of [sword, shield]) {
        band(ctx, look.inkMetal, look.steel, 11.5, () => { ctx.moveTo(arm.shoulderX, arm.shoulderY); ctx.lineTo(arm.elbowX, arm.elbowY); });
        soft(ctx, look.steelLight, 4, 0.8, () => { ctx.moveTo(arm.shoulderX - 3, arm.shoulderY - 1); ctx.lineTo(arm.elbowX - 3, arm.elbowY - 1); });
        soft(ctx, look.steelShade, 4.6, 0.7, () => { ctx.moveTo(arm.shoulderX + 3.4, arm.shoulderY + 2); ctx.lineTo(arm.elbowX + 3.4, arm.elbowY + 2); });
    }

    // Cuirass: one smooth, rounded shell of polished pale steel, drawn in at the waist.
    const cuirass = () => {
        ctx.moveTo(-16, -36); ctx.lineTo(22, -36);
        ctx.bezierCurveTo(27, -27, 22.5, -13, 17.5, -2);
        ctx.lineTo(-13.5, -2);
        ctx.bezierCurveTo(-18, -13, -22, -27, -16, -36);
        ctx.closePath();
    };
    part(ctx, look.inkMetal, ramp(ctx, 0, -38, 0, 0, [0, look.plateLight], [0.5, look.plate], [1, '#d3dbe2']), cuirass, () => {
        // The sides turn away into shade; the swell of the chest catches a broad light with a soft edge below it.
        blob(ctx, look.plateShade, 0.9, -20, -15, 8, 22);
        blob(ctx, look.plateShade, 0.8, 24, -15, 7, 22);
        fill(ctx, tint('#c3ccd5', 0.6), () => { ctx.moveTo(-22, -21); ctx.quadraticCurveTo(3, -12.5, 27, -21); ctx.lineTo(27, 2); ctx.lineTo(-22, 2); ctx.closePath(); });
        blob(ctx, '#ffffff', 0.95, 4, -27.5, 14, 6);
        ctx.fillStyle = ramp(ctx, 0, -38, 0, -30, [0, tint('#5d6a78', 0.4)], [1, tint('#5d6a78', 0)]);
        ctx.fillRect(-20, -38, 48, 9);
        // Gold sweeps in from under each arm and down to the belt, each throwing up one small leaf.
        for (const [fromX, bendX, bendY, toX, leafX] of [[-19, -9, -17, -3.4, -4.6], [24.5, 14, -16.5, 8.6, 9.6]]) {
            const out = fromX < 0 ? -1 : 1;
            part(ctx, look.inkGold, look.gilt, () => { ctx.moveTo(leafX + out * 6, -11); ctx.quadraticCurveTo(leafX + out * 1.6, -15, leafX - out * 0.6, -22); ctx.quadraticCurveTo(leafX - out * 3.2, -15, leafX - out * 3, -7); ctx.closePath(); }, () => blob(ctx, look.giltLight, 0.9, leafX, -14.5, 2, 4.4), pen.detail * 1.2);
            gilt(ctx, look, 4.6, () => { ctx.moveTo(fromX, -23); ctx.quadraticCurveTo(bendX, bendY, (bendX + toX) / 2, -9.5); ctx.quadraticCurveTo(toX, -6, toX, -1.5); });
        }
    });

    // Gorget: a broad gold collar that comes to a point at the front, with the neck rising out of its dark throat.
    part(ctx, look.inkGold, ramp(ctx, 0, -45, 0, -30, [0, look.giltLight], [0.45, look.gilt], [1, look.giltShade]), () => {
        ctx.moveTo(-11, -41.5); ctx.quadraticCurveTo(2, -45.5, 15.5, -41.5);
        ctx.lineTo(16.6, -36.6); ctx.lineTo(4, -29.6); ctx.lineTo(-12.2, -36.6);
        ctx.closePath();
    }, () => {
        fill(ctx, tint(look.giltShade, 0.7), () => { ctx.moveTo(4, -46); ctx.lineTo(18, -46); ctx.lineTo(18, -34); ctx.lineTo(4, -29.6); ctx.closePath(); });
        soft(ctx, look.giltLight, 1.8, 0.9, () => { ctx.moveTo(-9.6, -38.6); ctx.lineTo(2.6, -32.6); });
        stroke(ctx, tint(look.inkGold, 0.7), pen.fine * 1.4, () => { ctx.moveTo(4, -30); ctx.lineTo(4, -39); });
    });
    part(ctx, look.inkMetal, '#3a3d47', () => ctx.ellipse(2.5, -41.2, 9.2, 2.9, 0, 0, TAU), undefined, pen.detail);
    part(ctx, look.inkSkin, look.neck, () => ctx.rect(-1.6, -48, 9, 8.4), undefined, pen.detail);

    // Belt: brown leather with two punched holes, a square steel buckle with its prong, and a keeper.
    part(ctx, look.inkLeather, ramp(ctx, 0, -3, 0, 6, [0, look.leatherLight], [0.45, look.leather], [1, '#65402a']), () => {
        ctx.moveTo(-19.5, -3.4); ctx.quadraticCurveTo(2, -0.6, 24.5, -2.4); ctx.lineTo(24, 6); ctx.quadraticCurveTo(2, 7.6, -19, 5.4); ctx.closePath();
    }, () => fill(ctx, look.inkLeather, () => { ctx.ellipse(-10, 1.3, 0.9, 0.9, 0, 0, TAU); ctx.ellipse(-5, 1.7, 0.9, 0.9, 0, 0, TAU); }));
    part(ctx, look.inkMetal, ramp(ctx, 0, -4, 0, 7, [0, '#c4cad1'], [1, '#8d949d']), () => ctx.roundRect(0.6, -3.8, 9.6, 11, 1.8), () => {
        fill(ctx, look.leather, () => ctx.roundRect(3, -1.2, 4.8, 5.8, 0.8));
        stroke(ctx, look.inkMetal, pen.fine * 1.4, () => ctx.roundRect(3, -1.2, 4.8, 5.8, 0.8));
        stroke(ctx, '#a9b0b8', 1.5, () => { ctx.moveTo(3.4, 1.7); ctx.lineTo(9.2, 1.7); });
    }, pen.detail * 1.2);
    part(ctx, look.inkLeather, look.leatherLight, () => ctx.roundRect(12.2, -3, 3.2, 9.2, 1.2), undefined, pen.detail);

    // Shoulder plates, alike on both sides: a round, polished dome with gold over its lower rim and up the
    // edge that faces the chest, a rivet where the two meet, and a second, smaller plate below it.
    const pauldrons: Array<[number, number, number]> = [[sword.shoulderX + 0.4, sword.shoulderY - 1.5, 1], [shield.shoulderX, shield.shoulderY - 4.2, -1]];
    for (const [x, y, inner] of pauldrons) {
        const px = (offset: number) => x + inner * offset;
        const bandEdge = () => { ctx.moveTo(px(-15), y - 1.4); ctx.quadraticCurveTo(px(-3), y + 6.4, px(7.2), y + 2.2); };
        const stripEdge = () => { ctx.moveTo(px(6.2), y - 12.4); ctx.quadraticCurveTo(px(8), y - 3, px(7), y + 2.4); };
        // The lower plate, hanging from under the dome.
        part(ctx, look.inkMetal, ramp(ctx, 0, y + 6, 0, y + 18, [0, look.steel], [1, look.steelShade]), () => {
            ctx.moveTo(px(-12.6), y + 5); ctx.lineTo(px(-13.2), y + 14);
            ctx.quadraticCurveTo(px(-13), y + 17.8, px(-9), y + 17.8); ctx.lineTo(px(0.6), y + 16.8);
            ctx.quadraticCurveTo(px(3.6), y + 16, px(3.8), y + 12.4); ctx.lineTo(px(3.2), y + 6);
            ctx.closePath();
        }, () => blob(ctx, look.steelLight, 0.9, px(-7), y + 12, 5, 3.4));
        part(ctx, look.inkMetal, ramp(ctx, 0, y - 11, 0, y + 11, [0, look.steelLight], [0.5, look.steel], [1, look.steelShade]), () => tracePauldron(ctx, x, y), () => {
            blob(ctx, '#ffffff', 0.95, px(-3.6), y - 4.6, 8, 5.2, inner * 0.4);
            blob(ctx, look.steelShade, 0.7, px(4), y + 0.6, 6, 5);
            fill(ctx, '#ffffff', () => ctx.ellipse(px(-5.4), y - 6.4, 2, 1.4, -inner * 0.5, 0, TAU));
            fill(ctx, ramp(ctx, 0, y + 1, 0, y + 11, [0, look.giltLight], [0.4, look.gilt], [1, look.giltShade]), () => { bandEdge(); ctx.lineTo(px(16), y + 14); ctx.lineTo(px(-18), y + 14); ctx.closePath(); });
            fill(ctx, ramp(ctx, px(6), 0, px(12), 0, [0, look.gilt], [1, look.giltShade]), () => { stripEdge(); ctx.lineTo(px(16), y + 4); ctx.lineTo(px(16), y - 13); ctx.closePath(); });
            stroke(ctx, look.inkGold, pen.detail * 1.6, bandEdge);
            stroke(ctx, look.inkGold, pen.detail * 1.6, stripEdge);
        });
        part(ctx, look.inkGold, look.gilt, () => ctx.arc(px(7.6), y + 4, 3.1, 0, TAU), () => blob(ctx, look.giltLight, 1, px(6.9), y + 3.1, 1.9, 1.6), pen.detail * 1.3);
    }
}

function paintSword(ctx: Ctx, frame: MermaidFrame, look: MermaidLook): void {
    const { sword, pose } = frame;
    const turn = pose.swordAim + Math.PI / 2;
    // The hand comes at the grip from the side: the wrist ends beside the sword, not on its axis.
    const hx = sword.handX + Math.cos(turn) * 22 - Math.sin(turn) * 6, hy = sword.handY + Math.sin(turn) * 22 + Math.cos(turn) * 6;
    const ex = sword.elbowX, ey = sword.elbowY;
    const along = (k: number) => [ex + (hx - ex) * k, ey + (hy - ey) * k];
    // The forearm is all gauntlet: dark bronze plate with a flared cuff at the elbow.
    band(ctx, look.inkLeather, look.bronze, 12.5, () => { ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); });
    band(ctx, look.inkLeather, look.bronze, 14.5, () => { const [bx, by] = along(0.24); ctx.moveTo(ex, ey); ctx.lineTo(bx, by); }, pen.detail);
    soft(ctx, look.bronzeLight, 3.6, 0.7, () => { const [bx, by] = along(0.9); ctx.moveTo(ex - 3.5, ey - 2.5); ctx.lineTo(bx - 3.5, by - 2.5); });
    soft(ctx, look.bronzeShade, 5, 0.8, () => { const [bx, by] = along(0.9); ctx.moveTo(ex + 3.5, ey + 3); ctx.lineTo(bx + 3.5, by + 3); });

    ctx.save();
    ctx.translate(sword.handX, sword.handY); ctx.rotate(turn);
    // Blade: broadens from the guard to its shoulders and ends in a roofed point. A ridge runs down the
    // middle; the face on the outer side is a shade darker and has a bevel along its edge.
    part(ctx, look.inkMetal, look.blade, () => {
        ctx.moveTo(-7.8, -12); ctx.lineTo(-11.6, -77.2); ctx.lineTo(-0.2, -98.9); ctx.lineTo(11.7, -73); ctx.lineTo(7.9, -12); ctx.closePath();
    }, () => {
        fill(ctx, look.bladeShade, () => { ctx.moveTo(-14, -10); ctx.lineTo(-14, -80); ctx.lineTo(-0.2, -100); ctx.lineTo(-0.2, -10); ctx.closePath(); });
        fill(ctx, '#bfaeae', () => { ctx.moveTo(-7.8, -12); ctx.lineTo(-11.6, -77.2); ctx.lineTo(-8.3, -78.4); ctx.lineTo(-5, -12); ctx.closePath(); });
        fill(ctx, tint('#b3a2a3', 0.6), () => { ctx.moveTo(-11.6, -77.2); ctx.lineTo(-0.2, -98.9); ctx.lineTo(-0.2, -80.5); ctx.closePath(); });
        fill(ctx, '#fbf5f1', () => { ctx.moveTo(2.6, -58); ctx.lineTo(9.4, -57); ctx.lineTo(10.6, -72); ctx.lineTo(2.8, -80); ctx.closePath(); });
        soft(ctx, '#ffffff', 2.6, 0.5, () => { ctx.moveTo(3.4, -18); ctx.lineTo(4.6, -54); });
        ctx.fillStyle = ramp(ctx, 0, -32, 0, -11, [0, tint(look.bladeLine, 0)], [1, tint(look.bladeLine, 0.5)]);
        ctx.fillRect(-12, -34, 24, 24);
        stroke(ctx, '#5e6a70', pen.fine * 1.7, () => { ctx.moveTo(-0.2, -13); ctx.lineTo(-0.2, -80.5); });
        stroke(ctx, tint('#5e6a70', 0.45), pen.fine * 1.2, () => { ctx.moveTo(-0.2, -80.5); ctx.lineTo(-0.2, -98); ctx.moveTo(-0.2, -80.5); ctx.lineTo(-11, -77.4); ctx.moveTo(-0.2, -80.5); ctx.lineTo(11, -73.4); });
    });
    // A short grip, almost hidden in the hand, and a pommel that is a bronze ring round a boss of blue-grey steel.
    part(ctx, look.inkLeather, ramp(ctx, -4, 0, 4, 0, [0, look.bronzeLight], [0.5, look.bronze], [1, look.bronzeShade]), () => ctx.rect(-3.6, -2, 7.2, 22), undefined, pen.detail);
    part(ctx, look.inkLeather, look.bronze, () => ctx.arc(1.6, 23.5, 5.6, 0, TAU), () => { blob(ctx, look.bronzeLight, 0.9, 0, 21.6, 3.4, 3); blob(ctx, look.bronzeShade, 0.8, 3.6, 26, 4, 3); });
    part(ctx, look.inkMetal, '#aab4c0', () => ctx.arc(1.6, 23.5, 3, 0, TAU), () => blob(ctx, '#e6ecf2', 0.95, 0.8, 22.6, 2, 1.8), pen.detail);
    // The back of the hand lies beside the grip, behind the guard.
    part(ctx, look.inkLeather, ramp(ctx, 0, -4, 0, 16, [0, look.bronzeLight], [0.35, look.bronze], [1, look.bronzeShade]), () => {
        ctx.moveTo(7, -3); ctx.quadraticCurveTo(18, -7, 24, -1.5);
        ctx.quadraticCurveTo(27.4, 6, 24, 13); ctx.quadraticCurveTo(16, 17.6, 7, 15); ctx.closePath();
    }, () => {
        blob(ctx, look.bronzeShade, 0.85, 21, 11, 8, 7);
        blob(ctx, look.bronzeLight, 0.6, 17, 1, 6, 4);
    });
    // Cross-guard: a thick bar of worn bronze-gold, stoutest where the blade enters it and tapering to a knob
    // at its outer end; its inner end disappears under the hand. A collar sits where the blade meets it.
    const guard = ramp(ctx, 0, -10, 0, 2, [0, '#dcae68'], [0.4, '#b9833f'], [1, '#82542a']);
    part(ctx, look.inkLeather, guard, () => {
        ctx.moveTo(-18, -5.4);
        ctx.bezierCurveTo(-11, -8.8, -5, -9.6, 0, -9.6);
        ctx.bezierCurveTo(6, -9.6, 12, -9, 17, -6.8);
        ctx.quadraticCurveTo(19.6, -3, 17, 1);
        ctx.bezierCurveTo(12, 1.8, 6, 2.2, 0, 1.8);
        ctx.bezierCurveTo(-6, 1.4, -12, 0.2, -18, -0.8);
        ctx.quadraticCurveTo(-20.4, -3, -18, -5.4);
        ctx.closePath();
    }, () => {
        soft(ctx, '#f0cf94', 2, 0.6, () => { ctx.moveTo(-15, -6); ctx.bezierCurveTo(-9, -7.6, -4, -8, 0, -8); ctx.bezierCurveTo(5, -8, 10, -7.6, 15, -6.2); });
        stroke(ctx, tint(look.inkLeather, 0.65), pen.fine * 1.5, () => {
            ctx.moveTo(-16.5, -2.6); ctx.bezierCurveTo(-10, -4.6, -4, -5, 0, -5); ctx.bezierCurveTo(5, -5, 10, -4.6, 15.6, -3.2);
            ctx.moveTo(-10, -0.6); ctx.bezierCurveTo(-5, -1.6, 0, -1.6, 5, -1.2);
        });
    });
    part(ctx, look.inkLeather, '#b9833f', () => ctx.arc(-19.2, -3, 4.7, 0, TAU), () => { blob(ctx, '#ecc588', 0.95, -20.6, -4.6, 3.2, 2.8); blob(ctx, '#7c4f27', 0.85, -17.8, -1, 3.6, 2.8); });
    part(ctx, look.inkLeather, '#b9833f', () => ctx.roundRect(-9.2, -14.4, 18.4, 6, 2.6), () => {
        soft(ctx, '#ecc588', 1.6, 0.8, () => { ctx.moveTo(-7.2, -12.8); ctx.lineTo(7.2, -12.8); });
        fill(ctx, tint('#7c4f27', 0.7), () => ctx.rect(-10, -10.4, 20, 2.6));
    }, pen.detail);
    // The fingers come round the grip just under the guard, one plate lapping over the next, and the thumb
    // and first knuckle close over the guard's inner end.
    for (let finger = 0; finger < 3; finger++) {
        const y = 3.4 + finger * 4.9;
        part(ctx, look.inkLeather, ramp(ctx, 0, y, 0, y + 6, [0, look.bronzeLight], [0.4, look.bronze], [1, look.bronzeShade]), () => ctx.ellipse(0.8 + finger * 0.4, y + 3, 7.6 - finger * 0.5, 3.4, 0.06, 0, TAU), () => {
            blob(ctx, '#e0aa70', 0.85, -1.4, y + 1.4, 4.2, 1.2);
        }, pen.detail);
    }
    for (const [x, y, rx, ry, turn2] of [[21, -3.6, 5.4, 4.4, 0.2], [14.6, -8, 6.2, 4.2, -0.3]]) {
        part(ctx, look.inkLeather, ramp(ctx, 0, y - ry, 0, y + ry, [0, look.bronzeLight], [0.5, look.bronze], [1, look.bronzeShade]), () => ctx.ellipse(x, y, rx, ry, turn2, 0, TAU), () => blob(ctx, '#e0aa70', 0.85, x - 1.4, y - 1.6, rx * 0.6, ry * 0.4), pen.detail);
    }
    ctx.restore();
}

/** A heater shield: a gently arched top, a straight near side, a fuller leading side, a point. */
function traceShield(ctx: Ctx): void {
    ctx.moveTo(-26.4, -42);
    ctx.quadraticCurveTo(0, -46.5, 24, -41.5);
    ctx.bezierCurveTo(31, -26, 36, 24, 0.2, 45.3);
    ctx.bezierCurveTo(-6, 43.4, -13, 35, -24.4, 21);
    ctx.bezierCurveTo(-27.6, 6, -29, -20, -28.4, -34.4);
    ctx.quadraticCurveTo(-28.6, -39, -26.4, -42);
    ctx.closePath();
}

/** The wooden face: lower on the leading side, because we look down across the thick top of the rim. */
function traceShieldField(ctx: Ctx): void {
    ctx.moveTo(-16.5, -30.5);
    ctx.quadraticCurveTo(3, -30.5, 21, -27);
    ctx.bezierCurveTo(25.5, -12, 27, 16, 2.5, 33);
    ctx.bezierCurveTo(-6, 30, -16, 19, -17.4, 12);
    ctx.bezierCurveTo(-19, -2, -19, -18, -16.5, -30.5);
    ctx.closePath();
}

function paintShield(ctx: Ctx, frame: MermaidFrame, look: MermaidLook): void {
    const { shield, pose } = frame;
    band(ctx, look.inkLeather, look.bronze, 11, () => { ctx.moveTo(shield.elbowX, shield.elbowY); ctx.lineTo(shield.handX, shield.handY); });

    ctx.save();
    ctx.translate(pose.shieldX + 1, pose.shieldY); ctx.rotate(pose.shieldTilt);
    ctx.scale(pose.shieldTurn * pose.shieldScale, pose.shieldScale);
    // We see the shield from slightly to one side: the far corner sits higher and the point swings forward.
    ctx.transform(1, -0.306, 0.155, 1, 0, 0);
    // The shadow the shield casts falls on her and on nothing else: painted only onto what is already there.
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.translate(-9, 3);
    fill(ctx, 'rgba(22,26,46,0.34)', () => traceShield(ctx));
    soft(ctx, '#161a2e', 7, 0.34, () => traceShield(ctx));
    ctx.restore();
    part(ctx, look.inkMetal, look.rim, () => traceShield(ctx), () => {
        // The rim has a light top face and a darker front face that falls into shade towards the point.
        fill(ctx, look.rimLight, () => { ctx.moveTo(-30, -50); ctx.lineTo(30, -50); ctx.lineTo(30, -27); ctx.quadraticCurveTo(3, -31.5, -30, -31.5); ctx.closePath(); });
        ctx.fillStyle = ramp(ctx, 0, 0, 0, 46, [0, tint(look.rimShade, 0)], [1, tint(look.rimShade, 0.9)]);
        ctx.fillRect(-32, 0, 64, 48);
        blob(ctx, look.rimShade, 0.6, -27, 0, 7, 36);
        soft(ctx, look.rimLight, 2.2, 0.7, () => { ctx.moveTo(27.5, -34); ctx.bezierCurveTo(31, -16, 33, 16, 8, 38); });
        // Cracks and nicks from use.
        stroke(ctx, tint(look.inkMetal, 0.75), pen.fine * 1.5, () => {
            ctx.moveTo(-12, -44.4); ctx.lineTo(-11, -40); ctx.lineTo(-12.2, -36.5);
            ctx.moveTo(9, -45.4); ctx.lineTo(10.4, -41); ctx.lineTo(9.6, -37.6);
            ctx.moveTo(18.5, -42.8); ctx.lineTo(17.6, -38.6);
            ctx.moveTo(-26.5, -14); ctx.lineTo(-23.6, -12.4); ctx.moveTo(27.4, -4); ctx.lineTo(24.2, -2.4); ctx.moveTo(-18.4, 20); ctx.lineTo(-15.6, 18.6);
        });
        soft(ctx, look.inkMetal, 4.5, 0.55, () => traceShieldField(ctx));
    });
    part(ctx, look.inkWood, look.wood, () => traceShieldField(ctx), () => {
        // Three planks, the middle one a shade darker; the rim shades their top edge.
        fill(ctx, tint(look.woodDark, 0.65), () => ctx.rect(-5.5, -38, 13.5, 76));
        fill(ctx, tint(look.woodSeam, 0.7), () => { ctx.moveTo(-24, -34); ctx.lineTo(28, -34); ctx.lineTo(28, -23.4); ctx.quadraticCurveTo(3, -27, -24, -26.9); ctx.closePath(); });
        stroke(ctx, look.woodSeam, pen.detail, () => { ctx.moveTo(-5.5, -38); ctx.lineTo(-5.5, 38); ctx.moveTo(8, -38); ctx.lineTo(8, 38); });
        stroke(ctx, tint(look.woodSeam, 0.42), pen.fine * 1.3, () => {
            ctx.moveTo(-12, -20); ctx.lineTo(-11.5, -4); ctx.moveTo(-10, 4); ctx.lineTo(-9.4, 14);
            ctx.moveTo(1, -22); ctx.lineTo(1.5, -13); ctx.moveTo(0, 13); ctx.lineTo(0.5, 24); ctx.moveTo(3.4, 16); ctx.lineTo(3.8, 26);
            ctx.moveTo(15, -18); ctx.lineTo(15.5, -6); ctx.moveTo(13, 4); ctx.lineTo(13.4, 14); ctx.moveTo(18.4, -8); ctx.lineTo(18.8, 2);
        });
    }, pen.detail * 1.3);
    part(ctx, look.inkGold, look.boss, () => ctx.ellipse(2.7, -3, 6.8, 10.9, 0, 0, TAU), () => {
        blob(ctx, look.bossShade, 0.7, 6.6, 4, 7, 8);
        blob(ctx, look.bossLight, 0.95, 0.7, -7, 3.6, 6);
    }, pen.detail * 1.3);
    if (frame.flash > 0.02) {
        ctx.globalAlpha = Math.min(1, frame.flash) * 0.85;
        fill(ctx, '#ffffff', () => traceShield(ctx));
        ctx.globalAlpha = 1;
    }
    ctx.restore();
}

/**
 * The wake of the blade. The sword turns far between two frames, so each pair of remembered places
 * is filled in along the arc; the wake is as wide as the blade where it is fresh and narrows to the
 * path of the tip as it ages, which gives a crescent.
 */
function paintTrail(ctx: Ctx, frame: MermaidFrame): void {
    const trail = frame.trail, steps = 6;
    const { trailFrom, trailTo, trailSeconds } = MERMAID_RIG;
    ctx.fillStyle = '#eafcff';
    for (let index = 1; index < frame.trailCount; index++) {
        const a = (index - 1) * 4, b = index * 4;
        for (let step = 0; step < steps; step++) {
            ctx.beginPath();
            let fresh = 0;
            for (let corner = 0; corner < 2; corner++) {
                const k = (step + corner) / steps;
                const x = trail[a] + (trail[b] - trail[a]) * k, y = trail[a + 1] + (trail[b + 1] - trail[a + 1]) * k;
                const aim = trail[a + 2] + (trail[b + 2] - trail[a + 2]) * k;
                fresh = Math.max(0, 1 - (trail[a + 3] + (trail[b + 3] - trail[a + 3]) * k) / trailSeconds);
                const inner = trailTo - (trailTo - trailFrom) * fresh ** 0.8;
                const cos = Math.cos(aim), sin = Math.sin(aim);
                if (corner === 0) { ctx.moveTo(x + cos * inner, y + sin * inner); ctx.lineTo(x + cos * trailTo, y + sin * trailTo); }
                else { ctx.lineTo(x + cos * trailTo, y + sin * trailTo); ctx.lineTo(x + cos * inner, y + sin * inner); }
            }
            ctx.closePath();
            ctx.globalAlpha = fresh * 0.6;
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
}

export interface MermaidPaintOptions {
    look?: MermaidLook;
    shortHairPhase?: number;
    /**
     * Screen pixels per rig unit. Ink is specified in screen pixels, so she keeps a fine line in a
     * close-up and a readable one when she is small.
     */
    zoom?: number;
    /**
     * Skip the soft shading (gradients, layered strokes, mottle) and paint flat tones instead. Soft
     * shading is cheap on a graphics card and very expensive where the canvas is drawn by the processor.
     */
    light?: boolean;
}

export function paintMermaid(ctx: Ctx, frame: MermaidFrame, options: MermaidPaintOptions = {}): void {
    const pose = frame.pose, look = options.look ?? MERMAID_GIRL, zoom = options.zoom ?? 1;
    pen.soft = !options.light;
    const [waistX, waistY] = MERMAID_RIG.waist;
    const chest = () => { ctx.translate(waistX, waistY); ctx.rotate(pose.torso); };
    const head = () => { chest(); ctx.translate(frame.headX, frame.headY); ctx.rotate(frame.headAngle); };
    const within = (space: () => void, paint: () => void) => { ctx.save(); space(); paint(); ctx.restore(); };
    pen.line = Math.min(3, Math.max(0.9, look.linePx / zoom));
    pen.detail = Math.min(1.6, Math.max(0.5, look.detailPx / zoom));
    pen.fine = Math.min(1.1, Math.max(0.35, 0.85 / zoom));

    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // A turn squeezes her through a thin profile instead of popping to the mirror image.
    const facing = Math.abs(frame.facing) < 0.08 ? (frame.facing < 0 ? -0.08 : 0.08) : frame.facing;
    ctx.scale(facing, 1);
    ctx.save();
    ctx.translate(pose.rootX, pose.rootY); ctx.rotate(pose.lean);
    if (options.shortHairPhase === undefined) within(head, () => paintMane(ctx, frame, look));
    paintTail(ctx, frame, look);
    paintSkirt(ctx, frame, look);
    within(chest, () => paintTorso(ctx, frame, look));
    within(head, () => paintHead(ctx, frame, look, options.shortHairPhase));
    within(chest, () => {
        if (frame.swordInFront) { paintShield(ctx, frame, look); paintSword(ctx, frame, look); }
        else { paintSword(ctx, frame, look); paintShield(ctx, frame, look); }
    });
    if (pen.soft) {
        // A sheet of faint, cloudy noise over all of her, so the clean gradients look brushed.
        const [left, top, right, bottom] = MERMAID_RIG.bounds;
        ctx.globalCompositeOperation = 'source-atop';
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(grainSheet(), left, top, right - left, bottom - top);
        ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    paintTrail(ctx, frame);
    ctx.restore();
}
