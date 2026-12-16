// The surveyors read one pattern from opposite ends of real stairs. The
// ancestral crossing uses the other transformation, reflection of a half.
// In both cases the number of blocks to bring excludes the existing foot.
import {blocks,cart,studio} from './staraDilna.js';
import {clamp,ease,mix} from './atelier.js';
import {rails} from '../rails.js';
import {carParts} from '../dvojice/dilny.js';

const plate=r=>r.stairs?'schody-dira':'most-zrcadlo';
function pattern(s,g,drag){
 const r=s.r,base=r.bases,c=g.c;
 const row=g.host('supplyRow'),a=g.host('supplyTarget'),pool=g.host('supplyBin'),ok=g.host('supplyOk');
 const d=row.width/4,block=44,foot=a.y-57,top=row.y-141;
 const u=i=>row.x+d*(i-1.5);
 const stack=(x,y,n,part=0,tone='')=>{
  for(let j=0;j<n;j++){
   const h=y-j*block;
   const width=block-1;
   g.image('old-block',x,h,width,block,{base:true});
   c.save();c.fillStyle=j<part?'#63311578':'#16aeeca0';
   c.beginPath();c.roundRect(x-width/2,h-block+1,width,block-2,5);c.fill();c.restore();
   if(j===0&&part)g.image('sealStar',x,h-20,25,25);
   if(j>=part&&tone)g.dot(x,h-21,6,tone,'#1b303a',2);
  }
  g.line([[x-40,y],[x+40,y]],'#ffd895',4);
 };
 g.backdrop(plate(r),.34);
 if(!r.stairs)for(const side of [-1,1])g.image('clamp',row.x+side*(row.width/2+40),foot-41,99,137,{flip:side<0?-1:1});
 // The star is the coordinate origin. On stairs a half-turn brings the
 // matching stars together. On the bridge the middle of the rail is a mirror.
 const cycle=s.reduced?0:(g.t-s.readAt)%6;
 const cue=s.touched?0:ease((cycle-1.37)/1.44)*(1-ease((cycle-3.54)/1.25));
 if(r.stairs){
  // Match opposite fields with a half turn in shallow perspective, so the
  // whole plan and its reference star remain inside the brass measuring rail.
  // A physical half turn would send a 650 px rail off the top at 90°.
  // Exchange the outer pair on two high arcs first, then the inner pair.
  const place=v=>{
   const inner=Math.abs(v)<d;
   const start=inner?.60:0,run=inner?.40:.59;
   const k=ease((cue-start)/run);
   const y=top+Math.sign(v)*(inner?57:86)*Math.min(1,1.31*Math.sin(Math.PI*k));
   return [row.x+v*Math.cos(Math.PI*k),y]
  };
  g.plaque(row.x,top,row.width+38,112,'#c89c57','#0a2031ee',19);
  for(const [i,n]of r.shown.entries()){
   const [x,y]=place(d*(i-1.5));
   g.image('tile',x,y,85,85);g.pips(n,x,y,8.2);
  }
  const starShift=cue<.5?1:-1;
  g.image('sealStar',row.x+(row.width*.5+22)*starShift,top,70,70,{opacity:Math.min(1,Math.abs(cue-.5)*8)});
  g.light(u(0)-105,foot,71,'#ffd678',.53);
  g.image('sealStar',u(0)-105,foot,65);
  // Without motion, the arrow and paired stars are the only orientation cues.
  g.words('↶',u(0)-180,top+14,63);
 }else{
  g.plaque(row.x,top,row.width+40,112,'#bb9451','#0a2031ee');
  g.line([[row.x,top-66],[row.x,foot+3]],'#1b607d',8);
  g.line([[row.x,top-66],[row.x,foot+3]],'#bef7ff',3);
  for(let i=0;i<2;i++){
   const x=u(i),v=u(3-i);
   g.image('tile',x,top,85,85);g.pips(r.shown[i],x,top,8.2);
   g.dot(v,top,38,'#0e3549','#a4deec',2);
   if(cue>.01){
    c.save();c.globalAlpha=.6*cue;
    g.pips(r.shown[i],mix(x,v,cue),top-56*Math.sin(Math.PI*cue),8.2);
    c.restore();
   }else g.words('?',v,top+2,43,'#a4deec');
  }
  g.words('↔',row.x,top,49,'#adebff');
 }
 for(let i=0;i<4;i++){
  const x=u(i),n=s.missing[i],selected=s.focusCol===i;
  const bad=s.wrongCells.includes(i);
  if(n!=null&&base[i]+n>4)g.words('!',x+53,foot-161,48,'#ffb683');
  stack(x,foot,Math.min(4,base[i]+(n||0)),base[i],'#dafff2');
  g.button('foot-'+i,'Patka '+(i+1),x,a.y,100,100,n==null?'?':String(n),bad?'bad':selected?'on':n==null?'go':'normal');
  g.words('+',x-57,a.y,35,'#f9dfa4');
 }
 // A number is reusable. The zero stone means leave this foot untouched.
 for(let n=0;n<=4;n++)g.button('more-'+n,'Doplnit '+n,pool.x+(n-2)*129,pool.y,104,104,String(n),s.token===n?'on':'normal');
 const ready=s.missing.every(n=>n!=null);
 g.button('build','Zkontrolovat patky',ok.x,ok.y,ok.width,ok.height,'@runeHammer',ready?'go':'normal');
 if(drag?.moved&&drag.key?.startsWith('more-')){
  g.image('tile',drag.x,drag.y,99);g.words(drag.key.slice(5),drag.x,drag.y,45)
 }
 if(s.pair)g.turn(s.focusCol%2?'B':'A','mineTurn');
}
function place(s,i,n){
 if(!Number.isInteger(n)||n<0||n>4||i<0||i>3)return;
 s.error=false;s.missing[i]=n;s.token=null;s.wrongCells=s.wrongCells.filter(j=>j!==i);
 const next=s.missing.indexOf(null);s.focusCol=next<0?i:next;s.fx('kamen');
}
export const surveyBlocks={
 ...blocks,images:[...blocks.images,'clamp','runeHammer','sealStar','most-zrcadlo','schody-dira'],
 initial:r=>({...blocks.initial(r),missing:[null,null,null,null],focusCol:0,wrongCells:[],token:null,measured:false,touched:false}),
 draw(s,g,d){
  if(!s.r.bases||s.measured){
   blocks.draw(s,g,d);
   if(s.r.bases){
    // Retain a small reference of the finished profile even while early
    // stages of a long transfer occupy the four plan holders below.
    const host=g.host('artGlint');
    g.plaque(host.x,host.y,234,91,'#b89553','#0f2838ef');
    for(let i=0;i<4;i++)g.pips(s.r.target[i],host.x+(i-1.5)*53,host.y,7.3);
   }
   return;
  }
  s.readAt??=g.t;pattern(s,g,d)
 },
 hit(s,g,x,y,tolerance=0){
  if(s.r.bases&&!s.measured)return g.hit(x,y,tolerance);
  return blocks.hit(s,g,x,y,tolerance);
 },
 press(s,key){
  if(!s.r.bases||s.measured){blocks.press(s,key);return}
  s.touched=true;
  if(key.startsWith('foot-')){s.focusCol=Number(key.slice(5));s.fx('kov',.08)}
  if(key.startsWith('more-'))place(s,s.focusCol,+key.slice(5));
  if(key==='build'){
   s.wrongCells=s.missing.flatMap((n,i)=>n==null||n===s.r.extra[i]?[]:[i]);
   if(s.wrongCells.length){s.focusCol=s.wrongCells[0];s.fail();return}
   // An empty foot is still waiting for a choice. Zero is a real answer.
   const blank=s.missing.indexOf(null);
   if(blank!==-1){s.focusCol=blank;s.error=false;s.fx('kov',.08);return}
   s.error=false;s.measured=true;s.fx('odil')
  }
 },
 drag(s,a,b){
  if(!s.r.bases||s.measured){blocks.drag(s,a,b);return}
  if(a.startsWith('more-')&&b.startsWith('foot-')){s.touched=true;place(s,+b.slice(5),+a.slice(5))}
 }
};

