import {shotPath} from '../shot-motion.js';
import {queuePath,along} from '../../silverpond-light-lab/vystup/rozestupy.js';
// Return through the same painted planes. The boat trip back is a free
// crossing. No route, battle or seal on the outward journey is replayed.
import {openAdit} from '../../silverpond-light-lab/vystup/usti.js';
import ascent from '../../silverpond-light-lab/vystup/scenes.json' with {type:'json'};
import layout from './scenes.json' with {type:'json'};
import {mix,ease,clamp} from './atelier.js';
import {doorway,scree} from '../stezka/dvere.js';
import {complete} from './pruchod.js';

const common=['shore.boat','shore.bort','shore.prevoznik','shore.veslar','shore.veslo'];
const extras={
 F01:['flag','terasa-svetla','shore.guard0','shore.guard1','shore.guard2','shore.guard3','shore.miner0','shore.miner1'],
 T02:['old-cart','cartWheel','shore.miner0','newParcel','flag'],F03:['sign','shore.inside','mouth','rail','ash'],T01:['shore.arch'],
 R01:[...common,'newParcel','bagShut','bagOpen','orderLetter','gearOrder','pierTable'],
 S00:[...common,'shore.ryba','shore.rybaSvit'],
 Z00:['zyxLive','stroj-na-konci','deepCrystal']
};
const boatRoutes={S00:'R01',R01:'S00'};
export const byBoat=(a,b)=>a in boatRoutes&&boatRoutes[a]===b;
export const boardingX=(area,pair)=>layout.rooms[area][pair?'boatStop':'soloStop'];
const suffix=(id,k)=>id+'.'+k;
export function homePictures(e){
 const {area:id}=e;
 const planes=window.scenario.homePlanes?.[id];
 return planes?[...planes.map(l=>suffix(id,l.name)),...extras[id]]:[]
}
const f=16/17;
function shine(g,x,y,w,h,n){
 for(let j=0;j<n;j++){
  const t=(g.t*.24+j*.271)%1;
  const a=x+w*(j*.6047%1)+17*t,b=y+h*(j*.4445%1);
  const c=g.c;c.save();c.globalAlpha=.46*Math.sin(t*Math.PI);
  g.line([[a-6,b],[a+8+3*Math.sin(j),b+1.6*Math.cos(g.t*3+j)]],j%4?'#b9eeff':'#fff4cd',1.45);
  c.restore();
 }
}
function falls(g){
 for(let i=0;i<33;i++){
  const t=(g.t*.82+i*.428)%1;
  const x=656+i%9*4-44*t,y=239+243*t*t;
  g.line([[x,y],[x-3,y+5+t*13]],i%2?'#ffffff42':'#b7e5ff55',1.45);
  if(t>.75)g.light(x-4,y+12,21,'#c8f7ff',.12);
 }
}

