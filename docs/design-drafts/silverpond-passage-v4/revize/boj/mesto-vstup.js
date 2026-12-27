import {loadSheet,loadLayers} from './obraz.js';
import {fitSurface} from './plocha.js';
import {tokenItem} from '../../patro/zetony.js';
import {prepareShopD,mountShopD} from '../varianty/obchod/obchod-d.js';
import {prepareGuildC,mountGuildC} from '../varianty/cech/adapter.mjs';
import {registerRoom,animateRoom} from '../varianty/dilny/svetlo.js';
import Phaser from 'phaser';
import {ShopScene} from '../../../../../src/scenes/ShopScene';
import {GuildScene} from '../../../../../src/scenes/GuildScene';
import {CatacombTrialScene} from '../../../../../src/scenes/CatacombTrialScene';
import {FoxLessonScene} from '../../../../../src/scenes/FoxLessonScene';
import {CatacombProgressOverlay} from '../../../../../src/ui/CatacombProgressOverlay';
import {registerLoadedAnimations} from '../../../../../src/systems/SceneAssetPlugin';
import {uiTemplateLoader} from '../../../../../src/systems/UiTemplateLoader';
import {MasterySystem} from '../../../../../src/systems/MasterySystem';
import {MathEngine} from '../../../../../src/systems/MathEngine';
import {ProgressionSystem} from '../../../../../src/systems/ProgressionSystem';
import {practiceProfiles} from './profily.js';
import {addLocalEquipment,samplePurse} from './vystroj.js';
import {watchRuntime} from './dohled.js';

