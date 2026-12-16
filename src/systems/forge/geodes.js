import { personalWebProfile } from '../puzzles/NumberWebSession';
import { allowsWebStep } from '../puzzles/NumberWebCapabilities';
import { getLearningFrontier } from '../LearningProgress';

export function lattice(width, end = 1) {
  const rows = [],
    links = [];
  let id = 0;
  for (let n = width; n >= end; n--) {
    const row = Array.from({ length: n }, () => id++);
    const prev = rows.at(-1);
    if (prev) row.forEach((c, j) => links.push([prev[j], prev[j + 1], c]));
    rows.push(row);
  }
  return { rows, links, size: id };
}
export function grow(seed, links) {
  const all = seed.slice();
  for (const [a, b, c] of links) all[c] = all[a] == null || all[b] == null ? null : all[a] + all[b];
  return all;
}
export const empty = (q) => q.slots.map(() => null);
export function evaluate(q, ids) {
  const used = ids.filter((i) => i !== null);
  const legal =
    ids.length === q.slots.length &&
    used.every((i) => Number.isInteger(i) && i >= 0 && i < q.bank.length) &&
    new Set(used).size === used.length;
  const full = legal && used.length === ids.length;
  const base = q.preset.slice();
  q.slots.forEach((id, i) => {
    base[id] = ids[i] == null ? null : q.bank[ids[i]];
  });
  const val = q.mode === 'c' ? base : grow(base, q.links);
  const outputs = q.rows.at(-1).map((id) => val[id]);
  const wrong = q.links.filter(
    ([a, b, c]) => val[a] != null && val[b] != null && val[c] != null && val[a] + val[b] !== val[c],
  );
  const miss = outputs.flatMap((v, i) => (v != null && v !== q.goals[i] ? [i] : []));
  return { val, outputs, wrong, miss, full, solved: full && !wrong.length && !miss.length };
}
export function move(ids, stone, slot) {
  const next = ids.slice();
  const from = ids.indexOf(stone);
  if (from !== -1) next[from] = slot == null ? null : ids[slot];
  if (slot != null) next[slot] = stone;
  return next;
}

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);

// Every loose denomination has a reversible path to ones. The material itself
// stays small; a larger number in an advanced exercise can be a fixed clue.
export function curriculum(mastery, progress) {
  const profile = personalWebProfile(mastery, progress);
  profile.allowedSteps = Object.freeze(profile.allowedSteps);
  // The same arithmetic edges recur in thousands of candidate boards.
  const steps = new Map();
  const known = (a, b) => {
    let row = steps.get(a);
    if (!row) steps.set(a, (row = new Map()));
    if (!row.has(b)) row.set(b, allowsWebStep(profile, a, b));
    return row.get(b);
  };
  const combos = new Map([[1, []]]);
  for (let n = 2; n <= Math.min(profile.max, 20); n++) {
    const pairs = [];
    for (let a = 1; a <= n / 2; a++) {
      const b = n - a;
      if (!combos.has(a) || !combos.has(b)) continue;
      if (known(b, a)) pairs.push([b, a]);
      else if (known(a, b)) pairs.push([a, b]);
    }
    if (pairs.length) combos.set(n, pairs);
  }
  const joins = (a, b) => !!combos.get(a + b)?.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const key = getLearningFrontier(mastery);
  return { key, profile, known, combos, joins, pool: new Map() };
}

// A witness must exist using only the arithmetic the child actually knows.
// The bottom crystal is fixed. Every other number is strictly positive.
export function derive(q, course) {
  const values = q.preset.slice(),
    path = [];
  while (path.length < q.slots.length) {
    let step;
    for (const [a, b, c] of q.links) {
      const left = values[a] == null,
        right = values[b] == null,
        result = values[c] == null;
      if (Number(left) + Number(right) + Number(result) !== 1) continue;
      const id = left ? a : right ? b : c,
        inverse = id !== c;
      if (inverse ? !course.profile.subtraction : step) continue;
      const start = inverse ? values[c] : values[a];
      const change = inverse ? -values[id === a ? b : a] : values[b];
      if (!course.known(start, change)) continue;
      step = { id, start, change, value: start + change, inverse };
      // Prefer the first valid inverse, otherwise the first forward step.
      if (inverse || !course.profile.subtraction) break;
    }
    if (!step) break;
    path.push(step);
    values[step.id] = step.value;
  }
  return path;
}

// Each additional row doubles the bottom of an all-ones triangle. Leave
// room above that lower bound so the top row can contain distinct values.
export const minimum = [5, 10, 18];
export function heights(value) {
  return [5, 4, 3].filter((h) => value >= minimum[h - 3]);
}

