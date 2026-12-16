import catalog from '../../../public/assets/data/puzzles/number-webs.json';
import { validWebProfile, validateWebTemplate, WEB_TEMPLATES, type WebTemplate } from './NumberWeb';
import { allowsWebStep, type NumberWebProfile } from './NumberWebCapabilities';

export type WebConstructionPreset = 'one-missing' | 'empty';
export interface WebConstructionPuzzle {
    version: 1;
    id: string;
    template: WebTemplate;
    mode: 'connections';
    preset: WebConstructionPreset;
    /** Every node value and every shared color value is visible. */
    givens: Record<string, number>;
    /** Includes all numeric givens and every unordered pair, including absent connections (0). */
    solution: Record<string, number>;
    /** All unordered pairs that are not already drawn, including pairs that must remain empty. */
    unknowns: string[];
    choices: number[];
    givenConnections: Record<string, number>;
}
export interface WebConstructionPair { key: string; a: string; b: string; }
export interface WebConstructedEdge {
    key: string; from: string; to: string; rule: string; colorIndex: number; direction: 0 | 1; code: number;
}
export interface WebConstructionFilter {
    templates?: string[];
    preset?: WebConstructionPreset;
    minEdges?: number;
    maxEdges?: number;
}
export interface WebConstructionValidation {
    valid: boolean; errors: string[]; unique: boolean;
    /** All relations can be checked independently; this is not a count of drawn edges. */
    reasoningDepth: number;
    relations: WebConstructedEdge[];
}
export interface WebConstructionEvaluation {
    complete: boolean; correct: boolean; missing: string[]; bad: string[]; invalidKeys: string[];
}
export interface WebConstructionIndex {
    count: number;
    at(index: number): WebConstructionPuzzle;
    indexOf(id: string): number;
}
export const WEB_CONSTRUCTION_LIMITS = Object.freeze({ minNodes: 3, maxNodes: 6, minEdges: 3, maxEdges: 9 });

const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const identifier = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9_-]*$/.test(value);
const pairKey = (a: string, b: string) => `c:${a}:${b}`;

/** Pairs depend only on visible node identities, never on a hidden reference graph. */
export function numberWebConstructionPairs(p: Pick<WebConstructionPuzzle, 'template'>): WebConstructionPair[] {
    const ids = p.template.nodes.map(node => node.id).sort();
    return ids.flatMap((a, i) => ids.slice(i + 1).map(b => ({ key: pairKey(a, b), a, b })));
}

/** 0 means no line; 1 + 2 * colorIndex + direction encodes a colored arrow. */
export function encodeWebConnection(p: Pick<WebConstructionPuzzle, 'template' | 'givens'>, from: string, to: string, colorIndex: number): { key: string; code: number } {
    const ids = new Set(p.template.nodes.map(node => node.id));
    if (!ids.has(from) || !ids.has(to) || from === to || !integer(colorIndex) || colorIndex < 0 || colorIndex >= p.template.rules.length) throw new Error('Invalid connection');
    const [a, b] = [from, to].sort();
    // Construction has positive jumps. The player chooses a pair and color only.
    return { key: pairKey(a, b), code: 1 + colorIndex * 2 + Number(p.givens['n:' + a] > p.givens['n:' + b]) };
}

/** Returns null for an absent line or malformed code/key. */
export function decodeWebConnection(p: Pick<WebConstructionPuzzle, 'template'>, key: string, code: number): WebConstructedEdge | null {
    if (!integer(code) || code <= 0 || code > p.template.rules.length * 2) return null;
    const pair = numberWebConstructionPairs(p).find(item => item.key === key);
    if (!pair) return null;
    const colorIndex = Math.floor((code - 1) / 2), direction = (code - 1) % 2 as 0 | 1;
    return { key, from: direction ? pair.b : pair.a, to: direction ? pair.a : pair.b,
        rule: p.template.rules[colorIndex].id, colorIndex, direction, code };
}

interface VisibleConstruction {
    errors: string[]; pairs: WebConstructionPair[]; expected: Record<string, number>; relations: WebConstructedEdge[];
}

