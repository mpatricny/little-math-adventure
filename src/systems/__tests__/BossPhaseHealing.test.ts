import { describe, expect, it } from 'vitest';
import { phaseHealth } from '../BossPhaseHealing';

describe('boss phase recovery', () => {
    it('uses the maximum of each living hero independently through consecutive phases', () => {
        const maxima = [55, 24];
        const heal = (hp: number[], percent: number) => hp.map((v, i) => phaseHealth(v, maxima[i], percent));
        const afterFirst = heal([32, 8], 30);
        expect(afterFirst).toEqual([48, 15]);
        expect(heal(afterFirst, 15)).toEqual([55, 18]);
    });

    it('never revives a fallen partner or takes away health', () => {
        expect(phaseHealth(0, 40, 30)).toBe(0);
        expect(phaseHealth(11, 40, 0)).toBe(11);
        expect(phaseHealth(40, 40, 30)).toBe(40);
        expect(phaseHealth(42, 40, 30)).toBe(42);
    });
});
