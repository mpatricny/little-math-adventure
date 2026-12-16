import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {readFile} from 'node:fs/promises';
import {EventEmitter} from 'node:events';
import {isolatedBundle,file} from './izolace.mjs';
import {noDrops} from './ritual-moduly.mjs';
import {fitSurface} from './plocha.js';
import {expeditionKit} from './dilna.js';

// Only the learning/profile modules run in memory. All game saves resolve to
// the same temporary Map as in the sandbox. Never read a slot from disk.
const fixtures={name:'training-expedition',setup(b){
 b.onResolve({filter:/expedition-test\.js$/},args=>({path:args.path,namespace:'training-expedition'}));
 b.onLoad({filter:/.*/,namespace:'training-expedition'},()=>({resolveDir:file('.'),contents:`
  import {practiceProfiles} from './profily.js';
  import {SaveSystem} from './pamet.js';
  import {GameStateManager} from '../../../../../src/systems/GameStateManager';
  import {PlacementInitializer} from '../../../../../src/systems/PlacementInitializer';
  import {getFoxJourney} from '../../../../../src/systems/FoxAbilitySystem';
  import {MathEngine} from '../../../../../src/systems/MathEngine';
  import {ProblemDatabase} from '../../../../../src/systems/ProblemDatabase';
  import {getOpenPracticeTargets} from '../../../../../src/systems/PracticeProgress';
  const game=GameStateManager.getInstance();
  globalThis.api={game,practiceProfiles,SaveSystem,MathEngine,getFoxJourney,getOpenPracticeTargets,
   atom:problem=>ProblemDatabase.getInstance().getProblemByKey(problem.masteryKey)?.subAtomId,
   sample(frontier,start,target,n){
    game.reset('girl_knight','Fixture',0);
    PlacementInitializer.applyBandSelection(frontier,game);
    const stats=game.getMathStats(),data=stats.masteryData;
    stats.totalAttempts=n;stats.correctAnswers=n-1;
    data.selectedStartBand=start;data.comparisonChapter.status='complete';
    data.practice={mode:'practice',pinnedTargetId:target,introductionSeen:true};
    data.globalSolveSequence=n;
    return structuredClone(stats);
   }};
 `}));
}};
const code=await isolatedBundle('expedition-test.js',['systems/CoopSessionManager','systems/MathEngine','systems/MasterySystem'],[fixtures,noDrops]);
function isolated(){
 const context={console:{...console,log(){}},structuredClone,crypto,performance,__training:{memory:new Map()}};
 return runInNewContext(code+';api',context);
}
const sample=isolated().sample;
const kit={
 name:'private',gameplayProfileId:'private',coins:{gold:3},level:4,hp:13,maxHp:18,status:'healthy',
 attack:6,attackPowerVersion:1,defense:2,potions:1,equippedWeapon:'sword_iron',equippedShield:'shield_steel',
 preparation:{kind:'shield',charges:1,extra:'private'},activePet:'pet_catacomb_A',catacombFoxBonus:2,
 catacombFoxJourney:{version:1,
  awards:{B2:{I:{evidenceId:'private',earnedAt:4,allocation:'heal'},II:{evidenceId:'private',earnedAt:5,allocation:'strike'}}},
  lessons:{shield:{targetId:'B2',earnedAt:10,evidenceId:'private-2'}}},
 foxAbilityBattle:{id:'private'},ownedPets:['private'],unlockedPets:['private']
};
const previous=[
 {expedition:true,band:'E',mathStats:sample('C','A','B2',31),kit,attempts:[{}],pending:[{}]},
 {expedition:true,band:'C',mathStats:sample('F','D','E3',45),kit:{attack:5,hp:14,maxHp:14,activePet:null}}
];
function start(rows=previous){
 const api=isolated(),team=rows.map(()=>({}));
 const profiles=api.practiceProfiles({expedition:true,team,previous:rows,bands:['E','C']},new Map());
 return {...api,profiles,team};
}
const source=async name=>(await readFile(file(name),'utf8')).replace(/^import .*$/gm,'').replace(/^export class /gm,'class ');
const quarry=await source('tezba.js');
// Run MiningBoard's actual selection logic, replacing only the renderer.
function mining({profiles,SaveSystem,MathEngine,team},owner,count=4){
 const MiningBoard=runInNewContext(quarry+';MiningBoard',{
  Phaser:{Scene:class{}},SaveSystem,MathEngine,playerIdentity:p=>p,visiblePlayerIdentity:p=>p,
  outfitPortrait:()=>null,playerPortrait:()=>null,SceneBuilder:class{buildScene(){}get(){return {}}},
  MathBoard:class{setDamageDisplayEnabled(){}setNumberIntroductionProvider(){}show(set){this.set=set}}
 });
 const board=new MiningBoard();board.registry=new Map();
 board.create({profiles,team,owner,count,expedition:true});
 return board.mathBoard.set;
}
const evidence=(problem,correct=true)=>({problem,correct,responseTimeMs:2222,assisted:!correct});
const copy=profiles=>structuredClone(profiles.snapshots());

