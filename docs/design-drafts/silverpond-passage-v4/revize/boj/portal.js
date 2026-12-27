// The only bridge from the review book to the opaque game frame. Never send
// wardrobe names, individual saves, comments, storage access or an answer key.
import {exchanges,recordExchange} from '../../patro/zetony.js';
import {reviewStore,tripHost} from '../../pribeh/zaznam.js';
import {forgeDoor,keepUpgrades,convertedSeal} from './pecet.js';
import {cityReport} from './mesto-ucet.js';

const channel='kamenohrad-board-v1', memory=new Map();
const prefix='kamenohrad.trenink.v1.';
const asBand=n=>['A','B','C','D','E'].includes(n)?n:Number(n)===20?'E':'C';
const dirty=new WeakSet(),localCounters=new Set();

function trainingCache(runId,tabOnly=false) {
 if(!tabOnly&&!runId&&tripHost()?.town)return tripHost().town.inventory;
 // Direct room previews are temporary. Keep the anonymous combat
 // history in the same tab as the rest of that rehearsal.
 const space=()=>tabOnly?sessionStorage:localStorage;
 // Only a disposable reference goes into the review run. Standalone previews
 // use memory for the lifetime of the page, so they cannot resume a book run.
 const store=tabOnly?null:reviewStore();
 const ref='boj.trenink.v1';
 let id=runId||store?.getItem(ref);
 if(!id&&store){id=crypto.randomUUID();store.setItem(ref,id)}
 const persistent=/^[\da-z-]{1,64}$/i.test(id||'');
 const key=prefix+(persistent?id:'standalone');
 let records=memory.get(key);
 if(!records&&persistent){
  try{records=JSON.parse(space().getItem(key))}catch{}
 }
 if(!records||typeof records!=='object'||Array.isArray(records))records={};
 memory.set(key,records);
 function refresh(){
  if(!persistent){
   if(id||store)throw Error('Chybí úložiště průchodu.');
   return;
  }
  if(dirty.has(records)||!runId&&store?.getItem(ref)!==id)throw Error('Neuložený průchod.');
  const raw=space().getItem(key);
  if(raw==null&&Object.keys(records).length)throw Error('Ztracený průchod.');
  const latest=raw==null?{}:JSON.parse(raw);
  if(!latest||typeof latest!=='object'||Array.isArray(latest))throw Error('Neplatný průchod.');
  Object.assign(records,latest);
 }
 // Opening a new frame in an already running document can follow a
 // successful forge transaction in a different same-origin document.
 if(persistent&&!dirty.has(records)){
  try{refresh()}catch{}
 }
 const cache={
  persisted:persistent,lock:key+'.sealF02',counter:key+'.deliveryF03',refresh,
  commit(patch){
   if(persistent){
    const data=JSON.stringify({...records,...patch});
    space().setItem(key,data);
    if(space().getItem(key)!==data)throw Error('Zápis se nepotvrdil.');
   }
   Object.assign(records,patch);
  },
  get:seat=>records[seat],
  save(seats,values,delivery,desk){
   if(!Array.isArray(values)||values.length!==seats.length)return false;
   if(desk||delivery||persistent&&!dirty.has(records)){
    try{refresh()}catch{return false}
   }
   const patch={};
   for(const [i,seat] of seats.entries()){
    let row=values[i];
    if(row?.band!==seat.slice(-1))continue;
    if(desk){
     row=cityReport(desk.previous[i],row,records[seat],desk.units);
     if(!row)return 'conflict';
    }
    // A lesson or a tab still using the previous kit must not undo an
    // earned item. Puzzle drafts and expedition profiles have other owners.
    patch[seat]=/^[01]-[A-E]$/.test(seat)?keepUpgrades(row,records[seat]):row;
   }
   if(delivery){
    // The first confirmation and its kit must land together. Never retain
    // a free upgrade in memory after a failed or already redeemed exchange.
    patch.delivery=recordExchange(cache.get,seats.map(k=>patch[k]),delivery);
    if(!patch.delivery)return false;
   }
   if(desk||delivery){
    try{cache.commit(patch);return true}catch{return false}
   }
   Object.assign(records,patch);
   if(!persistent)return true;
   try{space().setItem(key,JSON.stringify(records));dirty.delete(records);return true}
   catch{dirty.add(records);return false}
  }
 };
 const migrated=convertedSeal(cache);
 if(migrated&&!dirty.has(records)){
  try{cache.commit(migrated)}catch{dirty.add(records)}
 }
 return cache;
}

