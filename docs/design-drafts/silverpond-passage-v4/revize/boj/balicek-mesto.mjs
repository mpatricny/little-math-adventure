// Offline city doors. Phaser and the production scene graph are shared by
// the two doors. Neither art pack is part of the ordinary battle download.
import {file,root,data,isolatedBundle,publish} from './izolace.mjs';
import {collectSceneAssets} from '../../../../../scripts/scene-assets.mjs';
import {merchandise} from '../../patro/zbozi.mjs';
import {readFile,readdir} from 'node:fs/promises';
import {separate,publishGroup} from './vrstvy.mjs';
import {join} from 'node:path';
import {unlink} from 'node:fs/promises';
const combined=process.env.KAMENOHRAD_STUDIE&&process.env.KAMENOHRAD_SHARED==='1';
const rooms={},parts={};
import {renderRoom} from '../varianty/dilny/vrstvy.mjs';
import sharp from 'sharp';

sharp.cache(false);sharp.concurrency(1);
const assets=root+'public/assets/',src=await data('textures'),scenes=(await data('scenes')).scenes;
const templates=(await data('ui-element-templates')).templates;
const graph=collectSceneAssets(root);
const common={
 assets:await data('assets'),items:await data('items'),animations:await data('animations'),
 pets:(await data('pets')).filter(p=>p.id==='pet_catacomb_A'),
 characters:await data('characters'),'lang-cs':await data('localization/cs'),uiLayouts:await data('ui-layouts')
};
const nine=await data('nine-slices'),packs={};
const uri=(bytes,path)=>'data:image/'+(path.endsWith('.png')?'png':path.endsWith('.svg')?'svg+xml':'webp')+';base64,'+bytes.toString('base64');
async function collect(activity,keys){
 const guild=activity==='guild',bank={},textures={images:{},spritesheets:{}};
 const resources=new Set(keys.flatMap(k=>graph[k]??[]));
 const layouts=Object.fromEntries([...keys,'MathBoardArtLayout','ComparisonFeedbackLayout','MathBoardComparisonLayout'].map(k=>[k,scenes[k]]));
 const ids=new Set(Object.values(layouts).flatMap(s=>[...s.elements??[],...s.ui??[]]).map(h=>h.uiElement?.templateId));
 const selected=templates.filter(t=>ids.has(t.id));
 const tables={scenes:{scenes:layouts},textures};
 if(guild){
  layouts.GuildScene.elements=layouts.GuildScene.elements.filter(h=>!h.id.startsWith('manaSpring'));
  // The chosen hall remains the same on both sides of the guild controls.
  const path='pribeh/zabery/cech.webp';
  const picture=sharp(file('../../'+path)),size=await picture.metadata();
  const scene=layouts.GuildScene.elements.find(h=>h.id==='interior');
  const alternative='revize/varianty/vstupy/cech.webp';
  const pictureB=await readFile(file('../../'+alternative)),sizeB=await sharp(pictureB).metadata();
  bank[alternative]=uri(pictureB,alternative);
  bank.hallB={path:alternative,scale:Math.max(scene.width/sizeB.width,scene.height/sizeB.height)};
  scene.scale=Math.max(scene.width/size.width,scene.height/size.height);
  delete scene.width;delete scene.height;
  textures.images['interior-guild']=path;
  bank[path]=uri(await readFile(file('../../'+path)),path);
  for(const key of ['interior-guild','rune-fox-sheet','underwater-glow-grotto-bg','silverpond-fairy-static','zyx-dialog-frame-story'])resources.delete(key);
  // Art decoded by the real observatory's motion player, all offline.
  const folder='ui/catacomb-observatory/';
  for(const filename of await readdir(assets+folder,{recursive:true})){
   if(!/\.(?:webp|png|json)$/.test(filename))continue;
   const path=folder+filename,bytes=await readFile(assets+path);
   bank['/assets/'+path]=path.endsWith('.json')?JSON.parse(bytes.toString()):uri(bytes,path);
  }
  bank.boy=uri(await readFile(root+'src/appearance/art/observatory-boy.webp'),'boy.webp');
  if(combined){
   // The family launcher always uses workshop C. Keep the two alternate
   // paintings in the author's standalone samples.
   delete bank[alternative];delete bank.hallB;delete bank[path];
   const actors={};
   for(const k of Object.keys(bank))if(k==='boy'||k.startsWith('/assets/'+folder)){
    actors[k]=bank[k];delete bank[k];
   }
   parts.observatory=await publishGroup('Object.assign(globalThis.__training.city.bank,'+JSON.stringify(actors)+');\n');
  }
 }else{
  const products=await merchandise();
  const view='revize/varianty/vstupy/zbrojnice.webp';
  const review=JSON.parse(await readFile(file('../../patro/scenes.json'),'utf8'));
  const token='pribeh/vrstvy/token.webp';
  textures.images.courier=token;bank[token]=uri(await readFile(file('../../'+token)),token);
  bank.paymentHost=review.elements.find(h=>h.id==='courierPayment');
  bank.windowHost=review.elements.find(h=>h.id==='counterWindow');
  textures.images.terraceView=view;
  bank[view]=uri(await readFile(file('../../'+view)),view);
  resources.delete('new-shop-bg');
  // Kamenohrad provides the room relief and enamel locally. Only the denomination badges are shared.
  for(const key of resources)if(key.startsWith('shop-art-')&&key!=='shop-art-badge')resources.delete(key);
  for(const [key,value] of Object.entries(products)){
   if(!/^(?:shopTop|(?:sword|shield)-(?:star|amber|iron))$/.test(key))continue;
   textures.images[key==='shopTop'?'new-shop-bg':key]=key;
   bank[key]=value.data;
  }
  // Existing book anchor for the armorer. Unused last shelf cells would sit
  // over her face. Only the two local lines are ever available here.
  const layout=layouts.ShopScene;
  const {elements}=JSON.parse(await readFile(file('../../patro/scenes.json'),'utf8'));
  const clerk=elements.find(h=>h.id==='deskClerk'),counter=elements.find(h=>h.id==='counter');
  const path='pribeh/soucastky/armorer.webp',bytes=await readFile(file('../../'+path));
  const size=await sharp(bytes).metadata();
  textures.images.armorer=path;bank[path]=uri(bytes,path);
  common.assets.misc.armorer={type:'staticImage',texture:'armorer',origin:[.5,1]};
  const scale=Math.min(clerk.width/size.width,clerk.height/size.height);
  layout.elements.push({id:clerk.id,asset:'misc.armorer',x:counter.x,y:clerk.y,depth:clerk.depth,scale},
   {...counter,asset:'ui.containers.empty'});
 }
 for(const key of resources){
  const group=src.images[key]?'images':'spritesheets',def=src[group][key];
  if(!def)throw Error('Chybí textura '+key);
  textures[group][key]=def;
  const path=def.path??def;
  if(!bank[path])bank[path]=uri(await readFile(assets+path.replace(/^library:/,'library/')),path);
  if(guild&&path.startsWith('ui/catacomb-crafted-v3/paw-'))bank['/assets/'+path]=bank[path];
 }
 const room=await renderRoom(activity);
 bank[room.key]={path:room.path,width:room.width,height:room.height,layers:Object.keys(room.maps).filter(id=>id!=='wall')};
 for(const [id,value] of Object.entries(room.maps))bank[room.key+'-'+id]=value;
 const design='../varianty/dilny/';
 const face=(await readFile(file(design+'kamenohrad.woff2'))).toString('base64');
 const {images}=JSON.parse(await readFile(file(design+'textures.json'),'utf8'));
 const enamel={};
 // The walking view uses the order paper separately. Keep the two
 // windows independent of larger chapter assets and their load state.
 for(const [name,info] of Object.entries(images)){
  if(/^km-(hooks|order|copper|silver|gold|bag)$/.test(name))continue;
  if(guild&&/^km-(sword|shield|buy|copper|silver|gold|bag)/.test(name))continue;
  if(!guild&&/^km-(map|calendar|exam)$/.test(name))continue;
  const key=name.replace(/^km-((?:sword|shield)-(?:amber|star|iron))$/,'$1');
  const bytes=await readFile(file(design+info.path));
  enamel[key]=name;
  bank[name]=uri(bytes,info.path);
 }
 rooms[activity]={tables,templates:selected,bank,enamel,face};
}
await collect('shop',['ShopScene']);
await collect('guild',['GuildScene','LearningMapOverlay','LearningPanelLayout','DailyProgressLayout','PracticeChoiceOverlay','TwoPathsLayout','CatacombProgressOverlay','CatacombTrialScene','FoxLessonScene']);
if(combined){
 const source=join(process.env.KAMENOHRAD_STUDIE,'fight-art.json');
 const battle=JSON.parse(await readFile(source,'utf8'));
 const [fight,shop,guild]=await separate([battle.bank,rooms.shop.bank,rooms.guild.bank]);
 parts.shop=shop;parts.guild=guild;
 const game=await readFile(join(process.env.KAMENOHRAD_STUDIE,'hra.js'),'utf8');
 await publish('hra.js','globalThis.__training='+JSON.stringify({...battle,shared:fight})+';\n'+game);
 await unlink(source);
}
for(const [activity,room] of Object.entries(rooms)){
 const content='globalThis.__training.city='+JSON.stringify(room)+';\n';
 packs[activity]=await publishGroup(content);
 console.log(activity,Object.keys(room.bank).length,Math.round(content.length/1024)+' KiB');
}
const cityOnly={name:'city-only',setup(b){
 b.onLoad({filter:/ui\/observatory\/assets\.js$/},async ({path})=>{
  const code=(await readFile(path,'utf8'))
   .replace(/const boyArt = new URL\([^;]+;/,"const boyArt = 'boy';")
   .replace('img.src = path;', 'await globalThis.__training.prepareActors();img.src = globalThis.__training.city.bank[path];')
   .replace(/const response = await fetch\(path\);[\s\S]*?const take = await response\.json\(\);/,
    'await globalThis.__training.prepareActors();const take = globalThis.__training.city.bank[path];');
  if(/fetch\(path\)|img.src = path;|import.meta.url/.test(code))throw Error('Změněná observatoř');
  return {contents:code,loader:'js'};
 });
 // Remove the spring entrypoint, including its inputs and lighting. Keep
 // the guild's own admissions, function callbacks and all other controls.
 b.onLoad({filter:/ui\/GuildHallUI\.ts$/},async ({path})=>{
  const code=await readFile(path,'utf8'),key='this.createManaSpringInteraction();';
  const choose='guildCatacombEntrance(readLearningProfiles())';
  const open='entrance?.slotIndex ?? this.gameState.getActiveSlotIndex() ?? undefined';
  if(![key,choose,open].every(k=>code.includes(k)))throw Error('Změněný cech');
  // The expedition has a player switch on the hall itself. A challenge
  // for the other child must not change who goes through the doorway.
  return {contents:code.replace(key,'').replace(choose,
   'guildCatacombEntrance(readLearningProfiles().filter(p => p.slotIndex === this.gameState.getActiveSlotIndex()))')
   .replace('show(entrance?.target,','show(entrance?.slotIndex === this.gameState.getActiveSlotIndex() ? entrance?.target : undefined,')
   .replace(open,'this.gameState.getActiveSlotIndex() ?? undefined'),loader:'ts'};
 });
 b.onLoad({filter:/ui\/PreparationTrainingOverlay\.ts$/},async ({path})=>{
  const code=await readFile(path,'utf8');
  return {contents:code.replace('TO NEVADÍ. PŘIDÁVÁM JEDEN PŘÍKLAD NAVÍC.','+1 PŘÍKLAD')
   .replace('TO NEVADÍ. PODÍVÁME SE NA VÝSLEDEK.','VÝSLEDEK'),loader:'ts'};
 });
}};
const game=await isolatedBundle('mesto-vstup.js',['scenes/ShopScene','scenes/GuildScene','scenes/FoxLessonScene','scenes/CatacombTrialScene',
 'ui/CatacombProgressOverlay','ui/PreparationTrainingOverlay','ui/MathBoard','systems/MasterySystem','systems/PracticeSystem','systems/ShopCatalog'],[cityOnly]);
const content='globalThis.__training='+JSON.stringify({common,nine,packs,parts})+';\n'+game;
await publish('mesto.js',content);
console.log('Město',Math.round(content.length/1024)+' KiB');