const host=id=>ascent.elements.find(e=>e.id===id);
const gorge=ascent.rooms.find(r=>r.id==='gorge');
const signals=ascent.rooms.find(r=>r.id==='pass').zones.filter(z=>['first','second'].includes(z.id)).concat(host('reply'));
function detail(g,key,anchor,alpha=1){
 const {x,y,width}=host(anchor);
 g.image(key,x*f,y*f,width*f,720,{base:true,opacity:alpha});
}
// Use the original length, local scale and bend spacing in BOTH directions.
// Only the short transfer between the player's stopping place and the
// authored path is blended. No straight chord across the switchbacks.
const trailFor={R01:'landing',F03:'gorge',T02:'pass'};
export function returnTrail(s,route,walker){
 const original=trailFor[s.e.area];
 if(!route||!original)return;
 const w=s.world;
 if(!w.outdoorRoute||w.outdoorRoute.started!==w.since){
  const room=ascent.rooms.find(r=>r.id===original);
  const path=shotPath({point:([x,y])=>[x*f,y*f],scale:f},room.trail,{pace:3.72,lag:original==='gorge'?.28:.32});
  const first=path.nearest(walker.x,walker.y);
  const group={room,path,descending:true,started:w.since,first};
  queuePath(group);w.outdoorRoute=group;
 }
 return w.outdoorRoute
}
export function onBend(group,actor,i,progress,entering){
 const {path,first}=group;
 const head=mix(first,path.end,progress);
 const at=along(group,head,i*path.lag);
 const [x,y,dir,h]=path.at(at,entering?-1:1);
 const land=ease((head-first)/.46);
 actor.h=mix(actor.h,h*(actor.fox?.567:1),land);
 actor.x=mix(actor.x,x,land);
 actor.y=mix(actor.y,y+(actor.fox?2:0),land);
 actor.dir=dir;
 actor.opacity=1-ease((at-path.end+.23)/.23);
 actor.moving=progress>0&&progress<1&&actor.opacity>0;
}
function convoy(s,g,layer){
 const w=s.world;
 if(w.history)return;
 const dt=s.t-(w.journeyAt??=s.t);
 if(dt>=1.15&&!w.train){w.train=true;s.speak('start');s.fx('vuz',.22)}
 const x=mix(424,-113,clamp((dt-.53)/(s.reduced?3.14:5.82)));
 if(dt<.52||x<-102)return;
 const y=(layer.y+layer.width*.121)*f;
 const c=g.c;c.save();c.globalAlpha=.91;
 c.beginPath();c.rect(-5,y-76,380,82);c.clip();
 const r=6.9;
 g.line([[x+14,y-11],[x+40,y-11]],'#463330',3);
 for(const [i,u]of [x,x+53].entries()){
  if(i)g.image('newParcel',u,y-19,32,35,{base:true});
  else g.image('shore.miner0',u,y-10,46,40,{base:true,flip:-1});
  g.image('old-cart',u,y+1,48,38,{base:true});
  for(const a of [-12.5,12.5])g.image('cartWheel',u+a,y-r,r*2,r*2,{angle:x/r});
 }
 g.light(x-21,y-17,19,'#ffb928',.67);
 c.restore();
}
function planes(s,g,id){
 const layers=window.scenario.homePlanes[id],c=g.c;
 if(id==='F01'){
  const art={t4:layers,Ftown:g.getAsset(s.townBackdrop||'terasa-svetla')};
  for(const a of layers)art['F'+a.name]=g.getAsset(suffix(id,a.name));
  doorway(c,{art,glow:g.light.bind(g)},g.t,1);
  s.traffic?.(g);
  scree(c,art);
  detail(g,'flag','flag-reply');
  return
 }
 for(const {name,x,y,w,h}of layers){
  const img=g.getAsset(suffix(id,name));
  const clouds=name==='mraky'||name==='clouds',reflex=name.endsWith('Odraz');
  c.save();
  if(clouds)c.translate(2.4*Math.sin(g.t*.224),0);
  if(reflex)c.translate(0,1.4*Math.sin(g.t*2.7));
  if(name==='fall')c.translate(0,1.3*Math.sin(g.t*6.8));
  const back=name==='viaduct'?host(name):null;
  c.drawImage(img,(x+(back?.x||0))*f,(y+(back?.y||0))*f,w*f,h*f);
  c.restore();
  if(back)convoy(s,g,back);
 }
 if(id==='R01'){shine(g,12,468,483,87,37);falls(g)}
 if(id==='S00'){
  shine(g,572,426,670,225,42);
 }
 if(id==='Z00')skyLights(g);
}
function fishLamps(g){
  for(const [x,y]of [[313,525],[473,529],[627,525]]){
   g.light(x,y,54,'#5afff2',.34+.1*Math.sin(g.t*3+x));
   g.image('shore.ryba',x,y,58,60);
   g.image('shore.rybaSvit',x,y,58,60,{opacity:.78+.16*Math.cos(g.t*2)})
  }
}
function skyLights(g){
  shine(g,916,290,243,21,17);
  shine(g,1117,310,149,32,14);
  for(let i=0;i<8;i++){
   const k=(i*.335+g.t*.08)%1;
   g.light(832+i*45,181-130*k,87,'#fffada',.065*Math.sin(Math.PI*k))
  }
}
function onThePath(s,g,id){
 const t=g.t;
 if(id==='F01'){
  const turn=s.world.mode==='leave';
  g.image('shore.guard'+(turn?2:Math.floor(t*1.35)%2),1035,500,91,72,{base:true,flip:-1});
  g.image('shore.miner'+(turn?1:Math.floor(t*.75)%2),693,511,79,67,{base:true,flip:-1});
  g.light(907,414,93,'#ffc156',.19+.13*Math.cos(t*2.7));
 }
 if(id==='T02'){
  for(const {x,y,width}of signals){
   g.image('flag',(x+width*.2)*f,y*f,width*f,435,{base:true});
   g.light(x*f,y*f-27,39,'#ffd688',.18+.07*Math.sin(t*3));
  }
 }
 if(id==='F03'){
  detail(g,'rail','spur');detail(g,'mouth','tunnel');
  const a=host('tunnel'),im=g.getAsset('mouth'),cw=a.width*f,ch=cw*im.height/im.width;
  g.c.save();g.c.translate(a.x*f-cw/2,a.y*f-ch);g.c.scale(cw/250,ch/248);
  openAdit(g.c,g.getAsset('shore.inside'));g.c.restore();
  detail(g,'sign','post');detail(g,'ash','ash',.22);
  const x=gorge.lights[0][0]*f,y=gorge.lights[0][1]*f;
  g.light(x,y,78,'#ffb73a',.26+.08*Math.sin(6.7*t));
  for(let i=0;i<18;i++){
   const p=(t*.77+i*.11)%1;
   g.dot(x+14*Math.sin(i*19+p*4),y-p*(31+i*3),2*(1-p),'#ffbd50');
  }
 }
 if(id==='T01'){
  g.image('shore.arch',1124,581,229,290,{base:true});
  g.light(1115,449,82,'#e0ffce',.16+.056*Math.sin(t*2.7));
 }
 if(id==='Z00'){
  const after=s.trip.flags.has('Z00');
  const i=after?[2,3,4,5,6,7,5,4,3,2,1,1][Math.floor(t*6)%12]:Math.floor(t*7)%29;
  const im=g.getAsset('zyxLive'),sw=im.width/6,sh=im.height/5;
  g.light(308,469,69,'#d376ff',.21);
  g.image('zyxLive',304,455+6*Math.sin(t*2.13),101,108,{cut:[(i%6)*sw,Math.floor(i/6)*sh,sw,sh]});
  if(after){
   for(const [j,color]of ['#8effad','#5ca6ff','#99fff1'].entries()){
    const k=(t*.91+j*.326)%1;
    g.light(341,316,61+k*37,color,.8*(1-k));
    g.light(515,364,79,color,.69*k)
   }
  }
 }
}
const sailor=(g,pose,x,y,h,rowing,flip)=>{
 const im=rowing?'shore.veslar':'shore.prevoznik';
 const sheet=g.getAsset(im),sw=sheet.width/4,sh=sheet.height/4;
 g.image(im,x,y-h*.42,h*1.24,h*1.24,{cut:[pose%4*sw,Math.floor(pose/4)*sh,sw,sh],flip})
};
function floatBoat(g,{x,y,w,flip},index,row,cargo,front){
 const u=w/378,y0=y-108.5*u;
 g.image('shore.boat',x,y0,w,249*u,{flip});
 const i=row?8+[0,1,2,3,4,5,7][Math.floor(g.t*7)%7]:[7,7,0,1,2,3,2,1,0,7][Math.floor(g.t*6)%10];
 if(index===0)sailor(g,i,x+53*u*flip,y-56*u,119*u,row,row?flip:-flip);
 if(cargo)cargo();
 g.image('shore.bort',x,y0,w,249*u,{flip});
 if(row&&index===0){
  const sheet=g.getAsset('shore.veslo'),sw=sheet.width/4,sh=sheet.height/2;
  g.image('shore.veslo',x+6*u*flip,y-65*u,512*u,320*u,{cut:[(i-8)%4*sw,Math.floor((i-8)/4)*sh,sw,sh],flip});
 }
 const color=g.looks[index].color;
 const tint=['#ef4e2f','#31bfb3','#3d9cf6','#bb78f7','#ee813c','#87df50'][color];
 g.light(x+14*u,y-59*u,21*u,tint,.83);
 if(front&&w>112)g.dot(x+14*u,y-59*u,7*u,tint,'#ffe9ae',1.7)
}
function ferry(s,g,team=null,dt=0,arrival=false){
 const pier=s.e.area==='S00',dir=pier?1:-1;
 const fraction=team?clamp(dt/(s.reduced?1.83:5.63)):0;
 const t=arrival?1-fraction:fraction;
 const seats=s.pair?2:1,actors=[],walkers=[];
 const {near,far,away}=g.builder.room.mooring;
 // The far boat berths alongside the pier. The nearer one meets its end.
 // Always put the passenger closest to the end of the pier in the near boat.
 const behind=pier?0:1;
 if(arrival&&pier&&fraction>.38&&!s.world.history&&!s.world.greeted){
  s.world.greeted=true;s.speak('start')
 }
 for(let layer=seats-1;layer>=0;layer--){
  const i=seats===1?0:layer?behind:1-behind;
  const xy=layer?far:near;
  const castOff=ease((t-(layer?.491:.529))/(layer?.509:.471));
  const x=mix(xy[0],away[0],castOff);
  const y=mix(xy[1],away[layer+1],castOff)+1.85*Math.sin(g.t*2.72+i);
  const w=mix(xy[2],120,castOff);
  const k=w/378,flip=arrival||!team&&s.world.arrivedFerry?-dir:dir;
  const atSea=castOff>.04;
  const seated=[];
  if(team)for(const [j,a]of team.slice(i*2,i*2+2).entries()){
   const first=pier?1:0;
   const lead=j===first;
   const u=clamp((t-(layer?.012:.089)-(lead?0:.092))/.287);
   const v=ease((u-.35)/.65),rise=(s.reduced?12:44)*Math.sin(v*Math.PI);
   // Front and rear seating follow the orientation of the hull. Keep the
   // order of heroes and foxes until their feet leave the pier.
   const dx=i?(j?46:-46):-66*flip+(j?41:-41);
   const target=x+dx*k;
   const step=layer?mix(a.x,target,.48):xy[3]-dir*(lead?0:50);
   const foot=mix(a.x,step,clamp(u/.35));
   const dockY=mix(a.y,g.builder.y(step)+(j?4:0),clamp(u/.35));
   const cell={...a,x:mix(foot,target,v),y:mix(dockY,y-61*k,v)-rise,
    h:mix(a.h,(j?55:100)*k,v),dir:arrival?-dir:dir,moving:u>0&&u<1,pose:!j&&u>=1?13:undefined};
   actors.push(cell);
   if(u>.84)seated.push(cell);else walkers.push(cell);
  }
  floatBoat(g,{x,y,w,flip},i,atSea,()=>{if(seated.length)g.party(seated)},true);
  if(atSea)shine(g,x-w*.44,y-5,w*.66,17,13);
  if(layer){
   // Restore the real pier in front of the second boat. Never draw the
   // pier over an actor while they walk or jump between the two surfaces.
   const id=s.e.area,planes=window.scenario.homePlanes[id];
   g.c.save();g.c.beginPath();g.c.rect(0,pier?519:551,1280,199);g.c.clip();
   for(const a of planes)if(pier?['molo','nabrezi'].includes(a.name):['path','foreground'].includes(a.name)){
    g.c.drawImage(g.getAsset(suffix(id,a.name)),a.x*f,a.y*f,a.w*f,a.h*f)
   }
   g.c.restore();
  }
 }
 if(pier)fishLamps(g);
 if(walkers.length)g.party(walkers);
 if(team)g.cast=actors;
 if(t>.85){
  const c=g.c;c.save();c.globalAlpha=ease((t-.85)/.15);c.fillStyle='#061529';c.fillRect(0,0,1280,720);c.restore();
 }
 return team&&fraction===1
}
export function outdoors(s,g,team,t,arrival){
 const {area:id}=s.e;
 if(!window.scenario.homePlanes?.[id])return false;
 planes(s,g,id);onThePath(s,g,id);
 if(!boatRoutes[id])return true;
 if(id==='R01'&&!s.doly){
  const [x,y,size]=g.builder.room.stamp;
  g.image('newParcel',x,y,size,size,{base:true});
  g.light(x,y-48,75,'#ffc33e',.27+.11*Math.cos(g.t*2.3));
 }
 const stop=ferry(s,g,team,t,arrival);
 return team?stop:true;
}
export function lastTask(s,key){
 const w=s.world;
 if(s.id==='R01-domu')return true;
 if(s.id!=='Z00')return false;
 if(w.stoneAt!=null)return true;
 if(key==='ship-gem')w.picked=true;
 if(w.picked&&key==='seat-stone'){
  w.stoneAt=s.t;w.placedFrom=w.dragPoint;
  s.fx('odil',.37);complete(s.trip,s.e);
 }
 return true
}
// A close-up of the delivery, on the same timber landing as the arrival.
// The fish seal is from Silverpond. The Beetle stamp identifies the outgoing box.
function order(s,g,t){
 const c=g.c,bag=g.host('orderBag'),crate=g.host('orderCrate'),paper=g.host('dispatch');
 g.image('pierTable',640,360,1282,723);
 shine(g,154,66,489,51,21);
 for(let i=0;i<15;i++){
  const p=(g.t*1.1+i*.433)%1;
  g.line([[854+i*4-12*p,54*p],[849+i*4-12*p,16+54*p]],'#e4ffff66',1.25)
 }
 const shade=(x,y,r,k=1)=>{
  c.save();c.fillStyle='rgba(53,21,6,'+(.34*k)+')';c.beginPath();
  c.ellipse(x+18,y-6,r,23,-.08,0,Math.PI*2);c.fill();c.restore();
 };
 shade(crate.x,crate.y,crate.width*.51);
 shade(bag.x,bag.y,bag.width*.47);
 g.image('newParcel',crate.x,crate.y,crate.width,crate.height,{base:true});
 const closed=t<.69||t>=4.43,p=clamp((t-2.36)/1.82),lift=ease(p*1.78),drop=ease((p-.56)/.44);
 g.image(closed?'bagShut':'bagOpen',bag.x,bag.y,bag.width,bag.height,{base:true});
 g.light(crate.x,crate.y-143,112,'#ffe533',.56*(1-ease(t/1.49)));
 if(t<4.27){
  const packed=t>=2.36;
  const x=mix(paper.x,bag.x,lift),y=mix(paper.y,bag.y-360,lift)+drop*276-63*Math.sin(lift*Math.PI);
  const a=packed?mix(-.09,.025,lift):-.078;
  const width=packed?mix(325,231,lift):paper.width;
  if(!packed)shade(x,paper.y+149,165,.53);
  if(p>.56){
   c.save();c.beginPath();c.rect(0,0,1280,bag.y-182);c.clip();
  }
  g.image(packed?'orderLetter':'gearOrder',x,y,width,paper.height,{angle:a});
  if(p>.56)c.restore();
  if(!packed&&t>.49){
   const i=Math.min(2,Math.floor((t-.49)/.54));
   g.light(x+(i-1)*122,y-(i-1)*9,84,'#ffb11f',.68*Math.sin(((t-.49)/.54%1)*Math.PI))
  }
 }
 if(t>=2.37&&!s.world.note){s.world.note=true;s.fx('odil',.24)}
 if(t>=4.43&&!s.world.loaded){s.world.loaded=true;s.fx('kov',.14)}
 return t>5.16
}
export function homeFilm(s,g,t){
 if(s.id==='R01-domu')return order(s,g,t);
 if(s.id!=='Z00')return null;
 const w=s.world,h=g.host('finalStone'),a=g.host('stowedStone'),b=g.host('finalSocket');
 const k=w.stoneAt==null?0:s.t-w.stoneAt;
 const v=ease(k/.82),p=w.placedFrom||w.dragPoint||a;
 g.backdrop('stroj-na-konci');
 const arc=p===a?73*Math.sin(v*Math.PI):0;
 const px=mix(p.x,h.x,v),py=mix(p.y,h.y,v)-arc;
 g.light(px,py,127,'#7cffff',.45+.22*Math.sin(g.t*3.1));
 g.image('deepCrystal',px,py,mix(a.width,h.width,v),mix(a.height,h.height,v),{glow:11});
 if(!w.stoneAt){
  g.button('ship-gem','Krystal',a.x,a.y,a.width+36,a.height+27);
  g.button('seat-stone','Třetí lůžko',h.x,h.y,h.width+33,h.height+28);
  const q=g.quiet?.63:(g.t*.46)%1;
  if(w.picked||w.dragPoint)g.light(h.x,h.y,187,'#9bffff',.49+.15*Math.sin(g.t*4));
  for(let j=0;j<7;j++){
   const z=(q+j*.11)%1;
   g.light(mix(a.x+72,h.x-29,z),mix(a.y-33,h.y+66,z)-36*Math.sin(z*Math.PI),15,'#ceffff',.68*Math.sin(z*Math.PI));
  }
  return false
 }
 if(k>.62){
  const glow=ease((k-.62)/.41);
  if(k>=1.08&&!w.thanked){w.thanked=true;s.speak('finish')}
  const c=g.c;
  c.save();c.globalAlpha=glow;
  // Light the third jewel with the very same surface as the second.
  c.beginPath();c.arc(b.x,b.y,41,0,Math.PI*2);c.clip();c.translate(b.x-640,0);g.backdrop('stroj-na-konci');c.restore();
  g.light(b.x,b.y,73,'#38fffb',.78*glow);
  const end=mix(735,b.x,ease((k-.65)/.52));
  g.line([[735,b.y],[end,b.y]],'#4cf6fc99',8);g.light(end,b.y,41,'#89ffff',.85);
  g.flecks(h.x,h.y,k-.62,true);
  for(const [j,color]of ['#5cff7a','#549aff','#71ffff'].entries())g.light(315+325*j,289,183,color,.58*ease((k-.73-j*.37)/.61));
 }
 return k>4.22
}
