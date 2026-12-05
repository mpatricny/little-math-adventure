import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Deterministic production splitting of approved ImageGen artwork. The frame
// and pearls keep their original pixels; a contour mask removes only the
// scenery behind the approved kelp cross. No generated full-screen background
// replaces the game or its editor-controlled layers.
const referenceDirectory = 'docs/design-drafts/playtest-mathoria-padani-voda/voda-v2';
const reference = JSON.parse(await readFile(`${referenceDirectory}/reference.json`, 'utf8'));
if (reference.status !== 'approved-for-implementation' || !reference.authorApproval) {
    throw new Error('The specific underwater v2 references must be approved first');
}
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
for (const file of reference.files) {
    if (sha256(await readFile(`${referenceDirectory}/${file.file}`)) !== file.sha256) {
        throw new Error(`Approved reference changed: ${file.file}`);
    }
}
const out = 'public/assets/ui/underwater-waymarks-v2';
await mkdir(out, { recursive: true });
const manifest = { reference: `${referenceDirectory}/reference.json`, assets: {} };
async function save(name, bytes) {
    const png = await sharp(bytes).png().toBuffer();
    const metadata = await sharp(png).metadata();
    await writeFile(`${out}/${name}.png`, png);
    manifest.assets[name] = { width: metadata.width, height: metadata.height, sha256: sha256(png) };
}
async function states(name, bytes) {
    await save(`${name}-normal`, bytes);
    // Both states share the exact same alpha, pose, crop, canvas and origin.
    await save(`${name}-active`, await sharp(bytes).modulate({ brightness: 1.15 }).toBuffer());
}
const original = 'public/assets/ui/underwater-waymarks-v1/arrow-normal.png';
await states('arrow', await sharp(original)
    .extract({ left: 0, top: 72, width: 104, height: 72 }).png().toBuffer());
await states('pearl', await sharp(original)
    .extract({ left: 35, top: 40, width: 28, height: 28 }).png().toBuffer());

const crossMask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="110" height="145">
    <path fill="white" d="M101 8 C104 28 103 41 93 52 C72 73 41 92 23 111 C13 121 12 132 12 142 L3 142 C0 126 2 114 11 103 C29 84 54 66 78 50 C95 39 100 24 99 10Z"/>
    <path fill="white" d="M3 20 C3 35 13 43 27 52 L76 86 C99 100 108 112 108 140 L99 140 C100 121 89 109 73 102 L19 65 C6 56 1 42 1 32Z"/>
</svg>`);
const cross = await sharp(`${referenceDirectory}/zahrada-zavrena.png`)
    .extract({ left: 785, top: 449, width: 110, height: 145 })
    .composite([{ input: crossMask, blend: 'dest-in' }]).png().toBuffer();
await save('kelp-cross', await sharp(cross)
    .extend({ top: 8, right: 8, bottom: 8, left: 8, background: '#00000000' }).png().toBuffer());

// Two unchanged kelp clumps fill the approved broad aperture without stretching
// the original 300x560 artwork. Foliage and cross remain separate scene layers.
await save('kelp-fill', await sharp({ create: { width: 380, height: 560, channels: 4, background: '#00000000' } })
    .composite([
        { input: 'public/assets/images/underwater/sealed-kelp.webp', left: 0, top: 0 },
        { input: 'public/assets/images/underwater/sealed-kelp.webp', left: 80, top: 0 },
    ]).png().toBuffer());

const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="126" height="120">${body}</svg>`);
const handSource = await sharp(`${referenceDirectory}/zahrada-zavrena.png`)
    .extract({ left: 930, top: 600, width: 126, height: 120 })
    .composite([{ input: svg('<path fill="white" d="M62 6 C91 6 115 24 118 48 C122 70 111 88 95 96 L84 103 L72 107 L62 114 L54 110 L49 107 L41 106 L29 102 C12 94 5 78 5 56 C5 29 30 6 62 6Z"/>'), blend: 'dest-in' }])
    .png().toBuffer();

// Reuse the approved v2 outer rim for every round purpose. The already-generated
// plain enamel supplies only the empty interior beneath each isolated icon.
const enamel = await sharp('docs/design-drafts/playtest-mathoria-padani-voda/voda-v1-vrstvy/frame-generated.png')
    .extract({ left: 400, top: 350, width: 500, height: 500 }).resize(126,126).png().toBuffer();
