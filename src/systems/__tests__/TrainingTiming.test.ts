import { describe, expect, it } from 'vitest';
import type { MasteryData } from '../../types';
import tuning from '../../data/personal-bonuses.json';
import { classifyTrainingTimes, TrainingTiming, trainingHistory } from '../TrainingTiming';
import { retainLearningHistory, type LearningHistoryAttempt } from '../LearningHistory';

const group = 'B2:result_unknown';
const attempt = (ms: number, patch: Partial<LearningHistoryAttempt> = {}): LearningHistoryAttempt => ({
    source: 'mastery', timestamp: 100, problemKey: 'B2:8-2:result_unknown', subAtomId: 'B2',
    form: 'result_unknown', correct: true, responseTimeMs: ms, context: 'battle', ...patch,
});

describe('personal training clock', () => {
    it('starts after five valid measurements, ignores one lucky tap, counts ties and includes the exact boundary', () => {
        const clock = new TrainingTiming();
        for (const ms of [350, 4250, 6200, 5500]) clock.record(group, ms, true);
        expect(clock.cutoffMs(group)).toBeNull();
        clock.record(group, 4400, true);
        expect(clock.cutoffMs(group)).toBe(14250);
        expect(clock.record(group, 14251, true)).toBe(true);
        expect(clock.record(group, 14250, true)).toBe(false);
        clock.record(group, 350, true);
        expect(clock.cutoffMs(group)).toBe(10350);
    });

    it('never promotes pauses into references and rolls the oldest usable time out after ten', () => {
        const clock = new TrainingTiming();
        for (const ms of [500, 3000, ...Array(8).fill(6000)]) clock.record(group, ms, true);
        const before = clock.snapshot();
        for (let i = 0; i < 15; i++) expect(clock.record(group, 18000, true)).toBe(true);
        expect(clock.snapshot()).toEqual(before);
        clock.record(group, 6500, true);
        expect(clock.cutoffMs(group)).toBe(6000 + tuning.cutoffAllowanceMs);
        expect(clock.baselines().get(group)).toBe(5750);
    });

    it('uses only reliable independent measurements in one module, form and chapter stage', () => {
        const excluded = [
            attempt(150, { correct: false }), attempt(150, { assisted: true }), attempt(150, { clockUncertain: true }),
            attempt(150, { context: 'lake' }), attempt(150, { context: 'underwater_bell' }),
            attempt(0), attempt(NaN), attempt(Infinity), attempt(120001),
        ];
        const chapter = (stage: string) => attempt(2000, { source: 'comparison', problemKey: 'comparison:' + stage + ':2:3',
            subAtomId: undefined, form: undefined });
        const rows = [...excluded, ...Array(4).fill(attempt(4500)), ...Array(5).fill(chapter('number_symbol'))];
        const partial = classifyTrainingTimes(rows);
        expect(partial.timing.cutoffMs(group)).toBeNull();
        expect(partial.timing.cutoffMs('comparison:number_symbol')).toBe(12000);
        expect(partial.timing.cutoffMs('comparison:size_crocodile')).toBeNull();
        const { attempts, timing } = classifyTrainingTimes([...rows, attempt(4300), attempt(15000, { context: 'shop_prep_sword' }),
            attempt(15000, { subAtomId: 'C2' }), attempt(15000, { form: 'missing_part' }), attempt(15000, { context: 'mining' })]);
        expect(attempts.slice(-4).map(a => a.overLimit)).toEqual([true, false, false, true]);
        expect(timing.cutoffMs(group)).toBe(14500);
    });

    it('uses saved observations, preserves raw answer history and handles a recovered-only short key', () => {
        const key = 'E3:6+7-4vs9:compare_eq_num';
        const history = Array.from({ length: 5 }, (_, i) => attempt(3000, { problemKey: key, timestamp: i + 1,
            sequenceIndex: i + 1, form: undefined, subAtomId: 'E3' }));
        const data = { learningHistory: { version: 1, attempts: history }, problemRecords: {
            [key]: { subAtomId: 'E3', form: 'compare_equation_vs_number', attempts: [{
                timestamp: 10, sequenceIndex: 6, context: 'battle_pet', responseTimeMs: 2000, correct: true,
                observation: { answeredAt: 8, responseTimeMs: 14483, clockQuality: 'observed' },
            }] },
        } } as unknown as MasteryData;
        retainLearningHistory(data);
        const before = JSON.stringify(data);
        for (const snapshot of [data, { ...data, problemRecords: {} }]) {
            const result = trainingHistory(snapshot);
            expect(result.attempts).toHaveLength(6);
            expect(result.attempts.at(-1)).toMatchObject({ overLimit: true, correct: true, responseTimeMs: 14483 });
            expect(result.delayed).toEqual(new Set([6]));
            expect(result.timing.baselines().get('E3:compare_equation_vs_number')).toBe(3000);
        }
        expect(JSON.stringify(data)).toBe(before);
        expect(data.learningHistory?.attempts.at(-1)).not.toHaveProperty('overLimit');
    });
});
