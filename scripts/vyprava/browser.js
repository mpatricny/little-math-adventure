// Same rules as the private, two-seat rehearsal, but with the currently
// selected game slots. No family endpoint, auth token or server-side filesystem
// is bundled with the chapter. The isolated engine never selects a real slot.
import * as engine from './math.js';
import {makeProgress} from './progress.mjs';
import {mountainScope,mountainCheckpoint} from '../../src/systems/MountainRoute.ts';

export function openParty(host,warning){
 if(!host||![1,2].includes(host.count))throw Error('Chybí družina.');
 const members=Array.from({length:host.count},(_,i)=>({
  read(){
   const save=host.read(i);
   return {save,revision:save.timestamp};
  },
  write:(revision,next)=>host.write(i,revision,next)
 }));
 const ids=members.map(member=>member.read().save.player.gameplayProfileId);
 // Stable across devices. A slot number, display name or current band
 // cannot distinguish a newly-created hero from the previous occupant.
 const scope=mountainScope(ids);
 const progress=makeProgress(engine,members);
 const initial=members[0].read().save.player.kamenohradVyprava?.routes?.[scope];
 const checkpoint=mountainCheckpoint(initial);
 let pending,timer;
 function update(i,apply){
  const {save,revision}=members[i].read();
  const ledger=save.player.kamenohradVyprava??={receipts:{}};
  if(apply(ledger)===false)return;
  if(!members[i].write(revision,save))throw Error('Souběžné uložení.');
 }
 function flush(){
  clearTimeout(timer);
  if(!pending)return;
  try{
   update(0,ledger=>{
    const routes=ledger.routes??={};
    if(routes[scope]?.updated>pending.updated)throw Error('Novější postup.');
    // One leader may play alone and with different guests.
    routes[scope]=pending;
   });
   pending=null;warning('checkpoint',false);
  }catch{warning('checkpoint',true)}
 }
 function remember(run){
  // Audio cursors only live on this device. Music writes must not turn
  // into a stream of large cloud snapshots.
  const {cues,savedAt,...state}=run;
  const text=JSON.stringify(state);
  if(text===last)return;
  last=text;pending={updated:savedAt,checkpoint:text};
  clearTimeout(timer);timer=setTimeout(flush,650);
 }
 // A manual departure reactivates even an otherwise unchanged journey.
 let last=initial?.atShip?undefined:initial?.checkpoint;
 function study(rows){
  members.forEach((_,i)=>{
   const own=rows.filter(r=>r.seat===i||r.seat===-1);
   if(!own.length)return;
   update(i,ledger=>{
    const byKey=new Map((ledger.exercises??[]).map(r=>[r.key,r]));
    let changed=false;
    for(const row of own){
     const old=byKey.get(row.key);
     if(old&&(old.done||old.revision>=row.revision))continue;
     changed=true;byKey.set(row.key,row);
    }
    if(!changed)return false;
    ledger.exercises=[...byKey.values()].sort((a,b)=>a.updated-b.updated).slice(-180);
   });
  });
 }
 // Page hide cannot wait for fetch. The durable per-party outbox drains
 // before character loading on the next visit, with the original receipts.
 window.addEventListener('pagehide',flush);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
 return {
  ...progress,scope,count:members.length,study,remember,flush,
  checkpoint,
  history:members.flatMap(m=>m.read().save.player.kamenohradVyprava?.exercises??[]),
  close(){
   if(last)pending={updated:Date.now(),checkpoint:last,atShip:true};
   flush();host.close();
  }
 };
}
