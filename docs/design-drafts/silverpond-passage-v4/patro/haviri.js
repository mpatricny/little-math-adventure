// The gallery and the adit keep their own rock positions. Both use the same
// party atlas, hand pivots and impact timing as C · Kamení. No exercise,
// profile, persistence or game-time bonus is calculated by this renderer.
import {HEIGHTS,drawBadge} from '../dvojice/crew.js';
import {timing} from '../revize/varianty/tezba/c/lom.js';
import {miner} from '../stezka/stridani.js';
import {pickPower} from './rany.js';
import {W,H,clamp,mix} from './atelier.js';

export function faces(g,id){
 if(g.stones)return g.stones;
 const site=g.host('excavation'+id);
 return g.stones=site.stones.map(({image,x,base,width,aimX=0,aimY=.02,stance,seats})=>{
  const sprite='kamen-'+image;
  const key=g.getAsset(sprite)?sprite:image>=6?'greenRock':'chip';
  const art=g.getAsset(key);
  const height=width*art.height/art.width,y=base-height/2;
  return {x,y,base,width,height,key,stance,seats,aim:[x+aimX*width,y+aimY*height]};
 });
}

// The desk commits the answer immediately. Consequences on the work face
// start on contact. An early arrow waits for the feet to land, a late one
// never repeats the strike. The room clock stops during comments and pauses.
export function swingClock(s){
 let stroke=null;
 function release(){
  const next=stroke.next;
  stroke=null;
  next();
 }
 return {
  get stroke(){return stroke},
  hit(owner,before,after,broken,quick,contact){
   stroke={owner,before,after,broken,quick,contact,start:s.t,age:0,landed:false};
  },
  acknowledge(next){
   if(!stroke||stroke.landed){stroke=null;next();return}
   stroke.next=next;
  },
  step(){
   if(!stroke)return;
   stroke.age=Math.max(0,s.t-stroke.start);
   if(stroke.contact&&stroke.age>=timing.contact){
    const sound=stroke.contact;stroke.contact=null;sound();
   }
   if(stroke.age>=timing.break){
    stroke.landed=true;
    if(stroke.next)release();
   }
  },
  cancel(){stroke=null}
 };
}

export const MAX_BOARD_FRACTION=.70;
export function frame(anchor,width){
 // Leave the leftmost green seam and the highest blue one visible even
 // in a small review window. Share the actual fitted width with the DOM.
 const span=Math.min(W*MAX_BOARD_FRACTION,Math.max(anchor.width,600*W/width));
 const x=anchor.x+(span-anchor.width)/2;
 const stacked=span>860,y=stacked?span*.29:anchor.y;
 // Match the parchment's 30 px upward offset in the transparent 16:9
 // Phaser frame. On narrow tablets the two meters move beside the paper.
 return {span,x,y,right:x+span*.454,top:y-span*.287,bottom:y+span*.196,stacked};
}

