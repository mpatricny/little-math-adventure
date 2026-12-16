// The last measurement and the last crystal are separate acts. A battle
// need not be played in this preview. Neither a timer nor the next room can
// stand in for taking the one crystal from the open palm.
import {clamp,ease,mix} from './atelier.js';
import {complete} from './pruchod.js';
import {grantFossil} from './vystroj.js';
import {home,water,leak,shortStation,stones} from './hlubina.js';
import {station} from './sachta.js';

const timings={D05:2.24,D06:8.42,DX:Infinity,D07:3.37,D08:Infinity,'K05-domu':2.17,'K00-domu':4.92};
function once(s,name,v,threshold,act){
 const w=s.world;
 if(v>=threshold&&!w[name]){w[name]=true;act()}
}
export function deepPress(s,key){
 const id=s.id,w=s.world,t=s.t-w.since;
 if(!timings[id])return false;
 if(id==='DX'&&t>=.94&&w.taken==null&&/^grip-[01]$/.test(key)){
  if(grantFossil(s,Number(key.at(-1)))){
   s.fx('kov');w.taken=s.t;s.speak('start');
  }
 }
 if(id==='D08'&&key==='crystal'&&w.taken==null&&t>=openingTime(s)){
  w.taken=s.t;
  complete(s.trip,s.e);
  w.plate='prazdna-dlan';
  s.fx('odil',.41);
 }
 return true
}
function lens(g,x,y,w,k=1){
 g.light(x,y,w*.76,'#68f3ff',k*.52);
 g.image('handLens',x,y,w,w*1.1,{glow:7,opacity:k});
}
function flight(g,asset,start,end,k,size){
 const p=ease(k),x=mix(start[0],end.x+19,p);
 const y=mix(start[1],end.y-end.h*.56,p)-98*Math.sin(p*Math.PI);
 const h=mix(size,44,p);
 g.light(x,y,h*.89,asset==='deepCrystal'?'#6cffff':'#ffd78b',.6);
 g.image(asset,x,y,h,h,{glow:14});
 if(k>1)g.flecks(x,y,k-1,true);
}
function measuring(s,g,t,team){
 const w=s.world;
 water(g);
 g.party(team);
 const x=924,y=327;
 const zoom=ease(t/.54)-ease((t-1.6)/.62);
 if(zoom>0){
  lens(g,x,y,181,zoom);
  for(const [i,[u,v,color]]of [[818,287,'#87dfff'],[1047,263,'#ffc251'],[961,157,'#e1a3ff']].entries()){
   const p=ease((t-.35*i)/.6);
   const end=[mix(u,x,p),mix(v,y,p)];
   g.light(u,v,88,color,.31+p*.28);
   g.line([[u,v],end],color,4);
   g.light(...end,49,color,.56);
  }
  g.light(x,y,217,'#fff8dd',ease((t-1.1)/.4)*zoom)
 }
 once(s,'lastEcho',t,1.56,()=>{s.fx('ozvena');s.speak('finish')});
 // Show the real book map with live progress. Controls in this brief
 // projection stay inert. The persistent map can still be opened for zoom.
 if(t>=1.55&&t<6.12){
  w.pictureMap??=s.projection();
  w.pictureMap.map.style.opacity=w.pictureMap.map.dataset.painted==='yes'?String(ease((t-1.55)/.54)-ease((t-5.56)/.56)):'0';
 }else if(w.pictureMap){
  w.pictureMap.clean();w.pictureMap=null
 }
 once(s,'stones',t,5.9,()=>s.fx('kamen'));
 stones(g,t-5.9);
 if(t>=7.32)g.light(1212,348,159,'#ffc55c',ease((t-7.32)/.78)*.62);
}
function grip(s,g,t,team){
 const w=s.world;
 water(g,false);g.party(team);
 const k=ease(t/.89),x=865,y=304;
 if(w.taken!=null){
  flight(g,'fossilGrip',[x,y],team[s.trip.kit.fossilOwner*2],(s.t-w.taken)/1.07,195);
  return s.t-w.taken>1.82;
 }
 g.light(x,y,131,'#ffd77b',.44*k);
 g.image('fossilGrip',x,y,199,192,{glow:12,opacity:k});
 if(t<.94)return false;
 for(const [i,a]of team.filter(a=>!a.fox).entries()){
  const u=a.x,v=a.y-158;
  g.light(u,v,73,'#ffd683',.6+.17*Math.sin(g.t*4));
  g.image('fossilGrip',u,v,96,102,{angle:.23});
  g.button('grip-'+i,'Rukojeť '+(i?'B':'A'),u,a.y-107,119,215)
 }
 return false
}
const openingTime=s=>s.reduced?1.95:4.7;
function guardian(s,g,t,team){
 const w=s.world,open=openingTime(s),q=t/open;
 if(w.taken!=null){
  const k=s.t-w.taken;
  g.backdrop('prazdna-dlan');
  g.party(team);
  flight(g,'deepCrystal',[633,349],team[0],k/1.26,221);
  g.light(640,353,216,'#85ffff',.58*(1-ease(k/.84)));
  once(s,'mechanism',k,1.46,()=>s.fx('retez',.33));
  return k>2.66;
 }
 g.backdrop('pod-pancirem');
 if(q<.73){
  const u=clamp(q/.61);
  const a=535+(s.pair?39:0);
  lens(g,mix(a,638,ease(u)),mix(495,336,ease(u)),155,1-ease((q-.47)/.21));
  for(const [i,[x,y,color]]of [[341,254,'#87dfff'],[947,201,'#ffc251'],[637,62,'#e1a3ff']].entries()){
   const p=ease((q-.17*i)/.25),end=[mix(x,639,p),mix(y,346,p)];
   if(p>0){g.light(...end,116,color,.58);g.line([[x,y],end],color,3.8)}
  }
 }
 once(s,'palms',q,.56,()=>s.fx('ozvena',.32));
 if(q>.54){
  const c=g.c;
  c.save();c.globalAlpha=ease((q-.54)/.21);g.backdrop('kamen-na-dlani');c.restore();
  if(q<1){
   // A reflection in the crystal ties this moment to the very first scene.
   const fade=Math.sin(Math.PI*clamp((q-.62)/.38));
   c.save();c.globalAlpha=fade*.91;
   c.beginPath();c.moveTo(629,190);c.lineTo(731,291);c.lineTo(706,401);c.lineTo(632,459);c.lineTo(542,391);c.lineTo(531,288);c.closePath();c.clip();
   g.image('lod',705,343,374,235);c.restore();
  }
 }
 g.party(team);
 const p=.47+.21*Math.sin(g.t*3.1);
 g.light(633,341,195,'#78faff',q<1?.52*Math.sin(Math.PI*q):p*.68);
 if(q>=1){
  once(s,'offer',t,open,()=>s.speak('finish'));
  g.flecks(640,362,(g.t%1.8)/1.8,true);
  g.button('crystal','Vzít krystal',638,334,195,244)
 }
 return false
}
export function deepMoment(s,g,team,t){
 const id=s.id,lim=timings[id];
 if(!lim)return null;
 g.backdrop(s.world.plate);
 if(id==='DX')return grip(s,g,t,team);
 if(id==='D08')return guardian(s,g,t,team);
 if(id==='D06')measuring(s,g,t,team);
 if(id==='D05'){
  leak(g);g.party(team);
  g.light(1074,352,167,'#59e8ff',.52*ease(t/.72));g.flecks(1037,468,t);
 }
 if(id==='D07'){
  shortStation(s,g,t);g.party(team);
  once(s,'click',t,.08,()=>s.fx('retez'));
  once(s,'ready',t,1.96,()=>{s.fx('zvon',.16);s.speak('start')});
  g.light(254,209,211,'#92ecff',ease((t-1.91)/1.2)*.66);
  g.light(78,526,85,'#74fef2',ease((t-2.25)/.86)*.51);
 }
 if(id==='K05-domu'){
  once(s,'bell',t,.16,()=>s.fx('zvon',.33));
  const spin=s.reduced?0:Math.sin(t*7.7)*.38*(1-ease(t/lim));
  station(g,s.e.area,s.trip.flags,spin);
  g.image('prop:brum',310,615,121,105,{base:true});
  for(let i=0;i<4;i++)g.light(364+124*i,224-i*31,52,'#ffb25d',.5*clamp(1-Math.abs(t-.26*i-.33)));
  g.party(team);
 }
 if(id==='K00-domu'){
  home(s,g,t);
  once(s,'batch',t,.1,()=>s.fx('vuz'));
  once(s,'warm',t,2.56,()=>s.speak('finish'));
  for(let j=0;j<4;j++)g.light(421+j*145,363-j*42,87,'#ffae43',.34*ease((t-j*.38)/1.59));
  g.party(team);
 }
 return t>=lim
}
