import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_SUB_ATOM_NUMBERS, EXAM_CONFIGS } from '../../types';
import { createInitialComparisonChapterState } from '../ComparisonLearningSystem';
import { GameStateManager } from '../GameStateManager';
import { MasterySystem } from '../MasterySystem';
import { ProblemDatabase } from '../ProblemDatabase';
import { calculateSubAtomExamProgress } from '../ExamProgress';

vi.mock('phaser', () => ({
    default: {
        Math: { Between: (min: number) => min },
        Utils: { String: { UUID: () => 'exam-balance-test' } },
    },
}));

vi.mock('../SaveSystem', () => ({ SaveSystem: { getActiveSlot: () => null } }));

afterEach(() => {
    MasterySystem.destroyInstance();
    GameStateManager.destroyInstance();
});

function createGeneratorHarness(comparisonComplete = true): MasterySystem {
    const data = GameStateManager.getInstance().getMasteryData();
    data.comparisonChapter = createInitialComparisonChapterState(comparisonComplete ? 'complete' : 'locked');
    if (comparisonComplete) {
        for (const band of ['A', 'B', 'C', 'D', 'E'] as const) {
            data.bands[band].state = 'fluent';
            for (const number of ALL_SUB_ATOM_NUMBERS) data.subAtoms[`${band}${number}`].state = 'fluent';
        }
    } else {
        data.subAtoms.A1.state = 'secure';
        data.subAtoms.A2.state = 'training';
    }
    return MasterySystem.getInstance();
}

function countBy(keys: string[], field: 'subAtomId' | 'form'): Record<string, number> {
    const db = ProblemDatabase.getInstance();
    expect(new Set(keys).size).toBe(keys.length);
    return keys.reduce<Record<string, number>>((counts, key) => {
        const problem = db.getProblemByKey(key);
        if (!problem) throw new Error(`Unknown exam problem: ${key}`);
        expect([problem.operand1, problem.operand2, problem.operand3, problem.operand4], key).not.toContain(0);
        const value = problem[field];
        counts[value] = (counts[value] ?? 0) + 1;
        return counts;
    }, {});
}

