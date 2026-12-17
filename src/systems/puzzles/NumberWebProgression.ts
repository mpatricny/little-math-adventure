import progression from '../../../public/assets/data/puzzles/number-web-progression.json';
import { ALL_BANDS, ALL_SUB_ATOM_NUMBERS, type BandId, type MasteryData, type SubAtomId } from '../../types';
import { personalWebProfile } from './NumberWebSession';
import { numberWebIndex, withMaximumClue, validateNumberWeb, type NumberWebPuzzle, type WebDerivation, type WebColorDerivation, type WebMode, type NumberWebFilter } from './NumberWeb';
import { numberWebConstructionIndex, validateNumberWebConstruction, type WebConstructionPuzzle, type WebConstructedEdge } from './NumberWebConstruction';
import type { NumberWebProfile } from './NumberWebCapabilities';
export type WebProgressSection = 'pythia' | 'ritual';
export interface WebProgressStage {
    id:string; order:number; section:WebProgressSection; sectionOrder:number; name:string; description:string;
    minModule:string; tier:number; templates:string[]; mode:WebMode; nodeBlanks:number[]; ruleBlanks:number[];
    colorBlanks?:number[]; unknownKeys?:string[]; forwardOnly?:boolean;
    strategy?:NumberWebFilter['strategy']; minDepth:number; maxDepth:number; teaches:string; risk:string; seedSlot:number; yearProposal:string;
    findMaximum?: boolean;
    reference?: { base:number; step:number; module:string };
    variants?: Record<string, Partial<WebProgressStage> & {name:string}>;
    constructionPreset?:'one-missing'|'empty'; minEdges?:number; maxEdges?:number;
}
export const WEB_PROGRESS_STAGES = progression.stages as WebProgressStage[];
// Alternative tasks can require different arithmetic. Keep their tuning and notes independent.
export function stageForShape(stage: WebProgressStage, shape?: string) {
    if (shape && stage.variants && Object.hasOwn(stage.variants, shape)) {
        return { ...stage, ...stage.variants[shape], templates: [shape], tuningId: stage.id + '/' + shape };
    }
    return { ...stage, tuningId: stage.id };
}
const tuningIds = new Set(WEB_PROGRESS_STAGES.flatMap(s => [s.id, ...Object.keys(s.variants ?? {}).map(key => stageForShape(s, key).tuningId)]));
export const WEB_PYTHIA_LESSON = progression.pythiaLesson;
export const WEB_PROGRESS_MODULES = ALL_BANDS.flatMap(b=>ALL_SUB_ATOM_NUMBERS.map(n=>`${b}${n}` as SubAtomId));
export interface WebProgressOverride { minModule: SubAtomId; tier: 1|2|3; note: string; }
export type WebCatalogPuzzle = NumberWebPuzzle | WebConstructionPuzzle;
export interface WebProgressExample { stageId:string; puzzle:WebCatalogPuzzle|null; profile:NumberWebProfile; count:number; position:number; depth:number|null; steps:WebDerivation[]; colorSteps:WebColorDerivation[]; relations:WebConstructedEdge[]; availableNow:boolean; reason:string; cause:'none'|'arithmetic'|'proposal-complexity'|'experience'|'module'; }
export const isWebConstruction = (p:WebCatalogPuzzle):p is WebConstructionPuzzle => p.mode === 'connections';
export const validateWebCatalogPuzzle = (p:WebCatalogPuzzle, profile:NumberWebProfile) => isWebConstruction(p) ? validateNumberWebConstruction(p,profile) : validateNumberWeb(p,profile,true);

