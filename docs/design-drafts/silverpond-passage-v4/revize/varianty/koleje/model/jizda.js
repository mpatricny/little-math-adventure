import {fromNear,pitch,orientation,wheel} from './osy.js';
import layout from '../../../../stezka/scenes.json' with {type:'json'};
const {max,min,hypot,atan2}=Math;
const clamp=t=>max(0,min(1,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const mix=(a,b,t)=>a+(b-a)*t;
const gate=layout.return,mine=layout.mine;

function interpolate(rows,x){
 let j=1;
 while(j+1<rows.length&&rows[j][0]<x)j++;
 const [a,y]=rows[j-1],[b,z]=rows[j];
 return mix(y,z,clamp((x-a)/(b-a)));
}
const height=x=>interpolate(gate.perspective,x);
const contact=x=>interpolate(gate.rail,x);
const rolls=[[gate.rail[0][0],0]];
// Distances are measured in wheel space, not screen pixels. Distant wagons
// travel further for the same horizontal movement.
for(let i=1;i<gate.rail.length;i++){
 const [x,y]=gate.rail[i-1],[u,v]=gate.rail[i];
 rolls.push([u,rolls[i-1][1]+hypot(u-x,(v-y)/pitch)*80/height((x+u)/2)]);
}
export function courtyard(x){
 const y=contact(x),h=height(x),m=h/80;
 const gradient=(contact(x+23*m)-contact(x-23*m))/(46*m);
 const yaw=atan2(-gradient,pitch);
 return {...fromNear(x,y,yaw,h),dist:interpolate(rolls,x)};
}

// Interpolate the painted centreline in screen space, but integrate actual
// axle rotation *after* unprojecting it. Wheel phase is continuous whenever
// the empty cart parks, receives a load, then moves off again.
function curve(points){
 const stops=[0],distances=[0];
 for(let i=1;i<points.length;i++){
  const [x,y,h]=points[i-1],[u,v,k]=points[i];
  stops.push(stops[i-1]+hypot(u-x,(v-y)*1.63));
  distances.push(distances[i-1]+hypot(u-x,(v-y)/pitch)*160/(h+k));
 }
 const length=stops.at(-1),travel=distances.at(-1);
 function at(dist){
  const n=stops.findIndex((t,i)=>i>0&&t>=dist),i=n<0?stops.length-1:n;
  const p=points[i-1],q=points[i],f=clamp((dist-stops[i-1])/(stops[i]-stops[i-1]));
  return [...p.map((a,j)=>mix(a,q[j],f)),mix(distances[i-1],distances[i],f)];
 }
 return {length,travel,pose(t){
  const [x,y,h,dist]=at(t);
  const reach=24*h/80,[a,b]=at(t-reach),[d,e]=at(t+reach);
  const yaw=atan2((b-e)/pitch,d-a);
  return {x,y,h,yaw,dist,shadow:1-h/80};
 }};
}
const inbound=curve(mine.emptyRail.map(([x,y])=>[x,y,80]));
const outbound=curve(mine.rail.map(([x,y])=>[x,y,80-53*ease((568-y)/133)]));
export const mineLength=outbound.length;
export function quarryDrive(t){
 const p=inbound.pose(inbound.length*ease(t/1.78));
 p.dist-=inbound.travel;return p;
}
export function quarryExit(dist){
 return outbound.pose(dist);
}
export function stationary(){
 return {...quarryExit(0),x:mine.cart[0],y:mine.cart[1]};
}
export function nearWheels(p){
 const {project}=orientation(p.yaw);
 return [-wheel.axle,wheel.axle].map(x=>{
  const [u,v]=project(x,wheel.track,0);
  return [p.x+u*p.h/80,p.y+v*p.h/80];
 });
}
