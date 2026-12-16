// Household console, separate from the save. Only paired devices can submit
// exercise snapshots. The adult report is only served over loopback.
import {inspect,replace} from './members.mjs';
import {boardRows} from './board-context.js';
export {boardRows};
import {knownTask} from '../../docs/design-drafts/silverpond-passage-v4/vyprava/prostredi.js';

const token=/^[0-9a-f]{32}$/;
const number=(n,max=1e7)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const check=ok=>{if(!ok)throw new TypeError('Neplatné měření.')};
// Keep accepting pre-rename snapshots queued by a sleeping client.
const previousKinds={smith:'K01',cubes:'P02',rail:'P03',lift:'P00'};
const time=t=>Number.isSafeInteger(t)&&t>=946684800000&&t<7258118400000;
function snapshot(r){
 check(r&&typeof r==='object'&&typeof r.run==='string'&&token.test(r.run));
 const {run,seat,party,kind,room,index,band,tier,slots,layout,started,updated,attempts,revision,firstMs,firstCorrect,activeMs,assisted,done,partial}=r;
 check(typeof kind==='string'&&(knownTask(kind,room)||Object.hasOwn(previousKinds,kind)&&previousKinds[kind]===room));
 check([1,2].includes(party)&&[-1,0,1].includes(seat)&&number(index,999)&&number(tier,3)&&number(slots,100));
 check(typeof band==='string'&&/^[A-E]?$/.test(band)&&typeof layout==='string'&&/^[a-zA-Z0-9_-]{0,48}$/.test(layout));
 if(['web','scales','wind'].includes(kind))check(seat!==-1&&band&&slots>0);
 if(kind==='bridge'||kind==='fish')check(seat===-1);
 check(time(started)&&time(updated)&&number(revision,1e9)&&revision>0&&number(attempts)&&number(activeMs,31*86400000));
 check([done,assisted,partial].every(v=>typeof v==='boolean'));
 check(attempts?number(firstMs,activeMs)&&typeof firstCorrect==='boolean'&&typeof r.firstAssisted==='boolean'
  :firstMs===null&&firstCorrect===null&&!done);
 check(!firstCorrect||(done&&attempts===1));
 const key=[run,room,kind,index,seat].join('.');
 check(r.key===key);
 return {key,run,seat,party,kind,room,index,band,tier,slots,layout,started,updated,attempts,revision,
  firstMs,firstCorrect,firstAssisted:r.firstAssisted===true,activeMs,assisted,done,partial};
}

export function makeJournal(file){
 let cache,tail=Promise.resolve();
 async function read(){
  if(!cache){
   const records=file?await inspect(file,{version:1,items:[]}):{version:1,items:[]};
   if(records.version!==1||!Array.isArray(records.items))throw Error('Neznámý formát deníku.');
   cache=new Map(records.items.map(r=>[r.key,r]));
  }
  return cache;
 }
 function queue(rows){
  const job=tail.then(async()=>{
   const saved=await read(),next=new Map(saved);
   let dirty=false;
   for(const r of rows){
    const old=next.get(r.key);
    if(old&&(r.sequenceIndex||old.done||old.revision>=r.revision||r.activeMs<old.activeMs||r.attempts<old.attempts))continue;
    next.set(r.key,r);dirty=true;
   }
   if(!dirty)return;
   if(file)await replace(file,{version:1,items:[...next.values()]});
   cache=next;
  });
  tail=job.catch(()=>{});
  return job;
 }
 return {
  receive(batch){
   check(Array.isArray(batch)&&batch.length>0&&batch.length<=24);
   return queue(batch.map(snapshot));
  },
  confirmed(seat,before,after,answers){
   const rows=boardRows(seat,before,after,answers);
   if(rows.length)return queue(rows);
  },
  async list(){await tail;return [...(await read()).values()].sort((a,b)=>a.started-b.started||a.seat-b.seat)}
 };
}
