import type { PracticeTargetId } from '../types';
import tuning from '../data/fox-speed-levels.json';

export const CATACOMB_ENTRY_ACCURACY = tuning.entryAccuracy;

export type CatacombRequirementKey = 'module' | 'exam' | 'previous-stage' | 'speed' | 'accuracy';

export interface PracticeRequirement {
    readonly id: CatacombRequirementKey;
    readonly value: number | null;
    readonly target: number;
    /** Always grows toward 1, including when a response time gets smaller. */
    readonly progress: number;
    readonly met: boolean;
    /** Counts for the sample currently shown. Future answers may rotate its window. */
    readonly count?: { readonly actual: number; readonly total: number; readonly required: number };
}

/** Entry evidence shared by the door, trial admission and the saved battle result. */
export interface CatacombEntryReadiness {
    readonly targetId: PracticeTargetId;
    readonly completed: boolean;
    readonly ready: boolean;
    readonly prerequisiteMet: boolean;
    readonly prerequisite: PracticeRequirement;
    readonly percentage: number;
    /** Base pace in milliseconds per ordinary task. Multiply by a shown example's weight to express its equivalent time. */
    readonly speed: PracticeRequirement;
    readonly accuracy: PracticeRequirement;
    readonly requirements: readonly PracticeRequirement[];
    readonly missing: readonly CatacombRequirementKey[];
}

export function minimumRequirement(id: CatacombRequirementKey, value: number | null, target: number): PracticeRequirement {
    return { id, value, target, met: value !== null && value >= target,
        progress: value === null ? 0 : Math.max(0, Math.min(1, value / target)) };
}

export function accuracyRequirement(actual: number, total: number, target: number): PracticeRequirement {
    const required = Math.ceil(total * target);
    return { ...minimumRequirement('accuracy', total ? actual / total : null, target), count: { actual, total, required } };
}

export function speedRequirement(value: number | null, target: number): PracticeRequirement {
    return { id: 'speed', value, target, met: value !== null && value <= target,
        progress: value === null ? 0 : Math.min(1, target / value) };
}

export function entryReadiness(
    details: Pick<CatacombEntryReadiness, 'targetId' | 'completed' | 'prerequisite' | 'speed' | 'accuracy'>,
): CatacombEntryReadiness {
    const evidence = [details.speed, details.accuracy];
    const requirements = [details.prerequisite, ...evidence];
    const prerequisiteMet = details.prerequisite.met;
    const ready = !details.completed && requirements.every(gate => gate.met);
    const missing = details.completed || ready ? []
        : requirements.filter(gate => !gate.met).map(gate => gate.id);
    return { ...details, prerequisiteMet, ready, requirements, missing,
        percentage: ready || details.completed ? 100 : Math.min(99, Math.floor(100 * Math.min(...evidence.map(gate => gate.progress)))) };
}
