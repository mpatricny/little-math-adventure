import type { SaveSlotData } from '../types';
export { createRecordId as gameplayId } from '../utils/recordId';

export type GameplayAttempt = {
    eventKey: string; source: 'mastery' | 'comparison' | 'activity'; sequenceIndex: number | null;
    timestamp: number; problemKey: string; context: string; correct: boolean;
    responseTimeMs: number; assisted: boolean; details: Record<string, unknown>;
};
export type GameplayProgress = { player: Record<string, unknown> & { name: string }; mathStats: Record<string, unknown> };
export type CapturedGameplay = { id: string; slotNumber: number; savedAt: number;
    progress: GameplayProgress; attempts: GameplayAttempt[] };

/** Supplying known keys selects observed answers for the live queue. Filter
 * before building and cloning the payload, including on non-math saves. */
export function captureGameplay(slot: number, save: SaveSlotData, known?: ReadonlySet<string>): CapturedGameplay {
    const mastery = save.mathStats.masteryData;
    const attempts: GameplayAttempt[] = [];
    for (const record of Object.values(mastery?.problemRecords ?? {})) {
        for (const attempt of record.attempts) {
            if (attempt.synthetic) continue;
            if (known && (!attempt.observation || known.has(`attempt:${attempt.observation.presentationId}`))) continue;
            attempts.push({
                eventKey: attempt.observation ? `attempt:${attempt.observation.presentationId}` : `mastery:${attempt.sequenceIndex}:${attempt.timestamp}:${record.problemKey}`,
                source: 'mastery', sequenceIndex: attempt.sequenceIndex, timestamp: attempt.observation?.answeredAt ?? attempt.timestamp,
                problemKey: record.problemKey, context: attempt.context, correct: attempt.correct,
                responseTimeMs: attempt.observation?.responseTimeMs ?? attempt.responseTimeMs, assisted: attempt.observation?.assisted ?? false,
                details: { form: record.form, subAtomId: record.subAtomId, ...(attempt.observation?{observation:attempt.observation}:{}) },
            });
        }
    }
    for (const attempt of mastery?.comparisonChapter?.attempts ?? []) {
        if (attempt.diagnosticMode) continue;
        if (known && (!attempt.observation || known.has(`attempt:${attempt.observation.presentationId}`))) continue;
        const problemKey = `comparison:${attempt.stage}:${attempt.leftValue}:${attempt.rightValue}`;
        attempts.push({
            eventKey: attempt.observation ? `attempt:${attempt.observation.presentationId}` : `comparison:${attempt.sequenceIndex}:${attempt.timestamp}:${problemKey}`,
            source: 'comparison', sequenceIndex: attempt.sequenceIndex, timestamp: attempt.observation?.answeredAt ?? attempt.timestamp,
            problemKey, context: attempt.context, correct: attempt.correct,
            responseTimeMs: attempt.observation?.responseTimeMs ?? attempt.responseTimeMs, assisted: attempt.observation?.assisted ?? attempt.assisted,
            details: attempt.observation?{observation:attempt.observation}:{ ...attempt },
        });
    }
    // Answers have their own append-only table; snapshots stay small throughout a long game.
    const { problemStats: _problemStats, masteryData: _masteryData, ...stats } = save.mathStats;
    const { problemRecords: _records, learningHistory: _history, comparisonChapter: chapter, ...masteryProgress } = mastery ?? {};
    const { attempts: _attempts, ...comparisonProgress } = chapter ?? {};
    return JSON.parse(JSON.stringify({
        id: save.player.gameplayProfileId!, slotNumber: slot + 1, savedAt: save.timestamp,
        progress: { player: save.player, mathStats: { ...stats,
            masteryData: { ...masteryProgress, comparisonChapter: comparisonProgress } } },
        attempts: attempts.filter(a => Number.isFinite(a.responseTimeMs) && a.responseTimeMs >= 0
            && a.responseTimeMs <= 86_400_000 && (a.sequenceIndex===null||Number.isSafeInteger(a.sequenceIndex))),
    }));
}
