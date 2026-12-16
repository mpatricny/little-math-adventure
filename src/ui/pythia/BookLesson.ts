import { demonstration } from '../../systems/puzzles/Pythia';
import {
    markNumberWebAssisted,
    setNumberWebAnswer,
    type NumberWebRound,
} from '../../systems/puzzles/NumberWebSession';
import { WEB_TEMPLATES, type NumberWebPuzzle } from '../../systems/puzzles/NumberWeb';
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
        this.entry.reset();
        this.badEdges = [];
    }
    demo() {
        this.entry.reset();
        markNumberWebAssisted(this.round, this.pupil.ownerId, this.pupil.instanceId);
        this.visit.save();
    }
    write(key: string, value: number | null) {
        setNumberWebAnswer(this.round, this.pupil.ownerId, this.pupil.instanceId, key, value);
        this.badEdges = [];
        this.visit.save();
    }
    place(key: string, value: number) {
        this.write(key, value);
        this.entry.reset();
    }
    select(key: string) {
        if (this.entry.loose !== null) this.place(key, this.entry.loose);
        else this.entry.select(key);
    }
    input(digit: number, keyboard = false) {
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
        if (this.preview === null) return;
        const value = this.entry.erase(this.preview, this.max);
        if (this.entry.target) this.write(this.entry.target, value);
    }
    submit() {
        if (!this.ready) return;
        this.entry.reset();
        const result = this.visit.submit(this.round, this.pupil.ownerId);
        if (result) this.badEdges = result.badEdges;
        return result;
    }
}
