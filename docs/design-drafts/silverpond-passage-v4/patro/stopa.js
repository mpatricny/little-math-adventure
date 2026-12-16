// Visible room consequences. Keep the game camera fixed while the props,
// the six load-bearing blocks, the family and the adventurers change state.
import {clamp,ease,mix} from './atelier.js';
import {bridgeCrane} from '../cubes.js';
import {dockTable,toolChest} from './staraDilna.js';
import {drawRoomRails} from '../revize/varianty/kolejiste/vrstva.js';
import {crawl,bug} from './brouci.js';

export const bridgeSeconds=s=>s.reduced?.56:1.84;
function deck(g,progress) {
 // Thin brass sleeves close in opposite pairs around the stone raft. Only
 // the silhouette of the deck is used from the matching six-block study.
 const a=g.host('supportDeck'),c=g.c;
 const outline=[[159,254],[180,236],[509,236],[530,254],[530,274],[539,284],
  [539,289],[522,289],[522,310],[168,310],[168,289],[150,289],[150,284],[159,274]];
 const scale=Math.min(a.width/389,a.height/74);
 c.save();c.translate(a.x,a.y);c.scale(scale,scale);c.translate(-344.5,-247);
 c.beginPath();for(const [x,y] of outline)c.lineTo(x,y);c.closePath();c.clip();
 const edges=[147,235,290,345,399,454,541];
 for(let i=0;i<6;i++) {
  const phase=ease((progress*3.1-Math.min(i,5-i))/1.1);
  if(!phase)continue;
  const left=edges[i],w=edges[i+1]-left;
  c.save();c.beginPath();c.rect(left-.5,236+(1-phase)*76,w+1,77);c.clip();
  // Draw at the same scale as the source, without deforming the bridge.
  const im=g.getAsset('most-sestaven');
  c.drawImage(im,0,(1-phase)*76,690,690*im.height/im.width);
  c.restore();
 }
 c.restore();
}
export function causeway(s,g,elapsed,ready,open) {
 const t=elapsed/bridgeSeconds(s),latch=ease((t-.45)/.55);
 const down=ease(t/.79);
 if(!ready||t<.85)dockTable(s,g,ready?down:0);
 else bridgeCrane(g.c,{sprite:(name,x,y,w,h,angle)=>g.image('old-'+name,x,y,w,h,{angle})},
  {tipX:865,tipY:116,unit:83});
 if(ready&&latch>0){
  deck(g,latch);
  if(latch<1)for(const d of [-1,1]){
   const x=640+(1-latch)*311*d;
   g.light(x,484,87,'#ffec85',.56);
   if(!s.reduced)g.flecks(x,488,t-.43);
  }
 }
 toolChest(g,open);
 if(g.getAsset('cartBody'))drawRoomRails(g,'P02',{variant:'B',latch:ready?latch:0});
}
export function littleOne(g,x,y,w=81,angle=0,flip=1,opacity=1){
 const c=g.c;
 c.save();c.globalAlpha*=opacity;c.translate(x,y);c.rotate(angle);
 // The same little streak is recognisable even on a dark ledge.
 if(g.getAsset?.('batWing')&&Math.abs(angle)<.8){
  const cell=g.quiet?2:Math.floor(g.t*13)%8;
  g.image('batWing',0,0,w,w,{flip,cut:[cell%4*192,(cell>>2)*192,192,192]});
  c.restore();return
 }
 g.image('bat',0,0,w,w*.81,{flip});
 const u=w*flip;
 g.line([[u*.043,-w*.195],[u*.071,-w*.139],[u*.114,-w*.165]],'#fff9e6',Math.max(1.7,w*.026));
 c.restore();
}
// Leave both P02 thresholds free even when the first fox is parked
// right under a doorway. Flight, hit target and encounter share one perch.
export function pupX(s,fox){
 const x=fox.x-17*fox.dir;
 if(s.e?.area!=='P02'&&s.id!=='P02')return x;
 const hover=clamp(x,243,1031);
 // While passing behind the jamb the pup may follow its own fox through it.
 return mix(x,hover,fox.opacity??1)
}
export function openingBox(s,g,t,i,fox) {
 const a=g.host('boxLedge'),b=a.x-4,base=a.y-86;
 const p=ease(t/.42);
 if(!i){
  const u=p*(1-ease((t-1.91)/1.07));
  for(const d of [-1,1]){
   const x=mix(b,b-116+d*62,u),y=mix(base,251,u);
   g.light(x,y,105,'#ffee83',.36*u);
   g.image('pad',x,y,46+39*u,62+91*u,{flip:-d,glow:11*u,angle:-.13*d*u});
  }
 }else{
  const k=ease(t/(s.reduced?1.13:2.41));
  const x=mix(b,pupX(s,fox),k)-Math.sin(k*Math.PI)*94;
  const y=mix(base,fox.y-131,k)-Math.sin(k*Math.PI)*132+Math.sin(g.t*6)*7;
  littleOne(g,x,y,65+16*k+39*Math.sin(k*Math.PI),.092*Math.sin(g.t*9),k>.74?fox.dir:-1);
 }
}
export function cling(g) {
 const [x,y]=g.builder.room.perch;
 littleOne(g,x,y+1.4*Math.cos(g.t*3),81,Math.PI-.09);
}
export function flight(s,g,a,ratio=0){
 const [x,y]=g.builder.room.perch||[0,0];
 const k=ease(ratio),angle=.092*Math.sin(g.t*9);
 const u=pupX(s,a),v=a.y-131+Math.sin(g.t*6)*7;
 if(k>=1)return cling(g);
 littleOne(g,mix(u,x,k)+Math.sin(k*Math.PI)*68,mix(v,y,k)-Math.sin(k*Math.PI)*88,
    81,angle+(Math.PI-.09)*ease((k-.68)/.31),k>.15?1:a.dir,a.opacity??1);
}
export function echoes(g,t) {
 const c=g.c;
 for(const n of [0,1]){
  const k=(t*.63+.52*n)%1;
  const x=mix(906,1113,k),y=mix(175,364,k);
  c.save();c.globalAlpha=Math.sin(k*Math.PI)*.82;
  c.lineWidth=4;c.strokeStyle='#ffec85';c.shadowColor='#efad40';c.shadowBlur=15;
  for(let j=0;j<3;j++){c.beginPath();c.arc(x,y,16+18*k+12*j,-.45,1.8);c.stroke()}
  c.restore();
 }
 g.light(1126,369,141,'#7cfff4',.29+.17*Math.sin(g.t*4));
}
export function tracedMap(g,fox,t){
 const a=g.host('echoChart'),k=ease(t/.73);
 if(!k)return;
 const w=a.width*k,h=a.height*k,x=mix(fox.x+32,a.x,k),y=mix(fox.y-19,a.y,k);
 g.image('relief',x,y,w,h,{glow:11});
 if(k<1)return;
 const u=ease((t-.79)/1.44),start=y-h*.182,tip=start+u*h*.431;
 const line=x+w*.114;
 g.line([[line,start],[line,tip]],'#5af8e6',3.3);
 g.light(line,tip,37,'#e6fff6',.81);
 if(u===1){const p=(t*1.1)%1;g.light(line,tip,13+p*69,'#94fff5',1-p)}
}
// The guide is the exact creature released at the vein. Other workers
// initially circle the eggs, then file from the nest back toward the winch.
export function colony(g,restored,s) {
 const path=g.builder.room.trail,t=s.reduced?0:g.t;
 if(!path)return;
 if(!restored){
  const ring=g.host('swarm'),co=Math.cos(ring.angle),si=Math.sin(ring.angle);
  for(let i=0;i<5;i++){
   const k=i*Math.PI*.4+t*.61;
   const a=Math.cos(k)*ring.width/2,b=Math.sin(k)*ring.height/2;
   const x=ring.x+a*co-b*si,y=ring.y+a*si+b*co;
   const turn=ring.angle+Math.atan2(ring.height*Math.cos(k),-ring.width*Math.sin(k));
   bug(g,i===2?2:1,x,y,i===2?50:41,1,turn,!s.reduced);
  }
  const h=g.host('guideBeetle'),w=s.world;
  const depart=w.mode==='leave'&&w.exit.to==='BX';
  const step=Math.max(clamp((w.center-365)/595),depart?ease((s.t-w.since)/.6):0);
  const x=mix(h.x,h.goal[0],step);
  const moving=step>0&&step<1;
  const frame=moving||t%4<1.6?0:t%4<2.8?2:3;
  const y=mix(h.y,h.goal[1],step)-(moving?Math.abs(Math.sin(t*16))*4:0);
  const opacity=1-ease((step-.88)/.12);
  g.light(x,y-38,85,'#dca2f7',opacity*.32);
  g.image('guideBeetle'+frame,x,y,h.width,h.height,{base:true,flip:-1,opacity});
  return
 }
 for(let i=0;i<7;i++){
  const k=(i/7+t*.072+.057)%1;
  const c=g.c;c.save();c.globalAlpha*=clamp(Math.min(k,1-k)*22);
  crawl(g,path,k,i===0?2:1,i===0?56:46);
  c.restore();
 }
}

