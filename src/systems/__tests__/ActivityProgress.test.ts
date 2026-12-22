import { describe, expect, it, vi } from 'vitest';
import { activityResult, type ActivitySnapshot } from '../ActivityProgress';
import { pathSequence } from '../../ui/paths/PathSequence';

vi.mock('../MasterySystem', () => ({ MasterySystem: {} }));

function profile(slot: number): ActivitySnapshot {
    return {
        slot, level: 2, hp: 10, attack: 3, trials: [], selection: { mode: 'progress' },
        practice: 'A1', introduced: true,
    };
}

describe('personal results after a shared activity', () => {
    it('recognises a replacement stage even when the paw count stays the same', () => {
        const a = profile(2);
        a.selection = { mode: 'practice', targetId: 'A1' };
        a.trials = [{ targetId: 'A1', stage: 'fluency_challenge' }];
        const b: ActivitySnapshot = { ...a, trials: [{ targetId: 'A1', stage: 'mastery_challenge' }], practice: 'A2' };
        expect(activityResult(a, b)).toMatchObject({ opened: b.trials, choose: true });
        expect(activityResult(b, b)).toMatchObject({ opened: [], choose: false });
        expect(activityResult(a, { ...b, practice: undefined })).toMatchObject({ choose: false });
    });
    it('never pairs a player with a different save', () => {
        expect(() => activityResult(profile(1), profile(0))).toThrow('Different learning profiles');
    });
    it('keeps individual progress before choices even if the second player opens a trial while levelling', () => {
        const a = profile(3), b = profile(0);
        a.selection = { mode: 'practice', targetId: 'A1' };
        const results = [
            activityResult(a, { ...a, trials: [{ targetId: 'A1', stage: 'fluency_challenge' }], practice: 'A2' }),
            activityResult(b, { ...b, level: 3, attack: 4, trials: [{ targetId: 'A2', stage: 'legend' }] }),
        ];
        expect(results[1]).toMatchObject({ attack: 1, hp: 0, promoted: true });
        expect(pathSequence(results)).toEqual([
            { kind: 'shared', owner: 0 }, { kind: 'practice', owner: 0 },
            { kind: 'progress', owner: 1 }, { kind: 'level', owner: 1 },
            { kind: 'choice', owner: 0 }, { kind: 'choice', owner: 1 },
        ]);
    });
    it('does not interrupt a chosen route for an unrelated trial or a repeat guild offer', () => {
        const a = profile(1);
        a.selection = { mode: 'practice', targetId: 'A1' };
        a.guild = 'exam:A2';
        const result = activityResult(a, { ...a, trials: [{ targetId: 'A2', stage: 'fluency_challenge' }] });
        expect(result).toMatchObject({ guildOpened: false, choose: false });
        expect(pathSequence([result], false)).toEqual([{ kind: 'practice', owner: 0 }]);
    });
});
