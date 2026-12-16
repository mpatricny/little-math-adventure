import {clamp,step,mix} from '../odpluti/voyage.js';
// Route time is not a good separation measure at a switchback. Compress
// each bend in a second time coordinate. An actor trailing in this coordinate
// pauses before the turn and catches up on the straight without leaving the
// walkable path. The inverse lookup is monotonic in both travel directions.
export function queuePath(s){
 const bends=s.room.bends;
 if(!bends||!s.looks&&!s.descending)return;
 const path=s.path,n=Math.ceil(path.end*80),dt=path.end/n;
 const space=[0];
 for(let j=1;j<=n;j++){
  const t=(j-.5)*dt;
  let speed=1;
  for(const [a,b,k,feather]of bends){
   const f=step(t,path.times[a]-feather,path.times[a])*step(-t,-path.times[b]-feather,-path.times[b]);
   speed=Math.min(speed,mix(1,k,f));
  }
  space.push(space[j-1]+speed*dt);
 }
 const coord=t=>{
  const j=clamp(Math.floor(t/dt),0,n-1);
  return mix(space[j],space[j+1],t/dt-j);
 };
 const time=z=>{
  let a=0,b=n;
  while(b-a>1){
   const mid=(a+b)>>1;
   if(z<space[mid])b=mid;else a=mid;
  }
  return dt*(a+(z-space[a])/(space[b]-space[a]));
 };
 s.queue=(t,d)=>time(coord(t)+d);
}
export const along=(s,t,d)=>s.queue?s.queue(t,d):t+d;
