import {carriage} from '../../silverpond-passage-v4/revize/varianty/koleje/model/vozik.js';
import {emptyTrain} from '../../silverpond-passage-v4/stezka/kolej.js';
import {charge} from './rytiny.js';
import {waterline} from './vlnky.js';
import {hullBadge,dressed,tall,count,landingMember,portalMember,stance} from './dvojice.js';
import {chooseAscent,fitSteps,paintSteps,wideGate,rise,stairParty} from './tri-vystup.js';
import {rocks} from './quarry.js';
import {hunt,traceProps} from './stopa.js';
import {W,H,host,zone,rooms,sin,cos,min,max,clamp,mix,step,arc,PI,fight,cleared,closeup,lamplight} from './route.js';
const kinds={trees:2,water:1,fall:4,clouds:3};
chooseAscent(rooms.find(r=>r.id==='ascent'),globalThis.window?.trek?.art,globalThis.location?.search);
const groups={sky:'Obloha',clouds:'Mraky',distance:'Hory',viaduct:'Viadukt',ridge:'Skály',path:'Cesta',trees:'Stromy',water:'Voda',fall:'Vodopád',foreground:'Popředí'};
export const background=s=>fight(s)?'b'+s.index:'t'+(s.room.terrain?rooms.findIndex(r=>r.id===s.room.terrain):s.index);
export function slices(s){
 return window.trek.cuts[background(s)].map(a=>[a.name,groups[a.name]]).concat(fight(s)?[]:s.index===1?[['portal','Vrata'],['lamp','Lucerna']]:s.index===0?[['ship','Loď'],['lamp','Lucerny']]:s.index>=3?[['wares',s.index===3?'Návěstidla':s.index===4?'Vozík':'Zával']]:[],[['cast','Postavy']]);
}
export const clock=s=>s.reduced?0:s.time;
export const elapsed=s=>s.t*(s.reduced?3:1);
const shadow=(draw,x,y,w,a=.62)=>draw({im:'shade',kind:7,x:x-w,y:y-.21*w,w:w*2,h:.42*w,alpha:a});
export function craft(s){
 const ship=host('ship'),u=s.phase==='arrive'?elapsed(s):6;
 const k=step(u,0,1.76);
 const w=mix(210,ship.width,k);
 return {x:s.reduced?ship.x:mix(-54,ship.x,k),y:ship.y-113*(s.reduced?0:1-k)+2.4*sin(clock(s)*2.6),w,k:w/378,u};
}
export function lights(s){
 const [a,b,c]=s.room.lights,t=clock(s);
 const k=lamplight(s);
 if(closeup(s)&&!wideGate(s))return [[301,360,.11],[301,211,.23],[307,631,.13]];
 if(fight(s))return [[227,517,.32*k],[493,561,.37*k],[1022,527,.41*k]];
 if(s.index===0){const ship=craft(s);return [[...a,.69*k],[...b,.23*k],[ship.x+155*ship.k,ship.y-155*ship.k,.83*k]]}
 if(s.index===1)return [[...a,.82*k],[...b,.17*rise(s)],[...c,.22*rise(s)]];
 if(s.index===2||s.index===5)return [[...a,.83+.06*sin(t*7)],[...b,.09*k],[...c,s.lit?.56:0]];
 if(s.index===3)return [[...a,s.marks?.49:0],[...b,s.marks>1?.58:0],[...c,0]];
 return [[...a,.21*k],[...b,.08+.05*sin(2*t)],[...c,0]];
}
function costume(draw,key,n,x,y,h,dir=1){
 const {tile,W:w,meta}=window.trek.cells;
 // Running frames crouch lower than the standing fox. Use the same
 // ear-to-jaw scale as the wardrobe instead of scaling up each running pose.
 if(key==='trot')h*=meta.trot.visible/meta.fox.visible*1.055;
 const m=meta[key],f=m.start+n,side=tile*h/m.visible;
 draw({im:'posadka',norm:'posadka-n',kind:6,x:x-side/2,y:y-m.base*h/m.visible,w:side,h:side,
   flip:m.flip*dir,uv:[f%6*tile/w,Math.floor(f/6)*tile/w,1/6,1/6]});
}
const clips={crab:[200,200,4,100,151,108],crabH:[200,200,4,100,155,108],crabA:[200,200,4,100,152,108],
 leaf:[176,160,8,90,134,132],leafA:[220,200,6,110,172,149],ready:[200,200,5,100,171,142],sword:[200,200,8,99,190,136],
 shield:[200,200,3,100,171,142],stride:[200,200,3,100,171,142],foxA:[240,240,4,128,222,186]};
