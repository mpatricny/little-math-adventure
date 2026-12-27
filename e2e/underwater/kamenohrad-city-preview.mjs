// Local rehearsal of the main game. Never reachable from the shipped app.
// Run from the repository root with node --import tsx e2e/underwater/kamenohrad-city-preview.mjs
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
import {createServer} from 'vite';
import {sceneAssetsPlugin} from '../../scripts/scene-assets.mjs';
import {assetDownloadsPlugin} from '../../scripts/asset-downloads.mjs';
import {mountainChapter} from '../../scripts/vyprava/plugin.mjs';
import {makeSaveSlot} from '../arena/helpers/arena-harness.ts';
import {mountainScope} from '../../src/systems/MountainRoute.ts';
import {webReviewMastery} from '../../src/systems/puzzles/NumberWebProgression.ts';
import {CATACOMB_FOX_PET, CATACOMB_FOX_ENEMY} from '../../src/systems/CatacombPetProgress.ts';
import * as routeHelpers from '../../docs/design-drafts/silverpond-passage-v4/patro/pruchod.js';
const {snapshot,serializeTrip}=routeHelpers.default??routeHelpers;

const root=join(fileURLToPath(new URL('../..',import.meta.url)),'.');
const dataDir=join(root,'public/assets/data');
const port=Number(process.env.KAMENOHRAD_PREVIEW_PORT || 8791);
const url='http://127.0.0.1:'+port;
const rootDoc=await readFile(join(root,'chapters/kamenohrad/rooms/Scenar.html'),'utf8');
const pos=rootDoc.indexOf('window.scenario=')+16;
const {events}=JSON.parse(rootDoc.slice(pos,rootDoc.indexOf('};',pos)+1));

const sets={zbrojnice:['K02'],cech:['K03']};
function testSlots(scene,dual=true){
 const [id]=sets[scene];
 const ids=['66829263-6750-4efe-a50c-6e63ab5b8843','66829263-6750-4efe-a50c-6e63ab5b8844'].slice(0,dual?2:1);
 const data={'ochoz.pruchod.1':serializeTrip(snapshot(events[id],events),id)};
 const scope=mountainScope(ids);
 const route={updated:Date.now(),checkpoint:JSON.stringify({route:'Scenar.html?boj=hra#'+(dual?'dva':'hra')+'/K00',data})};
 return ids.map((profile,i)=>{
  const save=makeSaveSlot(i?'Borek':'Ada',i?'boy_knight':'girl_knight',{},{
   profileAppearanceIndex:i,gameplayProfileId:profile,level:i?10:7,mana:i?38:17,
   heroLook:{characterType:i?'boy_knight':'girl_knight',hair:i?2:0,color:i?3:1,height:i?1:0},
   storyProgress:{hasCompletedIntro:true,hasUnlockedSilverpond:true,hasWaterBreathingScale:true,hasInstalledForestCrystal:true},
   underwaterProgress:{schemaVersion:1,active:false,introSeen:true,roomId:'sp_lake_heart',entryId:'gate',visitedRooms:['sp_lake_heart'],defeatedEncounters:['silverpond-depth-guardian'],openedChests:[],bellNotes:3,puzzleAttempts:3,depthCrystalClaimed:true,depthCrystalInstalled:true,depthCrystalShipActive:true},
   activePet:CATACOMB_FOX_PET, ownedPets:[CATACOMB_FOX_PET], unlockedPets:[CATACOMB_FOX_ENEMY],
   equippedWeapon:'sword_silverpond_depth',equippedShield:'shield_silverpond_depth',
   kamenohradVyprava:{receipts:{},routes:i?{}:{[scope]:route}}
  });
  const mastery=webReviewMastery(i?'E1':'C1');
  mastery.selectedStartBand=i?'E':'C';
  mastery.practice={mode:'progress',introductionSeen:true};
  save.mathStats.masteryData=mastery;
  return save;
 });
}

