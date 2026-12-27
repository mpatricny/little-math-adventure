import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {data,file,isolatedBundle} from './izolace.mjs';

// Run the actual production methods in Node, with no canvas, network, player
// store, renderer or game bundle. Only drawing and the tween clock are mocked.
const fixtures={name:'turn-audit',setup(b){
 b.onResolve({filter:/turn-test\.js$/},args=>({path:args.path,namespace:'turn-audit'}));
 b.onResolve({filter:/^phaser$/},args=>({path:args.path,namespace:'headless'}));
 b.onLoad({filter:/.*/,namespace:'headless'},()=>({contents:`
  // BattleScene.init restores input when a new encounter begins.
  function Scene(){this.input={enabled:false}}
  const stub=new Proxy(Scene,{get:(t,k)=>k==='prototype'?t.prototype:k==='UUID'?()=>'test':stub});
  export default stub;
 `}));
 b.onLoad({filter:/.*/,namespace:'turn-audit'},()=>({resolveDir:file('.'),contents:`
  import {setIncoming} from './odolnost.js';
  import {roundAttacks} from './obtiznost.js';
  import {prepareEncounter} from './stret.js';
  import {practiceProfiles} from './profily.js';
  import {BattleScene} from '../../../../../src/scenes/BattleScene';
  import {TurnManager} from '../../../../../src/battle/TurnManager';
  import {MathBoard} from '../../../../../src/ui/MathBoard';
  import {GameStateManager} from '../../../../../src/systems/GameStateManager';
  import {PlacementInitializer} from '../../../../../src/systems/PlacementInitializer';
  import {ProblemDatabase} from '../../../../../src/systems/ProblemDatabase';
  import {MathEngine} from '../../../../../src/systems/MathEngine';
  import {PersonalBattleBonuses,PERSONAL_BONUS_CONFIG} from '../../../../../src/systems/PersonalBattleBonuses';
  import {resolveDamageAfterDefense} from '../../../../../src/systems/CombatDamageSystem';
  import {applyProblemComplexityDamage} from '../../../../../src/systems/ProblemComplexity';
  import {getPetAttackPower} from '../../../../../src/systems/CatacombPetProgress';
  import {collectLearningAttempts,retainLearningHistory} from '../../../../../src/systems/LearningHistory';
  import {getLearningLevel} from '../../../../../src/systems/LearningProgress';
  globalThis.api={setIncoming,roundAttacks,prepareEncounter,practiceProfiles,BattleScene,MathBoard,TurnManager,MathEngine,
   tuning:PERSONAL_BONUS_CONFIG,PersonalBattleBonuses,resolveDamageAfterDefense,getPetAttackPower,applyProblemComplexityDamage,
   collectLearningAttempts,retainLearningHistory,getLearningLevel,PlacementInitializer,
   game:GameStateManager.getInstance(),db:ProblemDatabase.getInstance()};
 `}));
}};
const code=await isolatedBundle('turn-test.js',['scenes/BattleScene','battle/TurnManager','ui/MathBoard','systems/PersonalBattleBonuses'],[fixtures]);
function isolated(){
 const env={console:{...console,log(){}},structuredClone,crypto,performance,__training:{memory:new Map()}};
 return runInNewContext(code+';api',env);
}
const original={};
for(const name of ['enemies','encounters','items','pets'])original[name]=await data(name);
const samples=isolated();
const enemy=id=>original.enemies.find(e=>e.id===id);
const gear=id=>original.items.find(e=>e.id===id);
const fox=original.pets.find(e=>e.id==='pet_catacomb_A');
const art={name:'Test'},look={spriteKey:'fixture-sheet',animPrefix:'fixture',scale:1};
const noop=()=>{};
function sample(level,target,pace,kit={}){
 const {game,db,PlacementInitializer,getLearningLevel,tuning,retainLearningHistory}=samples;
 game.reset('girl_knight','Fixture',0);
 const frontier=target==='B2'?'C':'F';
 PlacementInitializer.applyBandSelection(frontier,game);
 const stats=game.getMathStats(),data=stats.masteryData;
 data.selectedStartBand=frontier==='C'?'A':'D';data.comparisonChapter.status='complete';
 data.practice={mode:'practice',targetId:target,pinnedTargetId:target,introductionSeen:true};
 for(let i=1;getLearningLevel(data)<level;i++)data.subAtoms[frontier+i].state='secure';
 assert.equal(getLearningLevel(data),level);
 const byForm=new Map(db.getAllProblems(target).map(problem=>[problem.form,problem]));
 for(const [form,problem] of byForm){
  const problemKey=problem.key??problem.problemKey;
  assert(problemKey);
  const record={problemKey,form,subAtomId:target,attempts:[]};
  data.problemRecords[problemKey]=record;
  const add=(ms,extras={})=>{
   const sequenceIndex=++data.globalSolveSequence,answeredAt=1700000000000+sequenceIndex;
   record.attempts.push({correct:true,sequenceIndex,timestamp:answeredAt+3000,responseTimeMs:ms+200,
    context:'battle',observation:{answeredAt,responseTimeMs:ms,clockQuality:'normal',assisted:false},...extras});
  };
  for(let n=0;n<tuning.minimumHistory;n++)add(pace);
  for(const context of ['lake','underwater_bell'])add(65000,{context});
  add(59000,{assisted:true});add(70000,{correct:false});add(90000,{synthetic:true});
  add(58000,{observation:{clockQuality:'uncertain',responseTimeMs:58000}});
 }
 retainLearningHistory(data);
 stats.totalAttempts=data.globalSolveSequence;stats.correctAnswers=stats.totalAttempts-byForm.size;
 return {band:frontier==='C'?'C':'E',expedition:true,mathStats:structuredClone(stats),
  kit:{level,attack:level,attackPowerVersion:1,hp:30,maxHp:30,status:'healthy',
   equippedWeapon:'sword_silverpond_depth',equippedShield:'shield_silverpond_depth',
   activePet:fox.id,catacombFoxBonus:4,...kit}};
}
const pair=[sample(12,'B2',8000),sample(13,'E3',2000)];
function fight(previous=pair,room='T01'){
 const api=isolated(),tables=structuredClone(original),registry=new Map();
 const profiles=api.practiceProfiles({expedition:true,activity:'fight',team:previous.map(()=>({})),previous},registry);
 const slots=profiles.snapshots(),equipment=slots.map(row=>row.kit);
 const encounter=api.prepareEncounter(tables,room,art,look,slots);
 const scene=new (class extends api.BattleScene{
  onEnterEnemyTurn(){super.onEnterEnemyTurn();api.setIncoming(this,encounter.forecast)}
 })();
 scene.cache={json:{get:key=>tables[key]}};scene.registry=registry;
 scene.init({...encounter.input,mode:'journey',returnScene:'BackToPier'});
 const {battleState:state,coopSession:coop}=scene;
 scene.mathEngine=new api.MathEngine(registry);
 scene.coopMasteryA=coop.getPlayerAMasteryData();
 scene.coopMasteryB=coop.getPlayerBMasteryData();
 if(equipment[1]){state.playerBHp=equipment[1].hp;state.playerBMaxHp=equipment[1].maxHp}
 scene.turnManager=new api.TurnManager(state,scene);
 scene.time={delayedCall:noop};
 scene.beginConfirmedBattle();
 return {api,profiles,scene,state,coop,tables,encounter,equipment};
}

