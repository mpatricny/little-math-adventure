// Stone landings share a left car and right beetle cage. The camera travels
// with the car, so a counterweight passes it at twice the speed of the wall.
import {bug,crawl} from './brouci.js';
export {bug,crawl};
import {flight,littleOne} from './stopa.js';
import {bellLink} from './ochoz.js';
import {guide} from './vedouci.js';
import layout from './scenes.json' with {type:'json'};
import interiors from './stanice.json' with {type:'json'};
import {clamp,ease,mix,floorY} from './atelier.js';
import {inspectRound} from './program.js';
import {background} from './pruchod.js';
const {stations}=layout;
export const liftImages=['bat','batWing','brum-list','chain','brana-pasy','brana-chodba','konec-koleji','stanice-ziva','runeHammer','handLens','bell','horn','vrchol-dolu','medenec-zima','spodni-prasklina','zvonice','medenec','sachta-podesta','openCar','grille','basket','cageMark','pulley','worker','queenWorker','crew','N00','serviceWheel'];
const ranks={K05:0,P00:1,M00:2,N00:3,G00:4,D04:5};
// Use the active painting for the visible shaft, its travel and its hit area.
// The separate lower-floor study passes its own liftStation and landingProps.
export const stationAt=(g,id)=>g?.builder?.underMountain&&interiors[id]||stations[id];
export function stationTarget(g,id){
 const at=stationAt(g,id),[x,y,h]=at?.car||[328,595,212];
 if(!g.builder?.underMountain||!at?.sill)return [x,y-h*.43,h*.73,h*.94];
 // The walkable paving starts at the lip. Do not send children into the
 // lift for tapping the path just below it or either of the brass pillars.
 const roof=y-h*.9;
 return [x,(roof+at.sill)/2,h*.68,at.sill-roof];
}
export const landingX=(id,g)=>stationAt(g,id)?.approach??layout.landing.center;
export const floorOrder=(a,b)=>ranks[a.to]-ranks[b.to];
const tower=(g,id)=>stationAt(g,id)||stations.M00;
function landingRoom(g,id){
 const room=layout.rooms[id];
 return g.builder?.underMountain&&room?.interior?{...room,...room.interior}:room;
}
const slide=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
function rope(g,x,top,y){
 if(y<=top)return;
 const line=[[x,top],[x,y]];
 g.line(line,'#140c08',8);g.line(line,'#a16a38',5);g.line([[x-1,top],[x-1,y]],'#d5ab62',1.9)
}
function safetyChain(g,x,top,y,width){
 // Repeat the intact middle link only, keeping the broken end off the hoist.
 const im=g.getAsset('chain'),count=Math.ceil((y-top)/width),pitch=(y-top)/count;
 const c=g.c;
 c.save();c.beginPath();c.rect(x-width/2,top,width,y-top);c.clip();
 for(let i=0;i<count;i++)g.image('chain',x,top+(i+.5)*pitch,width+2,pitch+1,{cut:[0,im.height*.135,im.width,im.height*.503]});
 c.restore();
}
export function seat(g,left,bottom,h,lean=0,top=-5,safety=null){
 if(safety)safetyChain(g,left,top,bottom-h*.936,safety.width);
 else rope(g,left,top,bottom-h*.95);
 const c=g.c;
 c.save();c.translate(left,bottom-h);c.rotate(lean);
 g.image('openCar',0,h,h*.73,h,{base:true});c.restore();
}
export function cage(g,right,y,h,top=-5){
 if(y<-4)return;
 rope(g,right,top,y-h*.96);
 g.image('basket',right,y,h*.71,h,{base:true});
 const mark=layout.counterweightMark.onCage;
 g.image('cageMark',right,y-h*mark.fromBase,h*mark.height,h*mark.height);
}
export function cabinGate(g,x,y,h,closed){
 if(!closed)return;
 const c=g.c,im=g.getAsset('grille'),half=im.width/2,w=h*.234,gh=2*w*im.height/im.width;
 c.save();c.beginPath();c.rect(x-w,y-gh-h*.081,w*2,gh+3);c.clip();
 for(let side=0;side<2;side++)g.image('grille',x+(side*2-1)*w*(1.5-closed),y-h*.076,w,gh,{base:true,cut:[half*side,0,half,im.height]});
 c.restore();
}
export function station(g,id,flags,ring=0){
 const at=stationAt(g,id);if(!at)return;
 const [x,y,h]=at.car,[bx,by,bh]=at.weight;
 if(id==='D04'&&!flags.has('D04')){landingProps(g,id,flags);return}
 const ready=flags.has('P00-zvon'),fixed=flags.has('P04'),down=flags.has('P04-zapojeni');
 // Before the repair we see the skewed car at the city top and the other
 // end of its cable at the bell. After the first ride it can be summoned.
 if(ready||id==='K05'&&!down||id==='P00'&&down){
  const chain=id==='K05'&&!fixed?at.safety:null;
  const floor=y-(chain?.offset||0),tilt=chain?.lean||0;
  seat(g,x,floor,h,tilt,at.crown,chain);
  const c=g.c;
  c.save();c.translate(x,floor-h);c.rotate(tilt);
  cabinGate(g,0,h,h,ready||down?0:1);
  c.restore();
 }else if(id==='K05')rope(g,x,at.crown,at.car[1]);
 if(id==='P00'||id==='K05'&&ready){
  cage(g,bx,by,bh,at.crown);
  if(down&&!ready&&id==='P00'){
   const [u,v]=at.seal;
   const path=[[u+33,v-345],[u+33,v-286],[u-7,v-193],[u-38,v-129],[u-49,v+35],[u-14,v+121],[bx+115,by-87],[bx+40,by-85],[bx,by-59]];
   for(let i=0;i<5;i++){
    const t=(i*.2+(g.quiet?.05:g.t*.14))%1,c=g.c;
    c.save();c.globalAlpha*=clamp(Math.min(t,1-t)*14);
    crawl(g,path,t,i===1?2:1,i===1?57:43);c.restore();
   }
  }
 }else if(id==='K05')rope(g,bx,at.crown,by);
 // A platform lip is always in front of the bottom rail. At lower
 // stations the other end of the cable is above us and out of sight.
 if(at.sill)edge(g,plateFor(id,flags),at);
 landingProps(g,id,flags,ring,at);
}
// The upper bell is bolted to the masonry on its right. Follow the empty
// space between the post and the bowl in bell.webp; only the ring pivots.
function mountedBell(g,at,ring){
 const {x,y,width,height,pivot:[px,py],divide,swing}=at;
 const {width:w,height:h}=g.getAsset('bell'),zoom=Math.min(width/w,height/h);
 const c=g.c;
 c.save();c.translate(x+w*zoom/2,y-h*zoom/2);c.scale(-zoom,zoom);
 function part(moving){
  c.save();
  if(moving){
   c.translate(px,py);c.rotate(-swing*Math.tanh(ring/swing));c.translate(-px,-py);
  }
  if(ring){
   c.beginPath();c.moveTo(w,py);
   for(const [u,v]of divide)c.lineTo(u,v);
   c.lineTo(divide.at(-1)[0],h);
   if(moving)c.lineTo(w,h);
   else{c.lineTo(0,h);c.lineTo(0,0);c.lineTo(w,0)}
   c.closePath();c.clip();
  }
  g.image('bell',w/2,h/2,w,h);c.restore();
 }
 part(false);
 if(ring)part(true);
 c.restore();
}
export function landingProps(g,id,flags,ring=0,at=stations[id],travel=0){
 if(id==='D04'&&flags?.has('D04')){
  // The return lane continues past the loading station. Workers climb the
  // wall next to the cable and disappear upstairs, never through the cab.
  const path=stations.D04.ladder;
  for(let i=0;i<5;i++)crawl(g,path,(g.t*.093+i/5)%1,i===3?2:1);
 }

 if(id==='M00'&&flags?.has('M02'))waterWheel(g);
 if(id==='N00'){
  // Three physical links on this landing open at different points in time.
  const doors=layout.rooms.N00.doors,c=g.c;
  const reveal=(x,y,w,h,offsetX=0,offsetY=0)=>{
   c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(offsetX,offsetY);
   g.backdrop('stanice-ziva');c.restore();
  };
  if(flags?.has('N00'))reveal(977,92,303,494);
  if(flags?.has('N03')){
   // Leave a walkable strip on the near side of the opening.
   const [x,y]=doors.N03;
   c.save();c.translate(x,y);c.scale(.79,.79);c.translate(-895,-684);
   reveal(786,564,223,135);
   c.restore();
  }
  if(flags?.has('N06')){
   reveal(0,0,305,607);
   reveal(525,436,85,224);
   const [x,y,w,h]=doors.G00;
   g.light(567,578,84,'#ffb448',.27);
   const keys=['serviceWheel','runeHammer','handLens'];
   for(const [i,key]of keys.entries()){
    const u=x+(i-1)*35,v=y-h-9+(i-1)**2*18;
    g.light(u,v,38,'#ffb146',.5+.2*Math.cos(g.t*3-i));
    g.image(key,u,v,38,38,{glow:4});
   }
  }
  for(let i=0;i<5;i++){
   const p=(g.t*.22+i/5)%1;
   g.light(191+17*p+7*Math.sin(p*8),546-76*p,6+17*p,'#ffd9a1',.16*(1-p));
   const x=142+(g.t*28+14*i)%64,y=591+Math.sin(g.t*3+i*8)*3;
   g.line([[x,y],[x+5,y]],'#72dcf1',1.25);
  }
 }
 if(id==='P00'&&g.builder.underMountain){
  const b=g.host('bellFrame'),c=g.c;
  c.save();
  c.translate(b.x+44,b.y-b.height*.37);c.rotate(ring);
  g.image('bell',-44,b.height*.37,b.width,b.height,{flip:-1});
  c.restore();
 }
 if(at?.bell&&flags?.has('P00-zvon'))mountedBell(g,at.bell,ring);
 else if(id==='K05'&&flags?.has('P00-zvon')||id==='M00'){
  const a=g.host(id==='K05'?'summitBell':'copperBell');
  const c=g.c,top=a.y-a.height*.41;
  c.save();c.translate(a.x,top);c.rotate(ring);g.image('bell',0,a.y-top,a.width,a.height);c.restore();
 }
 if(id==='K05'){
  const {car,weight,crown}=at;
  for(const [x,dir]of [[car[0],1],[weight[0],-1]]){
   g.image('pulley',x,crown-12,65,65,{angle:dir*travel/32.5});
  }
 }
}
function waterWheel(g){
  g.image('serviceWheel',342,416,179,174,{angle:g.t*.64});
  for(let i=0;i<19;i++){const u=(i*.243+g.t*1.2)%1;g.dot(239+u*5+5*Math.sin(i),333+u*216,(1-u)*3+1,'#9bdefff0')}
}
function opening(g,car,crew,sign,t,from,to,view,until,count,a,b){
 const [x,cy,h]=car;
 const origin=tower(g,from),destination=tower(g,to);
 const rearStep=mix(origin.rearStep??24,destination.rearStep??24,view);
 // Players walk in successively. Foxes wait at the front of the same cage.
 for(let i=0;i<count;i++){
  const fox=!!(i%2),player=i>>1;
  const turnIn=(a?.[0]?.x??0)>x?i:count-1-i;
  const turnOut=b[0].x<x?i:count-1-i;
  const inbound=clamp((t-.05-turnIn*.42)/1.69);
  const outbound=clamp((t-until-turnOut*.39)/1.71);
  const enter=ease(inbound),exit=ease(outbound);
  const slot=count===4?(player?24:-24)+(fox?4:-4):fox?22:-18;
  const inside=enter-exit;
  const fit=Math.min(1,h/212);
  const cx=x+slot*fit;
  const start=a?.[i]||{x:105+i*(count===2?93:64),y:667};
  const end=b[i];
  let depth=clamp((inside-.57)/.43);
  let position=mix(mix(start.x,cx,enter),end.x,exit);
  let floor=mix(start.y,end.y,exit);
  if(enter<1&&origin.posts||exit>0&&destination.posts){
   // Cross the stone walkway first. Only turn into the shaft once the
   // character is in front of the open door, also in reverse on arrival.
   const room=landingRoom(g,exit?to:from),outside=exit?end:start;
   const progress=exit?1-outbound:inbound;
   position=mix(outside.x,cx,ease(progress/.72));
   floor=outside.y+floorY(room,position)-floorY(room,outside.x);
   depth=ease((progress-.58)/.42);
  }
  const yy=mix(floor,cy-h*.092-(fox?0:rearStep*fit),depth);
  const height=mix(start.h||(fox?46:84),end.h,exit)*(1-depth*(fox?.26:.315))*mix(1,fit,depth);
  const moving=enter>0&&enter<1||exit>0&&exit<1;
  const dir=exit>0?Math.sign(end.x-cx):Math.sign(cx-start.x);
  crew.push({x:position,y:yy,h:height,time:g.t+.22*i,dir:dir||sign,moving,player,fox});
 }
}
// The lip and the wall belong to the same landing. A first visit marks
// M00 seen, but the station stays cold until the heat is restored at M06.
const plateFor=(id,flags=new Set())=>background({area:id,id},flags);
// Clip a second pass of the SAME plate along its top steps and the curve
// under the walkway. The cabins, cast, lattice AND cables pass behind it.
// Keep all coordinates in stage units even when the canvas uses a high DPR.
function edge(g,name,at,offset=0){
 const c=g.c;
 c.save();c.beginPath();
 if(at?.sill!=null){
  c.rect(0,at.sill,1280,720-at.sill);
  // These four narrow jambs belong to the same painting and camera as the
  // sill. Neither the brass columns nor the stone edge can go behind a cable.
  for(const [left,right]of at.posts||[])c.rect(left,at.postTop,right-left,at.sill-at.postTop);
 }
 else{
  const base=g.host('landingLip');
  for(const [i,[x,y]]of base.edge.entries())c[i?'lineTo':'moveTo'](x+base.x-base.width/2,y+base.y-base.height/2);
  c.closePath();
 }
 c.clip();g.backdrop(name);
 if(at?.posts&&offset)seam(c,clamp(Math.abs(offset)/103));
 c.restore();
}
function seam(c,alpha){
 if(!alpha)return;
 const fog=c.createLinearGradient(0,0,0,720);
 fog.addColorStop(0,'#100d17f2');fog.addColorStop(.14,'#110e1a00');fog.addColorStop(.86,'#13122300');fog.addColorStop(1,'#100d17f2');
 c.globalAlpha*=alpha;c.fillStyle=fog;c.fillRect(0,0,1280,720);
}
function movingBackground(g,s,from,to,k,front=false){
 const flags=s.trip?.flags;
 const dir=ranks[from]<ranks[to]?1:-1;
 const c=g.c;
 const units=Math.abs(ranks[from]-ranks[to])+2;
 for(let j=0;j<=units;j++){
  const y=Math.round((j-k*units)*720*dir);
  if(Math.abs(y)>=720)continue;
  const id=!j?from:j===units?to:null;
  const name=id?plateFor(id,flags):'sachta-podesta';
  const at=id?stationAt(g,id):null;
  c.save();c.translate(0,y);
  c.beginPath();c.rect(0,0,1280,720);c.clip();
  if(!front){
   g.backdrop(name);
   if(id&&id!=='K05'){
    const clang=from==='P00'&&s.ring!=null?s.t-s.ring:10;
    const ring=!s.reduced&&clang<1.6?.052*Math.sin(20*clang)*Math.exp(-1.9*clang):0;
    landingProps(g,id,flags,ring,at);
   }
  }else{
   if(!id||at?.sill)edge(g,name,at,y);
   // The pulleys sit over the two ropes. Their actual displacement makes
   // the last frame of the ascent match a stationary landing exactly.
   if(id==='K05'){
    landingProps(g,id,flags,0,at,s.reduced||g.quiet?0:-y);
    // The speaking tube is fixed to this landing, including as the wall
    // comes into view. Use the actual visit: on K05-domu Brum is here.
    const visit=j?s.world?.exit?.id:s.id;
    if(at.posts&&['K05','K05-spojky','K05-naklad'].includes(visit)&&
       (visit!=='K05'||flags?.has('P00'))){
     const horn=g.host('brumHorn');
     g.image('horn',horn.x,horn.y,horn.width,horn.height);
     g.light(horn.x-27,horn.y-20,61,'#ffd57f',.28+.17*Math.sin(g.t*5));
    }
   }
   if(id==='P00'&&s.id==='P00-zvon'&&!flags?.has('P00-zvon'))helpers(s,g);
  }
  if(!front){
   // Fade only at a visible seam between two levels. The first and last
   // frames match the stationary landings and do not flash to black.
   seam(c,id?clamp(Math.abs(y)/103):1);
  }
  c.restore();
 }
}
function helpers(s,g){
 if(!s.world)return;
 bellLink(s,g);guide(s,g,'brumBell');
}
function littlePassenger(g,s,crew,x,cy,h,t,exit){
 if(!s.trip?.flags.has('P02')||s.trip.flags.has('P06')||!g.getAsset('bat'))return;
 const fox=crew[1],inCar=ease((t-.58)/2.19)*(1-ease((t-exit)/1.77));
 const f=s.reduced?0:Math.sin(g.t*5);
 littleOne(g,mix(fox.x-17*fox.dir,x,inCar),mix(fox.y-131,cy-.495*h,inCar)+f*3,81-inCar*42,.055*f,fox.dir);
}
export function ride(g,s,phase,from='P00',to='M00',selected=[],start=null,end=null){
 const origin=tower(g,from),arrival=tower(g,to),sign=ranks[from]<ranks[to]?1:-1;
 const count=s.pair?4:2;
 const close=3.12,go=4.09,brake=7.65,exit=8.39;
 const k=ease((phase-go)/(brake-go)),half=1-Math.cos(k*Math.PI/2);
 const wall=(Math.abs(ranks[from]-ranks[to])+2)*720;
 // The two visible openings must stay aligned with the car and basket while
 // their tile is on screen. Reframe the next landing inside the dark shaft.
 const hold=origin.posts?720:0,next=arrival.posts?720:0;
 const view=hold||next?ease((k*wall-hold)/(wall-hold-next)):k;
 const current=slide(origin.car,arrival.car,view);
 const [x,cy,h]=current,[bx,by,bh]=slide(origin.weight,arrival.weight,view);
 // The cage is at the lower end when the car is at the higher end.
 const drop=by-(sign===1?k:1-k)*wall*2;
 movingBackground(g,s,from,to,k);
 const top=from==='K05'?origin.crown-k*wall:to==='K05'?arrival.crown-(1-k)*wall:-5;
 seat(g,x,cy,h,0,top);
 cage(g,bx,drop,bh,top);
 // On the upper landing the workers climb the *front* of the wall to
 // reach the basket. Mask the machinery before they cross the carved post.
 const boarding=!!origin.posts&&phase<close,alighting=!!arrival.posts&&phase>=exit;
 if(boarding||alighting)movingBackground(g,s,from,to,k,true);
 const carry=s.world?.mode==='ride'&&sign===1&&!s.world.manualLoad;
 const route=alighting?arrival.returnPath:boarding&&carry&&origin.returnPath;
 if(drop>0)for(let i=0;i<selected.length;i++){
  const [u,v]=spot(i,bx,drop,bh);
  const step=clamp((phase-(alighting?exit:0)-i*.17)/1.82);
  const size=carriedSize(bh,selected[i]);
  if(route){
   // Come out from below the carved beetle and return by the same ledges.
   // Even the eighth worker clears the rim before the scene changes.
   const away=alighting?1-step:step;
   if(!away)continue;
   if(away<1){
    const path=[...route,[u,v]],c=g.c;
    c.save();c.globalAlpha*=ease(away/.13);
    crawl(g,alighting?path.reverse():path,step,selected[i],size*(1+.33*ease((.8-away)/.65)));
    c.restore();continue;
   }
  }
  if(carry&&step<1)crawl(g,workerPath(origin,origin.seal[0]+30+i*19,612,drop,u,v),step,selected[i],mix(selected[i]===2?56:44,size,ease((step-.7)/.3)));
  else bug(g,selected[i],u,v,size,i%2?1:-1);
 }
 // The last frame of the trip and the first frame in the new room use
 // exactly the same formation and local floor, including in solo mode.
 const destination=landingRoom(g,to);
 end??=(s.pair?layout.landing.pair:layout.landing.solo).map((dx,i)=>{
  const x=landingX(to,g)+dx,fox=!!(i%2);
  const y=floorY(destination,x)+(fox?4:0)+(s.pair?(i<2?-3:3):0);
  return {x,y,h:clamp(84+(y-590)*.086,71,91)*(fox?.567:1)};
 });
 const crew=[];
 opening(g,current,crew,sign,phase,from,to,view,exit,count,start,end);
 const closed=ease((phase-close)/.76)*(1-ease((phase-brake)/.7));
 // Walking passengers can stand in front of the stone lip. Once both
 // pairs are inside, the moving grille too belongs behind the jambs.
 const inside=k>0&&k<1||closed>0&&!!(k===0?origin:arrival).posts;
 if(!boarding&&!alighting&&!inside)movingBackground(g,s,from,to,k,true);
 // The crew leaves in this landing's light. Switch palettes only while
 // the car doors are closed, so crossing to the room doesn't recolour them.
 g.party(crew,k<.5?landingRoom(g,from):destination);
 littlePassenger(g,s,crew,x,cy,h,phase,exit);
 cabinGate(g,x,cy,h,closed);
 if(phase<brake&&k>0&&half<1)g.light(x,cy-77,151,'#ffc554',.13+.08*Math.sin(phase*5));
 if(inside)movingBackground(g,s,from,to,k,true);
 if(!s.arrivalFx&&phase>=brake){s.arrivalFx=true;s.fx('brzda')}
 return phase>=11.68
}
// The weight printed on the empty basket is its tare. Only the chosen
// workers occupy the three visible rows above the rim, including in transit.
function spot(i,x,y,h){
 return [x+(i%3-1)*.201*h,y-h*(.377+.149*Math.floor(i/3))];
}
const carriedSize=(h,n)=>Math.min(n===2?37:30,h*(n===2?.205:.166));
const rack=(i,N,base)=>[base.x+(i-(N-1)/2)*Math.min(base.pitch,base.width/N),base.y];
function workerPath(at,x,y,base,u,v){
 const [bx]=at.weight,[sx,sy]=at.seal;
 return [[x,y],[x,605],[sx-48,604],[sx-29,sy+195],[sx,sy+119],[sx-34,sy+72],[sx-70,sy+96],[bx+89,base-94],[bx+42,base-75],[u,v]];
}
// Stable tap geometry, shared empty/lit layers. Only the surface and its
// contents react to contact. This also keeps an empty tray selectable.
function enamel(g,name,x,y,w,h,light){
 g.image(name,x,y,w,h);
 if(light>0)g.image(name+'Lit',x,y,w,h,{opacity:light});
}
function relief(g,key){
 return g.down===key?3:g.hover===key||g.focus===key?-3:0;
}
function scaleSign(g,base,x,value,bright,error){
 const y=base.y,iron=g.getAsset('ironSign');
 if(!iron)g.plaque(x,y,126,91,bright?'#72f5c2':'#85a2ac','#1d1b25f5',21);
 else enamel(g,'ironSign',x,y,base.width,base.height,bright?1:0);
 if(error)g.light(x,y+5,91,'#fe6b36',.39);
 g.words(value,x,y+10,Math.min(base.safe[1]*.83,base.safe[0]/String(value).length*1.23),bright?'#9effef':'#fff5d5',4.5);
}
function pit(g,n,i,tx,ty,w,h,taken,settled,lit){
 const key='worker-'+i,dy=relief(g,key);
 const y=ty+dy;
 if(g.getAsset('beetleTray')){
  const height=Math.min(w*.575,68);
  enamel(g,'beetleTray',tx,y+17,w,height,dy||lit?1:taken?.63:0);
  if(!taken)bug(g,n,tx,y-20,n===2?55:43);
  else if(settled)g.words('✓',tx,y-14,32,'#99ffe6',4);
  else g.light(tx,y-12,31,'#70ebff',.6);
  g.words(n,tx,y+17+height*.248,Math.round(height*.484),'#fff7e2',2);
  if(dy===-3)g.light(tx,y-14,w*.58,'#6ef9ff',.24);
 }else{
  g.plaque(tx,y,w,87,dy?'#c3fcff':taken?'#63bfa2':'#91aeca',taken?'#103f34ed':'#17191df5',10);
  if(!taken)bug(g,n,tx,y-15,n===2?48:38);
  else if(settled)g.words('✓',tx,y-15,32,'#abffe7');
  g.words(n,tx,y+26,29);
 }
 g.button(key,taken?'Vrátit brouka '+n:'Brouk '+n,tx,ty,w,h);
}
function clearControl(s,g){
 const u=g.host('scaleUndo'),dy=relief(g,'empty');
 if(!g.getAsset('undoDisk'))return g.button('empty','Vyjmout brouky',u.x,u.y,u.width,u.height,'↶');
 const c=g.c;c.save();
 if(!s.value.length)c.globalAlpha*=.59;
 enamel(g,'undoDisk',u.x,u.y+dy,u.width,u.height,dy?1:0);
 c.restore();
 g.button('empty','Vyjmout brouky',u.x,u.y,u.width,u.height);
}
const travelTime=1.73;
function release(s,i){
 const j=s.value.indexOf(i);
 if(j<0)return;
 const phase=clamp((s.t-s.when[i])/travelTime);
 (s.returns??={})[i]={phase,t:s.t,slot:j};
 s.value.splice(j,1);
 delete s.when[i];
}
function crawlToTray(s,g,rackBase,at,bucketY,i,idx,k){
 const [x,y]=rack(i,s.r.weights.length,rackBase);
 const n=s.r.weights[i],[bx,,bh]=at.weight;
 const [u,v]=spot(idx,bx,bucketY,bh);
 if(k>=1)return bug(g,n,u,v,carriedSize(bh,n),idx%2?1:-1);
 const path=workerPath(at,x,y-20,bucketY,u,v);
 const size=mix(n===2?55:43,carriedSize(bh,n),ease((k-.72)/.28));
 if(s.returns[i])crawl(g,path.reverse(),1-k,n,size);
 else crawl(g,path,k,n,size);
}
export function weightRoom(s,g){
 const r=s.r,N=r.weights.length,id=s.origin||'P00',at=s.liftStation||tower(g,id);
 const [x,cy,h]=at.car,[bx,by,bh]=at.weight;
 const weights=s.value.map(n=>r.weights[n]);
 if(s.ring!=null){
  if(ride(g,s,s.t-s.ring,'P00','M00',weights,s.boarding))s.nextRound();
  return;
 }
 const plate=s.plate||'zvonice';
 if(s.liftWall)s.liftWall(g);else g.backdrop(plate);
 const rackBase=g.host('workers');
 const carried=s.value.filter(i=>s.t-s.when[i]>=travelTime);
 const {weight,remaining,correct}=inspectRound(s.task,s.round,carried);
 const change=s.indication;
 if(!change)s.indication={before:remaining,after:remaining,at:s.t};
 else if(change.after!==remaining){
  change.before=mix(change.before,change.after,ease((s.t-change.at)/.35));
  change.after=remaining;change.at=s.t;
 }
 const load=s.indication;
 const offset=mix(load.before,load.after,ease((s.t-load.at)/.35));
 const excess=clamp(-offset/4);
 const bucketY=by-86*clamp(offset/6)+7*excess;
 seat(g,x,cy-22*excess,h,0,at.crown);cage(g,bx,bucketY,bh,at.crown);
 if(at.sill)edge(g,plate,at);
 const bright=correct&&carried.length===s.value.length;
 const a=at.bell??g.host(s.origin==='K05'?'summitBell':s.origin==='M00'?'copperBell':'cageBell');
 const glowY=s.origin?a.y:268;
 const pulseTime=s.t-(s.errorAt??-100);
 const swing=s.reduced?0:s.error&&pulseTime<.68?.026*Math.sin(pulseTime*22)*Math.exp(-pulseTime*2.7):relief(g,'ring')*.005;
 if(s.liftLanding)s.liftLanding(g,swing);else landingProps(g,id,s.trip?.flags,swing,at);
 if(!s.origin)helpers(s,g);
 if(s.liftRiders)s.liftRiders(g,excess);else g.party(s.boarding);
 if(!s.liftRiders&&s.trip?.flags.has('P02')&&!s.trip.flags.has('P06'))flight(s,g,s.boarding[1]);
 const wide=Math.min(rackBase.pitch,rackBase.width/N)-5;
 // Draw every wooden seat first. A worker travelling back from the
 // counterweight must not vanish behind a neighbour's tray.
 for(let i=0;i<N;i++){
  const ret=s.returns[i];
  if(ret&&s.t-ret.t>=ret.phase*travelTime)delete s.returns[i];
  const [px,py]=rack(i,N,rackBase);
  const taken=s.value.includes(i)||!!s.returns[i];
  if(s.liftPit)s.liftPit(g,r.weights[i],i,px,py,wide,rackBase.height,taken,carried.includes(i),relief(g,'worker-'+i));
  else pit(g,r.weights[i],i,px,py,wide,rackBase.height,taken,carried.includes(i),false);
 }
 for(let i=0;i<N;i++){
  const ret=s.returns[i],j=s.value.indexOf(i);
  if(ret)crawlToTray(s,g,rackBase,at,bucketY,i,ret.slot,clamp(ret.phase-(s.t-ret.t)/travelTime));
  else if(j>=0)crawlToTray(s,g,rackBase,at,bucketY,i,j,clamp((s.t-s.when[i])/travelTime));
 }
 const scale=name=>{
  const host=g.host(name);
  return at.scaleOffsetY?{...host,y:host.y+at.scaleOffsetY}:host;
 };
 const left=scale('carScale'),right=scale('basketScale');
 const ax=left.x+x-stations.P00.car[0],rx=right.x+bx-stations.P00.weight[0];
 scaleSign(g,left,ax,r.target,bright,false);
 // The basket may be heavier than this player's entire number range.
 // Show the physical overload and a removal cue without raising the level.
 const overRange=weight>s.task.profile.max;
 s.counterweight=overRange?'−':weight;
 scaleSign(g,right,rx,s.counterweight,bright,overRange||s.error&&!bright);
 if(bright){
  g.light(bx,bucketY-81,91,'#5fffc9',.44);g.light(a.x,glowY,115,'#ffe576',.48+.2*Math.sin(g.t*5));
  for(let i=0;i<3;i++){const q=(g.t*1.32+i/3)%1;g.light(mix(rx-69,ax+69,q),right.y+6,21,'#9affe5',Math.sin(q*Math.PI)*.82)}
  if(!s.reduced){
   const q=(s.t*1.1)%1;
   g.light(a.x,glowY+14+q*63,14+q*5,'#fff4b6',Math.sin(q*Math.PI)*.93)
  }
 }else if(!overRange&&s.error&&carried.length===s.value.length){
  g.words(remaining<0?'−':'+',rx+right.width*.7,right.y+8,58,'#ffb68f');
 }
 if(s.error&&pulseTime<.83)g.light(a.x,glowY,85,'#ff612e',.39);
 clearControl(s,g);
 if(s.origin){
  const b=g.host('scaleBack');
  g.button('cancel-lift','Zpět',b.x,b.y,b.width,b.height,'×');
 }
 g.button('ring','Zazvonit',a.x,a.y,a.width,a.height);
 if(s.waiting&&bright&&s.t-load.at>=.3&&!Object.keys(s.returns).length){
  s.waiting=false;
  balance.press(s,'ring');
 }
}
export const balance={
 images:liftImages,
 initial:()=>({value:[],when:{},returns:{},ring:null,waiting:false,arrivalFx:false}),
 draw(s,g){
  s.boarding??=Array.from({length:s.pair?4:2},(_,i)=>({player:i>>1,fox:!!(i%2),x:87+i*(s.pair?69:105),y:595+(i%2)*5,h:i%2?47:83,time:g.t,dir:1}));
  for(const [i,a]of s.boarding.entries())a.time=g.t+i*.16;
  weightRoom(s,g)
 },
 press(s,id){
  if(s.ring!=null)return;
  s.waiting=false;
  if(id==='ring'){
   if(!inspectRound(s.task,s.round,s.value).correct){s.attempt?.(false);return s.fail()}
   if(s.value.some(i=>s.t-s.when[i]<travelTime)||Object.keys(s.returns).length||s.indication&&s.t-s.indication.at<.3){s.waiting=true;return}
   s.fx('zvon');s.ring=s.t;s.speak('finish');return;
  }
  if(id==='empty'){
   for(const i of [...s.value].reverse())release(s,i);
   s.error=false;return
  }
  if(!id.startsWith('worker-'))return;
  const i=+id.split('-')[1];
  if(!Number.isInteger(i)||i>=s.r.weights.length||i<0)return;
  if(s.value.includes(i))release(s,i);
  else{
   const ret=s.returns[i];
   const k=ret?clamp(ret.phase-(s.t-ret.t)/travelTime):0;
   s.value.push(i);s.when[i]=s.t-k*travelTime;delete s.returns[i]
  }
  s.error=false;s.fx('roj',.13)
 }
};