// In the third station the fox is the only object which can light the
// broken seam. Its path runs from the tip of the tail to the hammer stamp.
export function vein(g,k) {
 const route=g.builder.room.trace;
 const [x,y]=route.at(-1),start=route[0];
 g.line(route,'#100d17',4.6);
 if(!k)return;
 const u=k*(route.length-1),i=Math.min(route.length-2,Math.floor(u));
 const tip=[0,1].map(d=>mix(route[i][d],route[i+1][d],u-i));
 const points=[...route.slice(0,i+1),tip];
 g.line(points,'#32bcc6',7);g.line(points,'#cdfef8',2.2);
 g.light(...tip,96,'#81ffff',.76);
 g.light(...start,65,'#82fff6',.4);
 const final=ease((k-.86)/.14);
 if(!final)return;
 g.light(x,y,141,'#ffc251',final*(.59+.14*Math.sin(g.t*4)));
 const im=g.getAsset('runeHammer');
 const z=im.width*.30;
 const c=g.c;
 c.save();c.beginPath();c.arc(x,y,22*final,0,Math.PI*2);c.clip();
 g.image('runeHammer',x,y,46*final,46*final,{cut:[im.width*.5-z*.5,im.height*.219-z*.5,z,z],glow:6});
 c.restore();
}
export function followLight(g,team,t) {
 const tail=team.at(-1),[x,y]=g.builder.room.trace[0];
 const k=ease(t/.67),back=ease((t-2.67)/.61);
 const u=k-back;
 tail.x=mix(tail.x,x+40,u);tail.y=mix(tail.y,y+34,u);
 tail.moving=u>0&&u<1;
 tail.dir=back>.04&&back<1?-1:1;
 if(k>.3)g.light(tail.x-40,tail.y-34,86,'#75fbff',.51*u);
 const pulse=ease((t-.72)/1.56);
 vein(g,pulse);g.party(team);
 if(pulse>.96)g.flecks(...g.builder.room.trace.at(-1),t-2.2);
}