describe('exam difficulty balance', () => {
    it('uses the reduced item counts and approved thresholds', () => {
        expect(EXAM_CONFIGS.sub_atom).toMatchObject({
            itemCount: 8, bronzeThreshold: 5, silverThreshold: 6, goldThreshold: 7,
        });
        expect(EXAM_CONFIGS.comparison_chapter).toMatchObject({
            itemCount: 8, bronzeThreshold: 5, silverThreshold: 6, goldThreshold: 7,
        });
        expect(EXAM_CONFIGS.fluency_challenge).toMatchObject({ itemCount: 10, passThreshold: 8 });
        expect(EXAM_CONFIGS.mastery_challenge).toMatchObject({ itemCount: 10, passThreshold: 9 });
        expect(EXAM_CONFIGS.band_gate).toMatchObject({
            itemCount: 12, bronzeThreshold: 8, silverThreshold: 10, goldThreshold: 11,
        });
        expect(EXAM_CONFIGS.band_mastery).toMatchObject({ itemCount: 14, passThreshold: 12 });
    });

    it('awards tiers and pass results at the new boundaries', () => {
        const system = createGeneratorHarness();

        expect(system.computeExamTier(4, 'sub_atom')).toBe('none');
        expect(system.computeExamTier(5, 'sub_atom')).toBe('bronze');
        expect(system.computeExamTier(6, 'sub_atom')).toBe('silver');
        expect(system.computeExamTier(7, 'sub_atom')).toBe('gold');
        expect(system.computeExamTier(7, 'band_gate')).toBe('none');
        expect(system.computeExamTier(8, 'band_gate')).toBe('bronze');
        expect(system.computeExamTier(10, 'band_gate')).toBe('silver');
        expect(system.computeExamTier(11, 'band_gate')).toBe('gold');
        expect(system.computeExamTier(7, 'fluency_challenge')).toBe('none');
        expect(system.computeExamTier(8, 'fluency_challenge')).toBe('gold');
        expect(system.computeExamTier(8, 'mastery_challenge')).toBe('none');
        expect(system.computeExamTier(9, 'mastery_challenge')).toBe('gold');
        expect(system.computeExamTier(11, 'band_mastery')).toBe('none');
        expect(system.computeExamTier(12, 'band_mastery')).toBe('gold');
    });

    it('awards medals solely from the number of correct answers', () => {
        const system = createGeneratorHarness();

        expect(system.computeExamTier(5, 'sub_atom')).toBe('bronze');
        expect(system.computeExamTier(6, 'sub_atom')).toBe('silver');
        expect(system.computeExamTier(7, 'sub_atom')).toBe('gold');
        expect(system.computeExamTier(8, 'sub_atom')).toBe('gold');
    });

    it('shows progress from the least-complete exam requirement', () => {
        expect(calculateSubAtomExamProgress('D2', 12, 1, [8, 4, 0, 0])).toMatchObject({
            targetId: 'D2',
            percentage: 60,
            ready: false,
        });
        expect(calculateSubAtomExamProgress('D2', 20, 0.70, [16, 4, 0, 0])).toMatchObject({
            percentage: 100,
            ready: true,
        });
        expect(calculateSubAtomExamProgress('D2', 20, 0.69, [16, 4, 0, 0]).percentage).toBe(98);
    });

    it('shows partial practice without letting one form or scattered partial forms unlock the exam', () => {
        expect(calculateSubAtomExamProgress('E2', 0, 0, [])).toMatchObject({ percentage: 0, ready: false });
        expect(calculateSubAtomExamProgress('E2', 3, 1, [3, 0, 0, 0]))
            .toMatchObject({ percentage: 15, qualifyingForms: 0, ready: false });
        expect(calculateSubAtomExamProgress('E2', 6, 1, [3, 3, 0, 0]))
            .toMatchObject({ percentage: 30, qualifyingForms: 0, ready: false });
        expect(calculateSubAtomExamProgress('E2', 20, 1, [20, 0, 0, 0]))
            .toMatchObject({ percentage: 50, qualifyingForms: 1, ready: false });
        expect(calculateSubAtomExamProgress('E2', 20, 1, [14, 3, 3, 0]))
            .toMatchObject({ percentage: 87, qualifyingForms: 1, ready: false });
        expect(calculateSubAtomExamProgress('E2', 20, 1, [0, 4, 0, 16]))
            .toMatchObject({ percentage: 100, qualifyingForms: 2, ready: true });
    });

    it('keeps the 8-item sub-atom exam balanced across learned forms', () => {
        const keys = createGeneratorHarness().generateSubAtomExamProblems('A1');

        expect(keys).toHaveLength(8);
        expect(countBy(keys, 'form')).toEqual({ result_unknown: 3, missing_part: 3, compare_equation_vs_number: 2 });
    });

    it('keeps A1/A2 exams at eight arithmetic items before comparison is learned', () => {
        const system = createGeneratorHarness(false);
        for (const id of ['A1', 'A2'] as const) {
            const keys = system.generateSubAtomExamProblems(id);
            expect(keys).toHaveLength(8);
            expect(countBy(keys, 'form')).toEqual({ result_unknown: 4, missing_part: 4 });
        }
    });

    it('uses four results and four comparisons for A3', () => {
        const keys = createGeneratorHarness().generateSubAtomExamProblems('A3');
        expect(keys).toHaveLength(8);
        expect(countBy(keys, 'form')).toEqual({
            result_unknown: 4,
            compare_equation_vs_number: 4,
        });
    });

    it.each(['A1', 'A2', 'B2', 'C2', 'D2', 'E2'] as const)('balances the 10-item challenges for %s', id => {
        const system = createGeneratorHarness();
        const fluency = system.generateChallengeProblemKeys(id, 10, 'fluency_challenge');
        const mastery = system.generateChallengeProblemKeys(id, 10, 'mastery_challenge');

        expect(countBy(fluency, 'form')).toEqual({
            result_unknown: 4,
            missing_part: 3,
            compare_equation_vs_number: 3,
        });
        expect(countBy(mastery, 'form')).toEqual({
            result_unknown: 3,
            missing_part: 3,
            compare_equation_vs_number: 2,
            compare_equation_vs_equation: 2,
        });
    });

    it('keeps saved zero comparisons readable but excludes them from new exams', () => {
        const db = ProblemDatabase.getInstance();
        const system = createGeneratorHarness();
        for (const [id, key] of [
            ['A2', 'A2:4-1vs0+1:compare_eq_eq'],
            ['B2', 'B2:7-1vs0+6:compare_eq_eq'],
            ['A3', 'A3:2+1-3vs0:compare_eq_num'],
        ] as const) {
            expect(db.getProblemByKey(key)?.subAtomId).toBe(id);
            // Exhaust the pool so this check doesn't depend on a lucky shuffle.
            const eligible = system.generateChallengeProblemKeys(id, db.getAllProblems(id).length);
            expect(eligible.length).toBeGreaterThanOrEqual(EXAM_CONFIGS.mastery_challenge.itemCount);
            expect(eligible).not.toContain(key);
        }
    });

    it('gives every sub-atom equal representation in the 12-item band gate', () => {
        const keys = createGeneratorHarness().generateBandGateProblems('A');

        expect(keys).toHaveLength(12);
        expect(countBy(keys, 'subAtomId')).toEqual({ A1: 3, A2: 3, A3: 3, A4: 3 });
        expect(countBy(keys, 'form')).toEqual({
            result_unknown: 5,
            missing_part: 3,
            compare_equation_vs_number: 4,
        });
    });

    it('fills all 14 band-mastery slots using only the two supported A3 forms', () => {
        const keys = createGeneratorHarness().generateBandMasteryProblems('A');

        expect(keys).toHaveLength(14);
        expect(countBy(keys, 'subAtomId')).toEqual({ A1: 4, A2: 4, A3: 3, A4: 3 });
        const a3 = keys.filter(key => ProblemDatabase.getInstance().getProblemByKey(key)?.subAtomId === 'A3');
        // A three-operand expression compares to a number, never to a second expression.
        expect(countBy(a3, 'form')).toEqual({ result_unknown: 2, compare_equation_vs_number: 1 });
        expect(countBy(keys, 'form')).toEqual({
            result_unknown: 5,
            missing_part: 3,
            compare_equation_vs_number: 4,
            compare_equation_vs_equation: 2,
        });
    });
});
