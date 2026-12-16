import catalog from '../../../public/assets/data/puzzles/number-webs.json';
import type { PuzzleRng } from '../../types/puzzles';
import { allowsWebStep as allowsStep, type NumberWebProfile as PuzzleProfile } from './NumberWebCapabilities';
import { BAND_RANGES } from '../MathSkillRules';
import { seededRandom, shuffle } from './PuzzleRandom';

export type WebMode = 'nodes' | 'rules' | 'colors' | 'connections' | 'mixed';
export type WebStrategy = 'equal-nodes' | 'equal-steps' | 'paths';
export interface WebNode { id: string; rank: number; x: number; y: number; }
export interface WebRule { id: string; factor: number; }
export interface WebEdge { from: string; to: string; rule: string; }
export interface WebTemplate { id: string; version: number; minTier: number; catalogOnly?: boolean; nodes: WebNode[]; rules: WebRule[]; edges: WebEdge[]; }
export interface NumberWebPuzzle {
    version: 1; id: string; template: WebTemplate; mode: WebMode; strategy?: WebStrategy;
    /** n/r hold numbers, e:<index> a palette index. Every arrow already has a fixed head. */
    givens: Record<string, number>; unknowns: string[]; solution: Record<string, number>;
    choices: number[];
    /** New lessons and rituals require a connected proof from irreducible clues. Older saved rounds keep their original certificate. */
    progressive?: true;
    /** A numerical clue with no location indicated on the board. */
    maximum?: number;
}
interface ArithmeticStep { kind: 'arithmetic'; target: string; left: string; right: string; sign: 1 | -1; edge?: number; path?: [number, number, number]; }
interface MaximumStep { kind: 'maximum'; target: string; edges: number[]; }
interface EqualNodesStep { kind: 'equal-nodes'; target: string; source: string; edges: [number, number]; }
interface EqualStepsStep { kind: 'equal-steps'; target: string; from: string; to: string; edges: number[]; }
interface ArrowStep { target: string; from: string; to: string; rule: string; }
export type WebDerivation = (ArithmeticStep | MaximumStep | EqualNodesStep | EqualStepsStep) & { depth: number };
export type WebColorDerivation = ArrowStep & { depth: number };
export interface WebValidation {
    valid: boolean; errors: string[]; unique: boolean; reasoningDepth: number; steps: WebDerivation[];
    colorSteps: WebColorDerivation[];
}
function freezeDeep<T>(value: T): T {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.values(value).forEach(freezeDeep); Object.freeze(value);
    }
    return value;
}
export const WEB_TEMPLATES: readonly WebTemplate[] = freezeDeep(catalog.templates as WebTemplate[]);
const limits = catalog.limits;
const deltaLimit = (p: PuzzleProfile) => p.maxDelta ?? limits.maxDeltaByTier[p.tier - 1];
const n = (id: string) => `n:${id}`, r = (id: string) => `r:${id}`;
const own = (o: object, key: string) => Object.prototype.hasOwnProperty.call(o, key);
const finiteInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const profileChecks=new WeakMap<object,boolean>();
const templateChecks=new WeakMap<object,string[]>();
const authoredTemplates=new Set(WEB_TEMPLATES);
export function validWebProfile(p: PuzzleProfile): boolean {
    const immutable=!!p&&Object.isFrozen(p)&&(!p.allowedSteps||Object.isFrozen(p.allowedSteps));
    if(immutable&&profileChecks.has(p))return profileChecks.get(p)!;
    const valid=!!p && finiteInt(p.max) && p.max >= 1 && p.max <= 100 && [1, 2, 3].includes(p.tier)
        && typeof p.subtraction === 'boolean' && typeof p.crossing === 'boolean' && typeof p.band === 'string' && /^[A-H]$/.test(p.band)
        && p.max <= BAND_RANGES[p.band].maxResult
        && (p.maxDelta === undefined || finiteInt(p.maxDelta) && p.maxDelta >= 1 && p.maxDelta <= p.max)
        && (p.allowedSteps === undefined || Array.isArray(p.allowedSteps) && p.allowedSteps.length <= 25000 && p.allowedSteps.every(x => typeof x === 'string' && /^\d+\/-?\d+$/.test(x)));
    if(immutable)profileChecks.set(p,valid);return valid;
}
const keysOf = (t: WebTemplate) => [...t.nodes.map(x => n(x.id)), ...t.rules.map(x => r(x.id))];

