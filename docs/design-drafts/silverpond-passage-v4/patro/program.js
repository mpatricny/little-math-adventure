// Joint registry for the author book. Trials use the game's skill snapshot,
// with independent seeds and item effects. No battle or save is started here.
import * as upper from '../ulohy/index.js';
import {mineJobs,mineTask,mineInspect,mineAnswer} from '../ulohy/doly.js';
import {lowerJobs,lowerTask,lowerInspect,lowerAnswer} from '../ulohy/merici.js';
export const jobs={...upper.jobs,...mineJobs,...lowerJobs};
const deep=id=>Object.hasOwn(lowerJobs,id);
const below=id=>Object.hasOwn(mineJobs,id);
export const taskFor=(id,options)=>(deep(id)?lowerTask:below(id)?mineTask:upper.taskFor)(id,options);
export const inspectRound=(task,i,value)=>(deep(task?.id)?lowerInspect:below(task?.id)?mineInspect:upper.inspectRound)(task,i,value);
export const answerFor=(task,i=0)=>(deep(task?.id)?lowerAnswer:below(task?.id)?mineAnswer:upper.answerFor)(task,i);

// The first calibrated leg is P00 to M00. After restoring heat, a different
// counterweight unlocks the ancient station, whichever floor we start from.
// Both use the same generator, difficulty cap and set of legal decompositions.
export function liftTask(options,lower=false){
 const first=taskFor('P00-zvon',options);
 if(!lower)return first;
 const need=r=>r.target-r.start;
 const initial=first.rounds[0];
 let best=first;
 for(let i=1;i<=24;i++){
  const trial=taskFor('P00-zvon',{...options,seed:((options.seed||0)+i)|0}),r=trial.rounds[0];
  if(need(r)===need(initial))continue;
  best=trial;
  if(r.target!==initial.target)return trial;
 }
 return best;
}
