import { ALL_BANDS, ALL_SUB_ATOM_NUMBERS, type MasteryData, type PlayerState, type ProblemDefinition, type SubAtomId } from '../types';
import { getOpenPracticeTargets, getPracticeTargetState, getPracticeSelection } from './PracticeProgress';
import { learningStage } from './CatacombProgress';
import { ProblemDatabase } from './ProblemDatabase';
import { isAdvancedNode } from './AdvancedCurriculum';
import { knownAdvancedArithmetic } from './AdvancedReview';

type Owner = Pick<PlayerState, 'catacombFoxJourney'>;
const order = ALL_BANDS.flatMap(band => ALL_SUB_ATOM_NUMBERS.map(n => `${band}${n}` as SubAtomId));

/** Use the active arithmetic module when possible. A falling binary equation
 * cannot express a comparison. Retain the lane's own fallback for that case. */
export function manaPracticeModule(data: MasteryData, owner: Owner = {}): SubAtomId | undefined {
    const selectedMode = getPracticeSelection(data, owner);
    if (selectedMode.mode === 'practice' && selectedMode.targetId !== 'comparison_symbols') return selectedMode.targetId;
    const open = new Set(getOpenPracticeTargets(data));
    let selected: SubAtomId | undefined;
    for (const id of order) {
        if (!open.has(id)) { if (selected) break; else continue; }
        selected = id;
        const stage = learningStage(getPracticeTargetState(data, id), owner, id);
        if (stage !== 'grandmaster' && stage !== 'legend') break;
    }
    return selected;
}

export function simpleManaProblem(p: { form?: string; problemType?: string; operator?: string; operator2?: string;
    operator3?: string; operand1?: number; operand2?: number; operand3?: number; operand4?: number; answer?: number }): boolean {
    return (!p.form || p.form === 'result_unknown') && (!p.problemType || p.problemType === 'standard')
        && (p.operator === '+' || p.operator === '-') && !p.operator2 && !p.operator3
        && p.operand3 === undefined && p.operand4 === undefined
        && Number.isFinite(p.operand1) && Number.isFinite(p.operand2) && Number.isFinite(p.answer)
        && p.operand1! > 0 && p.operand2! > 0 && p.answer! > 0;
}

/** Keep the exact database key; compound nodes use their real, simpler binary facts. */
export function manaPracticeProblems(data: MasteryData, owner: Owner = {}): ProblemDefinition[] {
    const selected = manaPracticeModule(data, owner);
    if (!selected) return [];
    const open = new Set(getOpenPracticeTargets(data));
    for (const id of order.slice(0, order.indexOf(selected) + 1).reverse()) {
        if (!open.has(id)) continue;
        const ids = id.endsWith('3') ? [`${id[0]}1`, `${id[0]}2`] as SubAtomId[] : [id];
        const candidates = isAdvancedNode(id) ? knownAdvancedArithmetic(data, id, true)
            : ids.flatMap(source => ProblemDatabase.getInstance().getProblemsForForm(source, 'result_unknown'));
        const simple = candidates.filter(simpleManaProblem);
        if (simple.length) return simple;
    }
    // Placement into multiplication or division can leave no binary +/- fact
    // inside the open band. Use genuinely attained earlier arithmetic, without
    // opening its module or granting any rank for falling practice.
    for (const id of order.slice(0, order.indexOf(selected)).reverse()) {
        if (!['secure','fluent','mastery'].includes(data.subAtoms[id]?.state)) continue;
        const simple=ProblemDatabase.getInstance().getProblemsForForm(id,'result_unknown').filter(simpleManaProblem);
        if (simple.length) return simple;
    }
    // A malformed legacy placement may lack that earlier evidence entirely.
    // Foundational addition is the conservative playable fallback.
    return ProblemDatabase.getInstance().getProblemsForForm('A1','result_unknown').filter(simpleManaProblem);
}