/** Authoring validation happens before arithmetic generation. No runtime fallback graph. */
export function validateWebTemplate(t: WebTemplate): string[] {
    if(authoredTemplates.has(t)&&templateChecks.has(t))return [...templateChecks.get(t)!];
    const errors: string[] = [];
    if (!t || !Array.isArray(t.nodes) || !Array.isArray(t.rules) || !Array.isArray(t.edges)) return ['Malformed template'];
    if (typeof t.id !== 'string' || !t.id || !finiteInt(t.version) || t.version < 1 || ![1, 2, 3].includes(t.minTier)) errors.push('Invalid template identity/tier');
    if (t.nodes.length < 2 || t.nodes.length > limits.maxNodes || !t.rules.length || t.rules.length > limits.maxRules || !t.edges.length || t.edges.length > limits.maxEdges) errors.push('Unsupported graph size');
    if (errors.length || t.nodes.some(x => !record(x)) || t.rules.some(x => !record(x)) || t.edges.some(x => !record(x))) return [...errors, 'Malformed graph entries'];
    const nodes = new Map(t.nodes.map(x => [x.id, x])), rules = new Map(t.rules.map(x => [x.id, x]));
    if (nodes.size !== t.nodes.length || rules.size !== t.rules.length) errors.push('Duplicate identifier');
    for (const node of t.nodes) if (typeof node.id !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(node.id) || !finiteInt(node.rank) || !Number.isFinite(node.x) || !Number.isFinite(node.y) || node.x < 0 || node.x > 1 || node.y < 0 || node.y > 1) errors.push('Invalid node');
    for (const rule of t.rules) if (typeof rule.id !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(rule.id) || !finiteInt(rule.factor) || !rule.factor) errors.push('Invalid rule');
    if (errors.length) return [...new Set(errors)];
    const seen = new Set<string>(), touched = new Set<string>(), usedRules = new Set<string>();
    for (const e of t.edges) {
        const from = nodes.get(e.from), to = nodes.get(e.to), rule = rules.get(e.rule);
        if (typeof e.from !== 'string' || typeof e.to !== 'string' || typeof e.rule !== 'string' || !from || !to || !rule || e.from === e.to) { errors.push('Invalid edge reference'); continue; }
        const key = `${e.from}:${e.to}:${e.rule}`;
        if (seen.has(key)) errors.push('Duplicate edge'); seen.add(key); touched.add(e.from); touched.add(e.to); usedRules.add(e.rule);
        if (to.rank - from.rank !== rule.factor) errors.push('Inconsistent template relation');
    }
    if (touched.size !== nodes.size || usedRules.size !== rules.size) errors.push('Unused node or rule');
    const reached = new Set(t.nodes.length ? [t.nodes[0].id] : []);
    for (let pass = 0; pass < t.nodes.length; pass++) for (const e of t.edges) {
        if (reached.has(e.from)) reached.add(e.to); if (reached.has(e.to)) reached.add(e.from);
    }
    if (reached.size !== nodes.size) errors.push('Disconnected graph');
    for (let i = 0; i < t.nodes.length; i++) for (let j = i + 1; j < t.nodes.length; j++) if (Math.hypot(t.nodes[i].x - t.nodes[j].x, t.nodes[i].y - t.nodes[j].y) < .18) errors.push('Overlapping node hosts');
    const result=[...new Set(errors)];if(authoredTemplates.has(t))templateChecks.set(t,result);return result;
}

/** RREF uses ONLY visible givens + edge constraints, never the stored solution or answer cards. */
function solveVisible(template: WebTemplate, edges: WebEdge[], givens: Record<string, number> = {}) {
    const keys = keysOf(template), m: number[][] = [];
    for (const e of edges) {
        const row = Array(keys.length + 1).fill(0); row[keys.indexOf(n(e.to))] = 1; row[keys.indexOf(n(e.from))] = -1; row[keys.indexOf(r(e.rule))] = -1; m.push(row);
    }
    for (const [k, value] of Object.entries(givens)) { const row = Array(keys.length + 1).fill(0); row[keys.indexOf(k)] = 1; row[keys.length] = value; m.push(row); }
    let pivotRow = 0; const pivots: number[] = [];
    for (let col = 0; col < keys.length && pivotRow < m.length; col++) {
        const candidate = m.findIndex((row, i) => i >= pivotRow && Math.abs(row[col]) > 1e-9); if (candidate < 0) continue;
        [m[pivotRow], m[candidate]] = [m[candidate], m[pivotRow]];
        const divisor = m[pivotRow][col]; m[pivotRow] = m[pivotRow].map(v => v / divisor);
        for (let i = 0; i < m.length; i++) if (i !== pivotRow) { const factor = m[i][col]; if (Math.abs(factor) > 1e-9) m[i] = m[i].map((v, j) => v - factor * m[pivotRow][j]); }
        pivots.push(col); pivotRow++;
    }
    const inconsistent = m.some(row => row.slice(0, -1).every(v => Math.abs(v) < 1e-8) && Math.abs(row.at(-1)!) > 1e-8);
    const values: Record<string, number> = {}; pivots.forEach((col, i) => { values[keys[col]] = m[i][keys.length]; });
    return { unique: !inconsistent && pivots.length === keys.length, inconsistent, values, rank: pivots.length };
}

const edgeKey = (index: number) => `e:${index}`;
function taskMode(nodes: number, rules: number, colors: number): WebMode {
    if ([nodes, rules, colors].filter(Boolean).length > 1) return 'mixed';
    return nodes ? 'nodes' : rules ? 'rules' : 'colors';
}
export function numberWebAnswerChoices(p: NumberWebPuzzle, key: string): number[] {
    if (key.startsWith('e:')) return p.template.rules.map((_, i) => i);
    return key.startsWith('n:') || key.startsWith('r:') ? p.choices : [];
}

type HiddenEdges = ReadonlySet<number>;
type Evidence = ArithmeticStep | MaximumStep | EqualNodesStep | EqualStepsStep | (ArrowStep & { kind: 'color' });
interface Inference {
    evidence: Evidence; needs: string[]; edges: number[];
}

