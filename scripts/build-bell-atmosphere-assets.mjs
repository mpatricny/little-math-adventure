import fs from 'node:fs/promises';
import sharp from 'sharp';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url).pathname;
const draft = `${root}docs/design-drafts/underwater-bell-atmosphere-v1`;
const output = `${root}public/assets/images/underwater/bell-atmosphere-v1`;
const width = 1280, height = 720;
await fs.mkdir(output, { recursive: true });
const original = await sharp(`${root}public/assets/images/underwater/bell-hub-open.webp`).removeAlpha().raw().toBuffer();
const generated = await sharp(`${draft}/cleanup/imagegen-clean-source.png`).resize(width, height, { fit: 'cover' }).removeAlpha().raw().toBuffer();
const patches = JSON.parse(await fs.readFile(`${draft}/cleanup/patches.json`, 'utf8'));
const patchSheet = await sharp(`${draft}/cleanup/remaining-clean-source.png`).resize(192, 192).removeAlpha().raw().toBuffer();
for (let index = 0; index < patches.length; index++) {
    const patch = patches[index], left = index % 2 * 96, top = Math.floor(index / 2) * 96;
    for (let y = 0; y < patch.h; y++) {
        patchSheet.copy(generated, ((y + patch.y) * width + patch.x) * 3, ((top + y) * 192 + left) * 3, ((top + y) * 192 + left + patch.w) * 3);
    }
}
const blurred = await sharp(original, { raw: { width, height, channels: 3 } }).blur(2).raw().toBuffer();
const spec = JSON.parse(await fs.readFile(`${draft}/cleanup/particle-regions.json`, 'utf8'));
const candidate = new Uint8Array(width * height), mask = new Uint8Array(width * height);
const luminance = (p, bytes) => .2126 * bytes[p] + .7152 * bytes[p + 1] + .0722 * bytes[p + 2];
for (const region of spec.regions) {
    const [x0, y0, w, h] = region.box;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const index = y * width + x, p = index * 3;
        // Water particles are bright cyan or white; green leaf edges are not particles.
        const cyan = original[p + 2] > original[p] + 8 && original[p + 2] > original[p + 1] * .83;
        const whiteGlint = original[p] - blurred[p] > region.threshold * 1.5
            && original[p + 1] - blurred[p + 1] > region.threshold
            && original[p + 2] - blurred[p + 2] > region.threshold * .7;
        if (cyan && whiteGlint && luminance(p, original) - luminance(p, blurred) > region.threshold) candidate[index] = 1;
    }
}
const components = [];
for (let start = 0; start < candidate.length; start++) {
    if (!candidate[start]) continue;
    const queue = [start], pixels = []; candidate[start] = 0;
    let minX = width, minY = height, maxX = 0, maxY = 0;
    while (queue.length) {
        const index = queue.pop(), x = index % width, y = Math.floor(index / width); pixels.push(index);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy, next = ny * width + nx;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height && candidate[next]) { candidate[next] = 0; queue.push(next); }
        }
    }
    if (pixels.length > 100 || maxX - minX > 17 || maxY - minY > 19) continue;
    components.push({ x: (minX + maxX) / 2, y: (minY + maxY) / 2, pixels: pixels.length });
    for (const index of pixels) {
        const x = index % width, y = Math.floor(index / width);
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
            const nx = x + dx, ny = y + dy, distance = Math.hypot(dx, dy);
            if (nx < 0 || nx >= width || ny < 0 || ny >= height || distance > 3) continue;
            mask[ny * width + nx] = Math.max(mask[ny * width + nx], Math.round(255 * Math.min(1, (3 - distance) / 1.2)));
        }
    }
}
for (const [cx, cy, radius] of spec.circles) for (let y = Math.max(0, cy - radius - 2); y <= Math.min(height - 1, cy + radius + 2); y++)
    for (let x = Math.max(0, cx - radius - 2); x <= Math.min(width - 1, cx + radius + 2); x++) {
        const alpha = Math.min(1, Math.max(0, (radius + 1 - Math.hypot(x - cx, y - cy)) / 1.5));
        mask[y * width + x] = Math.max(mask[y * width + x], Math.round(alpha * 255));
    }