// This is the same cart, switches, winch, physical stock and event loop as
// the fourth study. Only the disembarkation goes back to the real platform.
function stationRide(s,g,images){
 const api=studio(s,g,images),sprite=api.sprite;
 Object.assign(api,{level:3,limit:s.r.offset?20:10,route:s.r.route,unloadAtStation:true,
  party:{count:s.pair?2:1,draw:(c,v)=>g.crew.draw(c,v)},
  steps:g.host('lastSteps'),tray:g.host('lastTray'),
  sprite(key,x,y,w,h,ang=0,flip=false){
   if(key.startsWith('rail-'))g.image(key.slice(5),x,y,w,h,{angle:ang,flip:flip?-1:1});
   else sprite(key,x,y,w,h,ang,flip);
  }
 });
 api.art.railParts=true;
 const rig=rails(api);
 const point=key=>{
  if(key==='drive')return [rig.playX,rig.rowY];
  if(key?.startsWith('stone-'))return [rig.trayX(+key.slice(6)),rig.trayY];
  if(key?.startsWith('slot-'))return [rig.slotX(+key.slice(5)),rig.rowY];
 };
 return {rig,api,point};
}
const name=n=>n==='take'?'Zvednout':n==='put'?'Položit':n==='switch'?'Přepnout':(n>0?'Vpřed ':'Zpět ')+Math.abs(n);
export const lastRail={
 ...cart,images:[...cart.images,...carParts,'old-beam','openArch'],
 draw(s,g,drag){
  const {rig,api,point}=s.engine??=stationRide(s,g,this.images);
  const a=point(drag?.key),[x,y]=point(g.hover||g.focus)||[-150,-150];
  api.pointer.x=x;api.pointer.y=y;
  if(a){if(!rig.holding)rig.down(...a);if(drag.moved)rig.move(drag.x,drag.y)}
  else if(rig.holding)rig.cancel();
  api.before();rig.draw(g.c,s.t,s.dt);api.after();
  const status=rig.debug();
  s.value=status.row.filter(Number.isInteger);s.run=status.mode==='run';
  if(status.mode==='arrival'||status.mode==='won')return;
  g.button('drive',s.run?'Zastavit':'Vyjet',rig.playX,rig.rowY,96,96);
  if(s.run)return;
  for(const [i,n] of s.r.stock.entries()){
   if(!status.row.includes(i))g.button('stone-'+i,(i<6?'Vozík ':'Jeřáb ')+name(n),rig.trayX(i),rig.trayY,79,78);
   g.button('slot-'+i,status.row[i]==null?'Volné místo '+(i+1):'Odebrat krok '+(i+1),rig.slotX(i),rig.rowY,82,78);
  }
 }
};
