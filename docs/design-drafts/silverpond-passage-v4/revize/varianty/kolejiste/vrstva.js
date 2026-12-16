/* Autorský náhled. Volat po malbě a usazené mostovce, před vozem i družinou.
 * Žádná pravidla hry ani ukládání. Původní kolej s výhybkou v úloze se nemění. */
import data from './scenes.json' with {type:'json'};
import {pitch,wheel} from '../koleje/model/osy.js';

const hosts=Object.fromEntries(data.elements.map(item=>[item.id,item]));
export const railArt={
 'kolej-praskla':'../../../pribeh/zabery/kolej-praskla.webp',
 'kolej-spojena':'../../../pribeh/zabery/kolej-spojena.webp'
};
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const mix=(a,b,t)=>a+(b-a)*t;
const path=(c,p)=>{c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.closePath()};
function fill(c,p,color,edge,w=.9){
 path(c,p);c.fillStyle=color;c.fill();
 if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
}
function line(c,p,color,w=1){
 c.beginPath();for(const [x,y] of p)c.lineTo(x,y);
 c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function gradient(c,x,y,u,v,stops){
 const g=c.createLinearGradient(x,y,u,v);
 for(const [at,color] of stops)g.addColorStop(at,color);return g;
}
function disc(c,x,y,r,color){
 c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
function material(c,im,sx,sy,sw,sh,x,y,w,h,opacity=1){
 if(!im)return;
 const m=im.width/828;
 c.save();c.globalAlpha*=opacity;c.drawImage(im,sx*m,sy*m,sw*m,sh*m,x,y,w,h);c.restore();
}

// loadP02.rail is the surveyed contact of the two NEAR wheels, not the
// centre of the sleepers. Project the other side of the axle in the same
// camera as the sprite. Its tangent changes at the two portal ramps.
export function section(row,x){
 const {rail,height}=row;
 let i=1;
 while(i<rail.length-1&&x>rail[i][0])i++;
 const [a,b]=rail[i-1],[u,v]=rail[i],slope=(v-b)/(u-a);
 const y=b+(x-a)*slope,span=wheel.track*2*height/80;
 const inv=1/Math.hypot(slope,pitch);
 const shift=span*slope*inv,dy=span*pitch*pitch*inv;
 return {x,y,slope,shift,dy,farY:y-dy-shift*slope};
}
export function bridgeGap(g,latch=0){
 const a=hosts.bridgeEnds,deck=hosts.deck,h=g.host('supportDeck');
 const scale=Math.min(h.width/deck.width,h.height/deck.height);
 // These are the stone lips, not the wider brass flanges that overlap them.
 // Match the six-block lift. The two middle blocks rise last. Until their
 // top face clears the far rail, both running surfaces stop at the seam.
 const outer=(deck.x-deck.stone[2])*scale;
 const inner=(deck.stone[4]-deck.x)*scale;
 const clearance=ease((latch-.977)/.023);
 const side=half=>mix(a.width/2,half,ease((latch-.73)/.247))*(1-clearance);
 return [h.x-side(outer),h.x+side(inner)];
}
export function stopX(g,room,x,repaired=false,parked=false){
 const r=g.host('load'+room);
 if(room==='P03'&&parked)return r.dock;
 return Math.min(x,repaired?r.rail.at(-1)[0]-r.height*.69:r.stop);
}

function lightOnTrack(g,x){
 const lights=g.builder?.room?.light??g.lights??[];
 return Math.max(0,...lights.map(([u])=>Math.exp(-((x-u)**2)/(hosts.bridgeEnds.lampRadius**2))));
}
function join(c,sprite,x,y,w,bronze){
 c.save();c.translate(x,y);
 c.fillStyle='#160c08bb';c.fillRect(-w/2-.6,-1.7,w+1,4.7);
 fill(c,[[-w/2,-1.4],[w/2,-1.4],[w/2,1.8],[-w/2,1.8]],bronze?'#a3672a':'#5f5552','#1b1314',.65);
 line(c,[[-w/2,1.2],[w/2,1.2]],bronze?'#f7cd79':'#9c9491',.69);
 disc(c,0,-.55,1.8,'#25160e');disc(c,.1,-.9,1.37,bronze?'#fad581':'#ac9890');
 material(c,sprite,108,322,49,29,-2.14,-2.36,4.28,2.52,.88);
 c.restore();
}

// One tie in local tangent axes. Crops are grain samples, never a repeated
// flat sprite of the complete rails. The end grain and cut bevel stay separate.
function sleeper(g,row,x,index,bronze,plate){
 const c=g.c,im=g.getAsset('kolej-praskla'),a=section(row,x),light=lightOnTrack(g,x);
 const w=plate?10.9:bronze?10.3:8.6;
 const skew=-(a.shift+(640-x)*.005)/(a.dy+a.shift*a.slope);
 c.save();c.transform(1,a.slope,skew,1+skew*a.slope,a.x,a.y);
 const top=a.farY-a.y-(plate?4.7:5.7),toe=plate?7.2:7.7;
 const h=plate?3.5:4.7;
 fill(c,[[-w-1.6,top+1],[w,top],[w+3.1,toe+h+2],[-w-.8,toe+h+2]],'#110c1480');
 const face=[[-w,top],[-w+.74,top-1],[w-.5,top],[w,toe-.7],[w-1,toe],[-w,toe]];
 fill(c,face,'#915026','#160d0d',1.45);
 c.save();path(c,face);c.clip();
 {
  const offset=(index*23)%135;
  material(c,im,30+offset,376,27,29,-w,top-1,w*2,toe-top+2,.72);
  for(let i=0;i<5;i++){
   const u=-w+2+((index*41+i*17)%(Math.floor(w*2)-3));
   line(c,[[u,top],[u+.6,top*.38],[u-.5,toe]],i%2?'#361709a8':'#ffc17560',.62);
  }
  c.fillStyle=gradient(c,0,top,0,toe,[[0,'#32130f8a'],[.4,'#6531108a'],[.65,'#d271211d'],[1,'#963a0f4e']]);
  c.fillRect(-w,top,w*2,toe-top);
 }
 c.fillStyle=light>.4?'#ffc86330':'#29161514';c.fillRect(-w,top,w*2,toe-top);
 c.restore();
 fill(c,[[-w,toe],[w,toe-.3],[w-.25,toe+h],[-w+.5,toe+h]],'#40221a','#180f10',1.15);
 material(c,im,24+(index*37)%132,416,28,21,-w+.5,toe+.3,2*w-1,h-.6,.81);
 line(c,[[-w+.6,toe],[w-.2,toe-.38]],light>.3?'#eba252':'#b3764b',.76);
 if(plate)for(const d of [-1,1]){
  const u=d*(w-1.6);
  line(c,[[u,top],[u,toe],[u,toe+h-1]],'#563118',2.4);
  line(c,[[u,top],[u,toe]],'#cb9252',1.1);
 }
 for(const y of [a.farY-a.y,0]){
  c.fillStyle='#180b1095';c.fillRect(-w,y+.9,w*2,4.8);
 }
 c.restore();
}
function rail(g,row,far,bronze){
 const c=g.c,ends=row.rail;
 const first=ends[0][0],last=ends.at(-1)[0];
 const points=ends.map(([x,y])=>[x,far?section(row,x).farY:y]);
 const at=dy=>points.map(([x,y])=>[x,y+dy]);
 const strip=(y,z,color)=>fill(c,[...at(y),...at(z).reverse()],color);
 const metal=gradient(c,first,0,last,0,[
  [0,'#1b1721'],[.046,'#66595b'],[.13,'#fff0c1'],[.175,'#c69763'],[.286,'#9b8a76'],[.346,'#aecdd4'],
  [.437,'#7f909c'],[.516,'#b9edff'],[.589,'#7494a7'],[.69,'#b7d0cd'],[.736,'#9a8b80'],
  [.85,'#f3c885'],[.879,'#ffecb3'],[.952,'#736057'],[1,'#231d24']]);
 strip(-2.2,6.45,'#110e1399');
 strip(-3.1,5.3,'#151116');
 strip(1.7,4.2,'#352f2f');
 line(c,at(3.78),'#5f5653',.63);
 strip(-2.2,.7,metal);
 strip(-2.2,.3,'#fff2d13d');
 line(c,at(.2),'#fffae4ef',1.09);
 line(c,at(-1.55),'#fff7cd6e',.51);
 // Cast-iron fishplates tie adjacent lengths together. Keep the tread flush.
 const im=g.getAsset('kolej-spojena'),step=bronze?196:168;
 const mid=g.host('supportDeck').x;
 for(let i=-2;i<=2;i++){
  const x=mid+step*i,p=section(row,x),y=far?p.farY:p.y;
  c.save();c.translate(x,y);c.rotate(Math.atan(p.slope));
  c.fillStyle='#191212';c.fillRect(-.67,-2.3,1.34,6.6);
  material(c,im,245,261,347,78,-10,.69,20,4.5);
  c.restore();
 }
}
// Sample the six original bridge blocks separately. Their edges and shading
// line up with the vertical stone faces below. Preserve the bronze frame.
function paving(g,latch){
 const c=g.c,deck=hosts.deck,h=g.host('supportDeck'),im=g.getAsset('most-sestaven');
 if(!im||latch<=0)return;
 const scale=Math.min(h.width/deck.width,h.height/deck.height),unit=im.width/h.width;
 c.save();c.translate(h.x,h.y);c.scale(scale,scale);c.translate(-deck.x,-deck.y);
 const project=x=>deck.x+(x-deck.x)*.899;
 for(let i=0;i<6;i++){
  const phase=ease((latch*3.1-Math.min(i,5-i))/1.1);if(phase<.04)continue;
  const a=deck.stone[i],b=deck.stone[i+1];
  const y=236.55,top=y+((1-phase)*76),left=project(a),right=project(b);
  const p=[[left,top],[right,top],[b,top+16.8],[a,top+16.8]];
  const start=Math.min(left,a),width=Math.max(right,b)-start;
  c.save();
  c.beginPath();c.rect(start,236,width,18);c.clip();path(c,p);c.clip();
  c.drawImage(im,(a+5)*unit,(266+i%3)*unit,(b-a-10)*unit,15*unit,start,top,width,17);
  c.fillStyle=gradient(c,a,top,a,top+17,[[0,'#55668261'],[.47,'#6058551d'],[1,'#130d1d24']]);
  c.fillRect(start,top,width,17);c.restore();
  if(phase>.99){
   line(c,[[left,y],[right,y]],'#d6c6a9',.44);
   line(c,[[left,y],[a,y+16.8]],'#2a201f',.94);
  }
 }
 c.restore();
}
function bridge(g,bronze,latch){
 const row=g.host('loadP02'),path=row.rail,c=g.c,a=hosts.bridgeEnds;
 const mid=g.host('supportDeck').x,first=path[0][0],last=path.at(-1)[0];
 const [left,right]=bridgeGap(g,latch);
 paving(g,latch);
 c.beginPath();c.rect(first,0,left-first,720);c.rect(right,0,last-right,720);c.clip();
 c.save();c.lineJoin='round';
 for(const shift of [0,-wheel.track*2*pitch*row.height/80]){
  line(c,path.map(([u,v])=>[u,v+shift+5.25]),'#160d1872',5.9);
 }
 // In B, timber ties align with the brass edging of the restored deck.
 // Approach sleepers stay on the rock.
 const slots=bronze?
  [...[18,61,103,145,185,217].flatMap(d=>[mid-d-a.deckWidth/2,mid+d+a.deckWidth/2]),
   ...a.archedTies.map(d=>mid+d)]:
  Array.from({length:29},(_,i)=>mid+37*(i-14));
 for(const [i,x] of slots.entries()){
  if((x-9<first)||(x+9>last)||(x-14>left&&x+14<right))continue;
  sleeper(g,row,x,i,bronze,bronze&&Math.abs(x-mid)<a.deckWidth/2);
 }
 rail(g,row,true,bronze);rail(g,row,false,bronze);
 // Draw the tabs on the front face, ahead of the metal web.
 for(const x of slots)for(const d of [0,1]){
  const a=section(row,x);
  join(c,g.getAsset('kolej-praskla'),x+(d?a.shift:0),a.y-(d?a.dy:0)+4.8,bronze?10:7.8,bronze);
 }
 if(latch<1){
  for(const [edge,d] of [[left,-1],[right,1]]){
   const a=section(row,edge);
   for(const y of [a.y,a.farY]){
    fill(c,[[edge,y-2.6],[edge,y+4],[edge+d*4,y+4],[edge+d*4,y-.3]],'#261615','#170e0c',.76);
    line(c,[[edge+d*4,y-.3],[edge,y-2.6]],'#fbc17f',1.1);
   }
  }
 }
 for(const [u,v] of [[first,first+84],[last,last-84]]){
  const shade=gradient(c,u,0,v,0,[[0,'#070716bc'],[.4,'#0f102457'],[1,'#18192800']]);
  c.fillStyle=shade;c.fillRect(Math.min(u,v),436,84,66);
 }
 c.restore();
}

// Reveal the tie from the approved hall itself. A strip between the rails
// captures its perspective, wood grain, and the lamplight on the stone next
// to it. Only the two small gaps are exposed. The rest of the painting,
// including the original lower edge of the sleeper, stays untouched.
function timber(g,seat,y,bronze){
 const c=g.c,im=g.getAsset('newFreight'),a=hosts.gap;
 const [sx,sy,sw,sh]=a.timber,sourceY=sy+sh/2,dx=a.tieShear;
 const half=bronze?15:12;
 c.save();
 c.beginPath();c.rect(-half,-6,half*2,18.3);c.clip();
 if(im){
  const z=im.width/1280;
  c.save();
  c.transform(1,0,dx,1,dx*(y-sourceY),0);
  c.drawImage(im,sx*z,sy*z,sw*z,sh*z,sx-seat.x,-6,sw,18.35);
  c.restore();
 }
 // Cast the shadow across the timber, without blackening the visible floor.
 c.fillStyle=gradient(c,-half,0,half,0,[[0,'#1b0c0ea3'],[.32,'#32180904'],[.62,'#fad98b15'],[1,'#1b0c0e8c']]);
 c.fillRect(-half,-6,half*2,18.3);
 c.restore();
}
function fracture(g,seat,y,bronze){
 const c=g.c,hw=seat.width*(bronze?.36:hosts.gap.holes);
 c.save();c.translate(seat.x,y);
 timber(g,seat,y,bronze);
 for(const d of [-1,1]){
  const hole=d*hw,tip=hole-d*(bronze?5.7:5.63);
  const x=d*(bronze?18:15);
  const cut=[[tip-1.6*d,-5.24],[tip,-1.7],[tip-1.3*d,.8],[tip+.73*d,4.2],
   [tip+.9*d,6],[tip-2.6*d,9.74]];
  const p=[[x,-5.24],...cut,[x,9.74]];
  // Match the exact colour of the original crown and extend its highlight
  // to the torn lip. The sides of the rails have no artificial vertical seam.
  fill(c,p,gradient(c,0,-5.24,0,9.74,[
   [0,'#1d1510'],[.09,'#171011'],[.15,'#9b8a73'],[.30,'#f4e3c9'],[.39,'#ddd4c6'],
   [.46,'#272123'],[.77,'#39333a'],[1,'#0e0809']]));
  line(c,[[x,-.65],[tip,-.65]],'#fff9e7',1.22);
  line(c,cut,'#160d0b',2.52);
  line(c,cut.map(([u,v])=>[u+d*.53,v]),bronze?'#ffcd79':'#efe0c2',1.1);
  line(c,[[tip,.7],[tip+d*2.7,.3],[tip+d*4,-1.4]],'#443133',.74);
  disc(c,hole,4.22,3.8,bronze?'#ae753e':'#8c7865');
  disc(c,hole,3.8,3.12,'#150c0b');disc(c,hole,3.5,2.4,'#08070c');
  if(bronze){
   // Cast iron returns to the web behind the two lugs, away from the split.
   line(c,[[hole+d*4,7.66],[d*27,7.66]],'#8f633f',.73);
   line(c,[[hole+d*4,8.48],[d*27,8.48]],'#231315',.83);
  }
 }
 c.restore();
}
function fastened(g,seat,y,bronze){
 const c=g.c,im=g.getAsset('kolej-spojena'),w=seat.width+(bronze?6:0);
 c.save();c.translate(seat.x,y+4.4);
 c.fillStyle='#190d0caa';c.beginPath();c.roundRect(-w/2,-5.7,w,12.4,4);c.fill();
 if(bronze&&im){
  c.save();c.beginPath();c.roundRect(-w/2,-5.25,w,10.5,4.7);c.clip();
  material(c,im,248,265,341,68,-w/2,-5.25,w,10.5);c.restore();
 }else{
  g.image('coupler',0,0,w,seat.height);
  for(const d of [-1,1]){
   const x=d*seat.width*.294;
   c.save();c.beginPath();c.arc(x,0,3.99,0,Math.PI*2);c.clip();
   material(c,im,282,276,51,50,x-4,-4,8,8);c.restore();
  }
 }
 c.restore();
}
function freight(g,bronze,repaired){
 const seat=g.host('couplerSeats');
 for(const y of [seat.far,seat.y]){
  if(repaired)fastened(g,seat,y,bronze);
  else fracture(g,seat,y,bronze);
 }
}
export function drawRoomRails(g,room,{variant='A',repaired=false,latch=Number(repaired)}={}){
 const c=g.c;
 c.save();c.lineJoin='round';c.lineCap='round';
 if(room==='P02')bridge(g,variant==='B',latch);
 if(room==='P03')freight(g,variant==='B',repaired);
 c.restore();
}