test('Timing evidence is grouped by owner, skill and form and uses the original answer clock only once',()=>{
 const {api,scene,profiles}=fight();
 for(const [i,record] of profiles.snapshots().entries()){
  const data=record.mathStats.masteryData;
  const history=api.collectLearningAttempts(data);
  assert.equal(history.length,data.learningHistory.attempts.length);
  const baseline=scene.personalBonuses[i?'B':'A'].exportCheckpoint().baselines;
  assert(baseline.length);
  assert.deepEqual(baseline,new api.PersonalBattleBonuses(pair[i].mathStats.masteryData,pair[i].kit).exportCheckpoint().baselines);
  for(const [group,ms] of baseline){
   assert(group.startsWith(i?'E3:':'B2:'));
   assert.equal(ms,i?2000:8000);
  }
 }
});

const weak=pair.map(row=>({...row,kit:{...row.kit,attack:4,equippedWeapon:'sword_iron',equippedShield:'shield_iron',activePet:null}}));
test('T01 always pays more for the stronger roster, solo and together',()=>{
 for(const count of [1,2]){
  const normal=fight(weak.slice(0,count),'T01').scene.enemyDefs;
  const strong=fight(pair.slice(0,count),'T01').scene.enemyDefs;
  const total=(foes,index)=>foes.reduce((sum,e)=>sum+e.goldReward[index],0);
  assert.equal(total(normal,1),normal.reduce((sum,e)=>sum+enemy(e.id).goldReward[1],0));
  assert(total(strong,0)>total(normal,1),count+' player(s): strong minimum must beat normal maximum');
 }
});

