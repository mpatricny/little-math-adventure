import { describe, expect, it } from 'vitest';
import type { MasteryData } from '../../../types';
import type { PuzzleProfile, PuzzleProgress } from '../../../types/puzzles';
import { bandProfile } from '../PuzzleDifficulty';
import { WEB_TEMPLATES, evaluateNumberWeb, generateNumberWeb, numberWebPool, validateNumberWeb, validateWebTemplate } from '../NumberWeb';
import { createNumberWebRound, markNumberWebAssisted, personalWebProfile, recordPersonalWebFirst, setNumberWebAnswer, submitNumberWeb, validateNumberWebRound } from '../NumberWebSession';

const novice: PuzzleProfile = { band: 'A', max: 5, subtraction: false, crossing: false, tier: 1 };
const expert = bandProfile('E', 3);
const progress = (): PuzzleProgress => ({ version: 1, active: {}, results: {} });
const fresh = () => generateNumberWeb(expert, { templateId: 'a', seed: 7 });
const solve = (round: ReturnType<typeof createNumberWebRound>, id: string) => {
    const o = round.owners[id];
    for (const k of o.puzzle.unknowns) setNumberWebAnswer(round, id, o.instanceId, k, o.puzzle.solution[k]);
    return submitNumberWeb(round, id, o.instanceId);
};

