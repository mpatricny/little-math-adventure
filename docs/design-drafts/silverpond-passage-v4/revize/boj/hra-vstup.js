import Phaser from 'phaser';
import {loadLayers} from './obraz.js';
import {fitSurface} from './plocha.js';
import {setupGameViewport} from '../../../../../src/utils/gameViewport';
import {BattleScene} from '../../../../../src/scenes/BattleScene';
import {VictoryScene} from '../../../../../src/scenes/VictoryScene';
import {registerLoadedAnimations} from '../../../../../src/systems/SceneAssetPlugin';
import {setIncoming} from './odolnost.js';
import {prepareEncounter} from './stret.js';
import {practiceProfiles} from './profily.js';
import {MiningBoard} from './tezba.js';
import {addLocalEquipment} from './vystroj.js';
import {watchRuntime} from './dohled.js';

const local=globalThis.__training,{tables,bank}=local;
const query=new URLSearchParams(location.search),direct=parent===window;
const origin=location.protocol==='file:'?'*':location.origin;
const channel='kamenohrad-board-v1',box=document.body.dataset;
const memory=new Map();
local.memory={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
function send(data){if(!direct)parent.postMessage({channel,...data},origin)}
local.sound=key=>send({type:'sound',key});
let args,game,profiles,ended=false,paused=false,scene,last='',terminal,turn=0,encounter;
let health,lastState,rolledCoins;
const phase=()=>terminal||(!scene?'boot':scene.scene.key==='MiningBoard'?(scene.waiting?'mine-wait':'mine'):
 scene.awaitingPracticeChoice?'choice':scene.battleState?.phase??'boot');
function snapshot(){
 const enemies=scene?.battleState?.enemies??[];
 return {phase:phase(),...profiles?.summary(),
  ...(args?.speed&&scene?.stroke?{stroke:scene.stroke}:{}),
  ...(encounter?{room:args.room,borrowedFrom:encounter.borrowedFrom,enemyCount:enemies.length}:{}),
  enemyHp:enemies.reduce((s,e)=>s+Math.max(0,e.hp),0),maxHp:enemies.reduce((s,e)=>s+e.maxHp,0)};
}
// Send the boundary at the first finished frame (the receipt can stay open
// during a reload). No rank, reward or answer is inferred by the parent.
function withResult(records,outcome){
 if(args?.expedition===true&&args.activity==='fight'&&
    ((outcome==='victory'&&Number.isInteger(rolledCoins))||outcome==='defeat')){
  for(const record of records??[]){
   if(args.team.length===2)record.duoFinished=true;
   // Only the catalog roll. Promotions and practice mana are recomputed
   // from the confirmed answers on the family server.
   record.result={won:outcome==='victory',coins:outcome==='victory'?rolledCoins:0};
   if(args.room==='T01')record.result.rewardVersion=2;
  }
 }
 return records;
}
function notify(force=false){
 if(ended||!scene)return;
 const state=snapshot();
 if(state.phase==='victory'||state.phase==='defeat')terminal=state.phase;
 const key=JSON.stringify(state);
 if(last===key&&!force)return;
 last=key;
 lastState=state;
 box.state=key;
 send({type:'state',state,records:withResult(profiles.snapshots(),state.phase)});
}
function turnDone(correct){
 if(ended||!args.continuous)return;
 const records=profiles.flush(),state=snapshot();
 last=JSON.stringify(state);box.state=last;
 send({type:'turn-done',turn:++turn,correct,state,records});
 if(direct&&query.has('kontrola'))globalThis.__dokonceno={turn,correct,state};
}
function exit(outcome,reason){
 if(ended||outcome==='skipped'&&(!args||args.expedition===true))return;
 // Once the last strike has resolved, a skip can only dismiss the real receipt.
 if(outcome==='skipped'&&['victory','defeat'].includes(phase()))outcome=phase();
 ended=true;
 health?.dispose();
 let records,state=lastState??{phase:'boot',answers:0,correct:0,stats:[]};
 try{records=profiles?.flush();state=snapshot()}catch(e){console.error(e);outcome='error';reason??='profile-error'}
 box.outcome=outcome;
 send({type:'exit',state:reason?{...state,reason}:state,outcome,records:withResult(records,outcome)});
 if(direct&&query.has('kontrola'))globalThis.__result=records;
 // The standalone diagnostic page can remain open after P. Release scene
 // listeners before Phaser destroys their objects on the following tick.
 if(scene?.sys.isActive()||scene?.sys.isPaused()){
  scene.mathBoard.dispose();
  game.scene.stop(scene);
 }
 game?.destroy(true);
}
local.leave=()=>exit('cancelled');
function pause(value){
 paused=!!value;
 health?.pause(paused);
 if(!scene||ended)return;
 const target=game.scene.getScenes(false).find(c=>c.sys.isActive()||c.sys.isPaused());
 if(!target||target.scene.key==='Entry')return;
 if(paused){
  target.mathBoard?.suspend('expedition');
  if(target.sys.isActive())target.sys.pause();
 }else{
  if(target.sys.isPaused())target.sys.resume();
  target.mathBoard?.resume('expedition');
 }
}
function observe(current){
 scene=current;
 current.mathBoard.setFirstAnswerCallback(answer=>{
  profiles.accepted(answer,args.activity==='mine'?'mine':current.mathBoardContext);
  // The personal bonus callback runs immediately after the first-answer
  // gate. Publish this turn and its result together on the same post-step.
  if(!args.speed)notify();
 });
 current.events.once('create',()=>{notify();if(paused)pause(true)});
}
class Fight extends BattleScene {
 // TurnManager selects the target before scheduling the swing. The
 // values were fixed on entry, before either player answered anything.
 onEnterEnemyTurn(){
  super.onEnterEnemyTurn();
  setIncoming(this,encounter?.forecast);
 }
 rollBattleCoinReward(){
  rolledCoins=super.rollBattleCoinReward();
  return rolledCoins;
 }
 create(){
  super.create();
  // Only the parent can retain fullscreen as we move between rooms.
  // Leave the native pause in standalone previews and the review book.
  if(args.hostPause||args.expedition){
   const button=this.sceneBuilder.get('pauseButton')??this.children.list.find(c=>c.texture?.key==='battle-hud-pause-v1');
   button?.disableInteractive().setVisible(false);
  }
  if(['BX','P02','P06'].includes(args.room))for(const enemy of this.enemies)enemy.setFlipX(true);
  if(this.isBoss)this.enemyDefs[0].name=local.packs[args.room].name;
  observe(this);
 }
 onEnterDefeat(){
  super.onEnterDefeat();
  if(args.expedition!==true)return;
  // Keep the normal loss, penalty and timed exit. Once the loss animation
  // is visible, a tap can return immediately through the same map proxy.
  const leave=()=>{if(!paused&&!ended&&this.sys.isActive())this.scene.start('ForestMapScene')};
  this.time.delayedCall(500,()=>this.input.once('pointerup',leave));
  this.events.once('shutdown',()=>this.input.off('pointerup',leave));
 }
 // The current phase ability has already been selected by BattleScene. Keep
 // the approved transition, avoiding its legacy English instruction line.
 showBossPhaseOverlay(phase,amount,percent){
  super.showBossPhaseOverlay({...phase,ability:null},amount,percent);
 }
 showAbilityText(label){
  const value=label.match(/\+?\d+/)?.[0];
  super.showAbilityText(value?(label.includes('Survived')?'🛡️ ':'⚔️ ')+value:label);
 }
}
class Results extends VictoryScene {
 create(){
  super.create();
  if(args.expedition!==true)return;
  // Preserve the real continue control and the two owner tabs. Empty
  // parchment also accepts a tap once VictoryScene opens its input gate.
  const leave=(_pointer,targets)=>{
   if(!paused&&!ended&&!targets?.length)this.returnToNextScene();
  };
  this.input.on('pointerup',leave);
  this.events.once('shutdown',()=>this.input.off('pointerup',leave));
 }
}
class Quarry extends MiningBoard {
 create(options){super.create(options);observe(this)}
}
class Entry extends Phaser.Scene{
 constructor(){super('Entry')}
 preload(){
  health?.monitor(this.game.canvas);
  for(const [key,value] of Object.entries(tables))this.cache.json.add(key,value);
  this.load.once('loaderror',event=>{console.error('Chybí textura',event.key);exit('error','asset-error')});
  for(const [key,path] of Object.entries(tables.textures.images)){
   if(args.room!=='R01'&&key.startsWith('silverpond-bubble-crab-'))continue;
   this.load.image(key,bank[path]);
  }
  for(const [key,def] of Object.entries(tables.textures.spritesheets)){
   if(args.activity==='mine'&&/crab|knight|companion-/.test(key))continue;
   if(args.room!=='R01'&&key.startsWith('silverpond-bubble-crab-'))continue;
   if(/knight-/.test(key)&&!args.team.some(p=>key.startsWith('boy-')===(p.characterType==='boy_knight')))continue;
   const {frameWidth,frameHeight,frameCount}=def;
   this.load.spritesheet(key,bank[def.path],{frameWidth,frameHeight,...(frameCount?{endFrame:frameCount-1}:{})});
  }
 }
 create(){
  registerLoadedAnimations(this);
  try{profiles=practiceProfiles(args,this.registry)}
  catch{exit('error','profile-error');return}
  if(args.activity==='mine'){
   this.scene.start('MiningBoard',{...args,profiles,exit,turnDone,savePace:refs=>send({type:'pace',refs})});
   return;
  }
  // Resolve once using the hydrated, anonymous equipment of both seats.
  // The JSON cache and the sandbox tables share the same in-memory objects.
  try{
   const players=profiles.battleParty();
   encounter=prepareEncounter(tables,args.room,local.packs[args.room],local.look?.appearance,players);
  }catch{exit('error','asset-error');return}
  this.scene.start('BattleScene',{...encounter.input,mode:'journey',returnScene:'BackToPier'});
 }
}
class BackToPier extends Phaser.Scene{
 constructor(){super('BackToPier')}
 create(){exit('victory')}
}
class LeaveDefeat extends Phaser.Scene{
 constructor(){super('ForestMapScene')}
 create(){exit('defeat')}
}
// Only this scene's private copy changes. The UI defines each player's
// name and status relative to the reference two-player origin, even in solo.
function seatBattle(scene,floor){
 const points=scene.spawnPoints;
 for(const [which,key] of [['A','player'],['B','playerB']]){
  const old=points.players.coop[key],pos=floor.players.coop[key];
  for(const name of ['Name','Number','Status']){
   const host=scene.ui.find(h=>h.id==='battlePlayer'+name+'Host'+which);
   host.x+=pos.x-old.x;host.y+=pos.y-old.y;
  }
 }
 // Give a rear status plate room for the nearer scree's raised claw.
 // Keep both the selection marker and animation anchored to the same HUD.
 floor.enemyHudDx?.forEach((dx,i)=>{
  if(dx)scene.ui.find(h=>h.id==='battleEnemyStatusHost'+(i+1)).x+=dx;
 });
 points.players=floor.players;
 Object.assign(points.enemies,floor.enemies);
}
function applyLook(room){
 const floor=local.battleFloors?.[room];
 if(floor)seatBattle(tables.scenes.scenes.BattleScene,floor);
 const art=local.packs[room];
 if(!art)throw Error('Chybí vzhled pro '+room);
 const look=local.look;
 Object.assign(tables.textures.images,look.images);
 Object.assign(tables.textures.spritesheets,look.spritesheets);
 Object.assign(bank,look.bank);
 if(look.animations)Object.assign(tables.animations.enemies,look.animations);
 // Never offer a water companion when its stats stand in for a land actor.
 tables.pets=tables.pets.filter(p=>p.unlockedByEnemy!=='silverpond_bubble_crab');
}
async function start(data){
 if(args||ended)return;
 args=data;paused=!!args.paused;
 if(!direct){
  health=watchRuntime(reason=>exit('error',reason));
  health.pause(paused);
 }
 if(args.activity==='mine'&&(!Number.isInteger(args.count)||args.count<1||args.count>20||args.continuous&&args.count!==1)){
  exit('error','init-error');return;
 }
 if(local.shared?.length){
  try{await loadLayers(local.shared);Object.assign(bank,local.layers)}
  catch(e){console.error(e);exit('error','asset-error');return}
  if(ended)return;
 }
 if(args.activity==='fight'){
  if(args.previous?.some(row=>row?.kit))addLocalEquipment(tables.items);
  args.room??='R01';
  try{
   if(args.room!=='R01'){
    if(!Object.hasOwn(local.packs,args.room))throw Error('Neznámá návštěva '+args.room);
    if(local.packs[args.room].embedded)local.look=local.packs[args.room].embedded;
    else{
    const script=document.createElement('script');
    script.src=local.packs[args.room].path;
    await new Promise((ok,fail)=>{script.onload=ok;script.onerror=fail;document.head.append(script)});
    if(ended)return;
    }
    applyLook(args.room);
   }
  }catch(e){console.error(e);exit('error','asset-error');return}
 }
 game=new Phaser.Game({parent:'stage',type:query.has('gl')?Phaser.WEBGL:Phaser.CANVAS,width:1280,height:720,
  transparent:true,backgroundColor:'rgba(0,0,0,0)',audio:{noAudio:true},banner:false,
  scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
  scene:[Entry,Fight,Results,BackToPier,LeaveDefeat,Quarry]});
 setupGameViewport(game,document.getElementById('stage'));
 if(query.has('kontrola')&&args.expedition!==true)globalThis.__kontrola=game;
 game.events.on('poststep',()=>{notify();if(scene)health?.frame()});
}
window.addEventListener('keydown',e=>{
 if(e.code!=='KeyP'||e.metaKey||e.ctrlKey||e.altKey)return;
 e.preventDefault();
 if(args?.expedition===true){e.stopImmediatePropagation();return}
 if(!e.repeat)exit('skipped');
},{capture:true});
if(direct){
 if(query.has('kontrola')&&query.has('tezba')&&query.has('plynule')){
  globalThis.__dalsi=owner=>{
   if(!ended&&scene?.waiting){scene.openTurn(owner);notify()}
  };
  globalThis.__konec=()=>{if(!ended&&scene?.waiting)exit('finished')};
 }
 const team=[{characterType:'girl_knight',color:1,hair:0,height:1}];
 if(query.has('dva'))team.push({characterType:'boy_knight',color:3,hair:4,height:2});
 start({activity:query.has('tezba')?'mine':'fight',room:query.get('mistnost')||'R01',continuous:query.has('plynule'),keepVisible:query.has('ponechat'),count:query.has('plynule')?1:4,owner:team.length,team,bands:[query.has('do20')?'E':'C','E']});
}else{
 window.addEventListener('message',ev=>{
  if(ev.source!==parent||origin!=='*'&&ev.origin!==origin||ev.data?.channel!==channel)return;
  if(ev.data.type==='start'||ev.data.type==='surface')fitSurface(ev.data.surface);
  const {type}=ev.data;
  if(type==='start')start(ev.data).catch(e=>{console.error(e);exit('error','init-error')});
  if(type==='pause')pause(ev.data.paused);
  if(type==='skip')exit('skipped');
  if(!ended&&args?.continuous&&scene?.waiting&&ev.data.turn===turn){
   if(type==='finish')exit('finished');
   if(type==='next'){scene.openTurn(ev.data.owner);notify()}
  }
 });
 send({type:'ready'});
}
