import { describe, expect, it } from 'vitest';
import { combatStatusLayout, usefulSpeedBonuses, type CombatStatusState, type StatusBounds } from '../CombatStatusLayout';
import type { MathProblem } from '../../../types';

const bounds=Object.fromEntries(['hero','hero-active','sword','sword-active','paw','paw-active','shield','shield-active','threat',
    'slot-empty','slot-current','slot-ok','slot-quick','slot-miss','seal','link'].map(key=>[key,{width:54,height:40,left:0,right:53,top:0,bottom:39}])) as Record<string,StatusBounds>;
const p=(source:'player'|'sword'|'pet'='player',damageMultiplier=1):MathProblem=>({id:'p',source,damageMultiplier,operand1:2,operator:'+',operand2:3,answer:5,choices:[4,5,6],showVisualHint:false,hintType:'none'});
const f=(correct=true,speedCharges=0)=>({correct,speedCharges,choiceIndex:1,blocked:0,quickBlock:false});
const state=(extra:Partial<CombatStatusState>={}):CombatStatusState=>({problems:[p(),p(),p(),p('sword',2)],feedback:[],results:[],index:0,damage:0,defense:null,...extra});

describe('combat answer sockets',()=>{
    it('keeps the entire hero batch followed by a separate inline sword and its one socket',()=>{
        const l=combatStatusLayout(state({index:2,results:[true,false],feedback:[f(true,1),f(false)],damage:2}),bounds);
        expect(l.statuses).toEqual(['quick','miss','current','empty']);expect(l.value).toBeNull();
        const sword=l.parts.find(p=>p.key==='sword')!;
        const sockets=l.parts.filter(p=>p.key.startsWith('slot-'));
        expect(sword.x).toBeGreaterThan(sockets[2].x);expect(sword.x).toBeLessThan(sockets[3].x);
        expect(l.parts.some(p=>p.key==='seal')).toBe(false);
    });
    it('adds one final numeric seal, including zero and damage greater than socket count',()=>{
        for(const [results,damage] of [[[true,true,true,true],12],[[false,false,false,false],0]] as const){
            const l=combatStatusLayout(state({results,damage,feedback:results.map(ok=>f(ok)),index:3}),bounds);
            expect(l.value).toBe(damage);expect(l.parts.filter(p=>p.key==='seal')).toHaveLength(1);
            expect(l.statuses).toHaveLength(4);
        }
    });
    it('shows lightning only for useful awarded speed damage, including legacy saved charges',()=>{
        expect(usefulSpeedBonuses(state({problems:[p()],results:[true],feedback:[f(true,3)],damage:1}))).toEqual([0]);
        expect(usefulSpeedBonuses(state({problems:[p()],results:[true],feedback:[{...f(true,3),speedDamage:1}],damage:2}))).toEqual([1]);
        const capped=combatStatusLayout(state({problems:[p()],results:[true],feedback:[{...f(),blocked:1}],defense:{power:2,incomingDamage:1}}),bounds);
        expect(capped.value).toBe(1);expect(capped.statuses).toEqual(['ok']);
    });
    it('preserves complete seal proportions and clearance around native three-digit results',()=>{
        const native={...bounds,seal:{width:46,height:47,left:0,right:45,top:0,bottom:46}};
        const common=state({problems:[p()],results:[true],feedback:[f()]});
        const ordinary=combatStatusLayout({...common,damage:12},native),large=combatStatusLayout({...common,damage:123},native);
        const a=ordinary.parts.find(p=>p.key==='seal')!,b=large.parts.find(p=>p.key==='seal')!;
        const last=large.parts.find(p=>p.key==='slot-ok')!;
        expect(a.width).toBe(46);expect(a.height).toBe(47);
        expect(b.width).toBeGreaterThan(a.width);expect(b.width/b.height).toBeCloseTo(46/47,12);
        expect(b.x).toBeGreaterThan(last.x+last.width);
        expect(large.labels.at(-1)?.size).toBe(24);
    });
});
