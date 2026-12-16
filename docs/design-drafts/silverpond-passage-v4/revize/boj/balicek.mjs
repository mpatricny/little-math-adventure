// Bundle local art and the production scene graph once. No account, upload,
// saved game, Vite server, analytics, remote controller or database required.
import {file,root,data,isolatedBundle,publish} from './izolace.mjs';
import {appearances} from './vzhled.mjs';
import {publishPreparation} from './balicek-priprava.mjs';
import {readFile, writeFile} from 'node:fs/promises';
import {collectSceneAssets} from '../../../../../scripts/scene-assets.mjs';

const {battleFloors}=JSON.parse(await readFile(file('../../patro/scenes.json'),'utf8'));
const tables={},bank={},textures={images:{},spritesheets:{}};
for(const name of ['enemies','encounters','characters','items','animations'])tables[name]=await data(name);
tables.pets=(await data('pets')).filter(p=>p.id==='pet_catacomb_A'||p.unlockedByEnemy==='silverpond_bubble_crab');
tables.uiLayouts=await data('ui-layouts');
const scenes=(await data('scenes')).scenes;
const selected=['BattleScene','MathBoardArtLayout','PracticeChoiceOverlay','VictoryScene'];
tables.scenes={scenes:Object.fromEntries(selected.map(k=>[k,scenes[k]]))};
// Only omit the static backdrop. The book already paints the living shore
// behind the frame. All HUD hosts, spawns and board geometry come from the game.
scenes.BattleScene.elements=scenes.BattleScene.elements.filter(h=>h.id!=='bg');
// The wider pair of crabs needs the outer authored slots to keep the back
// crab clear of the second HP bar. Only the disposable scene copy is changed.
// These rooms opt into the original arena, including its second enemy
// position. Take a copy before widening the crab formation for the shore.
for(const [id,floor] of Object.entries(battleFloors)){
 if(floor.layout==='arena'){
  const {players,enemies}=scenes.BattleScene.spawnPoints;
  battleFloors[id]={...floor,...structuredClone({players,enemies})};
 }
}
const spawns=scenes.BattleScene.spawnPoints.enemies;
spawns[2]=[spawns[3][0],spawns[4][3]];
tables.scenes.scenes.MiningBoard={elements:scenes.BattleScene.ui.filter(h=>h.id==='battleMathBoardOffsetHost')};
const assets=await data('assets');
tables.assets={ui:{containers:{empty:assets.ui.containers.empty}},misc:{}};
for(const k of ['battle-hud','battle-dock-v3','prep-sword-normal-v2'])tables.assets.misc[k]=assets.misc[k];
const catalog=await data('textures');
const {BattleScene,VictoryScene}=collectSceneAssets(root);
const wanted=new Set([...BattleScene,...VictoryScene].filter(key=>
 /^(?:battle-|practice-victory-|practice-choice-(?:card|plaque|panel|.*compact)-|combat-status-|mathboard-(?:fist|answer|parchment|plaque)|prep-|[a-z-]*knight-|companion-fox-01-|enamel-|comparison-|town-hud-|catacomb-(?:detail-laurels|header-hero|painted-|progress-)|fox-journey-|arena-entry-|ui-math-board|ui-button|character-book-red-potion|hint-items-sheet|shop-|gemstone-icons|guild-map-normal|mana-icon)/.test(key)));
for(const name of Object.keys(catalog.spritesheets))if(/^(?:silverpond-bubble-crab-|companion-fox-01-)/.test(name))wanted.add(name);
for(const name of ['forge-numbered-shard','forge-briar-seal','silverpond-bubble-crab-idle-sheet-portrait','silverpond-sword-depth','silverpond-shield-depth'])wanted.add(name);
for(const key of wanted){
 const group=catalog.images[key]?'images':'spritesheets';
 const def=catalog[group][key];
 if(!def)throw Error('Chybí textura '+key);
 textures[group][key]=def;
 const path=def.path??def;
 if(bank[path])continue;
 const buffer=await readFile(root+'public/assets/'+path.replace(/^library:/,'library/'));
 bank[path]='data:image/'+(path.endsWith('.svg')?'svg+xml':path.endsWith('.png')?'png':'webp')+';base64,'+buffer.toString('base64');
}
tables.textures=textures;
const script=await isolatedBundle('hra-vstup.js',['scenes/BattleScene','scenes/VictoryScene','systems/MasterySystem','systems/MathEngine','battle/TurnManager','ui/MathBoard','ui/mathboard/MathBoardView']);
const packs=await appearances({file,root,catalog,tables});
const content='globalThis.__training='+JSON.stringify({tables,bank,packs,battleFloors})+';\n'+script;
if(process.env.VYPRAVA_ZKOUSKA)await writeFile(process.env.VYPRAVA_ZKOUSKA,content);
else{
 await publishPreparation();
 if(process.env.KAMENOHRAD_STUDIE&&process.env.KAMENOHRAD_SHARED==='1'){
  // balicek-mesto completes this temporary build after grouping shared art.
  await publish('hra.js',script);
  await publish('fight-art.json',JSON.stringify({tables,bank,packs,battleFloors}));
 }else await publish('hra.js',content);
}
console.log('R01 • '+wanted.size+' textur • '+Math.ceil(Buffer.byteLength(content)/1024)+' KiB • BattleScene + VictoryScene');
