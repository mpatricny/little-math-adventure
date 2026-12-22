import { describe, expect, it } from 'vitest';
import type { MathProblem, MathStats, PlayerState, ProblemForm, SubAtomId } from '../../types';
import { MasteryMigration } from '../MasteryMigration';
import { ProblemDatabase } from '../ProblemDatabase';
import { admitFoxSpeedTrial, catacombProgress, completeFoxSpeedTrial, FOX_SPEED_LEVELS, foxSpeedTarget, learningStage, type FoxSpeedStage } from '../CatacombProgress';
import { awardFoxRune, getFoxJourney } from '../FoxAbilitySystem';
import { catacombDefinitionWeight } from '../CatacombTiming';
import { getThresholdsForSubAtom } from '../MasteryThresholds';
import { getCatacombReadiness } from '../PracticeProgress';

function fixture(time = 1800, count = FOX_SPEED_LEVELS.evidence.recentAttempts) {
    const data = MasteryMigration.migrateFromLevel(1, { problemStats: {} } as MathStats);
    data.subAtoms.A1.state = 'mastery'; data.problemRecords = {};
    const db = ProblemDatabase.getInstance();
    const keys = ['result_unknown', 'missing_part'].flatMap(form => db.getProblemsForForm('A1', form as any).slice(0, 8));
    for (let n = 0; n < count; n++) {
        const p = keys[n % keys.length];
        const record = data.problemRecords[p.key] ??= { problemKey: p.key, subAtomId: 'A1', form: p.form, attempts: [] };
        record.attempts.push({ correct: true, responseTimeMs: time, timestamp: Date.UTC(2026, 10, 19 + Math.floor(n / 20), 12, n % 20),
            context: 'battle', sequenceIndex: n + 1 });
    }
    const player = { catacombFoxBonus: 7, catacombFoxJourney: undefined } as Pick<PlayerState, 'catacombFoxBonus' | 'catacombFoxJourney'>;
    return { data, player };
}
function questions(form: ProblemForm, count: number, module: SubAtomId = 'A1'): MathProblem[] {
    const db = ProblemDatabase.getInstance();
    const problemTypes = { result_unknown: 'standard', missing_part: 'missing_operand',
        compare_equation_vs_number: 'comparison', compare_equation_vs_equation: 'comparison_eq_vs_eq' } as const;
    return db.getProblemsForForm(module, form).slice(0, count).map(def => ({
        ...def, id: def.key, masteryKey: def.key, problemType: problemTypes[form],
        choices: db.generateChoices(def), showVisualHint: false, hintType: 'none',
    }));
}
const deck = [...questions('result_unknown', 3), ...questions('missing_part', 3),
    ...questions('compare_equation_vs_number', 1), ...questions('compare_equation_vs_equation', 1)];
const answers = (time = 1800, problems = deck) => problems.map(p => ({ problemKey: p.masteryKey!, correct: true, responseTimeMs: time }));

