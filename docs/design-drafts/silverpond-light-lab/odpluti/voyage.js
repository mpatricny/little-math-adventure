import rooms from './scenes.json';
const room=rooms.SilverpondPierStudy;
export const W=room.width,H=room.height;
export const get=id=>room.elements.find(v=>v.id===id);
export const lamps=[1,2,3].map(i=>get('ryba'+i));
const spawn=room.zones;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
export const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
export const step=(v,a,b)=>ease(clamp((v-a)/(b-a)));
const {sin,cos,hypot,PI}=Math;
export const arc=u=>4*clamp(u)*(1-clamp(u));
// A lit fish toggles itself and every neighbour connected to it.
export const switches=[3,7,6];
export const solve=state=>{
 const todo=[[state,[]]],seen=new Set();
 while(todo.length){
  const [v,path]=todo.shift();
  if(v===7)return path;
  if(seen.has(v))continue;
  seen.add(v);switches.forEach((s,i)=>todo.push([v^s,[...path,i]]));
 }
};
export const waterline=()=>get('lod').y;
const deckX=get('nalozeni').x;
export const floor=x=>x<138?569+9*step(x,75,138):578-5*step(x,190,deckX);
function place(x,y,face=1){return{x,y,face,travel:0,run:false,jump:0}}
function walk(a,x,y,dt,speed){
 const d=hypot(a.x-x,a.y-y),u=Math.min(1,speed*dt/Math.max(.00001,d));
 if(Math.abs(x-a.x)>1)a.face=Math.sign(x-a.x);
 a.run=d>1&&u<1;a.travel+=d*u;
 a.x=mix(a.x,x,u);a.y=mix(a.y,y,u);a.jump=0;
 return u>=1;
}
const rect=(x,y,w,h,px,py)=>Math.abs(px-x)<w/2&&Math.abs(py-y)<h/2;
export function hit(s,x,y,touch=1){
 const b=s.boat;
 if(s.phase==='lake')return 'lake';
 if(!['free','walk','cast'].includes(s.phase))return null;
 const i=lamps.findIndex(f=>rect(f.x-5,f.y-26,80*touch,76*touch,x,y));
 if(i>=0&&s.bits!==7)return i;
 if(rect(b.x,b.y-b.w*.31,b.w*1.04,b.w*.75,x,y))return 'boat';
 if(s.pair){
  const other=s.pair.boat;
  if(rect(other.x,other.y-other.w*.31,other.w*1.04,other.w*.75,x,y))return 'boat';
 }
 if(hypot(x-s.fairy.x,y-s.fairy.y+42)<63*touch)return 'fairy';
 if(x<=deckX+22&&y>430&&y<701)return 'deck';
 return null;
}
export function fresh(reduced=false,bits=5,duo=false){
 const boat=get('lod'),f=get('vila');
 const s={time:0,idle:0,phase:'free',phaseT:0,bits,initial:bits,history:[],queue:[],moves:0,auto:false,
  target:null,hover:null,goal:null,reduced,hero:place(spawn[0].x,spawn[0].y),fox:place(spawn[1].x,spawn[1].y),
  boat:{x:boat.x,y:boat.y,w:boat.width},fairy:{x:f.x,y:f.y},ripple:0,arrival:0,lit:[0,1,2].map(i=>(bits>>i)&1),
  light:{x:325,y:460,held:false,manual:false},assist:0,startFX:-20,success:-20,skip:false};
 if(duo){
  const other=get('lodZaMolem');
  s.pair={hero:s.hero,fox:s.fox,boat:{x:other.x,y:other.y,w:other.width},ripple:0};
  s.hero=place(spawn[2].x,spawn[2].y);
  s.fox=place(spawn[3].x,spawn[3].y);
  s.boarding=0;s.actor=0;
 }
 return s;
}
export function next(s,phase){s.phase=phase;s.phaseT=0}
function plan(s){
 const act=s.queue.shift();
 if(!act){s.target=null;next(s,'free');return}
 s.target=act;const i=act.item;
 let x=i==='deck'?act.x:lamps[i].x-58;
 if(s.pair){
  // Both can use the middle switch. The leftmost and rightmost belong to
  // the players who can reach them without walking through the other team.
  s.actor=i===0?1:i===2?0:Number(x<(s.hero.x+s.pair.hero.x)*.5);
  x=clamp(x,156,deckX-6);
  if(x>deckX-148)s.actor=0;
  if(x<304)s.actor=1;
 }
 s.goal=[x,floor(x)+(i==='deck'?act.z:0)];next(s,'walk');
}
export function command(s,item,x=0,y=0){
 if(!['free','walk','cast'].includes(s.phase))return;
 s.idle=0;s.assist=0;
 if(item==='boat'||item==='fairy'){
  if(s.bits===7){s.queue=[];next(s,'approach');return}
  s.assist=3;s.startFX=s.time;return;
 }
 if(typeof item==='number'&&s.bits!==7&&s.queue.length<5){
  s.queue.push({item});
  if(s.phase==='free'||s.target?.item==='deck')plan(s);
 }else if(item==='deck'){
  s.queue=[{item,x:clamp(x,65,deckX-6),z:clamp(y-floor(x),-9,11)}];
  if(s.phase!=='cast')plan(s);
 }
}
export function skip(s){
 if(s.bits===7)return command(s,'boat');
 s.skip=true;s.queue=[];s.target=null;s.bits=7;s.success=s.time;s.assist=0;next(s,'release');
}
export function seat(s,k){
 const b=s.boat,t=b.w/378;return [b.x+(k? -21:-95)*t,b.y-(k?82:62)*t];
}
// One berth, two boats. The second skiff passes behind the first one and
// comes alongside only after the nearer hull has cleared the pier.
export function skiffs(s,dt){
 const {phase,phaseT:u,pair}=s;
 const berth=get('lod'),wait=get('lodCeka'),offshore=get('lodZaMolem');
 const underway=phase==='sail'||phase==='lake',change=phase==='exchange';
 const sailing=phase==='lake'?1:phase==='sail'?step(u,0,6.6):0;
 const first=change?step(u,0,2.52):Number(underway||s.boarding);
 const second=change?step(u,.35,2.68):first,near=change?step(u,1.70,3.55):first;
 function set(team,from,to,k,depth,dx,dy,index){
  const b=team.boat,m=s.reduced?0:s.time+index*1.74;
  b.w=mix(from.width,to.width,depth);
  b.x=mix(from.x,to.x,k)+dx+(s.reduced?0:1.75*sin(m*1.34));
  b.y=mix(from.y,to.y,depth)+dy+(s.reduced?0:2.2*sin(m*2.7)+sin(m*4.9)*.58)*(b.w/berth.width)+team.ripple;
  team.ripple*=Math.exp(-dt*6);
 }
 if(underway){
  set(s,wait,get('lodSlunce'),sailing,sailing,29*sin(PI*sailing),0,0);
  set(pair,berth,get('lodMesic'),sailing,sailing,63*sin(PI*sailing),0,1);
 }else{
  set(s,berth,wait,first,first,0,25*sin(PI*first),0);
  set(pair,offshore,berth,second,near,0,-12*sin(PI*second),1);
 }
 for(const team of [s,pair]){
  for(const [k,a] of [team.hero,team.fox].entries()){
   a.run=false;if(a.aboard)[a.x,a.y]=seat(team,k);
  }
 }
}
function positionPair(s,dt){
 const a=s.pair;
 if(!a)return;
 if(s.phase==='exchange'){
  if(s.phaseT>.74)walk(a.hero,deckX,floor(deckX),dt,240);
  const x=a.hero.x-64;
  walk(a.fox,x,floor(x)+6,dt,273);a.fox.face=1;
  if(s.phaseT>=3.55&&Math.abs(a.hero.x-deckX)<.01){
   s.boarding=1;s.first=[a.hero.x,a.hero.y];s.second=[a.fox.x,a.fox.y];
   next(s,'board');return true;
  }
  return;
 }
 if(s.phase==='board'&&!s.boarding){
  const x=lamps[1].x-60;
  walk(a.hero,x,floor(x),dt,217);
  const dest=a.hero.x-57;
  walk(a.fox,dest,floor(dest)+6,dt,296);
  if(!a.hero.run)a.hero.face=1;
  if(!a.fox.run)a.fox.face=1;
  return;
 }
 if(['board','sail','lake'].includes(s.phase))return;
 if(s.phase==='approach'){
  // Wait between beacons instead of obscuring one with the second hero.
  const x=lamps[1].x-60;
  if(s.hero.x-x>142)walk(a.hero,x,floor(x),dt,217);
 }else if(s.phase==='walk'){
  const waiting=s.actor?s:a,sign=s.actor?1:-1;
  const x=s.goal[0]+sign*158;
  if(sign*(waiting.hero.x-x)<0)walk(waiting.hero,x,floor(x),dt,254);
 }
 for(const team of [s,a]){
  const dest=team.hero.x-57;
  walk(team.fox,dest,floor(dest)+6,dt,296);
  if(!team.fox.run)team.fox.face=team.hero.face;
 }
}
export function tick(s,dt,chime=()=>{}){
 s.time+=dt;s.phaseT+=dt;s.idle+=dt;s.assist=Math.max(0,s.assist-dt);
 const {boat:b,time:t,reduced,phase}=s;
 const active=s.pair&&((phase==='board'&&s.boarding)||(['walk','cast'].includes(phase)&&s.actor))?s.pair:s;
 const {hero:p,fox:q}=active;
 const u=s.phaseT,m=reduced?0:t,A=get('lod'),B=get('lodCil');
 const sail=phase==='sail'||phase==='lake',f=phase==='lake'?1:phase==='sail'?step(u,0,6.6):0;
 if(s.pair)skiffs(s,dt);
 else{
  b.w=mix(A.width,B.width,f);
  b.x=mix(A.x,B.x,f)+sin(PI*f)*95+(reduced?0:1.75*sin(t*1.34));
  b.y=mix(A.y,B.y,f)+(reduced?0:2.2*sin(m*2.7)+sin(m*4.9)*.58)*(b.w/A.width)+s.ripple;
  s.ripple*=Math.exp(-dt*6);
 }
 const hint=s.assist>0||s.idle>6;
 const h=s.bits===7?null:solve(s.bits)[0];
 s.hint=phase==='free'&&(hint||s.moves===0)?h:null;
 const guiding=s.hint!==null&&hint;
 const fairy=get('vila'),z=1-Math.exp(-dt*2.3);
 const fx=sail?b.x-110:s.bits===7?780:guiding?lamps[h].x:fairy.x;
 const fy=sail?b.y-100:s.bits===7?417:guiding?460:fairy.y;
 s.fairy.x=mix(s.fairy.x,fx+sin(m*.95)*19,z);s.fairy.y=mix(s.fairy.y,fy+8*sin(m*2.2),z);
 p.run=q.run=false;
 if(phase==='walk'){
  if(walk(p,...s.goal,dt,237)){
   if(s.target.item==='deck')plan(s);
   else{p.face=1;next(s,'cast')}
  }
 }else if(phase==='cast'){
  if(u>=.225&&!s.target.hit){
   const i=s.target.item;s.target.hit=true;s.history.push(i);s.moves++;
   s.bits^=switches[i];s.startFX=t;s.last=i;
   chime('tap',i);
   if(s.bits===7){s.success=t;s.queue=[];next(s,'release');chime('win')}
  }else if(u>.52)plan(s);
 }else if(phase==='release'){
  if(u>.95){s.idle=0;next(s,s.skip?'approach':'free')}
 }else if(phase==='approach'){
  if(walk(p,deckX,floor(deckX),dt,245)){
   s.first=[p.x,p.y];s.second=[q.x,q.y];next(s,'board');chime('board');
  }
 }else if(phase==='board'){
  for(const [i,a] of [p,q].entries()){
   const j=clamp((u-i*.50)/.63),start=i?s.second:s.first;
   const dest=seat(active,i);
   a.x=mix(start[0],dest[0],j);a.y=mix(start[1],dest[1],j);
   a.jump=(i?68:47)*arc(j);a.face=1;a.run=i===1&&j>0&&j<1;
   a.travel+=a.run?dt*240:0;
   if(j===1&&!a.aboard){a.aboard=true;active.ripple=5;chime('land',i)}
  }
  if(u>1.4)next(s,s.pair&&!s.boarding?'exchange':'sail');
 }else if(sail){
  [p.x,p.y]=seat(s,0);[q.x,q.y]=seat(s,1);
  if(phase==='sail'&&u>=6.6){next(s,'lake');chime('lake')}
 }
 if(s.pair){
  if(positionPair(s,dt))chime('board');
 }else if(!['board','approach'].includes(s.phase)&&!sail){
 const dest=clamp(p.x-p.face*74,45,deckX-8);
  walk(q,dest,floor(dest)+6,dt,259);if(!q.run)q.face=p.face;
 }else if(s.phase==='approach'){
  const dest=clamp(p.x-64,45,deckX-8);walk(q,dest,floor(dest)+6,dt,268);q.face=1;
 }
 for(let i=0;i<3;i++)s.lit[i]=mix(s.lit[i],(s.bits>>i)&1,1-Math.exp(-dt*15));
 if(!s.light.manual){
  const lx=s.phase==='cast'?lamps[s.target.item].x:sail?b.x+135*b.w/313:p.x+68+sin(m*1.51)*115,
    ly=sail?b.y-175*b.w/313-47:p.y-91+cos(m*1.65)*36;
  s.light.x=mix(s.light.x,lx,1-Math.exp(-dt*5));
  s.light.y=mix(s.light.y,ly,1-Math.exp(-dt*5));
 }
}
export function poses(s,player=0){
 const team=player?s.pair:s;
 const time=s.reduced?0:s.time+1.39*player,u=s.phaseT,p=team.hero,q=team.fox;
 const index=seq=>seq[Math.floor(time*6)%seq.length];
 const foot=p.run?Math.floor(p.travel/22)%4:s.phase==='cast'&&(!s.pair||s.actor===player)?u<.22?9:s.pair?8:11:p.aboard?13:p.jump?14:s.phase==='release'?14:s.pair?time%4>3.8?15:11:index([8,8,8,8,8,8,8,8,15,8,8,8,8,8,8,8,8,8,8,8]);
 const stride=q.run?Math.floor(q.travel/18)%8:Math.floor(time*6)%10;
 const give=s.time-s.startFX<1.06,phase=Math.floor(time*7.5)%28;
 const rowing=s.phase==='sail'||(s.phase==='exchange'&&(player?u>.35&&u<3.45:u<2.52));
 const sailor=rowing?8+[0,1,2,3,4,5,7][Math.floor(u*6.7+player*2)%7]:s.phase==='lake'?7:
  (s.phase==='board'||s.phase==='approach')?7:s.bits===7?index([4,5,5,5,6,6,7,7,7,7,7,7,7,7,7,7]):index([7,7,7,7,7,7,7,7,7,7,0,1,2,3,2,1,0,7,7,7,7,7,7,7]);
 return {sailor,foot,stride,give,fairy:give?Math.min(7,Math.floor((s.time-s.startFX)*7.5)):Math.min(phase,28-phase)};
}
