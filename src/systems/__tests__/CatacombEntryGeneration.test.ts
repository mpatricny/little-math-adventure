import { describe, expect, it, vi } from 'vitest';
import type { MasteryData, MathProblem, MathStats, PlayerState, SubAtomId } from '../../types';
import { ALL_BANDS, ALL_SUB_ATOM_NUMBERS } from '../../types';
import { MasteryMigration } from '../MasteryMigration';
import { createInitialComparisonChapterState } from '../ComparisonLearningSystem';
import { MasterySystem } from '../MasterySystem';
import { MathEngine } from '../MathEngine';
import { ProblemDatabase } from '../ProblemDatabase';
import { admitFoxSpeedTrial, catacombProgress } from '../CatacombProgress';
import { catacombBatchGoal } from '../CatacombBatch';
import { awardFoxRune } from '../FoxAbilitySystem';

const state = vi.hoisted(() => ({ data: null as MasteryData | null }));
vi.mock('../GameStateManager', () => ({ GameStateManager: {
    getInstance: () => ({ getMasteryData: () => state.data }),
} }));
vi.mock('phaser', () => ({ default: { Math: { Between: (min: number) => min },
    Utils: { String: { UUID: () => 'entry-test' } } } }));

describe('catacomb doors admit their actual generated question sets', () => {
    for (const comparisonComplete of [false, true]) {
        const targets = comparisonComplete
            ? ALL_BANDS.flatMap(band => ALL_SUB_ATOM_NUMBERS.map(number => `${band}${number}` as SubAtomId))
            : ['A1', 'A2'] as SubAtomId[];
        for (const target of targets) for (const stage of ['fluency_challenge', 'mastery_challenge', 'grandmaster', 'legend'] as const) {
            it(`${target} ${stage} (comparison ${comparisonComplete ? 'complete' : 'locked'})`, () => {
                const data = state.data = MasteryMigration.migrateFromLevel(1, { problemStats: {} } as MathStats);
                for (const band of ALL_BANDS) data.bands[band].state = 'secure';
                for (const subAtom of Object.values(data.subAtoms)) subAtom.state = 'mastery';
                if (!comparisonComplete) {
                    for (const band of ALL_BANDS) data.bands[band].state = band === 'A' ? 'training' : 'locked';
                    for (const subAtom of Object.values(data.subAtoms)) {
                        if (!['A1', 'A2'].includes(subAtom.id)) subAtom.state = 'locked';
                    }
                }
                data.comparisonChapter = createInitialComparisonChapterState(comparisonComplete ? 'complete' : 'locked');
                data.subAtoms[target].state = stage === 'fluency_challenge' ? 'secure' : stage === 'mastery_challenge' ? 'fluent' : 'mastery';
                const db = ProblemDatabase.getInstance();
                const evidence = db.getProblemsForForm(target, 'result_unknown').find(p => !p.advanced || p.advanced.role === 'target')!;
                data.problemRecords = { [evidence.key]: { problemKey: evidence.key, subAtomId: target, form: evidence.form,
                    attempts: [{ correct: true, responseTimeMs: 1000, timestamp: Date.now(), context: 'battle', sequenceIndex: 1 }] } };
                const player = {} as PlayerState;
                if (stage === 'legend') awardFoxRune(player, target, 1, { evidenceId: 'earlier-trial', earnedAt: 1 });
                expect(catacombProgress(data, player, target).find(p => p.stage === stage)?.ready).toBe(true);
                MasterySystem.destroyInstance();
                const mastery = MasterySystem.getInstance();
                const total = catacombBatchGoal(stage).total;
                const examType = stage === 'fluency_challenge' ? stage : 'mastery_challenge';
                const keys = mastery.generateChallengeProblemKeys(target, total, examType);
                expect(new Set(keys).size).toBe(total);
                expect(keys.every(key => db.getProblemByKey(key)?.subAtomId === target)).toBe(true);
                if (!comparisonComplete) expect(keys.every(key => !db.getProblemByKey(key)!.form.startsWith('compare_'))).toBe(true);
                // This conversion reads only the production problem catalog; it has no game-state effects.
                const engine = Object.create(MathEngine.prototype) as MathEngine;
                const questions = keys.map(key => engine.generateProblemFromKey(key, 'practice')).filter((p): p is MathProblem => !!p);
                expect(questions).toHaveLength(total);
                if (stage === 'grandmaster' || stage === 'legend') {
                    expect(admitFoxSpeedTrial(data, player, target, stage, 'new-trial', questions)).not.toBeNull();
                }
            });
        }
    }
});
