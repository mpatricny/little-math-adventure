import scene from './scenes.json';
import {clamp,step,mix,arc} from '../odpluti/voyage.js';
import {label,star,shadow,cue} from '../../silverpond-passage-v4/scenery.js';

// A mass belongs to one hook only. Never check for a particular partition.
export const signals=[
 {weights:[1,2,3,4],target:[4,6]},
 {weights:[1,2,3,6],target:[5,7],difference:2}
];
const host=id=>scene.elements.find(x=>x.id===id);
const masses=({weights},places)=>[0,1].map(side=>weights.reduce((sum,n,i)=>sum+(places[i]===side?n:0),0));
export function signalKey(m){return [m.ownerId,m.band,m.tier,...m.weights,...m.target].join('/')}
export function signalReady(m){
 return !m.places.includes(-1)&&masses(m,m.places).every((n,i)=>n===m.target[i]);
}
// A hint should never demonstrate a move that makes a valid completion
// impossible. Include both partitions of the first signal (4 or 1 + 3).
function splits(m){
 const valid=[];
 for(let mask=0;mask<2**m.weights.length;mask++){
  const places=m.weights.map((_,j)=>mask>>j&1);
  if(signalReady({...m,places}))valid.push(places);
 }
 return valid;
}

export function suggest(m){
 let best;
 for(const plan of splits(m)){
  const changes=plan.flatMap((z,i)=>m.places[i]>=0&&m.places[i]!==z?[i]:[]);
  if(best&&best.cost<=changes.length)continue;
  const i=changes[0]??m.places.indexOf(-1);
  if(i>=0)best={i,side:plan[i],cost:changes.length};
 }
 return best;
}
export function balance(index,saved,task=signals[index]){
 const load=saved?.index===index&&Array.isArray(saved.places)&&saved.places.length===4&&
  saved.places.every(z=>[-1,0,1].includes(z));
 // An unfinished pre-profile task retains the exact stones the player saw.
 const old=load&&!saved.set;
 const same=load&&(old||saved.set===signalKey(task));
 const m={...(old?{...task,...signals[index],legacy:true}:task),index,places:same?saved.places.slice():[-1,-1,-1,-1],selected:null};
 if(signalReady(m))m.places.fill(-1);
 return m;
}
export function balanceView(s){
 const m=s.balance;
 if(!m)return;
 const {x,y}=host('balance-'+m.index),values=masses(m,m.places);
 const diff=i=>values[i]-m.target[i];
 const pans=values.map((_,i)=>[x+(i-.5)*328,y+clamp(10*diff(i)-3*diff(1-i),-64,55)]);
 const tray=m.weights.map((_,i)=>[x+(i-1.5)*138,y+194]);
 const stones=tray.map(([x0,y0],i)=>{
  const side=m.places[i];
  if(side<0)return [x0,y0];
  const n=m.places.slice(0,i).filter(v=>v===side).length;
  return [pans[side][0]+(n%2-.5)*85,pans[side][1]-112-77*Math.floor(n/2)];
 });
 return {pans,stones,tray,values};
}
// Use the very same pose for painting, tapping and catching a stone.
export function balancePose(s,now=balanceView(s)){
 const m=s.balance,prev=m.from||now;
 const k=s.reduced||!m.from?1:step(s.time-m.moved,0,.24);
 return {k,lerp:(kind,i)=>now[kind][i].map((v,j)=>mix(prev[kind][i][j],v,k))};
}
export function panAt(s,x,y,tolerance=0){
 const now=balanceView(s),{lerp}=balancePose(s,now);
 // Keep the entire tray clickable, even under a fully loaded basket.
 if(y>=now.tray[0][1]-60)return -1;
 const order=x<(now.pans[0][0]+now.pans[1][0])/2?[0,1]:[1,0];
 for(const i of order){
  const [a,b]=lerp('pans',i);
  if(Math.abs(x-a)<=170+tolerance&&y>=b-340-tolerance&&y<=b+96+tolerance)return i;
 }
 return -1;
}
export function balanceTarget(s,x,y){
 const now=balanceView(s),{stones,tray}=now,{lerp}=balancePose(s,now);
 const piece=stones.findIndex((_,i)=>{
  const [a,b]=lerp("stones",i);
  const size=s.balance.places[i]<0?57:41;
  return Math.abs(x-a)<size&&Math.abs(y-b)<size;
 });
 const side=panAt(s,x,y);
 // A tap on an occupied pan places a selected loose stone there, too.
 if(piece!==-1&&(s.balance.selected==null||side<0||s.balance.selected===piece))return 'weight'+piece;
 if(side!==-1)return 'pan'+side;
 if(tray.some(([a,b])=>Math.abs(x-a)<65&&Math.abs(y-b)<58))return 'tray';
}
export function changeBalance(s,key){
 const m=s.balance;
 if(!m)return;
 const start=balanceView(s);
 const place=(index,side)=>{
  m.selected=null;
  if(m.places[index]===side)return;
  m.places[index]=side;
  m.from=start;m.moved=s.time;
  if(!m.places.includes(-1))s.study?.answer(signalReady(m));
  s.fx.push('weight','save');
 };
 if(/^weight[0-3]$/.test(key)){
  const i=+key.at(-1);
  if(m.selected===i)place(i,-1);
  else m.selected=i;
 }else if(m.selected!=null&&(/^pan[01]$/.test(key)||key==='tray'))place(m.selected,key==='tray'?-1:+key.at(-1));
 s.idle=0;s.help=-20;
 if(!m.places.includes(-1)&&!signalReady(m))s.err=s.time;
 return signalReady(m);
}
export function dropWeight(s,x,y,pad=0){
 const i=panAt(s,x,y,Math.min(pad,24));
 if(i!==-1)return 'pan'+i;
 const {x:cx,y:cy}=host('balance-'+s.balance.index);
 if(Math.abs(x-cx)<287+pad&&Math.abs(y-cy-194)<58+pad)return 'tray';
}
function image(c,im,x,y,w){
 const h=w*im.height/im.width;
 c.drawImage(im,x-w/2,y-h/2,w,h);
}
function weight(c,a,x,y,w,n,active,glow){
 c.save();shadow(c,x,y+w*.25,w*.42,w*.14,'#170e093f');
 if(active)glow(c,x,y,w*.84,'#6bfff1',.88);
 image(c,a.chip,x,y,w);label(c,n,x,y+3,w*.48,active?'#affeef':'#fff8df','#161425');
 c.restore();
}
export function weigh(c,s,a,glow,burst){
 const m=s.balance,{x,y,width}=host('balance-'+m.index);
 const t=s.reduced?0:s.time,won=s.phase==='signal',age=s.t*(s.reduced?3:1);
 const now=balanceView(s),{lerp,k}=balancePose(s,now);
 const api={reduced:s.reduced,glow:(...args)=>glow(c,...args)};
 const help=s.time-s.help<4,selected=s.drag?.weight??m.selected;
 // A selected stone is a gesture, not a hint. Wait for a real pause in
 // exploration, then draw one possible move. No solving on idle frames.
 const showTip=selected==null&&!won&&k===1&&(help||!s.reduced&&s.idle>8);
 const tip=showTip?suggest(m):null,free=tip?.i??-1;
 const animated=!s.reduced&&!!tip;
 const demo=animated?clamp(((help?s.time-s.help:s.idle-8)%4.4)/2.5):1;
 const still=s.reduced&&!!tip&&help;
 c.save();
 if(won)c.globalAlpha=1-step(age,.66,1.3);
 const fade=c.createLinearGradient(x-width*.65,0,x+width*.65,0);
 for(const [u,opacity] of [[0,0],[.2,.64],[.5,.80],[.8,.64],[1,0]])fade.addColorStop(u,'rgba(12,21,35,'+opacity+')');
 c.fillStyle=fade;c.fillRect(x-width*.65,0,width*1.3,scene.height);
 // The ropes continue all the way up to the pulleys. Each pan follows both masses.
 for(let i=0;i<2;i++){
  const [px,py]=lerp('pans',i),sum=now.values[i],goal=m.target[i];
  const good=sum===goal,heavy=sum>goal;
  const aim=s.drag?s.drag.over==='pan'+i:s.hover==='pan'+i;
  c.save();
  c.strokeStyle='#65472b';c.lineWidth=7;c.beginPath();c.moveTo(px,0);c.lineTo(px,py-313);c.stroke();
  c.lineWidth=2;c.strokeStyle='#dab880';c.stroke();c.restore();
  if(aim||(!s.drag&&selected!=null))glow(c,px,py-115,170,aim?'#66fff0':'#ffd273',aim?.62:.20);
  const w=214,h=w*a.basket.height/a.basket.width;
  c.drawImage(a.basket,px-w/2,py-h,w,h);
  image(c,a.plaque,px,78,244);
  const fg=good?'#94ffcf':'#fff1c8';
  if(i===1&&m.difference)label(c,m.target[0]+' + '+m.difference,px,77,43,fg);
  else label(c,goal,px,77,51,fg);
  image(c,a.plaque,px,py+34,172);
  // Don't ask for an unfamiliar numeral when a child piles everything in
  // one pan. The ropes and chip positions still use the real total.
  const overflow=heavy&&sum>m.max;
  label(c,overflow?'−':sum,px,py+33,overflow?55:43,heavy?'#ff8b76':fg);
  if(good){glow(c,px+61,py+34,31,'#70ffe1',.85);star(c,px+61,py+34,13,'#caffea')}
  if(heavy){
   label(c,'↑',px+(overflow?41:58),py+33,34,'#ffb299');
  }
  if((s.drag?aim:selected!=null||still&&tip.side===i)&&!won)cue(c,api,px,py-254,t,0,aim||still);
 }
 for(const [i,[tx,ty]]of now.tray.entries()){
  c.save();c.globalAlpha=.65;
  image(c,a.tile,tx,ty,119);c.restore();
  if(m.places[i]>=0||s.drag?.weight===i)continue;
  if(selected===i&&!won)cue(c,api,tx,ty-88,t,0,false);
 }
 for(const [i,n]of m.weights.entries()){
  if(s.drag?.weight===i)continue;
  const [px,py]=lerp('stones',i),active=selected===i||s.hover==='weight'+i;
  weight(c,a,px,py+(active?-5:0),m.places[i]===-1?112:81,n,active,glow);
 }
 if(still){
  const [x0,y0]=now.stones[free];
  cue(c,api,x0,y0-(m.places[free]===-1?88:59),t,0,true);
  s.study?.hint();
 }
 if(animated&&demo<1){
  const [sx,sy]=now.stones[free],side=tip.side,[dx,dy]=now.pans[side];
  const p=step(demo,.1,.76);
  c.save();c.globalAlpha=.7*step(demo,0,.1)*(1-step(demo,.76,1));
  if(c.globalAlpha>.02)s.study?.hint();
  weight(c,a,mix(sx,dx,p),mix(sy,dy-136,p)-arc(p)*31,92,m.weights[free],true,glow);c.restore();
 }
 if(s.drag)weight(c,a,s.drag.x,s.drag.y,108,m.weights[s.drag.weight],true,glow);
 if(won)for(const [px,py] of now.pans)burst(c,px,py-72,133,age-.16,'#9bffdd');
 c.restore();
}
// The flag is a single authored image. The pole, rolled cloth, and top hem
// share its native frame. The cloth rises without exposing a second flag.
export function flag(c,im,b,u){
 const w=b.width,h=w*im.height/im.width;
 const x=b.x-w*.30,y=b.y-h;
 c.drawImage(im,0,0,im.width*.338,im.height,x,y,w*.338,h);
 if(!u)return;
 c.save();c.beginPath();c.rect(x+w*.338,y,w*.68,h*.80);c.clip();
 c.drawImage(im,x,y+(1-u)*h*.74,w,h);
 c.restore();
}
