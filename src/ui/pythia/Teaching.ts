import audio from '../../../public/assets/data/audio.json';
import { validateNumberWeb, type NumberWebPuzzle, type WebDerivation } from '../../systems/puzzles/NumberWeb';
import type { OwnedWeb } from '../../systems/puzzles/NumberWebSession';
import type { RitualSite } from '../../systems/puzzles/RitualNetwork';
import type { WorkshopVisit } from './WorkshopVisit';

type LineName<T> = T extends `vo.pythia.school.${infer Name}` ? Name : never;
export type SchoolLine = LineName<keyof typeof audio.assets>;
export const clip = (line: SchoolLine) => `vo.pythia.school.${line}` as const;

export interface TeachingStep {
    seconds: number;
    line?: SchoolLine;
    spot?: 'learn' | 'guide' | 'potion' | 'travel' | 'toForge';
    focus?: string;
    trace?: number[];
    reverse?: boolean;
    fill?: string;
    confirm?: boolean;
}

/** A child can enter any room action immediately, including while Pythia is talking. */
export function workshopTour(
    visit: Pick<WorkshopVisit, 'player' | 'access' | 'forgeOpen' | 'bought'> & { readonly lake?: boolean },
    sites: RitualSite[],
    manual = false,
) {
    if (visit.lake) return;
    const seen = visit.player.seenGuides ?? [];
    const available = sites.map(site => visit.access(site)).filter(s => s.known && !s.awake);
    const ready = available.some(s => s.ready);
    const pending = !seen.includes('pythia.workshop.v2') || (ready && !seen.includes('pythia.portal.v2'));
    if (!pending && !manual) return;
    const first = !seen.includes('pythia.workshop.v2') || (!pending && !ready);
    const steps: TeachingStep[] = [];
    function add(line: SchoolLine, spot?: TeachingStep['spot']) {
        steps.push({ spot, line, seconds: audio.assets[clip(line)].duration + 0.45 });
    }
    const early = !visit.forgeOpen && !ready && !available.some(s => s.crystal);
    if (first) {
        add(early && !visit.bought ? 'hello' : 'welcome');
        if (early) add('later', 'travel');
        add('book', 'learn');
        if (!visit.bought) add('bottle', 'potion');
        add('fox', 'guide');
    }
    if (ready) add('portal', 'travel');
    else {
        if (!early) add('map', 'travel');
        if (available.some(s => s.crystal)) add('mana', 'learn');
        else if (available.length && visit.forgeOpen) add('forge', 'toForge');
        add('start', 'learn');
    }
    return { steps, seen: pending ? ['pythia.workshop.v2', ...(ready ? ['pythia.portal.v2'] : [])] : [] };
}

function explain(step: WebDerivation, previous?: WebDerivation): TeachingStep {
    const fill = step.target;
    if (step.kind === 'equal-steps') return { line: 'equal', seconds: 6.5, trace: step.edges, fill };
    if (step.kind !== 'arithmetic') return { seconds: 4.5, trace: step.edges, fill };
    if (step.path) return { line: 'pair', seconds: 5.4, trace: step.path, fill };
    const trace = step.edge === undefined ? [] : [step.edge];
    if (fill.startsWith('r:')) return { line: 'inside', seconds: 6.5, focus: step.right, trace, fill };
    const repeat = previous?.kind === 'arithmetic' && previous.sign === step.sign && previous.right === step.right;
    return {
        line: repeat ? 'repeat' : step.sign === 1 ? 'forward' : 'back',
        seconds: 5.2, reverse: step.sign < 0, focus: step.right, trace, fill,
    };
}

// The spoken numbers only belong to this exact triangle. Other spreads follow the
// validated derivation, including reverse arrows and paths spanning several edges.
export function workedExample(task: NumberWebPuzzle, profile: OwnedWeb['profile']): TeachingStep[] {
    const steps: TeachingStep[] = [];
    if (task.template.id === 'p3' && task.givens['n:a'] === 1 && task.givens['r:red'] === 1) {
        steps.push(
            { line: 'one', seconds: 4.1, focus: 'n:a', trace: [0] },
            { line: 'two', seconds: 5.4, focus: 'r:red', trace: [0], fill: 'n:b' },
            { line: 'three', seconds: 4.4, trace: [1], fill: 'n:c' },
            { line: 'direct', seconds: 5.6, focus: 'n:a', trace: [2] },
            { line: 'double', seconds: 3.6, trace: [2], fill: 'r:blue' },
        );
    } else {
        if (task.template.id.startsWith('ladder')) steps.push({ line: 'grid', seconds: 4.7, focus: 'r:yellow' });
        const proof = validateNumberWeb(task, profile, true).steps;
        // A grid can have five additions. Point out the matching rule each
        // time, but let the child anticipate familiar jumps in silence.
        const spoken = new Set<SchoolLine>();
        proof.forEach((step, i) => {
            const beat = explain(step, proof[i - 1]);
            if (beat.line && spoken.has(beat.line)) {
                beat.line = beat.line === 'forward' && !spoken.has('legend') ? 'legend' : undefined;
            }
            if (beat.line) spoken.add(beat.line);
            steps.push(beat);
        });
    }
    steps.push({ seconds: 1.4, confirm: true });
    return steps;
}

/** Use scene time for the visual beat. A slow audio load may extend it, never shorten it. */
export class TeachingSequence {
    private index = -1;
    elapsed = 0;
    constructor(readonly steps: TeachingStep[]) {}
    get step() { return this.steps[this.index]; }
    advance(dt: number, visit: Pick<WorkshopVisit, 'speaking' | 'narrate' | 'preloadLine'>) {
        this.elapsed += dt;
        if (this.step && (this.elapsed < this.step.seconds || visit.speaking)) return true;
        this.index++;
        this.elapsed = 0;
        if (!this.step) return false;
        if (this.step.line) visit.narrate(this.step.line);
        const next = this.steps[this.index + 1]?.line;
        if (next) visit.preloadLine(next);
        return true;
    }

    frame(task: NumberWebPuzzle, max: number) {
        const { fill, focus, seconds, trace, reverse, confirm } = this.step ?? this.steps[0];
        const answers: Record<string, number> = {};
        for (const step of this.steps.slice(0, this.index)) {
            if (step.fill) answers[step.fill] = task.solution[step.fill];
        }
        const t = this.elapsed;
        const part = Math.min(0.999, t / (seconds - 0.8));
        const edge = trace?.[Math.floor(part * trace.length)];
        const active = focus && (!fill || t < 1.8) ? focus : fill;
        let pressed: number | undefined, preview: number | undefined;
        if (fill) {
            const value = task.solution[fill];
            const digits = max <= 10 ? [value] : [...String(value)].map(Number);
            digits.forEach((digit, i) => {
                const since = t - (seconds - 1.25 - (digits.length - i - 1) * 0.8);
                if (since < 0) return;
                if (since < 0.64) pressed = digit;
                if (since >= 0.25) answers[fill] = preview = (preview ?? 0) * 10 + digit;
            });
        }
        return { task, answers, active, trace: edge, reverse, pressed, preview, confirm };
    }
}
