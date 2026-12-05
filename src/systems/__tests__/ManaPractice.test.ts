import { describe, expect, it } from 'vitest';
import { MasteryMigration } from '../MasteryMigration';
import { awardFoxRune } from '../FoxAbilitySystem';
import { manaPracticeModule, manaPracticeProblems, simpleManaProblem } from '../ManaPractice';
import { createInitialComparisonChapterState } from '../ComparisonLearningSystem';
import { ProblemDatabase } from '../ProblemDatabase';
import { ALL_BANDS, ALL_SUB_ATOM_NUMBERS, type MathStats, type PlayerState, type SubAtomId } from '../../types';

const fresh=()=>MasteryMigration.migrateFromLevel(6,{problemStats:{}} as MathStats);
const owner=():Pick<PlayerState,'catacombFoxJourney'>=>({});

describe('falling practice curriculum',()=>{
    it('provides only playable binary facts in every placement band and retains the last earned module',()=>{
        for (const band of ALL_BANDS) {
            const data=fresh(),a=owner();data.selectedStartBand=band;
            data.comparisonChapter=createInitialComparisonChapterState('complete');
            for (const b of ALL_BANDS) {
                data.bands[b].state=b<=band?'mastery':'locked';
                for(const n of ALL_SUB_ATOM_NUMBERS)data.subAtoms[`${b}${n}` as SubAtomId].state=b<band?'mastery':b===band?'training':'locked';
            }
            expect(manaPracticeModule(data,a)).toBe(`${band}1`);
            const before=JSON.stringify(data);
            const first=manaPracticeProblems(data,a);
            expect(first.length,band).toBeGreaterThan(0);expect(first.every(simpleManaProblem),band).toBe(true);
            expect(JSON.stringify(data)).toBe(before);
            for(const n of ALL_SUB_ATOM_NUMBERS)awardFoxRune(a,`${band}${n}` as SubAtomId,1,{evidenceId:`${band}${n}`,earnedAt:n});
            expect(manaPracticeModule(data,a)).toBe(`${band}4`);
            expect(manaPracticeProblems(data,a).every(simpleManaProblem),band).toBe(true);
        }
    });
    it('keeps legacy high-level profiles on A1 until an earned Grandmaster, independently per owner',()=>{
        const data=fresh(),a=owner(),b=owner();
        data.subAtoms.A1.state='mastery';data.subAtoms.A2.state='mastery';
        expect(manaPracticeModule(data,a)).toBe('A1');
        awardFoxRune(a,'A1',1,{evidenceId:'a1',earnedAt:1});
        expect(manaPracticeModule(data,a)).toBe('A2');expect(manaPracticeModule(data,b)).toBe('A1');
        awardFoxRune(a,'A1',2,{evidenceId:'a1-II',earnedAt:2});
        expect(manaPracticeModule(data,a)).toBe('A2');
        expect(manaPracticeProblems(data,a).every(p=>p.subAtomId==='A2'&&p.operator==='-')).toBe(true);
        expect(manaPracticeProblems(data,b).every(p=>p.subAtomId==='A1'&&p.operator==='+')).toBe(true);
    });
    it('stops at a locked curriculum gap, including comparison before A3',()=>{
        const data=fresh(),a=owner();
        for(const id of ['A1','A2'] as const)awardFoxRune(a,id,1,{evidenceId:id,earnedAt:1});
        data.comparisonChapter=createInitialComparisonChapterState('training');
        data.subAtoms.A3.state='training';data.bands.B.state='training';data.subAtoms.B1.state='training';
        expect(manaPracticeModule(data,a)).toBe('A2');
        data.comparisonChapter.status='complete';
        expect(manaPracticeModule(data,a)).toBe('A3');
        const problems=manaPracticeProblems(data,a);
        expect(problems.length).toBeGreaterThan(0);
        expect(problems.every(p=>['A1','A2'].includes(p.subAtomId)&&simpleManaProblem(p))).toBe(true);
    });
    it('honors placement/deferred bands and never rewrites database keys or admits non-binary work',()=>{
        const data=fresh();data.selectedStartBand='B';data.bands.B.state='training';data.subAtoms.B1.state='training';
        data.requiredBand='B';data.bands.C.state='training';data.subAtoms.C1.state='training';
        expect(manaPracticeModule(data)).toBe('B1');
        const problems=manaPracticeProblems(data);
        expect(problems.length).toBeGreaterThan(0);
        for(const p of problems){expect(ProblemDatabase.getInstance().getProblemByKey(p.key)).toBe(p);expect(simpleManaProblem(p)).toBe(true);}
        expect(simpleManaProblem({...problems[0],form:'missing_part'})).toBe(false);
        expect(simpleManaProblem({...problems[0],operator2:'+',operand3:1})).toBe(false);
        expect(simpleManaProblem({...problems[0],operator:'*'})).toBe(false);
        expect(simpleManaProblem({...problems[0],answer:0})).toBe(false);
    });
});
