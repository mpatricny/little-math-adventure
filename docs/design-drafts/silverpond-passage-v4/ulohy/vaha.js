import { pickPuzzle, shuffle } from '../../../../src/systems/puzzles/PuzzleRandom';

const sum = list => list.reduce((s, value) => s + value, 0);

// There are at most eight beetles. Enumerate *mass combinations*, not subsets:
// exchanging two identical beetles isn't another mathematical decomposition.
export function decompositions({start, target, weights}) {
  const need = target - start, ones = weights.filter(x => x === 1).length;
  const forms = [];
  for (let pairs = 0; pairs <= weights.length - ones; pairs++) {
    const singles = need - pairs * 2;
    if (singles >= 0 && singles <= ones) forms.push({singles, pairs});
  }
  return forms;
}
export function answer(r) {
  const {singles, pairs} = decompositions(r).at(-1);
  const stock = [0, singles, pairs];
  return r.weights.flatMap((weight, i) => stock[weight]-- > 0 ? [i] : []);
}
export function inspect(r, selection) {
  if (!Array.isArray(selection) || new Set(selection).size !== selection.length
    || selection.some(i => !Number.isInteger(i) || i < 0 || i >= r.weights.length))
    return {correct: false, reason: 'beetles'};
  const weight = r.start + sum(selection.map(i => r.weights[i]));
  return {weight, remaining: r.target - weight, correct: weight === r.target};
}
export function make({profile, rng}) {
  const {tier} = profile, max = Math.min(profile.max, 10);
  const minNeed = Math.min(max - 2, [0, 2, 3, 6][tier]);
  const maxNeed = Math.min(max - 1, [0, 4, 6, 9][tier]);
  const pool = [];
  for (let target = 4; target <= max; target++) {
    for (let start = 1; start < target; start++) {
      const need = target - start;
      if (need < minNeed || need > maxNeed) continue;
      for (let singles = 2; singles <= 6; singles++)
        for (let pairs = 1; singles + pairs <= 8; pairs++) {
          const weights = [...Array(singles).fill(1), ...Array(pairs).fill(2)];
          const round = {start, target, weights};
          if (decompositions(round).length < 2) continue;
          if (max > 5 && (tier === 1 && weights.length > 5 || tier === 3 && weights.length < 6)) continue;
          pool.push(round);
        }
    }
  }
  const r = pickPuzzle(pool, rng);
  r.weights = shuffle(r.weights, rng);
  const variants = decompositions(r).map(({singles, pairs}) =>
    [...Array(pairs).fill(2), ...Array(singles).fill(1)].join(' + '));
  return {
    rounds: [r],
    example: 'Prázdný koš váží ' + r.start + ', prázdná kabina ' + r.target + '. Brouci váží ' + r.weights.join(', ') + '.',
    solution: 'Doplň ' + (r.target - r.start) + '. Možné sestavy · ' + variants.join(' nebo ') + '.'
  };
}
