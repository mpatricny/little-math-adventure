import { describe, expect, it } from 'vitest';
import { generateNumberWeb } from '../NumberWeb';
import { createNumberWebRound, validateNumberWebRound } from '../NumberWebSession';
import { webReviewMastery } from '../NumberWebProgression';
import { personalWebProfile } from '../NumberWebSession';

describe('Pythia and ritual separation', () => {
    it('starts fresh novice rituals with a full figure with dependent answers and the learner’s own arithmetic', () => {
        const profile = personalWebProfile(webReviewMastery('A1'));
        for (let seed = 0; seed < 20; seed++) {
            const round = createNumberWebRound(`first-${seed}`, 'leafy-home', [{ id: 'sun', profile }], { seed });
            const p = round.owners.sun.puzzle;
            expect(p.template.nodes.length).toBeGreaterThanOrEqual(4);
            expect(p.template.edges).toHaveLength(5);
            expect(p.unknowns).toHaveLength(p.template.nodes.length - 2 + p.template.rules.length);
            expect(Object.keys(p.givens)).toHaveLength(2);
            expect(Object.keys(p.givens).filter((key) => key.startsWith('n:'))).toHaveLength(2);
            expect(p.progressive).toBe(true);
            const answers = new Set(p.unknowns.map((k) => p.solution[k]));
            expect(p.choices.filter((n) => !answers.has(n)).length).toBeGreaterThanOrEqual(2);
            expect(round.owners.sun.profile).toEqual(profile);
            expect(validateNumberWebRound(round)).toEqual([]);
        }
    });
    it('does not silently substitute a tutorial or use the partner’s harder profile', () => {
        const novice = personalWebProfile(webReviewMastery('A1'));
        const experienced = { ...personalWebProfile(webReviewMastery('E2', true)), tier: 3 as const };
        expect(() =>
            createNumberWebRound('bad', 'home', [{ id: 'sun', profile: novice }], { templateId: 'intro' }),
        ).toThrow(/Pythia/);
        const round = createNumberWebRound('coop', 'home', [
            { id: 'sun', profile: novice },
            { id: 'moon', profile: experienced },
        ]);
        expect(round.owners.sun.profile.max).toBe(5);
        expect(round.owners.moon.profile.max).toBe(20);
        expect(round.owners.sun.puzzle.template.nodes.length).toBeGreaterThanOrEqual(4);
        expect(validateNumberWebRound(round)).toEqual([]);
    });
    it('retains a valid earlier small saved round instead of silently rerolling it', () => {
        const profile = personalWebProfile(webReviewMastery('A1'));
        const round = createNumberWebRound('legacy', 'home', [{ id: 'sun', profile }]);
        round.owners.sun.puzzle = generateNumberWeb(profile, { templateId: 'intro', seed: 1 });
        const saved = structuredClone(round);
        expect(validateNumberWebRound(round)).toEqual([]);
        expect(round).toEqual(saved);
    });
});