function playTrial({ data, player }: ReturnType<typeof fixture>, stage: FoxSpeedStage, id: string): boolean {
    const problems = stage === 'legend' ? [...deck, ...questions('result_unknown', 5).slice(3)] : deck;
    const admission = admitFoxSpeedTrial(data, player, 'A1', stage, id, problems);
    return completeFoxSpeedTrial(data, player, 'A1', stage, answers(1800, problems), id, Date.now(), admission);
}
describe('the complete catacomb speed journey', () => {
    it('keeps the original 20 and 40 answers for accuracy while omitting long times from every door', () => {
        const { data, player } = fixture(3000, 0);
        const key = ProblemDatabase.getInstance().getProblemsForForm('A1', 'result_unknown')[0].key;
        data.problemRecords[key] = { problemKey: key, subAtomId: 'A1', form: 'result_unknown',
            attempts: Array.from({ length: 45 }, (_, i) => ({
                timestamp: i + 1, sequenceIndex: i + 1, context: 'battle' as const,
                correct: i !== 8 && i !== 26, responseTimeMs: i < 30 ? 3000 : 15500,
            })) };
        const stages = catacombProgress(data, player, 'A1');
        for (const stage of stages) {
            const lower = stage.stage === 'fluency_challenge' || stage.stage === 'mastery_challenge';
            expect(stage.readiness.accuracy.value).toBe(lower ? 19 / 20 : 38 / 40);
            expect(stage.speedMs).toBe(3000);
        }
        // A whole recent window of pauses cannot manufacture a zero-second median.
        for (const item of data.problemRecords[key].attempts.slice(-20)) item.responseTimeMs = 15500;
        expect(getCatacombReadiness(data, 'A1', 'fluency_challenge').speed.value).toBeNull();
    });
    it('uses the same speed and accuracy rules for short and full histories', () => {
        const snapshots = [0, 5, 30, 40].map(count => {
            const { data, player } = fixture(1800, count);
            return catacombProgress(data, player, 'A1');
        });
        const grandmasters = snapshots.map(stages => stages.find(s => s.stage === 'grandmaster')!);
        expect(grandmasters.map(s => s.speedMs)).toEqual([null, 1800, 1800, 1800]);
        expect(grandmasters.map(s => s.readinessPercent)).toEqual([0, 100, 100, 100]);
        expect(grandmasters.map(s => s.ready)).toEqual([false, true, true, true]);
        expect(snapshots[3].find(s => s.stage === 'legend')).toMatchObject({ ready: false, readinessPercent: 99 });
        expect(snapshots[0].filter(s => s.completed).map(s => s.readinessPercent)).toEqual([100, 100]);
    });
    it('uses the same partial fluency and mastery percentages as the admission evidence', () => {
        const { data, player } = fixture(9000, 5);
        data.subAtoms.A1.state = 'secure';
        const stages = catacombProgress(data, player, 'A1');
        for (const stage of ['fluency_challenge', 'mastery_challenge'] as const) {
            expect(stages.find(s => s.stage === stage)?.readinessPercent).toBe(getCatacombReadiness(data, 'A1', stage).percentage);
        }
    });
    it('preserves legacy mastery and attack and banks two unique speed-trial rewards before the first lesson', () => {
        const { data, player } = fixture(); const old = structuredClone(player);
        expect(catacombProgress(data, player, 'A1').map(s => [s.completed, s.ready])).toEqual([[true, false], [true, false], [false, true], [false, false]]);
        expect(player).toEqual(old);
        expect(playTrial({ data, player }, 'legend', 'skip')).toBe(false);
        expect(playTrial({ data, player }, 'grandmaster', 'first')).toBe(true);
        expect(learningStage('mastery', player, 'A1')).toBe('grandmaster');
        expect(playTrial({ data, player }, 'grandmaster', 'repeat')).toBe(false);
        expect(playTrial({ data, player }, 'legend', 'second')).toBe(true);
        const saved = JSON.parse(JSON.stringify(player));
        expect(saved.catacombFoxJourney.awards.A1).toMatchObject({ I: { allocation: null }, II: { allocation: null } });
        expect(getFoxJourney(saved)).toMatchObject({ points: 2, availablePoints: 0, powers: { shield: 0, heal: 0, strike: 0 } });
        expect(learningStage('mastery', player, 'A1')).toBe('legend');
        expect(player.catacombFoxBonus).toBe(7);
        for (const record of Object.values(data.problemRecords)) {
            for (const attempt of record.attempts) attempt.correct = false;
        }
        expect(catacombProgress(data, saved, 'A1').map(s => [s.completed, s.ready])).toEqual(Array(4).fill([true, false]));
        expect(getFoxJourney(saved).points).toBe(2);
    });
    it('rejects guessed speed, assisted, synthetic and slow evidence', () => {
        for (const kind of ['synthetic', 'assisted', 'slow', 'uncertain']) {
            const { data, player } = fixture(kind === 'slow' ? 9000 : 1800);
            Object.values(data.problemRecords).forEach(record => record.attempts.forEach(a => {
                if (kind === 'synthetic') a.synthetic = true;
                if (kind === 'assisted') a.assisted = true;
                if (kind === 'uncertain') a.observation = { answeredAt: a.timestamp, responseTimeMs: a.responseTimeMs, clockQuality: 'uncertain' } as any;
            }));
            expect(catacombProgress(data, player, 'A1')[2].ready, kind).toBe(false);
        }
    });
    it('requires a complete accurate new trial inside its personal time budget', () => {
        const { data, player } = fixture();
        const admission = admitFoxSpeedTrial(data, player, 'A1', 'grandmaster', 'bad', deck);
        expect(admission).toBeTruthy();
        for (const input of [answers().slice(1), answers(admission!.budgetMs / deck.length + 1),
            answers().map((a, i) => ({ ...a, correct: i >= 2 })), answers(0)])
            expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', input, 'bad', Date.now(), admission)).toBe(false);
        expect(getFoxJourney(player).points).toBe(0);
        data.subAtoms.A1.state = 'training';
        expect(catacombProgress(data, player, 'A1')[2].lock).toBe('exam');
    });
    it('accepts seven of eight, including slower individual answers, within the whole-set budget', () => {
        const { data, player } = fixture();
        const admission = admitFoxSpeedTrial(data, player, 'A1', 'grandmaster', 'whole-batch', deck)!;
        // Three sums, three missing numbers and both comparison forms weigh 11.5 units plus 11.5/8 spare.
        expect(admission.rules).toEqual({ total: 8, required: 7, paceMs: 3800, budgetMs: 49163 });
        const input = answers(2800);
        input[0].correct = false;
        input[6].responseTimeMs = 10400;
        input[7].responseTimeMs = admission.budgetMs - 1 - input.slice(0, -1).reduce((total, a) => total + a.responseTimeMs, 0);
        expect(input.filter(a => a.responseTimeMs <= admission.targetMs)).toHaveLength(6);
        const atDeadline = input.map((a, i) => i === 7 ? { ...a, responseTimeMs: a.responseTimeMs + 1 } : a);
        expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', atDeadline, 'whole-batch', Date.now(), admission)).toBe(false);
        expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', input,
            'whole-batch', Date.now(), admission)).toBe(true);
    });
    it('binds speed rewards and their timing to the presented, enrolled module and question order', () => {
        const { data, player } = fixture();
        const admit = (plan: MathProblem[]) => admitFoxSpeedTrial(data, player, 'A1', 'grandmaster', 'ordered', plan);
        expect(admit(deck.slice(1))).toBeNull();
        expect(admit([...questions('result_unknown', 1, 'B1'), ...deck.slice(1)])).toBeNull();
        expect(admit([{ ...deck[0], problemType: 'comparison' }, ...deck.slice(1)])).toBeNull();
        const admission = admit(deck)!;
        const results = answers();
        expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', results, 'ordered', Date.now(), null)).toBe(false);
        expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', results, 'ordered', Date.now(), { ...admission })).toBe(false);
        const substitutions = [results.slice().reverse(), results.map(a => ({ ...a, problemKey: undefined })),
            [...results.slice(0, -1), results[0]]];
        for (const changed of substitutions) {
            expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', changed, 'ordered', Date.now(), admission)).toBe(false);
        }
        expect(getFoxJourney(player).points).toBe(0);
        expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', results, 'ordered', Date.now(), admission)).toBe(true);
    });
    it('uses module-specific thresholds and keeps owners independent', () => {
        expect(foxSpeedTarget('A1', 'grandmaster')).toBe(3800);
        expect(foxSpeedTarget('A1', 'legend')).toBe(2800);
        expect(foxSpeedTarget('E4', 'legend')).toBe(3640);
        expect(getThresholdsForSubAtom('A1').lightningHitRT).toBe(3000);
        const a = fixture(), b = fixture();
        expect(playTrial(a, 'grandmaster', 'a')).toBe(true);
        expect(getFoxJourney(b.player).points).toBe(0);
    });

    it('shares the weighted pace with the trial, with countable evidence for every upper-tier gate', () => {
        const { data, player } = fixture(3800);
        for (const record of Object.values(data.problemRecords)) {
            const weight = catacombDefinitionWeight(ProblemDatabase.getInstance().getProblemByKey(record.problemKey)!);
            for (const attempt of record.attempts) attempt.responseTimeMs *= weight;
        }
        const [grandmaster, legend] = catacombProgress(data, player, 'A1').slice(2);
        expect(grandmaster).toMatchObject({ ready: true, speedMs: 3800, targetMs: 3800, readiness: { missing: [] } });
        expect(grandmaster.readiness.requirements.map(gate => [gate.id, gate.value, gate.target])).toEqual([
            ['previous-stage', 1, 1], ['speed', 3800, 3800], ['accuracy', 1, .88],
        ]);
        expect(legend.readiness.accuracy.target).toBe(.9);
        expect(legend.readiness.missing).toEqual(['previous-stage', 'speed']);
        const admission = admitFoxSpeedTrial(data, player, 'A1', 'grandmaster', 'weighted', deck);
        expect(admission?.rules.paceMs).toBe(3800);
        expect(getFoxJourney(player).points).toBe(0);
    });

    it.each([
        { stage: 'grandmaster', limit: .88, total: 25, correct: 22, pace: 3800 },
        { stage: 'legend', limit: .9, total: 20, correct: 18, pace: 2800 },
    ] as const)('admits $stage exactly at its own accuracy limit and rejects one additional miss',
        ({ stage, limit, total, correct, pace }) => {
            const { data, player } = fixture(pace, total);
            if (stage === 'legend') expect(awardFoxRune(player, 'A1', 1, { evidenceId: 'earlier', earnedAt: 1 })).toBe(true);
            const problems = stage === 'legend' ? [...deck, ...questions('result_unknown', 5).slice(3)] : deck;
            const attempts = Object.values(data.problemRecords).flatMap(record => {
                const weight = catacombDefinitionWeight(ProblemDatabase.getInstance().getProblemByKey(record.problemKey)!);
                for (const attempt of record.attempts) {
                    attempt.responseTimeMs *= weight;
                    attempt.correct = attempt.sequenceIndex <= correct;
                }
                return record.attempts;
            });
            const readiness = () => catacombProgress(data, player, 'A1').find(item => item.stage === stage)!.readiness;
            expect(readiness()).toMatchObject({ ready: true, speed: { value: pace, target: pace, met: true },
                accuracy: { value: limit, target: limit, count: { actual: correct, total, required: correct } } });
            const earned = structuredClone(data);
            expect(admitFoxSpeedTrial(earned, player, 'A1', stage, 'at-limit', problems)?.rules.paceMs).toBe(pace);
            attempts.find(attempt => attempt.sequenceIndex === correct)!.correct = false;
            expect(readiness()).toMatchObject({ ready: false, missing: ['accuracy'],
                accuracy: { value: (correct - 1) / total, target: limit, met: false } });
            expect(admitFoxSpeedTrial(data, player, 'A1', stage, 'below-limit', problems)).toBeNull();
            earned.problemRecords = structuredClone(data.problemRecords);
            expect(admitFoxSpeedTrial(earned, player, 'A1', stage, 'retained', problems)?.firstEntry).toBe(false);
        });

    it('counts wrong uncertain-clock answers against accuracy without treating them as speed evidence', () => {
        const { data, player } = fixture(1800, 43);
        for (const attempt of Object.values(data.problemRecords).flatMap(record => record.attempts)) {
            if (attempt.sequenceIndex <= 37) continue;
            attempt.correct = false;
            attempt.observation = { answeredAt: attempt.timestamp, responseTimeMs: 0, clockQuality: 'uncertain' } as any;
        }
        const grandmaster = catacombProgress(data, player, 'A1')[2];
        expect(grandmaster.readiness).toMatchObject({ ready: false, missing: ['accuracy'],
            speed: { value: 1800, met: true }, accuracy: { count: { actual: 34, total: 40, required: 36 } } });
    });
    it('keeps the admission after reload and slower answers, suspends it outside the placement band', () => {
        const { data, player } = fixture();
        const admission = admitFoxSpeedTrial(data, player, 'A1', 'grandmaster', 'window', deck);
        expect(admission?.firstEntry).toBe(true);
        Object.values(data.problemRecords).forEach(r => r.attempts.forEach(a => { a.timestamp = Date.UTC(2026, 10, 20, 13); }));
        const reloaded = JSON.parse(JSON.stringify(data));
        expect(catacombProgress(reloaded, player, 'A1').slice(2).map(s => s.ready)).toEqual([true, false]);
        expect(admitFoxSpeedTrial(reloaded, player, 'A1', 'grandmaster', 'retry', deck)?.firstEntry).toBe(false);
        expect(getFoxJourney(player).points).toBe(0);
        Object.values(reloaded.problemRecords as typeof data.problemRecords).forEach(r => r.attempts.forEach(a => { a.responseTimeMs = 9000; }));
        expect(catacombProgress(reloaded, player, 'A1')[2].readiness.missing).toEqual([]);
        const retry = admitFoxSpeedTrial(reloaded, player, 'A1', 'grandmaster', 'slow', deck);
        expect(retry?.firstEntry).toBe(false);
        expect(retry?.rules).toEqual(admission!.rules);
        reloaded.selectedStartBand = 'B';
        expect(catacombProgress(reloaded, player, 'A1')[2].ready).toBe(false);
        expect(completeFoxSpeedTrial(data, {}, 'A1', 'grandmaster', answers(), 'window', Date.now(), admission)).toBe(false);
        expect(completeFoxSpeedTrial(data, player, 'A1', 'grandmaster', answers(), 'window', Date.now(), admission)).toBe(true);
    });

    it('allows one fast repeated fact on one day after the previous stage', () => {
        const { data, player } = fixture(1800, 1);
        expect(catacombProgress(data, player, 'A1')[2]).toMatchObject({ ready: true, readiness: { missing: [] } });
        expect(catacombProgress(data, player, 'A1')[3].readiness.missing).toEqual(['previous-stage']);
    });
});