/** Enumerate possible positive jumps by adding the same amount at each landing. */
function repeatedIncrement(start: number, end: number, length: number, profile: PuzzleProfile): number | undefined {
    for (let increment = 1; increment <= end - start; increment++) {
        let landing = start, taught = true;
        for (let i = 0; i < length; i++) {
            if (!allowsStep(profile, landing, increment)) taught = false;
            landing += increment;
        }
        // Positive increments are ordered. No larger increment can land at the endpoint.
        if (landing >= end) return landing === end && taught ? increment : undefined;
    }
    return undefined;
}

function structuralInferences(values: Record<string, number>, profile: PuzzleProfile, strategy: WebStrategy,
    visible: { edge: WebEdge; index: number }[]): Inference[] {
    const result: Inference[] = [];
    if (strategy === 'equal-nodes') {
        for (const [i, first] of visible.entries()) for (const second of visible.slice(i + 1)) {
            const a = first.edge, b = second.edge;
            if (a.rule !== b.rule) continue;
            const pair = a.from === b.from ? [a.to, b.to] : a.to === b.to ? [a.from, b.from] : [];
            if (!pair.length || pair[0] === pair[1]) continue;
            const edges: [number, number] = [first.index, second.index];
            for (const dir of [0, 1]) {
                const source = n(pair[dir]), target = n(pair[1 - dir]);
                result.push({ evidence: { kind: 'equal-nodes', target, source, edges }, needs: [source], edges });
            }
        }
    } else {
        const follow = (path: { edge: WebEdge; index: number }[], visited: Set<string>) => {
            const start = path[0].edge, last = path[path.length - 1].edge;
            if (path.length >= 2) {
                const from = n(start.from), to = n(last.to), target = r(start.rule);
                if (repeatedIncrement(values[from], values[to], path.length, profile) !== undefined) {
                    const edges = path.map(item => item.index);
                    result.push({ evidence: { kind: 'equal-steps', target, from, to, edges }, needs: [from, to], edges });
                }
            }
            if (path.length >= (strategy === 'paths' ? 5 : 3)) return;
            for (const next of visible) if (next.edge.from === last.to && next.edge.rule === start.rule && !visited.has(next.edge.to)) {
                follow([...path, next], new Set([...visited, next.edge.to]));
            }
        };
        for (const first of visible) follow([first], new Set([first.edge.from, first.edge.to]));
    }
    return result;
}

/**
 * A long arrow and two shorter arrows with the same ends express the
 * same jump. Use only visible edges, never generator ranks or multipliers.
 */
function shortcuts(edges: WebEdge[]) {
    const triples: [number, number, number][] = [];
    for (const [i, x] of edges.entries()) for (const [j, y] of edges.entries()) {
        if (x.to !== y.from) continue;
        const k = edges.findIndex(edge => edge.from === x.from && edge.to === y.to);
        if (k >= 0) triples.push([i, j, k]);
    }
    return triples;
}

// A long jump can exceed the direct operand list (e.g. 5 + 12). It may
// remain in the drawing only if smaller visible jumps prove it entirely.
function supportedEdges(edges: WebEdge[], values: Record<string, number>, profile: PuzzleProfile, strategy?: WebStrategy) {
    const ok = edges.map(e => Math.abs(values[r(e.rule)]) <= deltaLimit(profile)
        && allowsStep(profile, values[n(e.from)], values[r(e.rule)]));
    if (ok.every(Boolean)) return true;
    if (strategy !== 'paths') return false;
    const triples = shortcuts(edges);
    let changed = true;
    while (changed) {
        changed = false;
        for (const [i, j, k] of triples) {
            if (ok[k] || !ok[i] || !ok[j]) continue;
            const a = values[r(edges[i].rule)], b = values[r(edges[j].rule)];
            if (!allowsStep(profile, a, b) && !allowsStep(profile, b, a)) continue;
            ok[k] = true;
            changed = true;
        }
    }
    return ok.every(Boolean);
}

function matchingColors(template: WebTemplate, values: Record<string, number>, edge: WebEdge): number[] {
    return template.rules.flatMap((rule, color) =>
        values[n(edge.from)] + values[r(rule.id)] === values[n(edge.to)] ? [color] : []);
}
function inferences(template: WebTemplate, values: Record<string, number>, profile: PuzzleProfile, strategy?: WebStrategy,
    useColors = false, hidden?: HiddenEdges): Inference[] {
    const visible = template.edges.map((edge, index) => ({ edge, index })).filter(item => !hidden?.has(item.index));
    const rules = strategy ? structuralInferences(values, profile, strategy, visible) : [];
    if (strategy === 'paths') {
        for (const path of shortcuts(template.edges)) {
            if (path.some(i => hidden?.has(i))) continue;
            const [x, y, target] = path.map(i => r(template.edges[i].rule));
            const add = (left: string, right: string) => {
                if (!allowsStep(profile, values[left], values[right])) return;
                rules.push({ evidence: { kind: 'arithmetic', target, left, right, sign: 1, path }, needs: [left, right], edges: path });
            };
            add(x, y);
            if (x !== y) add(y, x);
        }
    }
    for (const { edge, index } of visible) {
        const a = n(edge.from), b = n(edge.to), delta = r(edge.rule);
        const add = (target: string, left: string, right: string, sign: 1 | -1) => {
            if (allowsStep(profile, values[left], sign * values[right])) {
                rules.push({ evidence: { kind: 'arithmetic', target, left, right, sign, edge: index }, needs: [left, right], edges: [index] });
            }
        };
        add(b, a, delta, 1);
        if (profile.subtraction && profile.tier >= 2) { add(a, b, delta, -1); add(delta, b, a, -1); }
    }
    if (!useColors) return rules;
    const legend = template.rules.map(rule => r(rule.id));
    template.edges.forEach((edge, index) => {
        if (hidden && !hidden.has(index)) return;
        const matches = matchingColors(template, values, edge);
        if (matches.length !== 1) return;
        const from = n(edge.from), to = n(edge.to), rule = legend[matches[0]];
        if (values[rule] > deltaLimit(profile) || !allowsStep(profile, values[from], values[rule])) return;
        // A visible match is usable immediately. Unrelated blanks in the
        // legend cannot introduce a second match (checked for uniqueness above).
        rules.push({ evidence: { kind: 'color', target: edgeKey(index), from, to, rule }, needs: [from, to, rule], edges: [] });
    });
    return rules;
}

