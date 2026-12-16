import {turn,emblem,stance,count,landingMember} from './dvojice.js';
import {quarryFx} from './quarry.js';
import {flag,weigh} from './signal.js';
import {discussion} from './pribeh.js';
import {traceFx} from './stopa.js';
import {W,H,host,zone,sin,cos,min,max,clamp,mix,step,arc,PI,fight,active,cleared,destination,goal,slot,closeup,lamplight,cueSpot,current} from './route.js';
import {sockets,tiles,dropKey,touches} from './weave.js';
import {camera} from './render.js';
import {elapsed,clock,craft,fighting} from './stage.js';
import {fitSteps,returning,wideGate,rise} from './tri-vystup.js';
import {star,label,shadow,cue} from '../../silverpond-passage-v4/scenery.js';
import {board} from '../../silverpond-passage-v4/arithmetic.js';

function glow(c,x,y,r,color,alpha){
 c.save();c.globalAlpha*=clamp(alpha);c.globalCompositeOperation='screen';
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(.4,color+'72');g.addColorStop(1,color+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
}
function burst(c,x,y,r,u,color='#ffda65',count=32){
 if(u<0||u>1.3)return;
 const q=clamp(u/1.3),k=1-(1-q)**3;
 glow(c,x,y,r*.84,color,(1-k)*1.9);
 c.save();c.globalAlpha=1-q;
 for(let i=0;i<count;i++){
  const a=i*2.3999,f=r*k*(.28+((i*57)%101)*.008);
  const px=x+cos(a)*f,py=y+sin(a)*f*.86+q*q*89-q*60;
  star(c,px,py,(1-q*.73)*(3+i%9),i%4?color:'#fff8e4');
 }
 c.restore();
}
function birds(c,s,t){
 const w=s.index===2?305:s.index>=3?258:490;
 for(let i=0;i<(s.index===2?5:3);i++){
  const k=(i*.049+t*.041+.23)%1;
  const x=(s.index===2?365:s.index===3?55:s.index===4?232:s.index===5?524:310)+k*w,y=108+32*sin(k*6+i*.38)+i*12;
  const f=sin(t*6.6+i)+.2,span=7+i*.82;
  c.save();c.translate(x,y);c.rotate(-.08+.22*sin(k*7));c.globalAlpha=(.44+.07*i)*step(k,0,.1)*(1-step(k,.86,1));
  c.fillStyle='#212030';c.beginPath();c.moveTo(-span,span*f);
  c.quadraticCurveTo(-span*.41,-2,0,0);c.quadraticCurveTo(span*.61,-3,span,-f*span*.75);
  c.quadraticCurveTo(span*.5,.92,1,1.3);c.lineTo(-1,2.4);c.quadraticCurveTo(-span*.4,0,-span,f*span);c.fill();c.restore();
 }
}
function cascade(c,s,t,battle){
 const [x,y,h,r]=battle?[331,425,243,40]:[713,490,216,34];
 const foam=1+2*(1-step(s.time-s.splash,.05,1.1));
 c.save();c.globalCompositeOperation='screen';c.lineCap='round';
 if(!s.reduced){
  for(let i=0;i<60;i++){
   const k=(i*.4179+t*(1.15+.082*(i%4)))%1,fy=k*k;
   const a=x+(battle?-30:19)*(1-fy)+sin(i*13.9)*r*(.43+.4*fy);
   c.strokeStyle='rgba(200,236,255,'+.36*arc(k)+')';c.lineWidth=.54+i%3*.56;
   c.beginPath();c.moveTo(a,y-h+fy*h);c.lineTo(a+(battle?.89:-.7),y-h+fy*h+.9+k*16);c.stroke();
  }
  for(let i=1;i<72;i++){
   const k=(t*.9+i*.618)%1,px=x+sin(i*59)*(10+k*43)*foam,py=y-2-arc(k)*(5+i%21)*foam;
   shadow(c,px,py,1.7-k,1.7-k,'#cbf3ffb0');
  }
 }
 for(let i=0;i<6;i++)glow(c,x+sin(t*.86+i*12)*38,y-17+6*cos(t*1.1+i),r*.9,'#c7e4f6',.18);
 c.restore();
 const x0=battle?373:0,w=battle?636:591;
 for(let i=0;i<54;i++){
  const f=sin(i*454.9+t*2.9);
  if(f<.60)continue;
  const px=x0+(i*337.5%w),py=(battle?438:487)+i*13.45%(battle?76:99);
  shadow(c,px,py,9*f,1,'#a8e7ff87');
  star(c,px,py,9*(f-.6),'#f8fffe');
 }
 if(!battle){
  const b=craft(s);
  c.save();c.globalAlpha=lamplight(s);
  glow(c,b.x+b.k*155,b.y-b.k*155,37,'#ffb537',.62);
  for(let i=0;i<7;i++)shadow(c,386+5*sin(t*3+i),696+i*7,9+4*cos(i*t),1.25,'#ffc9807e');
  c.restore();
  if(b.u<2.1&&!s.reduced)for(let i=0;i<18;i++){
   const k=(t*1.3+i*.083)%1;
   shadow(c,b.x-80-125*k,b.y-4-k*25+sin(i*7)*k*18,(1-k)*12,(1-k)*2,'#b2f6ff90');
  }
 }
}
function brazier(c,s,t){
 const [x,y]=s.room.lights[0];
 glow(c,x,y,83+sin(t*7)*6,'#ff890c',.66);
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<12;i++){
  const f=(t*1.73+i*.69)%1,h=(1-f)*12;
  const x1=x+sin(7*i)*21*(1-f)+sin(5*t+i)*2;
  const y1=y-4-f*(22+12*cos(i*67));
  glow(c,x1,y1,h+3,'#ff8817',.56);
  shadow(c,x1,y1,h*.28,h*.76,'#ffc939a3');
  const k=(t*.56+i*.69)%1;star(c,x+22*sin(i)+k*17,y-80*k,3*(1-k),'#ffdf67');
 }
 c.restore();
 if(s.lit&&s.index===2){
  const f=step(elapsed(s),0,1.15);
  for(let i=6;i<s.path.points.length;i++){
   const [u,v]=s.path.points[i];
   if(s.phase==='kindle'&&(i-5)/8>f)continue;
   glow(c,u-18,v-6,32,'#ffaf3d',.29);
   star(c,u-18,v-6,4+2*sin(t*4+i),'#ffe197');
  }
 }
}
function weather(c,s){
 const t=clock(s),b=fight(s);
 if(!b){
  if(s.index!==1)birds(c,s,t);
  if(s.index===2||s.index===5)brazier(c,s,t);
  if(s.index===1){
   c.save();c.globalCompositeOperation='screen';
   for(let i=0;i<5;i++){
    const x=184+i*37+6*sin(.46*t+i*9);
    const g=c.createLinearGradient(255,66,472,580);
    g.addColorStop(0,'#ffd35323');g.addColorStop(1,'#fff6b100');
    c.fillStyle=g;c.beginPath();c.moveTo(x,64);c.lineTo(x+20,50);c.lineTo(x+420,660);c.lineTo(x+193,652);c.fill();
   }c.restore();
  }
  if(s.index<2)for(const [x,y] of s.room.lights.slice(0,s.index===0?3:1))glow(c,x,y,43+sin(t*6)*4,'#ffb850',.48*lamplight(s));
 }
 if(s.index===0)cascade(c,s,t,b);
 if(s.reduced)return;
 const r=s.index===2;
 for(let i=0;i<(r?56:33);i++){
  const x=(i*333.23+t*(r?25:10)+13*sin(t*.71+i))%W;
  const y=242+(i*373+t*(r?2.45:5.7)+18*sin(i+t))%462;
  const a=sin(t*1.11+i*3.1)*.52+.47;
  if(a<.11)continue;
  c.save();c.globalAlpha=a*.74;shadow(c,x,y,1+i%3*.45,1.35,'#ffefa9');
  if(i%5===1)star(c,x,y,4.2,'#fff5b4');c.restore();
 }
 if(!b&&s.index===1)for(let i=0;i<11;i++){
  const k=(i*.618+t*.12)%1;
  const x=60+i*26+k*270+sin(k*11+i)*58,y=k*685;
  c.save();c.translate(x,y);c.rotate(k*9+i);c.globalAlpha=arc(k)*.82;
  shadow(c,0,0,6,2.3*Math.abs(cos(i+t*2.7)),i%2?'#f7af3d':'#ccde66');c.restore();
 }
}
const inks={yellow:'#ffc548',blue:'#55d8ff',red:'#ff816c',green:'#93ee9e'};
function arrow(c,x,y,x1,y1,color,rule,pulse){
 const length=Math.hypot(x1-x,y1-y);
 c.save();c.translate(x,y);c.rotate(Math.atan2(y1-y,x1-x));
 c.lineJoin='round';c.lineCap='round';
 const shaft=()=>{c.beginPath();c.moveTo(0,0);c.lineTo(length-10,0);c.moveTo(length,0);
  c.lineTo(length-20,-11);c.lineTo(length-17,0);c.lineTo(length-20,11);c.closePath()};
 shaft();c.lineWidth=13;c.strokeStyle='#101522';c.stroke();c.fillStyle=color;c.fill();
 // Shaft markings remain distinguishable without colour.
 const dash={blue:[10,8],yellow:[],green:[3,10],red:[14,6,3,6]}[rule];
 c.beginPath();c.moveTo(0,0);c.lineTo(length-12,0);
 c.setLineDash(dash);c.lineWidth=6;c.strokeStyle=color;c.stroke();c.setLineDash([]);
 if(pulse!=null){
  glow(c,pulse*length,0,20,color,.72);
  star(c,pulse*length,0,6,'#ffffdf');
 }
 c.restore();
}
function disc(c,x,y,r,n,{selected=false,active=false,tint='#ffe1a3',bad=false,tile=false,win=false}={}){
 const line=bad?'#ff785f':win?'#83ffca':selected?'#74fffb':tint;
 const circle=(r,fill,stroke,width=1)=>{
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 };
 c.save();
 const metal=c.createLinearGradient(x-r,y-r,x+r,y+r);
 for(const [a,b] of [[0,'#fff5cd'],[.24,'#c27c30'],[.50,'#ffeeb4'],[.78,'#925024'],[1,'#e69b48']])metal.addColorStop(a,b);
 if(selected||active||bad||win)glow(c,x,y,r*1.7,line,.48);
 circle(r+1,'#201719','#110e1b',3);
 circle(r,metal,selected||bad?line:'#fcd587',selected||bad?3:1.6);
 const enamel=c.createLinearGradient(x,y-r,x,y+r);
 enamel.addColorStop(0,win?'#23796b':tile?'#237083':selected?'#27647a':'#414557');
 enamel.addColorStop(1,bad?'#662c31':tile?'#103953':'#0d1627');
 circle(r-5,enamel,'#472e20',2);
 if(n==null){c.setLineDash([6,5]);circle(r-10,null,line,2.4)}
 else label(c,n,x,y-1,r*1.15,tile||selected?'#fffcee':line,'#132035');
 c.restore();
}
function lightSeals(c,s){
 if(s.angle>=1||!['partner','gear'].includes(s.phase))return;
 const plate=host('seals'),door=host('slab'),k=plate.width/520,top=266,travel=door.y-top;
 const t=elapsed(s),y=[706,428,291][s.round];
 c.save();c.beginPath();c.rect(plate.x-plate.width/2,top,plate.width,travel*(1-s.angle));c.clip();
 c.translate(plate.x-plate.width/2,plate.y-k*790-s.angle*travel);c.scale(k,k);
 glow(c,260,y,139,'#46ffe9',Math.max(0,1.08-t)*.65);
 burst(c,260,y,s.phase==='gear'?145:96,t-.18,'#8ffff4',22);
 c.restore();
}
function mechanism(c,s){
 const t=clock(s),u=elapsed(s),gear=s.phase==='gear'||s.phase==='partner',open=s.phase==='lift';
 const w=s.web,{p,options,focus,answers,bad}=w,values={...p.givens,...answers};
 const spots=sockets(w),coins=tiles(w),hint=s.time-s.help<4||s.idle>8;
 const fault=s.time-s.err<.47,sel=s.drag?dropKey(w,s.drag.x,s.drag.y,14)||focus:focus;
 lightSeals(c,s);
 if(s.looks&&!open){
  const who=w.index,active=host(who?'moon':'sun');
  glow(c,active.x,active.y,active.width,'#ffb32a',.57+.18*sin(5*t));
  emblem(c,s,who,active.x,active.y,active.width/2);
  const badge=host('web-owner');
  glow(c,badge.x,badge.y,badge.width*.86,'#fff2ab',.44+.17*sin(4*t));
  emblem(c,s,who,badge.x,badge.y,badge.width/2);
 }
 if(s.phase==='partner'){
  const active=host(w.index?'moon':'sun');
  burst(c,active.x,active.y,73,u,'#a8fff3',20);
 }else if(gear){
  if(s.round===2)for(let j=0;j<20;j++){
   const k=u-.77-(j%6)*.094;
   if(k<=0||k>=.82)continue;
   const x=(j%2?175:432)+sin(j)*k*42;
   shadow(c,x,643-374*s.angle+k*k*157,3*(1-k),3*(1-k),'#edc68e');
  }
 }
 if(open){burst(c,303,531,190,u,'#a8fff3',60);glow(c,310,539,126,'#fff0ad',.26+.2*sin(t*4))}
 for(const rule of p.template.rules){
  const key='r:'+rule.id,[x,y]=spots[key],color=inks[rule.id];
  arrow(c,x-137,y,x-87,y,color,rule.id,hint&&sel===key?t%1:null);
  label(c,'+',x-62,y,36,color,'#161825');
 }
 for(const [i,e]of p.template.edges.entries()){
  const [x,y]=spots['n:'+e.from],[x1,y1]=spots['n:'+e.to];
  const d=Math.hypot(x1-x,y1-y),dx=(x1-x)/d,dy=(y1-y)/d;
  const active=touches(e,sel)&&!open;
  const color=gear||open?'#7bffdc':inks[e.rule];
  c.save();c.globalAlpha=hint&&!active&&!bad.includes(i)&&!gear&&!open?.56:1;
  arrow(c,x+dx*43,y+dy*43,x1-dx*43,y1-dy*43,color,e.rule,gear||active&&hint?t*1.13%1:null);
  if(bad.includes(i)){
   const a=mix(x,x1,.33),b=mix(y,y1,.33);
   shadow(c,a,b,15,15,'#9b2516');label(c,'×',a,b,26,'#fff1c1',null);
  }
  c.restore();
 }
 for(const [key,[x,y]]of Object.entries(spots)){
  const editable=p.unknowns.includes(key),selected=editable&&key===sel&&!open&&!gear,rule=key.startsWith('r:');
  const error=editable&&bad.some(i=>touches(p.template.edges[i],key));
  const cx=x+(fault&&error?3*sin(47*(s.time-s.err)):0);
  disc(c,cx,y,rule?34:37,values[key],{selected,bad:error,active:s.hover===key,win:gear||open,
   tint:rule?inks[key.slice(2)]:editable?'#aaf4ff':'#ffe6b6'});
  if(editable&&!open&&!gear){
   const radius=rule?40:43;
   c.save();c.beginPath();c.arc(x,y,radius,0,PI*2);c.setLineDash([5,6]);
   c.strokeStyle=selected?'#affffc':'#88aec6';c.lineWidth=selected?3:1.5;c.stroke();c.restore();
  }
 }
 if(gear||open){
  if(gear)burst(c,...slot(s),81,u,'#93ffdc');
  const rail=host('stones');for(let i=0;i<3;i++)star(c,rail.x+75*(i-1),rail.y,21,i<s.round||(i===s.round&&s.phase!=='partner')?'#9bfff1':'#545f6a');
  return;
 }
 for(const [i,[x,y]] of coins.entries()){
  const active=s.hover==='n'+i;
  if(s.drag?.i!==i)disc(c,x,y+(active?s.choice?.down?2:-3:0),31,options[i],{tile:true,active});
 }
 if(s.drag)disc(c,s.drag.x,s.drag.y,34,options[s.drag.i],{tile:true,selected:true});
 if(s.t<.20&&!s.reduced&&s.round===0){c.fillStyle='rgba(15,18,29,'+(1-step(s.t,0,.20))*.60+')';c.fillRect(0,0,W,H)}
}
function upland(c,s,a){
 const u=elapsed(s),t=clock(s);
 if(s.index===3){
  for(const [i,key] of ['first','second'].entries()){
   const b=zone(s,key),{x,y}=b;
   const up=i<s.marks,rising=up&&s.phase==='signal'&&s.marks===i+1;
   const amount=rising?step(u,.32,1.20):up?1:0;
   flag(c,a.flag,b,amount);
   if(!up)continue;
   const hue=i?'#99f6ff':'#ffd170';
   glow(c,x,y-28,44,hue,.45+.09*sin(t*3));
   if(rising)burst(c,x,y-57,96,u-.38,hue);
  }
  if(s.marks===2)flag(c,a.flag,host('reply'),s.phase==='signal'?step(u,.6,1.42):1);
  if(s.balance){
   weigh(c,s,a,glow,burst);
   if(s.looks){
    const badge=host('flag-owner-'+s.balance.index);
    glow(c,badge.x,badge.y,badge.width*.89,'#ffb32a',.51+.16*sin(4*t));
    emblem(c,s,s.balance.owner,badge.x,badge.y,badge.width/2);
   }
  }
 }
 if(s.index===4)discussion(c,s,a,glow,burst);
 if(s.index===5){
  quarryFx(c,s,a,u,t,glow,burst);
 }
}
function battleFx(c,s,a){
 const {hit,u,x,h,pet}=fighting(s);
 const b=s.phase==='victory';
 const width=196;
 c.save();
 const bx=1000-width/2,by=377;
 c.beginPath();c.roundRect(bx,by,width,15,7);c.fillStyle='#1f1921';c.fill();c.strokeStyle='#ffda92';c.lineWidth=2;c.stroke();
 const rest=(1-s.done/s.total)*(width-8);
 if(rest>0){c.beginPath();c.roundRect(bx+4,by+4,rest,7,3.5);c.fillStyle=s.room.color;c.fill()}
 if(hit)burst(c,x-40,628-h*.56,88,u-.48,pet?'#79f8ff':'#ffe77c',22);
 if(b){burst(c,x,628-h*.55,204,u,s.room.color,56);burst(c,410,486,155,u-.16);c.restore();return}
 const q=s.phase==='hit'?s.attack.q:current(s),good=s.phase==='hit';
 const {fox,player}=good?s.attack:turn(s);
 if(s.phase==='reply')burst(c,486,541,66,u-.26,'#b4eaff',18);
 arithmetic(c,s,a,q,good,fox?'foxpic':'blade');c.restore();
 if(s.phase==='duel'){
  const [px,py,h]=stance(s,fox,player);
  emblem(c,s,player,px,py-h-31,22);
  glow(c,s.looks?px:fox?218:402,s.looks?py:640,77,fox?'#49efef':'#ffc95c',.42);
 }
}
function arithmetic(c,s,a,q,good,icon){
 c.save();
 const fit=W/1280;
 const focus=host(s.index===5?'workBoard':'battle');
 c.translate(focus.x-640*fit,focus.y-174*fit);
 c.scale(fit,fit);
 const api={pointer:s.choice||{x:-1,y:-1},art:a,sprite(k,x,y,w,h){
  const im=a[k],scale=min(w/im.width,h/im.height);
  c.drawImage(im,x-im.width*scale*.5,y-im.height*scale*.5,im.width*scale,im.height*scale);
 }};
 board(c,api,clock(s),{q,count:s.done,max:s.total,bad:s.time-s.err<.54?s.errIndex:-1,good,help:!good&&s.time-s.help<5,icon});
 c.restore();
}
// Follow the inlaid road in normalized plate coordinates. The three
// underground galleries stay dark until their individual repairs.
const goldRoad=[[.103,.788],[.148,.768],[.14,.751],[.213,.712],[.214,.694],[.17,.659],[.183,.638],[.32,.596],[.324,.583],[.246,.544],[.253,.53],[.395,.496],[.392,.475],[.33,.463],[.339,.45],[.426,.434],[.413,.419],[.431,.406],[.523,.397],[.577,.373],[.615,.34]];
function reveal(c,s,im){
 const box=host('relief'),scale=min(box.width/im.width,box.height/im.height);
 const w=im.width*scale,h=im.height*scale,left=box.x-w/2,top=box.y-h/2;
 c.save();
 c.fillStyle='#0c1522';c.fillRect(0,0,W,H);
 c.globalAlpha=s.reduced?1:step(s.t,0,.5);c.drawImage(im,left,top,w,h);
 const travel=(s.reduced?1:step(s.t,.46,3.8))*(goldRoad.length-1);
 const i=min(goldRoad.length-2,Math.floor(travel)),a=goldRoad[i],b=goldRoad[i+1];
 const x=left+w*mix(a[0],b[0],travel-i),y=top+h*mix(a[1],b[1],travel-i);
 glow(c,x,y,58,'#ffb13a',.67);star(c,x,y,12+sin(clock(s)*4)*2,'#fff6b8');
 c.restore();
}
function returnToSteps(c,s){
 if(!returning(s)||s.reduced)return;
 const u=elapsed(s),veil=step(u,.55,.72)*(1-step(u,.72,.93));
 if(veil>0){c.fillStyle='rgba(15,18,29,'+veil+')';c.fillRect(0,0,W,H)}
}
function stoneDust(c,s){
 const {x,y,w,h}=fitSteps(s,W,H).door,v=rise(s);
 const lip=y+(1-v)*h,center=x+w/2;
 glow(c,center,y+h,w*.77,'#ffc06c',v*.19);
 if(s.reduced||!wideGate(s))return;
 const time=elapsed(s)-(returning(s)?.75:s.previewProgress?.03:0);
 const travel=returning(s)||s.previewProgress;
 if(travel){
  glow(c,center,lip,w*.64,'#7effeb',.28*arc(v));
  for(let i=0;i<24;i++){
   const delay=(i%12)*.064,f=(time-delay)*1.75;
   if(f<=0||f>=1)continue;
   const px=x+w*(i%2?.94:.06)+sin(i*7)*f*16;
   const py=y+h*(1-step(delay,0,.9))+f*f*86;
   if(py>y+h+6)continue;
   shadow(c,px,py,(1-f)*(1+i%3),2*(1-f),i%4?'#d7b17eac':'#82eedbcc');
  }
 }
 if(s.phase==='lift'&&(s.previewProgress||s.web)){
  burst(c,center,y+h*.87,w*.56,(time-(s.previewProgress?.75:0))*1.6,'#acfff0',16);
 }
}
export function effects(c,s,art){
 c.clearRect(0,0,W,H);if(s.view!==0)return;
 if(s.phase==='relief'){reveal(c,s,art.relief);return}
 c.save();camera(c,s.camera);
 if(closeup(s)&&!wideGate(s)){mechanism(c,s);returnToSteps(c,s);c.restore();return}
 weather(c,s);
 if(fight(s)){if(!s.board)battleFx(c,s,art);c.restore();return}
 const t=clock(s);
 traceFx(c,s,art,glow,burst);
 if(s.index>=3)upland(c,s,art);
 if(s.phase==='mine'||s.phase==='strike'){
  c.restore();
  const strike=s.phase==='strike';
  if(!strike||elapsed(s)<.75)arithmetic(c,s,art,strike?s.attack.q:current(s),strike,'pick');
  return;
 }
 if(s.phase==='zoom'){c.fillStyle='rgba(15,18,29,'+step(elapsed(s),0,.53)*.84+')';c.fillRect(0,0,W,H)}
 if(s.phase==='arrive'){
  for(let i=s.looks?2:0;i<count(s);i++){
   const delay=landingMember(s,i).start+.79;
   const [x,y]=s.path.at(s.spawn-i*s.path.lag);
   burst(c,x,y,31,(elapsed(s)-delay)*2,'#ffecae',11);
  }
 }
 if(s.phase==='challenge'||s.phase==='victory'){
  c.fillStyle='rgba(18,18,35,'+step(elapsed(s),.29,.58)*.84+')';c.fillRect(0,0,W,H);
 }
 const [hx,hy,d,height]=s.path.at(s.p,s.dir);
 if(s.room.steps){stoneDust(c,s);returnToSteps(c,s)}
 if(!wideGate(s)&&s.time-s.flash<1.3)burst(c,hx,hy-45,89,s.time-s.flash,s.room.color);
 if(s.index===2&&s.lit&&s.phase!=='kindle'&&!s.descending){
  const [x,y]=s.room.lights[0],k=s.phase==='kindle'?step(elapsed(s),0,.88):1;
  const a=mix(x,hx+d*height*.61,k),b=mix(y,hy-height*.77,k)-arc(k)*78;
  glow(c,a,b,height*.74,'#ffac29',.9);star(c,a,b,9+sin(t*5)*2,'#fffbb0');
 }
 if(active(s)){
  const [x,y]=s.mapFocus?[host('fragment').x,host('fragment').y-60]:cueSpot(s),type=s.mapFocus?'map':destination(s),high=s.hover===type||s.idle>5;
  const api={reduced:s.reduced,glow:(...args)=>glow(c,...args)};
  if(s.phase==='trail'||s.intent==='ground'){
   if(!s.room.steps||!cleared(s)||s.idle>5)cue(c,api,x,y,t,s.descending||type==='exit'&&s.index===4?PI/2:type==='exit'&&s.index===3?-PI*.66:0,high);
   if(high){
    const [a,b]=goal(s,type);glow(c,a,b,74,'#ffe496',.33+.13*sin(t*3));
   }
  }
  if(s.mark){
   const [a,b]=s.mark;glow(c,a,b,32,'#ffbf3e',.66);star(c,a,b,9,'#fff29e');
  }
  if(cleared(s)&&s.index===2){
   for(let i=0;i<3;i++){
    const k=(t*.42+i/3)%1;
    shadow(c,850+k*23,566-k*51,3*(1-k),3*(1-k),'#fff4dabd');
   }
  }
 }
 if(s.phase==='summit'&&s.index===2){
  burst(c,hx,hy-24,158,s.t,'#ffdd8f');
  cue(c,{reduced:s.reduced,glow:(...args)=>glow(c,...args)},hx,hy-78,t,-PI/2,true);
 }
 c.restore();
}