// Match the clean source's broad colour to the original before transferring only tiny repairs.
// Generated content supplies the missing pixels; every pixel outside the explicit mask is original.
const lowOriginal = await sharp(original, { raw: { width, height, channels: 3 } }).blur(12).raw().toBuffer();
const lowGenerated = await sharp(generated, { raw: { width, height, channels: 3 } }).blur(12).raw().toBuffer();
const clean = Buffer.from(original), overlay = Buffer.from(original);
let changed = 0, maximumOutsideDifference = 0;
for (let index = 0; index < mask.length; index++) {
    const alpha = mask[index] / 255, p = index * 3;
    if (alpha) changed++;
    for (let channel = 0; channel < 3; channel++) {
        const repaired = Math.max(0, Math.min(255, generated[p + channel] + lowOriginal[p + channel] - lowGenerated[p + channel]));
        clean[p + channel] = Math.round(original[p + channel] * (1 - alpha) + repaired * alpha);
        overlay[p + channel] = Math.round(original[p + channel] * (1 - alpha * .7) + [255, 35, 150][channel] * alpha * .7);
        if (!alpha) maximumOutsideDifference = Math.max(maximumOutsideDifference, Math.abs(clean[p + channel] - original[p + channel]));
    }
}
const rgb = bytes => sharp(bytes, { raw: { width, height, channels: 3 } });
await rgb(clean).webp({ lossless: true }).toFile(`${output}/bell-hub-clean.webp`);
await rgb(clean).png().toFile(`${draft}/cleanup/clean-composite.png`);
await rgb(overlay).png().toFile(`${draft}/cleanup/removal-overlay.png`);
await sharp(mask, { raw: { width, height, channels: 1 } }).png().toFile(`${draft}/cleanup/removal-mask.png`);
for (let row = 0; row < 2; row++) for (let column = 0; column < 2; column++) {
    await rgb(clean).extract({ left: column * 640, top: row * 360, width: 640, height: 360 }).resize(1280, 720)
        .png().toFile(`${draft}/cleanup/clean-${row}-${column}.png`);
}

// The clean plate sits over the base painting. Remove matching particles from that layer too.
const patchPath = `${root}public/assets/ui/underwater-gates-v4/bell-open-patch.png`;
const patch = await sharp(patchPath).ensureAlpha().raw().toBuffer();
for (let y = 0; y < 384; y++) for (let x = 0; x < 256; x++) {
    const global = (y + 160) * width + x + 528, p = (y * 256 + x) * 4;
    if (!mask[global]) continue;
    // Keep the separately repainted space behind the bell; only transfer original-matching marks.
    const error = Math.max(...[0, 1, 2].map(channel => Math.abs(patch[p + channel] - original[global * 3 + channel])));
    if (error > 18) continue;
    for (let channel = 0; channel < 3; channel++) patch[p + channel] = clean[global * 3 + channel];
}
await sharp(patch, { raw: { width: 256, height: 384, channels: 4 } }).png().toFile(`${output}/bell-clean-plate.png`);

const regions = JSON.parse(await fs.readFile(`${root}src/data/underwater-bell-regions.json`, 'utf8'));
const channels = [];
for (const name of ['light', 'floor', 'streams']) {
    const polygons = regions[name].map(points => `<polygon points="${points.map(p => p.join(',')).join(' ')}" fill="white"/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="black"/>${polygons}</svg>`;
    channels.push(await sharp(Buffer.from(svg)).removeAlpha().greyscale().blur(regions.feather[name]).raw().toBuffer());
}
const map = Buffer.alloc(width * height * 3);
for (let index = 0; index < width * height; index++) for (let channel = 0; channel < 3; channel++) map[index * 3 + channel] = channels[channel][index];
await rgb(map).png().toFile(`${output}/regions.png`);
await rgb(map).png().toFile(`${draft}/cleanup/effect-regions.png`);

await fs.writeFile(`${draft}/cleanup/cleanup-report.json`, JSON.stringify({
    source: 'public/assets/images/underwater/bell-hub-open.webp',
    generatedSource: 'cleanup/imagegen-clean-source.png', components, manualCircles: spec.circles, repairedPixels: changed,
    repairedPercent: changed / mask.length * 100, maximumOutsideDifference,
    cleanRgbSha256: createHash('sha256').update(clean).digest('hex'),
}, null, 2) + '\n');
console.log(JSON.stringify({ components: components.length, repairedPixels: changed, repairedPercent: changed / mask.length * 100, maximumOutsideDifference }));
