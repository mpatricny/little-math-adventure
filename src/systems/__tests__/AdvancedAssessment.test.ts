import { describe, expect, it } from 'vitest';
import { ALL_SUB_ATOM_NUMBERS, type MasteryData } from '../../types';
import { ensureAdvancedLearningBands, getLearningBand } from '../LearningProgress';
import { advancedCoopWindow, advancedEvidence, advancedExamPlan, distinctAdvancedSuccesses, drawAdvancedCoopKeys } from '../AdvancedAssessment';
import { advancedProblems, getAdvancedProblem } from '../AdvancedCurriculum';
import { getCatacombReadiness } from '../PracticeProgress';
import { getThresholdsForSubAtom } from '../MasteryThresholds';
import { catacombProgress } from '../CatacombProgress';

function legacy(): MasteryData {
    return { bands: { E: { id: 'E', state: 'secure', gateExamBestMedal: 'bronze', bandMasteryChallengeResult: null } },
        subAtoms: {}, problemRecords: {}, currentPool: ['E4:old'], currentPoolIndex: 0, lastPoolProblems: [],
        globalSolveSequence: 0 } as unknown as MasteryData;
}
function record(data: MasteryData, key: string, ms = 3800, assisted = false): void {
    const p = getAdvancedProblem(key)!;
    const row = data.problemRecords[key] ??= { problemKey: key, form: p.form, subAtomId: p.subAtomId, attempts: [] };
    const sequenceIndex = ++data.globalSolveSequence;
    row.attempts.push({ correct: true, responseTimeMs: ms, sequenceIndex, timestamp: sequenceIndex, context: 'battle', assisted });
}
describe('advanced assessments and old profiles', () => {
    it('uses overall pace and accuracy for an advanced module even with only one teaching group', () => {
        const data = legacy();
        ensureAdvancedLearningBands(data);
        data.subAtoms.F1.state = 'mastery';
        const key = [...advancedProblems()].find(p => p.subAtomId === 'F1' && p.advanced?.role === 'target')!.key;
        record(data, key, 1500);
        const progress = () => catacombProgress(data, {}, 'F1').find(s => s.stage === 'grandmaster')!;
        expect(progress()).toMatchObject({ speedMs: 1500, ready: true, readinessPercent: 100 });
        record(data, key, 1500, true);
        expect(progress()).toMatchObject({ speedMs: 1500, ready: false, readiness: { missing: ['accuracy'] } });
    });
    it('opens only F1 on a completed E gate, at most once, and defers it during an earlier repair', () => {
        const data = legacy();
        ensureAdvancedLearningBands(data);
        expect(getLearningBand(data)).toBe('F');
        expect(data.subAtoms.F1.state).toBe('training');
        expect(data.subAtoms.H4.successfulSolves).toBe(0);
        data.currentPool = ['preserve-issued'];
        const before = structuredClone(data);
        ensureAdvancedLearningBands(data);
        expect(data).toEqual(before);

        const deferred = legacy();
        deferred.bands.D = { ...deferred.bands.E, id: 'D', state: 'training' };
        deferred.requiredBand = 'D';
        ensureAdvancedLearningBands(deferred);
        expect(deferred.bands.F.state).toBe('locked');
        expect(deferred.currentPool).toEqual(['E4:old']);
        delete deferred.requiredBand;
        ensureAdvancedLearningBands(deferred);
        expect(deferred.bands.F.state).toBe('training');

        const earlier = legacy();
        earlier.bands.E.state = 'training'; earlier.bands.E.gateExamBestMedal = null;
        ensureAdvancedLearningBands(earlier);
        expect(earlier.subAtoms.F1.state).toBe('locked');
    });
    it('keeps first-answer accuracy and pace for an advanced challenge without a teaching group quota', () => {
        const data = legacy();
        ensureAdvancedLearningBands(data); data.subAtoms.F1.state = 'secure';
        const target = [...advancedProblems()].find(p => p.subAtomId === 'F1' && p.advanced?.role === 'target')!;
        record(data, target.key, 3800);
        expect(getCatacombReadiness(data, 'F1', 'fluency_challenge').ready).toBe(true);
        record(data, target.key, 3800, true);
        expect(getCatacombReadiness(data, 'F1', 'fluency_challenge').missing).toEqual(['accuracy']);
        expect(distinctAdvancedSuccesses(advancedEvidence(data, 'F1'))).toEqual(target.advanced!.group === 0 ? [1, 0] : [0, 1]);
        expect(getThresholdsForSubAtom('H4')).toMatchObject({ masteryRT: 8000, fluentRT: 11200 });
    });
    it('schedules and collects a whole co-op gate across distinct questions and all four nodes', () => {
        const data = legacy(); ensureAdvancedLearningBands(data);
        const plan = advancedExamPlan('band_gate', 'F');
        for (let i = 0; i < 40; i++) {
            const history = advancedEvidence(data, 'F', 0);
            if (advancedCoopWindow(plan, history).length === 12) break;
            const keys = drawAdvancedCoopKeys(plan, history, 2);
            expect(keys).toHaveLength(2);
            keys.forEach(key => record(data, key));
        }
        const gate = advancedCoopWindow(plan, advancedEvidence(data, 'F', 0));
        expect(gate).toHaveLength(12);
        expect(new Set(gate.map(entry => entry.key)).size).toBe(12);
        for (const n of ALL_SUB_ATOM_NUMBERS) {
            const entries = gate.filter(e => e.node === `F${n}`);
            expect(entries).toHaveLength(3);
            expect(new Set(entries.map(e => e.group)).size).toBe(2);
        }
    });
});
