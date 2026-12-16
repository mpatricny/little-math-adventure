// Foreground of the last natural caves. Both directions use the same
// thresholds and platform. This little hand winch does not bypass the
// calibrated car and beetle cage of the main shaft.
import {clamp,ease,mix} from './atelier.js';
import {station,bug} from './sachta.js';

const winch=['shortDeck','shortGear','shortLever','shortWinch'];
export const deepGoods={
 D04:winch,
 D05:['tip','starPick','deepCreatures'],
 D06:['wetStone','wetStoneB','handLens','lamp','deepCreatures'],
 DX:['lamp','handLens','fossilGrip'],
 D07:winch,D08:['handLens','deepCrystal','lod','kamen-na-dlani','prazdna-dlan'],
 'K05-domu':['prop:brum'],'K00-domu':['terasa-svetla','exportCart','cartWheel','terraceCar','deepCrystal','worker','queenWorker','prop:brum']
};
function ripples(g,x,y,w,k){
 if(k<=0||k>=1)return;
 const c=g.c;
 c.save();c.globalAlpha=.72*(1-k);
 c.lineWidth=1.6;c.strokeStyle='#a1edff';c.beginPath();
 c.ellipse(x,y,k*w,k*w*.2,0,0,Math.PI*2);c.stroke();c.restore();
}
export function leak(g){
 for(let i=0;i<38;i++){
  const t=(g.t*(1.09+i%5*.03)+i*.194)%1;
  const [x,y,w,h]=i<20?[434,369,46,129]:[470,188,23,176];
  const a=x+(i%7)*w/7-27*t,b=y+t*t*h;
  g.line([[a,b],[a-1,b+3+13*t]],i%2?'#9edbff48':'#53bfeb3e',1.45);
 }
 for(let i=0;i<5;i++){
  const u=g.quiet?0:(g.t*.46+i*.29)%1,x=510+64*i,p=clamp(u/.67);
  const y=114+(i%2)*120;
  if(u<.67)g.line([[x,y+p*p*(517-y)],[x,y+p*p*(517-y)-12*p]],'#bcf7ffbf',2.2);
  else ripples(g,x,519,27,(u-.67)/.33);
 }
}
export function water(g,pond=true){
 const low=pond?418:444;
 for(let i=0;i<43;i++){
  const t=(g.t*.21+i*.7193)%1;
  const u=.07+.87*(i*.7321%1);
  const x=(pond?658:533)+u*(pond?469:495)+17*t;
  const y=low+((i*.823)%1)*(pond?131:109);
  if(pond&&y>500&&x<772)continue;
  const c=g.c;
  c.save();c.globalAlpha=.36*Math.sin(Math.PI*t);
  const w=(pond?21:34)*(1+Math.sin(i*8)*.46);
  g.line([[x-w,y],[x,y+1.23*Math.sin(t*7)],[x+w*.48,y]],Math.abs(x-(pond?934:840))<87?'#ffc665':'#8defff',1.68);
  c.restore();
 }
 if(pond){
  for(const [i,[x,y]]of [[811,295],[1050,272],[949,174]].entries()){
   const p=.25+.19*Math.cos(g.t*3-i*2.7);
   g.light(x,y,i===2?123:66,'#ffb541',p);
   g.light(x,477+(i%2)*30,81,'#78fff0',p*.81);
  }
  ripples(g,936,454,76,(g.t*.58)%1);
 }
}
// The waypoints for feet are also the centres of the dry tops.
export function stones(g,t=Infinity){
 const ends=g.builder.room.way.DX.slice(1,-1);
 for(let i=ends.length-1;i>=0;i--){
  const [x,y]=ends[i],k=clamp((t-.35*i)/.84);
  const w=126-i*6;
  if(!k)continue;
  const c=g.c;c.save();
  c.beginPath();c.rect(x-w*.53,y-w,w*1.06,w*1.34);c.clip();
  g.image(i===3?'wetStoneB':'wetStone',x,y+5+(1-ease(k))*92,w,96,{flip:i===1?-1:1});
  c.restore();
  if(k<1){
   ripples(g,x,y+22,w*.8,k);g.light(x,y+21,97,'#64ffff',.46*Math.sin(k*Math.PI));
  }
 }
}
function mechanism(g,k=1,spin=0){
 const x=347,y=569;
 const angle=-.68+1.32*ease(k);
 const reach=75;
 const dx=x+51+reach*Math.sin(angle),dy=y-20-reach*Math.cos(angle);
 const c=g.c;c.save();
 c.translate(x+51,y-20);c.rotate(angle);
 g.image('shortLever',0,-reach*1.19,64,reach*2.65);
 c.restore();
 g.image('shortWinch',x,610,165,141,{base:true});
 g.image('shortGear',x-1,541,66,66,{angle:spin});
 g.light(dx,dy,36,'#ffb94b',.18+.08*Math.sin(g.t*4));
}
const span={D04:{x:512,y:611,w:267},D07:{x:758,y:590,w:283}};
const sideOf=id=>id==='D07'?'D04':'D07';
export const freightPath=(a,b)=>a in span&&sideOf(a)===b;
export const waitingX=area=>span[area].x;
function deck(g,id,y){
 const {x,w}=span[id],c=g.c;
 const high=id==='D07';
 const end=high?y+4:y+36;
 c.save();
 if(high){
  for(const side of [-1,1]){
   const u=x+side*w*.402;
   g.line([[u,-4],[u,end]],'#201511',7);
   for(let v=end;v>=-25;v-=18){
    c.strokeStyle='#a88962';c.lineWidth=2.2;
    c.beginPath();c.ellipse(u,v,4.4,8.2,0,0,Math.PI*2);c.stroke();
    g.line([[u,v-13],[u,v-7]],'#ffe0a2',2);
   }
  }
 }else{
  // At the upper stop the ropes continue into the opening below the track.
  c.fillStyle='#061322ed';c.beginPath();c.ellipse(x,626,w*.53,32,0,0,Math.PI*2);c.fill();
  for(const side of [-1,1]){
   const u=x+side*w*.406;
   if(y<668)g.line([[u,y+16],[u,640]],'#a88851',5);
  }
 }
 if(y>-84)g.image('shortDeck',x,y+11,w,108);
 c.restore();
}
export function shortStation(s,g,t=Infinity){
 const here=s.e.area;
 if(here==='D07'){
  const ready=s.trip.flags.has('D07'),k=ready?clamp((t-.28)/1.71):0;
  mechanism(g,ready?clamp(t/.39):0,ease(k)*8.8);
  if(k)deck(g,here,mix(-57,span.D07.y,ease(k)));
  const c=g.c;c.save();c.globalAlpha=.34+.33*Math.sin(g.t*2.6);
  g.light(271,188,156,'#70fcff',.4);
  c.restore();
 }else if(here==='D04'&&s.trip.flags.has('D07'))deck(g,here,span.D04.y);
}
export function deepProps(s,g){
 const area=s.e.area;
 if(area==='D04'||area==='D07')shortStation(s,g);
 if(area==='D05')leak(g);
 if(area==='D06'){
  water(g);
  if(s.trip.flags.has('D06')){
   stones(g);
   if(!s.trip.flags.has('DX'))g.light(1215,366,119,'#ffaf3e',.31+.14*Math.cos(g.t*3.1));
  }
 }
 if(area==='DX'){
  water(g,false);
  g.light(862,294,173,'#ffb82b',.19+.13*Math.cos(g.t*3.5));
 }
 if(s.id==='K05-domu')g.image('prop:brum',310,615,121,105,{base:true});

 if(s.id==='K00-domu')home(s,g);
}
// The wheels and axle share a single centre, and spin from distance travelled.
export function parcel(g,x,y,w,angle){
 const c=g.c;
 const a=w*.141;
 c.save();c.fillStyle='#2d160956';c.beginPath();c.ellipse(x,y-1,w*.44,6,0,0,Math.PI*2);c.fill();c.restore();
 const cx=x-.144*w,cy=y-a;
 g.image('exportCart',cx,cy-w*.269,w,w);
 g.image('cartWheel',x,cy,2*a,2*a,{angle});
 g.light(x,cy-.46*w,29,'#ffe87b',.26+.09*Math.sin(g.t*3.1));
}
export function home(s,g,t=Infinity){
 const stage=g.host('terraceCar'),c=g.c,w=s.world;
 if(t!==Infinity)w.haulAt??=w.since;
 const song=w.haulAt==null?0:Math.max(0,s.t-w.haulAt);
 const p=ease((song-1)/5.09);
 const x=stage.x,y=stage.y+stage.height*p;
 c.save();c.beginPath();c.rect(x-stage.width*.55,0,stage.width*1.1,stage.y+2);c.clip();
 g.image('terraceCar',x,y,stage.width,stage.height,{base:true});
 g.light(x,y-stage.height*.53,84,'#ffc540',.2+.11*Math.sin(g.t*3));
 c.restore();
 const pos=g.host('homeSage');
 g.image('sage',pos.x,pos.y,124,pos.height,{base:true,flip:-1});
 const v=g.host('parcel');
 if(t!==Infinity||!s.trip.flags.has('K00-domu')){
  const move=s.trip.flags.has('K00-domu')?ease((t-.18)/3.3):0;
  const u=mix(v.x,23,move),base=mix(v.y,508,move)+17*Math.sin(Math.PI*move);
  c.save();c.globalAlpha=1-ease((move-.78)/.22);
  parcel(g,u,base,v.width*(1-.35*move),(u-v.x)/(v.width*.14));c.restore();
 }
 for(let i=0;i<6;i++){
  const h=((g.t*.093+i/6)%1),fly=i===2;
  const u=1080-14*Math.sin(Math.PI*h)+4*Math.cos(h*67),v=676-h*729;
  bug(g,fly?2:1,u,v,fly?27:23,-1,1.44,true);
 }
 for(let i=0;i<14;i++){
  const q=(g.t*.264+i/14)%1;
  g.light(287+32*q+7*Math.sin(q*7),309-118*q,9+16*q,'#fde9ee',.16*(1-q));
 }
 for(const [i,u]of [782,844,916].entries()){
  for(let n=0;n<6;n++){
   const k=(g.t*1.39+i*.44+n/6)%1;
   g.line([[u,478+25*k],[u+.5,480+25*k]],'#8beaffb3',3);
  }
  ripples(g,u,510,20,(g.t*.89+.33*i)%1);
 }
 g.light(392,471,72,'#ffb74a',.28+.07*Math.sin(g.t*7.7));
}
export function freight(s,g,t,team,arriving){
 const id=s.e.area,{x,y}=span[id];
 const p=clamp(t/(s.reduced?.73:2.86));
 const u=arriving?1-p:p;
 const climb=ease((u-.015)/.48),travel=ease((u-.49)/.5);
 const lift=y+(id==='D04'?143:-623)*travel;
 g.backdrop(s.world.plate);station(g,id,s.trip.flags);
 if(id==='D07')mechanism(g,1,travel*9);
 const c=g.c;c.save();
 if(id==='D04'){
  c.beginPath();c.rect(0,0,1280,655);c.clip();
 }
 deck(g,id,lift);
 const spots=team.map((a,i)=>{
  const k=ease((climb-i*.048)/.85);
  const px=x+(i-(team.length-1)/2)*57;
  const py=lift-(a.fox?5:12);
  return {...a,x:mix(a.x,px,k),y:mix(a.y,py,k)-12*Math.sin(Math.PI*k),h:a.h*(1-.12*k),
   dir:arriving?-1:1,moving:k>0&&k<1};
 });
 g.party(spots);c.restore();
 c.save();c.globalAlpha=ease((travel-.44)/.55);
 c.fillStyle='#03101f';c.fillRect(0,0,1280,720);c.restore();
 return p===1
}
