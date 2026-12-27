import { halo } from '../scenery';
import { spill } from './water';

// The approved rooms share a 1672 by 941 registration. The SVG silhouettes
// in the editor use one unit per three source pixels. They describe terrain,
// never the puzzle, the actor, its shadow, or the portal controls.
const SCALE = 3;
const WIDTH = 1672 / SCALE,
    HEIGHT = 941 / SCALE;

function surface(w, h) {
    const sheet = document.createElement('canvas');
    sheet.width = w;
    sheet.height = h;
    return sheet.getContext('2d');
}

/** Split the habitat atlas once on entry, keeping the layers at the background
 * density. Each extraction takes its pixels out of the remaining art.
 * Bleed by one physical pixel so opaque edges meet when a tablet downsamples.
 * No copy of the complete picture is drawn beneath the layers. */
function separate(image, pixels, masks, mill) {
    const width = Math.min(image.naturalWidth || image.width, pixels);
    const unit = width / WIDTH;
    const height = Math.ceil(HEIGHT * unit);
    const remainder = surface(width, height);
    remainder.drawImage(image, 0, 0, width, (width * image.height) / image.width);
    remainder.scale(unit, unit);
    if (mill) {
        // The turning rotor covers an opaque wooden axle well. No stationary
        // spokes can show between its moving blades, even at zero charge.
        remainder.fillStyle = '#281811';
        remainder.beginPath();
        remainder.arc(465, 221 / 3, 26.8, 0, Math.PI * 2);
        remainder.fill();
    }
    const cut = (outline, top = 0, bottom = HEIGHT) => {
        const path = new Path2D(outline);
        const y = Math.floor(top * unit);
        const h = Math.ceil(bottom * unit) - y;
        const layer = surface(width, h);
        layer.setTransform(unit, 0, 0, unit, 0, -y);
        layer.fill(path);
        layer.lineWidth = 2.5 / unit;
        layer.stroke(path);
        layer.resetTransform();
        layer.globalCompositeOperation = 'source-in';
        layer.drawImage(remainder.canvas, 0, -y);
        remainder.globalCompositeOperation = 'destination-out';
        remainder.fill(path);
        return (ctx) => ctx.drawImage(layer.canvas, 0, y / unit, WIDTH, h / unit);
    };
    const plants = cut(masks.rim);
    const place = cut(masks.facade, 0, mill ? 121 : 192);
    const pond = cut(masks.pool, Math.max(0, masks.horizon - 40));
    const sky = cut(masks.sky, 0, 110);
    const far = cut('M0 0 H558 V' + masks.horizon + ' H0 Z', 0, masks.horizon + 2);
    const stones = (ctx) => ctx.drawImage(remainder.canvas, 0, 0, WIDTH, height / unit);
    return { sky, far, place, pond, stones, plants };
}

function clouds(c, time) {
    // Composited before mountain ridges and trees, only in open sky.
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) {
        c.save();
        const drift = (time * 0.006 + i * 0.209) % 1;
        c.translate(-97 + 751 * drift, 12 + 7 * (i % 3));
        c.scale(1, 0.17);
        halo(c, 0, 0, 100, '#ffefe1', 0.19);
        halo(c, 29, -17, 51, '#ffefe1', 0.18);
        c.restore();
    }
}

function shafts(c, time, [start, end, width], charge) {
    c.globalCompositeOperation = 'screen';
    const sheen = c.createLinearGradient(0, 0, 0, 166);
    sheen.addColorStop(0, '#a9ffed');
    sheen.addColorStop(0.64, '#3ddada55');
    sheen.addColorStop(1, '#3ddada00');
    c.fillStyle = sheen;
    for (let i = -3; i <= 3; i++) {
        const w = (0.05 + 0.03 * Math.sin(i * 37 + time * 0.53)) * width;
        const x = start + i * width * 0.17 + 3 * Math.sin(time * 0.7 + i);
        const lower = end + i * 0.41 * width + 10 * Math.sin(time * 0.43 + i);
        c.globalAlpha = (0.16 + 0.065 * charge) * (0.76 + 0.24 * Math.cos(i * 13 + time));
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + w, 0);
        c.lineTo(lower + w * 2.7, 166);
        c.lineTo(lower, 166);
        c.fill();
    }
}

/** Reflections fall below the light sources. Archways and the two shores
 * mask the moving water. The still centre remains free for the web. */
