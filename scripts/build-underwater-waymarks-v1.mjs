import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Production splitting/composition only: artwork comes from the approved
// ImageGen reference and its saved extraction calls, never drawn substitutes.
const source = 'docs/design-drafts/playtest-mathoria-padani-voda/';
const layers = `${source}voda-v1-vrstvy/`;
const out = 'public/assets/ui/underwater-waymarks-v1/';
await mkdir(out, { recursive: true });
const manifest = { reference: `${source}voda-v1.png`, assets: {} };
const mask = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
async function save(name, data) {
    const png = await sharp(data).png().toBuffer();
    const m = await sharp(png).metadata();
    await writeFile(`${out}${name}.png`, png);
    manifest.assets[name] = { width: m.width, height: m.height, sha256: createHash('sha256').update(png).digest('hex') };
    return png;
}
async function states(name, normal) {
    await save(`${name}-normal`, normal);
    // Same pixels, alpha, pose and crop. No generated state-to-state drift.
    await save(`${name}-active`, await sharp(normal).modulate({ brightness: 1.15 }).toBuffer());
}
const hand = await sharp(`${source}voda-v1.png`)
    .extract({ left: 733, top: 554, width: 126, height: 112 })
    .composite([{ input: mask(126, 112, '<path fill="white" d="M61 8 C91 8 116 30 116 56 C116 82 96 99 74 103 L70 106 L61 109 L53 105 C26 103 6 82 6 56 C6 30 30 8 61 8Z"/>'), blend: 'dest-in' }])
    .png().toBuffer();
await states('hand', hand);
const arrow = await sharp(`${source}voda-v1.png`)
    .extract({ left: 169, top: 620, width: 104, height: 144 })
    .composite([{ input: mask(104, 144, '<ellipse fill="white" cx="52" cy="104" rx="46" ry="29"/><path fill="white" d="M26 122 Q52 132 79 122 L75 131 L59 135 L54 140 L47 136 L31 131Z"/><circle fill="white" cx="35" cy="15" r="4.2"/><circle fill="white" cx="44.5" cy="30" r="5.8"/><circle fill="white" cx="48.5" cy="54" r="8.4"/>'), blend: 'dest-in' }])
    .png().toBuffer();
await states('arrow', arrow);

// The approved garden shell includes its pearl; do not overlay a second pearl.
await save('garden-shell', await sharp(`${source}voda-v1.png`)
    .extract({ left: 711, top: 657, width: 176, height: 80 })
    .composite([{ input: mask(176, 80, '<path fill="white" d="M9 26 L16 20 L15 16 L24 11 L29 8 L41 7 L48 2 L62 2 L69 5 L79 4 L88 7 L99 4 L110 5 L117 3 L130 5 L140 8 L144 12 L155 14 L158 19 L166 23 L169 31 L165 37 L157 42 L151 48 L144 51 L142 58 L135 61 L130 69 L115 72 L102 75 L85 78 L72 74 L58 74 L42 69 L35 61 L30 58 L27 50 L20 46 L16 39 L10 35Z"/>'), blend: 'dest-in' }])
    .png().toBuffer());

// Reuse the exact approved rim and bottom pearl for every round purpose.
// The model supplied only the clean enamel center needed beneath new icons.
const enamel = await sharp(`${layers}frame-generated.png`)
    .extract({ left: 400, top: 350, width: 500, height: 500 })
    .resize({ width: 126 }).png().toBuffer();
const center = await sharp(enamel).extract({ left: 0, top: 7, width: 126, height: 112 })
    .composite([{ input: mask(126, 112,
        '<defs><mask id="inner"><ellipse fill="white" cx="61" cy="55" rx="49" ry="42"/><circle fill="black" cx="61" cy="98" r="13"/></mask></defs><rect width="126" height="112" fill="white" mask="url(#inner)"/>'), blend: 'dest-in' }])
    .png().toBuffer();
const canonical = await sharp(hand).composite([{ input: center }]).png().toBuffer();
await save('frame', canonical);
for (const [name, file, size] of [
    ['replay', `${layers}replay-generated-pair.png`, 56],
    ['heart', `${layers}heart-generated-pair.png`, 58],
    ['sword', 'public/assets/ui/combat-status-v3/sword.webp', 65],
]) {
    let icon = sharp(file);
    if (name !== 'sword') {
        const info = await icon.metadata();
        icon = sharp(await icon.extract({ left: 0, top: 0, width: Math.floor(info.width/2), height: info.height }).png().toBuffer());
    }
    const pixels = await icon.trim({ threshold: 10 }).resize({ width: size, height: size, fit: 'inside' }).png().toBuffer();
    const info = await sharp(pixels).metadata();
    await save(`${name}-icon`, pixels);
    const normal = await sharp(canonical).composite([{ input: pixels,
        left: Math.round((126-info.width)/2), top: Math.round((102-info.height)/2) }]).png().toBuffer();
    await states(name, normal);
}
// The extracted ImageGen takes changed the kelp contours. Keep them as source
// history only; final barriers preserve the approved image's actual pixels.
await save('kelp', await sharp(`${source}voda-v1.png`)
    .extract({ left: 1377, top: 537, width: 134, height: 180 })
    .composite([{ input: mask(134, 180,
        '<path fill="white" d="M119 0 C109 18 86 31 60 52 C37 72 18 88 11 111 C6 125 10 141 15 148 L20 145 C20 125 27 108 41 96 L93 51 C110 38 121 30 128 16 L128 0Z"/>'+
        '<path fill="white" d="M11 0 C15 17 30 31 55 51 L47 64 C30 51 19 42 12 32 C8 22 7 11 11 0Z"/>'+
        '<path fill="white" d="M65 65 L99 91 C115 105 122 121 125 131 L120 134 L116 142 L113 139 C108 124 101 111 85 100 L51 77Z"/>'), blend: 'dest-in' }])
    .png().toBuffer().then(data => sharp(data).extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#00000000' }).png().toBuffer()));
await save('kelp-shrine', await sharp(`${source}voda-v1.png`)
    .extract({ left: 742, top: 485, width: 100, height: 92 })
    .composite([{ input: mask(100, 92,
        '<defs><clipPath id="gate"><rect width="100" height="77"/></clipPath></defs><g clip-path="url(#gate)">'+
        '<path fill="white" d="M89 19 L94 24 C83 36 67 47 50 60 C32 73 19 85 15 92 L8 92 C13 75 30 59 47 46 C65 32 78 26 89 19Z"/>'+
        '<path fill="white" d="M14 20 C23 29 35 36 49 47 L43 55 C30 49 18 39 10 29Z"/>'+
        '<path fill="white" d="M58 56 C73 66 85 74 93 90 L87 92 C74 79 64 74 48 63Z"/></g>'), blend: 'dest-in' }])
    .png().toBuffer().then(data => sharp(data).extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#00000000' }).png().toBuffer()));
await writeFile(`${out}manifest.json`, JSON.stringify(manifest, null, 2)+'\n');
const cells = Object.keys(manifest.assets).filter(n=>n.endsWith('-normal')||n==='kelp');
await sharp({ create: { width: 160*cells.length, height: 170, channels: 4, background: '#233b44' } })
    .composite(await Promise.all(cells.map(async(name, i)=>({input:await sharp(`${out}${name}.png`).resize({width:126,height:144,fit:'inside'}).toBuffer(),left:i*160+17,top:13}))))
    .png().toFile(`${layers}production-contact-sheet.png`);
console.log(`Prepared ${Object.keys(manifest.assets).length} image layers in ${out}`);
