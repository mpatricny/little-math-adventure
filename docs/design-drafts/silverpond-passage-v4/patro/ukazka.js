// Same pointing gesture as the crane. Only the drawing borrows the
// machine. Demonstrate on a different plate/dial. Real tasks always have
// exactly one empty stamp cell and both brake targets at least four. These
// examples can never occur in play, even at the smallest number band.
import {hand} from '../cubes.js';
import {clamp} from './atelier.js';

export const samplePlates={
 rotate:{turn:'rotate',cols:2,rows:2,stamp:[0,0,2,1],stock:[1,0,1,0],active:[0,1,2,3]},
 mirror:{turn:'mirror',cols:3,rows:2,stamp:[0,0,1,1,2,0],stock:[0,0,0,0,2,1],active:[0,1,3,5]}
};
export const sampleBrake={left:{start:2,target:3},right:{start:1,target:4}};

export function showOnce(s,duration){
 const active=s.world?.mode==='task'&&s.round===0&&!s.demonstrated&&
  ['K01','K01-spojky','P04'].includes(s.sampleOf??s.id)&&!s.done;
 // Show the practice plate from the first frame. No flash of the real
 // assignment, and the time before the hand enters is not solving time.
 const t=active?Math.max(0,s.t-(s.replayAt??(s.world.since+.45))):-1;
 if(t>=duration)s.demonstrated=true;
 return s.sampleTime=t>=0&&t<duration?t:-1;
}

export function pointAt(s,g,x,y,t,press){
 const phase=t-press;
 if(phase<-.67||phase>.52)return;
 const c=g.c,fade=clamp((phase+.67)*5)*clamp((.52-phase)*5);
 const touch=clamp(1-Math.abs(phase)*5);
 c.save();c.globalAlpha*=fade;
 g.light(x,y,78,'#ffd57d',touch*.56);
 hand(c,x+6,y+(s.reduced?7:9-touch*8),touch);
 c.restore();
}