/** No use of template.edges, rank/factor, stored solutions or answer choices here. */
function visibleConstruction(p: Pick<WebConstructionPuzzle, 'template' | 'givens'>): VisibleConstruction {
    const fail = (...errors: string[]): VisibleConstruction => ({ errors, pairs: [], expected: {}, relations: [] });
    if (!p || !p.template || !Array.isArray(p.template.nodes) || !Array.isArray(p.template.rules) || !record(p.givens)) return fail('Malformed visible construction');
    if (typeof p.template.id !== 'string' || !p.template.id || !integer(p.template.version) || p.template.version < 1 || ![1, 2, 3].includes(p.template.minTier)) return fail('Invalid construction identity or tier');
    const { nodes, rules } = p.template;
    if (nodes.length < WEB_CONSTRUCTION_LIMITS.minNodes || nodes.length > WEB_CONSTRUCTION_LIMITS.maxNodes || rules.length < 1 || rules.length > catalog.limits.maxRules) return fail('Unsupported construction size');
    if (nodes.some(node => !record(node) || !identifier(node.id) || !Number.isFinite(node.x) || !Number.isFinite(node.y) || node.x < 0 || node.x > 1 || node.y < 0 || node.y > 1)
        || rules.some(rule => !record(rule) || !identifier(rule.id))) return fail('Invalid visible node or color');
    if (new Set(nodes.map(node => node.id)).size !== nodes.length || new Set(rules.map(rule => rule.id)).size !== rules.length) return fail('Duplicate visible identifier');
    const numericKeys = [...nodes.map(node => 'n:' + node.id), ...rules.map(rule => 'r:' + rule.id)];
    if (Object.keys(p.givens).length !== numericKeys.length || numericKeys.some(key => !own(p.givens, key)) || Object.keys(p.givens).some(key => !numericKeys.includes(key))) return fail('Every numeric value must be given');
    if (nodes.some(node => !integer(p.givens['n:' + node.id]) || p.givens['n:' + node.id] < 0 || p.givens['n:' + node.id] > 100)) return fail('Invalid visible node value');
    const deltas = rules.map(rule => p.givens['r:' + rule.id]);
    if (deltas.some(delta => !integer(delta) || delta <= 0 || delta > 100)) return fail('Construction requires positive integer increments');
    if (new Set(deltas).size !== deltas.length) return fail('Ambiguous construction colors');

    const pairs = numberWebConstructionPairs(p), expected: Record<string, number> = {}, relations: WebConstructedEdge[] = [];
    for (const pair of pairs) {
        const a = p.givens['n:' + pair.a], b = p.givens['n:' + pair.b];
        let code = 0;
        for (const [i, delta] of deltas.entries()) {
            if (a + delta === b) code = 1 + 2 * i;
            else if (b + delta === a) code = 2 + 2 * i;
        }
        expected[pair.key] = code;
        if (code) relations.push(decodeWebConnection(p, pair.key, code)!);
    }
    const errors: string[] = [];
    if (relations.length < WEB_CONSTRUCTION_LIMITS.minEdges || relations.length > WEB_CONSTRUCTION_LIMITS.maxEdges) errors.push('Unsupported number of required connections');
    const reached = new Set([nodes[0].id]);
    for (let pass = 0; pass < nodes.length; pass++) for (const edge of relations) {
        if (reached.has(edge.from)) reached.add(edge.to);
        if (reached.has(edge.to)) reached.add(edge.from);
    }
    if (reached.size !== nodes.length) errors.push('Construction does not connect every node');
    return { errors, pairs, expected, relations };
}

function presetErrors(p: WebConstructionPuzzle, visible: VisibleConstruction): string[] {
    if (!record(p.givenConnections)) return ['Malformed given connections'];
    const errors: string[] = [];
    for (const [key, code] of Object.entries(p.givenConnections)) {
        if (!own(visible.expected, key) || !integer(code) || code <= 0 || code !== visible.expected[key]) errors.push('Invalid given connection');
    }
    if (p.preset === 'empty') {
        if (Object.keys(p.givenConnections).length) errors.push('Empty construction cannot contain given connections');
    } else if (p.preset === 'one-missing') {
        if (Object.keys(p.givenConnections).length !== visible.relations.length - 1) errors.push('One-missing construction must omit exactly one required connection');
    } else errors.push('Unknown construction preset');
    return errors;
}

