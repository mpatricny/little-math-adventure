// Authoring only. Freeze the reviewed scenery/audio in Git as data, separate
// from the live game code. CI needs neither local drafts nor an active server.
import {readFileSync as read, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {draft,root} from './engine.mjs';
import {materials} from '../../docs/design-drafts/silverpond-passage-v4/revize/varianty/tezba/c/obraz.js';

const source=resolve(process.argv[2]||'');
const target=join(root,'chapters/kamenohrad');
const manifest=JSON.parse(read(join(source,'manifest.json'),'utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
const assets=new Set();
function write(name,bytes){
 const dest=join(target,name);
 mkdirSync(dirname(dest),{recursive:true});
 if(!existsSync(dest)||digest(read(dest))!==digest(bytes))writeFileSync(dest,bytes);
 assets.add(name);
}
function image(bytes){
 const url='art/'+digest(bytes).slice(0,24)+'.webp';
 if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('Missing WebP: '+url);
 if(!assets.has(url))write(url,bytes);
 return url;
}
const stripImages=text=>text.replace(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g,(_,s)=>image(Buffer.from(s,'base64')));
for(const page of ['Odpluti','Cesta','Vystup','Most-v3','Scenar']){
 const body=read(join(source,page+'.html'),'utf8');
 const split=body.lastIndexOf(';"use strict";(()=>');
 if(split<0)throw Error('Room source has changed: '+page);
 let template=body.slice(0,split);
 if(page==='Most-v3'){
  const start=template.indexOf('window.__bridgeTalk=');
  const end=template.indexOf(';',start);
  const layers=template.indexOf('window.__layers=',end);
  if(start<0||end<=start||layers<end)throw Error('Missing bridge cues');
  JSON.parse(template.slice(start+'window.__bridgeTalk='.length,end));
  template=template.slice(0,end)+';window.chapterReview=()=>({mark(){},at(){}});'+template.slice(layers);
  template=template.slice(0,template.indexOf('window.__chapter='))+'window.__chapter="\\n"';
 }
 if(page==='Scenar'){
  const start=template.indexOf('window.scenario=')+'window.scenario='.length;
  const data=JSON.parse(template.slice(start));
  // The family journey stops at the first descent. No author prose.
  for(const entry of Object.values(data.rooms))delete entry.action;
  template=template.slice(0,start)+JSON.stringify(data);
 }
 template=stripImages(template).replaceAll('scenar/.web/','scenar/art/');
 if(/\/Users\/|file:\/\/|127\.0\.0\.1|localhost|littleMathAdventure_slot_\d+|\.local-saves/.test(template))throw Error('Private reference in '+page);
 write('rooms/'+page+'.html',template+';</script>\n<script src="'+page+'.js"></script></body></html>\n');
}
const canyon=resolve(draft,'revize/varianty/tezba');
const pictures=Object.fromEntries(Object.entries(materials).map(([id,path])=>[id,image(read(join(canyon,'a',path)))]));
write('rooms/tezba.json',JSON.stringify(pictures,null,2)+'\n');
const files=manifest.files||manifest;
for(const name of Object.keys(files)){
 if(!/^(?:pribeh\/zvuk|revize\/varianty|scenar\/\.web)\/[-\w./]+\.(?:mp3|webp|jpg)$/.test(name))continue;
 const buffer=read(join(source,name));
 if(digest(buffer)!==files[name])throw Error('Media mismatch: '+name);
 write(name.replace('scenar/.web/','scenar/art/'),buffer);
}
if(assets.size<200)throw Error('Incomplete album');
console.log(assets.size,'reviewed chapter sources');
