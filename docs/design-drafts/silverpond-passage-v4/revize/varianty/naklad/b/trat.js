import scene from './scenes.json' with {type:'json'};
import {rails} from '../../../../rails.js';

export const W=scene.width,H=scene.height;
export const host=id=>scene.elements.find(item=>item.id===id);
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const ease=k=>clamp(k)**2*(3-2*clamp(k));
export const mix=(a,b,k)=>a+(b-a)*clamp(k);
const rail=host('rail');
const yAt=x=>{
 for(let i=1;i<rail.upper.length;i++){
  const [a,b]=rail.upper[i-1],[u,v]=rail.upper[i];
  if(x<=u)return mix(b,v,(x-a)/(u-a));
 }
 return rail.y;
};
export function trackPoint(x,upper){
 if(!upper)return {x,y:rail.y,angle:0};
 // Use the near tyre centres rather than the centre of the board. The
 // painted ramp flattens under one axle before it flattens under the other.
 let reach=25.5*rail.lift/80,angle=0;
 for(let n=0;n<3;n++){
  angle=Math.atan2(yAt(x+reach)-yAt(x-reach),2*reach);
  reach=25.5*rail.lift/80*Math.cos(angle);
 }
 return {x,y:(yAt(x+reach)+yAt(x-reach))/2,angle};
}
export function cartMark(job,at,upper=false){
 const i=job.ride;
 if(at>=job.fork){
  const end=job.max>job.lever?rail.tails[i]:rail.levers[i];
  return mix(rail.x,end,(at-job.fork)/(job.max-job.fork));
 }
 const start=upper?job.dock:job.start;
 // Reserve the entire tongue for the switch. No sign may dangle in the
 // narrow gap where the upper bed merges with the through track.
 if(upper){
  const steps=job.fork-start;
  const span=Math.min((rail.x-rail.docks[i])/steps,(rail.lastHanger-rail.docks[i])/Math.max(1,steps-1));
  return rail.docks[i]+(at-start)*(at<start?Math.min(span,rail.spare):span);
 }
 return mix(rail.starts[i],rail.x,(at-start)/(job.fork-start));
}
export function hookMark(job,at){
 const first=host('stand').x,last=rail.docks[0],hoist=host('hoist');
 if(at<job.dock)return mix(hoist.x+hoist.inset,first,(at-job.min)/(job.dock-job.min));
 if(at>job.pickup)return mix(last,hoist.end-hoist.inset,(at-job.pickup)/(job.max-job.pickup));
 return mix(first,last,(at-job.dock)/(job.pickup-job.dock));
}
export function signalAt(job){
 const signal=host('signal'),stop=cartMark(job,job.lever);
 const through=job.max>job.lever;
 return {stop,x:stop+(through?signal.mast:signal.offset),y:signal.y-(through?signal.rise:0)};
}
// Fixed marks are painted once for each setting of the track. Between
// them we always sample the same rail, also while returning empty.
export function marks(job){
 const result=[];
 if(job.kind==='hook'){
  const hoist=host('hoist');
  for(let i=job.min;i<=job.max;i++)result.push({at:i,x:hookMark(job,i),y:hoist.y-hoist.label});
  return result;
 }
 for(const upper of [false,true]){
  const start=upper?job.upperMin:job.start,end=upper?job.fork-1:job.max;
  for(let at=start;at<=end;at++){
   const x=cartMark(job,at,upper);
   const y=upper?yAt(x)+rail.drop:rail.y+rail.label;
   result.push({at,x,y,upper,anchor:upper?yAt(x)+rail.clamp:null});
  }
 }
 return result;
}
export function where(job,state,next,f){
 const fn=job.kind==='cart'?cartMark:hookMark;
 const x=fn(job,state.at,state.upper);
 return next?mix(x,fn(job,next.at,next.upper),f):x;
}

// Reuse the accepted stones: duplicate inventory, tap to add/remove, drag
// from stock, swap two slots and snap with the original touch tolerance.
// Playback is separate because this delivery sends the loaded car UP and
// starts an independent hook program when it arrives.
export function belt(job,program,snap=10){
 const hook=job.kind==='hook';
 let focus=-1,from=null,point=null;
 const api={reduced:true,snap,level:2,steps:host('steps'),tray:host('stock'),sound(){},
  route:{height:[0,0],sidings:{},first:0,stock:hook?[]:job.stock,crane:hook?{start:0,stock:job.stock}:null}};
 const rig=rails(api);
 const row=()=>rig.debug().row;
 const target=(kind,i)=>[kind==='stock'?rig.trayX(i):rig.slotX(i),kind==='stock'?rig.trayY:rig.rowY];
 const tap=(kind,i)=>{
  const p=target(kind,i);
  if(rig.down(...p))rig.up(...p);
 };
 if(program?.length===job.stock.length){
  const used=new Set();
  for(const [i,index] of program.entries()){
   if(!Number.isInteger(index)||index<0||index>=job.stock.length||used.has(index))continue;
   tap('slot',i);tap('stock',index);used.add(index);
  }
 }
 return {
  row,target,
  get focus(){return focus>=0?focus:row().indexOf(null)},
  get drag(){return point?{...point,from,target:rig.debug().target}:null},
  down(kind,i){
   if(from||kind==='stock'&&row().includes(i))return false;
   if(!rig.down(...target(kind,i)))return false;
   from={kind,i,index:kind==='stock'?i:row()[i]};return true;
  },
  move(x,y){
   if(!from||from.index==null)return;
   const [u,v]=target(from.kind,from.i);
   if(point||Math.hypot(u-x,v-y)>10){point={x,y};rig.move(x,y)}
  },
  up(x,y){
   if(!from)return;
   const before=row();
   rig.up(x,y);
   const changed=row().some((v,i)=>v!==before[i]);
   if(changed)focus=-1;
   else if(!point&&from.kind==='slot'&&before[from.i]==null)focus=from.i;
   point=from=null;return changed;
  },
  cancel(){rig.cancel();from=point=null}
 };
}