function openBoard(activity,{host,looks,limit,bandB,webTiers,runId,gifts,room='R01',owner,count,stone,courier=false,sample=false,star=false,continuous=false,keepVisible=false,speed=false,paceId,onExit,onEvent},doly=false){
 continuous=activity==='mine'&&continuous===true;
 speed=continuous&&speed===true;
 if(continuous)count??=1;
 const town=activity==='shop'||activity==='guild',ritual=activity==='ritual';
 if(ritual&&!['BX','P06'].includes(room))throw RangeError('Neznámé místo rituálu.');
 const frame=document.createElement('iframe'), params=new URLSearchParams(location.search);
 frame.title=ritual?'Rituál':town?(activity==='shop'?'Zbrojnice':'Cech'):activity==='fight'?(room==='R01'?'Souboj s krabem':'Souboj'):'Těžba';
 frame.className='practiceBoard';
 frame.setAttribute('sandbox','allow-scripts');
 frame.setAttribute('referrerpolicy','no-referrer');
 frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;z-index:10;background:transparent;color-scheme:dark';
 const nest=doly&&ritual;
 const url=new URL(nest?'plan/hra/boj/ritual.html':doly?'plan/hra/boj/index.html':ritual?'revize/boj/ritual.html':town?'revize/boj/mesto.html':'revize/boj/index.html',document.baseURI);
 if(nest&&/^[\da-z-]{1,64}$/i.test(runId||''))url.searchParams.set('zadani',runId);
 for(const key of ['kontrola','gl'])if(params.has(key))url.searchParams.set(key,'');
 if(ritual&&room==='BX'&&params.get('interier')==='dilny')url.searchParams.set('interier','dilny');
 if(town)url.searchParams.set('interier',params.get('interier')==='hora'?'hora':'dilny');
 if(activity==='fight'&&room!=='R01')url.searchParams.set('mistnost',room);
 // The same C hall is visible while the sandbox decodes its first frame.
 // No second interactive room or loading overlay; the real board paints over it.
 if(activity==='guild'){
  const image=new URL(window.scenario?.guildCover||'revize/varianty/cech/cech-C.jpg',document.baseURI);
  frame.style.background='center / contain no-repeat url("'+image.href+'")';
 }
 frame.src=url.href;
 const team=(looks?.length?looks:[{}]).slice(0,2).map(({characterType,hair,color,height})=>({characterType,hair,color,height}));
 const bands=[asBand(limit),asBand(bandB||limit)].slice(0,team.length);
 const seats=bands.map((band,i)=>i+'-'+band);
 // A web has personal first attempts but one shared draft per location and
 // group. It may read the selected lesson level, never replace battle stats.
 const recordKeys=ritual?[...seats.map(s=>'web-'+s),'draft-'+room+'-'+seats.join('-')]:seats;
 const family=doly?null:tripHost()?.expedition;
 const cache=family?family.openBoard(room,stone):trainingCache(runId,doly&&new URLSearchParams(location.search).has('zdroj'));
 const keepPace=speed&&typeof paceId==='string'&&/^[\da-z-]{1,64}$/i.test(paceId);
 const paceKeys=keepPace?seats.map(seat=>'pace-'+room+'-'+seat):[];
 let live=true,ready=false,paused=false,leaving=false,waiting=false,turn=0,latest={answers:0,correct:0,stats:[]};
 let starting=false,releaseCounter,desk;
 const receipts=[],offers=seats.map(()=>false);
 // A sandboxed frame's window messages can arrive only after its next
 // paint. Pass this specific rehearsal a private return port at startup,
 // so individual edits reach the tab before an immediate page reload.
 const edits=nest&&typeof MessageChannel==='function'?new MessageChannel():null;
 if(edits)edits.port1.onmessage=ev=>{
  if(live&&ready&&ev.data?.channel===channel)handle(ev);
 };
 const send=data=>frame.contentWindow?.postMessage({channel,...data},'*',edits&&data.type==='start'?[edits.port2]:[]);
 // Report layout pixels, never the number of pixels in the backing canvas.
 const surface=()=>({width:frame.clientWidth,height:frame.clientHeight});
 const bounds=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  if(live&&ready&&!leaving)send({type:'surface',surface:surface()});
 }):null;
 const close=(outcome,reason)=>{
  if(!live)return;
  live=false;
  bounds?.disconnect();
  edits?.port1.close();
  releaseCounter?.();
  clearTimeout(timer);
  window.removeEventListener('message',receive);
  frame.remove();
  if(outcome)onExit?.({...latest,outcome,...(reason?{reason}:{})});
 };
 const leave=type=>{
  if(type==='skip'&&family)return false;
  if(!live||leaving||type==='finish'&&!waiting)return false;
  leaving=true;
  if(!ready){close('skipped');return true}
  send({type,turn});
  clearTimeout(timer);
  timer=setTimeout(()=>close('error','leave-timeout'),3000);
  return true;
 };
 function begin(){
   if(!live||ready)return;
   ready=true;
   const city=town?{courier:offers.some(Boolean),couriers:offers,sample:sample===true&&!runId&&!reviewStore(),star:star===true}:{};
   const web=ritual?{webs:recordKeys.map(cache.get),webTiers}:{};
   const pace=paceKeys.map(key=>{
    const row=cache.get(key);
    return row?.id===paceId?row.refs:undefined;
   });
   // The lower-room rehearsal may only select an anonymously earned kit.
   const earned=doly&&activity==='fight'?{gifts:team.map((_,i)=>({guard:gifts?.[i]?.guard===true,grip:gifts?.[i]?.grip===true}))}:{};
   const previous=seats.map(cache.get);
   if(desk)desk.previous=previous;
   send({type:'start',surface:surface(),...earned,expedition:!!family,hostPause:!!tripHost(),activity,team,bands,previous,paused,room,owner,count,...city,...web,continuous,keepVisible:continuous&&keepVisible===true,...(speed?{speed,pace}:{})});
 }
 // Only one K02 counter may offer the travellers' F03 tokens. A second window
 // can still open at once and pay with coins. Leave F02 independent.
 async function openCounter(){
  function enter(granted){
   if(!live)return;
   cache.refresh();
   if(!granted)return begin();
   const used=exchanges(cache.get);
   seats.forEach((_,i)=>{offers[i]=!used[i]});
   if(!offers.some(Boolean))return begin();
   const held=new Promise(resolve=>{
    localCounters.add(cache.counter);
    releaseCounter=()=>{localCounters.delete(cache.counter);resolve()};
   });
   begin();
   return held;
  }
  try{
   if(cache.persisted)await navigator.locks.request(cache.counter,{ifAvailable:true},enter);
   else await enter(!localCounters.has(cache.counter));
  }catch{
   if(!live||ready)return;
   onEvent?.({type:'storage-error'});
   begin();
  }
 }
 function receive(ev){
  if(!live||ev.origin!=='null'||ev.source!==frame.contentWindow||ev.data?.channel!==channel)return;
  handle(ev);
 }
 function handle(ev){
  const {type,state,records,key}=ev.data;
  if(type==='ready'&&!starting){
   starting=true;
   if(town&&!family)desk={units:ev.data.units};
   if(activity==='shop'&&courier&&(!family||family.town))openCounter();
   else begin();
   return;
  }
  if(!ready)return;
  if(type==='pace'&&keepPace&&Array.isArray(ev.data.refs)&&ev.data.refs.length===seats.length){
   const values=ev.data.refs.map((refs,i)=>({band:bands[i],id:paceId,refs}));
   if(cache.save(paceKeys,values)===false)onEvent?.({type:'storage-error'});
   return;
  }
  if(type==='turn-done'){
   if(!continuous||leaving||waiting||ev.data.turn!==turn+1||typeof ev.data.correct!=='boolean')return;
   if(!state||state.answers!==turn+1||state.owner!==1&&!(state.owner===2&&team.length===2))return;
   if(records&&cache.save(seats,records)===false)onEvent?.({type:'storage-error'});
   latest=state;waiting=true;turn=ev.data.turn;
   frame.style.pointerEvents='none';
   const quick=ev.data.correct&&state.stroke?.quick===true&&state.stroke.correct===true&&state.stroke.owner===state.owner&&state.stroke.turn===turn;
   onEvent?.({...state,type,turn,totalCorrect:state.correct,correct:ev.data.correct,...(speed?{quick}:{})});
   return;
  }
  if(type==='state'||type==='exit'){
   if(!leaving)clearTimeout(timer);
   // Share F02's short write lock, not the long-lived F03 counter lease.
   // Read, merge and commit together even when two tabs close at once.
   if(desk&&cache.persisted&&globalThis.navigator?.locks){
    navigator.locks.request(cache.lock,()=>report(ev.data)).catch(()=>{
     if(live){onEvent?.({type:'storage-error'});close('error','storage-error')}
    });
   }else report(ev.data);
  }else if(type==='sound')onEvent?.({type,key});
 }
 function report({type,state,records,outcome}){
   if(!live)return;
   const index=(state?.owner??1)-1;
   const delivery=activity==='shop'&&state?.redeemed&&state.redeemed!==receipts[index]&&{index,item:state.redeemed};
   if(records||delivery){
    const saved=delivery&&(!releaseCounter||!offers[index]||receipts[index])?false:cache.save(recordKeys,records,delivery,desk);
    if(saved===false||saved==='conflict'){
     onEvent?.({type:'storage-error'});
     if(desk||delivery||saved==='conflict'){close('error','storage-error');return}
    }else{
     if(delivery)receipts[index]=delivery.item;
     if(desk)desk.previous=records;
    }
   }
   if(state){
    latest=state;
    onEvent?.({...state,type:'state'});
   }
   if(type==='exit'){
    const end=['victory','defeat','skipped','error','finished','cancelled'].includes(outcome)?outcome:'error';
    const reason=end==='error'?(state?.reason||'game-error'):undefined;
    close(end,reason);
   }
 }
 let timer=setTimeout(()=>close('error','load-timeout'),25000);
 window.addEventListener('message',receive);
 frame.addEventListener('error',()=>close('error','frame-error'),{once:true});
 host.append(frame);bounds?.observe(frame);frame.focus();
 return {
  skip:()=>leave('skip'),dispose:()=>close(),finish:()=>leave('finish'),
  next(owner){
   if(!live||leaving||!waiting||owner!==1&&!(owner===2&&team.length===2))return false;
   waiting=false;frame.style.pointerEvents='auto';
   send({type:'next',owner,turn});
   return true;
  },
  pause(value){
   if(!live||paused===!!value)return;
   paused=!!value;
   if(ready)send({type:'pause',paused});
  }
 };
}
// The lower book has its own visual manifest and isolated saves.
export const openLowerRitual=options=>openBoard('ritual',options,true);
export const openLowerFight=options=>openBoard('fight',options,true);
export const openLowerMining=options=>openBoard('mine',options,true);
export const openFight=options=>openBoard('fight',options);
// One batch, or continuous single-question turns with explicit next(owner).
// The caller decides the owner, required effort, resulting
// animation and when a vein is cleared. The board never grants ore or damage.
export const openMining=options=>openBoard('mine',options);
export const openShop=options=>openBoard('shop',{...options,room:'K02'});
export const openGuild=options=>openBoard('guild',{...options,room:'K03'});
export const openRitual=options=>openBoard('ritual',options);
export const {sealChoices,redeemSeal}=forgeDoor(trainingCache,asBand);

export function deliveryUsed(pair){
 const used=exchanges(trainingCache().get);
 return !!used[0]&&(!pair||!!used[1]);
}