export function validateNumberWebConstruction(p: WebConstructionPuzzle, profile: NumberWebProfile): WebConstructionValidation {
    const fail = (errors: string[]): WebConstructionValidation => ({ valid: false, errors, unique: false, reasoningDepth: Infinity, relations: [] });
    if (!p || p.version !== 1 || typeof p.id !== 'string' || !p.id || p.mode !== 'connections' || !record(p.solution) || !Array.isArray(p.unknowns) || !Array.isArray(p.choices)) return fail(['Malformed construction puzzle']);
    if (!validWebProfile(profile)) return fail(['Invalid learner profile']);
    const visible = visibleConstruction(p);
    if (visible.errors.length) return fail(visible.errors);
    const errors = presetErrors(p, visible);
    if (errors.length) return fail(errors);
    if (p.template.minTier > profile.tier) errors.push('Construction exceeds template experience');
    const unknowns = visible.pairs.map(pair => pair.key).filter(key => !own(p.givenConnections, key));
    if (p.unknowns.length !== unknowns.length || new Set(p.unknowns).size !== unknowns.length || p.unknowns.some(key => !unknowns.includes(key))) errors.push('Construction decisions must cover every undrawn pair');
    const expectedSolution = { ...p.givens, ...visible.expected };
    if (Object.keys(p.solution).length !== Object.keys(expectedSolution).length || Object.entries(expectedSolution).some(([key, value]) => !own(p.solution, key) || p.solution[key] !== value)) errors.push('Stored construction differs from visible relationships');
    if (p.choices.some(value => !integer(value) || value < 0 || value > p.template.rules.length * 2) || new Set(p.choices).size !== p.choices.length) errors.push('Invalid construction choice codes');
    const maxDelta = profile.maxDelta ?? catalog.limits.maxDeltaByTier[profile.tier - 1];
    if (p.template.nodes.some(node => p.givens['n:' + node.id] > profile.max) || p.template.rules.some(rule => p.givens['r:' + rule.id] > maxDelta)) errors.push('Construction outside numeric profile');
    if (visible.relations.some(edge => !allowsWebStep(profile, p.givens['n:' + edge.from], p.givens['r:' + edge.rule]))) errors.push('Construction requires unavailable arithmetic');
    if (visible.relations.length - Object.keys(p.givenConnections).length > catalog.limits.maxConnectionsByTier[profile.tier - 1]) errors.push('Too many connections to draw for experience');
    return { valid: !errors.length, errors: [...new Set(errors)], unique: !errors.length, reasoningDepth: 1, relations: visible.relations };
}

/** Sparse answers: an omitted pair is an absent line. Correctness is recomputed from visible data. */
export function evaluateNumberWebConstruction(p: WebConstructionPuzzle, answers: Record<string, number>): WebConstructionEvaluation {
    const fail = (invalidKeys: string[]): WebConstructionEvaluation => ({ complete: false, correct: false, missing: [], bad: [], invalidKeys });
    if (!record(answers)) return fail(['Malformed answers']);
    const visible = visibleConstruction(p);
    if (visible.errors.length || presetErrors(p, visible).length) return fail(['Malformed construction puzzle']);
    const invalidKeys = Object.keys(answers).filter(key => !own(visible.expected, key) || own(p.givenConnections, key)
        || !integer(answers[key]) || answers[key] < 0 || answers[key] > p.template.rules.length * 2);
    const missing = visible.relations.filter(edge => !own(p.givenConnections, edge.key) && (!own(answers, edge.key) || answers[edge.key] === 0)).map(edge => edge.key);
    const bad = Object.entries(answers).filter(([key, code]) => own(visible.expected, key) && code !== 0 && code !== visible.expected[key]).map(([key]) => key);
    const complete = !missing.length && !invalidKeys.length;
    return { complete, correct: complete && !bad.length, missing, bad, invalidKeys };
}

interface ConstructionGroup {
    template: WebTemplate; givens: Record<string, number>; visible: VisibleConstruction; prefix: string; offset: number;
}
const indexCache = new Map<string, WebConstructionIndex>();

