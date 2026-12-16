import {recoverable} from '../../silverpond-passage-v4/revize/obnova.js';
import {openFight} from '../../silverpond-passage-v4/revize/boj/portal.js';
import {openExcavation} from '../../silverpond-passage-v4/revize/varianty/tezba/c/vykop.js';
import {quarryCamera} from './quarry.js';
import {phase,skip,skipPreview,cleared} from './route.js';

// Experimental bridge to the actual in-game battle. A skipped exercise never
// counts as an answer. Victory is a separate world flag, not 12 pretend hits.
export function startBoard({s,host,options,looks,bandB,play,refresh,finish}){
 s.board={phase:'boot',answers:0,correct:0};
 return recoverable(openFight,{room:s.visit,host,limit:options.limit,looks,bandB,
  onEvent:event=>{
   if(event.type==='sound')play(event.key);
   if(event.type==='state'){s.board=event;refresh?.()}
   if(event.type==='storage-error')s.storageError=true;
  },
  onExit:result=>{
   s.board=null;
   s.receipt={outcome:result.outcome,reason:result.reason,answers:result.answers,correct:result.correct};
   if(result.outcome==='skipped')skip(s);
   else{
    phase(s,'trail');
    if(result.outcome==='victory'){
     s.practiceVictory=true;s.flash=s.time;
     s.fx.push('win');
    }
    s.fx.push('save');
   }
   finish();
  }
 })
}
export function boardLabel(s){
 const r=s.receipt,b=s.board;
 if(s.storageError)return 'Statistiky jen dočasně';
 if(!b){
  if(!r)return cleared(s)?'Cesta volná':s.room.enemy;
  if(r.outcome==='skipped')return 'Boj přeskočen';
  if(r.outcome==='error')return 'Chyba načítání';
  if(r.outcome==='cancelled')return 'Boj přerušen';
  if(r.outcome==='defeat')return 'Zkusit znovu';
  return 'Správně · '+r.correct+' / '+r.answers;
 }
 if(b.phase==='retry')return 'Souboj přerušen';
 if(b.phase==='boot')return 'Načítám souboj…';
 return [s.looks&&b.owner?'Hráč '+b.owner:'','Správně '+b.correct+' / '+b.answers].filter(Boolean).join(' · ');
}

// This close-up owns the six stones and the two players' individual turns.
// Persist its snapshot on each action. Only a finished pass clears the path.
export function startDig({s,host,options,looks,bandB,play,save,refresh,finish}){
 s.board={phase:'boot',screen:'rubble',answers:0,correct:0};
 return recoverable(opts=>openExcavation({...opts,resume:s.excavation,clearedStones:s.done}),{
  activity:'mine',room:s.visit,host,limit:options.limit,looks,bandB,
  onEvent:e=>{
   if(e.type==='sound')play(e.key);
   if(e.type==='storage-error')s.storageError=true;
   if(e.type!=='state')return;
   s.board=e;
   if(e.progress){s.excavation=e.progress;save()}
   refresh();
  },
  onExit:r=>{
   s.board=null;
   if(r.progress)s.excavation=r.progress;
   s.receipt={outcome:r.outcome,reason:r.reason,answers:r.answers,correct:r.correct};
   if(r.outcome==='finished'){
    s.removed=[0,1,2,3,4,5];s.selected=undefined;
    s.done=s.total;s.camera=quarryCamera(0);s.flash=s.time;
    phase(s,'trail');s.fx.push('win','save','say:finish');
   }else skipPreview(s);
   finish();
  }
 })
}
