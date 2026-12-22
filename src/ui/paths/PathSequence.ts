import type { ActivityResult } from '../../systems/ActivityProgress';

export type StepKind = 'shared' | 'practice' | 'progress' | 'level' | 'choice';
export interface Step { kind: StepKind; owner: number }

/** Build only from the frozen result. Never look up the currently active player. */
export function pathSequence(results: readonly ActivityResult[], shared = true): Step[] {
    const sequence: Step[] = shared ? [{ kind: 'shared', owner: 0 }] : [];
    results.forEach((result, owner) => {
        if (result.before.selection.mode === 'practice') sequence.push({ kind: 'practice', owner });
        else if (!result.promoted || result.opened.length || result.guildOpened) sequence.push({ kind: 'progress', owner });
        if (result.promoted) sequence.push({ kind: 'level', owner });
    });
    results.forEach((result, owner) => {
        if (result.choose) sequence.push({ kind: 'choice', owner });
    });
    return sequence;
}
