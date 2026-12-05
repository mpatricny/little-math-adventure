import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { buildBell } from './build-underwater-bell-v4.mjs';

// Package the approved per-door ImageGen layers without repainting, stretching,
// or re-running the design compositor (which would overwrite the references).
const source = 'docs/design-drafts/playtest-mathoria-padani-voda/voda-v4-detail';
const lightingRefinements = {
    '02-melcina-zvonice': 'docs/design-drafts/playtest-mathoria-padani-voda/voda-v4-shallows-light-v2',
};
const output = 'public/assets/ui/underwater-gates-v4';
const read = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const reference = await read(`${source}/reference.json`);
const design = await read(`${source}/manifest.json`);
if (reference.status !== 'approved-for-implementation' || !reference.authorApproval)
    throw new Error('The specific v4 detail references must be approved first');
await fs.mkdir(output, { recursive: true });
const manifest = { reference: `${source}/reference.json`, gates: [] };
for (const door of design.files) {
    const ref = reference.files.find(file => file.id === door.id);
    let approved = await fs.readFile(`${source}/${ref.file}`);
    if (hash(approved) !== ref.sha256) throw new Error(`Changed reference: ${door.id}`);
    let layer = await fs.readFile(`${source}/selected/${door.id}-layer.png`);
    let referenceSha256 = ref.sha256;
    const refinementSource = lightingRefinements[door.id];
    if (refinementSource) {
        const refinement = await read(`${refinementSource}/reference.json`);
        if (refinement.status !== 'approved-for-implementation' || !refinement.authorApproval)
            throw new Error(`Lighting refinement must be approved: ${door.id}`);
        if (refinement.door !== door.id || refinement.sourceApprovedSha256 !== ref.sha256 ||
            refinement.sourceProductionLayerSha256 !== hash(layer) ||
            ['left', 'top', 'width', 'height'].some(key => refinement.crop[key] !== door.crop[key]))
            throw new Error(`Lighting refinement does not match the original door: ${door.id}`);
        const refinedLayer = await fs.readFile(`${refinementSource}/${refinement.layer}`);
        const refinedReference = await fs.readFile(`${refinementSource}/${refinement.selected}`);
        if (hash(refinedLayer) !== refinement.layerSha256 || hash(refinedReference) !== refinement.selectedSha256)
            throw new Error(`Changed lighting reference: ${door.id}`);
        const oldAlpha = await sharp(layer).ensureAlpha().extractChannel(3).raw().toBuffer();
        const newAlpha = await sharp(refinedLayer).ensureAlpha().extractChannel(3).raw().toBuffer();
        if (!oldAlpha.equals(newAlpha))
            throw new Error(`Lighting refinement changed the doorway silhouette: ${door.id}`);
        layer = refinedLayer;
        approved = refinedReference;
        referenceSha256 = refinement.selectedSha256;
    }
    const original = await sharp(door.source).extract(door.crop).ensureAlpha().png().toBuffer();
    const actual = await sharp(original).composite([{ input: layer }]).raw().toBuffer();
    const expected = await sharp(approved).ensureAlpha().raw().toBuffer();
    if (!actual.equals(expected)) throw new Error(`Layer no longer reproduces approved design: ${door.id}`);
    await fs.writeFile(`${output}/${door.id}.png`, layer);
    manifest.gates.push({ id: door.id, roomId: door.roomId, exitId: door.exitId,
        layout: door.scene, host: door.rule.host.replace('Host', 'KelpHost'),
        texture: `underwater-gate-${door.id}-v4`, crop: door.crop,
        file: `${door.id}.png`, sha256: hash(layer), referenceSha256,
        ...(refinementSource ? { reference: `${refinementSource}/reference.json` } : {}) });
}
manifest.bell = await buildBell(source, output);
manifest.bell.assets = await Promise.all(manifest.bell.files.map(async file => ({ file, sha256: hash(await fs.readFile(`${output}/${file}`)) })));
for (const gate of manifest.gates) gate.sha256 = hash(await fs.readFile(`${output}/${gate.file}`));
await fs.writeFile(`${output}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
console.log(`Packaged ${manifest.gates.length} approved gates; bell neutral maximum channel rounding difference: ${manifest.bell.maximumChannelDifference}.`);
