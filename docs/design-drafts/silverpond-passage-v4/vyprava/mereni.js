// Each host owns an isolated clock. No names, solutions, recordings or account
// identifiers in the journal. A snapshot replaces an earlier snapshot of the same
// exercise. Interrupted attempts stay visible, separate from completed ones.
export const newTripId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');

export function exerciseClock({run,seats,previous={},completed={},publish,now=()=>performance.now(),date=()=>Date.now()}){
 let row=null,since=null,blocked=false,waiting=false;
 const holds=new Set();
 function advance(){
  const at=now();
  if(since!=null&&row)row.activeMs+=Math.max(0,at-since);
  since=(!row||row.done||blocked||waiting||holds.size)?null:at;
 }
 function save(urgent=true){
  if(!row)return;
  row.updated=date();
  row.revision++;
  const snap={...row,activeMs:Math.round(row.activeMs)};
  if(!row.done)previous[row.key]=snap;
  else {delete previous[row.key];completed[row.key]=row.updated}
  publish(snap,urgent);
 }
 function leave(){
  if(!row)return;
  advance();save();
  row=null;since=null;waiting=false;
 }
 function focus({kind,room,index,owner,profile,slots,layout='',partial=false}){
  const seat=owner==null?-1:seats[owner];
  const key=[run,room,kind,index,seat].join('.');
  if(row?.key===key)return;
  leave();
  waiting=false;
  // A reload between locking a correct answer and the end of the animation
  // must never replace a queued completion with a fresh, pending attempt.
  if(Object.hasOwn(completed,key))return;
  const older=previous[key];
  row=older?{...older}:{
   key,run,room,kind,index,seat,party:seats.length,band:profile?.band??'',tier:profile?.tier??0,
   slots,layout,partial,started:date(),revision:0,activeMs:0,firstMs:null,
   attempts:0,firstCorrect:null,assisted:false,done:false
  };
  advance();save(false);
 }
 function pause(value){
  if(blocked===value)return;
  blocked=value;advance();
  if(blocked)save();
 }
 function hold(reason,on){
  if(holds.has(reason)===!!on)return;
  if(on)holds.add(reason);else holds.delete(reason);
  advance();if(on)save();
 }
 function wait(value){
  if(waiting===value)return;
  waiting=value;advance();
  if(waiting)save();
 }
 // A worked example uses its own values. It cannot reveal, answer or
 // change the first decision on the actual task.
 function example(){if(row&&!row.exampleSeen){advance();row.exampleSeen=true;save(false)}}
 function hint(){if(row&&!row.assisted){advance();row.assisted=true;save(false)}}
 function answer(correct){
  if(!row)return;
  advance();
  if(!row.attempts){
   row.firstMs=Math.round(row.activeMs);
   row.firstCorrect=correct;
   row.firstAssisted=row.assisted;
  }
  row.attempts++;row.done=correct;
  const ms=Math.round(row.activeMs);
  save();
  if(correct){row=null;since=null;waiting=false}
  return ms;
 }
 function checkpoint(urgent=false){if(row&&(since!=null||urgent)){advance();save(urgent)}}
 // The number web owns its own active-time clock inside the board. Import
 // cumulative per-player snapshots, including resumed attempts, just once.
 function ritual(event){
  const {room,owner,webId,stats}=event;
  if(!webId||!['BX','P06'].includes(room)||!Array.isArray(stats)||stats.length!==seats.length)return;
  for(const [i,t] of stats.entries()){
   if(!t.solved&&i!==owner-1&&!t.activeMs&&!t.submissions)continue;
   const seat=seats[i],key=[run,room,'web',0,seat].join('.');
   const old=previous[key];
   if(Object.hasOwn(completed,key)||old&&(old.activeMs>t.activeMs||old.attempts>t.submissions))continue;
   const changed=!old||old.attempts!==t.submissions||old.assisted!==!!t.assisted||t.solved;
   if(!changed&&t.activeMs-old.activeMs<750&&event.screen==='task')continue;
   if(!changed&&old.activeMs===t.activeMs)continue;
   const updated=date();
   const snap={key,run,room,kind:'web',index:0,seat,party:seats.length,band:t.band,tier:t.tier,
    slots:t.slots,layout:t.layout,partial:false,started:old?.started??updated,updated,
    revision:(old?.revision??0)+1,activeMs:t.activeMs,attempts:t.submissions,
    firstMs:t.firstMs,firstCorrect:t.answers?!!t.correct:null,firstAssisted:!!t.firstAssisted,
    assisted:!!t.assisted,done:!!t.solved};
   if(snap.done){delete previous[key];completed[key]=updated}else previous[key]=snap;
   publish(snap,changed);
  }
 }
 return {focus,pause,wait,hold,leave,hint,example,answer,checkpoint,ritual};
}

