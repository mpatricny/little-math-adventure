// Shared playback for the standalone study and the actual room. The
// caller owns its clock and persistence. A stone is an inventory index.
import {initial,replay,advance} from './program.js';
import {clamp} from './trat.js';

export const description=n=>({switch:'Výhybka',take:'Zvednout',put:'Položit'})[n]||(n>0?'Doprava ':'Doleva ')+Math.abs(n);

export function controls(s,{setMode,effects,store,begin,answer=()=>{},spark=()=>{}}){
 // The wagon sample already contains a sequence of wheel clicks (3.3 s).
 // Never stack it per numbered sleeper, including when a command is stepped.
 let nextRattle=0;
 function rolling(level=.15){
  if(s.clock<nextRattle)return;
  nextRattle=s.clock+3.3;
  effects('vuz',level);
 }
 function play(step){
 if(!s.row.some(Number.isInteger))return;
 if(s.stage==='play'){s.run=null;setMode('edit');return}
 if(s.stage==='pause'){
  s.run.step=step;s.run.mode='play';
 }else s.run=replay(s.job,s.row,step);
 setMode('play');effects('kov');
}
function complete(skip=false){
 s.transfer=0;
 s.skipped=s.skipped.filter(id=>id!==s.job.id);
 if(skip){
  s.skipped.push(s.job.id);
  s.run=null;
  s.initial={...initial(s.job),at:s.job.dock,switched:true,upper:true,cargo:s.job.kind==='hook'?'stand':'cart'};
 }else effects('reward.crystal',.48);
 setMode('transfer');store();
}
function tick(dt){
 s.clock+=dt;
 if(s.stage==='play'){
  const action=advance(s.run,dt,s.less);
  if(!action)return;
  if(action==='error'||action==='won'){
   s.attempts[s.index]=(s.attempts[s.index]||0)+1;
   answer(action==='won');
   if(action==='won'){complete();return}
   setMode('error');store();effects('math.retry',.42);return;
  }
  if(action==='move')rolling();else effects('kov',.37);
  setMode(s.run.mode);
 }else if(s.stage==='transfer'){
  const last=s.index===s.jobs.length-1,change=s.index===0;
  const before=s.transfer;
  s.transfer=clamp(s.transfer+dt/(s.less?.34:last?1:change?.68:4.85));
  if(!last&&!change){
   if(before<.19&&s.transfer>=.19)rolling(.21);
   if(before<.55&&s.transfer>=.55){effects('kov',.54);spark()}
   if(before<.85&&s.transfer>=.85)effects('puzzle.place');
  }
  if(s.transfer>=1){
   if(last){setMode('done');store()}
   else begin(s.index+1);
  }
 }
}

 function changed(){
 s.row=s.belt.row();s.run=null;setMode('edit');store();effects('puzzle.place');
}
function operation(k){
 if(k==='step'||k==='play')return play(k==='step');
 if(k==='undo'){
  const i=s.row.findLastIndex(Number.isInteger);
  if(i>=0&&s.belt.down('slot',i)&&s.belt.up(...s.belt.target('slot',i)))changed();
 }
}

 return {tick,changed,operation,complete};
}
