import { describe, expect, it } from 'vitest';
import { evaluateNumberWeb, numberWebIndex, validateNumberWeb, WEB_TEMPLATES, type NumberWebPuzzle } from '../NumberWeb';
import { isWebConstruction, readWebReviewDocument, validateWebCatalogPuzzle, webProgressExamples } from '../NumberWebProgression';

const profile = { band: 'C', max: 10, tier: 3, subtraction: true, crossing: false } as const;

describe('how much information a learner needs', () => {
    it('rejects the six-node shortcut in the reported example even though the arithmetic is correct', () => {
        const givens = { 'n:a': 7, 'n:e': 5, 'r:yellow': 1, 'r:red': 2 };
        const p: NumberWebPuzzle = {
            version: 1, id: 'reported', template: WEB_TEMPLATES.find(t => t.id === 'a')!, mode: 'nodes',
            givens, unknowns: ['n:b','n:c','n:d','n:f'], choices: [6,7,8],
            solution: { ...givens, 'n:b': 6, 'n:c': 8, 'n:d': 6, 'n:f': 7 },
        };
        expect(validateNumberWeb(p, profile).unique).toBe(true);
        expect(validateWebCatalogPuzzle(p, profile).errors).toContain('Redundant clues or unused arrows');
        const replacement = webProgressExamples('C2', false, 3, 1, {}, {}, {}, 'few-anchors')[0];
        expect(replacement.puzzle!.template.nodes).toHaveLength(6);
        expect(Object.keys(replacement.puzzle!.givens).filter(k => k.startsWith('n:'))).toHaveLength(2);
        expect(Object.keys(replacement.puzzle!.givens)).toHaveLength(2);
        expect(replacement.puzzle!.template.edges).toHaveLength(9);
        expect(replacement.depth).toBeGreaterThanOrEqual(3);
    });

    it('accepts two simultaneous starts and either order of discovering the red and blue increments', () => {
        const [e] = webProgressExamples('A2', false, 3, 1, {}, {}, {}, 'rule-in-network');
        const p = e.puzzle!;
        if (isWebConstruction(p)) throw Error('Expected numeric puzzle');
        expect(e.steps.filter(s => s.depth === 1).map(s => s.target).sort()).toEqual(['r:blue','r:red']);
        expect(e.steps.map(s => s.depth)).toEqual([1,1,2,2,2]);
        for (const first of [['r:blue','r:red'], ['r:red','r:blue']]) {
            const answers = Object.fromEntries([...first,'n:a','n:b','r:green'].map(key => [key, p.solution[key]]));
            expect(evaluateNumberWeb(p, answers).correct).toBe(true);
            delete answers[first[0]];
            expect(evaluateNumberWeb(p, answers).complete).toBe(false);
        }
    });

    it('does not impose a new cap of two initial deductions', () => {
        const template = structuredClone(WEB_TEMPLATES.find(t => t.id === 'gate')!);
        template.id = 'three-starts';
        template.edges = [
            { from: 'a', to: 'b', rule: 'yellow' }, { from: 'b', to: 'c', rule: 'yellow' },
            { from: 'c', to: 'd', rule: 'yellow' }, { from: 'c', to: 'e', rule: 'blue' },
        ];
        const givens = { 'n:c': 3, 'r:yellow': 1, 'r:blue': 2 };
        const verdict = validateWebCatalogPuzzle({
            version: 1, id: 'three-starts', template, mode: 'nodes', givens,
            unknowns: ['n:a','n:b','n:d','n:e'], choices: [1,2,4,5],
            solution: { ...givens, 'n:a': 1, 'n:b': 2, 'n:d': 4, 'n:e': 5 },
        }, profile);
        expect(verdict.valid).toBe(true);
        if (!('steps' in verdict)) throw Error('Expected numeric puzzle');
        expect(verdict.steps.map(step => step.depth)).toEqual([1,1,1,2]);
    });

    it('counts an already visible color match even with an unrelated blank in the legend', () => {
        const task = numberWebIndex(profile, {
            templates: ['p3-color'], unknownKeys: ['r:blue', 'e:1', 'e:2'], colorBlanks: [2, 2], strategy: 'paths', progressive: true,
        }).at(0);
        const e = validateNumberWeb(task, profile, true);
        expect(e.valid).toBe(true);
        expect(e.steps.map(s => [s.target, s.depth])).toEqual([['r:blue', 1]]);
        expect(e.colorSteps.map(s => [s.rule, s.depth])).toEqual([['r:red', 1], ['r:red', 1]]);
    });

    it.each([1, 2, 3])('discards the retired Pythia palette page in review format %i', version => {
        const tuning = { minModule: 'C2', tier: 2, note: 'Zkusit později' };
        const { review, overrides } = readWebReviewDocument({
            version, overrides: { 'choose-color/p3-color': tuning, 'choose-color': tuning, backward: tuning },
            review: { selected: 'choose-color', shapes: { 'choose-color': 'p3-color' }, stageSeeds: { 'choose-color': 3 } },
        });
        expect(review).toMatchObject({ selected: 'first-step', section: 'pythia', shapes: {}, stageSeeds: {} });
        expect(overrides).toEqual({ backward: tuning });
    });

    it('rejects redundant correct clues, including a shortcut across an uncolored edge', () => {
        const [e] = webProgressExamples('C2', false, 3, 2, {}, {}, {}, 'full-network');
        const p = structuredClone(e.puzzle) as NumberWebPuzzle;
        const key = e.steps[0].target;
        p.unknowns = p.unknowns.filter(k => k !== key);
        p.givens[key] = p.solution[key];
        expect(validateNumberWeb(p, e.profile, false).unique).toBe(true);
        expect(validateNumberWeb(p, e.profile).errors).toContain('Redundant clues or unused arrows');
        // On this triangle blue is twice yellow. Giving both rules and hiding
        // only the color of the shortcut does not remove that redundant clue.
        const filter = { templates:['hook'], unknownKeys:['n:b','n:c','n:d','e:2'], colorBlanks:[1,1] };
        expect(numberWebIndex(profile, filter).count).toBeGreaterThan(0);
        expect(numberWebIndex(profile, { ...filter, progressive:true }).count).toBe(0);
    });

    it('does not accept an edited direction in submitted data or generate direction puzzles', () => {
        const [e] = webProgressExamples('A1', false, 3, 1);
        const p = structuredClone(e.puzzle) as NumberWebPuzzle;
        expect(evaluateNumberWeb(p, { 'd:0': 0 }).invalidKeys).toEqual(['d:0']);
        p.unknowns.push('d:0');
        p.solution['d:0'] = 1;
        expect(validateNumberWeb(p, e.profile).valid).toBe(false);
        expect(() => numberWebIndex(profile, {mode:'directions' as never})).toThrow(/mode/);
    });

    it('reads an old review with a retired selection, without losing current notes or accepting arbitrary keys', () => {
        const tuning = { minModule: 'C2', tier: 3, note: 'Zkusit s dětmi' };
        const original = { version:1, overrides:{ directions:tuning, mixed:tuning },
            review:{ selected:'directions', stageSeeds:{ directions:7, mixed:2 }, shapes:{ directions:'diamond', mixed:'d' } } };
        const { overrides, review } = readWebReviewDocument(original);
        expect(review.selected).toBe('small-network');
        expect(review.stageSeeds).toEqual({ mixed:2 });
        expect(review.shapes).toEqual({});
        expect(overrides).toEqual({ mixed:tuning });
        expect(original.review.selected).toBe('directions');
        expect(() => readWebReviewDocument({ ...original, overrides:{ fake:tuning } })).toThrow();
    });
});