function counters(s,g,faces,stroke,book){
 if(!s.boards?.mining)return;
 const beforeContact=stroke&&stroke.age<timing.contact;
 const left=faces.length-s.broken.length-Number(!!stroke?.broken&&!beforeContact);
 const current=s.boards.excavation?.current;
 const strength=beforeContact?stroke.before:current?.removed??0;
 const count=s.r.questions.length;
 const quick=stroke?.quick&&!beforeContact;
 const now=s.reduced?0:s.t;
 const c=g.c;
 function bar(slot,y,space,nominal){
  const width=book.stacked?Math.min(slot.width,Math.max(130,W-book.right-18)):Math.min(slot.width,Math.max(1,space-12)*3.44);
  const x=book.stacked?W-width/2-9:slot.x+book.x-g.host('mineBoard').x;
  if(book.stacked)y=slot===top?70:194;
  g.image('math-plaque',x,y,width,width);
  c.save();c.translate(x,y);c.scale(width/nominal,width/nominal);
 }
 const top=g.host('excavationLeft'),bottom=g.host('excavationStrength');
 bar(top,Math.min(top.y,book.top/2),book.top,490);
 for(let i=0;i<faces.length;i++){
  const x=-166+i*52;
  const empty=s.broken.includes(i)||stroke?.broken&&!beforeContact&&s.selected===i;
  if(i===s.selected&&!empty)g.light(x,0,39,'#ffb32c',.59+.14*Math.sin(now*4));
  const face=faces[i>=3&&s.broken.length<3?i-3:i];
  g.image(face.key,x,0,48,46,{opacity:empty?.18:1});
 }
 g.words(left,157,1,55,'#fff0c1',4);
 c.restore();
 bar(bottom,Math.max(bottom.y,(H+book.bottom)/2),H-book.bottom,470);
 g.image('newPick',-145,0,75,78);
 if(quick)g.light(-74,0,51,'#ffca4f',.68);
 g.words('×'+(pickPower+Number(!!quick)),-70,0,39,quick?'#fffbd1':'#ffe6a5',4);
 const gem=g.getAsset('gem');
 for(let i=0;i<count;i++){
  const x=75+(i-(count-1)/2)*47;
  const charged=clamp(strength/pickPower-i);
  if(charged)g.light(x,0,30,'#61edff',charged*.53);
  else if(i===Math.floor(strength/pickPower))g.light(x,0,20,'#ffc056',.23+.14*Math.sin(now*4));
  // The atlas cell contains blank space above the jewel. Use only its
  // square bezel so a partial bonus really fills one third of a medallion.
  const paint=opacity=>g.image('gem',x,0,44,44,{opacity,cut:[0,gem.height-gem.width,gem.width,gem.width]});
  if(charged<1)paint(.28);
  if(charged){
   c.save();c.beginPath();c.rect(x-22,22-44*charged,44,44*charged);c.clip();paint(1);c.restore();
  }
 }
 c.restore();
}

// Calibrated against the grip at (21,133) of the native 150×164 golden
// pickaxe, not the centre of its bitmap. The outside tip is at (148,93).
function pick(c,image,x,y,dir,angle,length){
 const scale=length/Math.hypot(127,40);
 c.save();c.translate(x,y);c.scale(dir*scale,scale);
 c.rotate(angle+Math.atan2(40,127));c.drawImage(image,-21,-133);c.restore();
}

export function station(face,player,crew,right){
 const [tx,ty]=face.aim;
 // Leave an open strip for the trapped beetle. Short grips on the outer
 // two rocks keep both pairs on the floor when handing over the tool.
 if(face.stance){
  const goal=face.stance[player];
  return {dir:Math.sign(tx-goal),goal,tx,ty,seat:face.seats?.[1-player]};
 }
 let dir=player===0?1:-1;
 // On a narrow tablet, come at a left-hand seam from the other side.
 if(tx-crew.approach<right+36)dir=-1;
 if(tx+crew.approach>crew.reach[1])dir=1;
 const goal=clamp(tx-dir*crew.approach,...crew.reach);
 return {dir,goal,tx,ty};
}

// A stays to the left of B, even when both miners must strike from the
// same side. Neither walks through the other while handing over the pick.
export function waitingSeat(work,site,right,owner){
 if(work.seat!=null)return work.seat;
 if(owner===1)return Math.max(site.home[1],work.goal+(work.dir>0?142:88));
 return Math.min(work.goal-(work.dir<0?142:97),Math.max(site.home[0],right+47));
}