/** Synthetic authoring fixture, never a read or write of a real child's save. */
export function webReviewMastery(module: SubAtomId, secure=false): MasteryData {
    if (!WEB_PROGRESS_MODULES.includes(module)) throw new Error('Unknown learning module');
    const index=WEB_PROGRESS_MODULES.indexOf(module), band=module[0] as BandId;
    return { bands:Object.fromEntries(ALL_BANDS.map(b=>[b,{id:b,state:ALL_BANDS.indexOf(b)<ALL_BANDS.indexOf(band)?'mastery':b===band?'training':'locked',gateExamBestMedal:null,bandMasteryChallengeResult:null}])),
        subAtoms:Object.fromEntries(WEB_PROGRESS_MODULES.map((id,i)=>[id,{id,state:i<index||i===index&&secure?'secure':i===index?'training':'locked',successfulSolves:0,examBestMedal:null,fluencyChallengeResult:null,masteryChallengeResult:null,fightsSinceSeen:0}])),
        problemRecords:{},advancedStages:{},globalSolveSequence:0,fightCount:0,retryPool:[],slowPool:[],currentPool:[],currentPoolIndex:0,lastPoolProblems:[],lastStruggleOfferFight:0,coopAutoPromotionBases:{},selectedStartBand:'A',
        comparisonChapter:index>=2?{status:'complete'}:undefined } as unknown as MasteryData;
}
export function validateWebProgressOverrides(value: unknown): string[] {
    if (!value||typeof value!=='object'||Array.isArray(value)) return ['Invalid tuning document'];
    const errors:string[]=[];
    for (const [id,raw] of Object.entries(value)) {
        const o=raw as WebProgressOverride;
        if (!tuningIds.has(id)||!o||!WEB_PROGRESS_MODULES.includes(o.minModule)||![1,2,3].includes(o.tier)||typeof o.note!=='string'||o.note.length>4000) errors.push(`Invalid stage override: ${id}`);
    }
    return errors;
}
export interface WebReviewSettings {
    section: WebProgressSection | 'all';
    module: SubAtomId;
    secure: boolean;
    experience: 1 | 2 | 3;
    seed: number;
    selected: string;
    stageSeeds: Record<string, number>;
    shapes: Record<string, string>;
}
export const defaultWebReview = (): WebReviewSettings => ({
    section: 'ritual', module: 'E2', secure: false, experience: 3, seed: 1, selected: 'rule-in-network', stageSeeds: {}, shapes: {},
});
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const validSeed = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const stageFor = (id: string) => WEB_PROGRESS_STAGES.find(s => s.id === id);

