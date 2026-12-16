// Author walkthrough only. Save the child's choices, never canvas objects,
// animation timers, or a score. A different sheet always opens clean.
import {stopAfter} from '../ulohy/brzda.js';
import {inspectRound} from './program.js';
import {attach,fitting} from './vazby.js';

const supported=new Set(['K01','K01-spojky','P02','P03','P04','P00-zvon']);
const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const indices=(a,n)=>Array.isArray(a)&&a.length<=n&&new Set(a).size===a.length&&a.every(k=>integer(k,n-1));
const sheet=s=>JSON.stringify([s.id,!!s.pair,s.task.seed,s.task.profile,s.task.rounds]);
const elapsed=(s,t)=>Math.max(0,Math.min(90,s.t-t));
export function rememberWork(s){
 if(!s.trip||!supported.has(s.id)||!s.task)return;
 const m=s.trip.workbench;
 if(s.done||s.trip.flags.has(s.id)||s.id==='P02'&&s.trip.bridgeBuilt){
  if(m)delete m[s.id];return
 }
 if(s.world?.mode!=='task')return;
 const job={sheet:sheet(s),round:s.round,value:structuredClone(s.value)};
 switch(s.task.kind){
  case 'balance':
   // A correct selection alone is not consent to leave. Only the bell
   // commits the trip, including when a worker is still on the wall.
   job.rang=s.ring!=null||s.waiting===true;
   if(s.ring!=null)job.ride=elapsed(s,s.ring);
   break;
  case 'stamp':
   job.turned=!!s.turned;job.history=s.history.slice(-96);break;
  case 'blocks':
   job.crane=s.engine?.rig?.checkpoint()??s.craneDraft;
   if(!job.crane)return;
   job.value=job.crane.moves;break;
  case 'cart':
   if(s.place){
    job.joints=s.place.inserted.slice();
    if(s.place.action)job.moving={i:s.place.action.i,elapsed:elapsed(s,s.place.action.since)};
   }else {
    job.rail=s.engine?.rig?.checkpoint()??s.railDraft;
    if(job.rail)job.value=job.rail.program.filter(Number.isInteger);
   }
   break;
  case 'brake':
   if(s.lockTime!=null)job.locking=elapsed(s,s.lockTime);
   job.pin=!!s.pinSpoken;break;
 }
 (s.trip.workbench??={})[s.id]=job;
}

