import {boulders,hitRock} from '../a/predloha.js';
import {picture} from '../a/rokle.js';
import {cells} from '../a/art/cells.js';
import {createCrew,drawBadge,prepareCrewLooks} from '../a/art/obsada.js';
import {HEIGHTS,sanitizeLook} from '../b/vzhled.js';
import {timing} from './lom.js';

const clamp=n=>Math.min(1,Math.max(0,n)),step=(n,a,b)=>clamp((n-a)/(b-a));
const lerp=(a,b,t)=>a+(b-a)*t;
const {sin,cos,PI}=Math;
export const materials={
 open:'../a-open.webp',closed:'../a.webp',party:'art/posadka.webp',
 ...Object.fromEntries(['plaque','pick','ore'].map(k=>[k,'../../../../art/layers/'+k+'.webp'])),
 ...Object.fromEntries(['chip','newPick','gem','car','track'].map(k=>[k,'../../../../pribeh/soucastky/'+k+'.webp']))
};
async function load(url){
 const result=await fetch(url);
 if(!result.ok)throw Error('Chybí rozložení scény.');
 return result.json();
}
async function assets(looks){
 if(typeof EXPEDITION_CANYON!=='undefined'&&EXPEDITION_CANYON){
  const base=EXPEDITION_PLAN,custom=EXPEDITION_HOSTS;
  const [files]=await Promise.all([
   Promise.all(Object.entries(EXPEDITION_PICTURES).map(async([name,data])=>{
    const image=new Image();image.src=data;await image.decode();return [name,image];
   })),prepareCrewLooks(looks)
  ]);
  const hosts=Object.fromEntries([...base.elements,...custom.elements].map(o=>[o.id,o]));
  return {art:Object.fromEntries(files),hosts,width:base.width,height:base.height};
 }
 const config=new URL('scenes.json',import.meta.url),custom=await load(config);
 const [base,,files]=await Promise.all([
  load(new URL(custom.inherits,config)),prepareCrewLooks(looks),
  Promise.all(Object.entries(materials).map(async([name,path])=>[name,await picture(path)]))
 ]);
 const hosts=Object.fromEntries([...base.elements,...custom.elements].map(o=>[o.id,o]));
 return {art:Object.fromEntries(files),hosts,width:base.width,height:base.height};
}
function path(points,closed=false){
 const p=new Path2D();
 for(const [x,y] of points)p.lineTo(x,y);
 if(closed)p.closePath();
 return p;
}
function line(c,p,width,color){
 c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke(p);
}
function glow(c,x,y,r,color='#ffbb46',opacity=.5){
 c.save();c.globalAlpha*=opacity;c.globalCompositeOperation='screen';
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
}
function sprite(c,img,x,y,w,angle=0){
 const h=img.height*w/img.width;
 c.save();c.translate(x,y);if(angle)c.rotate(angle);
 c.drawImage(img,-w/2,-h/2,w,h);c.restore();
}
function digit(c,n,x,y,size){
 c.save();c.fillStyle='#ffdf95';c.shadowColor='#130e09';c.shadowBlur=4;c.shadowOffsetY=3;
 c.font='bold '+size+'px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
 c.fillText(n,x,y);c.restore();
}
// A's six traced outlines are also the hit polygons. Cache tightly cropped
// pieces; the stone never shifts when its neighbours reveal the lit tunnel.
function rocks(art,width,height){
 return boulders.map(({id,path:points,center,seam,fault})=>{
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1]);
  const x=Math.floor(Math.min(...xs))-2,y=Math.floor(Math.min(...ys))-2;
  const w=Math.ceil(Math.max(...xs))-x+2,h=Math.ceil(Math.max(...ys))-y+2;
  const face=path(points,true),vein=path(seam);
  const tile=document.createElement('canvas');tile.width=w*2;tile.height=h*2;
  const c=tile.getContext('2d');c.scale(2,2);c.translate(-x,-y);
  c.clip(face);c.drawImage(art.closed,0,0,width,height);
  return {id,x,y,w,h,tile,center,face,vein,cracks:fault.map(points=>path(points))};
 });
}
function boulder(c,b,r,s,t,less){
 const [x,y]=b.center,active=b.id===r.selected;
 const free=r.available.includes(b.id),failed=s.warning>0&&s.blocked===b.id;
 const falling=active&&s.phase==='chute'?step(s.t,0,.35):0;
 if(r.removed.includes(b.id)&&(!active||s.phase!=='chute'||falling===1))return;
 const vibration=active&&s.phase==='swing'&&s.impact?1-step(s.t,timing.contact,timing.contact+.24):0;
 c.save();c.globalAlpha=1-falling;
 if(!less){
  if(vibration)c.translate(4*sin(vibration*25)*vibration,2*vibration);
  if(failed)c.translate(4*sin(s.warning*45),0);
  if(falling)c.translate(0,39*falling*falling);
 }
 c.save();c.shadowColor='#140e15db';c.shadowBlur=8;c.shadowOffsetY=5;
 c.drawImage(b.tile,b.x,b.y,b.w,b.h);c.restore();
 c.save();c.clip(b.face);
 if(r.ore){
  c.globalCompositeOperation='color';c.fillStyle='#264b70b0';c.fill(b.face);
  c.globalCompositeOperation='source-over';c.shadowColor='#ff672f';c.shadowBlur=13;
  line(c,b.vein,8,'#462519');line(c,b.vein,5,'#fa7f26');line(c,b.vein,2,'#ffe892');
  c.shadowBlur=0;
 }
 if(active&&r.hits){
  for(const p of b.cracks.slice(0,r.hits)){
   line(c,p,5,'#301e19db');line(c,p,1.5,'#ffd472');
  }
  glow(c,x,y,40,'#ffb068',.39);
 }
 c.restore();
 if(active||free||failed){
  const hovering=s.hover===b.id;
  c.globalAlpha*=hovering||s.warning?.96:.63+.14*sin(t*4);
  c.shadowColor=failed?'#d1412c':'#ffa42b';c.shadowBlur=hovering?13:7;
  line(c,b.face,free||hovering?3.5:2,failed?'#ff8b67':hovering?'#ffedab':'#ffce77');
  if(free)glow(c,x,y,47,'#ffe788',.35);
 }
 c.restore();
}

