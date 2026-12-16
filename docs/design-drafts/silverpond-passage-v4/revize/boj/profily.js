import {SaveSystem} from './pamet.js';
import {sanitizeLook} from '../../../../../src/appearance/appearance.js';
import {CATACOMB_FOX_PET,CATACOMB_FOX_ENEMY} from '../../../../../src/systems/CatacombPetProgress';
import {GameStateManager} from '../../../../../src/systems/GameStateManager';
import {CoopSessionManager} from '../../../../../src/systems/CoopSessionManager';
import {MasterySystem} from '../../../../../src/systems/MasterySystem';
import {MathEngine} from '../../../../../src/systems/MathEngine';
import {PlacementInitializer} from '../../../../../src/systems/PlacementInitializer';
import {ProgressionSystem} from '../../../../../src/systems/ProgressionSystem';
import {getLearningBand} from '../../../../../src/systems/LearningProgress';
import {getPracticeSelection} from '../../../../../src/systems/PracticeProgress';
import {BAND_RANGES} from '../../../../../src/systems/MathSkillRules';
import {firstBonus} from '../../cech/zaznam.js';
import {admitKit,kitOf,initialGear,tripKit} from './dilna.js';

// C/E is only a label for the two regional puzzle ranges. Nothing here
// reassigns the starting band, clears a pool or bypasses a comparison lesson.
function puzzleBand(data,player){
 const {targetId}=getPracticeSelection(data,player);
 const band=targetId==='comparison_symbols'?'A':targetId?.[0]??getLearningBand(data);
 return Object.hasOwn(BAND_RANGES,band)?band:'E';
}
function expeditionBand(data,player){
 const band=puzzleBand(data,player);
 return BAND_RANGES[band].maxResult<=BAND_RANGES.C.maxResult?'C':'E';
}
function loadExpedition(game,old,look,i,activity){
 const stats=old?.mathStats;
 if(old?.expedition!==true||!old.kit||!stats?.masteryData?.bands||!stats.masteryData.subAtoms||
  !Number.isSafeInteger(stats.totalAttempts)||!Number.isSafeInteger(stats.correctAnswers)||
  stats.correctAnswers<0||stats.totalAttempts<stats.correctAnswers)throw Error('Chybí učební postup výpravy.');
 const player=ProgressionSystem.createInitialPlayer(look.characterType);
 const kit=tripKit(old.kit);
 const name=typeof old.displayName==='string'&&old.displayName.trim()?old.displayName.trim():'Hráč '+(i+1);
 Object.assign(player,kit,{name,heroLook:look,profileAppearanceIndex:i,gameplayProfileId:'expedition-'+i});
 player.hp=kit.hp??player.maxHp;
 // Normally the hero visits town between a defeat and another encounter.
 // The expedition goes straight back to the trail. Heal only a fallen hero
 // in this detached slot on the next fight, never on a board update.
 if(activity==='fight'&&(player.status==='přizabitý'||player.hp<=0))ProgressionSystem.fullHeal(player);
 // Some hosts send only the equipped companion. GameStateManager hydrates
 // its ownership and lesson state using the same migration as ordinary play.
 if(kit.activePet&&!player.ownedPets.includes(kit.activePet))player.ownedPets.push(kit.activePet);
 // Both saves resolve to ./pamet.js. Never reset a profile or call placement.
 if(!SaveSystem.save(i,player,structuredClone(stats))||!game.loadSlot(i))throw Error('Nelze načíst výpravu.');
 MasterySystem.destroyInstance();
 const band=expeditionBand(game.getMasteryData(),game.getPlayer());
 return {band,base:stats.totalAttempts,initialCorrect:stats.correctAnswers,answers:0,correct:0,pending:[],attempts:[],effects:[]};
}