function setup(slots,unit){
 if(window!==window.top)return;
 const marker='ukazka-kamenohrad-28',base='littleMathAdventure_slot_';
 // A browser used for a different game or household must retain its records.
 const safe=slots.every((s,i)=>{const prev=localStorage.getItem(base+i);return !prev||JSON.parse(prev).player.gameplayProfileId===s.player.gameplayProfileId});
 if(!safe)return;
 if(unit!==localStorage.getItem(marker)){
  const demoId=slots[0].player.gameplayProfileId;
  for(const key of Object.keys(localStorage)){
   if(key.startsWith('kamenohrad.')&&key.includes(demoId))localStorage.removeItem(key);
  }
  slots.forEach((s,i)=>localStorage.setItem(base+i,JSON.stringify(s)));
  localStorage.setItem('littleMathAdventure_activeSlot','0');localStorage.setItem(marker,unit);
 }
 const on=(key,fn)=>{const timer=setInterval(()=>{const g=window.__LITTLE_MATH_GAME__;if(g?.scene?.isActive(key)){clearInterval(timer);setTimeout(()=>fn(g.scene.keys[key]),450)}},125);setTimeout(()=>clearInterval(timer),60000)};
 on('MenuScene',main=>{
  const duo=slots.length===2,screen=duo?'CoopSetupScene':'SaveSlotScene';
  main.scene.start(screen);
  on(screen,room=>{if(duo){room.player1Slot=0;room.player2Slot=1;room.onStartClicked()}else room.onLoadClicked()});
 });
}
const sample={name:'isolated-review',enforce:'pre',
 // The same switch used by the local Silverpond rehearsal keeps analytics
 // and dev-server backups outside the isolated sample. No save API writes.
 resolveId(id,importer){
  if(id==='./dev/SilverpondStart' && importer===join(root,'src/main.ts'))return '\0only-synthetic-slots';
 },
 load(id){if(id==='\0only-synthetic-slots')return 'export function selectLakeSave() { return true }'},
 configureServer(server){
 server.middlewares.use((req,res,next)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  const json=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
  if(path==='/v1/me')return json({authenticated:false});
  if(path==='/v1/auth/config')return json({google:false,email:false});
  if(path==='/v1/analytics/config')return json({enabled:false});
  if(path.startsWith('/__dev-saves'))return json({version:1,serverId:'isolated-review',records:[]});
  if(path.startsWith('/__'))return json({ok:true});
  if(path.startsWith('/v1/')||path.startsWith('/api/'))return json({isolated:true},503);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"connect-src 'self' blob: data:; frame-src 'self' blob: data:; media-src 'self' blob: data:; img-src 'self' blob: data:; frame-ancestors 'self'");
  return next();
 });
},transformIndexHtml(html,ctx){
 const params=new URL(ctx.originalUrl??ctx.path,'http://127.0.0.1').searchParams;
 const key=params.get('zkouska');if(!Object.hasOwn(sets,key))return html;
 const dual=!params.has('solo'),slots=testSlots(key,dual),unit=[key,slots.length,params.get('kolo')||'1'].join('-').replace(/[^a-z0-9-]/g,'');
 return [{tag:'script',children:'('+setup.toString()+')('+JSON.stringify(slots)+','+JSON.stringify(unit)+');',injectTo:'head-prepend'}];
}};
if(process.argv.includes('--check')){
 for(const dual of [false,true])for(const key of Object.keys(sets)){
  const slots=testSlots(key,dual);
  assert.equal(slots.length,dual?2:1);
  const scope=mountainScope(slots.map(s=>s.player.gameplayProfileId));
  const {data}=JSON.parse(slots[0].player.kamenohradVyprava.routes[scope].checkpoint);
  assert.equal(JSON.parse(data['ochoz.pruchod.1']).visit,sets[key][0]);
 }
 console.log('Všechny zkušební pozice jsou připravené.');
 process.exit(0);
}

const vite=await createServer({root,configFile:false,envFile:false,logLevel:'error',clearScreen:false,
 optimizeDeps:{entries:['index.html']},server:{host:'127.0.0.1',port,hmr:false,watch:null,strictPort:true},define:{'import.meta.env.VITE_APP_RELEASE':'"development"'},
 plugins:[sample,mountainChapter(root),sceneAssetsPlugin(root,dataDir),assetDownloadsPlugin(root,dataDir)]});
await vite.listen();
try {
 // Warm the first request before handing the link to the reviewer.
 const response=await fetch(url+'/kamenohrad/Vyprava.html');
 assert(response.ok && (await response.text()).includes('data-public'),'V náhledu chybí herní balíček.');
}catch(error){
 await vite.close();
 throw error;
}
console.log('Hlavní hra • zkušební profily Ada a Borek');
for(const id of Object.keys(sets))console.log(url+'/?zkouska='+id+'&renderer=canvas');
