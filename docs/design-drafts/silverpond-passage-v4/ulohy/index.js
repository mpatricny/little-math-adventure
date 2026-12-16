import { seededRandom } from '../../../../src/systems/puzzles/PuzzleRandom';
import { jobs, systems } from './catalog.js';
import { participants } from './profile.js';
import * as stamp from './kovani.js';
import * as rubble from './tezba.js';
import * as blocks from './kostky.js';
import * as cart from './vozik.js';
import * as brake from './brzda.js';
import * as number_web from './ritual.js';
import * as balance from './vaha.js';

export { puzzles, jobs, systems } from './catalog.js';
export { practiceTier } from './profile.js';

const generators = {stamp,rubble,blocks,cart,brake,number_web,balance};

// Identical options recreate exactly the same sheet. A second visit, rewind or
// wrong answer changes no numbers. Explicit new practice increments the seed.
export function taskFor(id, options = {}) {
  if (!Object.hasOwn(jobs,id)) return null;
  const {kind,job,title,brief,result} = jobs[id];
  const {name:system,file,skill,reuse,origin} = systems[kind];
  const seed = options.seed ?? 0;
  if (!Number.isSafeInteger(seed)) throw new RangeError('Neplatné číslo zadání');
  const salt = Array.from(id).reduce((h,ch)=>Math.imul(h^ch.charCodeAt(0),16777619),2166136261);
  const {learners,profile} = participants(kind,options);
  const data = generators[kind].make({id,job,seed,profile,learners,
    rng:seededRandom(seed^salt),avoidIds:options.avoidIds});
  return {id,kind,title,brief,result,system,source:'ulohy/'+file,skill,reuse,origin,seed,profile,...data};
}

function roundAt(task,index) {
  if (!task || !Object.hasOwn(generators,task.kind) || !Number.isInteger(index))
    return undefined;
  return task.rounds[index];
}

export function inspectRound(task,index,value) {
  const round = roundAt(task,index);
  return round ? generators[task.kind].inspect(round,value) : {correct:false,reason:'round'};
}
export const checkRound = (task,index,value) => inspectRound(task,index,value).correct;

// For worked examples in the authoring book, never the child's initial input.
export function answerFor(task,index=0) {
  const round = roundAt(task,index);
  return round ? generators[task.kind].answer(round) : null;
}
