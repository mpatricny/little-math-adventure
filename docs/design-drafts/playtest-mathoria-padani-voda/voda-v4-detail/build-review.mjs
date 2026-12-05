import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
const dir = fileURLToPath(new URL('.', import.meta.url));
const manifest = JSON.parse(await fs.readFile(dir + 'manifest.json', 'utf8'));
const audit = JSON.parse(await fs.readFile(dir + 'geometry-audit.json', 'utf8'));
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const label = (title, width = 640, height = 28) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#15333b"/><text x="10" y="19" font-size="15" font-family="Arial" fill="white">${esc(title)}</text></svg>`);
const thumb = async (file, width, height) => sharp(dir + file).resize(width, height, { fit: 'contain', background: '#10282f' }).png().toBuffer();
const all = [];
for (let page = 0; page < 2; page++) {
    const layers = [];
    for (const [j, f] of manifest.files.slice(page * 6, page * 6 + 6).entries()) {
        const x = (j % 2) * 640, y = Math.floor(j / 2) * 464;
        layers.push({ input: label(f.title + ' · původní / návrh'), left: x, top: y });
        layers.push({ input: await thumb(f.input, 316, 428), left: x, top: y + 28 });
        layers.push({ input: await thumb(`selected/${f.id}.png`, 316, 428), left: x + 324, top: y + 28 });
    }
    await sharp({ create: { width: 1280, height: 1392, channels: 3, background: '#10282f' } }).composite(layers).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toFile(dir + `porovnani-${page + 1}.jpg`);
}
for (const [i, f] of manifest.files.entries()) {
    const x = (i % 4) * 320, y = Math.floor(i / 4) * 400;
    all.push({ input: await thumb(`selected/${f.id}.png`, 320, 372), left: x, top: y });
    all.push({ input: label(f.title, 320), left: x, top: y + 372 });
}
await sharp({ create: { width: 1280, height: 1200, channels: 3, background: '#10282f' } }).composite(all).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toFile(dir + 'prehled-detailu.jpg');
// Review artifact, not player-facing game UI. Hover/touch the button to blink
// between the exact original crop and the geometry-preserving design composite.
await fs.writeFile(dir + 'index.html', `<!doctype html><meta charset="utf-8"><title>Vodní dveře — detailní návrhy</title><style>body{background:#10282f;color:white;font:18px Arial;margin:24px}main{max-width:1280px;margin:auto}section{margin-bottom:38px}a{color:#c1eff1}.pair{display:flex;gap:12px;align-items:flex-start}.pair figure{flex:1;margin:0}img{display:block;width:100%;height:auto;max-height:700px;object-fit:contain;background:#10282f}figcaption{padding:10px 0}button{padding:10px 16px;font:inherit;cursor:pointer;margin:8px 0;background:#214852;color:white;border:1px solid #9dbbb9}</style><main><h1>12 zamykatelných průchodů — detailní návrhy</h1><p>Původní herní pozadí a lokální ImageGen výplně. Schválená návrhová reference; implementaci a runtime kontrolu popisuje review v4. <a href="README.md">Rozsah a prompty</a></p>${manifest.files.map(f => `<section><h2>${esc(f.title)}</h2><div class="pair"><figure><img src="${f.input}" alt="Původní otevřený průchod"><figcaption>Původní výřez</figcaption></figure><figure><img class="candidate" src="selected/${f.id}.png" data-before="${f.input}" data-after="selected/${f.id}.png" alt="Návrh uzavření"><figcaption>Řasy v původním otvoru</figcaption><button type="button">Podržet pro původní výřez</button></figure></div></section>`).join('')}</main><script>document.querySelectorAll('button').forEach(button=>{const img=button.parentElement.querySelector('.candidate');const restore=()=>{img.src=img.dataset.after};button.addEventListener('pointerdown',e=>{button.setPointerCapture(e.pointerId);img.src=img.dataset.before});button.addEventListener('pointerup',restore);button.addEventListener('pointercancel',restore);button.addEventListener('lostpointercapture',restore);button.addEventListener('blur',restore);});</script>`);
const reference = {
    version: 'voda-v4-detail-r1', date: '2026-12-02', status: 'draft-awaiting-detail-review', authorApproval: null,
    acceptedStyle: '../voda-v3/reference.json', productionChanges: false,
    composition: 'ImageGen detail painting clipped to original aperture; immutable original crop outside and in foreground. Not a substituted runtime screenshot.',
    files: audit.doors.map(d => ({ id: d.id, file: d.selected, sha256: d.selectedSha256, raw: d.raw, input: d.input, mask: 'apertures.json', changedOutsideAperture: d.changedOutsideAperture })),
};
const existingReference = await fs.readFile(dir + 'reference.json', 'utf8').then(JSON.parse).catch(() => null);
if (existingReference?.authorApproval) {
    if (JSON.stringify(existingReference.files) !== JSON.stringify(reference.files))
        throw new Error('Approved reference changed; create a new design version.');
} else await fs.writeFile(dir + 'reference.json', JSON.stringify(reference, null, 2) + '\n');
manifest.status = existingReference?.authorApproval ? existingReference.status : 'draft-awaiting-detail-review';
await fs.writeFile(dir + 'manifest.json', JSON.stringify(manifest, null, 2) + '\n');
console.log('Two matched comparison pages, 12-door contact and blink gallery ready.');
