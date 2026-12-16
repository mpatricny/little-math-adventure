// The original atelier loads an entire map. Only ship the production den,
// altar, portraits, keypad and the two occupants of these review rooms.
import {readFile} from 'node:fs/promises';
import {file,root,data,isolatedBundle,publish} from './izolace.mjs';
import {noDrops} from './ritual-moduly.mjs';

const readJSON=async path=>JSON.parse(await readFile(path,'utf8'));
const manifest=await readJSON(root+'src/data/pythia-art.json');
const art={};
async function include(key,path){
 const bytes=await readFile(path);
 art[key]='data:image/'+(path.endsWith('.png')?'png':'webp')+';base64,'+bytes.toString('base64');
}
for(const key of Object.keys(manifest).filter(key=>/^(den-|pad-)|^(atlas|hero|heroine)$/.test(key)))
 await include(key,root+'public/assets/ui/pythia/'+manifest[key]);
for(const [id,path] of [['visitor','soucastky/sage.webp'],['BX','soucastky/queenWorker.webp'],['P06','art/mlade-ciste.png']])
 await include(id,file('../../pribeh/'+path));

await include('circle',file('../varianty/dul/kralovna-kruh.webp'));
await include('mother',file('../varianty/dul/queenWorker.webp'));
const {elements,rooms}=await readJSON(file('../../patro/scenes.json'));
const foyer=Object.fromEntries(['P06','BX'].map(id=>[id,rooms[id].path]));
const scene=(await data('scenes')).scenes.PythiaAtelier;
const local={art,foyer,hive:elements.find(e=>e.id==='hiveRitual'),visitor:elements.find(e=>e.id==='ritualVisitor'),scene:scene.elements,
 css:await readFile(root+'src/ui/pythia/atelier.css','utf8')};
if(!local.visitor||Object.values(foyer).some(path=>!path))throw Error('Chybí kotva scény.');
const adapter={name:'training-ritual',setup(b){
 b.onResolve({filter:/light\.glsl\?raw$/},()=>({path:root+'src/ui/pythia/light.glsl'}));
 b.onLoad({filter:/light\.glsl$/},async({path})=>({contents:await readFile(path,'utf8'),loader:'text'}));
 // Keep the entire production renderer and its authored layers. Its seven
 // pet-specific highlights/sprites are replaced by the two local residents.
 b.onResolve({filter:/^\.\/habitat$/},({importer})=>importer.endsWith('/ui/pythia/RitualRoom.ts')?{path:file('obyvatele.js')}:undefined);
}};
const bundle=await isolatedBundle('ritual-vstup.js',[
 'ui/pythia/RitualRoom','ui/pythia/WorkshopVisit','ui/pythia/WorkshopLayout',
 'ui/pythia/inlay','ui/pythia/scenery','ui/pythia/number-pad',
 'systems/puzzles/NumberWeb','systems/puzzles/NumberWebSession'
],[adapter,noDrops]);
const content='globalThis.__training='+JSON.stringify(local)+';\n'+bundle;
await publish('ritual.js',content);
console.log('Rituál BX + P06 · '+Math.ceil(content.length/1024)+' KiB');
