// Two sides of the same staircase. Brum gets there first; nobody should
// walk through him and no portrait is used for a walking body.
import {clamp,ease,mix} from './atelier.js';

export function followGuide(s){
 const w=s.world;
 if(!w||s.trip.flags.has('P00-zvon'))return 0;
 const toBell=s.id==='P04-zapojeni'&&w.mode==='leave'&&w.exit.to==='P00';
 const down=s.id==='P00-zvon'&&w.mode==='enter'&&s.trip.from==='P04';
 return toBell||down?s.reduced?.32:.83:0;
}
function along(path,p){
 const lengths=path.slice(1).map(([x,y],i)=>Math.hypot(x-path[i][0],y-path[i][1]));
 let d=clamp(p)*lengths.reduce((a,b)=>a+b,0);
 for(const [i,n]of lengths.entries()){
  if(d>n&&i<lengths.length-1){d-=n;continue}
  const [x,y]=path[i],[u,v]=path[i+1],f=clamp(d/n);
  return {x:mix(x,u,f),y:mix(y,v,f),dir:u<x?-1:1,step:i}
 }
}
function engineer(g,{x,y,dir},height,pose,opacity=1,sill){
 const c=g.c,im=g.getAsset('brum-list');
 if(!im||!opacity)return;
 const w=im.width/4,h=im.height/2;
 const size=height/.86;
 c.save();
 if(sill){c.beginPath();c.rect(0,0,1280,sill);c.clip()}
 c.globalAlpha*=opacity;
 c.fillStyle='#160f1085';
 c.beginPath();c.ellipse(x,y-1,height*.36,height*.056,0,0,Math.PI*2);c.fill();
 g.image('brum-list',x,y+size*.049,size,size,{base:true,flip:dir,cut:[pose%4*w,Math.trunc(pose/4)*h,w,h]});
 g.light(x-dir*height*(pose===4||pose===6?.33:.24),y-height*.17,height*.51,'#ffc450',.28+.048*Math.cos(g.t*7));
 c.restore();
}
export function guide(s,g,host,offset=0){
 const origin=g.host(host);
 // Stand beside the left shoe after delivery. Use the same starting point
 // when the engineer leads the company back to the bell.
 const h=host==='brumTalk'&&s.trip?.flags.has('P03')&&g.builder.underMountain?
  {...origin,x:origin.deliveryX}:origin;
 const bell=host==='brumBell',w=s.world;
 const t=s.reduced?0:g.t,walk=followGuide(s);
 const y=h.y+(host==='brumTalk'?h.height*.46:0)+offset;
 const tall=h.height*(host==='brumTalk'?.85:1);
 if(walk){
  const upper=!bell;
  const k=clamp((s.t-w.since)/((s.reduced?.83:1.98)*(upper?1:.86)));
  const path=upper?[[h.x,y],...g.builder.room.way.P00]:[...h.route,[h.x,y]];
  const pt=along(path,k);
  const opacity=upper?1-ease((k-.84)/.16):ease(k/.17);
  const sill=g.builder.underMountain&&upper&&pt.step>=3?518+offset:undefined;
  const frame=k===1||s.reduced?0:4+Math.floor(k*(upper?14:10))%4;
  if(k===1)pt.dir=-1;
  engineer(g,pt,tall*mix(upper?1:.73,upper?.72:1,k),frame,opacity,sill);
  return
 }
 const speaking=s.speaking&&!s.reduced;
 const point=s.id==='P04-zapojeni'||bell;
 const frame=speaking?point?2:1:t%6.21>6.04?3:0;
 const dir=host==='brumTalk'&&!point&&w?.center>h.x?1:-1;
 engineer(g,{x:h.x,y,dir},tall,frame);
}
