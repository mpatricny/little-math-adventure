import {drawLoad} from './naklad.js';
// Same side view before, during and after excavation. Only independent
// stones break. A rail, doorway or part of the buried worker cannot fall.
import {clamp,ease,mix} from './atelier.js';
import {flight} from './stopa.js';
import {redCord} from './ochoz.js';
import {drawMiners,swingClock,faces} from './haviri.js';
import {timing} from '../revize/varianty/tezba/c/lom.js';

// A depleted vein leaves the uncut stone in its original lighting. The
// underlying painting has green inclusions. Neutralise just their colour.
function recess(g,site){
 const [x,y,w,h]=site.ore,c=g.c;
 c.save();c.translate(x,y);c.scale(w,h);
 const shade=c.createRadialGradient(0,0,.54,0,0,1.1);
 shade.addColorStop(0,'#53463a');shade.addColorStop(.85,'#53463a');shade.addColorStop(1,'#53463a00');
 c.globalCompositeOperation='color';c.fillStyle=shade;c.fillRect(-1.1,-1.1,2.2,2.2);
 c.globalCompositeOperation='source-over';c.globalAlpha=.25;
 c.fillRect(-1.1,-1.1,2.2,2.2);c.restore();
}

function impactAge(s,g,i){
 if(s.selected!==i)return -1;
 const stroke=g.quarry?.stroke;
 if(stroke)return stroke.age-timing.contact;
 if(!s.boards&&s.value?.length)return s.t-s.pickTime;
 return -1;
}
function fracture(g,face,level){
 const {width:w,height:h,aim:[x,y]}=face;
 const cracks=[
  [[0,0],[.11,-.06],[.16,-.16],[.27,-.23],[.30,-.34]],
  [[.09,-.04],[.06,.08],[.10,.17],[.04,.26],[.01,.35]],
  [[.02,.01],[-.08,.06],[-.14,.02],[-.23,.12],[-.33,.16]]
 ];
 for(const branch of cracks.slice(0,level)){
  const line=branch.map(([u,v])=>[x+w*u,y+h*v]);
  g.line(line,'#180f0bd9',Math.max(3,w*.024));
  g.line(line.map(([x,y])=>[x,y+1.6]),'#ffcd8fad',1.45);
 }
}
// Trace the actual malachite in each of the three translucent cutouts.
// The cool light follows the seam, leaving the sandstone in lantern light.
const seams={
 'kamen-6':[[.14,.73],[.25,.55],[.31,.53],[.48,.46],[.62,.35],[.62,.27],[.73,.19],[.84,.18]],
 'kamen-7':[[.31,.30],[.38,.36],[.54,.41],[.58,.48],[.59,.55],[.63,.69],[.61,.84]],
 'kamen-8':[[.12,.66],[.34,.4],[.51,.33],[.61,.28],[.66,.25],[.73,.16]]
};
function glint(g,key,x,y,width,height,shimmer){
 if(!seams[key])return;
 const path=seams[key].map(([u,v])=>[x+(u-.5)*width,y+(v-.5)*height]);
 const c=g.c;c.save();c.globalCompositeOperation='screen';
 c.shadowColor='#07dcaa';c.shadowBlur=width*.07;
 c.globalAlpha*=.72+.13*shimmer;
 g.line(path,'#21d799',width*.045);
 g.line(path,'#a4ffd7',width*.014);
 c.restore();
}
function drawStone(s,g,face,i,working){
 const {key,x,y,base,width,height,aim:[tx,ty]}=face;
 const age=impactAge(s,g,i);
 const breaking=working&&g.quarry?.stroke?.broken&&age>=0;
 const vanish=breaking?s.reduced?1:ease(age/.25):0;
 if(vanish>=1)return;
 const active=working&&s.selected===i;
 const free=working&&s.selected==null&&(s.broken.length<3)===(i<3);
 const over=free&&(g.hover==='rock-'+i||g.focus==='rock-'+i);
 const shimmer=s.reduced?0:Math.sin(s.t*3.1+i*.7);
 const c=g.c;c.save();c.globalAlpha*=1-vanish;
 c.save();c.translate(x,base-3);c.scale(width*.55,height*.116);
 const shadow=c.createRadialGradient(0,0,.15,0,0,1);
 shadow.addColorStop(0,'#160d0bc7');shadow.addColorStop(1,'#160d0b00');
 c.fillStyle=shadow;c.fillRect(-1,-1,2,2);c.restore();
 const vein=!!seams[key];
 if(free||active)g.light(tx,ty,width*.73,vein?'#3cecb8':active?'#b5fff6':'#ffb44c',over?.52:.32+.06*shimmer);
 g.image(key,x,y,width,height,{glow:active||over?17:free?10+shimmer*3:0});
 if(vein&&(active||free))glint(g,key,x,y,width,height,shimmer);
 if(active||free)g.light(tx,ty,width*.39,active?'#cdfdff':'#ffcd76',over?.35:.14+.05*shimmer);
 if(free){
  const r=over?15:9+shimmer*3;
  g.light(tx,ty,3*r,vein?'#72fbd2':'#ffb139',.61);
  c.translate(tx,ty);c.beginPath();
  for(let n=0;n<8;n++){
   const a=n*Math.PI/4,d=n%2?r*.24:r;
   c.lineTo(d*Math.cos(a),d*Math.sin(a));
  }
  c.closePath();c.fillStyle='#fff9c1';c.fill();
 }
 if(active&&s.value?.length)fracture(g,face,Math.min(3,s.value.length));
 c.restore();
}
function fragments(s,g,face,age,quick,broken){
 if(age<0||age>.58)return;
 const {key,width,aim:[x,y]}=face;
 const c=g.c,dt=clamp(age/.58);
 if(!s.reduced){
  c.save();c.globalAlpha*=1-ease((dt-.58)/.42);
  // A crushed block sheds small chips in short ballistic arcs. Never
  // translate a clipped region of the floor or drop an intact boulder.
  const n=broken?24:11;
  for(let i=0;i<n;i++){
   const a=i*2.35,v=.45+((17*i+5)%27)/43;
   const dx=Math.cos(a)*v*(broken?width*.92:74);
   const dy=-(24+i*29%64)*Math.sin(Math.PI*dt)+68*dt*dt;
   const d=(broken?9:4)+(i*47)%(broken?18:8);
   g.image(key,x+dx*dt,y+dy,d,d,{angle:a+5*dt});
  }
  c.restore();
 }
 if(age<.43){
  c.save();c.globalAlpha*=1-(age/.43)**2;
  g.light(x,y,quick?101:59,quick?'#ffd355':'#ffb249',quick?.95:.53);
  if(quick){
   const bolt=[[9,-81],[-25,-25],[-7,-23],[-22,16],[29,-42],[8,-42],[25,-81]];
   c.translate(x,y);c.shadowBlur=14;c.shadowColor='#ffb022';
   g.line([...bolt,bolt[0]],'#a55914',6);g.line([...bolt,bolt[0]],'#ffbf3e',3);
   c.beginPath();for(const [a,b]of bolt)c.lineTo(a,b);c.closePath();
   c.fillStyle='#fffbc2';c.fill();
  }
  c.restore();
 }
}
function cable(s,g,free){
 const b=g.host('cordPull'),d=g.host('cordGuide');
 const dt=s.cordAt!=null?s.t-s.cordAt:9;
 const k=free?(s.reduced?1:ease(dt/.44)):0;
 const sway=free&&!s.reduced?Math.sin(dt*19)*Math.exp(-2.2*dt):0;
 const y=b.y,x=b.x;
 const far=d.x+20+12*sway;
 const h=mix(487,386,k)+20*sway;
 // Keep the entire palm legible. The wire is carried along the far
 // ledge, then runs up the right jamb to the return wheel above the pile.
 const rope=[[159,508],[190,512],[x,y],[347,y+4],[470,y+6],[654,y+6],[767,y+4],[890,y+8],[d.x-18,y+4],[d.x-15,y-4],[d.x-15,d.y],[d.x-9,d.y-11],[d.x,d.y-15],[d.x+10,d.y-12],[d.x+15,d.y],[far,h]];
 const from=s.t-(s.pullStart||0);
 for(let i=0;i<13;i++){
  const c=g.c;c.save();c.globalAlpha=.07+i*.07;
  redCord(g,[[107+i*4,498+i*.77],[111+i*4,498+(i+1)*.77]],k,.29+i*.045);
  c.restore();
 }
 const t=free?clamp(1-dt/1.26):((from%5)-.28)/2.13;
 const pulse=!s.reduced&&t>0&&t<1;
 redCord(g,rope,k*14+sway,.87);
 for(const [a,b] of [rope[2],rope[4],rope[6],rope[8]])g.image('pulley',a,b,d.width*.57,d.height*.57,{angle:k*3.1+sway*.5});
 g.image('pulley',d.x,d.y,d.width,d.height,{angle:k*3.1+sway*.5});
 // A red bell pull at the other end of the transmission, near the ore.
 const tipX=far+5*sway,tipY=h+20+9*k;
 redCord(g,[[far,h],[tipX,tipY]],k,.82);
 const bell=g.getAsset('bell');
 const tail=g.builder.underMountain?[.601,.685,.212,.31]:[.546,.655,.274,.32];
 const cut=tail.map((v,i)=>v*(i%2?bell.height:bell.width));
 g.image('bell',tipX,tipY+9,b.width,b.height,{cut,angle:-.13*sway});
 if(pulse){
  const u=t*(rope.length-1),j=Math.min(Math.floor(u),rope.length-2),a=rope[j],b=rope[j+1];
  g.light(mix(a[0],b[0],u-j),mix(a[1],b[1],u-j),34,'#ffc252',.61);
 }
 if(!free)g.light(d.x,d.y,58,'#fd9d36',.21+.11*Math.cos(3*s.t));
 if(!free||dt<2.8)g.light(tipX,tipY,52,'#ff9944',free?.4*(1-dt/2.8):.19+.13*Math.cos(s.t*3));
}
function treasure(s,g,n){
 if(s.trip?.skipped?.has('P01')||s.trip?.skipped?.has('P01-mine')||s.boards?.mining)return;
 const slot=g.host('excavationOre'),size=slot.width*.215;
 g.image('math-plaque',slot.x,slot.y,slot.width,slot.width);
 for(let j=0;j<3;j++){
  const i=s.broken?.[j+3]??j+3;
  const x=slot.x+(j-1)*size,y=slot.y;
  const pulse=i===s.lastBlock&&!s.reduced?1-clamp((s.t-s.pickTime)/.55):0;
  const block='kamen-'+(3+i);
  if(j<n)g.light(x,y,size*.8,'#73ffe2',.24+pulse*.5);
  const {w,h}=g.image(g.getAsset(block)?block:'greenRock',x,y,size*.9,size,{opacity:j<n?1:.17});
  if(j<n)glint(g,block,x,y,w,h,pulse);
 }
}
function workFace(s,g,stones,site,worker){
 const progress=s.broken.length;
 if(s.selected==null){
  const first=progress<3?0:3;
  for(let i=first;i<first+3;i++){
   if(s.broken.includes(i))continue;
   const {aim:[x,y],width,height}=stones[i];
   const name=worker?(i<3?'Nožka ':'Štěrbina '):i<3?'Kámen ':'Ruda ';
   g.button('rock-'+i,name+(1+i%3),x,y,width*.75,height*.73);
  }
 }else{
  const face=stones[s.selected],stroke=g.quarry.stroke;
  fragments(s,g,face,impactAge(s,g,s.selected),stroke?.quick,stroke?.broken);
 }
 if(!worker&&progress>=4)treasure(s,g,progress-3);
 drawMiners(s,g,stones,site);
 if(worker&&s.selected==null&&s.workTeam?.[1]&&s.trip?.flags.has('P02')&&!s.trip.flags.has('P06'))
  flight(s,g,g.cast?.[1]??s.workTeam[1]);
}
export function gallery(s,g,free=false,working=false){
 const site=g.host('excavationP01');
 if(working)(g.quarry??=swingClock(s)).step();
 // The walking view initially uses the closed painting. Swap it for the
 // matching clean plate before placing our individually lit stones.
 if(!working&&!free)g.backdrop('chodba-volna');
 recess(g,site);
 cable(s,g,free);
 if(!working&&free){
  if(s.id==='P01'&&s.done&&s.t-s.began<3){
   const c=g.c;c.save();c.globalAlpha=clamp(3-s.t+s.began);treasure(s,g,3);c.restore();
  }
  return;
 }
 const stones=faces(g,'P01');
 const broken=working?s.broken:s.boards?.excavation?.broken??[];
 for(const i of site.layers)if(!broken.includes(i))drawStone(s,g,stones[i],i,working);
 if(working){drawLoad(s,g);workFace(s,g,stones,site,false)}
}
export function galleryHit(s,g,x,y,tolerance=0){
 if(s.selected!=null)return g.hit(x,y,tolerance);
 const stones=faces(g,s.id),site=g.host('excavation'+s.id);
 const start=s.broken.length<3?0:3;
 // Test opaque pixels front-to-back, then the closest touch-sized centre.
 // A tap on a transparent corner can still reach the stone behind it.
 let target=null,best=Infinity;
 for(let j=site.layers.length-1;j>=0;j--){
  const i=site.layers[j];
  if(i<start||i>=start+3||s.broken.includes(i))continue;
  const {key,aim:[a,b],x:cx,y:cy,width,height}=stones[i];
  const u=(x-cx)/width+.5,v=(y-cy)/height+.5;
  if(u>=0&&u<1&&v>=0&&v<1){
   const art=g.getAsset(key);
   const mask=g.stoneMask??=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
   mask.clearRect(0,0,1,1);
   mask.drawImage(art,Math.floor(art.width*u),Math.floor(art.height*v),1,1,0,0,1,1);
   if(mask.getImageData(0,0,1,1).data[3]>45)return 'rock-'+i;
  }
  const dist=Math.hypot(a-x,b-y);
  if(dist<best&&dist<Math.max(43,height*.39)+tolerance){target=i;best=dist}
 }
 return target==null?g.hit(x,y,tolerance):'rock-'+target;
}