function clip(a,draw,im,n,x,y,h,dir=1){
 const img=a[im],[w,b,cols,cx,feet,v]=clips[im],k=h/v;
 draw({im,kind:6,norm:im+'-n',x:x-(dir===1?cx:w-cx)*k,y:y-feet*k,w:w*k,h:b*k,flip:dir,
  uv:[n%cols*w/img.width,Math.floor(n/cols)*b/img.height,w/img.width,b/img.height]});
}
function pair(draw,s,k,x,y,h,dir,run,pose){
 const t=clock(s);
 const walk=run&&!s.reduced;
 if(!k)costume(draw,'walk',pose??(walk?Math.floor(s.walkTime*12)%4:t%4>3.7?15:11),x,y,h,dir);
 else costume(draw,walk?'trot':'fox',walk?Math.floor(s.walkTime*14)%8:Math.floor(t*6)%10,x,y,h,dir);
}
// The first crew has tied up on the far side of the jetty. The foreground
// posts are painted last. A few water pixels belong to the base shore layer.
function moored(s,draw){
 const {x,y,width:w}=host('moored'),k=w/378,water=y+1.6*sin(clock(s)*2.1+.5);
 const hull={im:'boat',norm:'lod-n',kind:6,x:x-w/2,y:water-233*k,w,h:249*k,flip:-1};
 if(!s.view){shadow(draw,x,water-4,w*.47,.52);draw({...hull,kind:8,y:water+215*k,h:-249*k,alpha:.49})}
 if(!s.view)waterline(draw,x,water,w,-1,clock(s),s.dusk);
 draw(hull);draw({...hull,im:'bort'});
 const rope=host('tether');
 draw({im:'tether',kind:7,x:rope.x,y:rope.y,w:rope.width,h:rope.height});
 hullBadge(draw,0,x+18,water-w*.141,14);
}
function landing(s,draw,show){
 const {x,y,w,k,u}=craft(s),t=clock(s),rowing=u<1.53&&!s.reduced;
 const hull={im:'boat',norm:'lod-n',kind:6,x:x-w/2,y:y-233*k,w,h:249*k};
 const i=rowing?8+[0,1,2,3,4,5,7][Math.floor(t*7)%7]:[7,7,0,1,2,3,2,1,0,7][Math.floor((s.time-s.lastWave<1.55?s.time-s.lastWave:t%7)*6)]??7;
 if(show('ship')){
  if(!s.view){shadow(draw,x,y-4,w*.47,.52);draw({...hull,kind:8,y:y+215*k,h:-249*k,alpha:.64})}
  if(!s.view)waterline(draw,x,y,w,1,t,s.dusk);
  draw(hull);
 }
 const ashore=[];
 if(show('cast')){
  const side=122*k*765/596;
  draw({im:rowing?'veslar':'prevoznik',norm:'prevoznik-n',kind:6,x:x+53*k-side*.5,y:y-56*k-side*696/765,w:side,h:side,
    flip:rowing?1:-1,uv:[(i%4)/4,Math.floor(i/4)/4,.25,.25]});
  if(s.phase==='arrive'){
   for(let j=0;j<count(s);j++){
    const m=landingMember(s,j),v=clamp((u-m.start)/.79);
    const [tx,ty,dir,th]=s.path.at(s.spawn-j*s.path.lag);
    if(s.looks&&!m.p){
     if(!s.view)shadow(draw,tx,ty,th*.38);
     pair(dressed(draw,s,m.p),s,m.k,tx,ty+3*m.k,th*(m.k?.61:tall(s,m.p)),u<3.12?-dir:dir,false);
     continue;
    }
    const px=mix(x+m.x*k,tx,v),py=mix(y-m.y*k,ty+m.k*4,v)-arc(v)*(m.k?77:86);
    const size=mix(m.h*k,th*(m.k?.61:1),v)*(m.k?1:tall(s,m.p));
    const f=()=>pair(dressed(draw,s,m.p),s,m.k,px,py,size,dir,v>0&&v<1,v===0?13:v<1?14:8);
    if(v>.12)ashore.push(f);else f();
    if(v>.9&&!s.view)shadow(draw,tx,ty+m.k*4,th*.41);
   }
  }
 }
 if(show('ship')){
  draw({...hull,im:'bort'});
  if(s.looks)hullBadge(draw,1,x-36*k,y-58*k,24*k);
 }
 if(show('lamp')&&s.view!==1&&s.view!==2){
  const alpha=s.view===3&&s.solo==='lamp'?1:lamplight(s);
  if(alpha>0)draw({...hull,im:'boatLamp',alpha});
 }
 if(show('cast')&&rowing)draw({im:'veslo',kind:6,norm:'veslo-n',x:x-250*k,y:y-225*k,w:512*k,h:320*k,
   uv:[i%4/4,Math.floor((i-8)/4)/2,.25,.5]});
 ashore.forEach(f=>f());
}
function creature(a,draw,s,x,y,h,hit=0,attack=0,sleep=false){
 const t=clock(s),key=s.room.actor;
 if(key==='crab'){
  let frame=Math.floor(9*t)%24;if(frame>12)frame=24-frame;
  clip(a,draw,hit?'crabH':attack?'crabA':'crab',attack||hit?min(6,Math.floor((attack||hit)*7)):frame,x,y,h,sleep?-1:1);
 }else if(key==='leaf'){
  clip(a,draw,attack?'leafA':'leaf',attack?min(11,Math.floor(attack*12)):Math.floor(t*7)%8,x,y,h,sleep?-1:1);
 }else{
  const hop=attack?sin(PI*attack):0;
  const f=sleep?3:hit?1:attack?(attack<.22||attack>.84?1:2):t%3.5>3.10?1:0;
  const im='ram'+f,b=a[im],w=h*1.13*b.width/b.height;
  draw({im,kind:6,norm:im+'-n',x:x-w*.5,y:y-h*1.057-hop*h*.19,w,h:h*1.13});
 }
}
function doorway(s,a,draw,detail){
 const portal=host('portal'),door=host('slab'),frame=host('doorway');
 // Both views use the same portal coordinates. The lintel clips the slab as it rises.
 const scale=detail?1:portal.width/(584*W/a.doorway.width);
 const viewX=x=>detail?frame.x+x-W/2:portal.x+(x-364*W/a.doorway.width)*scale;
 const viewY=y=>detail?frame.y+y-H/2:portal.y+(y-816*W/a.doorway.width)*scale;
 if(detail){
  const w=frame.width,h=w*a.doorway.height/a.doorway.width;
  draw({im:'doorway',kind:7,x:frame.x-w/2,y:frame.y-h/2,w,h});
 }else{
  const w=portal.width,h=w*a.arch.height/a.arch.width;
  if(!s.view)shadow(draw,portal.x,portal.y,w*.59,.78);
  draw({im:'arch',norm:'arch-n',kind:6,x:portal.x-w/2,y:portal.y-h,w,h});
 }
 const height=door.width*a.slab.height/a.slab.width;
 const travel=door.y-266,visible=(1-s.angle)*travel;
 if(visible>.2){
  const crop={x:viewX(door.x-door.width/2),y:viewY(door.y-travel),
   w:door.width*scale,h:visible*scale,uv:[0,1-visible/height,1,visible/height]};
  draw({im:'slab',norm:'slab-n',kind:6,...crop});
  if(!s.view)for(let i=0;i<3;i++){
   const alpha=charge(s,i);if(alpha>0)draw({im:'wire'+i,kind:7,...crop,alpha});
  }
 }
 if(!detail)return;
 const t=elapsed(s);
 for(let i=count(s)-1;i>=0;i--){
  const {p,k,x,y,h,v,d,alpha}=portalMember(s,i,t);
  shadow(draw,x,y,h*.42,.63*alpha);
  pair(dressed(obj=>draw({...obj,alpha}),s,p),{...s,walkTime:t+p*.12},k,x,y,h,d,v>0);
 }
}
function prop(draw,a,im,x,y,h,flip=1,angle=0,alpha=1){
 const w=h*a[im].width/a[im].height;
 draw({im,norm:im+'-n',kind:6,x:x-w/2,y:y-h,w,h,flip,angle,alpha});
}
function highPass(draw,a,s,show){
 const t=clock(s),u=elapsed(s),trade=s.phase==='trade';
 if(s.index===3&&show('wares')){
  for(const id of ['first','second']){const z=zone(s,id);prop(draw,a,'winch',z.x+(id==='first'?-24:24),z.y+4,z.width*.52)}
 }
 if(s.index===4){
  const guard=zone(s,'guard'),miner=zone(s,'miner');
  if(show('cast')){
   if(!s.view)for(const {x,y} of [guard,miner])shadow(draw,x,y,32);
   const greeting=trade||s.pick&&s.p>s.path.end-.88;
   prop(draw,a,'guard'+(greeting?u>.8?3:2:Math.floor(t*.86)%2),guard.x,guard.y,74,-1);
   prop(draw,a,'miner'+(s.pick||trade&&s.line===5&&u>1.17?1:0),miner.x,miner.y,74,-1);
   if(trade&&s.line===5&&u>1.14){
    const p=step(u,1.14,2.27);
    prop(draw,a,'pick',mix(miner.x-25,809,p),mix(miner.y-16,534,p)-arc(p)*89,55,1,p*1.6-.6,1-step(u,2.32,2.85));
   }
  }
 }
 if(s.index===5&&show('wares')){
  const r=host('rubble');
  if(!s.previewProgress&&s.done<s.total&&!s.view)shadow(draw,r.x,r.y-7,r.width*.52,.76);
  rocks(draw,s,u);
 }
}
// Rotate the pick around a grip on the moving hand, not around the image centre.
function tool(draw,a,s,x,y,h,dir){
 const u=elapsed(s),swing=s.phase==='strike',walk=s.phase==='walk';
 const stroke=swing?step(u,.09,.33)-step(u,.37,.75):0;
 const wind=swing?step(u,0,.09)-step(u,.09,.25):0;
 const pose=walk?.07*sin(s.walkTime*10):0;
 const angle=dir*(.82*stroke-.91*wind-.21+pose);
 const gripX=x+dir*h*.23,gripY=y-h*(.41+pose);
 const w=h*.73*a.pick.width/a.pick.height;
 const dx=w*.30*dir,dy=-h*.73*.28;
 prop(draw,a,'pick',gripX+cos(angle)*dx-sin(angle)*dy,
  gripY+sin(angle)*dx+cos(angle)*dy+h*.73*.5,h*.73,dir,angle);
}
export function fighting(s){
 const hit=s.phase==='hit'&&s.attack.charge,pet=!!s.attack?.fox,u=elapsed(s);
 const charge=s.phase==='reply'?clamp(u/.67):0,recoil=hit?clamp((u-.48)/.54):0;
 const push=sin(PI*charge)**2,away=sin(PI*recoil);
 const advance=hit?step(u,0,.39)-step(u,.65,1.01):0;
 const h=[148,152,182][s.index];
 return {hit,pet,u,charge,recoil,h,advance,x:1000+away*28-push*427};
}
function arena(s,a,draw){
 const {hit,pet,u,charge,recoil,h,advance,x}=fighting(s),y=628;
 if(!s.view)shadow(draw,x,y,h*.52);
 creature(a,draw,s,x,y,h,recoil,charge,s.phase==='victory');
 const order=s.looks?[2,3,0,1]:[0,1];
 for(const i of order){
  const k=i%2,p=i>>1,[sx,sy,b]=stance(s,k,p);
  const active=hit&&!!k===pet&&p===(s.attack?.player||0);
  const paint=dressed(draw,s,p);
  const px=mix(sx,1000-(k?128:144),active?advance:0),py=mix(sy,y,active?advance:0);
  if(!s.view)shadow(draw,px,py,b*.42);
  if(active&&u>=.29&&u<.77){
   clip(a,paint,k?'foxA':'sword',Math.floor((k?7:8)*(u-.29)/.48),px,py-arc(advance)*11,b,k?-1:1);
  }else if(k)pair(paint,s,k,px,py-arc(active?advance:0)*23,b,active&&u>.78?-1:1,active);
  else if(s.phase==='reply')clip(a,paint,'shield',min(11,Math.floor(charge*12)),px-10*sin(charge*PI)**6,py,b);
  else if(active)clip(a,paint,'stride',min(8,Math.floor(u<.29?u*18:5+(u-.77)*11)),px,py-arc(advance)*20,b);
  else clip(a,paint,'ready',Math.floor((clock(s)+.62*p)*8)%10,px,py,b);
 }
}
export function paintScene(s,a,draw){
 const bg=background(s),cuts=window.trek.cuts[bg],show=k=>s.view!==3||!s.solo||k===s.solo;
 const steps=s.room.steps&&!fight(s)?fitSteps(s,W,H):null;
 const terrain=front=>{
  for(const p of cuts){
   const anchor=host(p.name),behind=s.room.foregroundBehind&&p.name==='foreground';
   if(!show(p.name)||(!behind&&anchor.depth>host('actors').depth)!==front)continue;
   // The old cut includes a boulder precisely where the new stair begins.
   if(steps&&p.name==='foreground'){
    const w=steps.rock.x-p.x;
    draw({...p,im:bg+p.name,x:p.x+anchor.x,y:p.y+anchor.y,w,uv:[0,0,w/p.w,1]});
    continue;
   }
   draw({...p,im:bg+p.name,x:p.x+anchor.x,y:p.y+anchor.y,kind:s.view===0?kinds[p.name]||0:0});
  }
  if(steps){
   if(!front){
    const frame=host('doorway');
    paintSteps(s,draw,show,steps,host('slab'),{...frame,height:frame.width*a.doorway.height/a.doorway.width});
   }
   else if(show('foreground'))draw({...steps.front,im:'t1triFront'});
  }
 };
 if(s.view===5){
  const d=s.facing,at=clock(s);
  for(const j of [0,1]){
   const layer=dressed(p=>draw({...p,mode:j?2:5}),s,0);
   const y=317+j*363;
   const motion=at%2;
   if(s.index<3){
    const attack=s.replay&&motion<1,block=s.replay&&!attack;
    clip(a,layer,attack?'sword':block?'shield':'ready',attack?Math.floor(motion*8):block?Math.floor((motion-1)*12):Math.floor(at*8)%10,241,y,237,d);
   }else costume(layer,'walk',Math.floor(at*11)%4,241,y,237,d);
   costume(layer,'trot',Math.floor(at*12)%8,654,y,156,d);
   if(s.index>=3)prop(layer,a,s.index===4?'miner'+(s.replay?1:0):s.index===5?'pick':'guard'+(s.replay?2:0),1103,y,225,d);
   else creature(a,p=>layer({...p,flip:(p.flip||1)*d}),s,1103,y,215,0,s.replay?(at%1.7)/1.7:0);
  }
  return;
 }
 if(closeup(s)&&!wideGate(s)&&s.view===0){doorway(s,a,draw,true);return}
 terrain(false);
 if(s.view===4){terrain(true);return}
 if(fight(s)){
  if(!s.board&&show('cast'))arena(s,a,draw);
  terrain(true);return;
 }
 if(s.index<2&&show('lamp')&&s.view!==1&&s.view!==2){
  const alpha=s.view===3&&s.solo==='lamp'?1:lamplight(s);
  if(alpha>0)draw({im:bg+'lanterns',x:0,y:0,w:W,h:H,alpha});
 }
 if(s.index===1&&!steps&&show('portal'))doorway(s,a,draw,false);
 if(show('wares'))traceProps(s,a,draw);
 if(s.index>=3)highPass(draw,a,s,show);
 if(s.index===0){
  if(s.looks&&show('ship'))moored(s,draw);
  landing(s,draw,show);
 }
 if(show('cast')){
  if(!cleared(s)||s.index===2||s.index===5){
   const e=zone({room:rooms[s.index===5?2:s.index]},'foe'),x=cleared(s)?848:e.x,y=cleared(s)?646:e.y;
   if(!s.view)shadow(draw,x,y,e.height*.48);
   creature(a,draw,s,x,y,e.height,0,s.phase==='challenge'?step(elapsed(s),0,.58):0,cleared(s));
  }
  if(s.phase!=='arrive'&&s.camera.z<2.6)for(const {x,y,h,d,k,p,alpha,climb} of stairParty(s,elapsed(s))){
   if(steps&&alpha<=0)continue;
   const through=steps&&s.phase==='lift';
   const running=through||s.phase==='walk'||s.phase==='entering',lead=p===0;
   const layer=dressed(obj=>draw({...obj,alpha}),s,p);
   if(k&&lead&&['kindle','sniffMap'].includes(s.phase)){hunt(s,layer,x,y-3,h);continue}
   if(!s.view)shadow(draw,x,y,h*.38,.62*alpha);
   const mining=s.index===5&&s.p>=s.path.times[zone(s,'rock').at]-.01;
   const face=mining&&!running?-1:d;
   const pose=lead&&s.phase==='kindle'?(elapsed(s)<1?8:elapsed(s)<4.5?9:elapsed(s)<5.4?10:11):lead&&s.phase==='trade'&&s.line===5&&elapsed(s)>1.9?11:undefined;
   const height=h*(k?.61:tall(s,p));
   // The approach shot and the battlefield share the same equipped silhouette.
   if(!k&&!cleared(s)&&!running)clip(a,layer,'ready',Math.floor((clock(s)+p*.62)*8)%10,x,y,height,face);
   else if(!k&&!cleared(s)&&s.intent==='enemy'&&s.dest-s.p<.35)
    clip(a,layer,'stride',min(8,Math.floor(9*clamp(1-(s.dest-s.p)/.35))),x,y,height,face);
   else {
    const actor=p||through?{...s,time:s.time+.31*p,walkTime:(through?elapsed(s):s.walkTime)+.19*p}:s;
    const back=climb&&!k?4+(s.reduced?0:Math.floor(actor.walkTime*12)%4):pose;
    pair(layer,actor,k,x,y,height,face,running,back);
   }
   if(!k&&lead&&(s.descending||s.index===4&&s.pick||s.index===5&&s.p<=s.path.times[zone(s,'rock').at]+.01))tool(layer,a,s,x,y,height,face);
  }
 }
 // After the order, send the empty wagon down to the mine. The foreground
 // is a real separate cut, so the far wheel disappears behind the brush.
 if(s.index===4&&show('wares')){
  const pose=emptyTrain(s);
  if(pose){
   const ratio=W/1280,cart=zone(s,'cart'),f=ratio*pose.h/80;
   const projected={...pose,x:cart.x+(pose.x-701)*ratio,y:cart.y+(pose.y-710)*ratio,h:pose.h*ratio};
   if(!s.view)shadow(draw,projected.x,projected.y+3*f,55*f);
   carriage(projected,pose.dist,draw);
  }
 }
 terrain(true);
}
