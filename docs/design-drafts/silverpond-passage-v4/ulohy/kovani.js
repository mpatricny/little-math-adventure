import { pickPuzzle, pick, shuffle, seededRandom } from '../../../../src/systems/puzzles/PuzzleRandom';

const fields = [0,1,2,3,4,5];
function surface(r) {
  const values = Array(r.stamp.length);
  for (let i=0; i<r.stamp.length; i++) {
    const row = Math.floor(i/r.cols), col = i%r.cols;
    const dest = r.turn === 'mirror'
      ? row*r.cols + r.cols-col-1
      : col*r.rows + r.rows-row-1;
    values[dest] = r.stamp[i];
  }
  return values;
}
export function answer(r) {
  const target = surface(r);
  return r.active.map(i => target[i]-r.stock[i]);
}
export function inspect(r, planned) {
  if (!Array.isArray(planned) || planned.length !== r.active.length
    || planned.some(n => !Number.isInteger(n) || n<0 || n>4)) return {correct:false,reason:'hits'};
  const result = r.stock.slice(), target = surface(r);
  for (const [j,i] of r.active.entries()) result[i] += planned[j];
  const mismatches = r.active.filter(i => result[i] !== target[i]);
  return {correct:!mismatches.length, result, mismatches};
}
const format = (r, values) => [values.slice(0,r.cols), values.slice(r.cols)].map(row=>row.join(' ')).join(' / ');

const patterns = new Map();
function plates(cols,tier) {
  const key = cols + '/' + tier;
  if (patterns.has(key)) return patterns.get(key);
  const ceiling = tier+1;
  const pool = [];
  function fill(prefix) {
    if (prefix.length < 2*cols) {
      for (let count=0; count<=ceiling; count++) fill([...prefix,count]);
      return;
    }
    const r = {rows:2, cols, stamp:prefix, turn:cols===2?'rotate':'mirror'};
    const target = surface(r);
    // Keep an unmistakable orientation. A symmetric plate or two mirrored
    // identical outer slots would make the taught operation unnecessary.
    if (target.filter((n,i)=>n!==prefix[i]).length < 3) return;
    if (target.filter(n=>!n).length !== 1 || !target.includes(ceiling)) return;
    if (cols === 3 && (target[0]===target[2] || target[3]===target[5])) return;
    pool.push(r);
  }
  fill([]);
  const cycle = shuffle(pool,seededRandom(997*cols+tier));
  patterns.set(key,cycle);
  return cycle;
}
export function make({job,profile,rng,seed}) {
  const {tier} = profile;
  const cycle = plates(job==='parts'?3:2,tier);
  // Walk the entire shuffled catalogue once before reusing a stamp.
  const offset = (seed%cycle.length + cycle.length)%cycle.length;
  const plate = pickPuzzle(cycle,()=> (offset + 0.5)/cycle.length);
  const target = surface(plate);
  let fixed = [];
  if (plate.cols===3) {
    // The blank is already finished, and the second finished recess belongs
    // to another part. All three pieces still need a real blow.
    const empty = target.indexOf(0);
    fixed = [empty,pick(fields.filter(i=>i%3!==empty%3),rng)];
  }
  const active = fields.filter(i=>i<target.length && !fixed.includes(i));
  const stock = target.map((n,i) => fixed.includes(i) ? n : 0);
  const partial = shuffle(active.filter(i=>target[i]>=2),rng).slice(0,tier===3 ? 3 : tier-1);
  for (const i of partial) stock[i] = 1+Math.floor(rng()*(target[i]-1));
  const r = {...plate, stamp:plate.stamp.slice(), stock, active};
  return {rounds:[r],
    example:'Raznice · '+format(r,r.stamp)+'. Na kovadlině · '+format(r,stock.map((n,i)=>fixed.includes(i)?'['+n+']':n))+'.',
    solution:'Hotový otisk · '+format(r,target)+'. Další údery do volných polí po řádcích · '+answer(r).join(', ')+'.'};
}
