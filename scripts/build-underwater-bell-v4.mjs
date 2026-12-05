import fs from 'node:fs/promises';
import sharp from 'sharp';

/** Restore the approved stationary composition, but with a real moving foreground. */
export async function buildBell(source, output) {
    await fs.mkdir('artifacts/underwater-waymarks-v4', { recursive: true });
    const id = '03-zvonice-zahrada', width = 256, height = 384;
    const { masks } = JSON.parse(await fs.readFile(`${source}/apertures.json`, 'utf8'));
    const spec = masks[id];
    const original = await sharp(`${source}/inputs/${id}.png`).ensureAlpha().raw().toBuffer();
    const oldLayer = await sharp(`${source}/selected/${id}-layer.png`).ensureAlpha().raw().toBuffer();
    const clean = await sharp(`${source}/production-sources/bell-open-clean.png`)
        .resize(width, height, { fit: 'cover' }).ensureAlpha().raw().toBuffer();
    // The upper support and chain stay fixed. Only the original hanging bell
    // below its lower attachment moves, around (128, 110) in this crop.
    const cut = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="${spec.exclude[1]}" fill="white"/></svg>`))
        .ensureAlpha().raw().toBuffer();
    const bell = Buffer.alloc(original.length), patch = Buffer.from(original), gate = Buffer.from(oldLayer);
    for (let y = 110; y < height; y++) for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 4;
        if (!cut[p + 3]) continue;
        // The inverse of the *approved* foliage alpha retains its exact edge
        // mix and the blue gaps between chain links. Full foliage behind it
        // ensures that closed-state compositing is unchanged at angle zero.
        const alpha = 255 - oldLayer[p + 3];
        original.copy(bell, p, p, p + 3); bell[p + 3] = alpha;
        clean.copy(patch, p, p, p + 3);
        gate[p + 3] = 255;
    }
    const png = bytes => sharp(bytes, { raw: { width, height, channels: 4 } }).png().toBuffer();
    const files = {
        'bell-open-patch.png': await png(patch),
        'bell-foreground.png': await png(bell),
        [`${id}.png`]: await png(gate),
    };
    for (const [file, bytes] of Object.entries(files)) await fs.writeFile(`${output}/${file}`, bytes);
    const locked = await sharp(files['bell-open-patch.png']).composite([
        { input: files[`${id}.png`] }, { input: files['bell-foreground.png'] },
    ]).ensureAlpha().raw().toBuffer();
    const approved = await sharp(`${source}/selected/${id}.png`).ensureAlpha().raw().toBuffer();
    let maximumChannelDifference = 0;
    for (let i = 0; i < approved.length; i++) maximumChannelDifference = Math.max(maximumChannelDifference, Math.abs(locked[i] - approved[i]));
    // libvips compositing may round an antialiased pixel differently by one unit.
    if (maximumChannelDifference > 1) throw new Error(`Bell neutral composition drift: ${maximumChannelDifference}`);
    await sharp(locked, { raw: { width, height, channels: 4 } }).png().toFile('artifacts/underwater-waymarks-v4/bell-closed-neutral.png');
    await sharp(files['bell-open-patch.png']).composite([{ input: files['bell-foreground.png'] }])
        .png().toFile('artifacts/underwater-waymarks-v4/bell-open-neutral.png');
    return { files: Object.keys(files), pivot: { x: 128, y: 110 }, maximumChannelDifference };
}
