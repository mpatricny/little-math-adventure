// Distances on the quay are in the same 1280 × 720 units as the wheel path.
// Start each new order at the feet that are actually on screen. The last
// miner can be either player, irrespective of whose turn would come next.
import {clamp,ease,mix} from '../scenery.js';
import plans from './scenes.json' with {type:'json'};
import {quarryExit,mineLength} from '../revize/varianty/koleje/model/jizda.js';
import {rim} from '../revize/varianty/koleje/model/osy.js';

const [cx,cy]=plans.mine.cart;
const reach=rim.x+23, spacing=69;
const order=row=>row.filter(a=>!a.fox).sort((a,b)=>b.x-a.x)
 .flatMap(a=>[a,row.find(b=>b.fox&&b.player===a.player)]);
const stance=({player,fox,x,y,h,dir})=>({player,fox,x,y,h,dir});
const stride=(a,distance)=>distance/(a.fox?288:250)+a.player*.231+Number(a.fox)*.12;

// All four follow one progress parameter. At a turn nobody can overtake
// the next pair. Charge the clock for the longest step at that instant,
// including movement towards the camera, so no reroute has to snap.
function formation(row,positions,speed){
 const crew=order(row).map(stance), nodes=[crew],times=[0];
 for(const target of positions){
  const before=nodes.at(-1),after=crew.map(target);
  const count=Math.max(1,...before.map((a,i)=>Math.ceil(Math.abs(after[i].x-a.x)/12)));
  for(let n=1;n<=count;n++){
   const prev=nodes.at(-1),next=before.map((a,i)=>{
    const b=after[i],x=mix(a.x,b.x,n/count),base=mix(a.y,b.y,n/count);
    const avoid=ease((cx+190-x)/111)*ease((x-cx+77)/32);
    const margin=plans.mine.passingLane[a.player]+Number(a.fox)*6;
    const floor=mix(598,margin,avoid);
    // Never adjust the first frame of an interrupted command.
    const y=avoid?Math.max(base,Math.min(floor,a.y+Math.abs(x-a.x)*1.5)):base;
    return {x,y};
   });
   const step=Math.max(...prev.map((a,i)=>Math.hypot(next[i].x-a.x,(next[i].y-a.y)*1.48)));
   if(step>.00001){nodes.push(next);times.push(times.at(-1)+step/speed)}
  }
 }
 const duration=times.at(-1);
 return {duration,at(t,idle=t){
  let j=1;while(j<times.length-1&&times[j]<t)j++;
  if(t>=duration||!duration)return crew.map((a,i)=>({...a,...nodes.at(-1)[i],moving:false,dir:1,time:idle+.17*i}));
  const k=clamp((t-times[j-1])/(times[j]-times[j-1]));
  return crew.map((a,i)=>{
   const p=nodes[j-1][i],q=nodes[j][i],moving=Math.hypot(q.x-p.x,q.y-p.y)>.01;
   return {...a,x:mix(p.x,q.x,k),y:mix(p.y,q.y,k),dir:q.x<p.x?-1:1,moving,time:moving?t+.13*i:idle+.17*i};
  });
 }};
}

export function crossing(row,x,y,speed=303){
 return formation(row,[(a,i)=>({x:x-65*i,y:y+Math.floor(i/2)*25+Number(a.fox)*6})],speed);
}

// Travel behind the cart on the exact centre line. The line extends to the
// left of its parking place. Fade each companion separately inside the arch.
function onTrack(distance,i){
 const d=distance-reach-i*spacing;
 const p=quarryExit(Math.max(0,d)),scale=p.h/80,fox=i%2;
 return {x:p.x+Math.min(0,d),y:p.y+(5+fox*5)*scale,h:(fox?47:80)*scale,
         opacity:ease((mineLength-d)/45),up:p.y<548};
}
export function cartPush(row){
 const crew=order(row).map(stance);
 const end=(_,i)=>onTrack(0,i);
 const path=[];
 if(crew[0].x>cx-96){
  // Circle round the near wheel while the wagon is still parked.
  path.push((a,i)=>({x:cx-122-i*spacing,y:i<2?638+6*i:cy+19+(i%2)*5}));
 }
 path.push(end);
 const approach=formation(crew,path,335);
 const speed=220,ramp=.31;
 const duration=approach.duration+ramp/2+(mineLength+reach+spacing*(row.length-1))/speed;
 return {contact:approach.duration,duration,sample(u,idle=u){
  const elapsed=u-approach.duration;
  if(elapsed<0)return {rolling:false,pose:quarryExit(0),alpha:1,row:approach.at(u,idle),done:false};
  const travel=speed*(elapsed<ramp?.5*elapsed*elapsed/ramp:elapsed-ramp/2);
  const pose=quarryExit(travel);
  const actors=crew.map((a,i)=>{
   const {up,...p}=onTrack(travel,i);
   const time=stride(a,travel);
   return {...a,...p,dir:1,moving:travel>.3&&p.opacity>0,time,
    pushing:i===0&&pose.y>539,
    ...(up&&!a.fox?{pose:4+Math.floor(time*12)%4}:{})};
  });
  return {rolling:true,pose,alpha:ease((mineLength-travel)/51),row:actors,done:u>=duration};
 }};
}