test('Base combat attributes come from the right tier and the battle honors the calibrated catalogue HP',()=>{
 for(const [room,base,strong] of [
  ['R01','silverpond_bubble_crab','silverpond_bubble_crab_deep'],
  ['T01','ancient_treant','silverpond_mill_turtle_deep'],
  ['F03','silverpond_armored_seahorse','silverpond_armored_seahorse'],
  ['T03','silverpond_silverfin_scalefish','silverpond_silverfin_scalefish_deep'],
  ['F02','silverpond_bubble_crab_deep','silverpond_bubble_crab_deep']
 ]){
  const first=fight(weak,room),current=fight(pair,room);
  assert.equal(first.scene.enemyDefs[0].id,base,room);
  assert.equal(current.scene.enemyDefs[0].id,strong,room);
  assert.equal(first.state.enemies.length,current.state.enemies.length);
  assert.equal(first.state.enemies[0].spriteKey,current.state.enemies[0].spriteKey);
  assert.equal(first.scene.enemyDefs[0].scale,current.scene.enemyDefs[0].scale);
  for(const actor of current.state.enemies){
   const source=enemy(strong);
   assert.equal(actor.attack,source.attack);assert.equal(actor.defense,source.defense);
   const policy=current.scene.encounterId&&current.scene.encounterCatalog.getJourneyEncounterById(current.scene.encounterId).multiplayerPolicy;
   const factor=original.encounters.multiplayerPolicies[policy]?.nonBossHpScale??1;
   const budget=room==='R01'?current.encounter.input.enemyDefs[0]:current.tables.enemies.find(e=>e.id===strong);
   assert.equal(actor.hp,Math.ceil(budget.hp*factor),room);
   assert(actor.hp>0);
  }
 }
});

function answers(f,problems,{ms=3500,correct=true,assisted=false,defense=null}={}){
 const {api,profiles,scene,coop}=f;
 const board=Object.assign(Object.create(api.MathBoard.prototype),{
  scene,problems,defense,sequential:true,container:{visible:true},hintContainer:{removeAll:noop},
  comparisonHelpButton:{root:{setVisible:noop}},notifyActiveProblemChanged:noop,updateSequentialProgress:noop,
  sequentialView:{showSpeedBonus:noop,showDefenseResult:noop,answer:noop},results:[],timings:[],assisted:[],
  feedbackCheckpoints:[],damageDealt:0
 });
 board.setFirstAnswerCallback(answer=>profiles.accepted(answer,scene.mathBoardContext));
 board.setPersonalBonusCallback(answer=>scene.personalBonuses[scene.isCoopMode?coop.getActivePlayer():'A'].answer(answer));
 for(const [i,p] of problems.entries()){
  board.currentProblemIndex=i;board.acceptingAnswer=true;board.currentAssisted=assisted;board.activeTimeMs=0;
  board.isSuspended=()=>true;board.updateActiveTime(0,20000);
  board.isSuspended=()=>false;board.updateActiveTime(0,ms);
  const choice=p.choices.findIndex(n=>(n===p.answer)===correct);
  board.handleAnswer(i,choice,false);board.handleAnswer(i,choice,false);
  assert.equal(board.timings[i],ms);
 }
 assert.equal(board.results.length,problems.length);
 return board;
}
function attack(f,index,options){
 const {profiles,scene,state}=f;
 profiles.activate(index);
 state.phase=index?'player_b_math':'player_math';
 scene.mathBoard={show:noop,hide:noop};
 scene.showAttackProblems();
 const board=answers(f,state.currentProblems,options);
 const phase=scene.setPhase;
 scene.setPhase=next=>{state.phase=next};
 scene.onMathComplete(board.damageDealt,board.results,board.timings,board.assisted);
 scene.setPhase=phase;
 return board;
}
test('A 3.5 s answer is quick only for the slower hero. Slow, wrong, helped and tied answers gain nothing',()=>{
 const f=fight();
 for(const [index,ms,correct,assisted,quick] of [[0,3500,true,false,true],[1,3500,true,false,false],
  [1,1000,true,false,true],[0,8000,true,false,false],[1,12000,true,false,false],[0,1100,true,true,false],[0,940,false,false,false]]){
  const board=attack(f,index,{ms,correct,assisted});
  const kit=pair[index].kit,sword=gear(kit.equippedWeapon);
  assert(board.problems.every(p=>p.masteryKey.startsWith(index?'E3:':'B2:')));
  assert.equal(board.problems.at(-1).source,'sword');
  const power=f.api.applyProblemComplexityDamage({...board.problems.at(-1),damageMultiplier:1}).damageMultiplier;
  assert.equal(board.problems.at(-1).damageMultiplier,sword.damageMultiplier*power);
  const bonus=quick?f.api.tuning.quickAttackDamage:0;
  board.feedbackCheckpoints.forEach((r,i)=>assert.equal(r.speedDamage,bonus,`${ms} ms: ${board.problems[i].masteryKey}`));
  assert.equal(f.state.damageDealt,correct?(kit.attack+sword.damageMultiplier)*power+bonus*board.problems.length:0);
 }
 const [a,b]=f.profiles.snapshots();
 for(const record of [a,b]){
  assert(!record.pending.length);
  assert.equal(record.attempts.filter(a=>a.context==='battle_sword').length,record===a?4:3);
 }
});