/** A child may use only givens and results of earlier layers, including visible arrow colors. */
function derivation(unknowns: string[], rules: Inference[], hidden: HiddenEdges, strategy?: WebStrategy,
    steps?: WebDerivation[], colorSteps?: WebColorDerivation[]): number {
    const pending = new Set(unknowns);
    let usedStrategy = !strategy || strategy === 'paths';
    for (let depth = 1; pending.size; depth++) {
        const found = new Set<string>();
        for (const rule of rules) {
            const proof = rule.evidence;
            if (!pending.has(proof.target) || found.has(proof.target) || rule.needs.some(key => pending.has(key))
                || (hidden.size && rule.edges.some(i => hidden.has(i)))) continue;
            found.add(proof.target);
            if (proof.kind === strategy) usedStrategy = true;
            if (proof.kind === 'color') {
                colorSteps?.push({ target: proof.target, from: proof.from, to: proof.to, rule: proof.rule, depth });
            } else steps?.push({ ...proof, depth });
        }
        if (!found.size) return Infinity;
        // Advance the entire frontier together. Two independent starts are one
        // layer, not two sequential steps, and neither is a reason to reject.
        for (const key of found) pending.delete(key);
        if (!pending.size) return usedStrategy ? depth : Infinity;
    }
    return 0;
}

// A completed coloring gives the strongest possible system of equations.
// If it has rank k, at least (nodes + rules − k) givens are necessary even
// with every color revealed. The actual proof must still work without them.
const rankCache = new WeakMap<WebTemplate, number>();
function relationRank(template: WebTemplate): number {
    const cached = rankCache.get(template);
    if (cached !== undefined) return cached;
    const rank = solveVisible(template, template.edges).rank;
    if (authoredTemplates.has(template)) rankCache.set(template, rank);
    return rank;
}
function minimalClues(template: WebTemplate, hidden: HiddenEdges, unknowns: string[]): boolean {
    const blanks = unknowns.length, numeric = blanks - hidden.size;
    if (!unknowns.some(key => key.startsWith('n:'))) {
        // In the dedicated palette lesson visible arrows supply the values
        // being sought. The same color can occur more than once.
        return blanks >= 3 && template.edges.every((edge, i) => hidden.has(i) || unknowns.includes(r(edge.rule)));
    }
    // A dense web can have many valid cross-checks. The number of independent
    // equations determines how much may be hidden, not the number of lines.
    return numeric >= 3 && numeric === relationRank(template);
}
function enoughLayers(depth: number, unknowns: string[]): boolean {
    // Separate starting points are fine. Number webs must still use earlier answers.
    return !unknowns.some(key => key.startsWith('n:')) || depth >= 2;
}

// Positive jumps put the maximum at a sink. Do not inspect node ranks,
// the numeric key or the candidate answers when locating this clue.
function maximumSite(t: WebTemplate) {
    const sites = t.nodes.filter(node => !t.edges.some(edge => edge.from === node.id));
    return sites.length === 1 ? n(sites[0].id) : undefined;
}

export function withMaximumClue(p: NumberWebPuzzle): NumberWebPuzzle {
    const target = maximumSite(p.template);
    if (!target || !own(p.givens, target)) throw Error('A maximum exercise requires a single given sink');
    const { [target]: maximum, ...givens } = p.givens;
    return { ...p, id: p.id + '/maximum', maximum, givens, unknowns: [target, ...p.unknowns],
        choices: p.choices.includes(maximum) ? p.choices : [...p.choices, maximum] };
}

