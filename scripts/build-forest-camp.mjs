// Offline only. Sample the approved depth/normal shader once. No shader compile, canvas
// readback or full-resolution normal upload is needed on a child's device.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../', import.meta.url));
const draft = root + 'docs/design-drafts/forest-camp-v2/';
const output = root + 'public/assets/images/backgrounds/forest-camp/';
const meta = JSON.parse(await fs.readFile(draft + 'vrstvy.json', 'utf8'));
const src = id => draft + 'vrstvy/' + id + '.webp';
const dest = id => output + id + '.webp';
const names = ['distance', 'trees', 'ground', 'ferns', 'mushrooms', 'runes', 'tent', 'mat', 'stones', 'tripod', 'pot'];
const inputs = {};
for (const id of [...meta.layers.map(l => l.id), 'normaly', 'odraz', 'povrch', 'zavrena', 'otevrena']) {
    inputs[id] = 'data:image/webp;base64,' + (await fs.readFile(src(id))).toString('base64');
}

await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--mute-audio'] });
try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addScriptTag({ content: await fs.readFile(draft + 'krajina.js', 'utf8') });
    const shader = await fs.readFile(draft + 'svetlo.glsl', 'utf8');
    await page.evaluate(async ({ inputs, meta, shader }) => {
        const images = {};
        for (const [id, src] of Object.entries(inputs)) {
            const image = new Image();
            image.src = src;
            await image.decode();
            images[id] = image;
        }
        const empty = sheet(2, 2);
        const pot = meta.layers.find(l => l.mode === 'pot');
        const cumulative = sheet();
        // Keep soft coverage and contact shadows. Invert source-over for each successive
        // lighting pass, so turning a layer off really reveals the clean art underneath.
        window.extract = index => {
            const l = meta.layers[index];
            const layers = meta.layers.filter((layer, i) => layer === pot || i <= index);
            const light = createLight(l === pot ? images : { ...images, kotlik: empty }, { ...meta, layers }, shader);
            if (light.engine !== 'WebGL') throw new Error('The offline lighting pass requires WebGL.');
            const stage = sheet();
            const render = stage.getContext('2d', { willReadFrequently: true });
            const accum = cumulative.getContext('2d', { willReadFrequently: true });
            render.drawImage(light.draw({ fire: 0, t: 0, frozen: true }), 0, 0);
            const result = render.getImageData(0, 0, W, H);
            const under = accum.getImageData(0, 0, W, H).data;
            const out = result.data;
            accum.drawImage(stage, 0, 0);
            light.dispose();
            render.clearRect(0, 0, W, H);
            if (l === pot) render.drawImage(images.kotlik, l.x, l.y, l.width, l.height);
            else render.drawImage(buildPlate(images, meta, new Set([l.id])), 0, 0, W, H);
            const mask = render.getImageData(0, 0, W, H).data;
            if (index > 0) for (let i = 0; i < out.length; i += 4) {
                let a = mask[i + 3] / 255;
                for (let c = i; c < i + 3; c++) {
                    if (out[c] > under[c]) a = Math.max(a, (out[c] - under[c]) / (255 - under[c]));
                    if (out[c] < under[c]) a = Math.max(a, 1 - out[c] / under[c]);
                }
                for (let c = i; c < i + 3; c++) out[c] = a ? under[c] + (out[c] - under[c]) / a : 0;
                out[i + 3] = 255 * a;
            }
            render.putImageData(result, 0, 0);
            return stage.toDataURL().split(',')[1];
        };
        window.chest = ({ id, lit }) => {
            const image = images[id];
            const canvas = sheet(image.width, image.height);
            const g = canvas.getContext('2d');
            g.drawImage(image, 0, 0);
            g.globalCompositeOperation = 'source-atop';
            const gradient = g.createLinearGradient(0, 0, image.width, 0);
            gradient.addColorStop(0, lit ? 'rgba(255,166,67,.31)' : 'rgba(15,35,60,.47)');
            gradient.addColorStop(.58, lit ? 'rgba(9,24,49,.16)' : 'rgba(9,24,49,.50)');
            gradient.addColorStop(1, lit ? 'rgba(7,23,56,.30)' : 'rgba(7,23,56,.51)');
            g.fillStyle = gradient;
            g.fillRect(0, 0, image.width, image.height);
            return canvas.toDataURL().split(',')[1];
        };
    }, { inputs, meta, shader });

    for (const [index, name] of names.entries()) {
        const pixels = Buffer.from(await page.evaluate(i => window.extract(i), index), 'base64');
        const layer = meta.layers[index];
        // Crops include the soft contact shadows cast just beyond the object.
        const margin = index >= 6 && index < 10 ? 42 : 0;
        const left = Math.max(0, Math.floor(layer.x - margin));
        const top = Math.max(0, Math.floor(layer.y - margin));
        const width = Math.min(1280, Math.ceil(layer.x + layer.width + margin)) - left;
        const height = Math.min(720, Math.ceil(layer.y + layer.height + margin)) - top;
        await sharp(pixels).extract({ left, top, width, height }).webp({ quality: 94, smartSubsample: true }).toFile(dest(name));
        console.log(name, left + width / 2, top + height / 2, width, height);
    }
    for (const [name, id, lit] of [['chest-cold', 'zavrena', false], ['chest', 'zavrena', true], ['open', 'otevrena', true]]) {
        const pixels = Buffer.from(await page.evaluate(q => window.chest(q), { id, lit }), 'base64');
        await sharp(pixels).webp({ quality: 95, smartSubsample: true }).toFile(dest(name));
    }
} finally {
    await browser.close();
}

// Light-only passes can be blended independently above the geometry. The authoring
// samples correspond to two different positions as well as two different powers.
const raw = id => sharp(src(id)).removeAlpha().raw().toBuffer();
const cold = await raw('zhasnuto');
for (const [name, id] of [['light-left', 'slabe'], ['light-right', 'silne']]) {
    const pixels = await raw(id);
    for (let i = 0; i < pixels.length; i++) pixels[i] = Math.max(0, pixels[i] - cold[i]);
    await sharp(pixels, { raw: { width: 1280, height: 720, channels: 3 } })
        .resize(960, 540).webp({ quality: 92, smartSubsample: true }).toFile(dest(name));
}

for (const [id, name] of Object.entries({
    lem: 'seam', plameny: 'hearth', mesto: 'town', bod: 'pin', ruka: 'hand',
    mesec: 'purse', srdce: 'heart', check: 'check', fox: 'fox',
})) await fs.copyFile(src(id), dest(name));

// Small shared soft sprite for shafts, embers, steam and the contact shadows.
const size = 96;
const halo = Buffer.alloc(size * size * 4, 255);
for (let i = 0; i < size * size; ++i) {
    const r = Math.min(1, Math.hypot(i % size - 47.5, Math.floor(i / size) - 47.5) / 47.5);
    halo[i * 4 + 3] = Math.round(255 * (1 - r) ** 2 * (1 + 1.65 * r));
}
await sharp(halo, { raw: { width: size, height: size, channels: 4 } }).webp({ lossless: true }).toFile(dest('halo'));
