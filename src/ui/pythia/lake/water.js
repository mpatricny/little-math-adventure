// Surface-bound strokes. Each route is sampled once, including breaks where it passes under stone.
import { halo, star, ripple } from '../scenery';
import { ease } from '../RitualProgress';

const tau = Math.PI * 2;
const tracks = new Map();
export function sample(d) {
    if (tracks.has(d)) return tracks.get(d);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', d);
    const length = line.getTotalLength(),
        n = Math.ceil(length / 3.3);
    const track = Array.from({ length: n + 1 }, (_, i) => {
        const { x, y } = line.getPointAtLength((i * length) / n);
        return { x, y };
    });
    for (const [i, p] of track.entries()) {
        const a = track[Math.max(0, i - 1)],
            b = track[Math.min(i + 1, n)];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        p.nx = (a.y - b.y) / len;
        p.ny = (b.x - a.x) / len;
    }
    tracks.set(d, track);
    return track;
}
export function current(c, d, t, progress, col, size = 1, opacity = 1, under = false, mapped = false) {
    if (progress <= 0 || opacity <= 0) return;
    const points = sample(d),
        n = points.length - 1,
        stop = Math.floor(Math.min(1, progress) * n);
    if (stop < 2) return;
    c.save();
    c.lineJoin = c.lineCap = 'round';
    c.globalCompositeOperation = 'screen';
    // Each strand uses the same moving centre line. Reuse the sampled
    // points as scratch space for the duration of this synchronous draw.
    for (let i = 0; i <= stop; i++) {
        const p = points[i];
        const spread = (under ? 1.26 : Math.min(1, 0.34 + p.y * 0.001)) * (0.85 + 0.22 * Math.sin(i * 0.036));
        p.wave = size * 0.48 * Math.sin(0.47 * i - 2.9 * t);
        p.drift = size * spread *
            (Math.sin(0.094 * i - 2.6 * t) * 7 + 2.7 * Math.sin(0.165 * i - 3.1 * t)) *
            Math.min(1, (stop - i) * 0.077, i * 0.077);
    }
    const a = opacity * c.globalAlpha;
    for (const [width, color, gain, side] of [
        ...(mapped ? [[10, col, 0.6, 0.12]] : []),
        [36, col, 0.073, 0],
        [22, col, 0.145, 0.16],
        [12, col, 0.25, 0.19],
        [6.8, col, 0.47, 0.12],
        [3.3, '#ecffff', 0.85, 0.13],
        [1.85, col, 0.88, -1.23],
        [1.68, '#f3ffff', 0.78, 1.26],
        [1.28, '#ffecb3', 0.63, -1.91],
    ]) {
        c.beginPath();
        for (let i = 0; i <= stop; i++) {
            const p = points[i],
                w = side * p.drift + p.wave;
            const x = p.x + p.nx * w,
                y = p.y + p.ny * w;
            if (i) c.lineTo(x, y);
            else c.moveTo(x, y);
        }
        c.globalCompositeOperation = mapped && width === 10 ? 'source-over' : 'screen';
        c.globalAlpha = gain * a * (mapped && [6.8, 12, 22, 36].includes(width) ? 0.61 : 1);
        c.lineWidth = width * size;
        c.strokeStyle = color;
        c.stroke();
    }
    // A small group of glints carries direction even once all paths have arrived.
    for (let i = 0; i < n; i += 5) {
        const index = Math.floor((i + t * 33) % n);
        if (index > stop) continue;
        const p = points[index],
            shift = (0.6 + Math.sin(i * 31.54) * 1.6) * p.drift;
        const x = p.x + p.nx * shift,
            y = p.y + p.ny * shift;
        c.globalAlpha = (0.6 + 0.4 * Math.sin(i * 3.1 + t * 3.7)) * a;
        if (i % 30 === 0) star(c, x, y, 7.4 * size, '#fff6ce');
        else {
            c.beginPath();
            c.arc(x, y, (1 + (i % 3) * 0.45) * size, 0, tau);
            c.fillStyle = i % 4 ? '#fffbd8' : col;
            c.fill();
        }
    }
    const tip = points[stop];
    c.globalAlpha = a;
    if (stop < n) {
        halo(c, tip.x, tip.y, 43 * size, col, 0.83);
        star(c, tip.x, tip.y, 18 * size, '#fffadd');
    }
    c.restore();
}
export function glint(c, x, y, r, t, color, energy, seed = 0) {
    if (energy <= 0) return;
    c.save();
    c.globalAlpha *= Math.min(1, energy);
    c.globalCompositeOperation = 'screen';
    const v = 0.83 + 0.17 * Math.sin(2.86 * t + seed * 3.47);
    halo(c, x, y, r * 1.24, color, v * 0.52);
    halo(c, x, y, r * 0.54, color, v * 0.92);
    star(c, x, y, r * (0.35 + 0.13 * Math.cos(t * 2.7 + seed)), '#fffbd5');
    c.restore();
}
export function air(c, x, y, w, h, t, n, r = 6, power = 1) {
    if (!power) return;
    c.save();
    c.globalCompositeOperation = 'screen';
    c.lineWidth = 1.65;
    for (let i = 0; i < n; i++) {
        const u = (t * (0.105 + 0.071 * Math.cos(i * 13.8)) + 0.618 * i) % 1;
        const X = x + Math.sin(161 * i + t * 0.34) * w * 0.83 + Math.sin(i * 27 + t * 1.64) * w * 0.17;
        const Y = y - u * h,
            R = r * (0.25 + 0.75 * (1 + Math.cos(i * 91.7)) * 0.5);
        c.globalAlpha = power * Math.sin(u * Math.PI) * 0.74;
        c.beginPath();
        c.arc(X, Y, R, 0, tau);
        c.strokeStyle = '#7ed7f6';
        c.stroke();
        c.beginPath();
        c.arc(X, Y, R * 0.75, 3.55, 4.7);
        c.strokeStyle = '#fbffea';
        c.stroke();
        c.beginPath();
        c.arc(X, Y, R * 0.91, 0.72, 1.37);
        c.strokeStyle = '#009dfd';
        c.stroke();
    }
    c.restore();
}
export function spill(c, x, y, w, h, t, power, dx = 0) {
    if (power <= 0) return;
    c.save();
    c.globalAlpha *= power;
    c.globalCompositeOperation = 'screen';
    const a = c.globalAlpha;
    c.lineCap = 'round';
    for (let i = 0; i < Math.floor(w * 0.75) + 3; i++) {
        const p = (i * 0.5583 + (1 + 0.31 * Math.cos(i)) * t * 1.19) % 1;
        const X = x + Math.cos(73.381 * i) * 0.5 * w;
        const v = 1 - (1 - p) ** 0.5,
            len = Math.min(1, p + 0.09 + 0.27 * (1 + Math.sin(i)) * 0.5);
        c.globalAlpha =
            a * (0.17 + 0.24 * (1 + Math.sin(i * 71 + t * 2.8)) * 0.5) * Math.sin(Math.PI * (0.17 + v * 0.8));
        c.strokeStyle = i % 3 ? '#8bfcff' : '#fffedd';
        c.lineWidth = 1 + (i % 3);
        c.beginPath();
        c.moveTo(X + dx * p, y + p * p * h);
        c.lineTo(X + dx * len, y + len * len * h);
        c.stroke();
        if (i % 3 === 0) {
            c.globalAlpha = a * (1 - p) * 0.71;
            c.beginPath();
            c.arc(
                X + dx + Math.cos(i * 14) * 13 * p,
                y + h - (4 + 6 * Math.cos(i)) * (4 * p * (1 - p)),
                1 + (i % 5),
                0,
                tau,
            );
            c.fillStyle = '#beffff';
            c.fill();
        }
    }
    c.globalAlpha = a;
    for (let j = 0; j < 3; j++) ripple(c, x + dx, y + h, w * 0.76 + 14, (t * 0.61 + j / 3) % 1, '#e4fffa');
    c.restore();
}
// The fish are tiny hand-drawn luminous silhouettes. The fins beat independently on the flow line.
export function school(c, d, t, power, n = 9, size = 1) {
    if (power <= 0) return;
    const ps = sample(d);
    c.save();
    for (let i = 0; i < n; i++) {
        const phase = (t * 0.115 + i * 0.035 + Math.cos(i * 11) * 0.03 + 0.29) % 1;
        if (phase > power) continue;
        const { x, y, nx, ny } = ps[Math.floor(phase * (ps.length - 1))];
        const bend = (Math.sin(i * 31) * 21 + 5 * Math.sin(5.2 * t + i)) * size;
        c.save();
        c.translate(x + nx * bend, y + ny * bend);
        c.rotate(Math.atan2(-nx, ny));
        const s = (1 + 0.3 * Math.cos(i * 8)) * size;
        c.scale(s, s);
        c.globalAlpha *= Math.min(ease((1 - phase) * 9), ease(phase * 9), ease((power - phase) * 10));
        const fin = 3.6 * Math.sin(11 * t + i);
        const body = new Path2D(
            'M-6 0 Q2 -7 11 0 Q2 7 -6 0 L-12 ' + (fin + 4) + ' L-11 ' + fin + ' L-12 ' + (fin - 4) + 'Z',
        );
        c.fillStyle = '#a5eaff';
        c.strokeStyle = '#056a88';
        c.lineWidth = 1.2;
        c.fill(body);
        c.stroke(body);
        c.beginPath();
        c.moveTo(6, -1);
        c.lineTo(-2, -1);
        c.strokeStyle = '#ffffe3';
        c.stroke();
        c.fillStyle = '#093962';
        c.beginPath();
        c.arc(6, 0.5, 1.2, 0, tau);
        c.fill();
        c.restore();
    }
    c.restore();
}
