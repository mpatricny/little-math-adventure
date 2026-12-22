import { describe, expect, it } from 'vitest';
import type { PuzzleInstance, SumPuzzle } from '../../../types/puzzles';
import { forestOfferingPool, forestOffering, restoreForestOffering } from '../ForestOffering';
import { bandProfile, allowsStep, sharedPuzzleProfile } from '../PuzzleDifficulty';
import { sumSolutions } from '../PuzzleCatalog';
import { seededRandom } from '../PuzzleRandom';

describe('the forest altar', () => {
    for (const band of ['A', 'B', 'C', 'D', 'E'] as const) for (const tier of [1, 2, 3] as const) {
        it(`${band} tier ${tier}: exactly one physical triple, tempting alternatives, uniform draw`, () => {
            const profile = bandProfile(band, tier);
            const pool = forestOfferingPool(profile);
            expect(pool.length).toBeGreaterThanOrEqual(20);
            const seen = new Set<string>();
            for (const { values, target } of pool) {
                const answers = sumSolutions(values, target);
                expect(answers).toHaveLength(1);
                const [c, b, a] = answers[0].map(id => values[id]).sort((x, y) => y - x);
                expect(allowsStep(profile, c, b) && allowsStep(profile, c + b, a)).toBe(true);
                expect(values.every(n => n >= 0 && n <= profile.max)).toBe(true);
                const below = sumSolutions(values, target - 1).length;
                const above = sumSolutions(values, target + 1).length;
                expect(below + above).toBeGreaterThanOrEqual(tier === 3 ? 3 : 2);
                if (tier > 1) expect(below * above).toBeGreaterThan(0);
                const sorted = [...values].sort((x, y) => x - y);
                expect(sorted[0] + sorted[1] + sorted[2]).toBeLessThan(target);
                expect(sorted[3] + sorted[4] + sorted[5]).toBeGreaterThan(target);
                seen.add(JSON.stringify([sorted, target]));
            }
            expect(seen.size).toBe(pool.length);
            const rng = seededRandom(127);
            for (let i = 0; i < 50; i++) {
                const draw = forestOffering(profile, rng);
                expect(draw.values).toHaveLength(6);
                expect(draw.items.map(item => item.value)).toEqual(draw.values);
                expect(sumSolutions(draw.values, draw.target)).toHaveLength(1);
            }
        });
    }
    it('includes the example 15 with five near misses and one correct set in any order', () => {
        const tray = [8, 3, 6, 2, 9, 5];
        expect(sumSolutions(tray, 15)).toEqual([[0, 3, 5]]);
        expect(sumSolutions(tray, 14).length + sumSolutions(tray, 16).length).toEqual(5);
        expect(forestOfferingPool(bandProfile('E', 3))).toContainEqual({ target: 15, values: [2, 3, 5, 6, 8, 9] });
    });
    it('preserves a completed run and repairs an ambiguous, unfinished board just once', () => {
        const profile = sharedPuzzleProfile([bandProfile('E'), bandProfile('A')]);
        const saved: PuzzleInstance<SumPuzzle> = {
            version: 1, family: 'sum_selection', profile, payload: { count: 3, target: 5, values: [0, 0, 2, 3, 4, 5], items: [] },
            completed: false, startedAt: 81, firstCorrect: false, assisted: true,
            state: { selection: [1, 2], items: [2], timeRemaining: 41 },
        };
        const complete = structuredClone({ ...saved, completed: true });
        expect(restoreForestOffering(complete)).toEqual({ ...saved, completed: true });
        const fixed = restoreForestOffering(saved);
        expect(fixed).toMatchObject({ firstCorrect: false, assisted: true, startedAt: 81, state: { timeRemaining: 41 } });
        expect(Object.keys(fixed.state)).toEqual(['timeRemaining']);
        expect(fixed.payload.target).toBeLessThanOrEqual(5);
        expect(sumSolutions(fixed.payload.values, fixed.payload.target)).toHaveLength(1);
        fixed.state.selection = [2, 2, null, 8, 3];
        const same = restoreForestOffering(fixed);
        expect(same.payload).toBe(fixed.payload);
        expect(same.state.selection).toEqual([2, 3]);
    });
});