test('The portable kit has no identities, checkpoints or rewards and keeps the original fox powers',()=>{
 const projected=expeditionKit(kit);
 assert(!JSON.stringify(projected).includes('private'));
 assert(!projected.coins&&!projected.foxAbilityBattle);
 assert.deepEqual(expeditionKit(projected),projected);
 assert.equal(kit.catacombFoxJourney.awards.B2.I.evidenceId,'private');
 const {profiles,getFoxJourney,game}=start();
 assert.deepEqual(getFoxJourney(game.getPlayer()),getFoxJourney(kit));
 const [a,b]=copy(profiles);
 assert(!JSON.stringify(a.kit).includes('private'));
 assert.deepEqual(a.kit.ownedPets,['pet_catacomb_A']);
 assert.deepEqual(a.kit.preparation,{kind:'shield',charges:1});
 assert.equal(a.kit.equippedWeapon,'sword_iron');
 assert.equal(a.kit.hp,13);assert.equal(a.kit.attack,6);
 assert.equal(b.kit.activePet,null);assert.equal(b.kit.equippedWeapon,null);
 assert.equal(b.kit.maxHp,14);assert.equal(b.kit.attack,5);
});
test('The original A and D starts, active B2 and E3 targets and evidence survive swapping seats',async()=>{
 const api=start(),{profiles,atom}=api;
 await new Promise(resolve=>setImmediate(resolve));
 const rows=copy(profiles);
 assert.deepEqual(rows.map(row=>row.band),['C','E']);
 assert.deepEqual(rows.map(row=>row.mathStats.masteryData.selectedStartBand),['A','D']);
 assert.deepEqual(rows.map(row=>row.mathStats.masteryData.practice.pinnedTargetId),['B2','E3']);
 assert.deepEqual(rows.map(row=>row.mathStats.masteryData.globalSolveSequence),[31,45]);
 for(const owner of [1,2,1,2]){
  for(const problem of mining(api,owner))assert.equal(atom(problem),owner===1?'B2':'E3');
 }
 assert.deepEqual(copy(profiles).map(({attempts,pending})=>[attempts,pending]),[[[],[]],[[],[]]]);
});
test('Unpinned selection follows earned fox tiers, even when both seats are swapped',()=>{
 const {getOpenPracticeTargets}=isolated();
 const pair=structuredClone(previous).reverse();
 for(const {kit,mathStats:{masteryData:data}} of pair){
  const targets=getOpenPracticeTargets(data),stop=targets.indexOf(data.practice.pinnedTargetId);
  assert(stop>0);
  data.practice.targetId=data.practice.pinnedTargetId;
  delete data.practice.pinnedTargetId;
  const awards={};
  for(const key of targets.slice(0,stop))awards[key]={
   I:{earnedAt:4,evidenceId:'first-'+key},II:{earnedAt:5,evidenceId:'second-'+key}
  };
  kit.catacombFoxJourney={version:1,awards};kit.activePet='pet_catacomb_A';
 }
 const api=start(pair);
 assert.deepEqual(copy(api.profiles).map(row=>row.band),['E','C']);
 for(const owner of [1,2,1])for(const question of mining(api,owner))assert.equal(api.atom(question),owner===1?'E3':'B2');
});
test('Accepted answers are cumulative and belong only to their player, even before acknowledgement',()=>{
 const api=start(),{profiles,MathEngine}=api;
 const answers=mining(api,1);
 profiles.accepted(evidence(answers[0]),'attack');
 const sent=copy(profiles);
 assert.equal(sent[0].pending.length,1);assert.equal(sent[0].attempts.length,1);
 // BattleScene already committed this answer, without calling profiles.flush.
 new MathEngine(new Map()).recordResultForProblem(answers[0].id,true);
 profiles.activate(0).recordSolve(answers[0].masteryKey,true,2222,'battle',false);
 assert.equal(copy(profiles)[0].pending.length,0);
 profiles.accepted(evidence({...answers[1],source:'sword'}),'attack');
 profiles.accepted(evidence(answers[2],false),'block');
 const other=mining(api,2);
 profiles.accepted(evidence(other[0]),'pet');
 profiles.accepted(evidence(other[1]),'mine');
 const first=structuredClone(profiles.flush()),again=structuredClone(profiles.flush());
 assert.deepEqual(first,again);
 assert.deepEqual(first.map(row=>row.mathStats.totalAttempts),[34,47]);
 assert.deepEqual(first.map(row=>row.mathStats.correctAnswers),[32,46]);
 assert.deepEqual(first.map(row=>row.attempts.map(a=>a.ordinal)),[[32,33,34],[46,47]]);
 assert.deepEqual(first.map(row=>row.attempts.map(a=>a.context)),[['battle','battle_sword','battle_block'],['battle_pet','mining']]);
 assert(first[0].attempts[2].assisted);
 assert.deepEqual(first[1].attempts[0].problem.operand1,other[0].operand1);
 assert(!('answer' in first[0].attempts[0].problem));
 assert.equal(sent[0].attempts.length,1);
 const restored=start(first);
 assert.deepEqual(copy(restored.profiles).map(row=>row.attempts),[[],[]]);
 restored.profiles.accepted(evidence(mining(restored,1,1)[0]),'mine');
 assert.equal(copy(restored.profiles)[0].attempts[0].ordinal,35);
});
test('Solo comparison preserves the chapter and records only the first response',()=>{
 const solo=structuredClone(previous[0]);
 solo.mathStats.masteryData.practice.pinnedTargetId='comparison_symbols';
 const api=start([solo]),{profiles}=api;
 const [question]=mining(api,1,1);
 assert(question.comparisonMeta);
 profiles.accepted(evidence(question,false),'mine');
 const [row]=structuredClone(profiles.flush());
 assert.deepEqual(row.attempts[0].problem.comparisonMeta,structuredClone(question.comparisonMeta));
 assert.equal(row.mathStats.totalAttempts,32);
 assert.equal(row.mathStats.masteryData.comparisonChapter.attempts.length,1);
});
test('Missing expedition inputs fail closed and anonymous practice never emits expedition records',()=>{
 assert.throws(()=>start([{band:'C',expedition:true,kit:{}}]));
 assert.throws(()=>start([null]));
 const api=isolated(),profiles=api.practiceProfiles({team:[{}],bands:['C']},new Map());
 const [row]=copy(profiles);
 assert(!('attempts' in row||'expedition' in row));
});

