import { demonstration } from '../../systems/puzzles/Pythia';
import {
    markNumberWebAssisted,
    setNumberWebAnswer,
    type NumberWebRound,
} from '../../systems/puzzles/NumberWebSession';
import { validateNumberWeb, WEB_TEMPLATES, type NumberWebPuzzle } from '../../systems/puzzles/NumberWeb';
import { TeachingSequence, workedExample, type SchoolLine } from './Teaching';
import type { WorkshopVisit } from './WorkshopVisit';
import { NumberEntry } from './number-pad';

/** Printed motif on the closed lesson. Looking at the desk must not open a
 * question, freeze a child's ability band, or change the save. */
export const coverWeb = {
    template: WEB_TEMPLATES.find((t) => t.id === 'p3')!,
    givens: { 'n:a': 1, 'r:red': 1 },
    unknowns: ['n:b', 'n:c', 'r:blue'],
};

export class BookLesson {
    readonly entry = new NumberEntry();
    round!: NumberWebRound;
    demoTask!: NumberWebPuzzle;
    badEdges: number[] = [];
    private order: string[] = [];
    private idle = 0;
    private hints = new Set<SchoolLine>();
    constructor(private visit: WorkshopVisit) {
        this.next();
    }
    get pupil() {
        return this.round.owners[this.visit.readers[0].id];
    }
    get max() {
        return this.pupil.profile.max;
    }
    get puzzle() {
        return this.pupil.puzzle;
    }
    get answers() {
        return this.pupil.answers;
    }
    get preview() {
        return this.entry.target ? (this.answers[this.entry.target] ?? null) : this.entry.loose;
    }
    get ready() {
        return (
            !this.pupil.completed &&
            this.entry.loose === null &&
            this.puzzle.unknowns.every((k) => Object.hasOwn(this.answers, k))
        );
    }
    next() {
        this.round = this.visit.open()!;
        this.visit.save();
        this.demoTask = demonstration({ id: this.pupil.ownerId, profile: this.pupil.profile }, this.puzzle);
        this.order = this.puzzle.template.id === 'p3' ? this.puzzle.unknowns
            : validateNumberWeb(this.puzzle, this.pupil.profile, true).steps.map(step => step.target);
        this.hints.clear();
        this.idle = 0;
        this.entry.reset();
        this.badEdges = [];
    }
    get automaticDemo() {
        const study = this.round.study;
        return study?.phase === 'guided' && !study.shown && !Object.keys(this.answers).length;
    }
    private assisted() {
        if (this.pupil.assisted || this.pupil.first) return;
        markNumberWebAssisted(this.round, this.pupil.ownerId, this.pupil.instanceId);
        this.visit.save();
    }
    demo() {
        this.entry.reset();
        this.assisted();
        return new TeachingSequence(workedExample(this.demoTask, this.pupil.profile));
    }
    private hint(line: SchoolLine) {
        if (this.hints.has(line)) return;
        this.hints.add(line);
        this.visit.narrate(line, () => this.assisted());
    }
    beginPractice() {
        this.visit.focus(this.round, this.pupil.ownerId);
        this.idle = 0;
        const study = this.round.study;
        if (!study || study.shown) return;
        study.shown = true;
        this.visit.save();
        if (study.phase === 'guided') {
            this.hint(this.puzzle.template.id === 'p3' && this.puzzle.givens['n:a'] === 2 ? 'turn' : 'solve');
        } else if (study.phase === 'variation' && this.puzzle.givens['r:red'] === 2) this.hint('changed');
    }
    get pointer() {
        if (this.round.study?.phase !== 'guided' || this.badEdges.length || this.entry.target || this.entry.loose !== null) return;
        return this.order.find(key => this.answers[key] === undefined);
    }
    wait(dt: number) {
        if (this.round.study?.phase !== 'guided' || this.ready || this.badEdges.length) return;
        this.idle += dt;
        if (this.idle < 6 || this.visit.speaking) return;
        this.idle = 0;
        const key = this.entry.target ?? this.pointer;
        if (!key || this.answers[key] !== undefined) return;
        if (key === 'r:blue' && this.puzzle.template.id === 'p3') this.hint('blue');
        else if (key === 'r:red' && this.puzzle.template.id === 'p4') this.hint('middle');
        else if (!this.entry.target && !this.hints.has('tap')) this.hint('tap');
        else if (key.startsWith('n:')) this.hint('legend');
    }
    touch() {
        this.idle = 0;
        this.visit.silence();
    }
    write(key: string, value: number | null) {
        this.touch();
        setNumberWebAnswer(this.round, this.pupil.ownerId, this.pupil.instanceId, key, value);
        this.badEdges = [];
        this.visit.save();
    }
    place(key: string, value: number) {
        this.write(key, value);
        this.entry.reset();
    }
    select(key: string) {
        this.touch();
        if (this.entry.loose !== null) this.place(key, this.entry.loose);
        else this.entry.select(key);
    }
    input(digit: number, keyboard = false) {
        this.touch();
        if (!keyboard && this.max <= 10 && this.entry.loose === digit) {
            this.entry.reset();
            return true;
        }
        const value = this.entry.input(digit, this.max, keyboard);
        if (value === null) return false;
        if (this.entry.target) {
            this.write(this.entry.target, value);
            if (this.max <= 10 && !(keyboard && this.max === 10 && digit === 1)) this.entry.reset();
        }
        return true;
    }
    erase() {
        this.touch();
        if (this.preview === null) return;
        const value = this.entry.erase(this.preview, this.max);
        if (this.entry.target) this.write(this.entry.target, value);
    }
    submit() {
        if (!this.ready) return;
        this.touch();
        this.entry.reset();
        const result = this.visit.submit(this.round, this.pupil.ownerId);
        if (result) this.badEdges = result.badEdges;
        if (this.round.study && this.badEdges.length) {
            this.hint(this.puzzle.template.id === 'p3' && this.badEdges.length === 1 && this.badEdges[0] === 2
                && !this.hints.has('blue') ? 'blue' : 'check');
        }
        return result;
    }
}
