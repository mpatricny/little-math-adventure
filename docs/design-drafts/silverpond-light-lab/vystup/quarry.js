import layout from './scenes.json';
import {step,mix,arc} from '../odpluti/voyage.js';
import {star} from '../../silverpond-passage-v4/scenery.js';

// Follow the six major seams in the approved 490×377 pile. The same paths
// define visible shards and touch regions. A supporting stone stays put until
// the pieces resting on it are gone. The short study starts with three gone.
const left=[[0,198],[99,196],[114,197],[128,203],[159,208],[167,190],[178,180],[242,156],[251,155]];
const across=[[207,102],[217,106],[231,117],[246,134],[251,155]];
const right=[[251,155],[266,156],[276,164],[279,179],[299,197],[318,198],[345,208],[375,199],[394,192],[405,195],[490,192]];
const mid=[[159,208],[150,225],[140,239],[141,250],[154,265],[169,291],[174,304]];
const arch=[[279,179],[294,189],[296,217],[291,225],[273,242],[249,283]];
const base=[[174,304],[201,289],[224,282],[241,281],[249,283],[268,293],[287,310],[304,276],[323,263],[339,259],[359,267],[397,287],[412,301],[414,283],[424,271],[437,271],[490,281]];
const rev=a=>a.slice().reverse();
const pieces=[
 {center:[155,135],needs:[],path:[[0,0],[207,0],...across,...rev(left)]},
 {center:[305,126],needs:[],path:[[207,0],[490,0],...rev(right),...rev(across)]},
 {center:[97,267],needs:[0],path:[...left.slice(0,5),...mid,[160,313],[134,328],[126,336],[110,324],[97,327],[81,319],[64,322],[43,339],[0,354]]},
 {center:[215,225],needs:[0,1],path:[...left.slice(4),...right.slice(1,3),...arch,...rev(base.slice(0,5)),...rev(mid)]},
 {center:[356,238],needs:[1],path:[...right.slice(3),...rev(base.slice(4)),...rev(arch)]},
 {center:[304,323],needs:[2,3,4],path:[[0,354],[43,339],[64,322],[81,319],[97,327],[110,324],[126,336],[134,328],[160,313],...base,[490,377],[0,377]]}
];
const pile=layout.elements.find(a=>a.id==='rubble');
const focus=layout.elements.find(a=>a.id==='rubbleWork');
const scale=pile.width/490,top=pile.y-377*scale,x0=pile.x-pile.width/2;
const point=([x,y])=>[x0+x*scale,top+y*scale];
const onScreen=pieces.map((p,id)=>({id,center:point(p.center),needs:p.needs,path:p.path.map(point)}));
function polygon(c,path){
 c.beginPath();for(const [x,y] of path)c.lineTo(x,y);c.closePath();
}
export function splitRubble(img){
 // No extra image files. Share the source normal map with every piece.
 return Object.fromEntries(pieces.map(({path},i)=>{
  const plate=document.createElement('canvas');
  plate.width=img.width;plate.height=img.height;
  const c=plate.getContext('2d');
  c.scale(img.width/490,img.height/377);polygon(c,path);c.clip();c.drawImage(img,0,0,490,377);
  return ['rubble'+i,plate];
 }));
}
export function available(s){
 return onScreen.filter(p=>!s.removed.includes(p.id)&&p.needs.every(i=>s.removed.includes(i)));
}
export function initRubble(s,saved){
 s.removed=s.quick?[0,1,3]:[];
 const moves=Array.isArray(saved.removed)&&saved.removed.length===s.done?saved.removed:[];
 for(let i=0;i<s.done;i++){
  const free=available(s);
  s.removed.push((free.find(z=>z.id===moves[i])??free[0]).id);
 }
 s.selected=available(s).find(z=>z.id===saved.selected)?.id;
}
function inside(path,x,y){
 let hit=false;
 for(let i=0,j=path.length-1;i<path.length;j=i++){
  const [a,b]=path[i],[u,v]=path[j];
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)hit=!hit;
 }
 return hit;
}
export function quarryTarget(s,x,y,tol=1){
 const free=available(s);
 const stone=free.find(z=>inside(z.path,x,y))||free.find(({center:[a,b]})=>Math.hypot(a-x,b-y)<23*tol);
 if(stone)return 'chunk'+stone.id;
 if(onScreen.some(z=>!s.removed.includes(z.id)&&inside(z.path,x,y)))return 'support';
 return null;
}
export function quarryCamera(t){
 const z=Math.min(layout.width/focus.width,layout.height/focus.height);
 return {x:mix(layout.width/2,focus.x,t),y:mix(layout.height/2,focus.y,t),z:mix(1,z,t)};
}
export function rocks(draw,s,u){
 for(const {id,center:[cx]} of onScreen){
  const dislodge=s.phase==='strike'&&id===s.selected;
  if(!dislodge&&s.removed.includes(id))continue;
  const fall=dislodge?step(u,.42,.90):0;
  if(fall===1)continue;
  draw({im:'rubble'+id,norm:'rubble-n',kind:6,x:x0+(cx-pile.x)*.21*fall,y:top+52*fall*fall-11*arc(fall),
    w:pile.width,h:377*scale,angle:.11*fall,alpha:1-fall});
 }
}
export function quarryFx(c,s,art,u,t,glow,burst){
 if(s.phase==='quarry'){
  const free=available(s),help=s.time-s.help<4||s.idle>3;
  const which=free[Math.floor(t*.64)%free.length];
  for(const z of free){
   const [x,y]=z.center,hot=s.hover==='chunk'+z.id||help&&which===z;
   glow(c,x,y,43,hot?'#ffbe4a':'#ffe6b7',hot?.70:.33);
   star(c,x,y,hot?8:4+Math.sin(4*t+z.id),hot?'#fffbd7':'#ffc35d');
  }
  if(help&&which){
   const [x,y]=which.center,img=art.pick;
   c.save();c.translate(x+17,y-13);c.rotate(-.8+.65*Math.cos(t*7));c.scale(-1,1);
   c.drawImage(img,-19,-19,38,38*img.height/img.width);c.restore();
  }
  return;
 }
 if(s.phase!=='strike'&&s.phase!=='mine')return;
 const [x,y]=onScreen[s.selected].center;
 if(s.phase==='mine'||u<.42){
  glow(c,x,y,42,'#ffb541',.57);star(c,x,y,8+Math.sin(4*t),'#fff4af');
 }
 if(s.phase==='strike'){
  const travel=step(u,.24,.42),[hx,hy,,h]=s.path.at(s.p);
  if(travel>0&&travel<1){
   const a=mix(hx-h*.78,x,travel),b=mix(hy-h*.49,y,travel);
   glow(c,a,b,24,'#ffd77e',.81);star(c,a,b,6,'#fff2ad');
  }
  burst(c,x,y,60,(u-.42)*2.1,'#ffe3af',19);
  const v=step(u,.41,.88);
  if(v>0&&v<1)for(let i=0;i<9;i++){
   const k=(5+i%5)*(1-v);
   c.save();c.translate(x+(i-4)*12*v,y-arc(v)*(25+i%4*10)+45*v*v);c.rotate(i+9*v);
   c.drawImage(art.chip,-k,-k,2*k,2*k*art.chip.height/art.chip.width);c.restore();
  }
 }
}