describe('number-web authoring and capability contract', () => {
    it('starts with a whole triangle and can avoid the demonstration example', () => {
        const demoId = generateNumberWeb(novice, { seed: 1 }).id;
        for (let seed = 0; seed < 30; seed++) {
            const p = generateNumberWeb(novice, { seed, avoidIds: [demoId] });
            expect(p.unknowns).toHaveLength(3); expect(p.id).not.toBe(demoId);
            expect(Object.keys(p.givens)).toEqual(['n:a', 'n:c']);
            expect(p.template.edges).toHaveLength(3);
            expect(validateNumberWeb(p, novice).reasoningDepth).toBe(2);
        }
        expect(generateNumberWeb(novice, { templateId: 'p4', progressive: true, strategy: 'paths', emptyLegend: true }).template.id).toBe('p4');
    });
    it('validates all authored shapes and rejects broken references, inconsistent colors and overlapping hosts', () => {
        for (const template of WEB_TEMPLATES) expect(validateWebTemplate(template)).toEqual([]);
        for (const mutate of [
            (t: any) => { t.edges[0].to = 'missing'; },
            (t: any) => { t.rules[0].factor = 7; },
            (t: any) => { t.nodes[1].x = t.nodes[0].x; t.nodes[1].y = t.nodes[0].y; },
            (t: any) => { t.rules.push({ id: 'unused', factor: 1 }); },
        ]) { const t = structuredClone(WEB_TEMPLATES[1]); mutate(t); expect(validateWebTemplate(t).length).toBeGreaterThan(0); }
    });

    it('every generated task fits its own arithmetic domain, has a legal derivation and checks all edges', () => {
        let count = 0;
        for (const band of ['A', 'B', 'C', 'D', 'E'] as const) for (const tier of [1, 2, 3] as const) {
            const profile = bandProfile(band, tier), pool = numberWebPool(profile);
            expect(pool.length).toBeGreaterThan(0);
            for (const p of pool) {
                const verdict = validateNumberWeb(p, profile);
                expect(verdict.valid, `${p.id}: ${verdict.errors}`).toBe(true);
                expect(Number.isFinite(verdict.reasoningDepth)).toBe(true);
                const answer = Object.fromEntries(p.unknowns.map(k => [k, p.solution[k]]));
                expect(evaluateNumberWeb(p, answer).correct).toBe(true);
                count++;
            }
        }
        expect(count).toBeGreaterThan(10000);
    }, 60000);

    it('supports all reference topologies and nodes, shared colored rules, and mixed blanks', () => {
        for (const template of WEB_TEMPLATES) for (const mode of ['nodes', 'rules', 'mixed'] as const) {
            // A two-node introduction cannot hide both one node and its sole rule unambiguously.
            if (template.id === 'intro' && mode === 'mixed') continue;
            const pool = numberWebPool(expert, template.id, mode);
            expect(pool.length, `${template.id}/${mode}`).toBeGreaterThan(0);
        }
        const five = numberWebPool(expert, 'a', 'nodes').find(p => p.unknowns.length === 5 && p.givens['n:c'] === 8);
        expect(five).toBeDefined();
        expect(validateNumberWeb(five!, expert).unique).toBe(true);
    }, 30000);

    it('does not license inverse operations through higher puzzle tier', () => {
        for (const tier of [1, 2, 3] as const) {
            const p = { ...novice, tier };
            expect(numberWebPool(p, 'intro').every(x => x.unknowns.join() === 'n:b')).toBe(true);
        }
        const inverse = generateNumberWeb(expert, { templateId: 'intro', mode: 'rules', seed: 1 });
        expect(validateNumberWeb(inverse, { ...expert, subtraction: false }).valid).toBe(false);
    });

    it('validates the actual inverse step, not just the forward edge', () => {
        const p = generateNumberWeb(expert, { templateId: 'intro', mode: 'rules' });
        p.solution = { 'n:a': 11, 'n:b': 12, 'r:yellow': 1 };
        p.givens = { 'n:a': 11, 'n:b': 12 }; p.unknowns = ['r:yellow']; p.choices = [0, 1, 2, 3];
        expect(validateNumberWeb(p, bandProfile('D', 2)).valid).toBe(false);
        expect(validateNumberWeb(p, expert).valid).toBe(false); // E2 has only a single-digit subtrahend.
        p.solution = { 'n:a': 6, 'n:b': 13, 'r:yellow': 7 }; p.givens = { 'n:a': 6, 'n:b': 13 }; p.choices = [6, 7, 8, 9];
        expect(validateNumberWeb(p, expert).valid).toBe(true);
    });

    it('derives subtraction permission from this player and this numeric band', () => {
        const mastery = { bands: { A: { state: 'mastery' }, D: { state: 'training' } }, subAtoms: { A2: { state: 'mastery' }, D2: { state: 'locked' } } } as unknown as MasteryData;
        expect(personalWebProfile(mastery).subtraction).toBe(false);
        mastery.subAtoms.D2.state = 'training';
        expect(personalWebProfile(mastery).subtraction).toBe(true);
        expect(personalWebProfile(mastery, { ...progress(), results: { number_web: { tier: 3, attempts: [] } } }).tier).toBe(3);
    });

    it('respects an explicitly required earlier band without erasing later achievements', () => {
        const mastery = { requiredBand: 'A', selectedStartBand: 'A', bands: { A: { state: 'training' }, D: { state: 'training' } }, subAtoms: { A1: { state: 'training' }, D1: { state: 'training' }, D2: { state: 'training' } } } as unknown as MasteryData;
        const snapshot = structuredClone(mastery), profile = personalWebProfile(mastery);
        expect(profile.band).toBe('A'); expect(profile.max).toBe(5);
        expect(profile.allowedSteps).not.toContain('18/1');
        expect(generateNumberWeb(profile).template).toBeDefined();
        expect(mastery).toEqual(snapshot);
    });

    it('uses known advanced families without unlocking future stages or mutating the scheduler', () => {
        const mastery = { bands: { E: { state: 'mastery' }, F: { state: 'training' } },
            subAtoms: { E1: { state: 'mastery' }, E2: { state: 'mastery' }, F1: { state: 'secure' }, F2: { state: 'training' } },
            problemRecords: {}, advancedStages: { F2: { current: 0, stages: {} } } } as unknown as MasteryData;
        const snapshot = structuredClone(mastery), profile = personalWebProfile(mastery);
        expect(profile.band).toBe('F'); expect(profile.max).toBe(100);
        expect(profile.allowedSteps).toContain('30/10');
        expect(profile.allowedSteps).not.toContain('25/5');
        expect(numberWebPool(profile, 'intro').some(p => p.solution['r:yellow'] === 10 && p.solution['n:b'] > 20)).toBe(true);
        expect(mastery).toEqual(snapshot);
    });

    it('rejects ambiguity even when stored solution and answer choices suggest one answer', () => {
        const p = fresh();
        p.unknowns = p.template.nodes.map(n => `n:${n.id}`); p.mode = 'nodes';
        p.givens = Object.fromEntries(Object.entries(p.solution).filter(([k]) => k.startsWith('r:')));
        p.choices = [...new Set(p.unknowns.map(k => p.solution[k]))];
        expect(validateNumberWeb(p, expert).errors).toContain('Ambiguous puzzle');
    });

    it('cannot smuggle a contradictory solution or injected fixed answer through evaluation', () => {
        const p = fresh(); p.solution[p.unknowns[0]] += 1;
        expect(validateNumberWeb(p, expert).valid).toBe(false);
        const q = fresh(); const answers = Object.fromEntries(q.unknowns.map(k => [k, q.solution[k]]));
        answers[Object.keys(q.givens)[0]] = 0;
        expect(evaluateNumberWeb(q, answers).correct).toBe(false);
    });

    it('freezes cached authoring data and returns independent seeded instances', () => {
        const pool = numberWebPool(novice);
        expect(() => { pool[0].solution['n:a'] = 999; }).toThrow();
        const a = generateNumberWeb(novice, { seed: 5 }), b = generateNumberWeb(novice, { seed: 5 });
        expect(a).toEqual(b); a.solution[a.unknowns[0]] = 999;
        expect(validateNumberWeb(b, novice).valid).toBe(true);
        expect(() => generateNumberWeb(novice, { templateId: 'missing' })).toThrow(/No number-web/);
    });

    it('reports malformed imported data without throwing or starting generation loops', () => {
        for (const field of ['nodes', 'rules', 'edges'] as const) {
            const p = fresh(); (p.template[field] as unknown[])[0] = null;
            expect(validateNumberWeb(p, expert).valid).toBe(false);
        }
        expect(validateNumberWeb(null as any, expert).valid).toBe(false);
        expect(validateNumberWeb(fresh(), null as any).valid).toBe(false);
        expect(evaluateNumberWeb(fresh(), null as any).correct).toBe(false);
        for (const value of [null, ['a'], { toString: null }]) {
            const p = fresh(); (p.template.nodes[0] as any).id = value;
            expect(validateNumberWeb(p, expert).valid).toBe(false);
            const q = fresh(); (q.solution as any)[q.unknowns[0]] = value;
            expect(validateNumberWeb(q, expert).valid).toBe(false);
        }
        for (const max of [NaN, Infinity, -1, 100000]) expect(() => generateNumberWeb({ ...novice, max })).toThrow(/profile/);
    });
});

