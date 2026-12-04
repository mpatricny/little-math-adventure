import fs from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../', import.meta.url).pathname;
const draft = `${root}docs/design-drafts/silverpond-atmosphere-v1/source`;
const output = `${root}public/assets/images/mock/silverpond-town/atmosphere-v1`;
await fs.mkdir(output, { recursive: true });
const spec = JSON.parse(await fs.readFile(`${root}src/data/silverpond-atmosphere-regions.json`, 'utf8'));
const [width, height] = spec.size;
const original = await sharp(`${root}public/assets/images/mock/silverpond-town/silverpond-town-hub.webp`).removeAlpha().raw().toBuffer();
const generated = await sharp(`${draft}/clean-source.png`).resize(width, height).removeAlpha().raw().toBuffer();
async function polygons(points, blur) {
    const body = points.map(p => `<polygon points="${p.map(p => p.join(',')).join(' ')}" fill="white"/>`).join('');
    return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="black"/>${body}</svg>`))
        .removeAlpha().greyscale().blur(blur).raw().toBuffer();
}
const cleanup = await polygons([spec.wheelClip, spec.smokeClean], 1.1);
const clean = Buffer.from(original);
let changed = 0, outsideDifference = 0;
for (let i = 0; i < width * height; i++) {
    if (cleanup[i] < 2) cleanup[i] = 0;
    const alpha = cleanup[i] / 255;
    if (alpha) changed++;
    for (let c = 0; c < 3; c++) {
        clean[i * 3 + c] = Math.round(original[i * 3 + c] * (1 - alpha) + generated[i * 3 + c] * alpha);
        if (!alpha) outsideDifference = Math.max(outsideDifference, Math.abs(clean[i * 3 + c] - original[i * 3 + c]));
    }
}
await sharp(clean, { raw: { width, height, channels: 3 } }).webp({ lossless: true }).toFile(`${output}/town-clean.webp`);
await sharp(clean, { raw: { width, height, channels: 3 } }).png().toFile(`${draft}/clean-composite.png`);
await sharp(cleanup, { raw: { width, height, channels: 1 } }).png().toFile(`${draft}/cleanup-mask.png`);
const channels = await Promise.all(['water', 'falls', 'fire'].map(key => polygons(spec[key], key === 'water' ? 1 : .6)));
const mask = Buffer.alloc(width * height * 3);
for (let i = 0; i < width * height; i++) for (let c = 0; c < 3; c++) mask[i * 3 + c] = channels[c][i];
await sharp(mask, { raw: { width, height, channels: 3 } }).png().toFile(`${output}/surface-regions.png`);
// One canonical circular wheel; the runtime projects the circle into the authored elliptical plane.
await sharp(`${draft}/wheel-source.png`).trim().resize(240, 240, { fit: 'contain', background: '#00000000' })
    .extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#00000000' }).png().toFile(`${output}/wheel.png`);
await fs.writeFile(`${draft}/asset-report.json`, JSON.stringify({ changedPixels: changed, percent: 100 * changed / (width * height), outsideDifference }, null, 2) + '\n');
console.log({ changedPixels: changed, outsideDifference });
