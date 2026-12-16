import { pickPuzzle, pick, shuffle } from '../../../../src/systems/puzzles/PuzzleRandom';

// A plan is six column heights in row order, seen from above. Every transfer
// lifts the uppermost block. The six blocks stay on the platform throughout.
const cells = [0,1,2,3,4,5];
const indices = state => [...state.keys()];
const distance = (a,b) => a.reduce((n,h,i) => n + Math.max(0, h-b[i]), 0);
const agrees = (state, plan) => plan.every((n,i) => n === null || n === state[i]);
const planText = plan => [plan.slice(0,3), plan.slice(3)].map(row => row.map(n => n ?? '□').join(' ')).join(' / ');

function states(prefix = [], rest = 6) {
  if (prefix.length === cells.length) {
    const used = prefix.filter(Boolean).length;
    return rest === 0 && used >= 3 && used <= 5 ? [prefix] : [];
  }
  const out = [];
  for (let h=0; h<=Math.min(rest, 4); h++) out.push(...states([...prefix, h], rest-h));
  return out;
}
const boards = states();
function isSupport(plan) {
  // At least one continuous row reaches the far bank. Its transverse braces
  // occupy the other row, so reading a single silhouette cannot be enough.
  return [0,3].some(row => plan.slice(row,row+3).every(Boolean)
    && plan.slice(3-row,6-row).some(Boolean));
}
function transfer(state, from, to) {
  const next = state.slice();
  next[from]--;
  next[to]++;
  return next;
}
function choices(state, target) {
  const cells=indices(state);
  return cells.filter(i=>state[i]>target[i]).flatMap(from =>
    cells.filter(i=>state[i]<target[i]).map(to=>({from,to})));
}
export function answer(r) {
  // A shortest proof from only the public clues. No generated private sequence
  // is needed for either the worked example or validation.
  function solve(state, step) {
    if (step === r.moves) return agrees(state, r.target) ? [] : null;
    for (const move of choices(state, r.target)) {
      const next = transfer(state, move.from, move.to);
      if (!agrees(next, r.plans[step+1])) continue;
      const tail = solve(next, step+1);
      if (tail) return [move,...tail];
    }
    return null;
  }
  return solve(r.start, 0);
}

export function inspect(r, program) {
  if (!Array.isArray(program)) return {correct:false, reason:'moves'};
  const cells=indices(r.start);
  const frames = [r.start.slice()];
  let state = frames[0];
  for (const [step, move] of program.entries()) {
    const {from,to} = move ?? {};
    const fail = reason => ({correct:false, frames, reason, step});
    if (step>=r.moves || !cells.includes(from) || !cells.includes(to) || from === to)
      return fail('move');
    if (!state[from]) return fail('empty');
    if (r.bases && state[from]<=r.bases[from]) return fail('foundation');
    if (state[to] >= 4) return fail('height');
    state = transfer(state,from,to);
    frames.push(state);
    if (!agrees(state,r.plans[step+1])) return fail('plan');
    if (distance(state,r.target) > r.moves-step-1) return fail('distance');
    // A '?' allows any height consistent with the remaining public plans.
    if (step+1<r.moves && !answer({...r,start:state,moves:r.moves-step-1,plans:r.plans.slice(step+1)})) return fail('future');
  }
  return {correct:program.length===r.moves && agrees(state,r.target), frames};
}

export function make({profile,rng}) {
  const moves = profile.tier + 1;
  const target = pickPuzzle(boards.filter(isSupport), rng);
  const start = pick(boards.filter(b => distance(b,target)===moves &&
    cells.filter(i=>b[i]>target[i]).length>=2 && cells.filter(i=>b[i]<target[i]).length>=2), rng);
  const plans = [start];
  let state = start;
  for (let step=1; step<moves; step++) {
    const {from,to} = pick(choices(state,target),rng);
    state = transfer(state,from,to);
    const cue = pick([from,to],rng);
    const visible = [cue, ...shuffle(cells.filter(i=>i!==cue),rng).slice(0, [0,3,1,0][profile.tier])];
    plans.push(state.map((h,i)=>visible.includes(i) ? h : null));
  }
  plans.push(target);
  const r = {rows:2,cols:3,start,target,plans,moves};
  const proof = answer(r);
  if (!proof) throw new Error('Mezikroky lávky si odporují');
  const label = i => (i<3?'A':'B') + (i%3+1);
  return {rounds:[r], example:'Půdorysy · '+plans.map(planText).join(' → ')+'. Horní řada A, dolní B.',
    solution:'Jedna cesta · '+proof.map(({from,to}) => label(from)+' → '+label(to)).join(', ')+'.'};
}
