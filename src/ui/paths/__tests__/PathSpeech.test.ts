import { describe, expect, it, vi } from 'vitest';
import { activityResult, type ActivitySnapshot } from '../../../systems/ActivityProgress';
import { accuracyRequirement, entryReadiness, minimumRequirement, speedRequirement } from '../../../systems/CatacombRequirements';
import type { CatacombStage } from '../../../systems/CatacombProgress';
import type { PracticeVictoryResult } from '../../../systems/PersonalBattleBonuses';
import { hallCue, practiceCue, previousTrial, resultCues, trialCue, victoryCue } from '../PathSpeech';

vi.mock('../../../systems/MasterySystem', () => ({ MasterySystem: {} }));

const snapshot = (ms: number | null, n: number, stage: CatacombStage = 'mastery_challenge', total = 20) => {
    const readiness = entryReadiness({ targetId: 'A1', completed: false,
        prerequisite: minimumRequirement('previous-stage', 1, 1),
        accuracy: accuracyRequirement(n, total, .85), speed: speedRequirement(ms, 5000) });
    return { clock: 'normalized' as const, medianMs: ms, milestoneMs: ms, targetMs: 5000, door: 'locked' as const,
        milestone: { stage, readiness, speedMs: ms, targetMs: 5000, completed: false, ready: readiness.ready,
            lock: null, readinessPercent: readiness.percentage } };
};
const change = (a: number | null, b: number, c: number | null, d: number): NonNullable<PracticeVictoryResult['journey']> => ({
    targetId: 'A1', before: snapshot(a, b), after: snapshot(c, d),
});
const base: ActivitySnapshot = { slot: 1, level: 2, hp: 12, attack: 3, trials: [],
    selection: { mode: 'progress' }, practice: 'A1', introduced: true, progress: { targetId: 'A2', percentage: 40 } };
const fox = { targetId: 'A1' as const, stage: 'mastery_challenge' as const };
const report = (patch: Partial<ActivitySnapshot>) => activityResult(base, { ...base, ...patch });
const route = (percentage: number) => ({ targetId: 'A2' as const, percentage });