export function validateNumberWeb(p: NumberWebPuzzle, profile: PuzzleProfile, progressive = p?.progressive === true): WebValidation {
    const fail = (errors: string[]): WebValidation => ({ valid: false, errors, unique: false, reasoningDepth: Infinity, steps: [], colorSteps: [] });
    if (!p || p.version !== 1 || typeof p.id !== 'string' || !p.id || !p.template || !record(p.givens) || !record(p.solution) || !Array.isArray(p.unknowns) || !Array.isArray(p.choices) || p.unknowns.some(k => typeof k !== 'string')) return fail(['Malformed puzzle']);
    if (!validWebProfile(profile)) return fail(['Invalid learner profile']);
    if (p.strategy !== undefined && !['equal-nodes', 'equal-steps', 'paths'].includes(p.strategy)) return fail(['Unknown reasoning strategy']);
    const errors = validateWebTemplate(p.template); if (errors.length) return fail(errors);
    const numericKeys = keysOf(p.template), colorKeys = p.unknowns.filter(k => k.startsWith('e:'));
    if (colorKeys.some(k => !p.template.edges.some((_, i) => edgeKey(i) === k)) || (colorKeys.length && p.template.rules.length < 2)) return fail(['Invalid hidden color']);
    const hidden = new Set(colorKeys.map(key => Number(key.slice(2))));
    const keys = [...numericKeys, ...colorKeys], unknown = new Set(p.unknowns);
    if (!p.unknowns.length || unknown.size !== p.unknowns.length || p.unknowns.some(k => !keys.includes(k))) errors.push('Invalid unknowns');
    if (Object.keys(p.givens).some(k => !numericKeys.includes(k) || unknown.has(k)) || numericKeys.some(k => !unknown.has(k) && !own(p.givens, k))) errors.push('Missing or conflicting givens');
    if (Object.keys(p.solution).length !== keys.length || keys.some(k => !finiteInt(p.solution[k]))) errors.push('Invalid solution values');
    if (Object.entries(p.givens).some(([k, v]) => !finiteInt(v) || v !== p.solution[k])) errors.push('Given contradicts solution');
    if (errors.length) return fail([...new Set(errors)]);
    const maxKey = p.maximum === undefined ? undefined : maximumSite(p.template);
    if (p.maximum !== undefined && (!maxKey || !unknown.has(maxKey) || !finiteInt(p.maximum) || p.maximum < 1 ||
        p.maximum > profile.max || p.template.rules.some(rule => p.solution[r(rule.id)] <= 0))) return fail(['Invalid maximum clue']);
    // Placing an already given value adds one structural deduction. Keep
    // the same limits on actual calculations for the corresponding tier.
    const calculations = maxKey ? p.unknowns.filter(key => key !== maxKey) : p.unknowns;
    if (calculations.length > limits.maxUnknownsByTier[profile.tier - 1] || p.template.minTier > profile.tier) errors.push('Exceeds reasoning tier');
    const nodes = p.unknowns.filter(k => k.startsWith('n:')).length, rules = p.unknowns.filter(k => k.startsWith('r:')).length;
    if (p.mode !== taskMode(nodes, rules, colorKeys.length)) errors.push('Incorrect task mode');
    if (rules && p.strategy !== 'paths' && (profile.tier < 2 || !profile.subtraction && p.strategy !== 'equal-steps')) errors.push('Unknown operators not yet available');
    if (p.template.nodes.some(node => p.solution[n(node.id)] < 0 || p.solution[n(node.id)] > profile.max)) errors.push('Node outside numeric range');
    if ((colorKeys.length || p.strategy) && p.template.rules.some(rule => p.solution[r(rule.id)] < 0)) errors.push('Negative color value');
    if (progressive || p.strategy === 'paths') {
        const jumps = p.template.rules.map(rule => p.solution[r(rule.id)]);
        if (jumps.some(delta => delta <= 0) || new Set(jumps).size !== jumps.length) errors.push('Colors require distinct positive jumps');
    }
    if (p.strategy === 'paths') {
        const design = WEB_TEMPLATES.find(t => t.id === p.template.id && t.version === p.template.version);
        if (!design || design.edges.length !== p.template.edges.length || design.edges.some(edge =>
            !p.template.edges.some(e => e.from === edge.from && e.to === edge.to))) errors.push('Incomplete reference graph');
    }
    const visible = p.template.edges.filter((_, i) => !hidden.has(i));
    for (const edge of visible) {
        const a = p.solution[n(edge.from)], b = p.solution[n(edge.to)], delta = p.solution[r(edge.rule)];
        if (a + delta !== b) errors.push('Broken edge relation');
    }
    if (!supportedEdges(visible, p.solution, profile, p.strategy)) errors.push('Edge exceeds learner capabilities');
    if ((nodes + rules > 0 && !p.choices.length) || new Set(p.choices).size !== p.choices.length || p.choices.some(v => !finiteInt(v) || Math.abs(v) > profile.max || (v < 0 && (!profile.subtraction || colorKeys.length || p.strategy)))
        || p.unknowns.some(k => !numberWebAnswerChoices(p, k).includes(p.solution[k]))) errors.push('Invalid answer choices');
    if (errors.length) return fail([...new Set(errors)]);

    // Numeric evidence cannot use a hidden edge, its template rank, its rule factor, or the answer cards.
    const clues = maxKey ? { ...p.givens, [maxKey]: p.maximum! } : p.givens;
    const solved = solveVisible(p.template, visible, clues), steps: WebDerivation[] = [], colorSteps: WebColorDerivation[] = [];
    if (solved.inconsistent) return fail(['Inconsistent givens']);
    if (!solved.unique) return fail([colorKeys.length ? 'Numeric values are not determined by visible colored edges' : 'Ambiguous puzzle']);
    if (numericKeys.some(k => Math.abs(solved.values[k] - p.solution[k]) > 1e-7)) return fail(['Visible constraints do not yield stored solution']);
    const values = Object.fromEntries(numericKeys.map(k => [k, Math.round(solved.values[k])]));
    const recovered = progressive && hidden.size ? [...p.template.edges] : undefined;
    for (const i of hidden) {
        const edge = p.template.edges[i], matches = matchingColors(p.template, values, edge);
        if (matches.length !== 1) return fail([matches.length ? 'Ambiguous arrow color' : 'No matching arrow color']);
        if (matches[0] !== p.solution[edgeKey(i)]) return fail(['Visible constraints do not yield stored color']);
        const rule = p.template.rules[matches[0]].id;
        if (recovered) recovered[i] = { ...edge, rule };
        const delta = values[r(rule)];
        if (!allowsStep(profile, values[n(edge.from)], delta) || Math.abs(delta) > deltaLimit(profile)) return fail(['Edge exceeds learner capabilities']);
    }
    const proof = inferences(p.template, values, profile, p.strategy, hidden.size > 0, hidden);
    if (maxKey) {
        const incoming = p.template.edges.flatMap((e,i) => n(e.to) === maxKey ? [i] : []);
        proof.unshift({ evidence: { kind: 'maximum', target: maxKey, edges: incoming }, needs: [], edges: [] });
    }
    const depth = derivation(p.unknowns, proof, hidden, p.strategy, steps, colorSteps);
    if (progressive) {
        // Use the independently recovered colors, never the masked authored values.
        const colored = recovered ? { ...p.template, edges: recovered } : p.template;
        if (!minimalClues(colored, hidden, calculations)) errors.push('Redundant clues or unused arrows');
        if (!enoughLayers(depth, p.unknowns)) errors.push('Answers do not build on earlier results');
    }
    if (!Number.isFinite(depth) || depth > limits.maxReasoningDepthByTier[profile.tier - 1] + (maxKey ? 1 : 0)) errors.push('Requires unavailable inverse or multi-step reasoning');
    return { valid: !errors.length, errors, unique: true, reasoningDepth: depth, steps, colorSteps };
}

