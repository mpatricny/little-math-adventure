// An admission is frozen from the household's own mastery data before
// the first answer changes its history window. Only the server writes the
// checkpoint. No award, point total or grade is copied from a child frame.
import {EXAM_CONFIGS} from '../../src/types';
import {ProblemDatabase} from '../../src/systems/ProblemDatabase';
import {admitFoxLesson,completeFoxLesson} from '../../src/systems/FoxLessons';
import {getCatacombBatchRules} from '../../src/systems/CatacombBatch';
import {catacombProgress,admitFoxSpeedTrial,FOX_SPEED_LEVELS} from '../../src/systems/CatacombProgress';
import {recordCatacombTrial} from '../../src/systems/CatacombTrialHistory';
import {getPracticeTargetState} from '../../src/systems/PracticeProgress';
import {awardCatacombFoxVictory} from '../../src/systems/CatacombPetProgress';
import {awardFoxRune,allocateFoxAbilityPoint} from '../../src/systems/FoxAbilitySystem';

const token=/^[a-f0-9]{32}$/;
const speed=s=>['grandmaster','legend'].includes(s);
const valid=x=>{if(!x)throw TypeError('Nesouhlasí zkouška v cechu.')};
function question(engine,key){
 if(typeof key==='string'){
  valid(ProblemDatabase.getInstance().getProblemByKey(key));
  return engine.generateProblemFromKey(key,'practice');
 }
 const {id,stage,representation,left,right}=key;
 valid(typeof id==='string'&&id.startsWith('comparison_')&&id.length<171&&typeof stage==='string'&&
   stage.length<=50&&[left,right].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100));
 return {id,problemType:'comparison',operand1:left,operand2:right,answer:left===right?1:left<right?0:2,
  comparisonMeta:{exam:true,stage,chapterId:'comparison_symbols',leftValue:left,rightValue:right,
   representation:representation==='expression'?'expression':'number'}};
}
function prepare(player,data,mastery,engine,test){
 const {id,stage,target,ability,first}=test;
 valid(token.test(id)&&typeof target==='string'&&/^(comparison_symbols|[A-H][1-4]?)$/.test(target));
 const record={id,target,stage,answers:[]};
 if(test.exam){
  valid(Object.hasOwn(EXAM_CONFIGS,stage));
  record.exam=true;
  record.ready=mastery.getAvailableExams().some(e=>e.type===stage&&e.targetId===target);
  record.total=EXAM_CONFIGS[stage].itemCount;
  return record;
 }
 valid(['fluency_challenge','mastery_challenge','grandmaster','legend','lesson'].includes(stage)&&
  Array.isArray(first)&&first.length>0&&first.length<=40);
 const questions=first.map(k=>question(engine,k));
 record.questions=first.map((key,i)=>typeof key==='string'?key:{
  id:questions[i].id,stage:questions[i].comparisonMeta.stage,representation:questions[i].comparisonMeta.representation,
  left:questions[i].operand1,right:questions[i].operand2
 });
 const rules=getCatacombBatchRules(data,target,stage,questions);
 record.rules=rules;record.total=rules.total;
 if(stage==='lesson'){
  valid(['shield','heal','strike'].includes(ability));
  record.ability=ability;record.ready=!!admitFoxLesson(player,data,target,ability,id);
 }else if(speed(stage)){
  record.ready=!!admitFoxSpeedTrial(data,player,target,stage,id,questions);
 }else record.ready=catacombProgress(data,player,target).some(s=>s.stage===stage&&s.ready);
 return record;
}
function examResult(m,record,count){
 const {stage,target}=record;
 if(stage==='comparison_chapter')return m.applyComparisonExamResult(count,m.computeExamTier(count,stage));
 if(stage==='sub_atom')return m.applyExamResult(target,count,m.computeExamTier(count,stage));
 if(stage==='band_gate')return m.applyBandGateResult(target,count,m.computeExamTier(count,stage));
 if(stage==='band_mastery')return m.applyBandMasteryResult(target,count);
 if(stage==='fluency_challenge')return m.applyFluencyResult(target,count);
 if(stage==='mastery_challenge')return m.applyMasteryResult(target,count);
}
function finish(player,data,mastery,engine,record,row){
 const {answers,stage,target,id,ready,rules,ability}=record;
 const count=answers.filter(a=>a.correct&&!a.assisted).length;
 const full=answers.length===record.total;
 if(record.exam){
  if(ready&&full&&row.kind==='examEnd')examResult(mastery,record,count);
  return;
 }
 const times=answers.reduce((sum,a)=>sum+a.responseTimeMs,0);
 const passed=ready&&row.granted===true&&!row.expired&&full&&count>=rules.required&&times<rules.budgetMs;
 if(stage==='lesson'){
  const admission=passed&&admitFoxLesson(player,data,target,ability,id);
  if(admission)completeFoxLesson(admission,answers,true);
  return;
 }
 if(speed(stage)){
  // The canonical speed admission above checks the roster, tier, target
  // and entry pace once. Use that frozen threshold even across a restart.
  const earned=passed&&answers.every(a=>a.responseTimeMs>0)&&getPracticeTargetState(data,target)==='mastery'&&
   awardFoxRune(player,target,FOX_SPEED_LEVELS[stage].runeTier,{earnedAt:Date.now(),evidenceId:id});
  const batch={rules,answers:answers.map(a=>({...a,correct:a.correct&&!a.assisted})),
   expired:!!row.expired,elapsedMs:row.expired?rules.budgetMs:times};
  recordCatacombTrial(data,target,stage,id,record.questions.map(k=>question(engine,k)),batch,earned);
 }else if(ready&&(passed||count<rules.required)){
  const outcome=examResult(mastery,record,count);
  if(passed&&outcome?.stateChanged)awardCatacombFoxVictory(player);
 }
}
export function school(player,data,mastery,engine,stream){
 const trip=player.kamenohradVyprava,open=trip.tests??={};
 return {
  accept(row,answer){
   const t=row.test;
   if(!t){delete open[stream];return}
   valid(row.location?.room==='K03'&&token.test(t.id));
   if(open[stream]?.id!==t.id)open[stream]=prepare(player,data,mastery,engine,t);
   const record=open[stream],{problem,correct,responseTimeMs,assisted}=answer;
   valid(record.stage===t.stage&&record.target===t.target&&record.answers.length<record.total);
   const problemKey=problem.masteryKey??problem.id;
   if(!record.exam){
    const key=record.questions[record.answers.length];
    valid((typeof key==='string'?key:key.id)===problemKey);
   }
   record.answers.push({problemKey,correct,responseTimeMs,assisted});
  },
  effect(row){
   if(row.kind==='assign'){
    valid(typeof row.target==='string'&&['I','II'].includes(row.tier)&&['shield','heal','strike'].includes(row.ability));
    if(player.catacombFoxJourney?.awards?.[row.target]?.[row.tier]?.allocation===null)
     allocateFoxAbilityPoint(player,row.ability);
    return;
   }
   const test=open[stream];
   valid(test&&test.id===row.id);
   finish(player,data,mastery,engine,test,row);
   delete open[stream];
  },
  close(){if(!Object.keys(open).length)delete trip.tests}
 };
}
