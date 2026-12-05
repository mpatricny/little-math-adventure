import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import sharp from 'sharp';

// Draft only. Reuse the production alpha exactly; no layout or production edits.
const dir = path.dirname(fileURLToPath(import.meta.url));
const existingReference = await fs.readFile(path.join(dir, 'reference.json'), 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
});
if (existingReference?.authorApproval) throw new Error('Approved reference is immutable. Create a new design version instead.');
const root = path.resolve(dir, '../../../..');
const prior = path.resolve(dir, '../voda-v4-detail');
const id = '02-melcina-zvonice';
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const meta = JSON.parse(await fs.readFile(path.join(dir, 'PROMPT.json'), 'utf8'));
const previous = await fs.readFile(path.join(prior, 'selected', id + '.png'));
const layerBefore = await fs.readFile(path.join(root, 'public/assets/ui/underwater-gates-v4', id + '.png'));
const source = await fs.readFile(path.join(prior, 'inputs', id + '.png'));
await fs.copyFile(meta.generatedSource, path.join(dir, 'imagegen.png'));
const size = { width:288, height:320 };
const generatedMetadata = await sharp(meta.generatedSource).metadata();
const aspectDrift = Math.abs((generatedMetadata.width / generatedMetadata.height) / (size.width / size.height) - 1);
if (aspectDrift > .01) throw new Error('Generated framing changed');
const paint = await sharp(meta.generatedSource).resize(size.width,size.height,{fit:'cover'}).ensureAlpha().raw().toBuffer();
const oldLayer = await sharp(layerBefore).ensureAlpha().raw().toBuffer();
for(let p=0;p<size.width*size.height;p++) paint[p*4+3]=oldLayer[p*4+3];
const layer = await sharp(paint,{raw:{...size,channels:4}}).png().toBuffer();
const reference = await sharp(source).ensureAlpha().composite([{input:layer}]).png().toBuffer();
await fs.writeFile(path.join(dir,id+'-layer.png'),layer);
await fs.writeFile(path.join(dir,id+'.png'),reference);
const original = await sharp(source).ensureAlpha().raw().toBuffer();
const final = await sharp(reference).ensureAlpha().raw().toBuffer();
let changedOutside=0,alphaDifferences=0;
for(let p=0;p<size.width*size.height;p++){
 if(paint[p*4+3]!==oldLayer[p*4+3])alphaDifferences++;
 if(!oldLayer[p*4+3] && [0,1,2,3].some(c=>final[p*4+c]!==original[p*4+c]))changedOutside++;
}
if(changedOutside || alphaDifferences)throw new Error('Geometry changed');
const background=path.join(root,'public/assets/images/underwater/shallows.webp');
for(const [name,input] of [['before',previous],['candidate',reference]]){
 await sharp(background).composite([{input,left:832,top:200}]).png().toFile(path.join(dir,name+'-scene.png'));
}
await sharp({create:{width:592,height:320,channels:4,background:'#062d35'}})
 .composite([{input:previous,left:0,top:0},{input:reference,left:304,top:0}]).png().toFile(path.join(dir,'detail-before-after.png'));
await fs.writeFile(path.join(dir,'reference.json'),JSON.stringify({
 version:'voda-v4-shallows-light-v2',status:'draft-awaiting-author-approval',productionChanged:false,
 date:'2026-12-02',door:id,room:'sp_shallows',exit:'bell',
 sourceApprovedReference:'../voda-v4-detail/selected/'+id+'.png',sourceApprovedSha256:sha(previous),
 sourceProductionLayerSha256:sha(layerBefore),
 generated:'imagegen.png',generatedSha256:sha(await fs.readFile(meta.generatedSource)),
 selected:id+'.png',selectedSha256:sha(reference),layer:id+'-layer.png',layerSha256:sha(layer),
 crop:{left:832,top:200,...size},changedOutsideAperture:changedOutside,alphaDifferences,
 generatedAspectDrift:aspectDrift,method:'ImageGen lighting edit, uniform resize, unchanged production alpha, original background outside aperture',
 runtimeAcceptance:'pending',authorApproval:null
 },null,2)+'\n');
console.log(JSON.stringify({changedOutside,alphaDifferences,aspectDrift,reference:path.join(dir,id+'.png')}));
