// Copy the approved WebP layers byte for byte. Run this only when approving
// gallery artwork. Ordinary builds read exclusively from src/ui/paths.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import sharp from 'sharp';

const gallery = new URL('../docs/design-drafts/zachraneni-v1/', import.meta.url);
const runtime = new URL('../src/ui/paths/', import.meta.url);
const check = process.argv.includes('--check');
const get = async name => {
    const raw = (await readFile(new URL(name, gallery), 'utf8')).trim();
    return JSON.parse(raw.slice(raw.indexOf('=') + 1, -1));
};
const emit = async (path, bytes) => {
    const file = new URL(path, runtime);
    if (check) assert.ok((await readFile(file)).equals(bytes), 'Outdated rescue art: ' + path);
    else await writeFile(file, bytes);
};

for (const [region, file] of [['mine', 'F03-0'], ['mountain', 'M04-0']]) {
    const mural = await readFile(new URL('../dve-cesty-v3/media/' + file + '.webp', gallery));
    await emit('art/' + region + '-mural.webp', mural);
}
const galleryItems = await get('soupis.js');
const portraits = galleryItems.filter(item => !item.ids).map(({ id, keys, rest, motion }) => ({ id, keys, rest, motion }));
const groups = {};
for (const { id, keys } of portraits) {
    for (const key of keys) (groups[key] ??= []).push(id);
}
for (const [key, ids] of Object.entries(groups)) {
    if (ids.length === 1) continue;
    // Preserve the approved left-to-right order in rooms with different actors.
    const group = galleryItems.find(item => item.ids?.length === ids.length && ids.every(id => item.ids.includes(id)));
    assert.ok(group, 'Missing group: ' + key);
    groups[key] = group.ids;
}
if (!check) await mkdir(new URL('art/rescue/', runtime), { recursive: true });
let total = 0;
for (const { id } of portraits) {
    const layer = await get('vrstvy/tvor-' + id + '.js');
    let shape;
    for (const name of ['a0', 'n0', 'a1', 'n1']) {
        const prefix = 'data:image/webp;base64,';
        assert.ok(layer[name].startsWith(prefix));
        const bytes = Buffer.from(layer[name].slice(prefix.length), 'base64');
        const { format, width, height, hasAlpha } = await sharp(bytes).metadata();
        assert.equal(format, 'webp');
        assert.ok(width && height && (!name.startsWith('a') || hasAlpha));
        shape ??= [width, height];
        assert.deepEqual([width, height], shape);
        await emit('art/rescue/' + id + '-' + name + '.webp', bytes);
        total += bytes.length;
    }
}
const styles = Object.fromEntries(portraits.map(({ id, motion, rest }) => [id, { motion, rest }]));
const rows = object => Object.entries(object).map(([key, value]) => '    ' + JSON.stringify(key) + ': ' + JSON.stringify(value)).join(',\n');
await emit('rescues.json', Buffer.from('{\n  "groups": {\n' + rows(groups) + '\n  },\n  "styles": {\n' + rows(styles) + '\n  }\n}\n'));
console.log(portraits.length, 'portraits,', Object.keys(groups).length, 'keys,', total, 'bytes');
