import {clamp,mix,ease} from '../scenery.js';

// A party walks the same route, delayed by the actual distance along the floor.
// Depth counts more than screen Y, otherwise everybody runs up the stairs.
export function footpath(points){
 const stops=[0];
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i],a=points[i-1];
  stops.push(stops[i-1]+Math.hypot(x-a[0],(y-a[1])*1.63));
 }
 const length=stops.at(-1);
 return {length,point(dist){
  const n=stops.findIndex((u,i)=>i&&u>=dist),i=n<0?points.length-1:n;
  const a=points[i-1],b=points[i],u=clamp((dist-stops[i-1])/Math.max(.001,stops[i]-stops[i-1]));
  return [mix(a[0],b[0],u),mix(a[1],b[1],u),b[0]>=a[0]?1:-1];
 }};
}
export function approach(team,path,travel,t,{shrinkAt=560,dest=451,vanish=true,spacing=70,order=0,reverse=false,climbing=true}={}){
 const row=[];
 for(let i=0;i<2*team.count;i++){
  const slot=reverse?2*team.count-1-i:i;
  const player=((slot>>1)+order)%team.count,fox=!!(slot%2),dist=travel-i*spacing;
  const [x,y,dir]=path.point(dist),f=ease((shrinkAt-y)/(shrinkAt-dest));
  const opacity=dist<0?0:vanish?ease((path.length-dist)/39):1;
  row.push({x,y:y+(fox?5:0),dir,player,fox,h:mix(81,46,f)*(fox?.6:1),moving:dist>=0&&dist<path.length,time:t+i*.121,opacity,
   ...(climbing&&!fox&&dist<path.length&&f>.12?{pose:4+Math.floor((t+.1*i)*11)%4}:{})});
 }
 return row;
}
export function drawRow(c,team,row,drawOther){
 for(const a of row.sort((a,b)=>a.y-b.y)){
  if(a.opacity<=0)continue;
  c.save();
  c.globalAlpha*=a.opacity??1;
  if(!drawOther?.(a))team.draw(c,a);
  c.restore();
 }
}
export function hot(plan,state,x,y){
 const rect=plan.targets[state];
 return rect&&Math.abs(rect[0]-x)<=rect[2]&&Math.abs(rect[1]-y)<=rect[3];
}
export const target=(plan,state)=>plan.targets[state]?.slice(0,2)||null;
