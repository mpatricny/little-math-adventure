// Optional close-ups inside the author's fixed rooms. The trip, not the
// current picture or active player, holds both personal tokens and inventories.
import {lowerEncounters,enemyScene} from './zvirata.js';
import {combatIcons,dock,flash} from './tlapky.js';
import {cast} from './liska.js';
import {board,choices,choiceY} from '../arithmetic.js';
import {actionAtlas} from '../dvojice/armour.js';
import {HEIGHTS,COLORS} from '../dvojice/crew.js';
import {loadout,gear,offer,boardProgress,stock,upgrade,training,encounter,record,again} from './vystroj.js';
import {littleOne,causeway,pupX} from './stopa.js';
import {ease,clamp,mix} from './atelier.js';
const icons=['charge-empty','charge-charged',...gear.flatMap(k=>stock[k].map(o=>o.key))];
const actions={ready:['knight-idle',5,142,171],sword:['knight-attack',8,136,190],shield:['girl-knight-def',3,139,172]};
export const drills=['P02','P06',...lowerEncounters];
// Author-facing estimates only. As soon as MathBoard starts, activityDesk
// replaces the estimate with the current attempt's exact first answers.
export function battleBrief(visit,planned){
 if(visit==='BX')return 'Tři fáze · 150 životů sólo, 204 ve dvou · se základní výbavou jsme řešili 86 a 110 příkladů';
 if(visit!=='P02'&&drills.includes(visit))return 'Plán '+planned+' vln';
 return 'Odhad '+planned+' příkladů';
}
export function marketImages(e){
 if(e.id==='K02')return [...icons,'shopTop','gold','math-parchment','math-answer-wood'];
 if(drills.includes(e.id))return [...(lowerEncounters.includes(e.id)?['guards','moths']:[]),...icons,...combatIcons,'math-parchment','math-answer-wood',...Object.values(actions).map(a=>a[0])];
 return [];
}
const keyOf=(player,kind)=>stock[kind][player[kind]].key;
function person(g,i,host,chosen=true){
 const h=g.host(host),{x,y,width}=h;
 if(chosen)g.light(x,y,width*.91,'#ffc978',.87);
 g.turn(i?'B':'A',host);
 if(chosen)g.words('✓',x+width*.42,y+width*.28,42,'#9bffcb',6);
 return h;
}
function gems(g,x,y,n,size=39){
 for(let i=0;i<3;i++){
  const px=x+(i-1)*size*1.1;
  if(i<n)g.light(px,y,size*.94,'#93fce7',.41);
  g.image(i<n?'charge-charged':'charge-empty',px,y,size,size);
 }
}
function counter(s,g,index){
 const b=loadout(s),p=b.profiles[index];
 g.backdrop('shopTop');
 const arm=g.host('deskClerk');
 g.image('armorer',arm.x,arm.y,arm.width,arm.height,{base:true,angle:.017*Math.sin(g.t*2)});
 g.light(103,201,156,'#ffb037',.3+.06*Math.sin(g.t*4));
 const {x,y}=g.host('counterGold');
 g.image('gold',x-11,y+39,61);g.words(p.gold,x+58,y+39,38);
 for(let i=0;i<(s.pair?2:1);i++){
  const h=person(g,i,i?'patronB':'patronA',i===index);
  if(s.pair)g.button('customer-'+i,i?'Měsíc':'Slunce',h.x,h.y,h.width,h.width);
 }
 const host=g.host('counter');
 for(const [j,k] of gear.entries()){
  const isSword=k==='sword',what=isSword?'meč':'štít',deal=offer(s,index,k);
  const x=host.x+(j-.5)*host.width*.48,y=host.y;
  const px=x-(deal?91:0);
  const priceId='purchase-'+k,fillId='practice-'+k;
  const active=p.preparation.kind===k,lit=s.exchange?.kind===k&&s.t-s.exchange.at<1.5;
  const size=deal?133:158;
  if(lit)g.flecks(px,y-54,s.t-s.exchange.at);
  const step=g.down===fillId?4:g.hover===fillId?-4:0;
  g.image(keyOf(p,k),px,y-61+step,size,size,{glow:active||step?16:6});
  gems(g,px,y+37+step,active?p.preparation.charges:0,32);
  g.words('Nabít',px,y+96+step,32,'#bcfffe');
  g.button(fillId,'Nabít '+what,px,y,169,263);
  if(!deal)continue;
  const rx=x+101;
  const hot=g.hover===priceId,down=g.down===priceId;
  const top=y-61+(down?4:hot?-5:0);
  g.words('→',x+3,y-59,41,'#ffe080');
  g.image(deal.item.key,rx,top,141,141,{glow:hot?16:5,opacity:deal.canBuy?1:.5});
  const price=deal.token?'token':'gold';
  g.image(price,rx-(deal.token?0:28),y+46,65,58,{glow:hot||deal.token?9:0});
  if(!deal.token)g.words(deal.item.price,rx+35,y+46,31,deal.canBuy?'#fffad3':'#ffa28f');
  g.words(deal.token?'Vyměnit':'Koupit',rx,y+96,31,deal.canBuy?'#fff3bb':'#b59981');
  if(deal.canBuy)g.button(priceId,(deal.token?'Vyměnit žeton za ':'Koupit ')+what,rx,y,170,263);
 }
}
function sheet(s,g,a,anchor,icon){
 const h=g.host(anchor),scale=h.width/618,now=a.last,hover=Number((g.hover||'').split('choice-')[1]);
 const x=choices[hover]??-1000;
 const name=k=>({scroll:'math-parchment',wood:'math-answer-wood'})[k]||k;
 const api={pointer:{x,y:choiceY,down:!!g.down},art:{},sprite:(k,...args)=>k==='fox-icon'?g.actor(true,556,101,46,false,1,g.t,a.index):g.image(name(k),...args)};
 const c=g.c;
 c.save();c.translate(h.x,h.y);c.scale(scale,scale);c.translate(-640,-174);
 board(c,api,g.t,{icon,q:a.q,count:boardProgress(a),
  max:a.limit,bad:now&&!now.correct&&!now.finish?a.q.values.indexOf(now.value):-1,good:now?.correct,help:now&&!now.correct&&!now.finish});
 c.restore();
 if(!now)for(const [i,n] of a.q.values.entries()){
  const bx=h.x+scale*(choices[i]-640),by=h.y+scale*(choiceY-174);
  g.button('choice-'+i,'Výsledek '+n,bx,by,scale*136,scale*84)
 }
}
function sharpen(s,g,a){
 g.backdrop('shopTop',.12);
 const b=loadout(s),p=b.profiles[a.index],h=g.host('chargeTray'),k=keyOf(p,a.kind);
 const dt=a.last?s.t-a.last.when:3;
 g.turn(a.index?'B':'A','studyTurn');
 const arm=g.host('deskClerk');
 g.image('armorer',arm.x,arm.y,arm.width,arm.height,{base:true});
 g.light(h.x,h.y-8,h.width*.69,'#56e2df',.18+.1*a.solved);
 g.image(k,h.x,h.y-36,202,202,{angle:.025*Math.sin(g.t*2),glow:11});
 if(a.last?.correct)g.flecks(h.x,h.y-51,dt*1.3);
 gems(g,h.x,h.y+119,a.solved,63);
 sheet(s,g,a,'chargeMath',k);
}
function armed(g,index,x,y,h,motion,phase){
 const [img,cols,size,base]=actions[motion];
 const pose=g.looks[index],key=index+motion;
 const cache=g.arms??=new Map();
 if(!cache.has(key))cache.set(key,actionAtlas(g.getAsset(img),pose,motion,160,false).image);
 const atlas=cache.get(key),cell=Math.min(phase,atlas.height*cols/160-1),c=g.c;
 const ratio=h*HEIGHTS[pose.height]/size;
 c.save();c.translate(x,y);
 c.fillStyle='#160c18a1';c.beginPath();c.ellipse(0,0,h*.36,h*.067,0,0,Math.PI*2);c.fill();
 c.drawImage(atlas,cell%cols*160,Math.floor(cell/cols)*160,160,160,-100*ratio,-base*ratio,200*ratio,200*ratio);
 c.restore();
}
export function disposeActions(g){
 for(const img of g?.arms?.values()||[])img.width=img.height=1;
 g?.arms?.clear();
}
const burstStep=t=>Math.sin(clamp(t)*Math.PI);
function encounterFrame(s,g,a){
 const deep=lowerEncounters.includes(s.id),small=s.id==='P02'||deep,b=loadout(s),last=a.last,p=b.profiles[a.index];
 const dt=last?s.t-last.when:0,hit=last?.correct,team=s.pair?2:1;
 g.backdrop(s.world.plate,.08);
 if(!deep&&small)causeway(s,g,Infinity,true,true);
 const h=g.host(small?'echoWave':'echoFamily');
 const entry=ease((s.t-s.world.since)/.46),returning=a.end?ease((dt-.97)/.42):0;
 const stance=a.cancel?a.cancel.stance*(1-ease((s.t-a.cancel.at)/.54)):entry*(1-returning),v=s.world.home[1];
 const [aimX,aimY]=deep?enemyScene(s,g,a):[];
 const k=1-a.rest/a.max,tx=deep?aimX:small?h.x-39*k:h.x,ty=deep?aimY:small?h.y+11*Math.sin(g.t*6):h.y;
 if(!deep){
 const bx=mix(pupX(s,v),(small?tx:597),stance);
 const by=mix(v.y-131,(small?ty:382),stance)+Math.sin(g.t*6)*6-49*Math.sin(stance*Math.PI);
 littleOne(g,bx,by,small?81+61*stance:81,.08*Math.sin(g.t*5),small&&stance>.35?-1:1);
 }
 for(let j=0;j<5;j++){
  const r=63+j*17+10*Math.sin(2*g.t+j);
  const op=clamp(5*(1-k)-j);
  if(!op)continue;
  const c=g.c;c.save();c.globalAlpha=.7*op*stance;
  const centerX=tx,centerY=ty;
  c.lineWidth=7-j*.6;c.strokeStyle='#e49dff';c.shadowColor='#9b47ff';c.shadowBlur=11;
  c.beginPath();c.arc(centerX,centerY,r,g.t+j,g.t+j+3.99);c.stroke();c.restore();
 }
 for(let i=0;i<team;i++){
  const active=i===a.index;
  const u=active&&hit?clamp(dt/.46):0,block=active&&last?.echo&&dt>.36&&dt<.9;
  const [hero,fox]=s.world.home.slice(2*i,2*i+2);
  const dest=s.world.center-46+(i-.5*(team-1))*199;
  const x=mix(hero.x,dest,stance),fx=mix(fox.x,dest+92,stance),base=g.builder.y(x);
  const advance=active&&!a.fox?burstStep(u)*16:0;
  const anim=block?'shield':u>0&&u<1&&!a.fox?'sword':'ready';
  if(active)g.light(a.fox?fx:x,base-43,87,COLORS[g.looks[i].color].hex,.56);
  armed(g,i,x+advance,base,mix(hero.h,92,stance),anim,anim==='ready'?Math.floor((g.t+.4*i)*8)%10:anim==='sword'?Math.floor(u*8):Math.floor((dt-.36)*22));
  g.actor(true,fx+(a.fox?burstStep(u)*32:0),g.builder.y(fx)-(a.fox?burstStep(u)*37:0),mix(fox.h,52,stance),false,1,g.t,i);
  if(u>0&&u<1){
   const mx=mix(a.fox?fx:x+46,tx-55,u),my=mix(base-63,ty,u)-63*burstStep(u);
   g.light(mx,my,48,'#acfaff',.9);g.dot(mx,my,10,'#eefffc');
  }
  if(active&&last?.rune)g.flecks(x+49,base-55,dt);
  flash(s,g,a,i,x,fx,base,tx,ty,dt);
 }
 if(hit)g.flecks(tx-32,ty,dt-.35);
 // Let the pup pass in front of the inscription before unrolling the board.
 if(a.cancel||stance<1)return;
 const anchor=s.id==='D08'?'guardianTurn':small?'echoTurn':'nestTurn';
 g.turn(a.index?'B':'A',anchor);
 const icon=a.fox?'fox-icon':keyOf(p,'sword');
 sheet(s,g,a,s.id==='D08'?'guardianMath':s.id==='D03'?'bridgeMath':small?'echoMath':'nestBoard',icon);
 dock(s,g,a,small);
 if(a.end)g.light(tx,ty,171,'#7effd3',ease(dt));
 const prep=p.preparation.kind||last?.rune;
 if(prep){
  const x=g.host(anchor).x;
  g.image(keyOf(p,prep),x,262,104,104,{glow:last?.rune?14:0});
  gems(g,x,336,p.preparation.charges,38);
 }
}
export function drawCounter(s,g){
 const w=s.world,a=w.exercise;
 if(!a)counter(s,g,w.customer);
 else if(a.type==='practice')sharpen(s,g,a);
 else encounterFrame(s,g,a);
 if(a?.type==='encounter'&&!a.cancel&&s.t-w.since<.46)a.since=s.t;
 if(a?.cancel){
  g.hits=[];
  if(s.t-a.cancel.at>=.54){w.exercise=null;return 'closed'}
  return
 }
 const h=g.host(a?'closePractice':'counterExit');
 g.button('return-hall',a?.type==='encounter'?'Přeskočit boj':'Zpět',h.x,h.y,h.width,h.height,'×');
 if(!a?.last)return;
 const elapsed=s.t-a.last.when;
 if(elapsed<(a.end?1.39:a.last.correct?.95:1.55))return;
 if(a.end){
  s.fx('odil');w.exercise=null;
  if(a.type==='encounter'){
   (s.trip.calmed??=new Set()).add(s.id);return 'closed';
  }
 }else again(s,a);
}
export function counterPress(s,key){
 const w=s.world,a=w.exercise;
 if(a?.cancel)return;
 if(key==='return-hall'){
  if(a?.type==='encounter'){
   if(a.end)return;
   a.cancel={at:s.t,stance:ease((s.t-w.since)/.46)};
   return;
  }
  w.exercise=null;
  if(a?.type!=='practice')return 'closed';
  return;
 }
 if(!a){
  if(key.startsWith('customer-')&&s.pair)w.customer=Number(key==='customer-1');
  for(const name of gear){
   if(key==='purchase-'+name&&upgrade(s,w.customer,name)){
    s.exchange={kind:name,at:s.t};s.fx('kov');
   }
   if(key==='practice-'+name)w.exercise=training(s,w.customer,name);
  }
  return;
 }
 if(key.startsWith('magic-')){
  if(cast(s,a,key.slice(6)))s.fx('ozvena');
  return;
 }
 if(!key.startsWith('choice-'))return;
 const value=a.q.values[Number(key.slice(7))];
 if(record(s,a,value))s.fx(a.last.correct?a.type==='practice'?'kov':a.fox?'ozvena':'retez':'kamen');
}
export function counterOpen(s,fight=false){
 const w=s.world;
 if(fight&&s.id==='D08')s.speak('battle');
 w.customer=0;
 w.exercise=fight?encounter(s,window.scenario.rooms[s.e.area].battle):null;
 w.mode='counter';w.since=s.t;
}