describe('personal ritual sessions', () => {
    it('gives two learners independent tasks, drafts, mastery history and a single joint reward', () => {
        const round = createNumberWebRound('ritual-1', 'leafy-home', [{ id: 'sun', profile: novice }, { id: 'moon', profile: expert }]);
        expect(round.owners.sun.profile.max).toBe(5); expect(round.owners.moon.profile.max).toBe(20);
        const moonBefore = structuredClone(round.owners.moon);
        expect(solve(round, 'sun').ritualCompletedNow).toBe(false);
        expect(round.owners.moon).toEqual(moonBefore);
        expect(solve(round, 'moon').ritualCompletedNow).toBe(true);
        expect(solve(round, 'moon').ritualCompletedNow).toBe(false);
        expect(validateNumberWebRound(JSON.parse(JSON.stringify(round)))).toEqual([]);
    });

    it('keeps the first wrong attempt after correction; assistance and retries do not promote mastery', () => {
        const round = createNumberWebRound('ritual-2', 'home', [{ id: 'sun', profile: novice }]);
        const owner = round.owners.sun, key = owner.puzzle.unknowns[0];
        expect(submitNumberWeb(round, 'sun', owner.instanceId).accepted).toBe(false);
        setNumberWebAnswer(round, 'sun', owner.instanceId, key, owner.puzzle.choices.find(v => v !== owner.puzzle.solution[key])!);
        expect(submitNumberWeb(round, 'sun', owner.instanceId).accepted).toBe(false);
        for (const other of owner.puzzle.unknowns.slice(1)) setNumberWebAnswer(round, 'sun', owner.instanceId, other, owner.puzzle.solution[other]);
        expect(submitNumberWeb(round, 'sun', owner.instanceId)).toMatchObject({ first: true, correct: false });
        markNumberWebAssisted(round, 'sun', owner.instanceId); solve(round, 'sun');
        expect(owner.first).toEqual({ correct: false, assisted: false });
        const p = progress(); recordPersonalWebFirst({ id: 'sun', progress: p }, owner, 4500); recordPersonalWebFirst({ id: 'sun', progress: p }, owner, 4500);
        expect(p.results.number_web?.attempts).toEqual([{ firstCorrect: false, assisted: false, elapsedMs: 4500 }]);
        expect(() => recordPersonalWebFirst({ id: 'moon', progress: progress() }, owner, 4500)).toThrow(/Foreign/);
    });

    it('rejects stale/foreign events and malformed saved history without rerolling', () => {
        const round = createNumberWebRound('ritual-3', 'home', [{ id: 'sun', profile: novice }, { id: 'moon', profile: expert }]);
        const a = round.owners.sun;
        expect(() => setNumberWebAnswer(round, 'moon', a.instanceId, a.puzzle.unknowns[0], 1)).toThrow(/foreign/);
        expect(() => submitNumberWeb(round, 'sun', 'previous/sun')).toThrow(/Stale/);
        const saved = structuredClone(round); (saved.owners.sun as any).answers = null;
        expect(validateNumberWebRound(saved).length).toBeGreaterThan(0);
        const badHistory = structuredClone(round); (badHistory.owners.sun as any).first = {}; badHistory.owners.sun.submissions = 1;
        expect(validateNumberWebRound(badHistory)).toContain('Invalid attempt flags: sun');
        const impossible = structuredClone(round); solve(impossible, 'sun'); impossible.owners.sun.first!.correct = false;
        expect(validateNumberWebRound(impossible)).toContain('Invalid attempt history: sun');
        expect(validateNumberWebRound(round)).toEqual([]);
    });

    it('adapts only the puzzle family after enough independent first successes', () => {
        const p = progress();
        for (let i = 0; i < 6; i++) {
            const round = createNumberWebRound(`practice-${i}`, 'home', [{ id: 'sun', profile: novice }]); solve(round, 'sun');
            recordPersonalWebFirst({ id: 'sun', progress: p }, round.owners.sun, 3000);
        }
        expect(p.results.number_web?.tier).toBe(2);
        expect(Object.keys(p.results)).toEqual(['number_web']);
    });
});
