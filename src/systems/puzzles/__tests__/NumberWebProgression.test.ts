import { describe, expect, it } from 'vitest';
import {
    defaultWebReview, readWebReviewDocument, validateWebProgressOverrides, webProgressExamples, WEB_PROGRESS_MODULES, WEB_PROGRESS_STAGES, isWebConstruction, validateWebCatalogPuzzle, type WebProgressExample,
} from '../NumberWebProgression';
import { evaluateNumberWeb } from '../NumberWeb';
import { allowsWebStep } from '../NumberWebCapabilities';

/** Replay the published proof using only the facts visible to a learner. */
function replayVisibleProof(e: WebProgressExample) {
    const p = e.puzzle!, known = { ...p.givens };
    if (isWebConstruction(p)) {
        const ids = p.template.nodes.map(n => n.id).sort();
        for (const [i,a] of ids.entries()) for (const b of ids.slice(i+1)) {
            let code = 0;
            for (const [color,rule] of p.template.rules.entries()) {
                if (known['n:'+a] + known['r:'+rule.id] === known['n:'+b]) code = 1+2*color;
                if (known['n:'+b] + known['r:'+rule.id] === known['n:'+a]) code = 2+2*color;
            }
            known[`c:${a}:${b}`] = code;
        }
        expect(known).toEqual(p.solution);
        return;
    }
    const steps = [...e.steps, ...e.colorSteps.map(s => ({ ...s, kind: 'color' as const }))].sort((a, b) => a.depth - b.depth);
    for (const step of steps) {
        expect(known).not.toHaveProperty(step.target);
        if (step.kind === 'maximum') {
            const sinks = p.template.nodes.filter(n => !p.template.edges.some(edge => edge.from === n.id));
            expect(sinks.map(n => 'n:' + n.id)).toEqual([step.target]);
            known[step.target] = p.maximum!;
        } else if (step.kind === 'arithmetic') {
            if (step.path) {
                const [a,b,long] = step.path.map(i => p.template.edges[i]);
                expect([a.from,a.to,b.to]).toEqual([long.from,b.from,long.to]);
                expect([step.left,step.right].sort()).toEqual(['r:' + a.rule, 'r:' + b.rule].sort());
                expect(step.target).toBe('r:' + long.rule);
                expect(step.path.some(i => p.unknowns.includes('e:' + i))).toBe(false);
            }
            expect(allowsWebStep(e.profile, known[step.left], step.sign * known[step.right])).toBe(true);
            known[step.target] = known[step.left] + step.sign * known[step.right];
        } else if (step.kind === 'equal-nodes') {
            const [a, b] = step.edges.map(i => p.template.edges[i]);
            expect(a.rule).toBe(b.rule);
            expect(a.from === b.from || a.to === b.to).toBe(true);
            expect(step.edges.some(i => p.unknowns.includes('e:' + i))).toBe(false);
            known[step.target] = known[step.source];
        } else if (step.kind === 'equal-steps') {
            const candidates: number[] = [];
            for (let jump = 1; jump <= e.profile.max; jump++) {
                let value = known[step.from], allowed = true;
                for (const _ of step.edges) { allowed &&= allowsWebStep(e.profile, value, jump); value += jump; }
                if (allowed && value === known[step.to]) candidates.push(jump);
            }
            expect(candidates).toHaveLength(1);
            known[step.target] = candidates[0];
        } else {
            const edge = p.template.edges[Number(step.target.slice(2))];
            const matching = p.template.rules.flatMap((rule,i) => {
                const start = known['n:'+edge.from], end = known['n:'+edge.to], delta = known['r:'+rule.id];
                return start + delta === end && allowsWebStep(e.profile,start,delta) ? [i] : [];
            });
            expect(matching).toHaveLength(1);
            known[step.target] = matching[0];
        }
    }
    expect(known).toEqual(p.solution);
}

