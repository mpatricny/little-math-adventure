import {miner,share} from '../../../../stezka/stridani.js';
import {boulders} from '../a/predloha.js';
import {free,available} from '../b/jadro.js';

// Visual time belongs to the swing, never to the answer or the bonus clock.
export const timing={miss:.12,contact:.32,land:.70,break:.78,load:.62,fall:.75,departure:.90};
const total=boulders.length;
const limit=n=>n==='E'||Number(n)===20?20:10;
const count=n=>Number.isSafeInteger(n)&&n>=0;
// Support geometry can vary by gallery. The ledger, turn policy and
// timing are shared, including when a checkpoint is loaded on a new device.
function supports(stones){
 const openIds=p=>available({stones,removed:p.removed});
 const openTo=(p,id)=>free({stones,removed:p.removed},id);
function ready(p){
 if(p.selected==null){
  const ids=openIds(p);
  if(ids.length===1)p.selected=ids[0];
 }
 return p.selected==null?'choose':'board';
}
function restore(saved,key,players,need){
 if(!saved||saved.key!==key)return;
 if(![1,2].includes(saved.v)||typeof saved.paceId!=='string'||!/^[a-z0-9-]{1,64}$/i.test(saved.paceId)||
    !Array.isArray(saved.removed)||saved.removed.length>total||!Array.isArray(saved.tally)||saved.tally.length!==players)return;
 const removed=[],tally=[];
 for(const id of saved.removed){
  if(!openTo({removed},id))return;
  removed.push(id);
 }
 const {hits,selected,owner,answers,correct,paceId}=saved;
 const carried=saved.carried??0;
 if(!count(carried)||carried>=total||carried>removed.length)return;
 const broken=removed.length-carried;
 const from=saved.v===1?correct:saved.from;
 if(!count(from)||from>correct)return;
 if(selected!==null&&!openTo({removed},selected)||!count(hits)||hits>=need||hits>0&&selected==null)return;
 if(!count(answers)||!count(correct)||answers<correct||correct>need*broken+hits||
    correct<broken+Number(!!hits)||owner!==miner(correct,players,from))return;
 for(const row of saved.tally){
  if(!row||![row.answers,row.correct,row.quick].every(count)||row.quick>row.correct||row.correct>row.answers||
    row.correct!==share(correct,players,from,tally.length+1))return;
  tally.push({answers:row.answers,correct:row.correct,quick:row.quick});
 }
 if(tally.reduce((sum,row)=>sum+row.answers,0)!==answers)return;
 return {v:2,key,paceId,from,...(carried?{carried}:{}),removed,selected,hits,owner,answers,correct,tally,...(removed.length===total&&saved.closed===true?{closed:true}:{})};
}

 return {openIds,openTo,ready,restore};
}
export function excavation({room='F03-zaval',looks,limit:band,bandB,ore=false,better=false,resume,clearedStones,stones=boulders}){
 if(stones.length!==total)throw Error('Chybí část závalu');
 const {openIds,openTo,ready,restore}=supports(stones);
 const players=looks?.length===2?2:1,need=players+1;
 const bands=[limit(band),limit(bandB||band)].slice(0,players);
 const key=[room,ore?'ore':'stone',...bands].join('/');
 const p=restore(resume,key,players,need)??{
  v:2,key,from:0,paceId:crypto.randomUUID(),removed:[],selected:null,hits:0,owner:1,answers:0,correct:0,
  tally:bands.map(()=>({answers:0,correct:0,quick:0}))
 };
 // The old pile had different support edges and no personal answer ledger.
 // Rebuild its physical progress in a legal order, without minting new hits.
 if(!resume&&count(clearedStones)&&clearedStones>0&&clearedStones<total){
  p.carried=clearedStones;
  while(p.removed.length<clearedStones)p.removed.push(openIds(p)[0]);
 }
 const state={progress:p,room,ore,better,need,total,bands,players,phase:p.closed?'done':p.removed.length===total?'leave':ready(p),
  turn:0,clock:0,t:0,blocked:null,hover:null,warning:0,pending:null,impact:false};
 function phase(name){
  state.phase=name;state.t=0;state.hover=null;state.blocked=null;
 }
 function choose(id){
  if(state.phase!=='choose')return false;
  if(!openTo(p,id)){state.warning=.55;state.blocked=id;return false}
  p.selected=id;phase('board');return true;
 }
 function setTool(enhanced){
  if(state.pending||!['choose','board'].includes(state.phase))return false;
  state.better=!!enhanced;return true;
 }
 // Record the physical outcome in the same transaction as the first answer.
 // The animation reads "before". A skip, pause or reload can neither lose
 // that stroke nor apply it twice, including before the acknowledgement arrow.
 function accept(stroke){
  if(!stroke||state.pending||state.phase!=='board'||p.selected==null||stroke.owner!==p.owner||
    stroke.turn!==state.turn+1||typeof stroke.correct!=='boolean'||typeof stroke.quick!=='boolean')return false;
  const {turn,owner,correct}=stroke,quick=correct&&stroke.quick;
  const target=p.selected,base=state.better?2:1;
  const power=correct?base+Number(quick):0;
  const amount=Math.min(need-p.hits,power);
  const broken=p.hits+amount===need;
  state.pending={turn,owner,correct,quick,target,base,power,amount,broken,before:p.hits};
  const score=p.tally[owner-1];p.answers++;score.answers++;
  if(correct){
   p.correct++;score.correct++;if(quick)score.quick++;
   p.hits+=amount;
   if(broken){p.removed.push(target);p.hits=0;p.selected=null}
   p.owner=miner(p.correct,players,p.from);
   phase('swing');
  }
  return true;
 }
 function acknowledge(event){
  if(event?.type!=='turn-done'||event.turn!==state.turn+1)return false;
  if(!state.pending&&!accept(event))return false;
  const stroke=state.pending;
  if(stroke.turn!==event.turn||stroke.owner!==event.owner||stroke.correct!==event.correct||stroke.quick!==event.quick)return false;
  state.turn=event.turn;
  if(!stroke.correct)phase('miss');
  return true;
 }
 function advance(dt){
  const events=[];
  if(!Number.isFinite(dt)||dt<=0||state.phase==='done')return events;
  const last=state.t;
  state.t+=dt;state.clock+=dt;state.warning=Math.max(0,state.warning-dt);
  const next=()=>{
   // The board and the visible impact run concurrently. Wait for both
   // before presenting the next question. A late arrow never replays a hit.
   if(state.pending?.turn!==state.turn){phase('settled');return}
   state.pending=null;state.impact=false;
   if(p.removed.length===total){phase('leave');events.push('leave')}
   else{
    phase(ready(p));
    if(state.phase==='board')events.push('next');
   }
  };
  if(state.phase==='settled'&&state.pending.turn===state.turn)next();
  else if(state.phase==='miss'&&state.t>=timing.miss)next();
  else if(state.phase==='swing'){
   if(!state.impact&&state.t>=timing.contact){
    state.impact=true;events.push('impact');
   }
   if(state.t>=timing.break){
    if(state.pending.broken){phase('chute');events.push('break')}
    else next();
   }
  }else if(state.phase==='chute'){
   if(last<timing.load&&state.t>=timing.load)events.push('load');
   if(state.t>=timing.fall)next();
  }else if(state.phase==='leave'&&state.t>=timing.departure){
   phase('done');events.push('finish');
  }
  return events;
 }
 function snapshot(){
  const {pending,phase,impact}=state;
  const leaving=phase==='leave'||phase==='done';
  return {
   room,ore,better:state.better,phase,screen:leaving?'after':phase==='choose'?'rubble':'work',
   total,need,hits:phase==='settled'?p.hits:pending?pending.before+(impact?pending.amount:0):p.hits,
   owner:pending?.owner??p.owner,selected:phase==='settled'?p.selected:pending?.target??p.selected,
   removed:p.removed.slice(0,p.removed.length-Number(!!pending?.broken&&phase==='swing')),
   available:phase==='choose'?openIds(p):[],quick:pending?.quick??false,
   power:pending?.power??(state.better?2:1),accepted:!!pending,
   answers:p.answers,correct:p.correct,progress:structuredClone(p)
  };
 }
 return {state,choose,setTool,accept,acknowledge,advance,snapshot};
}
