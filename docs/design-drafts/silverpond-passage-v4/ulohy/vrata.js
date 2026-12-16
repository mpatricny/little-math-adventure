// The gate uses the ritual policy, owner identity and exact same arithmetic
// validator. Each player gets a full connected web for each of the three seals.
import {createNumberWebRound,setNumberWebAnswer,submitNumberWeb,markNumberWebAssisted}
 from '../../../../src/systems/puzzles/NumberWebSession';
import {generateNumberWeb,validateNumberWeb,evaluateNumberWeb,numberWebAnswerChoices,numberWebIndex,WEB_TEMPLATES}
 from '../../../../src/systems/puzzles/NumberWeb';
import {participants} from './profile.js';
import policy from '../../../../public/assets/data/puzzles/number-web-progression.json';

const shapes=policy.ritualPolicy.templatesByTier;
export const locks=[
 {count:[4,4,5],minDepth:2},
 {count:[4,5,6],minDepth:2},
 {count:[4,5,7],minDepth:2}
];
const supported=(profile,level)=>{
 const family=shapes[profile.tier];
 const capacity=id=>{
  const t=WEB_TEMPLATES.find(q=>q.id===id);
  return t.nodes.length+t.rules.length-2;
 };
 const filter={emptyLegend:true,progressive:true,strategy:'paths',minDepth:locks[level].minDepth};
 const available=family.filter(id=>numberWebIndex(profile,{...filter,templates:[id]}).count>0);
 const desired=available.filter(id=>capacity(id)===locks[level].count[profile.tier-1]);
 return desired.length?desired:available;
};
export function gateLearners(limit,looks,players){
 const options={band:limit===10?'C':'E',tier:3,players:players??(looks?[{},{}]:[{}])};
 const {learners}=participants('number_web',options);
 if(learners.length!==(looks?2:1))throw Error('Počet osob u vrat');
 return learners;
}

// Only needed to resume a v2 study which was left halfway through one web.
function earlier(seed,level,stored,profile){
 if(!stored?.id||!Object.keys(stored.answers||{}).length)return;
 const request={templates:[['gate'],['ladder','ladder-blue'],['p6','p6-red']][level],
  nodeBlanks:[level===2?5:4,level===2?5:4],ruleBlanks:[level,level],colorBlanks:[0,0],
  seed:(seed+Math.imul(level+1,15823))>>>0,progressive:true};
 for(const options of [{strategy:'paths',minDepth:level===2?4:3},{minDepth:2}]){
  try{
   const p=generateNumberWeb(profile,{...request,...options});
   if(p.id===stored.id)return p;
  }catch{ /* an earlier template can be out of range for a different learner */ }
 }
}

export function network(seed,level,limit,stored,learners=gateLearners(limit,null),index=0){
 const {id:who,profile}=learners[index];
 const list=supported(profile,level);
 if(!list.length)throw Error('Pro tento profil nejsou dostupné rituály.');
 const start=(seed>>>0)+level+index;
 const templateId=list[start%list.length];
 const round=createNumberWebRound('T01-'+(seed>>>0)+'-'+level,'T01',[learners[index]],{seed,templateId});
 const owner=round.owners[who];
 const legacy=stored?.legacy!==false&&!index&&earlier(seed,level,stored,profile);
 if(legacy)owner.puzzle=legacy;
 const p=owner.puzzle,proof=validateNumberWeb(p,profile);
 if(!proof.valid||!proof.unique)throw Error(proof.errors.join(', '));
 const answers=owner.answers,options=numberWebAnswerChoices(p,p.unknowns[0]);
 if(stored?.id===p.id&&(!stored.ownerId||stored.ownerId===who)){
  for(const key of p.unknowns){
   const n=stored.answers?.[key];
   if(options.includes(n))setNumberWebAnswer(round,who,owner.instanceId,key,n);
  }
  if(stored.assisted)markNumberWebAssisted(round,who,owner.instanceId);
  if(stored.first===false){
   owner.submissions=Number.isSafeInteger(stored.submissions)&&stored.submissions>0?stored.submissions:1;
   owner.first={correct:false,assisted:stored.firstAssisted===true};
  }
 }
 const web={p,answers,options,steps:proof.steps,bad:[],focus:null,ownerId:who,index,round,legacy:!!legacy};
 const verdict=evaluateNumberWeb(p,answers);
 if(verdict.correct)setNumberWebAnswer(round,who,owner.instanceId,proof.steps.at(-1).target,null);
 else if(verdict.complete)web.bad=verdict.badEdges;
 return web;
}
export function saveWeb(web){
 const v=web.round.owners[web.ownerId];
 return {ownerId:web.ownerId,index:web.index,id:web.p.id,legacy:web.legacy,
  answers:{...web.answers},assisted:v.assisted,first:v.first?.correct,firstAssisted:v.first?.assisted,submissions:v.submissions};
}
export function helpWeb(web){
 const owner=web.round.owners[web.ownerId];
 markNumberWebAssisted(web.round,web.ownerId,owner.instanceId);
}
// Editing a filled circle is not a submission. In particular, keep the
// original first-answer receipt when correcting an unsuccessful whole web.
export function eraseWebAnswer(web,key){
 const {round,ownerId,p,answers}=web,owner=round.owners[ownerId];
 if(owner.completed||!p.unknowns.includes(key)||answers[key]==null)return false;
 setNumberWebAnswer(round,ownerId,owner.instanceId,key,null);
 web.bad=[];
 return true;
}
export function answerWeb(web,value){
 const {round,ownerId,focus}=web,owner=round.owners[ownerId];
 if(owner.completed||web.answers[focus]===value)return;
 setNumberWebAnswer(round,ownerId,owner.instanceId,focus,value);
 const receipt=submitNumberWeb(round,ownerId,owner.instanceId);
 return {...receipt,complete:receipt.accepted};
}