export function readWebReviewDocument(value: unknown): { overrides: Record<string, WebProgressOverride>; review: WebReviewSettings } {
    if (!isRecord(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3) || !isRecord(value.overrides)) throw new Error('Neplatné přiřazení nebo verze souboru.');
    const input = value.review === undefined ? {} : value.review;
    if (!isRecord(input)) throw new Error('Neplatný profil návrhu.');
    const review = { ...defaultWebReview(), ...input };
    const overrides = { ...value.overrides };
    // Older review files can still point at the retired palette lesson.
    if (review.selected === 'choose-color') review.selected = 'first-step';
    for (const key of ['stageSeeds', 'shapes'] as const) {
        if (isRecord(review[key])) review[key] = Object.fromEntries(Object.entries(review[key]).filter(([id]) => id !== 'choose-color'));
    }
    for (const id of Object.keys(overrides)) if (id === 'choose-color' || id.startsWith('choose-color/')) delete overrides[id];
    if (value.version === 1) {
        // Old exports included defaults for *every* card. Preserve deliberate notes and
        // changes, but don't pin redesigned exercises to the former default tier or shape.
        const removed = new Set(['direction-intro','directions','colors-directions','nodes-directions','rules-directions',
            'nodes-colors-directions','nodes-rules-directions','rules-colors-directions','all-four',
            'chain','choose-colors','rules-colors','connect-one']);
        if (removed.has(review.selected)) review.selected = review.section === 'pythia' ? 'first-step' : 'small-network';
        if (isRecord(review.stageSeeds)) review.stageSeeds = Object.fromEntries(Object.entries(review.stageSeeds).filter(([id]) => !removed.has(id)));
        const earlierShapes: Record<string, string[]> = {
            'first-step':['intro'], branches:['fork'], backward:['intro'], 'one-color':['intro'],
            'small-network':['diamond','diamond-swapped'], 'equal-ends':['equal-ends'], 'nodes-colors':['diamond','diamond-swapped'],
            'rule-in-network':['diamond','diamond-swapped'], 'equal-steps':['equal-chain'], 'all-three':['diamond','diamond-swapped','b','d'],
            ...Object.fromEntries(['full-network','several-colors','mixed','few-anchors'].map(id=>[id,['a','b','c','d']])),
        };
        if (isRecord(review.shapes)) review.shapes = Object.fromEntries(Object.entries(review.shapes).filter(([id,shape]) =>
            !removed.has(id) && !earlierShapes[id]?.includes(shape)));
        for (const id of removed) delete overrides[id];
        for (const [id, raw] of Object.entries(overrides)) {
            if (!isRecord(raw)) continue;
            const updated = { ...raw };
            if (id === 'branches' && raw.tier === 1) updated.tier = 2;
            if (id === 'equal-steps' && raw.tier === 3) updated.tier = 2;
            if (id === 'few-anchors' && raw.minModule === 'A1') updated.minModule = 'A2';
            overrides[id] = updated;
        }
    }
    if (value.version !== 3) {
        // Old drafts used paths with missing edges. Preserve the author's
        // notes, but do not let an obsolete shape pin a new card to an empty pool.
        const retired = ['branches', 'one-color', 'equal-ends'];
        if (retired.includes(review.selected)) review.selected = review.section === 'pythia' ? 'first-step' : 'rule-in-network';
        if (isRecord(review.stageSeeds)) review.stageSeeds = Object.fromEntries(Object.entries(review.stageSeeds).filter(([id]) => !retired.includes(id)));
        const oldShapes = ['zig','zig-swapped','turn','legend-values','diamond','diamond-swapped','equal-chain','gate','gate-swapped',
            'twins','bridge','bridge-swapped','steps','six','six-alt','fan','d-trail','a-trail','a','b','construction-five','construction-six'];
        if (isRecord(review.shapes)) review.shapes = Object.fromEntries(Object.entries(review.shapes).filter(([id,shape]) =>
            !retired.includes(id) && !(stageFor(id) && oldShapes.includes(shape))));
        for (const id of retired) delete overrides[id];
        // The centered square moved up from P2. Retain the note from old full exports.
        for (const id of ['equal-steps','full-network']) {
            const old = overrides[id];
            if (isRecord(old) && old.tier === 2) overrides[id] = { ...old, tier: 3 };
        }
    }
    if (validateWebProgressOverrides(overrides).length) throw new Error('Neplatné přiřazení.');
    // Older documents retain their chosen type; infer its newly introduced section.
    if (input.section === undefined && typeof input.selected === 'string') review.section = stageFor(review.selected)?.section ?? review.section;
    if (!WEB_PROGRESS_MODULES.includes(review.module) || typeof review.secure !== 'boolean' || ![1, 2, 3].includes(review.experience)
        || !['pythia','ritual','all'].includes(review.section) || !validSeed(review.seed) || !stageFor(review.selected) || !isRecord(review.stageSeeds) || !isRecord(review.shapes)) throw new Error('Neplatný profil návrhu.');
    if (Object.entries(review.stageSeeds).some(([id, seed]) => !stageFor(id) || !validSeed(seed))) throw new Error('Neplatný výběr příkladu.');
    if (Object.entries(review.shapes).some(([id, shape]) => {
        const stage = stageFor(id);
        return !stage || typeof shape !== 'string' || !stageForShape(stage, shape).templates.includes(shape);
    })) throw new Error('Neplatný tvar sítě.');
    return { overrides: overrides as Record<string, WebProgressOverride>, review };
}

