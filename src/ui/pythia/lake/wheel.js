// Watercourse and paddle geometry in the mill and on the atlas.
import { halo, star, ripple } from '../scenery';
import { ease } from '../RitualProgress';

const tau = Math.PI * 2;
const trace = (d, spans = []) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    const length = p.getTotalLength(),
        n = Math.ceil(length / 3);
    const nodes = Array.from({ length: n + 1 }, (_, i) => {
        const at = (i * length) / n,
            { x, y } = p.getPointAtLength(at);
        const a = p.getPointAtLength(Math.max(0, at - 2)),
            b = p.getPointAtLength(Math.min(length, at + 2));
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return {
            x,
            y,
            nx: (a.y - b.y) / l,
            ny: (b.x - a.x) / l,
            wide: 1 + 0.45 * Math.sin(i * 0.05),
            hidden: spans.some(([x1, y1, x2, y2]) => x > x1 && x < x2 && y > y1 && y < y2),
        };
    });
    return nodes;
};
let canal;
function millRace() {
    return (canal ??= trace(
        'M812 516 C851 590 1091 619 1216 459 C1286 370 1294 363 1352 355 C1397 350 1406 320 1395 289',
    ));
}
function thread(c, nodes, t, f, scale) {
    const end = Math.floor(f * (nodes.length - 1));
    if (end < 2) return;
    const offsets = nodes.slice(0, end + 1).map((p, i) => {
        const u = i / nodes.length;
        return (
            scale *
            (u < 0.57 && nodes.length > 400 ? 1 : 2.55) *
            (3 + 2 * p.wide) *
            Math.sin(i * 0.069 - t * 2.7) *
            Math.sin((Math.PI * i) / end)
        );
    });
    c.save();
    c.globalCompositeOperation = 'screen';
    c.lineJoin = c.lineCap = 'round';
    for (const [w, color, sign, alpha] of [
        [57, '#00659e', 0, 0.1],
        [46, '#007daa', 0, 0.12],
        [36, '#0084b2', 0, 0.21],
        [26, '#009ad0', 0.18, 0.25],
        [17, '#00dcf6', -0.26, 0.32],
        [9, '#48fbec', -0.23, 0.54],
        [4.1, '#c9ffff', 0.12, 0.93],
        [2.2, '#adfff2', 1, 0.83],
        [2.5, '#cffffc', -1, 0.9],
        [1.2, '#ffec93', 1.57, 0.79],
    ]) {
        c.beginPath();
        c.globalAlpha = alpha;
        let pen = false;
        for (let i = 0; i <= end; i++) {
            const p = nodes[i];
            if (p.hidden) {
                pen = false;
                continue;
            }
            const offset =
                offsets[i] * sign + 0.48 * Math.sin(t * 1.6 + i * 0.4) + 0.48 * Math.sin(t * 2.4 + i * 0.22);
            const x = p.x + p.nx * offset,
                y = p.y + p.ny * offset;
            if (pen) c.lineTo(x, y);
            else c.moveTo(x, y);
            pen = true;
        }
        c.strokeStyle = color;
        c.lineWidth = w * scale;
        c.stroke();
    }
    const count = Math.floor(nodes.length / 3.2);
    // Flat ripples hug the water plane. The submerged arches and docks keep their silhouette.
    for (let i = 0; i < end; i += 3) {
        const p = nodes[i];
        if (p.hidden || p.y < 373) continue;
        const u = (i * 0.295 + t * 0.66) % 1;
        const a = p.x + Math.sin(i * 17 + t) * 15,
            b = p.y + 24 * (u - 0.5);
        const length = (2 + 12 * Math.sin(Math.PI * u)) * (1 + Math.cos(i * 13.4) * 0.68);
        c.strokeStyle = i % 4 ? '#d8ffef' : '#ffc473';
        c.lineWidth = 1.5;
        c.globalAlpha = Math.sin(Math.PI * u) * (0.4 + 0.26 * Math.cos(i * 211 + t));
        c.beginPath();
        c.moveTo(a - length, b);
        c.quadraticCurveTo(a + 4, b + 1.6, a + length, b);
        c.stroke();
    }
    for (let i = 0; i < count; i++) {
        const phase = (i / count + t * 0.085) % 1,
            a = Math.floor(phase * (nodes.length - 1));
        const p = nodes[a];
        if (a > end || p.hidden) continue;
        const shift = scale * Math.sin(i * 18.77 + t * 3.1) * (6 + 10 * Math.abs(Math.sin(t + i * 74)));
        const x = p.x + p.nx * shift,
            y = p.y + p.ny * shift;
        c.globalAlpha = 0.5 + 0.46 * Math.cos(t * 2 + i * 19);
        if (i % 8 === 0) star(c, x, y, 8 * scale, '#fffde4');
        else {
            c.beginPath();
            c.arc(x, y, (1 + (i % 3) * 0.55) * scale, 0, tau);
            c.fillStyle = i % 4 ? '#b8ffff' : '#ffd175';
            c.fill();
        }
    }
    const tip = nodes[end];
    c.globalAlpha = 1;
    if (!tip.hidden && f < 1) {
        halo(c, tip.x, tip.y, 42, '#50ffe6', 0.82);
        star(c, tip.x, tip.y, 17, '#ffffce');
    }
    c.restore();
}
export function paddle(c, x, y, r, t, strength, close = false) {
    c.save();
    if (close) {
        c.beginPath();
        c.moveTo(1260, 93);
        c.lineTo(1520, 93);
        c.lineTo(1520, 312);
        c.lineTo(1450, 301);
        c.lineTo(1450, 284);
        c.lineTo(1414, 284);
        c.lineTo(1414, 301);
        c.lineTo(1350, 301);
        c.lineTo(1350, 281);
        c.lineTo(1294, 281);
        c.lineTo(1294, 316);
        c.lineTo(1260, 300);
        c.closePath();
        c.clip();
    }
    c.translate(x, y);
    c.scale(r / 100, r / 100);
    const ring = (radius, color, weight = 0) => {
        c.beginPath();
        c.arc(0, 0, radius, 0, tau);
        if (weight) {
            c.lineWidth = weight;
            c.strokeStyle = color;
            c.stroke();
        } else {
            c.fillStyle = color;
            c.fill();
        }
    };
    const metal = c.createLinearGradient(-24, -96, 55, 96);
    ['#ffd375', '#f5a733', '#ffe396', '#935117', '#de8834'].forEach((col, i) =>
        metal.addColorStop(i / 4, col),
    );
    ring(95, '#3a2115');
    ring(91, '#673b20');
    ring(83, '#2b1d13');
    const angle = t * 0.61;
    for (let k = 0; k < 8; k++) {
        const a = angle + (k * tau) / 8;
        c.save();
        c.rotate(a);
        c.fillStyle = '#160f08';
        c.beginPath();
        c.arc(0, 0, 85, -0.355, 0.355);
        c.lineTo(0, 0);
        c.fill();
        const wood = c.createLinearGradient(10, -20, 75, 25);
        wood.addColorStop(0, '#2f1e14');
        wood.addColorStop(0.52, '#61341a');
        wood.addColorStop(1, '#31180c');
        c.beginPath();
        c.arc(0, 0, 83, -0.342, 0.342);
        c.lineTo(0, 0);
        c.fillStyle = wood;
        c.fill();
        for (let m = 0; m < 4; m++) {
            c.fillStyle = m % 2 ? '#dca45633' : '#25160e8c';
            const s = 39 + 10 * m;
            c.fillRect(s, -s * 0.34, 1.8, s * 0.68);
        }
        c.fillStyle = '#32180a';
        c.fillRect(7, -7, 82, 16);
        c.fillStyle = '#ac631f';
        c.fillRect(7, -6, 82, 11);
        c.fillStyle = '#e6aa45';
        c.fillRect(9, -5, 80, 7.3);
        c.fillStyle = '#fff0b0';
        c.fillRect(14, -5, 75, 1.7);
        c.translate(88, 0);
        ring(3.2, '#632d0e');
        ring(2, '#ffdd8f');
        c.restore();
    }
    ring(84, '#e6a733', 2);
    ring(93, metal, 4);
    ring(87, '#fbd678', 1.7);
    ring(27, '#2d1f15');
    ring(24, metal);
    ring(19, '#9b571d');
    ring(17, metal);
    const jewel = new Path2D('M0 -16 L14 0 0 16 -14 0 Z');
    c.fillStyle = '#0a609f';
    c.fill(jewel);
    c.strokeStyle = '#e6feff';
    c.lineWidth = 1.5;
    c.stroke(jewel);
    c.fillStyle = '#99fff4';
    c.fill(new Path2D('M0 -15 L-3 -2 -13 0Z'));
    if (strength > 0) {
        c.globalCompositeOperation = 'screen';
        const k = strength * (0.78 + 0.12 * Math.sin(t * 3));
        halo(c, 0, 0, 99, '#17dada', k);
        halo(c, 0, 0, 40, '#80fafa', k);
        for (let i = 0; i < 8; i++) {
            c.save();
            c.rotate(angle + (i * tau) / 8);
            c.globalAlpha = k * (0.4 + 0.4 * Math.cos(angle + (i * tau) / 8));
            c.strokeStyle = '#a5fff4';
            c.lineWidth = 3.1;
            c.beginPath();
            c.moveTo(25, 0);
            c.lineTo(87, 0);
            c.stroke();
            c.restore();
        }
        star(c, 0, 0, 20, '#fffdd1');
    }
    c.restore();
}
export function toWheel(c, t, power) {
    const full = ease((power - 0.7) / 0.3);
    if (power > 0) thread(c, millRace(), t, ease(power * 1.25), 1.04);
    paddle(c, 1395, 221, 91, Math.max(0, t) * full, full * 0.83, true);
    if (power > 0.72) {
        c.save();
        c.globalCompositeOperation = 'screen';
        for (let i = 0; i < 57; i++) {
            const phase = (i * 0.389 + t * (0.98 + 0.24 * Math.cos(i))) % 1;
            const x = 1397 + 59 * Math.sin(i * 13.42) - phase * phase * (12 + 13 * Math.cos(i));
            const y = 301 + phase * 52;
            c.globalAlpha = full * (0.28 + Math.sin(t * 2.3 + i) * 0.16);
            c.lineWidth = 1 + (i % 3) * 0.74;
            c.strokeStyle = i % 3 ? '#7efded' : '#fffedd';
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x - 3 * phase, y + 5 + 7 * phase);
            c.stroke();
        }
        c.restore();
        for (let j = 0; j < 4; j++) ripple(c, 1395, 351, 75, (t * 0.32 + j / 4) % 1, '#97ffea');
    }
}