// Rebuild anything derived from a choice with the same evaluator that
// accepts a tap. For example, a stored stack height cannot grant a crossing.
function restore(s,job){
 const {task}=s,i=job.round,r=task.rounds[i],value=job.value;
 switch(task.kind){
  case 'balance':{
   if(!indices(value,r.weights.length))return;
   const accepted=job.rang===true&&inspectRound(task,i,value).correct;
   const ride=Number.isFinite(job.ride)?Math.max(0,Math.min(11.57,job.ride)):0;
   return {value,when:Object.fromEntries(value.map(k=>[k,s.t-4])),returns:{},indication:null,
    waiting:false,ring:accepted?s.t-ride:null};
  }
  case 'stamp':{
   const valid=a=>Array.isArray(a)&&a.length===r.active.length&&a.every(n=>integer(n,4));
   if(!valid(value)||!Array.isArray(job.history)||!job.history.every(valid))return;
   return {value,history:job.history.slice(-96),turned:!!job.turned,flipFrom:Number(!!job.turned)};
  }
  case 'blocks':{
   if(!Array.isArray(value)||value.length>r.moves)return;
   const grid=r.start.slice();
   let locked=false;
   for(const [j,m] of value.entries()){
    if(!m||!integer(m.from,grid.length-1)||!integer(m.to,grid.length-1)||!grid[m.from]||locked)return;
    const trial=inspectRound(task,i,value.slice(0,j+1));
    if(trial.reason)return;
    grid[m.from]--;grid[m.to]++;locked=!!trial.correct;
   }
   const {from,to,pending,view}=job.crane??{};
   const cell=x=>integer(x,grid.length-1);
   if(pending){
    if(locked||!cell(pending.a)||!cell(pending.b))return;
    if(pending.undo){
     const last=value.at(-1);
     if(last?.from!==pending.b||last?.to!==pending.a)return;
    }else if(inspectRound(task,i,[...value,{from:pending.a,to:pending.b}]).reason)return;
   }
   const selected=cell(from)&&grid[from]&&!locked?from:null;
   const target=selected!=null&&cell(to)&&selected!==to?to:null;
   return {craneDraft:{moves:value,view:!!view,from:selected,to:target,pending}};
  }
  case 'cart':{
   if(!indices(value,r.stock.length))return;
   if(job.joints){
    const n=fitting(s.id).slots.length;
    if(i||value.length||!indices(job.joints,n)||job.joints.length===n)return;
    const a=job.moving;
    if(a&&(!integer(a.i,n-1)||job.joints.includes(a.i)||!Number.isFinite(a.elapsed)))return;
    const c={id:s.id};attach(c);c.place.inserted=job.joints;
    if(a)c.place.action={i:a.i,since:s.t-Math.min(.55,Math.max(0,a.elapsed))};
    return {value,place:c.place};
   }
   const row=job.rail?.program??Array(r.stock.length).fill(null);
   if(!Array.isArray(row)||row.length!==r.stock.length||row.some(k=>k!==null&&!integer(k,r.stock.length-1)))return;
   if(JSON.stringify(row.filter(Number.isInteger))!==JSON.stringify(value))return;
   const transfer=job.rail?.transfer&&inspectRound(task,i,row).correct;
   return {attached:true,place:null,railDraft:{program:row,running:!!job.rail?.running,...transfer&&{transfer:true}}};
  }
  case 'brake':{
   if(!value||!['left','right'].every(k=>integer(value[k],stopAfter(r[k],task.profile))))return;
   const lock=Number.isFinite(job.locking)&&inspectRound(task,i,value).correct;
   return {value,pinSpoken:!!job.pin,lockTime:lock?s.t-Math.max(0,Math.min(1.55,job.locking)):null};
  }
 }
}
// A revised card inventory does not undo installed parts or completed trips.
// Only migrate the same order of drivers, jobs, seed and arithmetic levels.
function reissueRail(s,job){
 if(s.id!=='P03'||s.task.kind!=='cart')return;
 try{
  const prev=JSON.parse(job.sheet),next=JSON.parse(sheet(s));
  if(!Array.isArray(prev)||prev.length!==5||JSON.stringify(prev.slice(0,4))!==JSON.stringify(next.slice(0,4)))return;
  const before=prev[4],after=next[4];
  if(!Array.isArray(before)||before.length!==after.length)return;
  for(const [i,r] of after.entries()){
   const old=before[i];
   if(JSON.stringify(old)===JSON.stringify(r))continue;
   if(!old||!(r.limit>10)||old.limit!==r.limit||!Array.isArray(old.stock)||
      old.id!==r.id||old.owner!==r.owner||old.passenger!==r.passenger||
      JSON.stringify(old.profile)!==JSON.stringify(r.profile))return;
  }
  if(job.joints||JSON.stringify(before[job.round])===JSON.stringify(after[job.round]))return job;
  return {round:job.round,value:[]};
 }catch{return}
}
export function recoverWork(s){
 if(!s.trip||!supported.has(s.id)||!s.task)return;
 const job=s.trip.workbench?.[s.id];
 if(!job)return;
 delete s.trip.workbench[s.id];
 if(s.trip.flags.has(s.id)||s.id==='P02'&&s.trip.bridgeBuilt)return;
 if(!integer(job.round,s.task.rounds.length-1))return;
 const matching=job.sheet===sheet(s)?job:reissueRail(s,job);
 if(!matching)return;
 const values=restore(s,matching);
 if(values)return {round:job.round,values};
}