// Keep the same hand pivot and both original pickaxe images as the sloping
// chute. Rotate around the grip, with the tip aimed at the chosen face.
function pick(c,img,x,y,direction,angle,length,gold){
 const k=length/(gold?125:196);
 c.save();c.translate(x,y);c.scale(direction*k,k);c.rotate(angle+(gold?.33:.31));
 c.drawImage(img,gold?-21:-50,gold?-133:-228);c.restore();
}
function demonstration(c,art,r,s,t,less,pieces){
 if(s.phase!=='choose')return;
 const id=r.available.includes(s.hover)?s.hover:r.available[Math.floor(t/2.5)%r.available.length];
 if(id==null)return;
 const [x,y]=pieces[id].center;
 const phase=less?1:t%2.5,u=step(phase,.56,.98)-step(phase,1.22,1.62);
 c.save();c.globalAlpha=.92*(1-step(phase,1.82,2.38));
 pick(c,r.better?art.newPick:art.pick,x-55,y-24,1,-.28+.67*u,60,r.better);c.restore();
}
function dust(c,rock,x,y,u,less){
 if(less||u<0||u>1)return;
 c.save();c.globalAlpha=1-u;
 for(let i=0;i<15;i++){
  const theta=i*2.35,a=x+cos(theta)*(33+(i*19)%72)*u;
  const b=y-(14+(i*29)%52)*sin(PI*u)+68*u*u;
  sprite(c,rock,a,b,5+(i*3)%11,theta+5*u);
 }
 c.restore();
}
function lightning(c,x,y,u,less){
 const a=less?.9:1-u*u;
 c.save();c.globalAlpha*=a;
 glow(c,x,y,102,'#ffd355',.94);
 c.translate(x,y);
 const bolt=path([[9,-81],[-25,-25],[-7,-23],[-22,16],[29,-42],[8,-42],[25,-81]],true);
 c.shadowColor='#ffb022';c.shadowBlur=16;
 line(c,bolt,6,'#a55914');line(c,bolt,3,'#ffbf3e');
 c.fillStyle='#fffbc2';c.fill(bolt);
 if(!less)for(let i=0;i<9;i++){
  c.rotate(2*PI/9);
  const end=20+42*u+7*(i%3);
  line(c,path([[0,17+29*u],[0,end]]),3,'#ffed8e');
 }
 c.restore();
}

