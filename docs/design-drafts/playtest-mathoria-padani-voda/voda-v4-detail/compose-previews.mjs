import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import sharp from 'sharp';

// Review-only compositing. ImageGen supplies the new paint. Original pixels
// outside each traced aperture and in front of it are never replaced.
const dir = fileURLToPath(new URL('.', import.meta.url));
const manifest = JSON.parse(await fs.readFile(dir + 'manifest.json', 'utf8'));
const existingReference = await fs.readFile(dir + 'reference.json', 'utf8').then(JSON.parse).catch(() => null);
if (existingReference?.authorApproval) throw new Error('Approved reference is immutable. Create a new design version instead.');
const { masks } = JSON.parse(await fs.readFile(dir + 'apertures.json', 'utf8'));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const audit = [];
for (const f of manifest.files) {
    const source = await fs.readFile(dir + f.input);
    if (sha(source) !== f.inputSha256) throw new Error('Changed input: ' + f.id);
    const { width, height } = f.crop;
    const spec = masks[f.id];
    const svg = (withForeground) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="black"/><path fill="white" d="${spec.path}"/>${withForeground ? (spec.exclude ?? []).map(d => `<path fill="black" d="${d}"/>`).join('') : ''}</svg>`);
    const baseMask = await sharp(svg(false)).removeAlpha().greyscale().raw().toBuffer();
    const mask = await sharp(svg(true)).removeAlpha().greyscale().raw().toBuffer();
    const original = await sharp(source).ensureAlpha().raw().toBuffer();
    if (spec.recoverBlue) {
        // Keep the original chain itself; the blue holes BETWEEN chain links
        // belong to the doorway and must show the newly generated foliage.
        const q = spec.recoverBlue;
        for (let y = q.y; y < q.y + q.height; y++) for (let x = q.x; x < q.x + q.width; x++) {
            const p = y * width + x;
            const [r, g, b] = original.subarray(p * 4, p * 4 + 3);
            if (mask[p] < baseMask[p] && b > g * 1.08 && g > r * 1.3 && b > 65) mask[p] = baseMask[p];
        }
    }
    const rawPath = spec.raw ?? `raw/${f.id}.png`;
    const rawMeta = await sharp(dir + rawPath).metadata();
    const ratioDifference = Math.abs((rawMeta.width / rawMeta.height) / (width / height) - 1);
    if (ratioDifference > .01) throw new Error('Generated crop aspect drift: ' + f.id);
    // Uniform scaling only. Cover clips at most the model's subpixel ratio rounding.
    const fit = spec.artFit ?? { scale: 1, x: width / 2, y: height / 2 };
    const generated = await sharp(dir + rawPath)
        .resize(Math.ceil(width * fit.scale), Math.ceil(height * fit.scale), { fit: 'cover' })
        .extract({ left: Math.round((fit.scale - 1) * fit.x), top: Math.round((fit.scale - 1) * fit.y), width, height })
        .ensureAlpha().raw().toBuffer();
    const layer = Buffer.from(generated);
    for (let p = 0; p < width * height; p++) layer[p * 4 + 3] = mask[p];
    const png = await sharp(layer, { raw: { width, height, channels: 4 } }).png().toBuffer();
    await fs.writeFile(dir + `selected/${f.id}-layer.png`, png);
    const composite = await sharp(source).ensureAlpha().composite([{ input: png }]).png().toBuffer();
    await fs.writeFile(dir + `selected/${f.id}.png`, composite);
    await sharp(mask, { raw: { width, height, channels: 1 } }).png().toFile(dir + `measurements/${f.id}-mask.png`);
    const rendered = await sharp(composite).ensureAlpha().raw().toBuffer();
    let unchangedPixels = 0, changedOutside = 0, editedPixels = 0;
    for (let p = 0; p < width * height; p++) {
        const changed = [0, 1, 2, 3].some(c => rendered[p * 4 + c] !== original[p * 4 + c]);
        if (mask[p] === 0) { unchangedPixels++; if (changed) changedOutside++; }
        else if (changed) editedPixels++;
    }
    if (changedOutside) throw new Error('Original geometry pixels changed: ' + f.id);
    // A trace overlay is measurement evidence, never a new design reference.
    const trace = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="${spec.path}" fill="none" stroke="#ff534d" stroke-width=".6"/>${(spec.exclude ?? []).map(d => `<path d="${d}" fill="none" stroke="#ffff60" stroke-width=".6"/>`).join('')}</svg>`);
    await sharp(source).composite([{ input: trace }]).png().toFile(dir + `measurements/${f.id}-trace.png`);
    audit.push({ id: f.id, width, height, input: f.input, raw: rawPath, selected: `selected/${f.id}.png`, selectedSha256: sha(composite), layerSha256: sha(png), originalPixelsKept: unchangedPixels, changedOutsideAperture: changedOutside, changedInsideAperture: editedPixels, uniformResizeAspectDifference: ratioDifference, artFit: fit });
}
await fs.writeFile(dir + 'geometry-audit.json', JSON.stringify({ status: 'design-composite-only-not-runtime-acceptance', source: 'original production backgrounds and ImageGen detail edits', doors: audit }, null, 2) + '\n');
console.log(`Composed ${audit.length} detail candidates; all original pixels outside apertures unchanged.`);