describe('author progression catalog', () => {
    it('reconstructs every redesigned lesson and ritual from visible information', () => {
        const examples = webProgressExamples('A2', true, 3, 7);
        for (const e of examples) {
            const p = e.puzzle!;
            expect(e.availableNow, e.stageId).toBe(true);
            expect(validateWebCatalogPuzzle(p, e.profile).valid).toBe(true);
            replayVisibleProof(e);
        }
        expect(examples.find(e => e.stageId === 'first-step')?.depth).toBe(3);
    });

    it('replays the complete worksheet figures without leaking any color values', () => {
        const examples = webProgressExamples('E2', false, 3, 1);
        for (const [id,anchors,nodes,jumps,edges] of [
            ['first-step', [0,6], [0,3,6], [3,6], 3],
            ['small-network', [0,9], [3,9,6,0], [3,6], 5],
            ['rule-in-network', [5,13], [9,17,13,5], [4,8,12], 6],
            ['peak', [7,13], [1,7,13,19], [6,12,18], 6],
            ['several-colors', [3,7], [3,1,5,7], [2,4,6], 5],
            ['full-network', [8,20], [4,8,20,0,12,16], [4,8,12], 9],
        ] as const) {
            const e = examples.find(e => e.stageId === id)!, p = e.puzzle!;
            if (isWebConstruction(p)) throw Error(id);
            const clues = [...Object.values(p.givens), ...(p.maximum === undefined ? [] : [p.maximum])];
            expect(clues.sort((a,b) => a-b),id).toEqual(anchors);
            expect(p.template.nodes.map(n => p.solution['n:' + n.id]),id).toEqual(nodes);
            expect(p.template.rules.map(r => p.solution['r:' + r.id]),id).toEqual(jumps);
            expect(p.template.edges,id).toHaveLength(edges);
            expect(p.unknowns.filter(k=>k.startsWith('e:')),id).toHaveLength(0);
            replayVisibleProof(e);
        }
        const slant = examples.find(e=>e.stageId==='small-network')!;
        expect(slant.steps[0]).toMatchObject({ kind:'maximum', target:'n:b', depth:1 });
        expect(slant.steps[1]).toMatchObject({ kind:'equal-steps', edges:[0,1,2], depth:2 });
        const triangle = examples.find(e=>e.stageId==='rule-in-network')!;
        expect(allowsWebStep(triangle.profile,5,12)).toBe(false);
        expect(triangle.steps.find(step=>step.target==='r:green')).toMatchObject({kind:'arithmetic',path:expect.any(Array)});
        expect(examples.find(e=>e.stageId==='equal-steps')!.steps.some(step=>step.kind==='equal-steps' && step.edges.length===5)).toBe(true);
    });

    it('requires the stated maximum even when all jumps agree', () => {
        const e = webProgressExamples('C2', false, 3, 1).find(e => e.stageId === 'first-step')!;
        const p = e.puzzle!;
        if (isWebConstruction(p)) throw Error('Expected a triangle');
        expect(p.givens).toEqual({ 'n:a':0 });
        expect(p.maximum).toBe(6);
        expect(validateWebCatalogPuzzle({ ...p, maximum:5 }, e.profile).valid).toBe(false);
        expect(validateWebCatalogPuzzle({ ...p, maximum:undefined }, e.profile).valid).toBe(false);
        const wrong = evaluateNumberWeb({ ...p, choices: [0,1,2,3,4,5,6] }, { 'n:b':2, 'n:c':4, 'r:red':2, 'r:blue':4 });
        expect(wrong).toMatchObject({ complete:true, correct:false, badEdges:[], wrongMaximum:true });
    });

    it('stays inside the arithmetic profile and retains every edge even for dense webs', () => {
        for (const module of ['A1', 'A2', 'C2', 'E2'] as const) {
            for (const e of webProgressExamples(module, false, 3, 1)) {
                if (!e.puzzle || isWebConstruction(e.puzzle)) continue;
                const p = e.puzzle;
                expect(Object.values(p.givens).every(v=>v<=e.profile.max)).toBe(true);
                if (['choose-color','rungs','nodes-colors'].includes(e.stageId)) continue;
                expect(Object.keys(p.givens), e.stageId).toHaveLength(p.maximum === undefined ? 2 : 1);
                expect(Object.keys(p.givens).every(k=>k.startsWith('n:'))).toBe(true);
                const cut = structuredClone(p);
                cut.template.edges.pop();
                expect(validateWebCatalogPuzzle(cut, e.profile).valid).toBe(false);
                replayVisibleProof(e);
            }
        }
    });

    it('keeps arithmetic, proposal complexity, minimum module and child experience distinct', () => {
        const novice = webProgressExamples('A1', false, 3, 5);
        for (const id of ['backward', 'peak', 'several-colors', 'full-network']) {
            expect(novice.find(e => e.stageId === id)?.cause, id).toBe('arithmetic');
        }
        const available = webProgressExamples('A2', true, 1, 7);
        expect(available.filter(e => e.availableNow).map(e => e.stageId)).toEqual(['first-step', 'choose-color', 'small-network']);
        expect(available.at(-1)?.cause).toBe('experience');
        for (const [tier, minModule, cause] of [[1, 'A2', 'proposal-complexity'], [3, 'B1', 'module']] as const) {
            const [e] = webProgressExamples('A2', false, 3, 1, { mixed: { tier, minModule, note: '' } }, {}, {}, 'mixed');
            expect(e.cause).toBe(cause);
        }
        expect(WEB_PROGRESS_STAGES.map(s => s.order)).toEqual(Array.from({ length: WEB_PROGRESS_STAGES.length }, (_, i) => i + 1));
    });

    it('combines node, rule and color answers without direction choices and teaches patterns by addition', () => {
        const examples = webProgressExamples('A2', true, 3, 1);
        for (const shape of ['p3-color', 'p4-center']) {
            const shapes = { 'choose-color': shape };
            const [drill] = webProgressExamples('A2', true, 3, 1, {}, shapes, {}, 'choose-color');
            expect(drill.availableNow, shape).toBe(true);
            replayVisibleProof(drill);
            examples.push(drill);
            expect(webProgressExamples('A1', false, 3, 1, {}, shapes, {}, 'choose-color')[0].availableNow).toBe(false);
        }
        const combinations = new Set(examples.filter(e => !isWebConstruction(e.puzzle!)).map(e => [...new Set(e.puzzle!.unknowns.map(k => k[0]))].sort().join('')));
        expect([...combinations].sort()).toEqual(['e','en','enr','er','n','nr','r']);
        const novice = webProgressExamples('A1', false, 3, 1);
        for (const id of ['choose-color', 'small-network', 'rule-in-network', 'nodes-colors', 'mixed', 'equal-steps']) {
            const e = novice.find(e => e.stageId === id)!;
            expect(e.availableNow, id).toBe(true);
            expect(e.profile.subtraction).toBe(false);
            replayVisibleProof(e);
        }
        expect(novice.find(e => e.stageId === 'rule-in-network')!.steps.some(s => s.kind === 'arithmetic' && s.path)).toBe(true);
        expect(novice.find(e => e.stageId === 'equal-steps')!.steps.some(s => s.kind === 'equal-steps')).toBe(true);
    });

    it('keeps introductory types in Pythia and every ritual figure at four or more nodes', () => {
        const examples = webProgressExamples('A2', true, 3, 1);
        expect(WEB_PROGRESS_STAGES.filter(s => s.section === 'pythia').map(s => s.id)).toEqual(['first-step','choose-color','backward','rungs']);
        for (const s of WEB_PROGRESS_STAGES.filter(s => s.section === 'ritual')) {
            expect(examples.find(e => e.stageId === s.id)!.puzzle!.template.nodes.length, s.id).toBeGreaterThanOrEqual(4);
        }
        expect(defaultWebReview().section).toBe('ritual');
        expect(defaultWebReview().selected).toBe('rule-in-network');
        expect(readWebReviewDocument({version:1,overrides:{},review:{selected:'first-step'}}).review.section).toBe('pythia');
    });

    it('visits every variant of one type once per cycle and leaves the other examples stable', () => {
        const first = webProgressExamples('A2', false, 3, 1);
        const ids = new Set<string>();
        for (let seed = 1; seed <= first[0].count; seed++) {
            const [example] = webProgressExamples('A2', false, 3, 1, {}, {}, { 'first-step': seed }, 'first-step');
            ids.add(example.puzzle!.id);
        }
        expect(ids.size).toBe(first[0].count);
        const next = webProgressExamples('A2', false, 3, 1, {}, { 'nodes-colors': 'ladder-blue' }, { 'nodes-colors': 2 });
        expect(next.find(e => e.stageId === 'nodes-colors')?.puzzle?.template.id).toBe('ladder-blue');
        expect(next.filter(e => e.stageId !== 'nodes-colors')).toEqual(first.filter(e => e.stageId !== 'nodes-colors'));
    });

    it('validates versioned import, compatibility with existing proposals and reproduction of review settings', () => {
        const overrides = { mixed: { minModule: 'A2', tier: 3, note: 'Zkusit s dětmi' } };
        expect(validateWebProgressOverrides(overrides)).toEqual([]);
        expect(validateWebProgressOverrides({ unknown: {} })).not.toEqual([]);
        expect(readWebReviewDocument({ version: 1, overrides }).review).toEqual(defaultWebReview());
        const review = { ...defaultWebReview(), module: 'H4', selected: 'mixed', shapes: { mixed: 'p5' }, stageSeeds: { mixed: 72 } };
        expect(readWebReviewDocument(JSON.parse(JSON.stringify({ version: 1, overrides, review })))).toEqual({ overrides, review });
        for (const bad of [{ module: 'Z1' }, { experience: 4 }, { secure: 'true' }, { seed: -1 }, { selected: 'unknown' },
            { stageSeeds: { mixed: 1.5 } }, { shapes: { mixed: 'intro' } }]) {
            expect(() => readWebReviewDocument({ version: 1, overrides, review: { ...review, ...bad } })).toThrow();
        }
    });

    it.each(WEB_PROGRESS_MODULES)('generates and independently validates %s with both mastery states', (module) => {
        for (const secure of [false, true]) {
            const examples = webProgressExamples(module, secure, 3, 17);
            expect(examples).toHaveLength(WEB_PROGRESS_STAGES.length);
            for (const example of examples) {
                if (example.puzzle) expect(validateWebCatalogPuzzle(example.puzzle, example.profile).valid, module + '/' + example.stageId).toBe(true);
                else expect(example.count).toBe(0);
            }
        }
    }, 20_000);
});
