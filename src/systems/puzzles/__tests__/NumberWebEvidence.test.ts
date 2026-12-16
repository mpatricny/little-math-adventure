import { describe, expect, it } from 'vitest';
import { evaluateNumberWeb, generateNumberWeb, numberWebAnswerChoices, numberWebIndex, validateNumberWeb, WEB_TEMPLATES, type NumberWebPuzzle, type WebTemplate } from '../NumberWeb';
import { createNumberWebRound, setNumberWebAnswer, submitNumberWeb, validateNumberWebRound } from '../NumberWebSession';

const beginner = { band: 'A', max: 5, tier: 1, subtraction: false, crossing: false } as const;
const practice = { ...beginner, tier: 2 } as const;
const fluent = { ...beginner, tier: 3, subtraction: true } as const;
const solvedAnswers = (p: NumberWebPuzzle) => Object.fromEntries(p.unknowns.map(k => [k, p.solution[k]]));

const fork: WebTemplate = {
    id: 'visible-fork', version: 1, minTier: 1,
    nodes: [{ id: 'a', rank: 0, x: .1, y: .5 }, { id: 'b', rank: 1, x: .8, y: .2 }, { id: 'c', rank: 2, x: .8, y: .8 }],
    rules: [{ id: 'yellow', factor: 1 }, { id: 'blue', factor: 2 }],
    edges: [{ from: 'a', to: 'b', rule: 'yellow' }, { from: 'a', to: 'c', rule: 'blue' }],
};
function puzzle(template: WebTemplate, solution: Record<string, number>, unknowns: string[], mode: NumberWebPuzzle['mode'], strategy?: NumberWebPuzzle['strategy']): NumberWebPuzzle {
    return { version: 1, id: 'evidence-fixture', template, mode, strategy, solution, unknowns,
        givens: Object.fromEntries(Object.entries(solution).filter(([k]) => !unknowns.includes(k))),
        choices: [...new Set(unknowns.filter(k => !k.startsWith('e:')).map(k => solution[k]))] };
}
const numbers = { 'n:a': 0, 'n:b': 2, 'n:c': 2, 'r:yellow': 1, 'r:blue': 2 };