function glitter(c, t, data, charge) {
    c.globalCompositeOperation = 'screen';
    c.lineCap = 'round';
    const below = !!data.rays;
    for (let k = 0; k < data.lamps.length; k++) {
        const [x, y, r] = data.lamps[k];
        const anchor = Math.max(data.horizon + 3, y + 10);
        if (!below && anchor > 165) continue;
        for (let i = 0; i < 11; i++) {
            const v = (i * 0.382 + 0.18 * t + k * 0.47) % 1;
            const y0 = anchor + v * r * 2.35;
            const pos = x + Math.sin(k + i * 63 + t * 1.35) * v * 8;
            const w = (0.6 + v * 3.1) * (1.2 + 0.67 * Math.cos(17 * i + t * 3));
            c.strokeStyle = below ? '#69edff' : '#ffd072';
            c.lineWidth = 0.25 + v * 0.45;
            c.globalAlpha = (0.44 + 0.1 * charge) * Math.sin(v * Math.PI);
            c.beginPath();
            c.moveTo(pos - w, y0);
            c.quadraticCurveTo(pos, y0 + 0.38, pos + w, y0 + 0.05);
            c.stroke();
        }
    }
    for (let i = 0; i < 67; i++) {
        const x = ((i * 0.618 + t * 0.004) % 1) * WIDTH;
        const v = (i * 0.329 + t * 0.025) % 1;
        const y = data.horizon + v * v * 170;
        const bright = Math.max(0, Math.sin(i * 39 + t * (1.9 + 0.3 * Math.cos(i))));
        if (bright < 0.29) continue;
        c.globalAlpha = (0.075 + charge * 0.085) * bright * bright * (0.88 + 0.12 * Math.cos(y));
        c.strokeStyle = i % 4 ? '#a1f7ff' : '#fff7c0';
        c.lineWidth = 0.32 + v * 0.4;
        const w = 2 + v * 11;
        c.beginPath();
        c.moveTo(x - w, y);
        c.quadraticCurveTo(x, y + 0.9, x + w, y);
        c.stroke();
    }
}

function petals(c, t, [x, y, color]) {
    c.fillStyle = color;
    for (let i = 0; i < 6; i++) {
        const u = (t * (0.079 + (i % 3) * 0.008) + i * 0.3819) % 1;
        const tipX = x + u * 42 + Math.sin(i + t * 1.46) * u * 24;
        const tipY = y + u * (74 + 22 * Math.cos(i * 13));
        c.globalAlpha = 0.73 * Math.sin(u * Math.PI);
        c.beginPath();
        c.ellipse(tipX, tipY, 1.96, 0.29 + Math.abs(Math.cos(i + t * 3)), t + i * 22, 0, Math.PI * 2);
        c.fill();
    }
}

export function landscape(c, source, anchor, biome, backgroundWidth = c.canvas.width) {
    const data = anchor.data;
    const planes = separate(source, backgroundWidth, data, biome === 'zatoka');
    const water = new Path2D(data.pool);
    const scale = Math.min(anchor.width / WIDTH, anchor.height / HEIGHT);
    return (t, charge) => {
        c.save();
        c.translate(anchor.x - (WIDTH * scale) / 2, anchor.y - (HEIGHT * scale) / 2);
        c.scale(scale, scale);
        planes.sky(c);
        c.save();
        if (!data.rays) clouds(c, t);
        c.restore();
        planes.far(c);
        planes.pond(c);
        c.save();
        c.clip(water);
        glitter(c, t, data, charge);
        c.restore();
        if (data.rays) {
            c.save();
            shafts(c, t, data.rays, charge);
            c.restore();
        }
        planes.stones(c);
        planes.place(c);
        for (const [x, y, w, h, dx] of data.falls) {
            c.save();
            c.scale(1 / SCALE, 1 / SCALE);
            spill(
                c,
                x * SCALE,
                y * SCALE,
                w * SCALE,
                h * SCALE,
                t + x * 0.73,
                0.44 + 0.16 * charge,
                dx * SCALE,
            );
            c.restore();
        }
        if (data.flutter) {
            c.save();
            petals(c, t, data.flutter);
            c.restore();
        }
        planes.plants(c);
        c.globalCompositeOperation = 'screen';
        for (const [x, y, r] of data.lamps) {
            const power = 0.83 + 0.11 * Math.cos(t * 2.7 + y) + 0.06 * Math.sin(t * 5 + x);
            halo(c, x, y, r, data.rays ? '#86eaff' : '#ffb545', power * (0.27 + charge * 0.21));
        }
        c.restore();
    };
}