// Enumerate only strictly positive compositions of the bottom value with
// Pascal weights. Reject unlearned edges while growing each new column.
function summits(width, cost, known, visit) {
  const weights = [1];
  for (let n = 1; n < width; n++) {
    for (let i = n; i >= 1; i--) weights[i] = (weights[i] || 0) + weights[i - 1];
  }
  const suffix = weights.map((_, i) => sum(weights.slice(i + 1)));
  function append(top, edge, remaining) {
    const i = top.length;
    const max = Math.floor((remaining - suffix[i]) / weights[i]);
    for (let x = i === width - 1 ? remaining : 1; x <= max; x++) {
      const side = [x];
      for (const a of edge) {
        const b = side.at(-1);
        if (!known(a, b)) break;
        side.push(a + b);
      }
      if (side.length !== i + 1) continue;
      if (i + 1 === width) {
        const row = [...top, x];
        if (new Set(row).size > 1 && visit(row)) return true;
      } else if (append([...top, x], side, remaining - x * weights[i])) return true;
    }
  }
  append([], [], cost);
}

// The one golden result is always the terminal sum. The entire multiset
// of inserted pieces is fused into that same value.
export function poolFor(course, cost) {
  if (course.pool.has(cost)) return course.pool.get(cost);
  const { profile, combos, known } = course;
  if (!Number.isInteger(cost) || cost < 5 || cost > profile.max) throw Error('Unusable heart ' + cost);
  const picks = [];
  for (const n of heights(cost)) {
    const graph = lattice(n);
    const { size, links } = graph;
    const heart = size - 1;
    const minHoles = n - 1;
    const maxHoles = Math.min(7, profile.subtraction ? n + 1 : n);
    const groups = [];
    summits(n, cost, known, (top) => {
      const values = grow(top, links);
      if (values.at(-1) !== cost) throw Error('Invalid heart');
      const eligible = values.flatMap((v, i) =>
        i !== heart && combos.has(v) && (profile.subtraction || i >= n) ? [i] : [],
      );
      const candidates = [];
      // The table and the filled triangle are fixed for this top row.
      // Only copy the missing cells when the material has the exact value.
      const ids = [];
      function masks(from, left) {
        if (!left) {
          if (ids.length < minHoles) return;
          const preset = values.slice();
          for (const id of ids) preset[id] = null;
          const q = {
            ...graph,
            level: n - 3,
            mode: 'c',
            slots: ids.slice(),
            demo: false,
            preset,
            goals: [cost],
          };
          const path = derive(q, course);
          if (path.length !== ids.length) return;
          const inv = path.filter((f) => f.inverse).length;
          const variety = new Set(path.map((f) => f.value)).size;
          const layers = q.rows.filter((row) => row.some((i) => ids.includes(i))).length;
          const crossing = path.some(
            ({ start, value }) => (start < 10 && value > 10) || (start > 10 && value < 10),
          );
          const quality =
            variety * 3 +
            layers * 3 +
            ids.length +
            (inv && inv < ids.length ? 5 : 0) +
            (profile.band === 'E' && crossing ? 4 : 0) +
            (ids.some((i) => i >= heart - 2) ? 2 : 0);
          candidates.push({ q: { ...q, heart, cost }, quality });
          return;
        }
        if (ids.length >= maxHoles || ids.length + eligible.length - from < minHoles) return;
        for (let i = from; i < eligible.length; i++) {
          const id = eligible[i],
            amount = values[id];
          if (amount > left) continue;
          ids.push(id);
          masks(i + 1, left - amount);
          ids.pop();
        }
      }
      masks(0, cost);
      if (candidates.length) {
        candidates.sort((a, b) => b.quality - a.quality);
        groups.push(candidates);
      }
      return groups.length >= 64;
    });
    // Prefer varied top rows before hiding different cells on the same board.
    groups.sort((a, b) => b[0].quality - a[0].quality);
    for (let rank = 0; picks.length < 18; rank++) {
      let added = false;
      for (const group of groups) {
        if (!group[rank]) continue;
        picks.push(group[rank].q);
        added = true;
        if (picks.length === 18) break;
      }
      if (!added) break;
    }
    if (picks.length >= 2) break;
    picks.length = 0;
  }
  course.pool.set(cost, picks);
  return picks;
}

// A shuffled deck is consumed without replacement. Even the first board
// after a shuffle must differ from the last one.
export function draw(course, cost, decks, rng = Math.random) {
  const pool = poolFor(course, cost);
  if (pool.length < 2) throw Error('Missing geode pool ' + course.key + '/' + cost);
  const key = course.key + '/' + cost;
  const deck = (decks[key] ??= { left: [], last: null });
  if (!deck.left.length || deck.left.some((i) => !pool[i])) {
    deck.left = pool.map((_, i) => i);
    for (let i = deck.left.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [deck.left[i], deck.left[j]] = [deck.left[j], deck.left[i]];
    }
    if (deck.left.length > 1 && deck.left.at(-1) === deck.last) deck.left.reverse();
  }
  deck.last = deck.left.pop();
  return pool[deck.last];
}
export function fits(q, bank, ids) {
  const { solved, val } = evaluate({ ...q, bank }, ids);
  return (
    solved &&
    q.heart === q.size - 1 &&
    q.preset[q.heart] === q.cost &&
    q.cost >= minimum[q.rows.length - 3] &&
    val.every((n) => Number.isSafeInteger(n) && n > 0) &&
    sum(ids.map((i) => bank[i])) === q.cost
  );
}