const center = await sharp(enamel).extract({ left: 0, top: 3, width: 126, height: 120 })
    .composite([{ input: svg('<defs><mask id="center"><ellipse fill="white" cx="62" cy="55" rx="51" ry="44"/><ellipse fill="black" cx="62" cy="101" rx="20" ry="16"/></mask></defs><rect width="126" height="120" fill="white" mask="url(#center)"/>'), blend: 'dest-in' }])
    .png().toBuffer();
const openFrame = await sharp(`${referenceDirectory}/zahrada-otevrena.png`)
    .extract({ left: 930, top: 600, width: 126, height: 120 })
    .composite([{ input: svg('<path fill="white" d="M62 6 C91 6 115 24 118 48 C122 70 111 88 95 96 L84 103 L72 107 L62 114 L54 110 L49 107 L41 106 L29 102 C12 94 5 78 5 56 C5 29 30 6 62 6Z"/>'), blend: 'dest-in' }])
    .png().toBuffer();
const frame = await sharp(openFrame).composite([{ input: center }]).png().toBuffer();
await save('frame', frame);
const handRaw = await sharp(handSource).ensureAlpha().raw().toBuffer();
for (let y = 0; y < 120; y++) for (let x = 0; x < 126; x++) {
    const i = (y * 126 + x) * 4;
    const [r,g,b] = handRaw.subarray(i, i + 3);
    const pearl = ((x - 50) / 15.8) ** 2 + ((y - 69) / 16.8) ** 2 <= 1;
    const hand = x >= 48 && x <= 110 && y >= 20 && y <= 65;
    const rays = x >= 14 && x <= 47 && y >= 26 && y <= 62;
    const warm = r > 90 && r > g * .88 && r > b * .96;
    handRaw[i + 3] = pearl || ((hand || rays) && warm) ? handRaw[i + 3] : 0;
}
const handIcon = await sharp(handRaw, { raw: { width: 126, height: 120, channels: 4 } }).png().toBuffer();
await save('hand-icon', handIcon);
await states('hand', await sharp(frame).composite([{ input: handIcon }]).png().toBuffer());

// Isolate the actual approved replay glyph, including its ivory bevel. Retain
// the largest warm component so peripheral gold rim pixels are not an icon.
const replaySource = await sharp(`${referenceDirectory}/zahrada-otevrena.png`)
    .extract({ left: 955, top: 621, width: 76, height: 70 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const pixels = replaySource.data, candidates = new Set();
for (let i = 0; i < 76 * 70; i++) {
    const [r,g,b] = pixels.subarray(i * 4, i * 4 + 3);
    if (r > 90 && r > g * .88 && r > b * .96) candidates.add(i);
}
let largest = [];
while (candidates.size) {
    const first = candidates.values().next().value, queue = [first];
    candidates.delete(first);
    for (let i = 0; i < queue.length; i++) {
        const x = queue[i] % 76, y = Math.floor(queue[i] / 76);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (x + dx < 0 || x + dx >= 76 || y + dy < 0 || y + dy >= 70) continue;
            const next = (y + dy) * 76 + x + dx;
            if (candidates.delete(next)) queue.push(next);
        }
    }
    if (queue.length > largest.length) largest = queue;
}
const keep = new Set(largest);
for (let i = 0; i < 76 * 70; i++) pixels[i * 4 + 3] = keep.has(i) ? 255 : 0;
const replay = await sharp(pixels, { raw: { width: 76, height: 70, channels: 4 } }).png().toBuffer();
await save('replay-icon', replay);
await states('replay', await sharp(frame).composite([{ input: replay, left: 25, top: 21 }]).png().toBuffer());
for (const name of ['heart','sword']) {
    const icon = await readFile(`public/assets/ui/underwater-waymarks-v1/${name}-icon.png`);
    const metadata = await sharp(icon).metadata();
    await states(name, await sharp(frame).composite([{ input: icon,
        left: Math.round(62 - metadata.width / 2), top: Math.round(55 - metadata.height / 2),
    }]).png().toBuffer());
}

await writeFile(`${out}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
const names = ['arrow-normal', 'pearl-normal', 'kelp-cross', 'kelp-fill', 'hand-normal', 'replay-normal'];
const contact = await Promise.all(names.map(async (name, index) => ({
    input: await sharp(`${out}/${name}.png`).resize({ width: 180, height: 220, fit: 'inside' }).toBuffer(),
    left: index * 220 + 20, top: 20,
})));
await sharp({ create: { width: names.length * 220, height: 260, channels: 4, background: '#133f46' } })
    .composite(contact).png().toFile(`${out}/contact.png`);
console.log(`Prepared ${Object.keys(manifest.assets).length} approved v2 layers in ${out}`);
