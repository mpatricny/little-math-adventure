import { describe, expect, it } from 'vitest';
import { arenaImpactPose, type ArenaImpact } from '../../ui/ArenaAtmosphereModel';
const event = (damage: number, blocked: number): ArenaImpact => ({id:'hit',x:640,y:520,damage,blocked});

describe('arena impact feedback', () => {
    it('never signals damage for a miss or a fully ineffective attack', () => {
        for (const t of [0,.03,.06,.12,.3,.48]) expect(arenaImpactPose(event(0,0),t).power).toBe(0);
    });
    it('uses one smooth bounded pulse and returns to idle', () => {
        const samples=Array.from({length:61},(_,i)=>arenaImpactPose(event(2,0),i*.01).power);
        expect(samples[0]).toBe(0);expect(samples[6]).toBe(1);expect(samples[49]).toBe(0);
        for(let i=1;i<samples.length;i++) {
            expect(samples[i]).toBeGreaterThanOrEqual(0);expect(samples[i]).toBeLessThanOrEqual(1);
            if(i<=6)expect(samples[i]).toBeGreaterThanOrEqual(samples[i-1]);
            else expect(samples[i]).toBeLessThanOrEqual(samples[i-1]);
        }
    });
    it('keeps damage orange and a successful full block white', () => {
        for(const t of [.03,.06,.2,.4]) {
            expect(arenaImpactPose(event(2,0),t).color).toEqual([1,.42,.035]);
            expect(arenaImpactPose(event(0,2),t).color).toEqual([1,1,1]);
        }
    });
    it('a partial block changes colour inside the same decaying envelope', () => {
        expect(arenaImpactPose(event(1,2),.06)).toEqual({power:1,color:[1,1,1]});
        expect(arenaImpactPose(event(1,2),.28).color).toEqual([1,.42,.035]);
        for(const t of [.06,.12,.2,.3,.4])expect(arenaImpactPose(event(1,2),t).power).toBe(arenaImpactPose(event(3,0),t).power);
    });
});