export async function createView(canvas,math,party,site){
 const looks=party.map((member,i)=>sanitizeLook(member,i));
 const {art,hosts,width:w,height:h}=site||await assets(looks);
 const crew=site?.crew||createCrew(art.party,cells,looks),pieces=site?.pieces||rocks(art,w,h);
 const c=canvas.getContext('2d',{alpha:!!site});
 const less=site?.quiet||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const {lamp,book,cart,track}=hosts;
 const stations=looks.map((_,n)=>hosts.crew[n?'two':'one']);
 const positions=stations.map(group=>group[0][0]);
 let portrait=false,ratio=1;
 function resize(){
  const {clientWidth:width,clientHeight:height}=canvas.parentElement;
  portrait=height>width;
  const scale=portrait?1.88:1,logical=width*scale;
  ratio=Math.min(2,Math.max(1,logical*devicePixelRatio/w));
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  canvas.style.width=scale*100+'%';canvas.style.height=logical*h/w+'px';
  const size=Math.max(book.width,Math.min(840,601*w/Math.max(1,width)));
  math.style.width=portrait?'110%':size/w*100+'%';
  const bookX=book.x+book.width-size;
  math.style.left=portrait?'-5%':(site?.mirror?w-bookX-size:bookX)/w*100+'%';
  math.style.top=portrait?'auto':(book.y-(size-book.width)*.21)/h*100+'%';
  math.style.bottom=portrait?'-4%':'auto';
  math.style.zIndex=String(book.depth);
 }
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas.parentElement);resize();
 function counter(r,t,impact){
  const top=portrait?hosts.portraitRemaining:hosts.remaining;
  const bottom=portrait?hosts.portraitStrength:hosts.strength;
  function plate(h,base){
   c.save();c.translate(h.x,h.y);c.scale(h.width/base.width,h.width/base.width);
   sprite(c,art.plaque,0,0,base.width);
  }
  plate(top,hosts.remaining);
  const left=r.total-r.removed.length;
  for(let n=0;n<r.total;n++){
   const x=-177+n*53;
   c.save();c.globalAlpha=n<left?1:.18;
   sprite(c,r.ore?art.ore:art.chip,x,0,48);c.restore();
   if(n===left-1)glow(c,x,0,33,'#ffc14e',.17+.08*sin(t*4));
  }
  digit(c,left,169,3,53);c.restore();
  plate(bottom,hosts.strength);
  sprite(c,r.better?art.newPick:art.pick,-130,0,69);
  const bonus=impact&&r.quick;
  if(bonus)glow(c,-62,0,48,'#ffcc49',.72);
  digit(c,'×'+(bonus?r.power:r.better?2:1),-62,2,37);
  for(let n=0;n<r.need;n++){
   const x=76+(n-(r.need-1)/2)*(r.need===3?54:62);
   if(n<r.hits)glow(c,x,0,31,'#5afaff',.5);
   else if(n===r.hits)glow(c,x,0,23,'#ffd67c',.3+.14*sin(t*4));
   c.save();c.globalAlpha=n<r.hits?1:.35;sprite(c,art.gem,x,0,49);c.restore();
  }
  c.restore();
 }
 function people(r,s,t,dt){
  const piece=pieces[r.selected];
  for(let n=0;n<stations.length;n++){
   const [[homeX,y,h],pet]=stations[n],dir=n===0?1:-1;
   const active=r.owner===n+1&&!['chute','leave','done'].includes(s.phase);
   const working=active&&!!piece;
   const goal=working?Math.min(hosts.crew.reach[1],Math.max(hosts.crew.reach[0],piece.center[0]-dir*81)):homeX;
   const diff=goal-positions[n];
   const moving=!less&&Math.abs(diff)>3&&s.phase!=='swing';
   positions[n]=moving?positions[n]+Math.sign(diff)*Math.min(Math.abs(diff),dt*530):goal;
   const swinging=working&&s.phase==='swing';
   const x=positions[n],height=h*HEIGHTS[looks[n].height];
   const tx=working?(site?piece.center[0]:Math.min(542,piece.center[0])):x,ty=working?piece.center[1]+24:y;
   const down=swinging?step(s.t,timing.contact,timing.land):0;
   const up=swinging?step(s.t,.06,timing.contact):0;
   const force=(1-(1-up)**2)*(1-down**2);
   // Keep the feet on the floor between answers. The summit is above
   // the reach of a stationary child, so meet it at the apex of a jump.
   const lift=Math.max(0,y-ty-height*.28-27)*force;
   const feet=y-lift;
   const impact=swinging&&s.t>=timing.contact-.044&&s.t<timing.contact+.18;
   c.save();c.translate(x,y+3);c.scale(1,.17);
   const shadow=c.createRadialGradient(0,0,0,0,0,56);
   shadow.addColorStop(0,'#1c112b8d');shadow.addColorStop(1,'#21152c00');
   c.fillStyle=shadow;c.fillRect(-56,-56,112,112);c.restore();
   if(active)glow(c,x,feet-h*.55,h*.74,'#ffb74f',.26);
   if(active&&!moving){
    const hx=x+dir*height*(impact?.237:.224),hy=feet-height*(impact?.261:.439);
    const normal=-.21+.022*sin(t*3),aim=Math.atan2(ty-hy,Math.max(12,(tx-hx)*dir));
    const a=lerp(normal,aim,force)-(less?0:.78*sin(up*PI));
    const length=lerp(54,Math.max(36,Math.min(78,Math.hypot(tx-hx,ty-hy)-8)),force);
    pick(c,r.better?art.newPick:art.pick,hx,hy,dir,a,length,r.better);
   }
   crew.draw(c,{player:n,x,y:feet,h,dir:moving?Math.sign(diff):dir,moving,time:t,shadow:false,pose:impact?9:s.phase==='chute'?12:undefined});
   if(stations.length===2&&active)drawBadge(c,n,looks[n].color,x,feet+11,16);
   crew.draw(c,{player:n,fox:true,x:pet[0],y:pet[1],h:pet[2],dir,time:t});
  }
  const age=s.phase==='swing'&&s.impact?s.t-timing.contact:-1;
  const flash=age>=0&&age<.43&&r.quick;
  if(age>=0){
   const [x,y]=piece.center;
   dust(c,r.ore?art.ore:art.chip,site?x:Math.min(x,542),y+24,age/.46,less);
   if(flash)lightning(c,site?x:Math.min(x,542),y+24,age/.43,less);
  }
  if(canvas.dataset.flash!==String(flash))canvas.dataset.flash=flash;
  if(canvas.dataset.impact!==String(age>=0))canvas.dataset.impact=age>=0;
 }
 function cartLoad(r,s){
  const u=s.phase==='done'?1:s.phase==='leave'?step(s.t,.075,timing.departure):0;
  const shift=less?0:(site?.mirror?w-cart.x+cart.width:-cart.x-cart.width)*u*u;
  const x=cart.x+shift,k=cart.width/art.car.width,top=cart.y-k*art.car.height;
  const load=(index)=>{
   const [dx,dy]=cart.slots[index];return [x+dx,top+dy];
  };
  const chip=r.ore?art.ore:art.chip;
  const fall=s.phase==='chute'?step(s.t,0,timing.load):1;
  const placed=r.removed.length-Number(fall<1);
  c.save();c.translate(x,cart.y-4);c.scale(1,.17);
  const shadow=c.createRadialGradient(0,0,0,0,0,81);
  shadow.addColorStop(0,'#1c112bde');shadow.addColorStop(1,'#21152c00');
  c.fillStyle=shadow;c.fillRect(-81,-81,162,162);c.restore();
  for(let n=0;n<placed;n++)sprite(c,chip,...load(n),43,.29*sin(n*3.2));
  c.save();c.translate(x-cart.width/2,top);c.scale(k,k);c.drawImage(art.car,0,0);
  for(const cx of [42,122]){
   c.save();c.translate(cx,101);c.rotate(shift/(k*21));
   c.beginPath();c.arc(0,0,20,0,2*PI);c.clip();c.drawImage(art.car,-cx,-101);c.restore();
  }
  c.restore();
  if(fall<1){
   const [ax,ay]=pieces[r.selected].center,[bx,by]=load(placed);
   const px=lerp(ax,bx,fall),py=lerp(ay,by,fall)-4*fall*(1-fall)*(less?0:124);
   sprite(c,chip,px,py,lerp(74,43,fall),less?0:4.7*fall);
  }
 }
 function paint(s,r,dt){
  const t=less?0:s.clock;
  c.setTransform(ratio,0,0,ratio,0,0);
  c.imageSmoothingQuality='high';
  if(site){
   // The mine paints its layered room and local contact faces underneath.
   // Preserve the F03 crew, collision moment, jump, HUD, load and departure.
   c.clearRect(0,0,w,h);
   site.sync(s,r,dt);
  }else{
  c.drawImage(art.open,0,0,w,h);
  glow(c,lamp.x,lamp.y,100,'#ffa42d',.32+.045*sin(t*9)+.024*sin(t*16));
  if(!less)for(let i=0;i<34;i++){
   const x=73+(i*177.37)%599+7*sin(t*.4+i*8),y=545-((t*(3.4+i%3)+i*81)%455);
   c.fillStyle='rgba(255,222,154,'+(.17+.16*sin(i+t*1.6))+')';c.beginPath();c.arc(x,y,.7+i%4*.28,0,2*PI);c.fill();
  }
  for(const b of pieces)boulder(c,b,r,s,t,less);
  for(let i=-1;i<=0;i++)sprite(c,art.track,track.x+i*track.width,track.y,track.width);
  }
  if(site)cartLoad(r,s);
  people(r,s,t,dt);
  if(!site)cartLoad(r,s);
  demonstration(c,art,r,s,t,less,pieces);
  counter(r,t,s.impact);
 }
 function target(r,event){
  const b=canvas.getBoundingClientRect();
  const x=(event.clientX-b.left)*w/b.width,y=(event.clientY-b.top)*h/b.height;
  if(site)return site.target(r,x,y,b.width);
  const ids=boulders.map(piece=>piece.id).filter(id=>!r.removed.includes(id));
  const hit=hitRock(x,y,ids);
  if(hit!=null)return hit;
  return r.available.find(id=>Math.hypot(x-pieces[id].center[0],y-pieces[id].center[1])<=23*w/b.width);
 }
 function dispose(){
  resizeObserver.disconnect();canvas.width=canvas.height=0;
  if(site)return;
  crew.dispose();
  for(const b of pieces)b.tile.width=b.tile.height=0;
 }
 return {paint,target,dispose};
}
