import { shuffle } from '../../../../src/systems/puzzles/PuzzleRandom';

const gap = ({start, target}) => target - start;
// The jaw hits a physical stop one tooth past contact. Pressing the handle
// against the stop again cannot add invisible turns outside the number band.
export const stopAfter = (side,profile) => Math.min(profile.max,gap(side)+1);
export const answer = r => ({left: gap(r.left), right: gap(r.right)});

export function make({profile, rng}) {
  const max = Math.min(10, profile.max);
  const low = profile.tier === 3 && max > 5 ? 2 : 1;
  const high = [0, 3, 5, max - 1][profile.tier];
  const positions = [];
  for (let target = 4; target <= max; target++)
    for (let start = Math.max(1, target - high); start <= target - low; start++)
      positions.push({start, target});
  // Different starting marks, different distances and independent stops. Simply
  // copying the first dial or lining up equal numerals never solves both sides.
  const pairs = [];
  for (const left of positions) for (const right of positions)
    if (left.target !== right.target && left.start !== right.start && gap(left) !== gap(right))
      pairs.push({left, right});
  const rounds = [], seen = new Set();
  for (const r of shuffle(pairs, rng)) {
    const {left, right} = answer(r), key = left + '/' + right;
    if (seen.has(key)) continue;
    rounds.push(r);
    seen.add(key);
    if (rounds.length === 4) break;
  }
  if (rounds.length !== 4) throw new Error('Zkouška brzdy vyžaduje čtyři dvojice');
  const formula = side => side.start + ' + □ → ' + side.target;
  const first = rounds[0];
  return {rounds, example: 'Vlevo ' + formula(first.left) + '. Vpravo ' + formula(first.right) + '.',
    solution: 'Otočení vlevo a vpravo po jednotlivých zkouškách · ' +
      rounds.map(r => [gap(r.left), gap(r.right)].join(' a ')).join(' → ') + '.'};
}

export function inspect(r, value) {
  const result = {};
  for (const side of ['left','right']) {
    const turns = value?.[side];
    if (!Number.isSafeInteger(turns) || turns < 0) return {correct: false, reason: 'turns'};
    const remaining = gap(r[side]) - turns;
    result[side] = {remaining, state: remaining === 0 ? 'touch' : remaining < 0 ? 'blocked' : 'gap'};
  }
  return {...result, correct: result.left.remaining === 0 && result.right.remaining === 0};
}