/** Exact indexed variants. Template ranks/factors generate examples; they never validate an answer. */
export function numberWebConstructionIndex(profile: NumberWebProfile, filter: WebConstructionFilter = {}): WebConstructionIndex {
    if (!validWebProfile(profile)) throw new Error('Invalid learner profile');
    const preset = filter.preset ?? 'empty', min = filter.minEdges ?? WEB_CONSTRUCTION_LIMITS.minEdges, max = filter.maxEdges ?? WEB_CONSTRUCTION_LIMITS.maxEdges;
    if (!['empty', 'one-missing'].includes(preset)) throw new Error('Unknown construction preset');
    if (!integer(min) || !integer(max) || min < WEB_CONSTRUCTION_LIMITS.minEdges || max > WEB_CONSTRUCTION_LIMITS.maxEdges || min > max) throw new Error('Invalid construction edge limits');
    if (filter.templates !== undefined && (!Array.isArray(filter.templates) || filter.templates.some(id => typeof id !== 'string' || !WEB_TEMPLATES.some(t => t.id === id)))) throw new Error('Unknown construction template');
    const cacheKey = JSON.stringify([profile, filter]), cached = indexCache.get(cacheKey);
    if (cached) return cached;
    profile = { ...profile, ...(profile.allowedSteps ? { allowedSteps: [...profile.allowedSteps] } : {}) };
    if (profile.allowedSteps) Object.freeze(profile.allowedSteps);
    Object.freeze(profile);
    const maxDelta = profile.maxDelta ?? catalog.limits.maxDeltaByTier[profile.tier - 1];
    const drawingLimit = catalog.limits.maxConnectionsByTier[profile.tier - 1];
    const groups: ConstructionGroup[] = [];
    let count = 0;
    for (const template of WEB_TEMPLATES) {
        if (template.minTier > profile.tier || template.nodes.length < WEB_CONSTRUCTION_LIMITS.minNodes || template.nodes.length > WEB_CONSTRUCTION_LIMITS.maxNodes
            || template.catalogOnly && !filter.templates || filter.templates && !filter.templates.includes(template.id)) continue;
        const errors = validateWebTemplate(template);
        if (errors.length) throw new Error(`${template.id}: ${errors.join(', ')}`);
        for (let step = 1; step <= maxDelta; step++) {
            if (template.rules.some(rule => rule.factor * step <= 0 || rule.factor * step > maxDelta)) continue;
            for (let base = 0; base <= profile.max; base++) {
                const givens: Record<string, number> = {};
                for (const node of template.nodes) givens['n:' + node.id] = base + node.rank * step;
                if (Object.values(givens).some(value => value < 0 || value > profile.max)) continue;
                for (const rule of template.rules) givens['r:' + rule.id] = rule.factor * step;
                const visible = visibleConstruction({ template, givens });
                if (visible.errors.length || visible.relations.length < min || visible.relations.length > max || preset === 'empty' && visible.relations.length > drawingLimit
                    || visible.relations.some(edge => !allowsWebStep(profile, givens['n:' + edge.from], givens['r:' + edge.rule]))) continue;
                groups.push({ template, givens, visible, prefix: `${template.id}@${template.version}/${base}/${step}/construct/${preset}/`, offset: count });
                count += preset === 'one-missing' ? visible.relations.length : 1;
            }
        }
    }
    const index: WebConstructionIndex = {
        count,
        at(i) {
            if (!integer(i) || i < 0 || i >= count) throw new RangeError('Variant index outside construction pool');
            let lo = 0, hi = groups.length;
            while (lo + 1 < hi) { const mid = Math.floor((lo + hi) / 2); if (groups[mid].offset <= i) lo = mid; else hi = mid; }
            const group = groups[lo], missing = preset === 'one-missing' ? group.visible.relations[i - group.offset].key : 'all';
            const givenConnections = preset === 'one-missing' ? Object.fromEntries(group.visible.relations.filter(edge => edge.key !== missing).map(edge => [edge.key, edge.code])) : {};
            return { version: 1, id: group.prefix + missing, template: group.template, mode: 'connections', preset,
                givens: { ...group.givens }, solution: { ...group.givens, ...group.visible.expected }, givenConnections,
                unknowns: group.visible.pairs.map(pair => pair.key).filter(key => !own(givenConnections, key)),
                choices: Array.from({ length: group.template.rules.length * 2 + 1 }, (_, value) => value) };
        },
        indexOf(id) {
            const group = groups.find(item => id.startsWith(item.prefix));
            if (!group) return -1;
            const tail = id.slice(group.prefix.length);
            if (preset === 'empty') return tail === 'all' ? group.offset : -1;
            const missing = group.visible.relations.findIndex(edge => edge.key === tail);
            return missing < 0 ? -1 : group.offset + missing;
        },
    };
    if (indexCache.size >= 24) indexCache.delete(indexCache.keys().next().value!);
    indexCache.set(cacheKey, Object.freeze(index));
    return index;
}