// No DOM, real iframe, game bundle or external transport. Dispatch the
// actual sandbox event handlers against the minimal host/scene interfaces.
const input=await source('hra-vstup.js');
function boot(expedition){
 const events=new EventEmitter(),sent=[],routes=[];
 const window={addEventListener:(type,fn)=>events.on(type,fn)};
 const location={origin:'https://test.invalid',search:'?kontrola'};
 const parent={postMessage:data=>sent.push(data)};
 const dispatch=data=>events.emit('message',{source:parent,origin:location.origin,data:{channel:'kamenohrad-board-v1',...data}});
 let scenes;
 class Scene{
  input=new EventEmitter();
  events=new EventEmitter();
  sys={isActive:()=>true};
  scene={start:key=>routes.push(key)};
  time={delayedCall:(_,fn)=>{this.later=fn}};
 }
 class VictoryScene extends Scene{
  create(){this.ready=false}
  returnToNextScene(){if(this.ready){this.ready=false;this.scene.start('BackToPier')}}
 }
 class BattleScene extends Scene{onEnterDefeat(){this.penalty=true}}
 class Game{
  constructor(options){scenes=Object.fromEntries(options.scene.map(fn=>[fn.name,fn]))}
  events=new EventEmitter();
  destroy(){}
 }
 const env={window,parent,location,fitSurface,URLSearchParams,document:{body:{dataset:{}},getElementById:id=>({id})},__training:{},console,
  setupGameViewport(game,stage){assert(game instanceof Game);assert.equal(stage.id,'stage')},
  Phaser:{Scene,Game,Scale:{}},BattleScene,VictoryScene,MiningBoard:Scene,
  watchRuntime:()=>({pause(){},dispose(){}})};
 runInNewContext(input,env);
 dispatch({type:'skip'}); // No active session yet.
 dispatch({type:'start',expedition,activity:'mine',count:1});
 function key(repeat=false){
  let blocked=false;
  events.emit('keydown',{code:'KeyP',repeat,preventDefault(){},stopImmediatePropagation(){blocked=true}});
  return blocked;
 }
 return {env,dispatch,key,scenes,sent,routes};
}
test('An expedition cannot skip via P, key repeat or its parent, while a review session still can',()=>{
 const child=boot(true);
 assert(!child.env.__kontrola);
 assert(child.key());assert(child.key(true));child.dispatch({type:'skip'});
 assert(!child.sent.some(e=>e.type==='exit'));
 const guest=boot(false);
 guest.key();
 assert.equal(guest.sent.at(-1).outcome,'skipped');
});
test('The victory input gate and owner tabs still work, and defeat accepts taps only after its penalty',()=>{
 const {scenes,routes}=boot(true);
 const results=new scenes.Results();
 results.create();results.input.emit('pointerup',{},[]);
 results.ready=true;results.input.emit('pointerup',{},[{tab:true}]);
 assert.deepEqual(routes,[]);
 results.input.emit('pointerup',{},[]);results.input.emit('pointerup',{},[]);
 assert.deepEqual(routes,['BackToPier']);
 results.events.emit('shutdown');
 assert.equal(results.input.listenerCount('pointerup'),0);
 const battle=new scenes.Fight();
 battle.onEnterDefeat();assert(battle.penalty);
 battle.input.emit('pointerup');assert.equal(routes.length,1);
 battle.later();battle.input.emit('pointerup');battle.input.emit('pointerup');
 assert.deepEqual(routes,['BackToPier','ForestMapScene']);
});