// The same gas lamps, hole and six pieces of a single rock face survive
// walking, the battle, every MathBoard and a reload mid-swing. Only the
// worker is a separate actor. She comes out from under the rightmost rock.
export function workerAdit(s,g,open,working=false){
 const h=g.host('buriedWorker'),site=g.host('excavationP05');
 if(working)(g.quarry??=swingClock(s)).step();
 const stones=open?null:faces(g,'P05');
 const broken=i=>open||s.broken?.includes(i)||s.boards?.excavation?.broken.includes(i);
 const loose=broken(0)&&broken(1)&&broken(2);
 g.backdrop('stola-po');
 const draw=i=>{
  if(!broken(i))drawStone(s,g,stones[i],i,working);
 };
 for(const i of site.layers.slice(0,-1))draw(i);
 const k=loose?ease((s.t-(s.loosenedAt??-10))/.91):0;
 const dt=s.done&&open?s.t-s.began:Infinity;
 if(!open||dt<2.1){
  const u=open?ease((dt-.12)/1.95):0;
  // Crawl up the wall out of reach of either pick, then back down
  // through the opening. The floor is shared by the miners and foxes.
  const [rx,ry]=site.refuge;
  const climb=ease((k-.44)/.56);
  const x=mix(mix(mix(h.x,h.safe[0],ease(k/.57)),rx,climb),h.exit[0],u);
  const y=mix(mix(h.y,ry,climb),h.exit[1],u)+Math.sin(7*g.t)*1.5;
  const a=u>0?1-u*.58:1;
  const angle=u>0?.94*(1-ease(u/.39))+.18:mix(-.09,1.30,ease((k-.22)/.48));
  g.light(x,y,104,'#76dcff',(.24+.09*Math.sin(g.t*4))*(1-u));
  g.image('worker',x,y,h.width*a,h.height*a,{flip:u>0?1:-1,opacity:1-ease((u-.83)/.17),angle});
 }
 draw(site.layers.at(-1));
 if(open&&!s.trip?.flags.has('BX')){
  // The workers continue to circle until the queen can hear them.
  for(let i=0;i<3;i++){
   const k=g.t*.93+i*2.094,x=h.exit[0]-25+Math.cos(k)*47,y=h.exit[1]-95+Math.sin(k)*76;
   g.image('worker',x,y,46,32,{angle:k+Math.PI*.5});
  }
 }
 for(let i=0;i<8;i++){
  const t=(g.t*.6-i*.12+4)%1,x=636+43*i,y=553+5*Math.sin(i*1.76)-i*1.5;
  for(const z of [-1,1])g.light(x+7*z,y+3*z,11,'#57e0ff',.19+.44*(1-t));
 }
 if(working){
  for(const [x,y]of g.builder.room.light)g.light(x,y,73,'#ffb648',.12+.05*Math.sin(3*s.t+y));
  workFace(s,g,stones,site,true)
 }
}
