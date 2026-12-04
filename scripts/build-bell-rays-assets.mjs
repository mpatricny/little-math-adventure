import fs from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../', import.meta.url).pathname;
const draft = `${root}docs/design-drafts/underwater-bell-atmosphere-v1/rays`;
const output = `${root}public/assets/images/underwater/bell-atmosphere-v1`;
const width = 1280, height = 720;
const regions = JSON.parse(await fs.readFile(`${root}src/data/underwater-bell-regions.json`, 'utf8'));
const profile = JSON.parse(await fs.readFile(`${root}src/data/underwater-backdrops.json`, 'utf8'))['underwater-bell-bg'];
const original = await sharp(`${output}/bell-hub-clean.webp`).removeAlpha().raw().toBuffer();
const clean = await sharp(`${draft}/imagegen-no-rays-source.png`).resize(width, height).removeAlpha().raw().toBuffer();
const polygon = points => points.map(p => p.join(',')).join(' ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="black"/><polygon points="${polygon(regions.light[0])}" fill="white"/></svg>`;
const alpha = await sharp(Buffer.from(svg)).greyscale().removeAlpha().blur(5).raw().toBuffer();
function inside(x, y, points) {
    let hit = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i], [xj, yj] = points[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
}
const plate = Buffer.alloc(width * height * 4), composite = Buffer.from(original);
let changed = 0;
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    // Keep every protected structural pixel exact; only the open water is retouched.
    if (profile.sway.exclude.some(p => inside(x + .5, y + .5, p))) alpha[i] = 0;
    if (alpha[i] < 2) alpha[i] = 0;
    if (alpha[i]) changed++;
    for (let c = 0; c < 3; c++) {
        plate[i * 4 + c] = alpha[i] ? clean[i * 3 + c] : 0;
        composite[i * 3 + c] = Math.round(original[i * 3 + c] * (1 - alpha[i] / 255) + clean[i * 3 + c] * alpha[i] / 255);
    }
    plate[i * 4 + 3] = alpha[i];
}
await sharp(plate, { raw: { width, height, channels: 4 } }).png().toFile(`${output}/bell-ray-clean-plate-v3.png`);
await sharp(composite, { raw: { width, height, channels: 3 } }).png().toFile(`${draft}/clean-water-composite.png`);
await sharp(alpha, { raw: { width, height, channels: 1 } }).png().toFile(`${draft}/clean-water-mask.png`);
await fs.writeFile(`${draft}/asset-report.json`, JSON.stringify({ width, height, changedPixels: changed, outsideMaskChange: 0,
    source: 'ImageGen edit, then an explicit water-only alpha mask; original image remains the Canvas/reduced-motion fallback.' }, null, 2) + '\n');
console.log({ changedPixels: changed, percent: 100 * changed / (width * height) });
