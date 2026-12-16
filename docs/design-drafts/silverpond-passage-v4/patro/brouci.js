import {clamp,mix} from './atelier.js';
export function bug(g,n,x,y,h,dir=1,angle=0,move=false){
 const step=move?Math.sin(g.t*30+x*.31)*.08:Math.sin(g.t*3+x)*.02;
 g.image(n===2?'queenWorker':'worker',x,y,h*1.52,h,{flip:dir,angle:angle+step})
}
export function crawl(g,route,t,n,size){
 const lengths=route.slice(1).map(([x,y],i)=>Math.hypot(x-route[i][0],y-route[i][1]));
 let d=clamp(t)*lengths.reduce((x,y)=>x+y);
 for(const [i,l]of lengths.entries()){
  if(d>l&&i<lengths.length-1){d-=l;continue}
  const [ax,ay]=route[i],[bx,by]=route[i+1];
  const k=clamp(d/Math.max(.001,l)),dir=bx<ax?-1:1;
  const face=Math.atan2(by-ay,bx-ax)-(dir<0?Math.PI:0);
  const x=mix(ax,bx,k),y=mix(ay,by,k);
  bug(g,n,x,y,size??(n===2?31:24),dir,face,true);return;
 }
}