const local=globalThis.__training,box=document.body.dataset,channel='kamenohrad-board-v1';
const origin=location.origin,query=new URLSearchParams(location.search);
const workshops=query.get('interier')==='dilny';
const memory=new Map();
local.memory={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
function send(data){if(parent!==window)parent.postMessage({channel,...data},origin)}
local.sound=key=>send({type:'sound',key});
let args,game,profiles,health,paused=false,ended=false,previous='',nextCheck=0;

// Only the standalone author sample starts with a mastered module. There are
// no generated attempts, times, awards or answers in its exercise history.
const city={
 initialize(game,band,fresh){
  game.getPlayer().coins=samplePurse();
  if(!args.sample||!fresh)return;
  const data=game.getMasteryData();
  data.subAtoms[band+'1'].state='mastery';
  data.subAtoms[band+'2'].state='secure';
  data.subAtoms[band+'3'].state='training';
  if(args.team.length===1)data.comparisonChapter.status='exam_ready';
 },
 summary(rows,books,index){
  const stats=rows.map(({mathStats:m,band,kit:k,pending})=>({
   band,answers:m.totalAttempts+pending.length,correct:m.correctAnswers+pending.filter(a=>a.correct).length,mode:m.masteryData.practice?.mode,
   target:m.masteryData.practice?.targetId??m.masteryData.practice?.lastTargetId,sequence:m.masteryData.globalSolveSequence,
   coins:ProgressionSystem.getTotalCoinValue(k.coins),mana:k.mana,crystals:k.crystals?.crystals?.length,
   weapon:k.equippedWeapon,shield:k.equippedShield,
   preparation:k.preparation,fox:k.catacombFoxBonus,lessons:Object.keys(k.catacombFoxJourney?.lessons??{}),
   allocations:Object.values(k.catacombFoxJourney?.awards??{}).flatMap(a=>[a.I?.allocation,a.II?.allocation]),
   comparison:m.masteryData.comparisonChapter.status
  }));
  return {owner:index+1,stats,effects:books.map(b=>b.effects?.length??0),
   answers:stats.reduce((n,r,i)=>n+r.answers-books[i].base,0),
   correct:stats.reduce((n,r,i)=>n+r.correct-books[i].initialCorrect,0)};
 }
};
function current(){
 return game?.scene.getScenes(false).find(c=>c.sys.isActive()||c.sys.isPaused());
}
function view(scene){
 const key=scene?.scene.key;
 if(key==='ShopScene'){
  const prep=scene.preparationOverlay;
  if(prep?.isOpen)return ['charge',prep.root.getData('phase'),prep.kind];
  return ['shop',scene.selectedItem?'payment':'stock',scene.selectedItem?.id];
 }
 if(key==='FoxLessonScene')return ['lesson',scene.phase,scene.args?.ability];
 if(key==='CatacombTrialScene')return ['fox','trial',scene.args?.subAtomId];
 if(key==='GuildScene'){
  if(scene.practiceChoice)return ['practice','mode'];
  if(scene.children.getByName('catacombProgress')?.visible){
   const ui=CatacombProgressOverlay.forScene(scene);
   const page=ui.journey?'journey':ui.lesson?'entrance':'modules';
   return [page==='modules'?'practice':'fox',page,ui.target,ui.profile.slotIndex+1];
  }
  if(scene.masteryMapOverlay?.getIsVisible())return ['map','learning',null,scene.masteryMapOverlay.getSelectedSlotIndex()+1];
  if(scene.dailyProgressOverlay?.getIsVisible())return ['daily','daily',null,scene.dailyProgressOverlay.getSelectedSlotIndex()+1];
  if([scene.trialOverlay,scene.overviewOverlay,scene.resultsOverlay,scene.feedbackOverlay].some(o=>o?.visible))
   return ['exam',scene.trialState.phase,scene.currentMasteryExamTarget];
  return ['guild','hall',scene.currentMasteryExamTarget];
 }
 return [args?.activity,'boot'];
}
// Keep the receipt on the seat, even across a full ShopScene restart.
const redeemed=[];
const canTrade=i=>(args?.couriers?.[i]??args?.courier)===true&&!redeemed[i];
function state(){
 const [screen,phase,detail,viewOwner]=view(current());
 const summary=profiles?.summary(),index=(summary?.owner??1)-1;
 return {room:args?.room,screen,phase,detail,viewOwner,courier:canTrade(index),redeemed:redeemed[index]??'',...summary};
}
function report(force=false){
 if(!profiles||ended)return;
 const s=state(),id=JSON.stringify(s);
 if(!force&&previous===id)return;
 previous=id;box.state=id;
 send({type:'state',state:s,records:profiles.snapshots()});
}
function exit(outcome,reason){
 if(ended)return;
 ended=true;
 health?.dispose();
 let records,s;
 try{records=profiles?.flush();s=state()}catch(e){console.error(e);outcome='error';reason??='profile-error'}
 box.outcome=outcome;
 send({type:'exit',state:reason?{...s,reason}:s,outcome,records});
 // Destroying the whole embedded game skips the normal scene SHUTDOWN.
 // Release the board's document visibility listener while the answer
 // controls still exist, even if the player leaves during a correction.
 const scene=current();
 const boards=new Set([scene?.preparationOverlay?.mathBoard,scene?.illustratedTrialBoard,scene?.round?.board,scene?.mathBoard]);
 for(const board of boards)board?.dispose?.();
 game?.destroy(true);
}
function pause(flag){
 paused=!!flag;
 health?.pause(paused);
 const scene=current();
 if(!scene||scene.scene.key==='Entry')return;
 if(paused&&scene.sys.isActive())scene.sys.pause();
 else if(!paused&&scene.sys.isPaused())scene.sys.resume();
}

// Capture only the observatory's first accepted answers. The preview
// demonstration and corrected taps never pass through this callback.
const testId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
function observeRound(scene,lesson){
 if(!scene.round)return;
 const {callbacks}=scene.round,accept=callbacks.onAnswer,engine=new MathEngine(scene.registry);
 const {targetId,ability,subAtomId,examType,speedStage}=scene.args;
 const test={id:testId(),stage:lesson?'lesson':speedStage||examType,target:lesson?targetId:subAtomId,...(lesson?{ability}:{})};
 scene.paper=test;
 const first=scene.round.questions.map(p=>p.masteryKey??{id:p.id,stage:p.comparisonMeta?.stage,
   representation:p.comparisonMeta?.representation,left:p.comparisonMeta?.leftValue,right:p.comparisonMeta?.rightValue});
 let count=0;
 callbacks.onAnswer=answer=>{
  if(!scene.owner.isCurrent())return accept(answer);
  engine.recordResultForProblem(answer.problem.id,answer.correct);
  const context=lesson||examType==='fluency_challenge'?'fluency':'mastery_challenge';
  if(args.expedition){
   profiles.accepted(answer,context,{seat:scene.owner.slot,test:count++?test:{...test,first}});
   if(lesson){
    const m=MasterySystem.getInstance(),{problem,correct,responseTimeMs,assisted}=answer;
    if(problem.masteryKey)m.recordSolve(problem.masteryKey,correct,responseTimeMs,context,assisted);
    if(problem.comparisonMeta)m.recordComparisonSolve(problem,correct,responseTimeMs,assisted);
    scene.owner.save();
   }
  }
  accept(answer);
  if(args.expedition)report(true);
 };
 if(!lesson){
  const resolve=callbacks.onResolve;
  callbacks.onResolve=batch=>{
   const granted=resolve(batch);
   if(args.expedition&&count){
    profiles.effect(scene.owner.slot,{kind:'trialEnd',id:test.id,granted,expired:batch.expired});
    report(true);
   }
   return granted;
  };
 }
}
class Lesson extends FoxLessonScene{
 create(){super.create();observeRound(this,true)}
 useAbility(){
  const before=this.phase;
  super.useAbility();
  if(args.expedition&&before==='demo'&&this.phase==='effect'&&this.paper){
   profiles.effect(this.owner.slot,{kind:'trialEnd',id:this.paper.id,granted:true});
   report(true);
  }
 }
}
class Trial extends CatacombTrialScene{create(){super.create();observeRound(this,false)}}
class Shop extends ShopScene{
 constructor(){super({backSceneKey:'Return',cityId:'kamenohrad',showGuides:false})}
 create(){
  super.create();
  if(workshops){
   mountShopD(this);
   animateRoom(this,'shop');
  }else if(query.get('interier')==='hora'){
   // Look through the counter arch at the same lit gallery as the walk.
   // The view travels with the scene's background and sits under the till.
   const bg=this.sceneBuilder.get('new-shop-bg'),win=local.city.bank.windowHost;
   const [u,v,w,h]=win.source;
   const x=bg.x-bg.displayWidth/2+win.x,y=bg.y-bg.displayHeight/2+win.y;
   const scale=Math.max(win.width/w,win.height/h);
   const mask=this.make.graphics({x,y,add:false}).fillStyle(0xffffff);
   mask.fillPoints(win.contour.map(([x,y])=>({x,y})),true);
   const shape=mask.createGeometryMask();
   this.add.image(x-u*scale,y-v*scale,'terraceView').setOrigin(0)
    .setScale(scale).setDepth(win.depth).setMask(shape);
   this.events.once('shutdown',()=>{shape.destroy();mask.destroy()});
  }
  if(args.courier){
   const h=local.city.bank.paymentHost,t=this.paymentArea;
   const token=this.add.image(t.x,t.y,'courier').setDepth(h.depth).setVisible(false);
   token.setScale(Math.min(h.width/token.width,h.height/token.height));
   const refresh=()=>token.setVisible(!!this.selectedItem?.courier&&canTrade(this.gameState.getActiveSlotIndex())&&!this.preparationOverlay?.isOpen);
   this.events.on('postupdate',refresh);
   this.events.once('shutdown',()=>this.events.off('postupdate',refresh));
  }
  const h=this.sceneBuilder.get('counter');
  this.children.getByName('coopSwitch')?.setPosition(h.x,h.y);
  // The shop awards a rune on confirmation. Persist only the accepted answer
  // if the author moves on during the feedback before that confirmation.
  const prep=this.preparationOverlay;
  prep.mathBoard.setFirstAnswerCallback(answer=>profiles.accepted(answer,'shop_prep_'+prep.kind));
 }
 offerForItem(item){
  const kind=item.type==='weapon'?'sword':'shield';
  const trade=canTrade(this.gameState.getActiveSlotIndex())&&tokenItem(this.gameState.getPlayer(),kind)?.key===item.id;
  return trade?{...item,courier:true,price:0}:item;
 }
 onPurchaseCompleted(item){
  if(args.expedition){
   profiles.effect(this.gameState.getActiveSlotIndex(),{kind:'purchase',item:item.id,courier:item.courier===true});
  }
  if(item.courier){
   redeemed[this.gameState.getActiveSlotIndex()]=item.id;
   report(true);
  }
 }
}
class Guild extends GuildScene{
 recordTrialAnswer(choice,ms){
  if(!args.expedition||!this.currentTrialProblem||!this.currentMasteryExamTarget)return super.recordTrialAnswer(choice,ms);
  const state=this.trialState,n=state.results.length;
  if(!n)this.paper={id:testId(),exam:true,target:this.currentMasteryExamTarget,stage:this.currentMasteryExamType};
  const context=this.getMasteryExamContext(),seat=this.gameState.getActiveSlotIndex();
  super.recordTrialAnswer(choice,ms);
  const result=state.results[n];
  if(result){
   profiles.accepted({problem:result.problem,correct:result.wasCorrect,responseTimeMs:result.timeSpent*1000,
    assisted:false},context,{seat,test:this.paper});
   report(true);
  }
 }
 applyMasteryExamResult(){
  super.applyMasteryExamResult();
  if(args.expedition&&this.paper){
   profiles.effect(this.gameState.getActiveSlotIndex(),{kind:'examEnd',id:this.paper.id});
   report(true);this.paper=null;
  }
 }
 constructor(){super({backSceneKey:'Return',showGuides:false})}
 create(options){
  super.create(options);
  if(workshops){
   mountGuildC(this);
   animateRoom(this,'guild');
   return;
  }
  // Unlike the original hall, the approved book plate has no painted black
  // board under this host. Match the inset of the neighboring game panel.
  const spot=this.sceneBuilder.get('challengePanelHost'),panel=this.children.getByName('nextExamProgressPanel');
  const board=this.children.list.find(h=>h.type==='Rectangle'&&h.x===spot.x&&h.y===spot.y);
  if(board&&panel)board.setFillStyle(panel.fillColor,panel.fillAlpha);
 }
}
class Leave extends Phaser.Scene{
 constructor(){super('Return')}
 create(){exit('finished')}
}
class Entry extends Phaser.Scene{
 constructor(){super('Entry')}
 preload(){
  health?.monitor(this.game.canvas);
  const {templates,bank,tables}=local.city;
  if(workshops){
   tables.scenes=args.activity==='guild'?prepareGuildC(tables.scenes,templates,bank.hallC):prepareShopD(tables.scenes,templates,bank.shopD);
   Object.assign(tables.textures.images,local.city.enamel);
   registerRoom(args.activity,tables,bank);
  }else if(args.activity==='guild'&&query.get('interier')==='hora'&&bank.hallB){
   tables.textures.images['interior-guild']=bank.hallB.path;
   tables.scenes.scenes.GuildScene.elements.find(h=>h.id==='interior').scale=bank.hallB.scale;
  }
  if(args.activity==='shop')addLocalEquipment(local.common.items);
  for(const [key,value] of Object.entries({...local.common,...tables}))this.cache.json.add(key,value);
  this.registry.set('nineSlices',local.nine);
  uiTemplateLoader.templates=new Map(templates.map(t=>[t.id,t]));
  uiTemplateLoader.loaded=true;
  this.load.once('loaderror',event=>{console.error('Chybí textura',event.key);exit('error','asset-error')});
  for(const [key,path] of Object.entries(tables.textures.images))this.load.image(key,bank[path]);
  for(const [key,def] of Object.entries(tables.textures.spritesheets)){
   const {frameWidth,frameHeight,frameCount}=def;
   this.load.spritesheet(key,bank[def.path],{frameWidth,frameHeight,...(frameCount?{endFrame:frameCount-1}:{})});
  }
 }
 create(){
  registerLoadedAnimations(this);
  profiles=practiceProfiles(args,this.registry,city);
  if(args.owner===2&&args.team.length===2)profiles.activate(1);
  this.scene.start(args.activity==='shop'?'ShopScene':'GuildScene');
 }
}
async function start(options){
 if(args||ended)return;
 args=options;paused=!!args.paused;
 health=watchRuntime(reason=>exit('error',reason));health.pause(paused);
 if(!Object.hasOwn(local.packs,args.activity)){exit('error');return}
 await Promise.all([loadSheet(local.packs[args.activity]),loadLayers(local.parts?.[args.activity])]);
 Object.assign(local.city.bank,local.layers);
 local.prepareActors=()=>local.parts?.observatory?loadSheet(local.parts.observatory):Promise.resolve();
 if(workshops&&local.city.face){
  // Supply an actual font, with composable Czech characters and tabular
  // numbers. Wait for it before the very first Phaser text measurement.
  const source=Uint8Array.from(atob(local.city.face),c=>c.charCodeAt(0));
  const typeface=new FontFace('Kamenohrad',source);
  await typeface.load();document.fonts.add(typeface);
 }
 if(ended)return;
 game=new Phaser.Game({parent:'stage',type:query.has('gl')?Phaser.WEBGL:Phaser.CANVAS,width:1280,height:720,
  transparent:true,backgroundColor:'rgba(0,0,0,0)',audio:{noAudio:true},banner:false,autoFocus:false,
  scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
  scene:[Entry,Shop,Guild,Lesson,Trial,Leave]});
 if(query.has('kontrola')&&!args.expedition)globalThis.__kontrola=game;
 game.events.on('poststep',time=>{
  if(ended||time<nextCheck)return;
  nextCheck=time+125;
  if(paused)pause(true);
  report();
  if(profiles)health.frame();
 });
}
addEventListener('keydown',e=>{
 if(!args?.expedition&&e.code==='KeyP'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)exit('skipped');
});
addEventListener('message',ev=>{
 if(ev.source!==parent||ev.origin!==origin||ev.data?.channel!==channel||ended)return;
 if(ev.data.type==='start'||ev.data.type==='surface')fitSurface(ev.data.surface);
 if(ev.data.type==='start')start(ev.data).catch(e=>{console.error(e);exit('error','init-error')});
 if(ev.data.type==='pause')pause(ev.data.paused);
 if(ev.data.type==='skip'&&!args?.expedition)exit('skipped');
});
send({type:'ready',units:Object.fromEntries(['copper','silver','gold','pouch']
 .map(unit=>[unit,ProgressionSystem.getTotalCoinValue({[unit]:1})]))});
