import type { MathProblem } from '../../types';
import type { MathBoardFeedbackCheckpoint } from './checkpoint';
import numberFont from '../../../public/assets/ui/combat-status-v3/number-font.json';
import { statusNumberLayout } from './StatusNumberFont';

export interface StatusBounds { width:number; height:number; left:number; right:number; top:number; bottom:number }
export interface StatusPart { key:string; x:number; y:number; width:number; height:number; tile?:boolean }
export interface CombatStatusState {
    problems:readonly MathProblem[]; feedback:readonly MathBoardFeedbackCheckpoint[];
    results:readonly boolean[]; index:number; damage:number; defense:{power:number;incomingDamage:number}|null;
}
export interface StatusLabel { value:number; x:number; y:number; size:number; color?:string }

/** A socket represents an answer, never one point of damage. */
export function usefulSpeedBonuses(state:CombatStatusState):number[] {
    let remaining=Math.max(0,state.damage-state.problems.reduce((sum,p,i)=>sum+(state.results[i]?(p.damageMultiplier||1):0),0));
    return state.feedback.map(f=>{
        const earned=f.correct?Math.min(remaining,f.speedDamage??f.speedCharges):0;
        remaining-=earned;return earned;
    });
}

/** Same integer crops, spacing and alpha-bound centering as the approved composites. */
export function combatStatusLayout(state:CombatStatusState,bounds:Record<string,StatusBounds>) {
    const parts:StatusPart[]=[],labels:StatusLabel[]=[],statuses:string[]=[];
    const complete=state.results.length===state.problems.length,shield=!!state.defense;
    const value=complete?(shield?state.feedback.at(-1)?.blocked??0:state.damage):null;
    const role=shield?'shield':state.problems[0]?.source==='pet'?'paw':state.problems[0]?.source==='sword'?'sword':'hero';
    const swordIndex=state.problems.findIndex(p=>p.source==='sword');
    const inlineSword=!shield&&swordIndex>0;
    const roleX=shield?105:40,first=roleX+60;
    const lastHero=first+Math.max(0,swordIndex-1)*58,swordX=lastHero+59;
    const last=inlineSword?swordX+52:first+Math.max(0,state.problems.length-1)*58;
    // Keep approved one/two-digit states at their exact native size. Longer
    // results enlarge the complete seal uniformly and retain the preceding gap.
    const sealScale=value!==null&&String(value).length>=3
        ?Math.max(1,(statusNumberLayout(value,24,numberFont).width+6)/29):1;
    const sealWidth=bounds.seal.width*sealScale,sealHeight=bounds.seal.height*sealScale;
    const sealX=last+61+Math.ceil((sealWidth-bounds.seal.width)/2);
    function piece(key:string,cx:number,cy:number,box:number){
        const b=bounds[key],scale=Math.min(box/b.width,box/b.height);
        const width=Math.round(b.width*scale),height=Math.round(b.height*scale);
        parts.push({key,x:Math.round(cx-width/2),y:Math.round(cy-height/2),width,height});
    }
    function line(a:number,b:number){parts.push({key:'link',x:a,y:-2,width:b-a,height:4,tile:true});}
    line(roleX,inlineSword?lastHero:complete?sealX:last);
    if(inlineSword)line(swordX,complete?sealX:last);
    if(shield){piece('threat',27,0,42);labels.push({value:state.defense!.incomingDamage,x:54,y:0,size:23,color:'#873e29'});}
    piece(role+(complete?'-active':''),roleX,0,54);
    if(shield)labels.push({value:state.defense!.power,x:roleX,y:-1,size:22});
    if(inlineSword)piece('sword'+(state.index===swordIndex?'-active':''),swordX,0,43);
    const speeds=usefulSpeedBonuses(state);
    for(let i=0;i<state.problems.length;i++){
        const f=state.feedback[i];
        const status=state.results[i]===false?'miss':state.results[i]===true
            ?(shield?f?.quickBlock:speeds[i]>0)?'quick':'ok':i===state.index?'current':'empty';
        statuses.push(status);
        const key='slot-'+status,b=bounds[key],x=inlineSword&&i===swordIndex?last:first+i*58;
        parts.push({key,x:x-27,y:-Math.round(205*54/448),width:b.width,height:b.height});
    }
    if(value!==null){
        parts.push({key:'seal',x:Math.round(sealX-sealWidth/2),y:Math.round(-sealHeight/2),width:sealWidth,height:sealHeight});
        labels.push({value,x:sealX,y:-1,size:String(value).length===1?30:24});
    }
    let min=Infinity,max=-Infinity;
    for(const p of parts){const b=bounds[p.key];
        min=Math.min(min,p.x+(p.tile?0:b.left*p.width/b.width));
        max=Math.max(max,p.x+(p.tile?p.width-1:b.right*p.width/b.width));
    }
    const left=Math.max(0,Math.floor(min)-2),right=Math.ceil(max)+2,width=right-left+1;
    const offset=-Math.floor(width/2)-left;
    return {parts:parts.map(p=>({...p,x:p.x+offset})),labels:labels.map(l=>({...l,x:l.x+offset})),statuses,value,width};
}
