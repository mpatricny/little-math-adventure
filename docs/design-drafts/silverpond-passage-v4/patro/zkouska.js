import {gameBoards} from '../pribeh/zaznam.js';
import {complete} from './pruchod.js';
// Optional author preview. The real boards stay in their own sandbox.
// The hall owns the walk, party, visits and the transition to the next task.
import {digState,mineVisit,pickPower} from './rany.js';
import {checkpoint} from './pruchod.js';
import {miner} from '../stezka/stridani.js';
import {deliveryUsed,openFight,openShop,openGuild,openRitual,openMining} from '../revize/boj/portal.js';
import {W,H} from './atelier.js';
import {frame as miningFrame,MAX_BOARD_FRACTION} from './haviri.js';
import {openSealTrade} from '../revize/varianty/pecet/nabidka.js';
import {canTradeSeal,finishForge} from '../revize/varianty/pecet/zasoba.js';
import {recoverable} from '../revize/obnova.js';

const open={fight:openFight,guild:openGuild,shop:openShop,ritual:openRitual,seal:openSealTrade};
const screens={fight:'fight',guild:'guild',shop:'shop',ritual:'arrival',seal:'seal-trade',mine:'work'};
const labels={fight:'boj',guild:'cech',shop:'obchod',ritual:'rituál',seal:'směnu',mine:'těžbu'};
const guarded=new Set(['P01','P03-obhlidka','P05','P06','BX']);
export const measures=()=>new URLSearchParams(location.search);
export function useBoards(){
 return gameBoards()&&!measures().has('dilna');
}

// One continuous MathBoard per rock. The forged head removes 3 points,
// a quick hit adds 1. Only real hits count for changing miners. Each new
// frame counts its own turns from one, including after a recoverable error.
function rockSession(count,onStroke,stone,shift,save){
 const power=pickPower,need=count*power;
 const previous=shift.current;
 let answers=previous?.answers??0,correct=previous?.correct??0,removed=previous?.removed??0;
 function record(){
  shift.current={index:stone-1,answers,correct,removed};save()
 }
 record();
 return options=>{
  const {host,stage,pair,onEvent,onExit}=options;
  const nextOwner=()=>miner(shift.hits,pair?2:1);
  const detail=()=>'Kámen '+stone+' · '+removed+' / '+need;
  const anchor=stage.host('mineBoard');
  const dock=document.createElement('div');
  dock.className='mineBoard';
  // Keep the left edge fixed and grow into the free space by the rubble.
  // Keep the entire 16:9 frame so the opaque parchment remains uncut.
  // At 600 CSS px the smallest four-choice hit target is 45 px high.
  dock.style.cssText=`position:absolute;left:${(anchor.x-anchor.width/2)*100/W}%;top:${anchor.y*100/H}%;transform:translateY(-50%);width:max(${anchor.width*100/W}%,600px);max-width:${MAX_BOARD_FRACTION*100}%;aspect-ratio:${W}/${H};z-index:${anchor.depth}`;
  host.append(dock);
  const fit=()=>{
   stage.mineBook=miningFrame(anchor,host.clientWidth||W);
   dock.style.top=stage.mineBook.y*100/H+'%';
  };
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  observer?.observe(host);fit();
  let board,closed=false,leaving=false;
  const baseAnswers=answers,baseCorrect=correct;
  const dispose=()=>{
   if(closed)return;
   closed=true;observer?.disconnect();delete stage.mineBook;
   stage.quarry?.cancel();board?.dispose();dock.remove();
  };
  const exit=result=>{
   if(closed)return;
   dispose();
   onExit({...result,answers,correct,broken:removed===need,owner:nextOwner()});
  };
  const fail=()=>exit({outcome:'error',reason:'turn-mismatch',phase:'mine'});
  const skip=()=>{
   if(closed||leaving)return false;
   leaving=true;
   if(board)return board.skip();
   exit({outcome:'skipped'});return true;
  };
  function receive(event){
   if(closed)return;
   const acknowledged=event.type==='turn-done';
   if(event.type!=='state'&&!acknowledged){onEvent(event);return}
   // The first answer is already in the training ledger before the arrow.
   // An acknowledgement or a final snapshot may repeat it, never count twice.
   const attempts=baseAnswers+event.answers;
   const solved=baseCorrect+(acknowledged?event.totalCorrect:event.correct);
   if(attempts>answers){
    if(attempts!==answers+1||removed===need||event.owner!==nextOwner()||
       solved!==correct&&solved!==correct+1)return fail();
    const success=solved===correct+1;
    const quick=success&&event.stroke?.turn===event.answers&&event.stroke?.owner===event.owner&&
      event.stroke.correct===true&&event.stroke.quick===true;
    const before=removed;
    answers=attempts;correct=solved;
    if(success){shift.hits++;removed=Math.min(need,removed+power+Number(quick))}
    record();
    const contact=()=>onStroke?.(success,Math.floor(removed/power),quick);
    if(success&&stage.quarry)stage.quarry.hit(event.owner,before,removed,removed===need,quick,contact);
    else contact();
   }
   if(closed)return;
   if(!acknowledged){
    onEvent({...event,answers,correct,detail:detail()});
    return;
   }
   if(leaving)return;
   if(attempts!==answers||solved!==correct)return fail();
   const next=()=>{
    if(closed||leaving)return;
    if(removed===need){
     leaving=true;
     if(!board.finish())fail();
    }else if(!board.next(nextOwner()))fail();
   };
   if(stage.quarry)stage.quarry.acknowledge(next);
   else next();
  }
  onEvent({type:'state',phase:'boot',owner:nextOwner(),answers,correct,detail:detail()});
  if(removed===need){
   // A retry after the last answer only completes the interrupted exit.
   queueMicrotask(()=>exit({outcome:'finished'}));
  }else{
   try{
    board=openMining({...options,stone,host:dock,owner:nextOwner(),count:1,continuous:true,keepVisible:true,speed:true,paceId:shift.paceId,
     onEvent:receive,onExit:exit});
   }catch(error){dispose();throw error}
  }
  return {skip,dispose,pause(value){dock.inert=!!value;board?.pause(value)}};
 };
}