describe('visible color evidence', () => {
    it('determines the edge color by trying the visible legend, even when the template would suggest a different color', () => {
        const p = puzzle(fork, { ...numbers, 'e:0': 1 }, ['e:0'], 'colors');
        const verdict = validateNumberWeb(p, beginner);
        expect(verdict.valid, verdict.errors.join(', ')).toBe(true);
        expect(verdict.colorSteps).toEqual([{ target: 'e:0', from: 'n:a', to: 'n:b', rule: 'r:blue', depth: 1 }]);
        expect(p.choices).toEqual([]);
        expect(numberWebAnswerChoices(p, 'e:0')).toEqual([0, 1]);
        expect(evaluateNumberWeb(p, { 'e:0': 1 }).correct).toBe(true);
        expect(evaluateNumberWeb(p, { 'e:0': 0 }).badEdges).toEqual([0]);
        expect(evaluateNumberWeb(p, { 'e:0': 5 }).invalidKeys).toEqual(['e:0']);
    });

    it('rejects equal-valued colors and impossible colors even when the stored answer and template name a color', () => {
        const ambiguous = puzzle(fork, { ...numbers, 'r:yellow': 2, 'e:0': 0 }, ['e:0'], 'colors');
        expect(validateNumberWeb(ambiguous, beginner).errors).toContain('Ambiguous arrow color');
        const impossible = puzzle(fork, { ...numbers, 'n:b': 3, 'e:0': 1 }, ['e:0'], 'colors');
        expect(validateNumberWeb(impossible, beginner).errors).toContain('No matching arrow color');
        const wrongKey = puzzle(fork, { ...numbers, 'e:0': 0 }, ['e:0'], 'colors');
        expect(validateNumberWeb(wrongKey, beginner).errors).toContain('Visible constraints do not yield stored color');
    });

    it('cannot use a hidden edge to deduce a missing endpoint from its secret authored color, rank or answer choices', () => {
        const p = puzzle(fork, { ...numbers, 'n:b': 1, 'e:0': 0 }, ['n:b', 'e:0'], 'mixed');
        expect(validateNumberWeb(p, practice).errors).toContain('Numeric values are not determined by visible colored edges');
    });

    it('indexes one/two hidden colors and combinations of all three kinds with exact valid, distinct variants', () => {
        const index = numberWebIndex(fluent, { templates: ['b'], mode: 'mixed', nodeBlanks: [1, 1], ruleBlanks: [1, 1], colorBlanks: [1, 1] });
        expect(index.count).toBeGreaterThan(0);
        const ids = new Set<string>();
        for (let i = 0; i < index.count; i++) {
            const p = index.at(i);
            expect(validateNumberWeb(p, fluent).valid, p.id).toBe(true);
            expect(evaluateNumberWeb(p, solvedAnswers(p)).correct).toBe(true);
            ids.add(p.id);
        }
        expect(ids.size).toBe(index.count);
        // Independently enumerate assignments and all triples through the full visible-equation
        // validator. This checks completeness of the compressed index as well as absence of duplicates.
        const template = WEB_TEMPLATES.find(t => t.id === 'b')!;
        const independentlyValid = new Set<string>();
        for (let step = 1; step <= fluent.max; step++) for (let base = 0; base <= fluent.max; base++) {
            const values: Record<string, number> = {};
            for (const node of template.nodes) values['n:' + node.id] = base + step * node.rank;
            for (const rule of template.rules) values['r:' + rule.id] = step * rule.factor;
            for (const node of template.nodes) for (const rule of template.rules) for (const [i, edge] of template.edges.entries()) {
                const keys = ['n:' + node.id, 'r:' + rule.id, 'e:' + i];
                const solution = { ...values, ['e:' + i]: template.rules.findIndex(candidate => candidate.id === edge.rule) };
                const trial = puzzle(template, solution, keys, 'mixed');
                if (validateNumberWeb(trial, fluent).valid) independentlyValid.add(`${template.id}@${template.version}/${base}/${step}/${keys.join(',')}`);
            }
        }
        expect(ids).toEqual(independentlyValid);
        const two = generateNumberWeb(practice, { templateId: 'fork', mode: 'colors', colorBlanks: [2, 2], seed: 3 });
        expect(two.unknowns).toEqual(['e:0', 'e:1']);
        const check = validateNumberWeb(two, practice);
        expect(check.valid).toBe(true); expect(check.colorSteps).toHaveLength(2);
        expect(numberWebIndex(beginner, { templates: ['intro'], mode: 'colors' }).count).toBe(0);
    });

    it('keeps new teaching templates outside unfiltered legacy generation', () => {
        const implicit = numberWebIndex(beginner, { mode: 'nodes' });
        for (let i = 0; i < implicit.count; i++) expect(implicit.at(i).template.catalogOnly).not.toBe(true);
        const explicit = numberWebIndex(beginner, { templates: ['diamond'], mode: 'colors' });
        expect(explicit.count).toBeGreaterThan(0);
        expect(explicit.at(0).template.catalogOnly).toBe(true);
    });

    it('accepts palette answers in an opt-in round and leaves ordinary rounds numeric', () => {
        const round = createNumberWebRound('color', 'site', [{ id: 'A', profile: practice }], { templateId: 'p4', mode: 'colors' });
        const o = round.owners.A, key = o.puzzle.unknowns[0];
        expect(o.puzzle.choices).toEqual([]);
        expect(numberWebAnswerChoices(o.puzzle, key)).toEqual([0, 1]);
        setNumberWebAnswer(round, 'A', o.instanceId, key, o.puzzle.solution[key]);
        expect(submitNumberWeb(round, 'A', o.instanceId).accepted).toBe(false);
        for (const k of o.puzzle.unknowns.slice(1)) setNumberWebAnswer(round, 'A', o.instanceId, k, o.puzzle.solution[k]);
        expect(submitNumberWeb(round, 'A', o.instanceId).correct).toBe(true);
        expect(validateNumberWebRound(JSON.parse(JSON.stringify(round)))).toEqual([]);
        expect(generateNumberWeb(beginner, { seed: 3 }).unknowns.every(k => k.startsWith('n:') || k.startsWith('r:'))).toBe(true);
    });
});

