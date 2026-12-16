import plan from './scenes.json' with {type:'json'};
import {clamp,ease,mix,star,shadow} from '../scenery.js';
import {stationary} from '../revize/varianty/koleje/model/jizda.js';
import {drawCart} from '../revize/varianty/koleje/model/vozik.js';
import {oreInBox} from '../revize/varianty/koleje/model/osy.js';

const {ore,mine}=plan;
const [left,top,size]=mine.vein;
const k=size/ore.size;
const zig=(from,to)=>ore.vertical.slice(ore.vertical.findIndex(p=>p[1]===from),ore.vertical.findIndex(p=>p[1]===to)+1);
const seam=y=>y===0?[[0,0],[787,0],[1254,0]]:y===610?ore.upper:y===882?ore.lower:[[0,1254],[584,1254],[1254,1254]];
const side=(y,right)=>{
 const row=seam(y),middle=row.length===3?1:row.findIndex(p=>p[1]===y);
 return right?row.slice(middle):row.slice(0,middle+1);
};
// Six genuinely separate fragments follow the drawing's fissures.
// Clip the still joined pieces together, so no anti-aliased cracks at rest.
export function contours(){
 return [[0,610],[610,882],[882,1254]].flatMap(([a,b])=>[
  [...side(a,false),...zig(a,b).slice(1),...side(b,false).reverse().slice(1)],
  [...side(a,true),...side(b,true).reverse(),...zig(a,b).reverse().slice(1)]
 ]);
}
const pieces=contours();
export const chip=i=>[left+ore.impact[i][0]*k,top+ore.impact[i][1]*k];

export function bedrock(c,api,t,from,light=false){
 if(from>=6)return;
 const [x,y]=chip(from);
 c.save();
 c.translate(left,top);c.scale(k,k);
 c.beginPath();
 for(const path of pieces.slice(from)){
  c.moveTo(...path[0]);
  for(const p of path.slice(1))c.lineTo(...p);
  c.closePath();
 }
 c.clip();
 c.drawImage(api.art.Bseam,0,0,ore.size,ore.size);
 if(light)api.glow((x-left)/k,(y-top)/k,313,'#ffc554',.4+.12*Math.sin(t*3));
 c.restore();
 const glow=.5+.46*Math.cos(t*2.7);
 api.glow(x,y,60,'#ffb83e',.24+glow*.23);
 star(c,x,y,5+glow*(light?17:8),'#fff4c2');
}
export function flying(c,api,t,n,progress){
 if(n<0||n>=6||progress>=1||progress<0)return;
 const p=ease(progress),[x,y]=chip(n),{x:X,y:Y,size}=oreInBox(stationary(),n);
 const px=mix(x,X,p),py=mix(y,Y,p)-Math.sin(p*Math.PI)*152;
 const scale=mix(33,size,p)+Math.sin((1-p)*Math.PI)*23;
 api.glow(px,py,scale*1.5,'#ffb32f',.55);
 api.sprite('ore',px,py,scale,scale,(p-1)*5+n*1.859);
 for(let i=0;i<8;i++){
  const f=(t*3+i*.251)%1;
  star(c,px+f*62,py+Math.sin(t*6+i)*23,4*(1-f));
 }
}
export function backLayers(c,api,t,high){
 const {art}=api,key=high?'A':'B';
 const draw=n=>c.drawImage(art[key+n],0,0,1280,720);
 draw('sky');
 if(high){
  api.glow(350,159,308,'#ff9b48',.11+.03*Math.sin(t));
  draw('alps');
  // Mist passes behind the parapet and the mine arch.
  for(let i=0;i<4;i++){
   const x=238+((t*(3+i)+115*i)%450);
   api.glow(x,367+39*i,135,'#b7d2f6',.08+.03*Math.sin(t+i));
  }
 }else{
  api.glow(622,261,175,'#20ffff',.25+.05*Math.sin(t*3));
  for(let i=0;i<27;i++)star(c,375+i*17,466-((t*13+i*191)%361),1.6+Math.sin(i+t),'#93ecff');
 }
 draw('rock');
 if(high){
  api.glow(...plan.ledge.flame,59,'#27ceff',.29+.11*Math.sin(t*4.8));
  // The brass ferrule is part of the old railing, not a clickable quest marker.
 }else{
  c.save();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<4;i++){
   const x=145+i*33,dx=10*Math.sin(t*.51+i);
   const g=c.createLinearGradient(x,16,x+315,447);
   g.addColorStop(0,'#ffbd50');g.addColorStop(1,'#ffca5500');
   c.fillStyle=g;c.globalAlpha=.105+.02*Math.sin(t*1.67+i);
   c.beginPath();c.moveTo(x,4);c.lineTo(x+13,6);c.lineTo(x+452+dx,486);c.lineTo(x+345+dx,486);c.fill();
  }
  c.restore();
 }
 draw('floor');
 // Subtle motes drift in the window of sunshine, not through the stone.
 for(let i=0;i<19;i++){
  const u=(t*.1+i*33.117)%1;
  const x=high?199+290*u:153+250*u;
  shadow(c,x,63+u*364+59*Math.sin(i*51+t*.12),1.25,1.25,'#ffe997ac');
 }
}
export function nudge(c,api,t,[x,y],bright=false){
 const h=bright?1:.45;
 api.glow(x,y,112,'#ffd56d',h*(.28+.17*Math.sin(3*t)));
 for(let i=0;i<7;i++){
  const u=(t*.59+i/7)%1;
  star(c,x+Math.sin(i*24.4)*43,y+55-114*u,Math.sin(Math.PI*u)*h*8,'#fff7b2');
 }
}
export function mineCart(c,api,t,fragments,flight){
 drawCart(c,api.art,stationary(),0,fragments-Number(flight>=0&&flight<1));
 if(flight>=0&&flight<1)flying(c,api,t,fragments-1,flight);
}

// Follow the existing painted seam of the active fragment, progressively
// showing a dark fracture and the sunlit chips just below it.
export function fissure(c,index,amount){
 if(!(amount>0)||index>=6)return;
 const [cx,cy]=ore.impact[index],poly=pieces[index];
 c.save();c.translate(left,top);c.scale(k,k);
 c.beginPath();c.moveTo(...poly[0]);
 for(const p of poly.slice(1))c.lineTo(...p);
 c.closePath();c.clip();c.lineJoin='round';c.lineCap='round';
 for(let i=0;i<4;i++){
  const theta=index*.73+i*1.54;
  const line=[[cx,cy]];
  let x=cx,y=cy;
  for(let n=0;n<Math.ceil(amount*9);n++){
   const a=theta+.56*Math.sin(14.7*n+2.9*index+.7*i);
   x+=Math.cos(a)*31;y+=Math.sin(a)*31;
   line.push([x,y]);
  }
  for(const [offset,width,ink]of [[4,7,'#ffd19194'],[0,6,'#281629d6']]){
   c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(cx,cy+offset);
   for(const [u,v]of line)c.lineTo(u,v+offset);
   c.stroke();
  }
 }
 c.restore();
}
