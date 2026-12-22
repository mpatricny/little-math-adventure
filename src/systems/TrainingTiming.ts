import tuning from '../data/personal-bonuses.json';
import type { MasteryData } from '../types';
import { collectLearningAttempts, isArithmeticTiming, type LearningHistoryAttempt } from './LearningHistory';

/** Match the catalog's form names even for an old save containing only a short key. */
export function timingGroup(key: string, module?: string, form?: string): string | null {
    if (key.startsWith('comparison:')) return key.split(':', 2).join(':');
    const id = module ?? key.split(':', 1)[0];
    const kind = form ?? key.split(':')[2];
    if (!id || !kind) return null;
    return id + ':' + (kind === 'compare_eq_num' ? 'compare_equation_vs_number'
        : kind === 'compare_eq_eq' ? 'compare_equation_vs_equation' : kind);
}

export function validReferenceTime(ms: number): boolean {
    return Number.isFinite(ms) && ms > 0 && ms <= tuning.maximumReferenceTimeMs;
}

export type TimingWindows = [string, number[]][];

/** One owner's chronological windows. Compare raw milliseconds before weighting a problem.
 * The current answer cannot move its own limit. Equal fastest times count separately. */
export class TrainingTiming {
    private readonly samples = new Map<string, number[]>();

    cutoffMs(group: string): number | null {
        const times = this.samples.get(group);
        if (!times || times.length < tuning.minimumHistory) return null;
        let best = Infinity, second = Infinity;
        for (const ms of times) {
            if (ms < best) { second = best; best = ms; }
            else if (ms < second) second = ms;
        }
        return second + tuning.cutoffAllowanceMs;
    }

    /** Return true for a delay. Errors still have a duration but never teach the clock. */
    record(group: string, ms: number, independent: boolean): boolean {
        const limit = this.cutoffMs(group);
        if (limit !== null && Number.isFinite(ms) && ms > limit) return true;
        if (independent && validReferenceTime(ms)) {
            const times = this.samples.get(group) ?? [];
            times.push(ms);
            if (times.length > tuning.historySize) times.shift();
            this.samples.set(group, times);
        }
        return false;
    }

    baselines(): Map<string, number> {
        const result = new Map<string, number>();
        for (const [group, times] of this.samples) {
            if (times.length >= tuning.minimumHistory) {
                result.set(group, times.reduce((sum, ms) => sum + ms, 0) / times.length);
            }
        }
        return result;
    }

    snapshot(): TimingWindows {
        return Array.from(this.samples, ([key, times]) => [key, [...times]]);
    }

    static restore(rows: TimingWindows): TrainingTiming | null {
        if (!Array.isArray(rows)) return null;
        const timing = new TrainingTiming();
        for (const row of rows) {
            if (!Array.isArray(row) || row.length !== 2) return null;
            const [group, times] = row;
            if (typeof group !== 'string' || !group || timing.samples.has(group) || !Array.isArray(times)
                || !times.length || times.length > tuning.historySize || !times.every(validReferenceTime)) return null;
            timing.samples.set(group, [...times]);
        }
        return timing;
    }
}

export type TrainingAttempt = LearningHistoryAttempt & { overLimit: boolean };

/** Rebuild the same decisions for both legacy and current saves without editing raw evidence.
 * The sequence index links live, short mastery windows to the deduplicated full history. */
export function trainingHistory(data: MasteryData | undefined) {
    return classifyTrainingTimes(collectLearningAttempts(data));
}

export function classifyTrainingTimes(answers: readonly LearningHistoryAttempt[]) {
    const timing = new TrainingTiming();
    const delayed = new Set<number>();
    const attempts: TrainingAttempt[] = answers.map(a => {
        const group = timingGroup(a.problemKey, a.subAtomId, a.form);
        const overLimit = group !== null && !a.clockUncertain && isArithmeticTiming(a.context)
            && timing.record(group, a.responseTimeMs, a.correct && !a.assisted);
        if (overLimit && a.sequenceIndex !== undefined) delayed.add(a.sequenceIndex);
        return { ...a, overLimit };
    });
    return { attempts, delayed, timing };
}