const poolCache = new Map<string, readonly NumberWebPuzzle[]>();
function masks(keys: string[], max: number): string[][] {
    const result: string[][] = []; const walk = (offset: number, picked: string[]) => { if (picked.length) result.push(picked); if (picked.length === max) return; for (let i = offset; i < keys.length; i++) walk(i + 1, [...picked, keys[i]]); };
    walk(0, []); return result;
}
export interface NumberWebFilter {
    templates?: string[];
    mode?: WebMode;
    nodeBlanks?: number[];
    ruleBlanks?: number[];
    colorBlanks?: number[];
    progressive?: boolean;
    emptyLegend?: boolean;
    strategy?: WebStrategy;
    unknownKeys?: string[];
    minDepth?: number;
    maxDepth?: number;
}
interface CandidateMask { unknowns: string[]; mode: WebMode; hidden: HiddenEdges; }
interface VariantGroup {
    template: WebTemplate;
    solution: Record<string, number>;
    prefix: string;
    masks: CandidateMask[];
    offset: number;
}
export interface NumberWebIndex {
    count: number;
    at(index: number): NumberWebPuzzle;
    indexOf(id: string): number;
    firstAssignment(templateId: string, base: number, step: number): number;
}
const assignmentPrefix = (template: WebTemplate, base: number, step: number) => `${template.id}@${template.version}/${base}/${step}/`;
const indexCache = new Map<string, NumberWebIndex>();