export function swingPose(age,ground,height,station,less){
 const up=clamp((age-.06)/(timing.contact-.06));
 const down=clamp((age-timing.contact)/(timing.land-timing.contact));
 const force=(1-(1-up)**2)*(1-down**2);
 const impact=age>=timing.contact-.044&&age<timing.contact+.18;
 const {dir,goal,tx,ty}=station;
 const jump=Math.max(0,ground-ty-height*.28-27);
 const feet=ground-(less?0:jump*force);
 const hx=goal+dir*height*(impact ? .237 : .224),hy=feet-height*(impact ? .261 : .439);
 const angle=mix(-.21,Math.atan2(ty-hy,(tx-hx)*dir),force)-(less?0:.78*Math.sin(up*Math.PI));
 const length=mix(54,Math.min(83,Math.hypot(tx-hx,ty-hy)),force);
 return {angle,length,hx,hy,feet,impact};
}

export function drawMiners(s,g,faces,site){
 const crew=g.host('excavationCrew'),step=g.quarry?.stroke;
 const crewSize=s.pair?2:1,book=g.mineBook??frame(g.host('mineBoard'),W),target=faces[s.selected];
 const current=step?.owner??miner(s.boards?.excavation?.hits??0,crewSize);
 const right=s.boards?.mining?book.right:0;
 const stationAt=target?station(target,current-1,crew,right):null;
 const seat=target?waitingSeat(stationAt,site,book.stacked?0:right,current):0;
 const c=g.c,t=s.t;
 const at=g.miners??={time:t,positions:site.home.map((x,n)=>s.workTeam?.[2*n]?.x??x),
  pets:site.fox.map((x,n)=>s.workTeam?.[2*n+1]?.x??x)};
 const dt=clamp(t-at.time,0,.1);at.time=t;
 const roster=[];
 for(let n=0;n<crewSize;n++){
  const active=n+1===current;
  const work=active?stationAt:null;
  const goal=work?.goal??(target?seat:crew.waiting[n]);
  const dx=goal-at.positions[n],moving=!s.reduced&&!step&&Math.abs(dx)>3;
  const x=at.positions[n]=moving?at.positions[n]+clamp(dx,-dt*crew.speed,dt*crew.speed):goal;
  const dir=moving?Math.sign(dx):work?.dir??(target&&seat>stationAt.goal?-1:1);
  const ground=g.builder.y(x)+n*5;
  const h=site.height,height=h*HEIGHTS[g.looks[n].height];
  const age=work&&step?step.age:-1;
  const stance=work??{goal:x,dir,tx:x+dir*crew.approach,ty:ground};
  const arm=swingPose(age,ground,height,stance,s.reduced);
  const {feet,impact}=arm;
  c.save();c.translate(x,ground+3);c.scale(1,.17);
  const shadow=c.createRadialGradient(0,0,0,0,0,55);
  shadow.addColorStop(0,'#1c112bba');shadow.addColorStop(1,'#21152c00');
  c.fillStyle=shadow;c.fillRect(-55,-55,110,110);c.restore();
  if(active)g.light(x,feet-h*.55,h*.74,'#ffb74f',.26);
  if(active&&!moving){
   pick(c,g.getAsset('newPick'),arm.hx,arm.hy,dir,arm.angle+(age<0&&!s.reduced?.022*Math.sin(t*3):0),arm.length);
  }
  const hero={player:n,x,y:feet,h,dir,moving,time:t,shadow:false,pose:impact?9:undefined};
  const petGoal=target?site.fox[n]:crew.pets[n];
  const gap=petGoal-at.pets[n],trot=!s.reduced&&Math.abs(gap)>3;
  const petX=at.pets[n]=trot?at.pets[n]+clamp(gap,-dt*crew.speed,dt*crew.speed):petGoal;
  const pet={player:n,x:petX,y:g.builder.y(petX)+6,h:h*.52,dir:trot?Math.sign(gap):1,fox:true,moving:trot,time:t};
  roster.push(hero,pet);
  g.crew.draw(c,hero,g.incident?.crew);
  if(crewSize===2&&active)drawBadge(c,n,g.looks[n].color,x,feet+13,15);
  g.crew.draw(c,pet,g.incident?.crew);
 }
 g.cast=roster;
 counters(s,g,faces,step,book);
}
