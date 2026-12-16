// Discoveries stay in their rooms. A moving reveal always uses the same
// camera and returns the party to the point from which they inspected it.
import {clamp,mix,ease,smooth} from './atelier.js';
import {seat,cage,crawl,bug,station} from './sachta.js';
import {mob} from './zvirata.js';
import {grantSurveyShield} from './vystroj.js';
import {bands} from './sklo.js';
const assets={
 N01:['runeHammer','tip','starPick'],N02:['clamp','sealStar'],N03:['lensSeat'],
 NX:['scrollCase','surveyShield','lamp'],N04:['handLens','lensSeat','clamp'],
 N05:['lamp'],N06:['handLens','relief'],G00:['secondHalf'],
 D00:['secondHalf','depth','relief'],D01:['serviceWheel','runeHammer','handLens'],
 D02:['ringPost','blueScree'],D03:['clamp'],D04:['old-cart','serviceWheel']
};
const length={N01:2.7,N02:3.18,N03:2.59,NX:2.8,N04:3.17,N05:14.5,N06:5.72,
 G00:4.73,D00:4.82,D01:2.8,D02:3.28,D03:3.64,D04:6.16};
export const surveyGoods=e=>assets[e.area]||[];
export const surveyDuration=s=>length[s.id];
const one=(s,name,at,t,fn)=>{
 const w=s.world;
 if(t>=at&&!w[name]){w[name]=true;fn()}
};
function clip(g,id,x,y,w,h,dx=0,dy=0){
 if(w<.25||h<.25)return;
 const c=g.c;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(dx,dy);g.backdrop(id);c.restore();
}
function motes(g,x,y,w,h,hue='#95e7ff'){
 for(let i=0;i<13;i++){
  const t=(g.t*.25+i*.277)%1;
  g.light(x+Math.cos(i*13.72+t)*w,y-t*h,6+i%4,hue,.95*Math.sin(Math.PI*t));
 }
}
function item(g,id,x,y,to,k,w){
 const u=smooth(x,to.x,k),v=smooth(y,to.y-to.h*.53,k)-68*Math.sin(Math.PI*k);
 const size=w*(1-.79*ease(k));
 if(k<1){g.light(u,v,size*.82,'#ffc056',.37);g.image(id,u,v,size,size,{glow:7})}
 else if(k<1.6)g.flecks(u,v,(k-1)*.86);
}
function crewPath(who,x,y,p){
 const walk=ease(p);
 who.dir=Math.sign(x-who.x)||who.dir;
 who.x=mix(who.x,x,walk);who.y=mix(who.y,y,walk);who.moving=p>0&&p<1;
}
function carriage(g,x,y,loaded=true){
 if(loaded)g.image('serviceWheel',x,y-83,86,86,{angle:g.t*.08});
 g.image('old-cart',x,y,171,108,{base:true});
}
function glassWater(g){
 const c=g.c;c.save();c.globalAlpha=.4;
 for(let i=0;i<36;i++){
  const x=332+(i*191)%579+Math.cos(g.t+i)*12,y=528+(i*41)%153;
  g.line([[x,y],[x+5+12*Math.sin(g.t*.5+i),y]],i%2?'#7fcaff':'#f1aeff',1.8);
 }
 c.restore();
}
function uncovered(g,k){
 const x=1175,y=622;
 g.image('ringPost',x,y,151,154,{base:true,flip:-1});
 if(k<1)for(let i=0;i<2;i++){
  const r=ease((k-.22*i)/.76);
  g.image('blueScree',x-24+i*40+(i?64:-64)*r,y+4,128,134,{base:true,angle:(i?1:-1)*r*.23,opacity:1-r});
 }
}
export function surveyProps(s,g){
 const flags=s.trip.flags,area=s.e.area,id=s.id;
 if(area==='N01'&&!flags.has('N01'))motes(g,643,395,58,136);
 if(area==='N02'&&!flags.has('N02'))g.light(831,569,83,'#ffb747',.55+.24*Math.cos(g.t*4));
 if(area==='N03'&&!flags.has('N03'))g.image('lensSeat',567,453,154,90,{glow:7});
 if(area==='NX'){
  const at=flags.has('NX');
  g.image('scrollCase',at?627:906,579,353,462,{base:true});
 }
 if(area==='N04'&&!flags.has('N04'))g.image('lensSeat',685,423,164,92);
 if(area==='N05'&&flags.has('N05'))motes(g,781,457,71,201);
 if(area==='N06'){
  const restored=flags.has('N06');
  g.light(640,245,126,'#6adaff',.39+.22*Math.sin(g.t*3));
  if(!restored)g.light(640,245,111,'#e771ff',.32+.31*Math.sin(g.t*7));
 }
 if(area==='G00'&&!flags.has(id))bands(g,flags,'gateWheel');
 if(area==='D00'&&!flags.has('D00'))g.image('secondHalf',623,493,97,96,{glow:8});
 if(area==='D02')uncovered(g,flags.has('D02')?1:0);
 if(area==='D03'){
  glassWater(g);
  if(!flags.has('D03')){
   // The reflection looks continuous until the fox disturbs the image.
   const c=g.c;c.save();c.globalAlpha=.63;
   clip(g,'most-cely',445,530,360,180);c.restore();
   g.light(457,340,75,'#9bfff1',.19+.13*Math.cos(g.t*2));
  }
 }
 if(area==='D04'){
  if(!flags.has('D04'))carriage(g,370,597);
  motes(g,396,406,53,138,'#ffbf6d');
 }
}
export function surveyPress(s,key){
 if(!surveyDuration(s))return false;
 if(s.id==='NX'&&s.pair&&s.world.claimed==null&&s.t-s.world.since>1.02){
  if(/^shield-[01]$/.test(key)&&grantSurveyShield(s,Number(key.at(-1)))){
   s.world.claimed=s.t;s.speak('start');
   s.fx('odil');
  }
 }
 return true;
}
function recoveredShield(s,g,team,t){
 const w=s.world;
 g.backdrop('sklad-bez-stitu');
 g.image('scrollCase',smooth(749,627,t/.9),579,353,462,{base:true});
 g.party(team);
 if(!s.pair&&w.claimed==null&&t>.91&&grantSurveyShield(s,0)){
  w.claimed=s.t;s.speak('start');
 }
 const owner=s.trip.kit?.shieldOwner??0;
 if(w.claimed!=null){
  item(g,'surveyShield',899,312,team[owner*2],(s.t-w.claimed)/1.07,228);
  return s.t-w.claimed>1.65;
 }
 g.image('surveyShield',899,312,228,228,{glow:9});
 if(t>1.02&&s.pair)for(let i=0;i<2;i++){
  const hero=team[2*i],x=hero.x,y=hero.y-166;
  g.light(x,y,74,'#ffca65',.57+.26*Math.cos(g.t*4));
  g.image('surveyShield',x,y,82,94,{opacity:.78});
  g.button('shield-'+i,'Štít pro '+(i?'B':'A'),x,hero.y-109,123,220)
 }
 return false
}
function memory(s,g,t){
 // These are images stored INSIDE the buried lens. In the first and last
 // seconds we see the original shelf, with the lens itself in full view.
 g.backdrop('archiv-sklo');
 if(t<.93||t>13.7)return;
 const c=g.c,k=Math.min(ease((t-.93)/.99),ease((13.7-t)/1.2));
 const src=t<4.02?'pad-lodi':t<6.23?'ulomeny-krystal':t<7.88?'vyhybka':t<9.23?'skryte-zasilky':t<10.98?'zablesk-brouku':'ruka';
 const x=mix(804,640,k),y=mix(459,360,k);
 c.save();c.beginPath();c.ellipse(x,y,144+626*k,87+419*k,-.33,0,Math.PI*2);c.clip();
 g.backdrop(src);g.light(x,y,449,'#79daff',.16);c.restore();
 if(src==='pad-lodi'||src==='ulomeny-krystal')g.light(676,src==='pad-lodi'?390:474,139,'#cf88ff',.25+.16*Math.cos(g.t*6));
 if(t>=1.88&&t<12.51){c.save();c.fillStyle='#070812d8';c.fillRect(0,0,1280,35);c.fillRect(0,685,1280,35);c.restore()}
}
function maps(s,g,team,t){
 const lower=s.id==='D00',a=g.host('oldFragment');
 const k=ease((t-.6)/.7)*(1-ease((t-(lower?3.77:4.71))/.87));
 if(!k)return;
 const c=g.c;c.save();c.translate(a.x,a.y);c.scale(k,k);c.translate(-a.x,-a.y);
 g.light(a.x,a.y,a.width*.63,'#001337',.82);
 g.image('relief',a.x,a.y,a.width,a.height,{glow:11});
 if(lower){
  const u=ease((t-1.42)/1.11);
  clipMap(g,a,u);item(g,'secondHalf',a.x+259,a.y+142,{x:a.x+36,y:a.y+96,h:0},u,136);
 }
 const u=ease((t-1.34)/1.31);
 const y=a.y+104;
 for(const [i,tone]of ['#8fffff','#ffe78a'].entries()){
  const x0=a.x+(i?-145:57),y0=a.y-69+i*38;
  const x=mix(x0,a.x+(i?-27:57),i&&!lower?u:1),v=mix(y0,y,i&&!lower?u:1);
  g.line([[x0,y0],[x,v]],tone,3.8);g.light(x,v,32,tone,.8);
 }
 if(u>=1){
  const q=(t*.9)%1;
  g.light(a.x+13,y,58,'#89ffde',.47);
  g.light(a.x+13,y,42+q*59,'#81ffff',1-q);
 }
 c.restore();
}
function clipMap(g,a,k){
 const c=g.c;
 c.save();c.beginPath();c.rect(a.x-a.width/2,a.y+a.height*.5-a.height*k,a.width,a.height*k);c.clip();
 g.image('depth',a.x,a.y,a.width,a.height);c.restore();
}
function ceremony(s,g,team,t){
 const c=g.c,k=ease((t-.55)/2.16);
 g.backdrop('brana-chodba');
 if(k<1){
  c.save();
  c.beginPath();c.rect(683,90,367,501*(1-k));c.clip();
  c.translate(0,-k*488);g.backdrop('brana-pasy');bands(g,s.trip.flags,'gateWheel',[true,true,true]);c.restore();
 }
 station(g,'G00',s.trip.flags);
 if(k>0&&k<1){
  for(const x of [712,1025])g.flecks(x,572-445*k,(t-.55)%1);
  g.light(872,578,229,'#ffb958',k*.6);
 }
 const fox=team.at(-1);
 const p=ease((t-2.37)/1.01)-ease((t-3.6)/.96);
 crewPath(fox,851,586,p);if(t>3.64)fox.dir=-1;
 g.party(team);
 if(k>.82){
  g.image('secondHalf',mix(891,fox.x+18,ease((t-3.51)/.51)),mix(558,fox.y-30,ease((t-3.51)/.51)),77,57,{glow:11,opacity:1-ease((t-4.1)/.51)});
 }
}
function stationArrival(s,g,team,t){
 const cars=g.builder.room;
 const x=smooth(370,586,t/1.53);
 const at=s.world.landing;
 const spin=clamp((t-2.15)/2.68),k=ease((t-1.95)/3.3);
 const [cx,cy,ch]=at.car,[bx,by,bh]=at.weight;
 g.backdrop(cars.plate);
 seat(g,cx,mix(-27,cy,k),ch,0,-12);
 const basket=by-44-602*k;
 if(basket>0){
  cage(g,bx,basket,bh);
  for(let i=0;i<4;i++){
   const u=clamp((t-.2-i*.23)/1.44),a=bx-20+(i%2)*37,b=basket-33-17*Math.floor(i/2);
   if(u===1)bug(g,1,a,b,19,i%2?1:-1);
   else crawl(g,[[983+i*25,613],[1014,550],[1021,472],[1036,404],[1063,432],[1083,460],[a,b]],u,1);
  }
 }
 if(k>.32)for(let i=0;i<3;i++)crawl(g,at.ladder,clamp((t-3.12-i*.41)/2.7),1);
 const teamX=s.pair?[-78,-25,27,79]:[-38,39];
 const inCart=[],out=[];
 for(const [i,a]of team.entries()){
  const d=ease((t-.92-(team.length-1-i)*.21)/1.04);
  const u=x+teamX[i],v=(a.fox?506:526)-((i>>1)?4:0);
  inCart.push({...a,x:u,y:v,h:a.h*.81,opacity:1-ease(d/.18)});
  if(d>0){
   const b={...a,x:mix(u,a.x,d),y:mix(v,a.y,d)-41*Math.sin(d*Math.PI),moving:d<1,dir:u<a.x?1:-1,opacity:ease(d/.18)};
   out.push(b);
  }
 }
 g.party(inCart);
 if(t<3.84)carriage(g,x-mix(0,749,ease((t-2.66)/1.18)),597,false);
 g.party(out);
 const u=ease((t-1.26)/.98),take=ease((t-4.92)/.89);
 const wx=mix(mix(x,826,u),team[0].x,take),wy=mix(mix(506,476,u)-97*Math.sin(Math.PI*u),team[0].y-43,take);
 if(take<1)g.image('serviceWheel',wx,wy+38*(1-u),89+39*u-60*take,89+39*u-60*take,{angle:spin*7.9,glow:spin>0?6:1,opacity:1-take});
 one(s,'firstWheel',1.86,t,()=>s.fx('brzda'));
 one(s,'riders',2.45,t,()=>s.fx('roj'));
 one(s,'rang',5.09,t,()=>{s.fx('zvon');s.speak('finish')});
}
export function surveyShot(s,g,team,t){
 const r=g.builder.room,id=s.id;
 const limit=surveyDuration(s),w=s.world;
 if(id==='NX')return recoveredShield(s,g,team,t);
 if(id==='D04'){
  stationArrival(s,g,team,t);
  return t>=limit;
 }
 if(id==='G00'){ceremony(s,g,team,t);return t>=limit}
 if(id==='N05'){
  memory(s,g,t);
  if(t<1.89||t>12.49)g.party(team);
  return t>=limit
 }
 g.backdrop(w.plate);
 if(id==='N01'){
  g.light(484,330,174,'#83deff',.25+.17*Math.sin(t*6));
  motes(g,547+161*t,423,77,122);
 }
 if(id==='N02'){
  const rail=[859,908,959,1010];
  for(let j=0;j<4;j++){
   const x=rail[j],y=462-34*j,k=ease((t-j*.25)/.72);
   clip(g,'schody-dira',828,310,229,(y-310)*(1-k));
   if(k>.09&&k<1)g.flecks(x,y,k);
  }
 }
 if(id==='N03'){
  const p=ease(t/1.72);
  // Only the cupboard sinks into its casing. Never translate the wall or
  // floor around it; the brass trim has an irregular outline.
  const c=g.c;
  if(p<1){
   c.save();c.beginPath();c.rect(709,127,307,420);c.clip();c.translate(0,p*419);c.beginPath();
   for(const [x,y]of [[714,544],[718,452],[726,425],[726,251],[713,216],[735,181],[755,215],[810,178],[814,166],[846,146],[890,170],[889,181],[930,197],[952,170],[965,191],[1011,215],[996,265],[998,482],[1001,541],[943,552]])c.lineTo(x,y);
   c.closePath();c.clip();g.backdrop('hlidka-skrin');c.restore()
  }
  if(p>0&&p<1)motes(g,858,543,124,31,'#ffc460');
  item(g,'lensSeat',570,439,team[0],(t-.23)/1.33,137);
 }
 if(id==='N04')motes(g,713,259,101,166);
 if(id==='N06'){
  g.light(621,268,156,'#88faff',.6+.15*Math.sin(t*2.9));
  motes(g,526,259,87,137);
 }
 if(id==='D00'){
  const k=ease(t/1.53);
  if(k<1){
   clip(g,'prah-ulomeny',265,153,707,384);
   g.image('secondHalf',smooth(627,724,k),smooth(503,372,k),91,89,{glow:8,opacity:1-ease((k-.74)/.26)});
  }
 }
 if(id==='D01')for(let j=0;j<4;j++)g.light(331+j*207,563-j*15,117,'#ffcb71',.27+.2*Math.cos(t*6-j*1.6));
 if(id==='D02'){
  const walk=ease(t/1.76),turn=ease((t-1.88)/1.24);
  uncovered(g,walk);
  mob(g,'quartz',mix(mix(847,1087,walk),378,turn),611,132,'step',turn>0?-1:1);
  if(walk>.34&&walk<1)g.flecks(1122,553,walk-.35);
  one(s,'dug',1.34,t,()=>s.speak('start'));
 }
 if(id==='D03'){
  const k=ease(t/1.8);
  if(k<1){
   const size=(1-k)*214;
   clip(g,'most-zrcadlo',648-size,229,2*size,317);
   for(const side of [-1,1]){
    const x=646+side*size;
    g.image('clamp',x,349,68,94,{flip:side});g.light(x,329,72,'#e4fffc',.75)
   }
  }
  glassWater(g);
  const p=ease((t-1.37)/1.14)-ease((t-2.7)/.91);
  const fox=team.at(-1);
  crewPath(fox,574,315,p);if(t>2.7)fox.dir=-1;
  g.light(640,339,124,'#ffb747',.26);
 }
 g.party(team);
 if(id==='N02'||id==='N04'){
  for(const i of [0,1])item(g,'clamp',id==='N02'?814+i*69:560+i*240,id==='N02'?517:426,team[i&&s.pair?2:0],(t-1.49-i*.24)/1.08,101);
 }
 if(id==='N06'||id==='D00')maps(s,g,team,t);
 return t>=limit
}