describe('Zyx and the two paths', () => {
    it.each([
        [8000, 13, 8000, 13, 'both'],
        [8000, 13, 9000, 11, 'both'],
        [8000, 13, 7000, 13, 'faster'],
        [8000, 13, 8000, 15, 'cleaner'],
        [8000, 13, 6900, 15, 'improved'],
        [8000, 13, 5500, 16, 'near'],
        [8000, 13, 5501, 16, 'improved'],
        [8000, 13, 5400, 15, 'improved'],
        [8000, 13, 5000, 16, 'fast'],
        [8000, 13, 5100, 17, 'precise'],
        [8000, 18, 7800, 18, 'faster-again'],
        [8000, 18, 5500, 18, 'nearly-fast'],
        [4500, 13, 4500, 15, 'cleaner-again'],
        [4500, 13, 4500, 16, 'nearly-precise'],
        [4500, 13, 4500, 13, 'aim'],
        [8000, 18, 8000, 18, 'speed'],
        [7199, 13, 7101, 13, 'both'], // same displayed tenth of a second
        [8000, 18, null, 18, 'first'],
        [null, 0, 8900, 11, 'cleaner'], // 0/20 is real evidence even if the clock was missing
    ] as const)('compares %s ms and %i correct with %s and %i (%s)', (a, b, c, d, suffix) => {
        expect(practiceCue(change(a, b, c, d), false)).toBe('vo.paths.practice.' + suffix);
    });

    it('never compares different stages, re-announces an existing door or confuses the guild and the fox', () => {
        const journey = change(7000, 10, 5100, 15);
        const first = { ...journey, before: snapshot(null, 0, 'mastery_challenge', 0) };
        expect(practiceCue(first, false)).toBe('vo.paths.practice.both');
        const other = { ...journey, before: snapshot(7000, 10, 'fluency_challenge') };
        expect(previousTrial(other)).toBeUndefined();
        expect(practiceCue(other, false)).toBe('vo.paths.practice.both');
        expect(practiceCue(change(9000, 11, 5000, 17), false)).toBe('vo.paths.hall.enter');
        expect(resultCues('practice', report({ trials: [fox] }), journey, false)).toEqual(['vo.paths.fox.door']);
        expect(resultCues('practice', report({ trials: [fox] }), journey, true)).toEqual(['vo.paths.fox.open']);
        expect(resultCues('practice', report({ guild: 'exam:A2' }), journey, false))
            .toEqual(['vo.paths.practice.improved', 'vo.paths.route.guild']);
        expect(resultCues('progress', report({ trials: [fox], progress: route(80) }), undefined, false))
            .toEqual(['vo.paths.route.fox-near']);
        expect(resultCues('progress', report({ guild: 'exam:A2', trials: [fox] }), undefined, false))
            .toEqual(['vo.paths.route.both']);
        expect(resultCues('progress', report({ trials: [fox, { ...fox, targetId: 'A2' }] }), undefined, false))
            .toEqual(['vo.paths.fox.several']);
        expect(resultCues('progress', report({ guild: 'exam:A2' }), undefined, false)).toEqual(['vo.paths.route.guild']);
        const open = { ...base, guild: 'exam:A2' };
        expect(resultCues('progress', activityResult(open, open), undefined, false)).toEqual([]);
    });

    it('only invites the solo player to a guild exam and never praises a drop or a changed target', () => {
        const cue = (n: number, duo = false) => resultCues('progress', report({ progress: route(n) }), undefined, duo);
        expect(cue(65)).toEqual(['vo.paths.route.closer']);
        expect(cue(80)).toEqual(['vo.paths.route.near']);
        expect(cue(30)).toEqual(['vo.paths.route.steady']);
        expect(cue(90, true)).toEqual(['vo.paths.route.coop']);
        expect(resultCues('progress', report({ progress: { targetId: 'A3', percentage: 70 } }), undefined, false))
            .toEqual(['vo.paths.route.steady']);
        expect(resultCues('progress', report({ trials: [fox], progress: route(90), level: 3 }), undefined, true))
            .toEqual(['vo.paths.fox.open']);
        expect(hallCue(undefined, true)).toBe('vo.paths.hall.continue');
        expect(hallCue(undefined, false)).toBe('vo.paths.hall.first');
        expect(hallCue(undefined, true, true)).toBe('vo.paths.hall.rest');
    });

    it.each([[12, 3, 'up'], [13, 3, 'health'], [12, 4, 'attack'], [13, 4, 'both']] as const)
        ('announces only earned bonuses for %i hp and %i attack', (hp, attack, key) => {
            const level = { level: 3, hp, attack };
            expect(resultCues('level', report(level), undefined, true)).toEqual(['vo.paths.level.' + key]);
            expect(resultCues('level', report({ ...level, progress: { targetId: 'A3', percentage: 0 } }), undefined, true))
                .toEqual(['vo.paths.level.' + key, 'vo.paths.level.next']);
        });

    it('only celebrates confirmed trials and leaves the first meeting to the hero and fox', () => {
        const reward = { kind: 'ability' as const, before: 2, after: 3 };
        expect(trialCue(false, null, 'legend')).toBe('vo.paths.trial.lost');
        expect(trialCue(true, null, 'legend')).toBe('vo.paths.trial.unsaved');
        expect(trialCue(true, reward, 'legend')).toBe('vo.paths.trial.legend');
        expect(trialCue(true, reward, 'grandmaster')).toBe('vo.paths.trial.point');
        expect(trialCue(true, { ...reward, kind: 'rescue' })).toBeUndefined();
        expect(trialCue(true, { ...reward, kind: 'attack' })).toBe('vo.paths.trial.attack');
        expect(trialCue(true, { ...reward, kind: 'attack', after: 2 })).toBe('vo.paths.trial.saved');
    });

    it('does not name a creature unless it is in this encounter', () => {
        const foes = (id: string) => [{ id, name: 'Test', spriteKey: id }];
        expect(victoryCue('10f-most', { foes: foes('giant_mushroom') })).toBe('vo.paths.win.bridge');
        expect(victoryCue('10f-most', { foes: foes('forest_wolf') })).toBe('vo.paths.win.forest');
        expect(victoryCue('10g-lod', { foes: foes('slime_tutorial') })).toBe('vo.paths.win.ship');
        expect(victoryCue('10g-lod', {})).toBe('vo.paths.route.steady');
        expect(victoryCue('10h-vodni-arena', { arenaWave: 0 })).toBe('vo.paths.win.water-arena');
        expect(victoryCue('11-spolu', { arenaWave: 1 })).toBe('vo.paths.win.arena');
        expect(victoryCue('11-spolu', { arenaCompleted: true })).toBe('vo.paths.win.final');
        expect(victoryCue('10c-pod-hladinou', {})).toBe('vo.paths.win.water');
        expect(victoryCue('10d-kamenohrad', {})).toBe('vo.paths.win.mountain');
        expect(victoryCue('10e-tezba', {})).toBe('vo.paths.win.mine');
    });
});
