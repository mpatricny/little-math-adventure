import { describe, expect, it } from 'vitest';
import { WEB_TEMPLATES } from '../NumberWeb';
import {
    decodeWebConnection, encodeWebConnection, evaluateNumberWebConstruction, numberWebConstructionIndex,
    numberWebConstructionPairs, validateNumberWebConstruction, type WebConstructionPuzzle,
} from '../NumberWebConstruction';

const profile = { band: 'A', max: 5, tier: 3, subtraction: false, crossing: false } as const;
const empty = () => numberWebConstructionIndex(profile, { templates: ['diamond'], preset: 'empty' }).at(0);
const sparseSolution = (p: WebConstructionPuzzle) => Object.fromEntries(p.unknowns.filter(key => p.solution[key] !== 0).map(key => [key, p.solution[key]]));

describe('construct every valid number-web connection', () => {
    it('requires the full closure of visible relationships, including an edge absent from the source topology', () => {
        const p = empty(), v = validateNumberWebConstruction(p, profile);
        expect(p.givens).toEqual({ 'n:a': 0, 'n:b': 1, 'n:c': 2, 'n:d': 3, 'r:yellow': 1, 'r:blue': 2 });
        expect(p.template.edges).toHaveLength(4);
        expect(p.template.edges.some(e => e.from === 'b' && e.to === 'c')).toBe(false);
        expect(v.valid, v.errors.join(', ')).toBe(true);
        expect(v.relations).toHaveLength(5);
        expect(v.relations).toContainEqual({ key: 'c:b:c', from: 'b', to: 'c', rule: 'yellow', colorIndex: 0, direction: 0, code: 1 });
        expect(p.unknowns).toEqual(['c:a:b', 'c:a:c', 'c:a:d', 'c:b:c', 'c:b:d', 'c:c:d']);
        expect(p.solution['c:a:d']).toBe(0);
        expect(v.reasoningDepth).toBe(1); // Independent pair checks, not five dependent arithmetic steps.
    });

    it('orients pairs by visible values regardless of tap order and rejects loops, unknown nodes, malformed pairs and invalid colors', () => {
        const p = empty();
        expect(encodeWebConnection(p, 'c', 'a', 1)).toEqual({ key: 'c:a:c', code: 3 });
        expect(encodeWebConnection(p, 'a', 'c', 1)).toEqual(encodeWebConnection(p, 'c', 'a', 1));
        const other = numberWebConstructionIndex(profile, { templates: ['b'] }).at(0);
        for (const edge of validateNumberWebConstruction(other, profile).relations) {
            expect(encodeWebConnection(other, edge.to, edge.from, edge.colorIndex)).toEqual({ key: edge.key, code: edge.code });
        }
        expect(decodeWebConnection(p, 'c:a:c', 4)).toMatchObject({ from: 'c', to: 'a', rule: 'blue', direction: 1 });
        expect(decodeWebConnection(p, 'c:a:c', 3)).toMatchObject({ from: 'a', to: 'c', rule: 'blue', direction: 0 });
        for (const [from, to, color] of [['a', 'a', 0], ['a', 'missing', 0], ['a', 'b', -1], ['a', 'b', 2]] as const) {
            expect(() => encodeWebConnection(p, from, to, color)).toThrow();
        }
        for (const [key, code] of [['c:c:a', 3], ['c:a:a', 1], ['c:a:c', 0], ['c:a:c', 5], ['c:a:c', 1.5]] as const) expect(decodeWebConnection(p, key, code)).toBeNull();
    });

    it('requires every intended edge and rejects reversed, wrong-colored and extra edges', () => {
        const p = empty(), answers = sparseSolution(p);
        expect(evaluateNumberWebConstruction(p, {}).missing).toHaveLength(5);
        const one = evaluateNumberWebConstruction(p, { 'c:a:b': 1 });
        expect(one.correct).toBe(false); expect(one.complete).toBe(false); expect(one.missing).toHaveLength(4);
        expect(evaluateNumberWebConstruction(p, answers)).toEqual({ complete: true, correct: true, missing: [], bad: [], invalidKeys: [] });
        const reversed = evaluateNumberWebConstruction(p, { ...answers, 'c:a:b': 2 });
        expect(reversed.complete).toBe(true); expect(reversed.correct).toBe(false); expect(reversed.bad).toEqual(['c:a:b']);
        expect(evaluateNumberWebConstruction(p, { ...answers, 'c:a:b': 3 }).bad).toEqual(['c:a:b']);
        expect(evaluateNumberWebConstruction(p, { ...answers, 'c:a:d': 1 }).bad).toEqual(['c:a:d']);
        expect(evaluateNumberWebConstruction(p, { ...answers, 'c:a:b': 0 }).missing).toEqual(['c:a:b']);
        expect(evaluateNumberWebConstruction(p, { ...answers, 'c:a:d': 0 }).correct).toBe(true);
    });

    it('rejects invalid pair keys and values instead of accepting duplicate, self-loop or hidden numeric edits', () => {
        const p = empty(), answers = sparseSolution(p);
        for (const [key, value] of [['c:b:a', 2], ['c:a:a', 1], ['c:a:other', 1], ['n:a', 99], ['c:a:b', 12], ['c:a:b', NaN], ['c:a:b', 1.5]] as const) {
            const v = evaluateNumberWebConstruction(p, { ...answers, [key]: value });
            expect(v.correct).toBe(false); expect(v.invalidKeys).toContain(key);
        }
        expect(evaluateNumberWebConstruction(p, [] as unknown as Record<string, number>).correct).toBe(false);
        const duplicated = structuredClone(p); duplicated.unknowns[0] = duplicated.unknowns[1];
        expect(validateNumberWebConstruction(duplicated, profile).errors).toContain('Construction decisions must cover every undrawn pair');
    });

    it('keeps already-drawn edges immutable and counts only the one required new edge in the introductory preset', () => {
        const beginner = { ...profile, tier: 1 } as const;
        const index = numberWebConstructionIndex(beginner, { templates: ['diamond'], preset: 'one-missing' });
        expect(index.count).toBe(15);
        const p = index.at(0), v = validateNumberWebConstruction(p, beginner);
        expect(v.valid).toBe(true); expect(Object.keys(p.givenConnections)).toHaveLength(4);
        expect(p.unknowns).toHaveLength(2); // One required edge and the one pair that must remain empty.
        const answers = sparseSolution(p), key = Object.keys(p.givenConnections)[0];
        expect(Object.keys(answers)).toHaveLength(1);
        expect(evaluateNumberWebConstruction(p, answers).correct).toBe(true);
        expect(evaluateNumberWebConstruction(p, { ...answers, [key]: 0 }).invalidKeys).toContain(key);
        expect(evaluateNumberWebConstruction(p, { ...answers, [key]: p.givenConnections[key] }).invalidKeys).toContain(key);
        const modified = structuredClone(p); modified.givenConnections[key] = 0;
        expect(validateNumberWebConstruction(modified, beginner).valid).toBe(false);
        const missingTwo = structuredClone(p); delete missingTwo.givenConnections[key];
        expect(validateNumberWebConstruction(missingTwo, beginner).errors).toContain('One-missing construction must omit exactly one required connection');
    });

    it('derives validity from visible values even if hidden rank, factor, edges or stored answers are misleading', () => {
        const p = structuredClone(empty()), answers = sparseSolution(p);
        p.template.nodes.forEach(node => node.rank = 999);
        p.template.rules.forEach(rule => rule.factor = -42);
        p.template.edges = [];
        p.choices = [];
        expect(validateNumberWebConstruction(p, profile).valid).toBe(true);
        expect(evaluateNumberWebConstruction(p, answers).correct).toBe(true);
        p.solution['c:b:c'] = 0;
        expect(validateNumberWebConstruction(p, profile).errors).toContain('Stored construction differs from visible relationships');
        expect(evaluateNumberWebConstruction(p, answers).correct).toBe(true);
    });

    it('checks arithmetic on every derived connection, not just on reference-template edges', () => {
        const p = empty();
        const limited = { ...profile, allowedSteps: ['0/1', '0/2', '1/2', '2/1'] }; // Omits b→c (1+1), which is absent from template.edges.
        expect(validateNumberWebConstruction(p, limited).errors).toContain('Construction requires unavailable arithmetic');
        expect(numberWebConstructionIndex(limited, { templates: ['diamond'], preset: 'empty' }).count).toBe(0);
        expect(validateNumberWebConstruction(p, { ...profile, tier: 2 }).errors).toContain('Too many connections to draw for experience');
        expect(numberWebConstructionIndex({ ...profile, tier: 2 }, { templates: ['diamond'], preset: 'empty' }).count).toBe(0);
    });

    it('rejects ambiguous colors, nonpositive steps, missing numbers and isolated nodes', () => {
        for (const bad of [0, -1, 1, 1.5]) {
            const p = structuredClone(empty()); p.givens['r:blue'] = bad;
            expect(validateNumberWebConstruction(p, profile).valid, String(bad)).toBe(false);
        }
        const missing = structuredClone(empty()); delete missing.givens['n:b'];
        expect(validateNumberWebConstruction(missing, profile).errors).toContain('Every numeric value must be given');
        const isolated = structuredClone(empty()); isolated.givens['n:d'] = 9;
        expect(validateNumberWebConstruction(isolated, profile).errors).toContain('Construction does not connect every node');
        const repeated = structuredClone(empty()); repeated.template.nodes[1].id = 'a';
        expect(validateNumberWebConstruction(repeated, profile).errors).toContain('Duplicate visible identifier');
    });

    it('has a single complete solution among all possible colored orientations and absent-pair choices', () => {
        const p = empty(), pairs = numberWebConstructionPairs(p), choices = [0, 1, 2, 3, 4];
        const accepted: Record<string, number>[] = [];
        // Independent exhaustive search: for each pair, match the arrow code against the visible
        // equation, and require a line exactly when a legend value matches either direction.
        const visit = (i: number, draft: Record<string, number>) => {
            if (i === pairs.length) { accepted.push({ ...draft }); return; }
            const pair = pairs[i], a = p.givens['n:' + pair.a], b = p.givens['n:' + pair.b];
            const mustDraw = p.template.rules.some(rule => a + p.givens['r:' + rule.id] === b || b + p.givens['r:' + rule.id] === a);
            for (const code of choices) {
                if (!code && !mustDraw) visit(i + 1, { ...draft, [pair.key]: 0 });
                if (!code) continue;
                const delta = p.givens['r:' + p.template.rules[Math.floor((code - 1) / 2)].id];
                if (code % 2 ? a + delta === b : b + delta === a) visit(i + 1, { ...draft, [pair.key]: code });
            }
        };
        visit(0, {});
        expect(accepted).toHaveLength(1);
        expect(evaluateNumberWebConstruction(p, accepted[0]).correct).toBe(true);
        expect(Object.fromEntries(pairs.map(pair => [pair.key, p.solution[pair.key]]))).toEqual(accepted[0]);
    });

    it('enumerates exact, reproducible variants for both presets and respects closure-size filters', () => {
        const originalTemplate = JSON.stringify(WEB_TEMPLATES.find(t => t.id === 'diamond'));
        const complete = numberWebConstructionIndex(profile, { templates: ['diamond'], preset: 'empty', minEdges: 5, maxEdges: 5 });
        expect(complete.count).toBe(3);
        expect(numberWebConstructionIndex(profile, { templates: ['diamond'], preset: 'empty', minEdges: 3, maxEdges: 4 }).count).toBe(0);
        for (const preset of ['empty', 'one-missing'] as const) {
            const index = numberWebConstructionIndex(profile, { templates: ['diamond', 'diamond-swapped', 'b'], preset });
            const ids = new Set<string>();
            for (let i = 0; i < index.count; i++) {
                const p = index.at(i);
                expect(validateNumberWebConstruction(p, profile).valid, p.id).toBe(true);
                expect(evaluateNumberWebConstruction(p, sparseSolution(p)).correct, p.id).toBe(true);
                expect(index.indexOf(p.id)).toBe(i); ids.add(p.id);
            }
            expect(ids.size).toBe(index.count);
            expect(index.indexOf('not-a-task')).toBe(-1);
            expect(() => index.at(index.count)).toThrow(RangeError);
        }
        expect(JSON.stringify(WEB_TEMPLATES.find(t => t.id === 'diamond'))).toBe(originalTemplate);
        for (const filter of [{ minEdges: 4, maxEdges: 3 }, { minEdges: -1 }, { maxEdges: 10 }, { templates: ['missing'] }]) expect(() => numberWebConstructionIndex(profile, filter)).toThrow();
    });

    it('supports the larger five/seven and six/eight node/connection compositions within the existing P3 limit', () => {
        for (const [template, nodes, edges] of [['construction-five', 5, 7], ['construction-six', 6, 8]] as const) {
            const index = numberWebConstructionIndex(profile, { templates: [template], preset: 'empty' });
            expect(index.count, template).toBeGreaterThan(0);
            for (let i = 0; i < index.count; i++) {
                const p = index.at(i), v = validateNumberWebConstruction(p, profile);
                expect(p.template.nodes).toHaveLength(nodes);
                expect(v.valid, p.id + ': ' + v.errors.join(', ')).toBe(true);
                expect(v.relations).toHaveLength(edges);
                expect(p.unknowns).toHaveLength(nodes * (nodes - 1) / 2);
                const answers = sparseSolution(p);
                expect(Object.keys(answers)).toHaveLength(edges);
                expect(evaluateNumberWebConstruction(p, answers).correct).toBe(true);
                delete answers[Object.keys(answers)[0]];
                expect(evaluateNumberWebConstruction(p, answers).correct).toBe(false);
            }
            expect(numberWebConstructionIndex({ ...profile, tier: 2 }, { templates: [template], preset: 'empty' }).count).toBe(0);
        }
    });
});