function stageIndex(stage: WebProgressStage, profile: NumberWebProfile, shape?: string) {
    if (stage.mode === 'connections') return numberWebConstructionIndex(profile, {
        templates: shape ? [shape] : stage.templates, preset: stage.constructionPreset, minEdges: stage.minEdges, maxEdges: stage.maxEdges,
    });
    return numberWebIndex(profile, {
        templates: shape ? [shape] : stage.templates, mode: stage.mode as WebMode, unknownKeys: stage.unknownKeys,
        nodeBlanks: stage.nodeBlanks, ruleBlanks: stage.ruleBlanks, minDepth: stage.minDepth, maxDepth: stage.maxDepth,
        colorBlanks: stage.colorBlanks, progressive: true, strategy: stage.strategy,
    });
}
export function webProgressExamples(module: SubAtomId, secure: boolean, experience: 1 | 2 | 3, seed: number,
    overrides: Record<string, WebProgressOverride> = {}, shapes: Record<string, string> = {}, stageSeeds: Record<string, number> = {},
    onlyStage?: string): WebProgressExample[] {
    const { review } = readWebReviewDocument({ version: 3, overrides, review: { module, secure, experience, seed, shapes, stageSeeds, selected: onlyStage ?? WEB_PROGRESS_STAGES[0].id } });
    const base = personalWebProfile(webReviewMastery(module, secure));
    if (base.allowedSteps) Object.freeze(base.allowedSteps);
    const examples: WebProgressExample[] = [];
    for (const item of WEB_PROGRESS_STAGES) {
        if (onlyStage && onlyStage !== item.id) continue;
        const stage = stageForShape(item, shapes[item.id]);
        const tuned = overrides[stage.tuningId], tier = (tuned?.tier ?? stage.tier) as 1 | 2 | 3, min = tuned?.minModule ?? stage.minModule;
        const profile = Object.freeze({ ...base, tier });
        const arithmetic = stage.forwardOnly ? Object.freeze({ ...profile, subtraction: false }) : profile;
        const pool = stageIndex(stage, arithmetic, shapes[stage.id]);
        // Advance one entry at a time so every valid assignment can be reached.
        // Use the worksheet example only when it is a member of this
        // learner's validated pool. Cycling is still exhaustive and reversible.
        const ref = stage.reference;
        const referenceIndex = ref && stage.unknownKeys && 'firstAssignment' in pool
            ? pool.firstAssignment(item.templates[0], ref.base, ref.step) : -1;
        const first = referenceIndex >= 0 ? referenceIndex : (1664525 + stage.seedSlot * 1013904223) >>> 0;
        const selectedSeed = review.stageSeeds[stage.id] ?? seed;
        const position = pool.count ? ((first % pool.count + selectedSeed % pool.count - 1 + pool.count) % pool.count) : 0;
        const itemAtPosition = pool.count ? pool.at(position) : null;
        const puzzle = itemAtPosition && stage.findMaximum && !isWebConstruction(itemAtPosition)
            ? withMaximumClue(itemAtPosition) : itemAtPosition;
        const verdict = puzzle && validateWebCatalogPuzzle(puzzle, arithmetic);
        if (verdict && !verdict.valid) throw new Error(`Invalid generated example ${puzzle!.id}: ${verdict.errors.join(', ')}`);
        let reason = 'Učivo i návrhová minima vyhovují.', cause: WebProgressExample['cause'] = 'none';
        if (!puzzle) {
            const higher = Object.freeze({ ...arithmetic, tier: 3 as const });
            const limited = tier < 3 && stageIndex(stage, higher, shapes[stage.id]).count > 0;
            cause = limited ? 'proposal-complexity' : 'arithmetic';
            reason = limited ? `Návrhová zkušenost P${tier} nepovoluje složitost tohoto typu. Zvyšte P v přiřazení typu.`
                : !profile.subtraction && (stage.id === 'backward' || (stage.ruleBlanks[0] > 0 && stage.strategy !== 'equal-steps' && stage.strategy !== 'paths'))
                    ? 'Současný validátor pro tento typ vyžaduje povolené odčítání. Dětské dopočítávání zatím nemodeluje.' : 'Pro zvolené učivo a tvar nevychází žádná platná úloha.';
        } else if (experience < tier) {
            cause = 'experience'; reason = `Učivo vyhovuje. Návrh pro tento typ předpokládá zkušenost P${tier} s pavučinami.`;
        } else if (WEB_PROGRESS_MODULES.indexOf(module) < WEB_PROGRESS_MODULES.indexOf(min as SubAtomId)) {
            cause = 'module'; reason = `Návrhové přiřazení tento typ nabízí od ${min}.`;
        }
        examples.push({ stageId: stage.id, puzzle, profile: arithmetic, count: pool.count, position, depth: verdict?.reasoningDepth ?? null,
            steps: verdict && 'steps' in verdict ? verdict.steps : [], colorSteps: verdict && 'colorSteps' in verdict ? verdict.colorSteps : [],
            relations: verdict && 'relations' in verdict ? verdict.relations : [],
            availableNow: cause === 'none', reason, cause });
    }
    return examples;
}
