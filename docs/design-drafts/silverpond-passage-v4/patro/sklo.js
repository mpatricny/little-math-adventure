import {trials} from '../scenar/plan.js';
import {web,rubble} from './ozvena.js';
import {clamp,ease,mix} from './atelier.js';
import {inspectRound} from './program.js';
const deep=['lensSeat','starPick','relief-volny','clamp','runeHammer','sealStar','handLens','serviceWheel','gem','pin','lamp','scrollCase','moths','archiv-sklo','N01','lavice-cocka','uzel-tma','sklad-mericu','remesla-dole','remesla-nahore'];
const series={
 initial:()=>({value:[null,null],signal:0,badDigit:null}),
 draw(s,g){
  g.backdrop('lavice-cocka',.23);
  const a=g.host('lensRays'),b=g.host('lensGaps');
  const {series}=s.r;
  for(const [j,{row,gap}]of series.entries()){
   const col=['#7bfff2','#e1b4ff'][j];
   const y=a.y+(j-.5)*a.height*.8;
   const start=a.x-a.width*.5;
   const v=(g.t*(j?1.35:.65))%1;
   g.line([[start-166,332],[start-45,y],[start+a.width+66,y]],'#0b2429',19);
   g.line([[start-166,332],[start-45,y],[start+a.width+66,y]],col,6);
   g.light(start-45+v*(a.width+111),y,46,col,.7);
   for(const [i,n]of row.entries()){
    const x=start+i*a.width/3,slot=i===gap;
    const value=slot?s.value[j]:n;
    g.dot(x,y,51,'#0e2938',col,4);
    if(slot&&value==null){
     g.light(x,y,66,col,.47+.14*Math.sin(5*g.t));g.words('?',x,y,57);
     g.button('spot-'+j,'Chybějící tep',x,y,103,103)
    }else g.words(value,x,y,53,slot?'#7dffae':'#fff4cf');
   }
   if(s.signal===j)g.image('handLens',start-129,y,99,114,{glow:11});
  }
  for(const [i,n]of series[s.signal].options.entries()){
   g.button('pulse-'+n,'Tep '+n,b.x+(i-1.5)*b.width/3,b.y,112,112,String(n),s.badDigit===n?'bad':'normal')
  }
  if(s.pair)g.turn(s.signal?'B':'A','mineTurn');
 },
 press(s,id){
  if(id.startsWith('spot-')){s.signal=Number(id.slice(5));s.badDigit=null;return}
  if(!id.startsWith('pulse-'))return;
  const r=s.r.series[s.signal],n=Number(id.slice(6));
  if(n!==r.row[r.gap]){s.badDigit=n;s.fail();return}
  s.error=false;s.badDigit=null;s.value[s.signal]=n;s.fx('ozvena');
  if(inspectRound(s.task,s.round,s.value).correct)s.nextRound();
  else s.signal=s.value.indexOf(null);
 }
};
const phase=r=>r.kind==='series'?series:r.kind==='number_web'?web:rubble;
export const optics={
 resume(s){if(phase(s.r)===rubble)rubble.resume(s)},
 images:[...rubble.images,...web.images,...deep],
 initial:r=>phase(r).initial(r),
 hit(s,g,x,y,tolerance){return phase(s.r)===rubble?rubble.hit(s,g,x,y,tolerance):g.hit(x,y,tolerance)},
 draw(s,g,drag){phase(s.r).draw(s,g,drag)},
 press(s,key){phase(s.r).press(s,key)}
};
const palette=['#66f8fe','#ffbf48','#e49eff'];
const symbols=['serviceWheel','runeHammer','handLens'];
const labels=['Kolo','Kladivo','Čočka'];
// The same 18 identifiers drive the map lock, ledger, wide shot and sockets.
export const sealCount=flags=>trials.filter(id=>flags.has(id)).length;
export function bands(g,flags,host,lit=[],zoom=false){
 const h=g.host(host),x=h.x,sy=h.height*.5,r=h.width/22;
 const c=g.c;
 const points=[];
 for(let i=0;i<3;i++){
  const y=h.y+(i-1)*sy,glow=lit[i];
  for(let n=0;n<6;n++){
   const k=i*6+n,active=flags.has(trials[k]);
   const dx=(n<3?-1:1)*h.width*(.21+Math.abs(n-(n<3?2:3))*.112);
   g.dot(x+dx,y,r,'#201825','#ffe594',Math.max(1.5,r*.2));
   if(active){
    g.dot(x+dx,y,r*.76,palette[i]);
    g.dot(x+dx-1.3,y-1.5,r*.35,'#ffffee');
    g.light(x+dx,y,r*(glow?3.7:2.6),palette[i],.42+.2*Math.cos(g.t*3+.4*n));
   }
  }
  const size=zoom?103:61;
  if(glow)g.light(x,y,size,palette[i],.74);
  g.dot(x,y,size*.48,'#121725',glow?palette[i]:'#845633',5);
  g.dot(x,y,size*.426,glow?'#5c441f':'#101924',glow?'#fff5b4':'#ffc069',1.8);
  c.save();
  if(!glow)c.filter='grayscale(100%) brightness(1.6)';
  g.image(symbols[i],x,y,size*.75,size*.75,{opacity:glow?1:.53});
  c.restore();
  points.push([x,y]);
 }
 return points;
}
const itemPos=(g,list,i)=>{
 const b=g.host('sealGoods');return [b.x+(list.indexOf(i)-1)*b.width/3,b.y];
};
export const seals={
 images:['brana-osy','serviceWheel','handLens','runeHammer'],
 ownDrag:true,
 initial:()=>({value:Array(3).fill(null),selected:-1,bad:-1,arrived:[],order:[2,0,1]}),
 draw(s,g,d){
  const flags=s.trip?.flags||new Set(trials);
  const c=g.c;
  c.save();c.translate(640,332);c.scale(1.43,1.43);c.translate(-647,-385);g.backdrop('brana-osy');c.restore();
  const sockets=bands(g,flags,'sealRack',s.value,true),ready=sealCount(flags)===18;
  const drag=d?.key?.startsWith('tool-')&&d.moved?Number(d.key.slice(5)):-1;
  for(let i=0;i<3;i++){
   const [x,y]=sockets[i];
   if(s.value[i]){g.flecks(x,y,s.t-s.arrived[i]);continue}
   const [tx,ty]=itemPos(g,s.order,i),sel=i===s.selected||drag===i;
   if(s.t-s.errorAt<.89&&s.bad===i)g.light(x,y,118,'#ff4242',.71);
   if(ready)g.button('socket-'+i,'Otisk '+(i+1),x,y,114,110);
   if(sel)g.light(tx,ty,109,'#6bf8ff',.82);
   g.image('tile',tx,ty,132,132);
   if(drag!==i)g.image(symbols[i],tx,ty-(sel?5:0),95,95,{glow:sel||g.hover==='tool-'+i?12:1});
   if(ready)g.button('tool-'+i,labels[i],tx,ty,128,128);
  }
  if(drag>=0)g.image(symbols[drag],d.x,d.y,112,112,{glow:12});
  if(s.pair)g.turn(s.value.filter(Boolean).length%2?'B':'A','mineTurn');
  if(s.opened!=null){
   const delta=s.t-s.opened;
   for(const [i,[x,y]]of sockets.entries()){
    const [tx,ty]=itemPos(g,s.order,i),f=ease((delta-.6-i*.1)/.71);
    g.image(symbols[i],mix(x,tx,f),mix(y,ty,f),92,92,{glow:13});
   }
   if(delta>1.65)s.nextRound();
  }
 },
 press(s,key){
  if(s.opened!=null)return;
  if(key.startsWith('tool-')){s.selected=+key.slice(5);s.error=false;s.fx('kov',.1);return}
  if(!key.startsWith('socket-'))return;
  const n=+key.slice(7);
  if(s.selected!==n){s.bad=n;s.fail();return}
  if(s.trip&&sealCount(s.trip.flags)!==18){s.fail();return}
  s.value[n]=symbols[n];s.arrived[n]=s.t;s.selected=-1;s.error=false;s.fx('kov');
  if(inspectRound(s.task,0,s.value).correct){s.opened=s.t;s.fx('vrata')}
 },
 drag(s,from,to){
  if(from.startsWith('tool-')&&to.startsWith('socket-')){this.press(s,from);this.press(s,to)}
 }
};