test('Equation comparisons and equations against numbers use the form stored by MasterySystem',()=>{
 const f=fight();
 for(const [index,slot] of pair.entries()){
  const {problemRecords}=slot.mathStats.masteryData;
  for(const record of Object.values(problemRecords)){
   const problem=f.scene.mathEngine.generateProblemFromKey(record.problemKey,'practice');
   const evidence={problem,correct:true,assisted:false,defense:false,responseTimeMs:1000};
   const bonus=f.scene.personalBonuses[index?'B':'A'].answer(evidence);
   assert.equal(bonus.baselineMs,index?2000:8000,record.problemKey+' / '+record.form);
  }
 }
});

function firstRound(f,ms){
 const {scene,api,state,profiles,equipment}=f;
 const takeHit=(owner,raw)=>{
  const foe=state.enemies[owner]??state.enemies[0];
  const damage=api.resolveDamageAfterDefense(raw,foe.defense).damage;
  foe.hp=Math.max(0,foe.hp-damage);
 };
 scene.equippedPetDef=fox;scene.petContainer={};
 if(equipment[1]){scene.equippedPetBDef=fox;scene.petBContainer={}}
 scene.hideActiveHighlight=noop;
 attack(f,0,{ms});takeHit(0,state.damageDealt);
 let next=scene.turnManager.nextPhaseAfterPlayerAttack();
 if(equipment[1]){
  assert.equal(next,'player_b_turn');
  attack(f,1,{ms});takeHit(1,state.damageDealt);
  next=scene.turnManager.nextPhaseAfterPlayerB();
 }
 for(const [index,player] of equipment.entries()){
  assert.equal(next,index?'pet_b_turn':'pet_turn');
  profiles.activate(index);
  const pet={...fox,damageMultiplier:api.getPetAttackPower(fox,player)};
  scene.petMathProblem=scene.generatePetProblemFromPool(pet);
  state.phase=index?'pet_b_math':'pet_math';scene.mathBoardContext='pet';
  const board=answers(f,[scene.petMathProblem],{ms});
  const phase=scene.setPhase;
  scene.setPhase=p=>{state.phase=p};
  scene.onPetMathComplete(true,ms,false,board.damageDealt);
  scene.setPhase=phase;
  assert.equal(state.phase,index?'pet_b_attack':'pet_attack');
  takeHit(index,scene.petAttackDamage);
  next=index?scene.turnManager.nextPhaseAfterPetBAction():scene.turnManager.nextPhaseAfterPetAction();
 }
 assert.equal(next,'enemy_turn');
 return state.enemies.filter(e=>e.hp>0).length;
}

