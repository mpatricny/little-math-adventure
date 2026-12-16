import {hand} from '../../../../cubes.js';
import {railParts} from '../../../../rails.js';
import {drawCart} from '../../koleje/model/vozik.js';
import {fromNear} from '../../koleje/model/osy.js';
import {clamp,ease,mix,host,W,H} from './trat.js';

const {disc,vertical,spar,rivet,ink,teal,gold,steel,polygon}=railParts;
const cyan='#73ffed',amber='#ffca66';

function arrow(c,x,y,dir,hook){
 c.save();c.translate(x,y);
 if(typeof dir==='number')c.scale(dir,1);
 else c.rotate(dir==='up'?-Math.PI/2:Math.PI/2);
 polygon(c,[[-21,-4],[6,-4],[6,-11],[23,0],[6,11],[6,4],[-21,4]],hook?'#fff1c1':'#a9fff5',ink,2.1);
 c.restore();
}
function stone(g,x,y,card,hook,light=false,highlight=false,scale=1){
 const {c,numeral,image,glow}=g;
 c.save();c.translate(x,y);c.scale(scale,scale);
 if(light||highlight)glow(0,0,66,highlight?'#ff8b76':hook?amber:cyan,.63);
 image('tile',0,0,76,76);
 if(light||highlight){
  c.beginPath();c.roundRect(-37,-37,74,74,7);c.strokeStyle=highlight?'#ff7c68':'#fffad3';c.lineWidth=3;c.stroke();
 }
 if(card==='switch')image('leverArm',0,-1,50,54);
 else if(card==='take'||card==='put'){
  image('upperHook',-11,-1,23,52);
  arrow(c,12,0,card==='take'?'up':'down',true);
 }else{
  numeral(0,-10,Math.abs(card),Math.abs(card)>9?31:34);
  arrow(c,0,16,Math.sign(card),hook);
 }
 c.restore();
}
function socket(g,x,y,on=false){
 const {c,image,glow}=g;
 image('tile',x,y,75,75,0,1,.6);
 if(on)glow(x,y,51,cyan,.38);
 c.beginPath();c.roundRect(x-30,y-30,60,60,7);c.fillStyle='#061725dc';c.fill();
 c.setLineDash([6,5]);c.strokeStyle=on?'#aefff7':'#9dbbc180';c.lineWidth=on?3:2;c.stroke();c.setLineDash([]);
}
function control(g,s,id){
 const {c,image,glow}=g,{x,y,width}=host(id);
 const on=s.down===id||s.hot===id,playing=s.stage==='play',play=id==='play';
 const disabled=!s.row.some(Number.isInteger)||(!play&&playing)||s.stage==='done'||s.stage==='transfer';
 const lift=disabled?0:s.down===id?3:s.hot===id?-3:0;
 c.save();c.translate(x,y+lift);c.scale(width/108,width/108);
 if(disabled)c.globalAlpha=.61;
 else if(on||play)glow(0,0,77,playing?amber:cyan,on?.75:.27+.13*Math.sin(g.t*4));
 if(id==='undo')image(on&&!disabled?'litBack':'back',0,0,108,108);
 else{
  image('cog',0,0,108,108,play&&playing?g.t:0);
  disc(c,0,0,38,vertical(c,0,76,gold),ink,2.6);
  const surface=disabled?steel:play?playing?['#ffb448','#cb411c','#753417']:['#bafb81','#52be53','#075135']:teal;
  disc(c,0,0,33,vertical(c,0,66,surface),ink,2.5);
  disc(c,0,0,29,null,'#fff6b38a',1.8);
  if(play&&playing){
   c.fillStyle='#fffbda';c.fillRect(-12,-12,24,24);
  }else{
   const dx=play?0:-6;
   polygon(c,[[-10+dx,-18],[18+dx,0],[-10+dx,18]],'#fffcd9',ink,2.5);
   if(!play){c.fillStyle='#fffcd9';c.fillRect(15,-17,5,34)}
  }
 }
 c.restore();
}
function status(g,s){
 const {c,image,hero,emblem,art,jaws,glow}=g,r=host('current'),job=s.job;
 image('sign',r.x,r.y,r.width,r.height);
 glow(r.x,r.y+4,57,job.kind==='hook'?amber:cyan,.23);
 if(job.kind==='hook'){
  image('upperHook',r.x,r.y-12,32,55);jaws(r.x,r.y+24,.67);
 }else if(job.passenger>=0){
  hero(job.passenger,false,r.x-17,r.y+42,75);
  hero(job.passenger,true,r.x+22,r.y+42,42);
  emblem(job.passenger,r.x+30,r.y-19);
 }else{
  jaws(r.x,r.y-17,.88);
  drawCart(c,art,fromNear(r.x,r.y+41,0,58),0);
 }
 for(let i=0;i<s.jobs.length;i++){
  const x=r.x+(i-(s.jobs.length-1)/2)*27;
  const done=i<s.index||i===s.index&&(s.stage==='done'||s.stage==='transfer');
  disc(c,x,r.beads,10,vertical(c,r.beads,19,gold),ink,2);
  const skipped=s.skipped.includes(s.jobs[i].id);
  disc(c,x,r.beads,7,skipped?'#809298':done?'#69f097':i===s.index?amber:'#1b2832',ink,1.4);
 }
}
export function panel(g,s){
 const {c,t,glow}=g,job=s.job,hook=job.kind==='hook';
 const visible=!['transfer','done'].includes(s.stage);
 const dim=c.createLinearGradient(0,510,0,H);
 dim.addColorStop(0,'#060f1700');dim.addColorStop(.33,'#040f19bb');dim.addColorStop(1,'#0d0a11f8');
 c.fillStyle=dim;c.fillRect(0,514,W,H-514);
 status(g,s);
 if(!visible){
  const done=s.stage==='done',x=host('steps').x,y=host('current').y+17;
  glow(x,y,101,cyan,.36);disc(c,x,y,44,vertical(c,y,88,gold),ink,3);
  disc(c,x,y,37,vertical(c,y,70,['#83d877','#188457','#06443e']),ink,2);
  const points=[[x-20,y],[x-6,y+14],[x+19,y-17]];
  polygon(c,points,null,ink,12);polygon(c,points,null,'#dcfff0',7);
  if(done)for(let i=0;i<s.jobs.length;i++){
   const px=x+108+i*92;
   if(i===0)g.jaws(px,y,.97);
   else if(i===1)g.image('upperHook',px,y,37,79);
   else{g.hero(i-2,false,px-13,y+32,71);g.hero(i-2,true,px+21,y+32,39)}
  }
  return;
 }
 const belt=s.belt,drag=belt.drag;
 const current=s.run?.trace.events[s.run.index];
 const error=s.stage==='error';
 const aim=error?s.run.trace.slot:current?.slot;
 const hot=id=>s.down===id?3:s.hot===id?-3:0;
 const range=job.stock.map((card,i)=>i);
 for(const kind of ['stock','slot']){
  const [x,y]=belt.target(kind,0),[right]=belt.target(kind,range.length-1);
  spar(c,x-44,y,right+44,y,29);
  spar(c,x-46,y,right+46,y,13,true);
  for(const end of [x-42,right+42])rivet(c,end,y,4);
 }
 for(const i of range){
  const [x,y]=belt.target('stock',i),id='stock-'+i;
  if(s.row.includes(i)||drag?.from.kind==='stock'&&drag.from.i===i)socket(g,x,y);
  else stone(g,x,y+hot(id),job.stock[i],hook,!!hot(id));
 }
 for(const i of range){
  const [x,y]=belt.target('slot',i),id='slot-'+i,index=s.row[i];
  const focus=drag?drag.target===i:s.stage==='edit'&&i===belt.focus;
  if(index==null||drag?.from.kind==='slot'&&drag.from.i===i)socket(g,x,y,focus||i===aim);
  else stone(g,x,y+hot(id),job.stock[index],hook,!!hot(id)||aim===i||drag?.target===i,error&&aim===i);
  if(s.stage==='play'&&aim===i){
   const u=current.progress;
   if(current.total<=5){
    for(let j=0;j<u;j++)disc(c,x+(j-(u-1)/2)*10,y+29,3.8,cyan,ink,1.2);
   }else{
    // Keep a long command inside its own tile. Each brass division is
    // one passed mark, grouped visually in fives.
    const gap=2,groups=Math.ceil(current.total/5),step=(49-(groups-1)*gap)/current.total;
    c.fillStyle=ink;c.fillRect(x-25.5,y+26,51,7);
    for(let j=0;j<current.total;j++){
     c.fillStyle=j<u?cyan:'#4e6673';
     c.fillRect(x-24.5+j*step+Math.floor(j/5)*gap,y+27,step-.7,5);
    }
   }
  }
 }
 for(const id of ['play','step','undo'])control(g,s,id);
 if(drag)stone(g,drag.x,drag.y-19,job.stock[drag.from.index],hook,true,false,1.05);
 else if(s.stage==='edit'&&belt.focus===0&&s.row.every(i=>i==null)&&!s.down){
  // A blank reverse, picked up beside the tray, never singles out a stone.
  // Never touch the program, control targets or run state in this preview.
  const part=(s.clock-s.acted)%10;
  if(part>2.7&&part<4.4){
   const [x,y]=belt.target('stock',0),[u,v]=belt.target('slot',0);
   const a=(part-2.7)/1.7,f=s.less?1:ease(clamp((a-.16)/.65));
   const start=Math.max(host('current').x+host('current').width/2+27,x-75);
   // In a full tray the first printed arrow almost touches the plaque.
   // Pass beneath that tile so the hint never hides its direction.
   const cy=mix(y+(x-start<62?58:17),v,f);
   const cx=mix(start,u,f);
   c.save();c.globalAlpha*=Math.min(1,a*7,(1-a)*7)*.95;
   glow(cx,cy,57,cyan,.52);
   const size=mix(38,60,f);
   g.image('tile',cx,cy,size,size);
   c.translate(cx+1,cy+4);c.scale(.7,.7);
   hand(c,0,0,1-f);
   c.restore();
   if(a>.16&&a<.84)s.onExample?.();
  }
 }
}
