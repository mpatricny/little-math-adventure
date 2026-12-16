import type { BandId, MasteryData, SubAtomId } from '../../types';
import { isAdvancedNode } from '../AdvancedCurriculum';
import { knownAdvancedArithmetic } from '../AdvancedReview';
import type { PuzzleProfile } from '../../types/puzzles';
import { ProblemDatabase } from '../ProblemDatabase';
import { allowsStep } from './PuzzleDifficulty';

/** Optional durable arithmetic snapshot from this particular player's unlocked curriculum. */
export interface NumberWebProfile extends PuzzleProfile { allowedSteps?: string[]; maxDelta?: number; }
const bands: BandId[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const canonical = new Map<BandId, Set<string>>();
const snapshots = new WeakMap<string[], Set<string>>();
export function curriculumWebSteps(atoms: SubAtomId[], mastery?: MasteryData): string[] {
    const db = ProblemDatabase.getInstance(), steps = new Set<string>();
    for (const atom of atoms) for (const p of mastery && isAdvancedNode(atom)
        ? knownAdvancedArithmetic(mastery, atom, true, false) : db.getProblemsForForm(atom, 'result_unknown')) {
        // The helper's final first-anchor fallback is a teaching bridge, not known arithmetic.
        if (mastery && p.advanced && p.advanced.role !== 'target') continue;
        if (p.operand3 === undefined && (p.operator === '+' || p.operator === '-')) steps.add(`${p.operand1}/${p.operator === '+' ? p.operand2 : -p.operand2}`);
    }
    return [...steps].sort();
}
function canonicalSteps(band: BandId): Set<string> {
    if (!canonical.has(band)) canonical.set(band, new Set(curriculumWebSteps(bands.slice(0, bands.indexOf(band) + 1).flatMap(b => (b < 'F' ? [1, 2] : [1, 2, 3, 4]).map(n => `${b}${n}` as SubAtomId)))));
    return canonical.get(band)!;
}
/** Check the real curriculum as well as range/crossing: e.g. E2 does not teach 12−11. */
export function allowsWebStep(profile: NumberWebProfile, start: number, change: number): boolean {
    if (!allowsStep(profile, start, change)) return false;
    const key = `${start}/${change}`;
    if (!canonicalSteps(profile.band).has(key)) return false;
    if (!profile.allowedSteps) return true;
    // Frozen snapshots can be cached; mutable caller data is read afresh.
    if (!Object.isFrozen(profile.allowedSteps)) return profile.allowedSteps.includes(key);
    if (!snapshots.has(profile.allowedSteps)) snapshots.set(profile.allowedSteps, new Set(profile.allowedSteps));
    return snapshots.get(profile.allowedSteps)!.has(key);
}
