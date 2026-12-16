// Build only the art each encounter needs. No combat values travel with a
// sprite and cached R01 / mining pages can continue using their current files.
import sharp from 'sharp';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readFile,writeFile,rename} from 'node:fs/promises';

export async function appearances({file,root,catalog,tables}){
 const source=await readFile(file('../../../dwarven-live-v3/chapter.tsv'),'utf8');
 const labels=new Map(source.trim().split(/\r?\n/).slice(1).map(line=>{
  const [,id,,,label]=line.split('\t');return [id,label];
 }));
 sharp.cache(false);sharp.concurrency(1);
 const packs={};
 async function publish(id,art){
  const payload='globalThis.__training.look='+JSON.stringify(art)+';\n';
  const tag=createHash('sha256').update(payload).digest('hex').slice(0,14);
  const path='obraz-'+tag+'.js';
  const name=labels.get(id.split('-')[0]);
  if(!name||name==='–')throw Error('Chybí název pro '+id);
  const target=process.env.KAMENOHRAD_STUDIE?join(process.env.KAMENOHRAD_STUDIE,path):file(path);
  await writeFile(target+'.new',payload);
  await rename(target+'.new',target);
  // The trip up to the terrace is one small portable package. The opaque
  // tablet board never has to request a second, credentialed script for it.
  packs[id]=['T01','T03','F03','F02'].includes(id)?{name,path,embedded:art}:{name,path};
 }
 const leafy={images:{},spritesheets:{},bank:{}};
 for(const group of ['images','spritesheets']){
  for(const [key,asset] of Object.entries(catalog[group])){
   if(!key.startsWith('leafy-'))continue;
   const path=asset.path??asset;
   const bytes=await readFile(root+'public/assets/'+path);
   leafy[group][key]=asset;
   leafy.bank[path]='data:image/webp;base64,'+bytes.toString('base64');
  }
 }
 // This older set has a movement definition but no separate attack alias.
 const animation=tables.animations.enemies.leafy;
 animation['leafy-attack']??=animation['leafy-attack-anim'];
 await publish('T01',leafy);
 // Assemble the approved atlas cells at their original proportions. Keep
 // the transparent borders and shared baseline for idle, recoil and rest.
 const ref=catalog.spritesheets['leafy-idle-sheet'];
 const envelope=Math.min(ref.frameWidth,ref.frameHeight);
 const animationSet=(prefix,idle,attack,hurt,rest)=>{
  const texture=prefix+'-sheet';
  function sequence(frames,frameRate,repeat=0){
   return {texture,frames:{sequence:frames},frameRate,repeat};
  }
  return {[prefix]:{
   [prefix+'-idle']:sequence(idle,10,-1),
   [prefix+'-attack']:sequence(attack,10),
   [prefix+'-attack-anim']:{...sequence(attack,10),movement:animation['leafy-attack-anim'].movement},
   [prefix+'-hurt']:sequence(hurt,8),
   [prefix+'-death']:sequence(rest,6)
  }};
 };
 async function sprites(id,key,input,columns,rows,motion,size=1){
  const {data,info}=await input.webp({quality:94}).toBuffer({resolveWithObject:true});
  const frameWidth=info.width/columns,frameHeight=info.height/rows;
  if(!Number.isInteger(frameWidth)||!Number.isInteger(frameHeight))throw Error('Neplatná mřížka '+key);
  const path=key+'.webp',spriteKey=key+'-sheet';
  const scale=size*envelope/Math.max(frameWidth,frameHeight);
  await publish(id,{
   images:{},spritesheets:{[spriteKey]:{path,frameWidth,frameHeight}},bank:{[path]:'data:image/webp;base64,'+data.toString('base64')},
   animations:animationSet(key,...motion),appearance:{spriteKey,animPrefix:key,scale}
  });
 }
 async function poses(id,actor,size){
  const parts=[0,1,2,3].map(i=>file('../../art/layers/'+actor+i+'.webp'));
  const {width,height}=await sharp(parts[0]).metadata();
  const sheet=sharp({create:{width:4*width,height,channels:4,background:'#0000'}})
   .composite(parts.map((input,i)=>({input,left:i*width,top:0})));
  await sprites(id,actor,sheet,4,1,[Array(22).fill(0).concat(1,1,1,0),[1,1,2,2,2,2,1,0],[1,1,0],[1,3,3,3]],size);
 }
 await poses('F03','ram',1);
 const wings=sharp(file('../../pribeh/art/vosy-let.png')).resize(1280,640,{fit:'contain',background:'#0000'});
 await sprites('T03','wasp',wings,4,2,[[0,1,2,3,2,1],[1,2,4,4,4,4,3,2],[6,6,2],[4,6,7,7]],.86);
 await poses('F02','bug',tables.enemies.find(e=>e.id==='ancient_treant').scale);
 // The upper galleries borrow the same approved rows used in the lower
 // gallery preview. The in-game renderer owns all motion and contact times.
 async function row(id,key,atlas,rows,scale){
  const first=await sharp(file('../../pribeh/art/'+atlas+'.png'))
   .resize(1280,rows*320,{fit:'contain',background:'#0000'}).png().toBuffer();
  const raw={width:1280,height:320,channels:4};
  const cells=await sharp(first).extract({left:0,top:0,width:raw.width,height:raw.height}).ensureAlpha().raw().toBuffer();
  // Some source atlases carry a faint nonzero coverage even in their empty
  // gutters. Normalize the GPU mask to the measured floor, never the RGB art.
  let floor=0;
  for(let x=0;x<raw.width;x++)for(let y=0;y<raw.height;y++){
   if(x%320<4||x%320>=316||y<4||y>=316)floor=Math.max(floor,cells[4*(y*raw.width+x)+3]);
  }
  if(floor>10)throw Error('Chybí průhledný okraj '+key);
  for(let i=3;i<cells.length;i+=4)cells[i]=Math.round(255*Math.max(0,cells[i]-floor)/(255-floor));
  await sprites(id,key,sharp(cells,{raw}),4,1,[Array(14).fill(0).concat(1,1,1,0),[1,1,2,2,2,2,1,0],[1,1,0],[1,3,3,3]],scale);
 }
 await row('P01','scree','sutnik-houby',2,.95);
 await row('P03-obhlidka','warden','merici-straze',3,1);
 packs.P05={...packs.P01,name:labels.get('P05')};
 const bat=sharp(file('../../pribeh/art/mlade-ciste.png')).resize(1280,640,{fit:'contain',background:'#0000'});
 await sprites('P02','bat',bat,4,2,[[0,1,2,3,4,5,6,7],[0,2,4,4,4,5,6,7],[7,4,3],[1,3,5,7]],.86);
 // The golden queen leaves her shelf. Its empty version is the backdrop
 // until combat finishes. The tiny workers keep their exploration scale.
 packs.P06={...packs.P02,name:labels.get('P06')};
 const helper=sharp(file('../../pribeh/soucastky/queenWorker.webp'));
 await sprites('BX','helper',helper,1,1,[[0],[0,0,0,0],[0,0],[0,0,0]],1.8);
 return packs;
}
