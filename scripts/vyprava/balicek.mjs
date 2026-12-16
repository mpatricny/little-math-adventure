// Narrow, self-contained LAN release. Only approved player assets and the
// runtime enter the package. Profile data, recordings and review tools stay out.
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {readFile,mkdir,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import sharp from 'sharp';
import {draft,root} from './engine.mjs';
import {album} from '../../docs/design-drafts/silverpond-passage-v4/pribeh/album.js';
import {isolateBook} from '../../docs/design-drafts/silverpond-passage-v4/patro/oddeleni.mjs';

// The running process continues serving its previous, immutable directory.
const editions=resolve(root,'.local-saves/vyprava/vydani');
await mkdir(editions,{recursive:true});
const out=await mkdtemp(join(editions,'.build-'));
const boards=join(out,'revize/boj');
const enc='utf8', digest=b=>createHash('sha256').update(b).digest('hex');
await mkdir(boards,{recursive:true});
{
 for(const task of ['balicek','balicek-mesto','balicek-ritual']){
  execFileSync(process.execPath,['revize/boj/'+task+'.mjs'],{cwd:draft,stdio:'inherit',env:{...process.env,KAMENOHRAD_STUDIE:boards,KAMENOHRAD_SHARED:'1'}});
 }
}
const files=new Map();
async function save(name,bytes){
 const path=join(out,name);
 await mkdir(resolve(path,'..'),{recursive:true});
 await writeFile(path+'.next',bytes);
 await rename(path+'.next',path);
 files.set(name,digest(bytes));
}
async function copy(name){
 if(!files.has(name))await save(name,await readFile(join(draft,name)));
}
// Ambient music is streamed separately from the short spoken lines.
for(const {file} of Object.values(album)){
 if(!/^pribeh\/zvuk\/hora-[a-f0-9]{16}\.mp3$/.test(file))throw Error('Neplatná hudba');
 await copy(file);
}
const source=await readFile(join(draft,'scenar/.web/page.html'),enc);
const begin='window.scenario=';
const data=JSON.parse(source.slice(source.indexOf(begin)+begin.length,source.indexOf(';"use strict";(()=>',source.indexOf(begin))));
const css=source.match(/<style>([\s\S]*?)<\/style>/)[1];
for(const item of Object.values(data.art)){
 const [name]=item.data.split('?');
 if(!/^(?:pribeh\/(?:zabery|zaznamy)|scenar\/\.web)\/[\w-]+\.webp$/.test(name))throw Error('art '+name.slice(0,88));
 const bytes=await readFile(join(draft,name));
 const path='scenar/.web/'+digest(bytes).slice(0,24)+'.webp';
 if(!files.has(path))await save(path,bytes);
 item.data=path;
}
delete data.mini;
const guildCover=await sharp(join(draft,'revize/varianty/cech/cech-C.jpg')).resize(1280,720,{fit:'cover'}).webp({quality:82}).toBuffer();
data.guildCover='scenar/.web/'+digest(guildCover).slice(0,24)+'.webp';
await save(data.guildCover,guildCover);
for(const item of Object.values(data.dialogue)){
 const name=item.file.split('?')[0];
 if(!/^(?:pribeh\/zvuk|scenar\/\.web)\/[\w.-]+\.mp3$/.test(name))throw Error('voice '+name.slice(0,72));
 await copy(name);
}
const code=await build({absWorkingDir:draft,entryPoints:['vyprava/mesto.js'],plugins:[isolateBook],write:false,bundle:true,format:'iife',charset:'utf8',target:'es2022',minify:true,define:{'import.meta.env':'{}'}});
const js='window.scenario='+JSON.stringify(data)+';'+code.outputFiles[0].text;
await save('Scenar.html',`<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kamenohrad</title><link rel="preload" as="image" href="${data.guildCover}"><style>${css}
#modal[open]{margin:0;border:0;padding:0;max-width:none;max-height:none;width:100%;height:100%}
.labToolbar,.labFooter{display:none!important}</style></head>
<body><dialog id="modal"><div id="content"></div></dialog>
<script>const place=new URL(location.href);place.searchParams.set('interier','dilny');history.replaceState(null,'',place);</script>
<script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`);
for(const name of ['Vyprava.html','Odpluti.html','Cesta.html','Vystup.html','Most-v3.html','dvojice/Satna.html',
 'vyprava/hra.js','vyprava/satna.css','vyprava/satna.js','vyprava/mereni.js','vyprava/rodina.js',
 'revize/boj/index.html','revize/boj/mesto.html','revize/boj/ritual.html'])await copy(name);
for(const name of ['hra.js','mesto.js','ritual.js']){
 const bytes=await readFile(join(boards,name));
 files.set('revize/boj/'+name,digest(bytes));
 const packs=bytes.toString().match(/(?:obraz|misto)-[a-f0-9]{14}\.js/g)??[];
 for(const item of new Set(packs))files.set('revize/boj/'+item,digest(await readFile(join(boards,item))));
}
for(const name of ['dul/zvonice-schody','vstupy/zbrojnice-zakazky','dul/preklad-rovny','dul/chodba-boj','dul/preklad-boj','dul/stola-boj','dul/kralovna-boj','dul/kralovna-kruh','koleje/model/vozik',
 ...['zvonice','openCar','grille','basket','worker','queenWorker','pulley','bell','slate','brzda-pred','brzda-po'].map(k=>'dul/'+k),
 ...['cech','zbrojnice','kovarna-pred','kovarna-po'].map(k=>'vstupy/'+k),...Array.from({length:9},(_,i)=>'tezba/c/kamen-'+i)])
 await copy('revize/varianty/'+name+'.webp');
await copy('revize/varianty/vstupy/stanice.jpg');
// Check links even in the documents assembled by other build scripts.
for(const name of files.keys())if(name.endsWith('.html')||name.startsWith('vyprava/')){
 const text=await readFile(join(out,name),'utf8');
 for(const [path] of text.matchAll(/(?:pribeh|revize|scenar|vyprava)\/[\w./-]+\.(?:mp3|webp|jpg|js|css)\b/g)){
  if(!files.has(path)&&!(name==='Scenar.html'&&path==='revize/varianty/cech/cech-C.jpg'&&files.has(data.guildCover)))throw Error(name+' odkazuje na chybějící '+path);
 }
}
const manifest=Object.fromEntries([...files].sort(([a],[b])=>a.localeCompare(b)));
const version=digest(JSON.stringify(manifest)).slice(0,16);
await writeFile(join(out,'manifest.next'),JSON.stringify({version,files:manifest}));
await rename(join(out,'manifest.next'),join(out,'manifest.json'));
const target=join(editions,version);
try{await rename(out,target)}catch(e){
 if(!['ENOTEMPTY','EEXIST'].includes(e.code))throw e;
 const prev=await readFile(join(target,'manifest.json'),'utf8');
 if(prev!==JSON.stringify({version,files:manifest}))throw Error('Nepodařilo se ověřit starší balíček');
 for(const [file,hash] of files)if(digest(await readFile(join(target,file)))!==hash)throw Error('Poškozené vydání '+version);
 await rm(out,{recursive:true});
}
console.log('Kamenohrad',version,'souborů',files.size);