export function activityDesk(root,s,stage,restore,update,underlay){
 const stageHost=root.querySelector('.liveWindow'),d=root.dataset;
 const counter=root.querySelector('[data-battle-count]');
 function tally({answers,correct,outcome}={}){
  if(!counter||!Number.isSafeInteger(answers)||!Number.isSafeInteger(correct))return;
  const label=({victory:'Vítězství',defeat:'Porážka',skipped:'Přeskočeno',error:'Chyba',cancelled:'Ukončeno'})[outcome]||'Probíhá boj';
  counter.textContent=label+' · správně '+correct+' / '+answers;
  counter.dataset.battleCount=answers;
 }
 tally(s.trip.battles?.[s.id]);
 const original=root.querySelector('#living'),targets=root.querySelector('.controls');
 let board=null,active='',closed=false,paused=false;
 s.trip.redeemedToken=deliveryUsed(s.pair);
 const found=()=>canTradeSeal('F02',s.pair);
 const shift=mineVisit(s.id)?digState(s.trip,s.id,s.task.rounds[0].questions.length):null;
 const save=()=>checkpoint(s.trip,s.id);
 function forget(){if(s.trip?.excavations)delete s.trip.excavations[s.id];save()}
 function clear(){
  if(active==='mine')original.inert=false;
  board=null;active='';targets.inert=false;
  for(const key of ['activity','activityScreen','activityPhase','player','answers','correct','detail'])delete d[key];
 }
 function show(kind,then,launch=open[kind]){
  if(closed||active||!stage()||!launch)return false;
  active=kind;
  if(kind==='fight')tally({answers:0,correct:0});
  if(kind==='mine')original.inert=true;
  const g=stage();
  s.keys.clear();g.down=g.hover='';targets.inert=true;
  d.activity=kind;d.activityScreen=screens[kind];d.activityPhase='boot';
  const options={host:stageHost,room:s.id,stage:g,pair:s.pair,
   looks:g.looks.slice(0,s.pair?2:1),limit:s.options.band,bandB:s.options.players?.[1]?.band,
   webTiers:(s.options.players||[s.options]).map(p=>p.tier),
   activity:kind,courier:kind==='shop'&&s.trip.flags.has('K02'),fx:(name,vol)=>s.fx(name,vol),
   onEvent:event=>{
    if(closed||active!==kind)return;
    if(event.type==='sound'){
     const key=event.key||'';
     if(/(correct|success|victory|unlock|level)/i.test(key))s.fx('odil',.12);
     else if(/(wrong|fail|rock|miss)/i.test(key))s.fx('kamen',.12);
     else if(/(attack|hit|block|shield)/i.test(key))s.fx('kov',.11);
     else if(/(wing|pet|spell)/i.test(key))s.fx('kridla',.12);
     return;
    }
    if(event.type==='storage-error'){d.temporary='true';return}
    if(event.type!=='state')return;
    if(kind==='fight')tally(event);
    if(kind==='shop'){
     const buyer=event.stats?.[(event.owner||1)-1];
     if(event.redeemed)s.trip.redeemedToken=deliveryUsed(s.pair);
     d.courier=event.courier?'available':event.redeemed?'spent':'';
     d.gold=buyer?.coins??'';d.weapon=buyer?.weapon||'';
    }
    d.activityScreen=event.screen||screens[kind];
    d.activityPhase=event.phase||'boot';d.player=event.viewOwner||event.owner||'';
    d.answers=event.answers??'';d.correct=event.correct??'';
    d.detail=event.reason||event.detail||event.kind||(event.required?`${event.solved||0} / ${event.required}`:'');
    if(kind==='ritual'&&s.id==='BX')s.localStudy?.ritual(event);
    if(kind==='ritual'&&event.screen==='offer')s.speak('ritual');
    if(kind==='ritual'&&s.id==='BX'&&event.screen==='after'&&event.required===event.solved&&
      event.required>0&&event.stats?.length===event.required&&event.stats.every(o=>o.solved)&&!s.trip.flags.has(s.id)){
     // The final answer, not the subsequent dismissal of its celebration,
     // frees the colony. A completely solved round no longer has a draft.
     complete(s.trip,s.e);
     s.trip.ritualResult={visit:s.id,stats:event.stats};
     s.remember?.();
    }
   },
   onExit:result=>{
    if(closed||active!==kind)return;
    d.previousActivity=kind;d.outcome=result.outcome;
    if(kind==='ritual'&&s.id==='BX'&&result.outcome==='skipped')s.localStudy?.ritual({...result,skipped:true});
    if(kind==='fight'){
     const {answers,correct,outcome}=result;
     tally((s.trip.battles??={})[s.id]={answers,correct,outcome});
    }
    if(result.reason)d.reason=result.reason;else delete d.reason;
    clear();original.focus({preventScroll:true});
    if(result.outcome==='skipped')(s.trip.skipped??=new Set()).add(s.id+'-'+kind);
    then(result);restore();
   }};
  if(kind==='fight'||kind==='ritual')underlay?.(kind);
  board=recoverable(launch,options);
  board.pause(paused);
  update();
  return true;
 }
 return {
  get excavation(){return shift},
  forget,
  get open(){return !!active},
  get mining(){return active==='mine'},
  get fighting(){return active==='fight'},
  get ritual(){return active==='ritual'},
  get label(){return labels[active]||''},
  skip(){return board?.skip()},
  pause(value){paused=!!value;board?.pause(paused)},
  dispose(){closed=true;board?.dispose();clear()},
  canOffer(){return s.id==='K02'&&s.trip.flags.has('K02')&&found()},
  forged(){finishForge(s.pair)},
  trade(then){if(this.canOffer())show('seal',then)},
  visit(kind,then){show(kind,then)},
  mine({count=4,onStroke,done,skip,cancel}){
   if(!shift||active||!Number.isSafeInteger(count)||count<=0)return false;
   return show('mine',r=>{
    if(r.outcome==='skipped')skip?.();
    else if(r.outcome==='finished'&&r.broken){
     shift.broken.push(s.selected);shift.current=null;done?.();save();
    }
    else cancel?.();
   },rockSession(count,onStroke,(s.selected??s.round??0)+1,shift,save));
  },
  guard(next,cancel,optional=false){
   if(!optional&&(!guarded.has(s.id)||s.trip.calmed?.has(s.id)))return false;
   show('fight',r=>{
    if(!['victory','skipped'].includes(r.outcome)){cancel();return}
    (s.trip.calmed??=new Set()).add(s.id);next();
   });
   return true;
  }
 }
}
