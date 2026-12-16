import {drawRoomRails} from '../revize/varianty/kolejiste/vrstva.js';
import {drawLoad} from './naklad.js';
// The camera, trolley masks and contact points share the coordinates of the
// original 792 x 442 painting. The matching plate has no wheels, cargo or
// cast shadow. Even a re-visit after delivery uses that same camera.
import {clamp,ease,mix} from './atelier.js';
import {flight} from './stopa.js';

function mask(c,points,draw){
 c.save();c.beginPath();
 for(const [x,y] of points)c.lineTo(x,y);
 c.closePath();c.clip();draw();c.restore();
}
const body=[[417,279],[493,279],[516,292],[511,321],[518,324],[517,334],[509,337],[503,338],[500,345],[432,345],[426,338],[411,337],[411,322],[419,322],[422,325]];
function vehicle(g,h,dx,left,right){
 const c=g.c,base=g.getAsset('preklad-pred'),empty=g.getAsset('preklad-prazdny');
 c.save();c.translate(dx,0);
 c.fillStyle='#120e0c77';c.beginPath();c.ellipse(h.cart[0],h.cart[1]+1,57,3.8,0,0,2*Math.PI);c.fill();
 mask(c,body,()=>c.drawImage(base,0,0));
 // Cut an actual empty opening out of the rim. Draw the two objects behind
 // the front lip, so neither the paint nor the cargo ever floats above it.
 const mouth=[[420,281],[492,281],[509,292],[429,292]];
 mask(c,mouth,()=>c.drawImage(empty,534,259,71,4,419,280,92,14));
 for(const side of [-1,1]){
  const t=side<0?left:right;
  if(t<0)continue;
  const x=mix(h.from-68,h.cart[0]+side*18,t);
  const y=mix(327,281,t)-76*Math.sin(t*Math.PI);
  c.save();
  if(t>.75){c.beginPath();c.rect(397,155,134,137);c.clip()}
  g.image('pad',x,y,28,44,{flip:-side,angle:-.22*side*(1-t),glow:4*Math.sin(t*Math.PI)});
  c.restore();
 }
 for(const [x,y]of h.wheels){
  c.save();c.translate(x,y);c.rotate(dx/11.9);
  c.beginPath();c.arc(0,0,12.1,0,2*Math.PI);c.clip();
  c.drawImage(base,-x,-y);c.restore();
 }
 c.restore();
}
function railPaint(g,h,open){
 const c=g.c,old=g.getAsset('preklad-pred'),flipped=g.getAsset('preklad-po');
 if(!open){
  mask(c,[[516,314],[594,315],[618,365],[610,381],[529,377]],()=>c.drawImage(old,0,0));
  mask(c,[[662,165],[745,165],[745,326],[661,327]],()=>c.drawImage(old,0,0));
 }else{
  const [x,y,w,d]=h.gate;
  // Same timber lintel. Only the space *behind* its columns opens.
  mask(c,[[x,y+30],[x+24,y],[x+w-20,y],[x+w,y+26],[x+w,y+d],[x,y+d]],()=>{
   g.image('preklad-prazdny',x+w*.5,y+d*.5,w+30,d+3,{cut:[676,156,104,157]});
  });
  mask(c,[[302,245],[397,223],[395,325],[301,325]],()=>c.drawImage(flipped,0,0));
  // The two actual plates fitted by hand, one at the end of each rail.
  for(const [i,y] of [337,356].entries())g.image('coupler',h.fracture[0]+(i?12:-9),y,56,14);
 }
}
export function railway(s,g,action){
 const c=g.c,h=g.host('freightStage'),open=s.trip.flags.has('P03');
 const loaded=s.trip.flags.has('P03-obhlidka')||s.trip.cartReady;
 if(g.getAsset('newFreight')){
  const horn=g.host('quayHorn');
  g.backdrop('newFreight');
  g.image('horn',horn.x,horn.y,horn.width,horn.height,{flip:-1});
  drawRoomRails(g,'P03',{variant:'B',repaired:open});
  return;
 }
 g.backdrop('freightRail');
 c.save();c.translate(h.x-h.width/2,h.y-h.height/2);
 c.scale(h.width/h.spriteWidth,h.height/h.spriteHeight);
 railPaint(g,h,open);
 if(!open&&!g.getAsset('cartBody')){
  const u=action?.u??(loaded?1:0);
  vehicle(g,h,(1-u)*(h.from-h.cart[0]),action?.left??(loaded?1:-1),action?.right??(loaded?1:-1));
 }
 c.restore();
}
function pack(s,g,team,progress){
 const hero=team[0],pup=team.at(-1),q=ease(progress);
 for(const a of team){
  a.dir=1;
  const x=a.x;
  a.x=mix(x,a===pup?860:x+111,q);
  a.y=g.builder.y(a.x)+(a.fox?4:0);
  if(a===pup&&g.getAsset('cartBody'))a.y=mix(a.y,629,ease(q*3));
  a.moving=q>0&&q<1;
 }
 if(q===1){
  pup.y+=2*Math.sin(s.t*6);
  g.light(pup.x+28,pup.y-26,32,'#fff5b4',.16+.1*Math.cos(g.t*5));
 }
 if(!progress)hero.pose=8;
 drawLoad(s,g,team,{roll:q});
 g.party(team);
 if(!s.trip.flags.has('P06'))flight(s,g,team[1]);
}
export function loadCart(s,g,team,age){
 const w=s.world,waiting=w.mode==='pipe';
 const t=waiting?4:age*(s.reduced?1.52:1);
 const roll=ease((t-1.42)/1.07);
 const part=start=>t<start?-1:ease((t-start)/.65);
 railway(s,g,{u:roll,left:part(.02),right:part(.65)});
 const cargo=g.getAsset('cartBody');
 for(const [i,at] of (cargo?[.05,1.26,1.9,2.52]:[.62,1.26,1.45,2.46]).entries()){
  if(waiting||t<at||w.knocks>i)continue;
  s.fx(i===2?'retez':i===3?'brzda':'kov',.15);w.knocks=i+1;
 }
 pack(s,g,team,cargo?t/1.26:(t-1.42)/1.36);
 if(t>2.42){
  const h=g.host(g.getAsset('newFreight')?'quayHorn':'freightHorn'),k=(s.t*.95)%1;
  g.light(h.x,h.y,61,'#ffb74b',.26);
  if(!s.reduced){
   const c=g.c;c.save();c.lineWidth=3;c.strokeStyle='#ffeca5';c.globalAlpha=.88*(1-k);
   c.beginPath();c.arc(h.x+9,h.y,28+k*54,Math.PI-.74,Math.PI+.74);c.stroke();c.restore();
  }
 }
 return !waiting&&t>=2.78;
}
export function dispatchPlan(s,g,team){
 const w=s.world,t=s.t-w.since,p=g.host('freightNote');
 const v=s.voice;
 // Follow speech if it is playing. Silent and reduced motion modes have
 // their own readable rhythm and never wait for the audio system.
 if(w.blueprint==null&&(v==='p01.4'||v==='brum-kovarna-navod-v4'||t>(s.reduced?1.15:2.24)))w.blueprint=t;
 const now=t-(w.blueprint??Infinity),k=ease(now/(s.reduced?.15:.64));
 if(k<1){
  railway(s,g);pack(s,g,team,1);
  const h=g.host(g.getAsset('newFreight')?'quayHorn':'freightHorn');
  g.light(h.x,h.y,113,'#ffdf89',.42+.2*Math.cos(t*7));
 }
 if(k>0){
  const c=g.c;
  if(!w.note){s.fx('odil',.12);w.note=true}
  c.save();c.beginPath();c.rect(p.x-k*p.width*.5,p.y-p.height*.5,p.width*k,p.height);c.clip();
  g.backdrop('sablona');
  const h=g.host('freightSmith');
  if(w.smith==null&&(v==='brum-kovarna-navod-v4'||now>1.36))w.smith=now;
  const l=ease((now-(w.smith??Infinity))/.51);
  if(l>0){
   g.light(h.x,h.y,h.width*.83,'#ffba46',.57*l);
   g.image('smithWoman',h.x,h.y+35*(1-l),h.width,h.height,{opacity:l,glow:14});
  }
  c.restore();
 }
 g.button('shot','Zpět k vozíku',p.x,p.y,p.width,p.height);
 return t>6.67&&(!s.speaking||t>42);
}
