// S00 and Z00 are two views of the same ship. The sill, each existing
// crystal, the vacant cradle and the third lamp must stay registered.
import {ZyxMemory as memory} from './scenes.json';
import world from '../../silverpond-passage-v4/patro/scenes.json';
import {playerFrame} from './render.js';
import {step,mix,clamp,W} from './voyage.js';
const {elements,zones,width,height}=memory;
const at=id=>elements.find(a=>a.id===id)||world.elements.find(a=>a.id===id);
const zyx=at('zyx'),port=at('porthole'),peak=at('summit'),stone=at('finalStone'),light=at('finalSocket');
const walk=world.rooms.Z00;
const sprite=(c,art,f)=>{
 const im=art[f.im],{width:w,height:h}=im;
 const [x,y,a,b]=f.uv;
 c.save();c.translate(f.x+f.w/2,f.y);c.scale(f.flip||1,1);
 c.drawImage(im,x*w,y*h,a*w,b*h,-f.w/2,0,f.w,f.h);
 c.restore()
};
function glow(c,x,y,r,color,a){
 c.save();c.globalAlpha*=clamp(a);c.globalCompositeOperation='lighter';
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(.38,color+'65');g.addColorStop(1,color+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
}
function ship(c,art,state,t,leaving){
 const calm=state.reduced;
 for(const im of Object.keys(art).filter(k=>k.startsWith('Z00.'))){
  c.drawImage(art[im],0,0,width,height);
  if(im==='Z00.lake')for(let j=0;j<20;j++){
   const k=(t*.42+j*.273)%1;
   glow(c,923+311*((j*.5633)%1)+4*k,301+j%6*4,4+j%3,'#b1ebfa',.63*Math.sin(Math.PI*k))
  }
 }
 const z=art.zyxLive,i=Math.floor(t*7)%29,cell=z.width/6,row=z.height/5;
 c.drawImage(z,i%6*cell,Math.floor(i/6)*row,cell,row,zyx.x-zyx.height/2,zyx.y-zyx.height/2+4*Math.sin(t*2.15),zyx.height,zyx.height);
 const pulse=calm?.45:.54+.34*Math.cos(4.5*t);
 glow(c,port.x,port.y,port.width*1.41,'#89f9ff',.29*pulse);
 if(leaving==null){
  // A repeated glint connects Zyx to the dark instrument that can be touched.
  const k=calm?.9:t*.53%1;
  glow(c,mix(zyx.x,port.x,k),mix(zyx.y-17,port.y,k),15,'#99fcff',Math.sin(k*Math.PI));
  glow(c,port.x,port.y,19,'#ecffff',pulse)
 }else{
  const path=step(leaving,.05,1.66);
  for(let i=0;i<47;i++){
   const u=path-i*.009;
   if(u<0)break;
   glow(c,mix(port.x,peak.x,u),mix(port.y,peak.y,u)-116*Math.sin(u*Math.PI),i?6:19,'#84efff',1-i/47)
  }
  glow(c,peak.x,peak.y,peak.width,'#c7ffff',path*.54)
 }
 for(const [j,z]of zones.entries()){
  const fox=!!(j%2),p=j>>1;
  if(p&&!state.pair)continue;
  const u=leaving==null?0:step(leaving,1.3+.12*(3-j),3.49+.12*(3-j));
  const x=mix(z.x,walk.way.S00[0][0]+j*41,u);
  const y=mix(z.y,walk.way.S00[0][1]+(fox?5:0),u)+14*Math.sin(Math.PI*u);
  const moving=!calm&&u>0&&u<1;
  const f=fox?Math.floor((t+.23*j)*(moving?14:6))%(moving?8:10):moving?Math.floor((t+.11*j)*12)%4:(t+j*.23)%4>3.74?15:11;
  c.fillStyle='#23122460';c.beginPath();c.ellipse(x,y,fox?22:25,5,0,0,Math.PI*2);c.fill();
  sprite(c,art,playerFrame(state,p,fox?moving?'trot':'fox':'walk',f,x,y,(fox?46:84)*(1-.11*u),leaving!=null&&leaving>1.3?1:-1))
 }
}
function engine(c,art,t){
 c.drawImage(art.console,0,0,width,height);
 const k=Math.max(t-1.42,0);
 for(const [i,x] of [314,639,stone.x].entries()){
  const gate=step(t,i*.69,.57+i*.69);
  const color=['#66ef78','#49cbff','#96ffff'][i];
  const pulse=i===2?.37+.32*Math.sin(k*4):.46;
  if(i<2){
   glow(c,x,stone.y,205,color,gate*pulse);
   glow(c,x,light.y,62,color,gate*.67)
  }else{
   const a=step(k,0,1.3);
   // Light follows the empty outline. Never fill the third socket.
   for(let j=0;j<8;j++){
    const u=(k*.52+j*.107)%1,theta=2*Math.PI*u;
    glow(c,x+Math.sin(theta)*stone.width*.46,stone.y+Math.cos(theta)*stone.height*.49,9,color,a*Math.sin(u*Math.PI))
   }
   glow(c,x,light.y,69,color,.29*pulse*a)
  }
 }
}
export async function opening(art,voices,params,mark){
 if(!params.has('pribeh'))return null;
 const names=Object.keys(window.pier.opening);
 for(const key of names){
  const img=new Image();img.src=window.pier.opening[key];await img.decode();art[key]=img
 }
 let phase='zyx',time=0,local=0;
 function set(key){phase=key;local=0}
 function end(skip=false){
  if(!phase)return;
  if(skip)voices.stop();
  set(null);
  for(const key of names)delete art[key];
  window.pier.opening=null;
  // The ferryman speaks only when the player approaches his boat.
 }
 function play(){
  if(phase==='zyx'){set('socket');voices.say('S00','start');voices.effect('odil',.1)}
 }
 function advance(dt){
  time+=dt;local+=dt;
  if(phase==='socket'&&(mark()==='s00.2'||local>7.23))set('summit');
  if(phase==='summit'&&local>3.31)end()
 }
 function paint(c,s){
  if(!phase)return;
  c.save();c.scale(W/width,W/width);
  if(phase==='socket')engine(c,art,local);
  else ship(c,art,s,s.reduced?0:time,phase==='zyx'?null:local);
  const fade=phase==='summit'?step(local,2.88,3.31):0;
  if(fade){c.fillStyle='rgba(6,14,30,'+fade+')';c.fillRect(0,0,width,height)}
  c.restore()
 }
 return {get phase(){return phase},paint,advance,play,skip:()=>end(true)}
}
