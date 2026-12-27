// Trusted parent only. The game receives an anonymous learning profile and
// sends locked first answers. A response to an older batch cannot erase a new one.
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');

// The run belongs to one exact party. Keep the board's first pace snapshot
// in the same commit as the path, never in the children's learning records.
export function tripMemory(run,save){
  const pace=run.pace??={};
  return {
    pace:key=>Object.hasOwn(pace,key)?pace[key]:undefined,
    remember(keys,rows){
      let changed=false;
      for(const [index,key] of keys.entries()){
        const next=rows[index];
        if(!key.startsWith('pace-')||!next?.id)return false;
        if(pace[key]?.id!==next.id){pace[key]=next;changed=true}
      }
      return !changed||save()!==false;
    }
  };
}

// A stored course can outlive a promotion. Changing the board's coarse
// C/E label halfway through the lake would draw a different wind field.
// Use the label on the saved URL only for this exact unfinished visit.
// The actual arithmetic board always reads the latest mastery record.
export function resumeProfile(profile,prior,url){
  if(prior.pathname!==url.pathname||prior.hash!==url.hash||
    !['#lake','#fork','#mine','#guardian','#ledge','#return'].includes(url.hash))return profile;
  const fixed={...profile};
  for(const key of ['obor','obor2']){
    const value=prior.searchParams.get(key);
    if(key in profile&&['10','20'].includes(value))fixed[key]=value;
  }
  return fixed;
}
export async function connectParty(host,saveWarning,args,account=null){
  const key='kamenohrad.pokusy.v1'+(account?'.'+account.scope:'');
  const queue=JSON.parse(localStorage.getItem(key))||Array.from({length:account?.count??2},()=>({stream:id(),seq:0,pending:[]}));
  const active=[],timers=[],failed=[];
  const announce=()=>saveWarning('cloud',failed.some(Boolean));
  function store(){
    try{localStorage.setItem(key,JSON.stringify(queue));saveWarning('outbox',false);return true}
    catch{saveWarning('outbox',true);return false}
  }
  async function send(seat){
    if(active[seat])return active[seat];
    const lane=queue[seat];
    if(!lane.pending.length)return;
    const events=lane.pending.slice(0,40);
    while(events.length>1&&new Blob([JSON.stringify(events)]).size>50000)events.pop();
    clearTimeout(timers[seat]);
    const work=(async()=>{
      try{
        const request={seat,stream:lane.stream,events};
        const res=account?null:await fetch('progress',{method:'POST',headers:{'Content-Type':'application/json'},
          keepalive:true,body:JSON.stringify(request)});
        const result=account?await account.record(request):res.ok&&await res.json();
        if(result.seq!==events.at(-1).seq)throw Error('Uložení');
        lane.pending.splice(0,events.length);
        failed[seat]=!store();
      }catch{failed[seat]=true}
      finally{
        active[seat]=null;announce();
        if(lane.pending.length)timers[seat]=setTimeout(()=>send(seat),failed[seat]?4200:250);
      }
    })();
    active[seat]=work;
    return work;
  }
  function push(seat,row){
    const lane=queue[seat];
    lane.pending.push({...row,seq:++lane.seq});
    const ok=store();
    if(lane.pending.length===1)timers[seat]=setTimeout(()=>send(seat),160);
    return ok;
  }
  const flush=()=>Promise.all(queue.map((_,i)=>send(i)));
  if(!store())throw Error('Úložiště');
  const drain=()=>Promise.all(queue.map(async(lane,i)=>{
    while(lane.pending.length){
      await send(i);
      if(failed[i])throw Error('Čekám na připojení.');
    }
  }));
  await drain();
  async function load(){
    if(account)return account.load(true);
    const r=await fetch('family',{cache:'no-store'});
    if(!r.ok)throw Error('Rodina');
    return r.json();
  }
  const party=await load();
  const seats=args.has('solo')?[args.get('solo')==='2'?1:0]:[0,1];
  const people=seats.map(i=>party[i]);
  // The display name, already approved for the tablet, follows the seat
  // through each disposable board. The remote profile id never leaves the Mac.
  const profileFor=p=>({...p.profile,displayName:p.name});
  const profiles=people.map(profileFor);
  const mark='kamenohrad.vyber.1.'+(account?.scope??seats.join('.'));
  const current=people.map(({characterType,hair,color,height})=>({characterType,hair,color,height}));
  let looks=current;
  if(!account&&(!localStorage.getItem(mark)||args.has('vzhled')||args.has('nova'))){
    const {dressParty}=await import('./satna.js');
    looks=await dressParty(host,people);
    looks.forEach((look,i)=>push(seats[i],{kind:'look',look}));
    localStorage.setItem(mark,'1');
    void flush();
  }
  window.addEventListener('pagehide',flush);
  window.addEventListener('online',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()});
  let memory=tripMemory({},()=>true);
  // No performance-based adjustment. The current arithmetic domain alone sets
  // the puzzle policy. The lake and battle keep their own existing ranges.
  const puzzleProfile=band=>({band,tier:{A:1,B:2,C:2,D:3,E:3}[band]});
  const puzzleProfiles=profiles.map(p=>puzzleProfile(p.puzzleBand));
  let trip,windDirty=false,landing;
  // Boat answers run in the Mac's mastery engine. Before the first land
  // encounter, bring back the updated retry pool, counters and current band.
  // Never replace either seat's temporary inventory, character or appearance.
  function afterLake(){
    if(!windDirty||landing)return landing;
    const expected=seats.map(i=>queue[i].seq);
    landing=(async()=>{
      try{
        await drain();
        const latest=await load();
        if(seats.some((seat,i)=>queue[seat].seq!==expected[i]))return;
        const confirmed=seats.map(seat=>latest[seat].profile);
        confirmed.forEach(({band,puzzleBand,mathStats},i)=>{
          profiles[i]={...profiles[i],band,puzzleBand,mathStats};
          puzzleProfiles[i]=puzzleProfile(puzzleBand);
        });
        windDirty=false;saveWarning('landing',false);
      }catch{saveWarning('landing',true)}
      finally{landing=null}
    })();
    return landing;
  }
  const place=(room,seat)=>({room,trip,at:Date.now(),band:profiles[seat]?.puzzleBand??puzzleProfiles[seat]?.band});
  return {seats,puzzleProfiles,begin:(id,run,save)=>{trip=id;memory=tripMemory(run,save)},looks,slot:mark+'.cesta',profiles,
    afterLake,
    wind(i,row){windDirty=true;return push(seats[i],{...row,kind:'answer',context:'lake',location:place('L00',i)})},
    flush,drain,
    openBoard(room,stone){
      // The board repeats its entire prefix while animating and on exit.
      const count=seats.map(()=>0);
      const bout=id(),duo=seats.length===2?bout:null;
      const effects=seats.map(()=>0);
      const selection=m=>{
        const practice=m?.masteryData?.practice;
        return {mode:practice?.mode??'progress',target:practice?.pinnedTargetId??null};
      };
      const choices=profiles.map(p=>selection(p.mathStats));
      const fighting=new Set(),settled=new Set();
      return {
        get:key=>key.startsWith('pace-')?memory.pace(key):profiles[Number(key[0])],
        save(keys,records){
          if(!Array.isArray(records)||records.length!==keys.length)return false;
          if(keys.every(key=>key.startsWith('pace-')))return memory.remember(keys,records);
          let ok=true;
          records.forEach((r,i)=>{
            if(!r?.expedition||!Array.isArray(r.attempts)||!seats.includes(seats[i])){ok=false;return}
            if(r.attempts.length<count[i])return;
            const submit=event=>{ok=push(seats[i],event)&&ok};
            const choice=selection(r.mathStats);
            if(choices[i].mode!==choice.mode||choices[i].target!==choice.target){
              submit({kind:'practice',...choice,guild:room==='K03'});
              choices[i]=choice;
            }
            // Purchases and completed challenges share the answer sequence.
            // Their order survives repeated frames, an offline retry or reload.
            const extra=Array.isArray(r.effects)?r.effects:[];
            for(let j=count[i];j<=r.attempts.length;j++){
              while(effects[i]<extra.length&&extra[effects[i]].after<=j){
                const event=extra[effects[i]++];
                if(room==='K02'&&event.kind==='purchase'||room==='K03'&&['trialEnd','assign','examEnd'].includes(event.kind))submit(event);
              }
              if(j===r.attempts.length)break;
              const row=r.attempts[j],fight=row.context?.startsWith('battle');
              if(fight)fighting.add(i);
              submit({...row,kind:'answer',location:{...place(room,i),...(stone?{stone}:{})},...(fight?{bout,...(duo?{duo}:{})}:{})});
            }
            if(fighting.has(i)&&!settled.has(i)&&(r.result||duo&&r.duoFinished===true)){
              submit({kind:duo?'duoEnd':'soloEnd',...(duo?{duo}:{}),...(r.result?{bout,result:r.result}:{})});
              settled.add(i);
            }
            if(room==='K03'){
              const before=profiles[i].kit.catacombFoxJourney?.awards;
              for(const [target,tiers] of Object.entries(r.kit.catacombFoxJourney?.awards??{})){
                for(const [tier,earned] of Object.entries(tiers)){
                  if(earned?.allocation&&before?.[target]?.[tier]?.allocation===null)
                    submit({kind:'assign',target,tier,ability:earned.allocation});
                }
              }
            }
            count[i]=r.attempts.length;
            if(/^[A-E]$/.test(r.puzzleBand))puzzleProfiles[i]=puzzleProfile(r.puzzleBand);
            const exchange=profiles[i].exchange??extra.find(e=>e.kind==='purchase'&&e.courier)?.item;
            profiles[i]={...r,exchange,displayName:people[i].name,attempts:[],effects:[]};
          });
          return ok;
        }
      };
    }
  };
}