/** Exact variant counts without allocating a complete puzzle for every arithmetic assignment and mask. */
export function numberWebIndex(profile: PuzzleProfile, filter: NumberWebFilter = {}): NumberWebIndex {
    if (!validWebProfile(profile)) throw new Error('Invalid learner profile');
    if (filter.mode && !['nodes', 'rules', 'colors', 'mixed'].includes(filter.mode)) throw new Error('Unknown number-web mode');
    if (filter.strategy !== undefined && !['equal-nodes', 'equal-steps', 'paths'].includes(filter.strategy)) throw new Error('Unknown number-web strategy');
    for (const range of [filter.nodeBlanks, filter.ruleBlanks, filter.colorBlanks]) {
        if (range !== undefined && (!Array.isArray(range) || range.length !== 2 || !range.every(v => Number.isSafeInteger(v) && v >= 0) || range[0] > range[1])) throw new Error('Invalid number-web blank range');
    }
    const strategy = filter.strategy;
    const cacheKey = JSON.stringify([profile, filter]);
    const cached = indexCache.get(cacheKey);
    if (cached) return cached;
    profile = { ...profile };
    if (profile.allowedSteps && !Object.isFrozen(profile.allowedSteps)) profile.allowedSteps = [...profile.allowedSteps];
    if (profile.allowedSteps) Object.freeze(profile.allowedSteps);
    const groups: VariantGroup[] = [];
    let count = 0;
    const progressive = !!filter.progressive;
    const colorRange = filter.colorBlanks ?? (filter.mode === 'colors' ? [1, 1] : [0, 0]);
    const templates = WEB_TEMPLATES.filter(t => t.minTier <= profile.tier && (!t.catalogOnly || filter.templates) && (!filter.templates || filter.templates.includes(t.id)));
    for (const template of templates) {
        const errors = validateWebTemplate(template);
        if (errors.length) throw new Error(`${template.id}: ${errors.join(', ')}`);
        const limit = limits.maxUnknownsByTier[profile.tier - 1];
        if (colorRange[0] > limit || (colorRange[0] && template.rules.length < 2)) continue;
        const hideRules = strategy === 'paths' || profile.tier >= 2 && (profile.subtraction || filter.strategy === 'equal-steps');
        const hideable = keysOf(template).filter(k => k.startsWith('n:') || hideRules);
        const numericMasks = filter.mode === 'colors' ? [[]] : [[], ...masks(hideable, limit - colorRange[0])];
        const maxColors = template.rules.length >= 2 ? Math.min(colorRange[1], limit, template.edges.length) : 0;
        const colorMasks = [[], ...masks(template.edges.map((_, i) => edgeKey(i)), maxColors)].filter(keys => keys.length >= colorRange[0]);
        const edgeMasks = colorMasks.map(colors => ({ colors, hidden: new Set(colors.map(k => Number(k.slice(2)))) }));
        const candidates: CandidateMask[] = [];
        for (const numeric of numericMasks) {
            const nodes = numeric.filter(k => k.startsWith('n:')).length, rules = numeric.length - nodes;
            if (filter.emptyLegend && (rules !== template.rules.length || nodes !== template.nodes.length - 2)) continue;
            if (filter.nodeBlanks && (nodes < filter.nodeBlanks[0] || nodes > filter.nodeBlanks[1])) continue;
            if (filter.ruleBlanks && (rules < filter.ruleBlanks[0] || rules > filter.ruleBlanks[1])) continue;
            for (const { colors, hidden } of edgeMasks) {
                const blanks = numeric.length + colors.length;
                if (blanks > limit || !blanks) continue;
                const mode = taskMode(nodes, rules, colors.length);
                if (filter.mode && filter.mode !== mode) continue;
                const unknowns = [...numeric, ...colors];
                if (filter.unknownKeys && (filter.unknownKeys.length !== unknowns.length || !filter.unknownKeys.every(k => unknowns.includes(k)))) continue;
                if (progressive && !minimalClues(template, hidden, unknowns)) continue;
                candidates.push({ unknowns, mode, hidden });
            }
        }
        if (!candidates.length) continue;
        const maxDepth = Math.min(filter.maxDepth ?? Infinity, limits.maxReasoningDepthByTier[profile.tier - 1]);
        const masksByInferences = new Map<string, CandidateMask[]>();
        for (let step = 1; step <= deltaLimit(profile); step++) {
            if (template.rules.some(rule => Math.abs(rule.factor * step) > (strategy === 'paths' ? profile.max : deltaLimit(profile)))) continue;
            for (let base = 0; base <= profile.max; base++) {
                const solution: Record<string, number> = {};
                for (const node of template.nodes) solution[n(node.id)] = base + node.rank * step;
                if (Object.values(solution).some(value => value < 0 || value > profile.max)) continue;
                for (const rule of template.rules) solution[r(rule.id)] = rule.factor * step;
                if (!supportedEdges(template.edges, solution, profile, strategy)) continue;
                const rules = inferences(template, solution, profile, filter.strategy, maxColors > 0);
                const composed = strategy === 'paths' && maxColors > 0 && !supportedEdges(template.edges, solution, profile);
                const signature = (composed ? base + ':' + step + ':' : '') + rules.map(rule => [rule.evidence.target, ...rule.needs, ...rule.edges,
                    rule.evidence.kind].join('/')).join(',');
                let accepted = masksByInferences.get(signature);
                if (!accepted) {
                    // A constructive derivation from visible givens determines every unknown uniquely.
                    // Identical allowed operations on the same template admit exactly the same masks.
                    accepted = candidates.filter(mask => {
                        if (composed && mask.hidden.size && !supportedEdges(template.edges.filter((_, i) => !mask.hidden.has(i)), solution, profile, strategy)) return false;
                        const depth = derivation(mask.unknowns, rules, mask.hidden, filter.strategy);
                        if (progressive && !enoughLayers(depth, mask.unknowns)) return false;
                        return depth >= (filter.minDepth ?? 1) && depth <= maxDepth;
                    });
                    masksByInferences.set(signature, accepted);
                }
                if (accepted.length) {
                    groups.push({ template, solution, prefix: assignmentPrefix(template, base, step), masks: accepted, offset: count });
                    count += accepted.length;
                }
            }
        }
    }
    const index: NumberWebIndex = {
        count,
        at(i) {
            if (!Number.isSafeInteger(i) || i < 0 || i >= count) throw new RangeError('Variant index outside pool');
            let lo = 0, hi = groups.length;
            while (lo + 1 < hi) {
                const mid = Math.floor((lo + hi) / 2);
                if (groups[mid].offset <= i) lo = mid;
                else hi = mid;
            }
            const group = groups[lo], mask = group.masks[i - group.offset];
            const unknowns = [...mask.unknowns], solution = { ...group.solution };
            for (const index of mask.hidden) {
                const edge = group.template.edges[index];
                solution[edgeKey(index)] = group.template.rules.findIndex(rule => rule.id === edge.rule);
            }
            const choices = [...new Set(unknowns.filter(k => k.startsWith('n:') || k.startsWith('r:')).map(k => solution[k]))];
            if (choices.length && progressive) {
                // In a ritual the child sees these stones. Never hand out just
                // the exact set of missing answers on a larger board.
                const size = Math.min(profile.max + 1, Math.max(4, choices.length + 2));
                const correct = choices.slice();
                for (let gap = 1; choices.length < size && gap <= profile.max; gap++) {
                    for (const value of correct) for (const v of [value - gap, value + gap]) {
                        if (choices.length < size && v >= 0 && v <= profile.max && !choices.includes(v)) choices.push(v);
                    }
                }
            } else if (choices.length) {
                for (let v = 0; choices.length < 4 && v <= profile.max; v++) if (!choices.includes(v)) choices.push(v);
            }
            return {
                version: 1, id: group.prefix + unknowns.join(','), template: group.template, mode: mask.mode, unknowns, solution, choices,
                ...(strategy ? { strategy } : {}), ...(progressive ? { progressive: true as const } : {}),
                givens: Object.fromEntries(Object.entries(solution).filter(([k]) => !unknowns.includes(k))),
            };
        },
        // The filter already matched the requested blanks as a set. A reference
        // must not depend on the ordering of colors in the legend.
        firstAssignment(templateId, base, step) {
            return groups.find(g => g.template.id === templateId && g.prefix === assignmentPrefix(g.template, base, step))?.offset ?? -1;
        },
        indexOf(id) {
            const group = groups.find(g => id.startsWith(g.prefix));
            if (!group) return -1;
            const offset = group.masks.findIndex(mask => mask.unknowns.join(',') === id.slice(group.prefix.length));
            return offset < 0 ? -1 : group.offset + offset;
        },
    };
    if (indexCache.size >= 24) indexCache.delete(indexCache.keys().next().value!);
    indexCache.set(cacheKey, Object.freeze(index));
    return index;
}

