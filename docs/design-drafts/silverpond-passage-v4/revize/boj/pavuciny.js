import {
 createNumberWebRound,personalWebProfile,recordPersonalWebFirst,submitNumberWeb,validateNumberWebRound
} from '../../../../../src/systems/puzzles/NumberWebSession';

// The engine's full puzzle id encodes its start and step. Use a checksum
// only for recognising stale drafts, never expose either value as a hint.
function checksum(puzzle){
 let code=0;
 for(const ch of puzzle.id)code=(Math.imul(code,31)+ch.charCodeAt(0))>>>0;
 return code;
}

// Real arithmetic and corrections, without the original workshop's inventory
// and seven-site forest unlock. The chapter host owns the two story gates.
export function openWebs({room,bands,webs=[],webTiers=[]},readers){
 if(!['BX','P06'].includes(room)||bands.length!==readers.length)throw Error('Chybí účastník rituálu.');
 const progress=readers.map((_,i)=>webs[i]?.progress??{version:1,active:{},results:{}});
 const learners=readers.map(({id,mastery},i)=>({id,profile:personalWebProfile(mastery,progress[i])}));
 const draft=webs[readers.length]?.draft;
 const site='kamenohrad-'+room;
 function generate(id,saved){
  const group=learners.map(({id,profile},i)=>({id,profile:{...profile,tier:saved?.[i]?.tier??webTiers[i]??profile.tier}}));
  const result=createNumberWebRound(id,site,group);
  const owners=Object.values(result.owners);
  if(owners[1]&&owners[1].puzzle.id===owners[0].puzzle.id){
   const b=group[1];
   result.owners[b.id]=createNumberWebRound(id,site,[b],{avoidIds:[owners[0].puzzle.id]}).owners[b.id];
  }
  for(const [i,owner] of Object.values(result.owners).entries()){
   // Pythia.openWeb lets the child try any number on their own keypad.
   owner.puzzle.choices=Array.from({length:owner.profile.max+1},(_,n)=>n);
   if(saved){
    const row=saved[i];
    if(row?.ownerId!==owner.ownerId||row?.checksum!==checksum(owner.puzzle))return null;
    const {answers,first,assisted,submissions,completed}=row;
    Object.assign(owner,{answers,first,assisted,submissions,completed});
   }
  }
  return !validateNumberWebRound(result).length?result:null;
 }
 let round;
 if(draft?.site===site&&typeof draft.id==='string'&&draft.rows?.length===readers.length){
  // If a player changed band between the two visits, never transplant an
  // answer into a different problem. Retain the first-attempt receipt.
  try{round=generate(draft.id,draft.rows)}catch{round=null}
 }
 const resumed=!!round;
 round??=generate(site+'-'+crypto.getRandomValues(new Uint32Array(2)).join('-'));
 if(!round)throw Error('Pavučina není platná.');
 const rows=Object.values(round.owners);
 const elapsed=rows.map((_,i)=>resumed?draft.rows[i]?.elapsed??0:0);
 const total=rows.map((_,i)=>resumed?draft.rows[i]?.activeMs??elapsed[i]:0);
 let index=rows.findIndex(o=>!o.completed);
 const idOf=who=>readers.findIndex(reader=>reader.id===who);
 function focus(who){
  const i=idOf(who);
  if(i<0)throw Error('Neznámý hráč.');
  index=i;
 }
 function tick(ms){
  if(!Number.isFinite(ms)||ms<0||rows[index]?.completed!==false)return;
  total[index]+=ms;
  if(!rows[index].first)elapsed[index]+=ms;
 }
 function submit(active,who){
  if(active!==round||who!==rows[index].ownerId||round.rewarded)throw Error('Cizí pavučina.');
  const result=submitNumberWeb(round,who,rows[index].instanceId);
  if(result.first)recordPersonalWebFirst({id:who,progress:progress[index]},rows[index],Math.round(elapsed[index]));
  // RitualRoom hands off on a pending round, even when both seats belong
  // to the very same shared round. No extra web, reward or answer is created.
  if(result.correct&&!result.ritualCompletedNow)return {...result,nextRound:round};
  return result;
 }
 function records(){
  // Store only edits plus the deterministic round seed. No answer key, live
  // player profile or thousands of curriculum steps cross the portal.
  const save=round.rewarded?null:{id:round.id,site,rows:rows.map((row,i)=>{
   const {ownerId,answers,first,assisted,submissions,completed}=row;
   return {ownerId,answers,first,assisted,submissions,completed,checksum:checksum(row.puzzle),
    tier:row.profile.tier,elapsed:Math.round(elapsed[i]),activeMs:Math.round(total[i])};
  })};
  return [...progress.map((p,i)=>({band:bands[i],progress:p})),{band:bands.at(-1),draft:save}];
 }
 function state(){
  const stats=rows.map((o,i)=>({
   layout:o.puzzle.template.id,firstAssisted:!!o.first?.assisted,
   band:bands[i],limit:o.profile.max,tier:o.profile.tier,filled:Object.keys(o.answers).length,slots:o.puzzle.unknowns.length,
   activeMs:Math.round(total[i]),firstMs:o.first?Math.round(elapsed[i]):null,
   answers:Number(!!o.first),correct:Number(!!o.first?.correct),submissions:o.submissions,solved:o.completed,assisted:o.assisted
  }));
  return {webId:round.id,owner:index+1,required:stats.length,solved:stats.filter(o=>o.solved).length,stats,
   answers:stats.filter(o=>o.answers).length,correct:stats.filter(o=>o.correct).length};
 }
 return {round,focus,submit,records,tick,state,resumed};
}