// Schedule the real enemy approach, mid-swing shield pause, contact and
// return. Only the rendered sprites, text, clock and completion tweens are fake.
function counterattack(f,options){
 const {scene,state}=f;
 const timers=[],swings=[],blocks=[],routes=[];
 let now=0;
 const delay=(ms,run)=>timers.push({due:now+ms,run});
 const sprite=()=>({x:0,y:0,setDepth:noop,setAlpha:noop,setTint:noop,clearTint:noop,
  anims:{pause:noop,resume:noop},play:key=>{if(key.endsWith('-attack'))swings.push(key)}});
 const label=new Proxy({},{get:()=>()=>label});
 Object.assign(scene,{
  time:{delayedCall:delay},tweens:{add:opts=>{
   const tween={paused:false,pause(){this.paused=true},resume(){this.paused=false}};
   if(opts.onComplete)delay(opts.duration,()=>{assert(!tween.paused);opts.onComplete()});
   return tween;
  }},
  scene:{start:name=>routes.push(name)},add:{text:()=>label},getRestingDepth:()=>0,
  onEnterPlayerTurn:noop,onEnterPlayerBTurn:noop,hideActiveHighlight:noop,playHeroDefense:noop,
  publishRemoteWaitingState:noop,syncPreparationIndicatorVisibility:noop,renderBattleActionDock:noop,
  checkpointFoxCombat:noop,updateHpBar:noop,animationDefs:{},anims:{exists:()=>true},
  blockUI:label,blockDamageText:label,blockTimerText:label,blockAttemptsText:label,
  heroContainer:sprite(),heroBContainer:sprite(),hero:sprite(),heroB:sprite(),
  enemyContainers:state.enemies.map(sprite),enemies:state.enemies.map(sprite),
  mathBoard:{hide:noop,show(problems,{defense}){
   assert.equal(problems.length,1);
   const board=answers(f,problems,{...options,defense});
   const [result]=board.feedbackCheckpoints;
   assert.equal(result.speedDamage,0);
   blocks.push({owner:scene.currentEnemyAttackTarget,amount:result.blocked,quick:result.quickBlock});
   scene.onMathComplete(0,board.results,board.timings,board.assisted);
  }}
 });
 scene.turnManager.setPhase('enemy_turn');
 for(let i=0;timers.length;i++){
  assert(i<100,'Unbounded enemy attack sequence');
  timers.sort((a,b)=>a.due-b.due);
  const next=timers.shift();now=next.due;next.run();
 }
 return {swings,blocks,routes};
}

test('A complete fast or slow first exchange leaves a visible counterattack and each owner blocks on their own turn',()=>{
 for(const ms of [900,12000]){
  const f=fight(),{state,profiles}=f;
  const survivors=firstRound(f,ms);
  assert(survivors>0);
  const before=state.playerHp;
  const {swings,blocks}=counterattack(f,{ms:12000});
  assert.equal(swings.length,survivors);
  assert.equal(blocks.length,survivors);
  assert(blocks.every(b=>b.owner==='A'&&!b.quick));
  assert.equal(state.playerHp,before-survivors*(state.enemies[0].attack-gear(pair[0].kit.equippedShield).blockPower));
  assert.equal(state.phase,'player_turn');
  const next=counterattack(f,{ms:500});
  assert.equal(next.blocks.length,survivors);
  assert(next.blocks.every(b=>b.owner==='B'&&b.quick));
  assert.equal(state.playerBHp,pair[1].kit.hp);
  for(const record of profiles.snapshots()){
   assert.equal(record.attempts.filter(a=>a.context==='battle_pet').length,1);
   assert.equal(record.attempts.filter(a=>a.context==='battle_block').length,survivors);
  }
 }
});
test('Losing exits to the trail. Retrying heals a fallen hero only in the detached profile',()=>{
 const previous=[{...pair[0],kit:{...pair[0].kit,hp:1}}];
 const f=fight(previous);
 assert.equal(f.state.playerHp,1);
 const result=counterattack(f,{ms:12000,correct:false});
 assert.equal(f.state.phase,'defeat');
 assert.deepEqual(result.routes,['ForestMapScene']);
 const fallen=structuredClone(f.profiles.flush());
 assert.equal(fallen[0].kit.status,'přizabitý');assert.equal(fallen[0].kit.hp,1);
 const retry=fight(fallen);
 assert.equal(retry.state.playerHp,previous[0].kit.maxHp);
 assert.equal(retry.equipment[0].status,'healthy');
 assert.equal(fallen[0].kit.hp,1);
 assert.equal(retry.profiles.snapshots()[0].attempts.length,0);
});

