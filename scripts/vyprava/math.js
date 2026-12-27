import {MathEngine} from '../../src/systems/MathEngine';
import {GameStateManager} from '../../src/systems/GameStateManager';
import {MasterySystem} from '../../src/systems/MasterySystem';
import {ProblemDatabase} from '../../src/systems/ProblemDatabase';
import {getPracticeSelection} from '../../src/systems/PracticeProgress';
import {getLearningBand} from '../../src/systems/LearningProgress';
import {BAND_RANGES} from '../../src/systems/MathSkillRules';
import {sanitizeLook,DEFAULTS} from '../../src/appearance/appearance.js';
import {tripKit} from '../../docs/design-drafts/silverpond-passage-v4/revize/boj/dilna.js';
import {localItem} from '../../docs/design-drafts/silverpond-passage-v4/patro/sortiment.js';

import {school} from './zkousky.js';
import {expeditionLedger,equipment} from './odmeny.js';
export {catacombProgress} from '../../src/systems/CatacombProgress';
export {ranges as coinRanges,coinRolls,gearPrice} from './odmeny.js';
const db=ProblemDatabase.getInstance();
const contexts=new Set(['battle','battle_pet','battle_sword','battle_block','mining','lake','shop_prep_sword','shop_prep_shield','exam','band_gate','fluency','mastery_challenge']);
export function windProblem(a,op,b){
  if(!['+','-'].includes(op)||![a,b,op==='+'?a+b:a-b].every(n=>Number.isInteger(n)&&n>=0&&n<=20))return;
  const id=(op==='+'?'add_':'sub_')+a+'_'+b;
  for(const band of ['A','B','C','D','E']){
    const masteryKey=band+(op==='+'?'1':'2')+':'+a+op+b+':result_unknown';
    if(db.getProblemByKey(masteryKey))return {masteryKey,id};
  }
  return {id};
}
export function normalize(row){
  const {correct,responseTimeMs,context,assisted}=row;
  const problem=context==='lake'?windProblem(row.a,row.op,row.b):row.problem;
  if(!contexts.has(context)||typeof correct!=='boolean'||!Number.isFinite(responseTimeMs)||
    typeof problem?.id!=='string'||!problem.id.length||problem.id.length>170||problem.id in Object.prototype||
    (problem.masteryKey!=null&&!db.getProblemByKey(problem.masteryKey))||
    (problem.comparisonMeta&&(!['object'].includes(typeof problem.comparisonMeta)||!Number.isFinite(problem.operand1)||!Number.isFinite(problem.operand2))))
    throw TypeError('Neznámý příklad.');
  return {problem,context,correct,responseTimeMs:Math.round(Math.max(0,Math.min(responseTimeMs,3600000))),assisted:assisted===true};
}
export function study(save,rows,ends=[],packet){
  const batch=rows.map(normalize);
  if(!batch.length&&!ends.length&&!packet)return;
  MasterySystem.destroyInstance();
  GameStateManager.destroyInstance();
  const game=GameStateManager.getInstance();
  const player=game.getPlayer();
  Object.assign(player,structuredClone(save.player));
  game.setMathStats(save.mathStats);
  const mastery=MasterySystem.getInstance();
  mastery.setActiveData(game.getMasteryData());
  const engine=new MathEngine({get(){return player.level},set(){}},{autoPersist:false,initialStats:save.mathStats});
  const before=save.mathStats.totalAttempts;
  // Execute action receipts and first attempts in the order they were locked.
  // An old tablet can still close its learning-only co-op checkpoint.
  const legacy=new Set(ends);
  const ledger=packet?expeditionLedger(player,game.getMasteryData(),mastery,packet.stream):null;
  const guild=ledger?school(player,game.getMasteryData(),mastery,engine,packet.stream):null;
  const actions=packet?.events??rows;
  let index=0;
  for(const row of actions){
    if(ledger){
      if(row.kind==='look')continue;
      if(['trialEnd','assign','examEnd'].includes(row.kind)){guild.effect(row);continue}
      if(row.kind==='purchase'){ledger.purchase(row);continue}
      if(row.kind==='practice'){ledger.practice(row);continue}
      if(row.kind==='duoEnd'||row.kind==='soloEnd'){
        if(row.result)ledger.settle(row);
        else mastery.applyCoopAutoPromotions(true);
        continue;
      }
      if(row.kind!=='answer')throw TypeError('Neznámá odměna.');
      ledger.evidence(row,batch[index]);
      guild.accept(row,batch[index]);
    }else if(legacy.has(index))mastery.applyCoopAutoPromotions(true);
    const {problem,context,correct,responseTimeMs,assisted}=batch[index++];
    engine.recordResultForProblem(problem.id,correct);
    if(problem.masteryKey)mastery.recordSolve(problem.masteryKey,correct,responseTimeMs,context,assisted);
    if(problem.comparisonMeta)mastery.recordComparisonSolve(problem,correct,responseTimeMs,assisted);
  }
  if(!ledger&&legacy.has(index))mastery.applyCoopAutoPromotions(true);
  ledger?.close();guild?.close();
  if(index!==batch.length||save.mathStats.totalAttempts!==before+batch.length)throw Error('Nesouhlasí počet příkladů.');
  mastery.updatePlayerLevel();
  save.player.level=Math.max(player.level,save.player.level);
  if(player.dailyProgressLog)save.player.dailyProgressLog=player.dailyProgressLog;
  if(ledger){
    save.player.kamenohradVyprava=player.kamenohradVyprava;
    if(actions.some(r=>r.kind==='trialEnd'||r.kind==='assign')){
      for(const field of ['catacombFoxJourney','catacombFoxBonus','activePet','ownedPets','unlockedPets','pet'])
        if(player[field]!==undefined)save.player[field]=player[field];
    }
    if(actions.some(r=>r.result||['purchase','trialEnd','examEnd'].includes(r.kind))){
      for(const field of ['coins','mana','hp','maxHp','attack','crystals','lastPracticeManaBattleId']){
        if((player[field]!==undefined&&Object.hasOwn(save.player,field))||(field==='lastPracticeManaBattleId'&&player[field]))
          save.player[field]=player[field];
      }
    }
  }
}
export function dress(player,look){
  const safe=sanitizeLook(look);
  if(!Object.keys(safe).every(key=>look?.[key]===safe[key]))throw TypeError('Chybná volba vzhledu.');
  player.characterType=safe.characterType;
  player.heroLook=safe;
}
// The batched save timestamp can differ from the answer timestamp. Keeping
// these four fields lets collectLearningAttempts match a live observation
// to the same recovered answer without sending its identifiers or payload.
function anonymousStats(key,value){
  if(key==='observation'){
    if(!value||typeof value!=='object')return;
    const timing={};
    if(Number.isFinite(value.answeredAt))timing.answeredAt=value.answeredAt;
    if(Number.isFinite(value.responseTimeMs))timing.responseTimeMs=value.responseTimeMs;
    if(typeof value.assisted==='boolean')timing.assisted=value.assisted;
    if(['observed','uncertain'].includes(value.clockQuality))timing.clockQuality=value.clockQuality;
    return Object.keys(timing).length?timing:undefined;
  }
  if(/^(recentCatacombTrials|.*profileId|.*familyId|.*sessionId|evidenceId|deviceId)$/i.test(key))return;
  return value;
}
export function project(save,index){
  const {player,mathStats}=save;
  const {targetId}=getPracticeSelection(mathStats.masteryData,player);
  const selected=targetId==='comparison_symbols'?'A':targetId?.[0]??getLearningBand(mathStats.masteryData);
  const puzzleBand=['A','B','C','D','E'].includes(selected)?selected:'E';
  const band=BAND_RANGES[selected].maxResult<=BAND_RANGES.C.maxResult?'C':'E';
  const looks=sanitizeLook(player.heroLook??{...DEFAULTS[index],characterType:player.characterType},index);
  // No account, slot identifier, telemetry, rewards or other family data leaves the Mac.
  const snapshot=JSON.parse(JSON.stringify(mathStats,anonymousStats));
  return {name:player.name,level:player.level,...looks,
    profile:{expedition:true,band,puzzleBand,kit:{...tripKit(player),...equipment(player)},mathStats:snapshot,
      exchange:localItem(player.kamenohradVyprava?.exchange)?player.kamenohradVyprava.exchange:undefined}};
}
