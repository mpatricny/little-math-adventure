// An author-only variant. This module owns only the physical state of the
// quarry. A countable answer comes exclusively from the shared MathBoard.
export const timing={
  miss:.58, swing:.58, contact:.34, release:.10,
  throughChute:1.55, reveal:4.20
};
export function createRun({pair=false,ore=false,better=false},stones){
 return {
  pair,ore,better,stones,need:pair?3:2,owner:1,phase:'choose',t:0,clock:0,
  selected:null,removed:[],hits:0,swing:0,blows:0,failed:0,turn:0,
  correct:0,answers:0,bySeat:[{tries:0,right:0},{tries:0,right:0}],
  hover:null,errorAge:5,blocked:null,skipped:false
 };
}
export const free=(s,id)=>Number.isInteger(id)&&!!s.stones[id]&&!s.removed.includes(id)&&
 s.stones[id].needs.every(x=>s.removed.includes(x));
export const available=s=>s.stones.map((_,id)=>id).filter(id=>free(s,id));
function phase(s,name){
 s.phase=name;s.t=0;s.hover=null;s.blocked=null;
}
export function select(s,id){
 if(s.phase!=='choose')return false;
 if(!free(s,id)){
  if(s.stones[id]&&!s.removed.includes(id)){s.blocked=id;s.errorAge=0}
  return false;
 }
 phase(s,'board');s.selected=id;return true;
}
export function report(s,event){
 if(event?.type!=='turn-done'||s.phase!=='board'||s.owner!==event.owner||
    typeof event.correct!=='boolean'||event.turn!==s.turn+1)return false;
 const seat=s.bySeat[s.owner-1];
 seat.tries++;s.turn++;s.answers++;
 if(!event.correct){
  s.failed++;phase(s,'miss');
 }else{
  s.correct++;seat.right++;
  s.blows=Math.min(s.need-s.hits,s.better?2:1);
  s.swing=0;phase(s,'swing');
 }
 return true;
}
export function skip(s){
 if(s.phase==='open'||s.phase==='done')return false;
 // The preview may show the ending, never fabricate a hit, receipt or ore.
 s.skipped=true;phase(s,'open');
 return true;
}
export function boardFailure(s){
 if(s.phase==='board'||s.phase==='miss'){
  phase(s,'error');
  return true;
 }
 return false;
}
export function retry(s){
 if(s.phase!=='error')return false;
 phase(s,'board');s.turn=0;
 return true;
}
export function tick(s,dt){
 const events=[];
 const last=s.t;
 s.t+=dt;s.clock+=dt;s.errorAge+=dt;
 if(s.phase==='miss'&&s.t>=timing.miss){
  phase(s,'board');events.push('next');
 }else if(s.phase==='swing'){
  while(s.swing<s.blows&&s.t>=timing.contact+s.swing*timing.swing){
   s.hits++;s.swing++;events.push('impact');
  }
  if(s.t>=s.blows*timing.swing+timing.release){
   if(s.pair)s.owner=3-s.owner;
   if(s.hits===s.need){phase(s,'chute');events.push('break')}
   else{phase(s,'board');events.push('next')}
  }
 }else if(s.phase==='chute'){
  if(last<.9&&s.t>=.9)events.push('load');
  if(s.t>=timing.throughChute){
   s.removed.push(s.selected);s.selected=null;s.hits=0;
   if(s.removed.length===s.stones.length){phase(s,'open');events.push('finish')}
   else phase(s,'choose');
  }
 }else if(s.phase==='open'){
  if(last<1.6&&s.t>=1.6)events.push('clear');
  if(s.t>=timing.reveal){phase(s,'done');events.push('end')}
 }
 return events;
}
export const isDone=s=>s.phase==='open'||s.phase==='done';
export function reviewContext(s){
 const entering=isDone(s);
 const label={
  choose:'výběr kamene',board:'počítání',swing:'úder',chute:'skluz',miss:'nový pokus',
  open:'uvolnění průjezdu',done:'volná kolej',error:'nedostupná tabule'
 }[s.phase];
 const stage=s.phase==='chute'?s.removed.length+1:s.removed.length;
 const detail=s.selected==null||entering?'':` · kámen ${s.selected+1} · ${s.hits}/${s.need} ran`;
 return {
  room:'F03',visit:'F03-zaval',screen:entering?'after':s.phase==='choose'?'rubble':'work',
  phase:label,pair:s.pair,variant:'B · Šikmý skluz',
  moment:[s.ore?'Ruda':'Zával',s.better?'Zlatý':'Železný',label,
   s.skipped?'přeskočeno':`${stage}/${s.stones.length} hotovo${detail}`,
   s.pair&&!entering?'hráč '+s.owner:null].filter(Boolean).join(' · ')
 };
}