export function numberWebPool(profile: PuzzleProfile, templateId?: string, mode?: WebMode): readonly NumberWebPuzzle[] {
    if (!validWebProfile(profile)) throw new Error('Invalid learner profile');
    const cacheKey = JSON.stringify([profile, templateId, mode]);
    const cached = poolCache.get(cacheKey);
    if (cached) return cached;
    const index = numberWebIndex(profile, { templates: templateId ? [templateId] : undefined, mode });
    const pool = freezeDeep(Array.from({ length: index.count }, (_, i) => index.at(i)));
    if (poolCache.size >= 12) poolCache.delete(poolCache.keys().next().value!);
    poolCache.set(cacheKey, pool);
    return pool;
}
export function generateNumberWeb(profile: PuzzleProfile, options: NumberWebFilter & { templateId?: string; seed?: number; rng?: PuzzleRng; avoidIds?: string[] } = {}): NumberWebPuzzle {
    const { templateId, seed, rng: source, avoidIds = [], ...filter } = options;
    const rng = source ?? (seed === undefined ? Math.random : seededRandom(seed));
    if (templateId) filter.templates = [templateId];
    else if (!filter.templates && !filter.strategy && !filter.colorBlanks && !filter.mode) {
        filter.templates = ['p3', 'p3-blue'];
        filter.strategy = 'paths';
        filter.unknownKeys = ['n:b','r:red','r:blue'];
        filter.progressive = true;
    }
    const index = numberWebIndex(profile, filter);
    if (!index.count) throw new Error('No number-web task fits this learner and requested variant');
    // Prefer the most recent exclusions. A small beginner pool can be exhausted by
    // the recent history alone; keep the just-solved webs out even in that case.
    const recent = new Set<number>();
    for (let k = avoidIds.length - 1; k >= 0 && recent.size < index.count - 1; k--) {
        const pos = index.indexOf(avoidIds[k]);
        if (pos >= 0) recent.add(pos);
    }
    const excluded = [...recent].sort((a, b) => a - b);
    const value = rng();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error('Puzzle RNG must return [0, 1)');
    let i = Math.floor(value * (index.count - excluded.length));
    for (const skip of excluded) { if (skip > i) break; i++; }
    const item = structuredClone(index.at(i));
    item.choices = shuffle(item.choices, rng);
    if (!validateNumberWeb(item, profile).valid) throw new Error('Generated number-web failed validation');
    return item;
}
export function evaluateNumberWeb(p: NumberWebPuzzle, answers: Record<string, number>): { complete: boolean; correct: boolean; badEdges: number[]; invalidKeys: string[]; wrongMaximum?: boolean } {
    if (!record(answers)) return { complete: false, correct: false, badEdges: [], invalidKeys: ['Malformed answers'] };
    const invalidKeys = Object.keys(answers).filter(k => !p.unknowns.includes(k) || !finiteInt(answers[k]) || !numberWebAnswerChoices(p, k).includes(answers[k]));
    const complete = !invalidKeys.length && p.unknowns.every(k => own(answers, k));
    const values = { ...p.givens, ...answers };
    const badEdges = p.template.edges.flatMap((e, i) => {
        const colorKey = edgeKey(i);
        const rule = p.unknowns.includes(colorKey) ? p.template.rules[answers[colorKey]]?.id : e.rule;
        const start = values[n(e.from)], end = values[n(e.to)], delta = rule === undefined ? undefined : values[r(rule)];
        return finiteInt(start) && finiteInt(end) && finiteInt(delta) && start + delta === end ? [] : [i];
    });
    const wrongMaximum = complete && p.maximum !== undefined &&
        Math.max(...p.template.nodes.map(node => values[n(node.id)])) !== p.maximum;
    return { complete, correct: complete && !badEdges.length && !wrongMaximum, badEdges, invalidKeys,
        ...(wrongMaximum ? { wrongMaximum } : {}) };
}