describe('opt-in structural evidence', () => {
    const shared: WebTemplate = { id: 'shared', version: 1, minTier: 1,
        nodes: [{ id: 'a', rank: 0, x: .1, y: .2 }, { id: 'b', rank: 0, x: .8, y: .2 }, { id: 'c', rank: 1, x: .5, y: .8 }],
        rules: [{ id: 'yellow', factor: 1 }], edges: [{ from: 'a', to: 'c', rule: 'yellow' }, { from: 'b', to: 'c', rule: 'yellow' }] };
    it('transfers equal endpoints without knowing subtraction, only when the arrows really share a color and endpoint', () => {
        const p = puzzle(shared, { 'n:a': 2, 'n:b': 2, 'n:c': 3, 'r:yellow': 1 }, ['n:b', 'n:c'], 'nodes', 'equal-nodes');
        const v = validateNumberWeb(p, practice);
        expect(v.valid).toBe(true);
        expect(v.steps).toContainEqual({ kind: 'equal-nodes', target: 'n:b', source: 'n:a', edges: [0, 1], depth: 1 });
        expect(validateNumberWeb({ ...p, strategy: undefined }, practice).valid).toBe(false);
        const outgoing = structuredClone(shared);
        outgoing.nodes.forEach(node => node.rank = 1 - node.rank);
        outgoing.edges.forEach(edge => { [edge.from, edge.to] = [edge.to, edge.from]; });
        const q = puzzle(outgoing, { 'n:a': 3, 'n:b': 3, 'n:c': 2, 'r:yellow': 1 }, ['n:b'], 'nodes', 'equal-nodes');
        expect(validateNumberWeb(q, practice).steps[0].kind).toBe('equal-nodes');
        const alternatives = structuredClone(p);
        alternatives.template.rules.push({ id: 'blue', factor: 1 });
        alternatives.template.edges[1].rule = 'blue';
        alternatives.solution['r:blue'] = alternatives.givens['r:blue'] = 1;
        expect(validateNumberWeb(alternatives, practice).valid).toBe(false);
    });

    it('finds a common unknown increment over a short path by repeated addition within the child’s permitted arithmetic', () => {
        const t: WebTemplate = { id: 'three-steps', version: 1, minTier: 1,
            nodes: ['a','b','c','d'].map((id,i) => ({ id, rank: i, x: .1 + .26 * i, y: .5 })),
            rules: [{ id: 'yellow', factor: 1 }], edges: [{ from: 'a', to: 'b', rule: 'yellow' }, { from: 'b', to: 'c', rule: 'yellow' }, { from: 'c', to: 'd', rule: 'yellow' }] };
        const p = puzzle(t, { 'n:a': 2, 'n:b': 4, 'n:c': 6, 'n:d': 8, 'r:yellow': 2 }, ['n:b','n:c','r:yellow'], 'mixed', 'equal-steps');
        const addition = { ...practice, band: 'B', max: 8, allowedSteps: ['2/2','4/2','6/2'] } as const;
        const v = validateNumberWeb(p, { ...addition, allowedSteps: [...addition.allowedSteps] });
        expect(v.valid, v.errors.join(', ')).toBe(true);
        expect(v.steps[0]).toEqual({ kind: 'equal-steps', target: 'r:yellow', from: 'n:a', to: 'n:d', edges: [0,1,2], depth: 1 });
        expect(validateNumberWeb(p, { ...addition, allowedSteps: ['2/2','6/2'] }).valid).toBe(false);
        expect(validateNumberWeb({ ...p, strategy: undefined }, { ...addition, allowedSteps: [...addition.allowedSteps] }).valid).toBe(false);
    });
});
