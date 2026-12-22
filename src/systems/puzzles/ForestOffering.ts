import type { PuzzleInstance, PuzzleProfile, PuzzleRng, SumPuzzle } from '../../types/puzzles';
import { cachedPool, sumSolutions } from './PuzzleCatalog';
import { allowsStep } from './PuzzleDifficulty';
import { pickPuzzle, shuffle } from './PuzzleRandom';

type Board = Pick<SumPuzzle, 'values' | 'target'>;

/**
 * Six physical gems, three different indices. A draw is a multiset and a target,
 * not a permutation of the tray. Repeated values are needed only for band A.
 */
export function forestOfferingPool(profile: PuzzleProfile): readonly Board[] {
    return cachedPool('forest-offering', profile, () => {
        const boards: Board[] = [];
        const limit = Math.min(12, profile.max);
        const minimumTarget = Math.ceil(profile.max * .6);
        const nearMinimum = profile.tier === 3 ? (profile.max > 10 || profile.max === 5 ? 4 : 3) : 2;
        const consider = (values: number[]) => {
            if (new Set(values).size < 4) return;
            // Group all 20 unordered triples by sum *before* applying skill filters.
            // Even a solution outside the current arithmetic band counts as ambiguous.
            const counts = new Map<number, number>();
            const valid = new Set<number>();
            for (let i = 0; i < 4; i++) for (let j = i + 1; j < 5; j++) for (let k = j + 1; k < 6; k++) {
                const a = values[i], b = values[j], c = values[k];
                const sum = a + b + c;
                counts.set(sum, (counts.get(sum) ?? 0) + 1);
                // As in sumPool, the learner can start with the largest gem.
                if (sum >= minimumTarget && allowsStep(profile, c, b) && allowsStep(profile, c + b, a)) valid.add(sum);
            }
            for (const target of valid) {
                if (counts.get(target) !== 1) continue;
                // The three smallest or three largest gems must never solve the puzzle.
                if (target === values[0] + values[1] + values[2] || target === values[3] + values[4] + values[5]) continue;
                const low = counts.get(target - 1) ?? 0, high = counts.get(target + 1) ?? 0;
                if (low + high < nearMinimum || (profile.tier > 1 && (!low || !high))) continue;
                boards.push({ values, target });
            }
        };
        const build = (prefix: number[], start: number) => {
            if (prefix.length === 6) { consider(prefix); return; }
            for (let n = start; n <= limit; n++) build([...prefix, n], profile.max === 5 ? n : n + 1);
        };
        build([], profile.max <= 8 ? 0 : 1);
        return boards;
    });
}

export function forestOffering(profile: PuzzleProfile, rng: PuzzleRng = Math.random): SumPuzzle {
    const board = pickPuzzle(forestOfferingPool(profile), rng);
    const values = shuffle(board.values, rng);
    return { target: board.target, count: 3, values, items: values.map(value => ({ value, emoji: '💎' })) };
}

/** Keep an existing attempt and its first-answer record. Only ambiguous unfinished boards need replacing. */
export function restoreForestOffering(instance: PuzzleInstance<SumPuzzle>): PuzzleInstance<SumPuzzle> {
    if (instance.completed) return instance;
    const board = instance.payload;
    if (board?.count !== 3 || !Array.isArray(board.values) || board.values.length !== 6
        || !board.values.every(Number.isSafeInteger) || sumSolutions(board.values, board.target).length !== 1) {
        instance.payload = forestOffering(instance.profile);
        delete instance.state.selection;
        delete instance.state.items;
    }
    for (const field of ['selection', 'items']) {
        const indices = instance.state[field];
        if (indices === undefined) continue;
        instance.state[field] = Array.isArray(indices)
            ? [...new Set(indices.filter(i => Number.isInteger(i) && i >= 0 && i < 6))].slice(0, 3) : [];
    }
    return instance;
}