export function practiceProfiles({team,bands,previous,expedition:mode,activity},registry,city){
 const expedition=mode===true;
 if(expedition&&(!Array.isArray(team)||![1,2].includes(team.length)||previous?.length!==team.length)){
  throw Error('Neúplná sestava výpravy.');
 }
 const game=GameStateManager.getInstance(),coop=CoopSessionManager.getInstance();
 const active=()=>game.getActiveSlotIndex();
 const masteryFor=i=>coop.isCoopActive()?(i===0?coop.getPlayerAMasteryData():coop.getPlayerBMasteryData()):null;
 const activate=i=>{
  if(coop.isCoopActive()){
   if(i===1)coop.activatePlayerB();else coop.activatePlayerA();
  }
  const m=MasterySystem.getInstance();
  m.setActiveData(masteryFor(i));
  return m;
 };
 // Complete turns are recorded by BattleScene itself. Only a genuinely
 // interrupted batch (or an independent mining batch) reaches this path.
 function record(rows){
  const m=activate(active()),engine=new MathEngine(registry);
  for(const {problem,correct,responseTimeMs,context,assisted} of rows){
   engine.recordResultForProblem(problem.id,correct);
   if(problem.masteryKey)m.recordSolve(problem.masteryKey,correct,responseTimeMs,context,assisted);
   if(problem.comparisonMeta)m.recordComparisonSolve(problem,correct,responseTimeMs,assisted);
  }
  if(coop.isCoopActive())coop.persistActiveMasteryProgress();
  else game.save();
 }
 const books=team.map((item,i)=>{
  const look=sanitizeLook(item,i);
  if(expedition)return loadExpedition(game,previous[i],look,i,activity);
  const band=['A','B','C','D','E'].includes(bands[i])?bands[i]:'C';
  game.reset(look.characterType,'Hráč '+(i+1),i,look);
  // Same disposable exploration kit as the review shop, following Silverpond.
  // Never synthesize practice attempts, speed records or earned rewards.
  Object.assign(game.getPlayer(),{gameplayProfileId:'practice-'+i,profileAppearanceIndex:i,
   hp:24,maxHp:24,attack:8,potions:3,...initialGear,activePet:CATACOMB_FOX_PET,
   ownedPets:[CATACOMB_FOX_PET],unlockedPets:[CATACOMB_FOX_ENEMY],catacombFoxBonus:firstBonus});
  const old=previous?.[i];
  const resume=old?.expedition!==true&&old?.band===band&&old.mathStats?.masteryData?.selectedStartBand===band;
  if(resume){
   game.setMathStats(old.mathStats);
   MasterySystem.destroyInstance();
   if(old.pending?.length)record(old.pending);
  }else{
   PlacementInitializer.applyBandSelection(band,game);
   game.getMasteryData().comparisonChapter.status='complete';
   // These anonymous visitors have already seen the guild picker in Silverpond.
   game.getMasteryData().practice={mode:'progress',introductionSeen:true};
  }
  // A seal can be exchanged before the first lesson or purchase. Import
  // its permanent gear without inventing stats or an empty initial purse.
  const hasKit=!!(old?.expedition!==true&&old?.band===band&&old?.kit);
  if(!hasKit||!old.kit.coins)city?.initialize(game,band,!resume);
  if(hasKit)admitKit(game.getPlayer(),old.kit);
  else if(old?.band===band&&old.rune)game.getPlayer().preparation=structuredClone(old.rune);
  MasterySystem.getInstance().updatePlayerLevel();
  game.save();
  const stats=game.getMathStats();
  return {band,base:stats.totalAttempts,initialCorrect:stats.correctAnswers,answers:0,correct:0,pending:[],dressed:hasKit||!!city};
 });
 if(books.length===2&&!coop.startSession(0,1))throw Error('Chybí druhý cvičný profil.');
 const stats=(b,i)=>({
  band:b.band,answers:b.base+b.answers,correct:b.initialCorrect+b.correct,
  mode:(masteryFor(i)??game.getMasteryData()).practice?.mode??'progress'
 });
 function effect(i,event){
  if(expedition)books[i].effects.push({...event,after:books[i].attempts.length});
 }
 function accepted({problem,correct,responseTimeMs,assisted},kind,committed){
  const b=books[committed?.seat??active()];
  const context=committed?kind:kind==='shop_prep_sword'||kind==='shop_prep_shield'?kind:kind==='mine'?'mining':kind==='block'?'battle_block':
   kind==='pet'||problem.source==='pet'?'battle_pet':problem.source==='sword'?'battle_sword':'battle';
  b.answers++;if(correct)b.correct++;
  // Only accepted questions, never the remaining batch or its answers.
  const {id,masteryKey,comparisonMeta,operand1,operand2,operator}=problem;
  const row={problem:{id,masteryKey,comparisonMeta:comparisonMeta&&structuredClone(comparisonMeta),
   ...(expedition||comparisonMeta?{operand1,operand2,operator}:{})},correct,responseTimeMs,assisted,context,
   ordinal:b.base+b.answers};
  if(!committed)b.pending.push(row);
  if(committed?.test)row.test=committed.test;
  // FirstAnswerCallback is the only writer. Acknowledgements and repeated
  // post-step messages merely report this per-player, per-frame prefix.
  if(expedition)b.attempts.push(row);
 }
 // The tablet redraws the hall 60 times a second. Only clone the other
 // child's notebook after a real save to that slot, not on every UI poll.
 // Outgoing postMessages already create an independent, structured copy.
 const backups=[];
 function inactive(i){
  const revision=SaveSystem.revision(i);
  if(backups[i]?.revision!==revision)backups[i]={revision,value:SaveSystem.readSnapshot(i)};
  return backups[i].value;
 }
 function snapshots(){
  return books.map((b,i)=>{
   const saved=active()===i?null:inactive(i);
   const current=saved?.mathStats??game.getMathStats();
   const mathStats={...current,masteryData:masteryFor(i)??current.masteryData};
   // MathBoard locks an answer before the feedback animation; BattleScene
   // commits the whole batch later. A reload must never commit a row twice.
   b.pending=b.pending.filter(row=>row.ordinal>mathStats.totalAttempts);
   const records={band:b.band,mathStats,pending:b.pending.slice()};
   const player=saved?.player??game.getPlayer();
   if(expedition){
    records.expedition=true;records.kit=tripKit(player);
    records.puzzleBand=puzzleBand(mathStats.masteryData,player);
    records.attempts=b.attempts.slice();records.effects=b.effects.slice();
   }else if(b.dressed)records.kit=kitOf(player);
   else if(player.preparation?.charges>0)records.rune=player.preparation;
   return records;
  });
 }
 function flush(){
  const rows=snapshots();
  rows.forEach(({pending},i)=>{
   if(!pending.length)return;
   activate(i);record(pending);
  });
  return snapshots();
 }
 function battleParty(){
  return snapshots().map((row,i)=>({...row,kit:row.kit??tripKit((active()===i?game.getPlayer():inactive(i).player))}));
 }
 function summary(){
  if(city)return city.summary(snapshots(),books,active());
  return {stats:books.map(stats),owner:active()+1,
   answers:books.reduce((sum,b)=>sum+b.answers,0),correct:books.reduce((sum,b)=>sum+b.correct,0)};
 }
 return {accepted,activate,flush,summary,snapshots,battleParty,effect};
}