export function attachStudy(frame,run,seats,warning,account=null){
 const journalKey='kamenohrad.mereni.1'+(account?'.'+account.scope:'');
 let state;
 try{state=JSON.parse(localStorage.getItem(journalKey))}catch{}
 if(!state?.open||!state.queue)state={open:{},queue:{}};
 state.completed??={};
 for(const r of account?.history??[]){
  if(r.run!==run)continue;
  if(r.done){state.completed[r.key]=r.updated;delete state.open[r.key]}
  else if(!state.completed[r.key]&&(state.open[r.key]?.revision??0)<r.revision)state.open[r.key]=r;
 }
 for(const [key,r] of Object.entries(state.queue))if(r.done)state.completed[key]=r.updated;
 for(const key of Object.keys(state.completed).sort((a,b)=>state.completed[b]-state.completed[a]).slice(512))
  if(!state.queue[key])delete state.completed[key];
 // Retain a resumable checkpoint locally even after the Mac has confirmed it.
 // Only the most recent unfinished visits stay here. The Mac keeps history.
 for(const k of Object.keys(state.open).sort((a,b)=>state.open[b].updated-state.open[a].updated).slice(64))delete state.open[k];
 function store(){
  try{localStorage.setItem(journalKey,JSON.stringify(state));warning('journal',false)}
  catch{warning('journal',true)}
 }
 let busy=false,scheduled;
 async function flush(){
  if(busy)return;
  clearTimeout(scheduled);scheduled=null;
  const batch=Object.values(state.queue).slice(0,24);
  if(!batch.length)return;
  busy=true;
  let retry=500;
  try{
   if(account)account.study(batch);
   else {
    const res=await fetch('study',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify(batch)});
    if(res.status!==204)throw Error('Měření');
   }
   for(const r of batch)if(state.queue[r.key]?.revision===r.revision)delete state.queue[r.key];
   store();warning('journalConnection',false);
  }catch{retry=6000;warning('journalConnection',true)}
  finally{
   busy=false;
   if(Object.keys(state.queue).length)scheduled=setTimeout(flush,retry);
  }
 }
 const clock=exerciseClock({run,seats,previous:state.open,completed:state.completed,publish(row,urgent){
  state.queue[row.key]=row;store();
  if(urgent)void flush();
  else scheduled??=setTimeout(flush,850);
 }});
 let suspended=false;
 const pause=()=>clock.pause(suspended||document.hidden||frame.inert||frame.hidden||frame.style.opacity==='0');
 const cover=new MutationObserver(pause);
 cover.observe(frame,{attributes:true,attributeFilter:['inert','hidden','style']});
 document.addEventListener('visibilitychange',()=>{pause();if(document.hidden)void flush()});
 window.addEventListener('pagehide',()=>{suspended=true;pause();void flush()});
 window.addEventListener('pageshow',()=>{suspended=false;pause()});
 window.addEventListener('online',flush);
 setInterval(()=>clock.checkpoint(),8000);
 pause();void flush();
 return {...clock,flush};
}
