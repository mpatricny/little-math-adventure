import type { ComparisonAttempt, ComparisonChapterState, ComparisonStageStatistics } from '../types';
import { TrainingTiming, type TrainingAttempt, type trainingHistory } from './TrainingTiming';

const timed = (a: Pick<ComparisonAttempt, 'correct' | 'responseTimeMs'>) => a.correct && Number.isFinite(a.responseTimeMs)
    && a.responseTimeMs > 0 && a.responseTimeMs <= 20000;
const empty = (): ComparisonStageStatistics => ({ correct: 0, wrong: 0, timedCorrect: 0, totalTimeMs: 0 });

function add(stats: ComparisonStageStatistics, attempt: ComparisonAttempt): void {
    if (attempt.correct) stats.correct++; else stats.wrong++;
    if (timed(attempt)) { stats.timedCorrect++; stats.totalTimeMs += attempt.responseTimeMs; }
}

function counters(chapter: ComparisonChapterState): NonNullable<ComparisonChapterState['statistics']> {
    if (chapter.statistics) return chapter.statistics;
    const result: NonNullable<ComparisonChapterState['statistics']> = {};
    for (const attempt of chapter.attempts) {
        if (!attempt.diagnosticMode) add(result[attempt.stage] ??= empty(), attempt);
    }
    return result;
}

/** Call before appending/trimming history. Older saves seed only from actual retained answers. */
export function accumulateComparisonStatistics(chapter: ComparisonChapterState, attempt: ComparisonAttempt): void {
    chapter.statistics = counters(chapter);
    if (!attempt.diagnosticMode) add(chapter.statistics[attempt.stage] ??= empty(), attempt);
}

/** Same time window as the arithmetic map: correct answers up to 20 seconds. */
function summarize(attempts: ComparisonAttempt[], lifetime: ComparisonStageStatistics, delayed: ReadonlySet<number>,
    archive?: readonly TrainingAttempt[]) {
    const ordered = [...attempts].sort((a, b) => b.sequenceIndex - a.sequenceIndex || b.timestamp - a.timestamp);
    const recent = ordered.slice(0, 20);
    const recentTimes = recent.filter(a => timed(a) && !delayed.has(a.sequenceIndex))
        .map(a => a.responseTimeMs).sort((a, b) => a - b);
    const middle = Math.floor(recentTimes.length / 2);
    const { correct, wrong } = lifetime;
    const total = correct + wrong;
    // The chapter drops its oldest attempts at 400. Use the full archive when it
    // covers the lifetime counters, otherwise adjust only the known chapter entries.
    let { timedCorrect, totalTimeMs } = lifetime;
    if (archive?.length === total) {
        const times = archive.filter(a => timed(a) && !a.overLimit);
        timedCorrect = times.length;
        totalTimeMs = times.reduce((sum, a) => sum + a.responseTimeMs, 0);
    } else {
        for (const a of attempts) {
            if (!timed(a) || !delayed.has(a.sequenceIndex)) continue;
            timedCorrect--;
            totalTimeMs -= a.responseTimeMs;
        }
    }
    return {
        total, correct, wrong,
        accuracy: total ? correct / total : null,
        recentAccuracy: recent.length ? recent.filter(a => a.correct).length / recent.length : null,
        medianMs: recentTimes.length ? (recentTimes.length % 2 ? recentTimes[middle]
            : (recentTimes[middle - 1] + recentTimes[middle]) / 2) : null,
        meanMs: timedCorrect > 0 ? totalTimeMs / timedCorrect : null,
    };
}

/** Read-only statistics from real first answers; demos/diagnostics never count as practice. */
export function getComparisonStatistics(chapter: ComparisonChapterState, history?: ReturnType<typeof trainingHistory>) {
    const attempts = chapter.attempts.filter(a => !a.diagnosticMode);
    const delays = history?.delayed ?? comparisonDelays(attempts);
    const archive = history?.attempts.filter(a => a.source === 'comparison');
    const lifetime = counters(chapter);
    const total = Object.values(lifetime).reduce((sum, row) => ({
        correct: sum.correct + row.correct, wrong: sum.wrong + row.wrong,
        timedCorrect: sum.timedCorrect + row.timedCorrect, totalTimeMs: sum.totalTimeMs + row.totalTimeMs,
    }), empty());
    return {
        ...summarize(attempts, total, delays, archive),
        stages: chapter.stages.map(({ stage }) => ({ stage,
            ...summarize(attempts.filter(a => a.stage === stage), lifetime[stage] ?? empty(), delays,
                archive?.filter(a => a.problemKey.startsWith(`comparison:${stage}:`))) })),
    };
}

function comparisonDelays(attempts: ComparisonAttempt[]): Set<number> {
    const timing = new TrainingTiming(), delayed = new Set<number>();
    for (const a of [...attempts].sort((a, b) => a.sequenceIndex - b.sequenceIndex)) {
        if (a.observation?.clockQuality === 'uncertain') continue;
        if (timing.record(a.stage, a.observation?.responseTimeMs ?? a.responseTimeMs, a.correct && !a.assisted && !a.observation?.assisted)) {
            delayed.add(a.sequenceIndex);
        }
    }
    return delayed;
}