test('Both targets can be played solo or together. Each pre-terrace roster survives the fast opening',()=>{
 for(const room of ['R01','T01','F03','T03','F02']){
  for(const rows of [[pair[0]],[pair[1]],pair]){
   const f=fight(rows,room);
   const survivors=firstRound(f,900);
   assert(survivors>0,room+' '+rows.map(row=>row.kit.level));
   const {swings,blocks}=counterattack(f,{ms:12000});
   assert.equal(swings.length,survivors);
   assert.equal(blocks.length,survivors);
  }
 }
});
test('After a shared victory only the fallen hero recovers for the next fight',()=>{
 for(const fallen of [0,1]){
  const previous=pair.map((row,i)=>({...row,kit:{...row.kit,hp:i===fallen?0:7,status:'healthy'}}));
  const next=fight(previous);
  assert.deepEqual([next.state.playerHp,next.state.playerBHp],previous.map((row,i)=>i===fallen?row.kit.maxHp:7));
  assert.equal(previous[fallen].kit.hp,0);
 }
});
test('A fallen partner is skipped. Falling together returns to the trail and allows both heroes to retry',()=>{
 const previous=pair.map(row=>({...row,kit:{...row.kit,hp:1}}));
 const f=fight(previous);
 const first=counterattack(f,{ms:12000,correct:false});
 assert.equal(f.state.playerHp,0);
 assert.equal(f.state.phase,'player_b_turn');
 assert.equal(first.routes.length,0);
 const second=counterattack(f,{ms:12000,correct:false});
 assert.equal(f.state.phase,'defeat');
 assert.deepEqual(second.routes,['ForestMapScene']);
 const fallen=structuredClone(f.profiles.flush());
 assert(fallen.every(row=>row.kit.status==='přizabitý'&&row.kit.hp===1));
 const retry=fight(fallen);
 assert.equal(retry.state.playerHp,previous[0].kit.maxHp);
 assert.equal(retry.state.playerBHp,previous[1].kit.maxHp);
});

test('The mountain gives both children time to play, even with quick answers and two foxes',()=>{
 const party=structuredClone(pair);party[1].kit.catacombFoxBonus=8;
 function project(f,answers,focus){
  const layers=f.scene.isBoss?f.scene.bossPhases:[f.state.enemies[0]];
  const players=f.profiles.snapshots();
  let round=0,strokes=0,guest=0;
  for(const phase of layers){
   const powers=f.api.roundAttacks(f.tables,players,phase.defense)[answers];
   let reserve=phase.ability==="last_stand"?1:0;
   const hp=f.state.enemies.map(()=>phase.hp);
   while(hp.some(n=>n>0)){
    assert(++round<=15);
    for(const [i,power] of powers.entries()){
     const j=focus?0:i%players.length;
     hp[hp[j]>0?j:hp.findIndex(n=>n>0)]-=power;
     if(reserve&&hp.every(n=>n<=0)){hp[0]=reserve;reserve=0}
     if(i===1)guest++;
     strokes+=i<players.length?4:1;
     if(hp.every(n=>n<=0))break;
    }
    strokes+=hp.filter(n=>n>0).length;
   }
   if(phase!==layers.at(-1))strokes++;
  }
  return {round,strokes,guest};
 }
 for(const current of [party,party.slice(0,1),party.slice(1)]){
  for(const [room,policy] of Object.entries(original.encounters.mountain.rooms)){
   const f=fight(current,room),start=structuredClone(f.state.enemies);
   const [min,max]=original.encounters.mountain.tiers[policy.tier];
   const loss=original.encounters.mountain.health.targets[policy.tier];
   for(const [i,row] of f.encounter.forecast.report.entries()){
    assert.equal(row.shield,gear(pair[0].kit.equippedShield).blockPower);
    const rounding=100/current[i].kit.maxHp;
    assert(row.percent>=loss[0]-rounding&&row.percent<=loss[1]+rounding,
     [room,policy.tier,current.length,i,row.percent]);
    assert(row.levels.every(n=>n>0&&n<current[i].kit.maxHp));
   }
   for(const focus of [true,false]){
    const fast=project(f,'fast',focus),normal=project(f,'ordinary',focus);
    const label=[room,current.length,focus,JSON.stringify({fast,normal})].join(' ');
    assert(fast.round>=min&&fast.round<=normal.round&&normal.round<=max,label);
    if(current.length===2)assert(fast.guest>=min&&normal.guest>=min,label);
    assert.deepEqual(structuredClone(f.state.enemies),start);
   }
  }
 }
});
