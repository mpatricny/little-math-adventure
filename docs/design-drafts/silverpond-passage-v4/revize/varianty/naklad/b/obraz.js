import {railParts} from '../../../../rails.js';
import {drawCart} from '../../koleje/model/vozik.js';
import {clipRim,fromNear} from '../../koleje/model/osy.js';
import {clamp,ease,mix,host,trackPoint,where,marks,hookMark,signalAt,W,H} from './trat.js';
import {duration,progress} from './program.js';
import {panel} from './panel.js';

const {disc,vertical,spar,rivet,ink,teal,gold}=railParts;
const jewel='#7bffed',amber='#ffce61';

// The review card and the live room share the renderer. The room already
// owns a camera, wardrobe and clock, so it never opens a second canvas.
export function stationRenderer(c,art,crew,looks,drawBadge){
 function image(key,x,y,w,h=w,angle=0,flip=1,opacity=1){
  const im=art[key],s=Math.min(w/im.width,h/im.height);
  c.save();c.globalAlpha*=opacity;c.translate(x,y);c.rotate(angle);c.scale(flip*s,s);
  c.drawImage(im,-im.width*.5,-im.height*.5);c.restore();
 }
 function glow(x,y,r,color,a){
  const light=c.createRadialGradient(x,y,0,x,y,r);light.addColorStop(0,color);light.addColorStop(1,color+'00');
  c.save();c.globalCompositeOperation='screen';c.globalAlpha*=a;c.fillStyle=light;
  c.fillRect(x-r,y-r,r*2,r*2);c.restore();
 }
 function numeral(x,y,text,size,color='#fffae5'){
  c.save();c.font=size+'px Kamenohrad, Georgia, serif';c.textAlign='center';c.textBaseline='alphabetic';
  const bounds=c.measureText(text);
  y+=(bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)*.5;
  c.lineWidth=Math.max(2,size*.12);c.strokeStyle='#120f1d';c.strokeText(text,x,y);
  c.fillStyle=color;c.fillText(text,x,y);c.restore();
 }
 function jaws(x,y,amount=1,opacity=1){
  const cargo=host('cargo');
  c.save();c.translate(x,y);c.scale(amount,amount);c.globalAlpha*=opacity;
  for(const sign of [-1,1])image('pad',sign*cargo.spread,0,cargo.width,cargo.height,0,-sign);
  image('pin',0,-2,25,41);c.restore();
 }
 function hero(i,fox,x,y,h,moving=false,dir=1){
  crew.draw(c,{player:i,fox,x,y,h,moving,dir,shadow:!moving,time:t+i*.17});
 }
 function emblem(i,x,y){
  drawBadge(c,i,looks[i].color,x,y,13);
 }
 function clipCar(pose){
  const edge=clipRim(0),scale=pose.h/80;
  c.beginPath();c.moveTo(-100,-164);
  for(const [x,y] of edge)c.lineTo(x*scale,pose.y+y*scale);
  c.lineTo(100,-164);c.closePath();c.clip();
 }
 function vehicle(x,upper,passenger=-1,load=false,facing=upper?-1:1,h=rail.lift){
  const p=trackPoint(x,upper),pose=fromNear(0,0,0,h);
  c.save();c.translate(p.x,p.y);c.rotate(p.angle);
  drawCart(c,art,pose,(x+(upper?Math.min(0,x-rail.x)*.07:0))*80/h);
  if(passenger!==-1||load){
   c.save();clipCar(pose);
   if(load)jaws(0,host('cargo').y);
   if(passenger!==-1){
    for(const [fox,[dx,dy,height]] of people.onboard.entries()){
     crew.draw(c,{player:passenger,fox:!!fox,x:dx,y:dy,h:height,time:t,dir:facing,shadow:false});
    }
   }
   c.restore();
  }
  c.restore();
 }
 function dwarf(wave,point){
  const {x,y,height:h}=host('brum');
  const index=wave?1:point?2:(t%4<.16?3:0);
  const w=art.brum.width/4,d=art.brum.height/2,s=h/(d*.85);
  disc(c,x,y,1,'#291825');
  c.save();c.translate(x,y);c.scale(1,.17);disc(c,0,0,h*.36,'#160d1485');c.restore();
  c.drawImage(art.brum,index*w,0,w,d,x-w*s*.5,y-d*s*.95,w*s,d*s);
  glow(x-h*.29,y-h*.19,40,amber,.32+.04*Math.sin(t*7));
 }
 function mark(m,lit,goal,fault,later=false){
  const {x,y,at}=m;
  const color=fault?'#ff7b5b':goal?amber:jewel;
  if(m.upper){
   spar(c,x,m.anchor,x,y-14,8,true);
   rivet(c,x,m.anchor,4.2);
  }
  if(lit||goal)glow(x,y,42,color,lit?.75:.45+.18*Math.sin(t*4));
  // Both waypoints must be visible while laying out the program. Only
  // the current one is filled and glowing. The later stop has a gold rim.
  const rim=later&&!goal&&!fault;
  disc(c,x,y+1,19,vertical(c,y,36,goal||rim?gold:lit?teal:['#8395a2','#472710','#7b5230']),ink,2.4);
  disc(c,x,y,15.5,fault?'#8f2922':lit?'#076967':goal?'#764521':'#0a1a26',rim?'#ffcd70':lit||goal?color:'#533e23',rim?2.7:1.8);
  numeral(x,y+.4,at,at>9?19:22);
 }
 function sparks(x,y,u,color){
  if(u<=0||u>=1||reduced)return;
  c.save();c.globalAlpha=1-u;
  for(let i=0;i<22;i++){
   const a=i*2.39,v=(23+i%8*8)*u;
   disc(c,x+Math.cos(a)*v,y+Math.sin(a)*v-51*u+60*u*u,1+i%3,color);
  }
  c.restore();
 }
 const hall=host('hall'),rail=host('rail'),signal=host('signal'),hoist=host('hoist'),stand=host('stand');
 const cover=Math.max(hall.width/art.scene.width,hall.height/art.scene.height);
 const people=host('passengers');
 function switchAt(stop,lever,y,k,hot){
  const {x,y:track,width,height}=signal;
  // Link the remote lever to the actual blade over the moving sleepers.
  const link=lever+mix(11,-5,k);
  spar(c,x-36,track-4,link,track-4,5,true);
  spar(c,stop,track-4,lever,track-4,5);
  // The gold stop may be on a through section. Lift the handle clear of
  // the riders and run its connecting rod back to the blade at floor level.
  if(track-y>8){
   spar(c,stop,track-3,stop,y-1,12,true);
   spar(c,link,track-4,link,y-4,5,true);
   spar(c,lever-29,y,lever+27,y,10);
   rivet(c,stop,y,4.5);rivet(c,link,track-4,4);
   if(hot)glow(stop,track-8,27,amber,.32);
  }
  rivet(c,stop,track-4,5);
  spar(c,x-102,track-mix(1,signal.upper,k),x+6,track-2,7,true);
  rivet(c,x-1,track-2,5);
  glow(lever,y-34,50,amber,hot?.47+.18*Math.sin(t*5):.08);
  // Pivot at the axle of the handle, leaving the cast base bolted down.
  const im=art.leverArm,m=Math.min(width/im.width,height/im.height);
  const w=im.width*m,h=im.height*m;
  c.save();c.translate(lever,y-h/2);c.beginPath();c.rect(-w,-h*.5,w*2,h*.57);c.clip();
  c.translate(0,h*.13);c.rotate(-1.11*k);image('leverArm',0,-h*.13,width,height);c.restore();
  c.save();c.beginPath();c.rect(lever-w,y-h*.43,w*2,h*.43);c.clip();image('leverArm',lever,y-h/2,width,height);c.restore();
 }
 function crane(x,y){
  const {x:left,end,y:top}=hoist;
  for(const pole of [left+5,end-6]){
   spar(c,pole,-16,pole,top,12,true);rivet(c,pole,top-12);
  }
  spar(c,left,top,end,top,17,true);spar(c,left-3,top+9,end+3,top+9,6);
  for(const pole of [left+5,end-6])rivet(c,pole,top);
  for(const dx of [-5,5])spar(c,x+dx,top+8,x+dx,y-44,3,true);
  image('upperHook',x,y-26,32,55);
  image('pulley',x,top,43,43,(x+y)/15);
 }
 function cargo(u,event,state,cx){
  const area=host('cargo');
  const take=event?.kind==='take',put=event?.kind==='put';
  const atCart=rail.upper[0][1]+area.y;
  const touched=take||put;
  const down=touched?ease(u/.38)-ease((u-.56)/.44):0;
  const carrying=touched?(take?u>.43:u<.48):state.cargo==='hook';
  const lowered=mix(hoist.raised,(put?stand.y-24:atCart)-20,down);
  if(carrying){
   // The front rim occludes the tips until the hoist clears the wagon.
   c.save();
   if(take&&lowered>atCart-45){
    c.translate(cx,rail.upper[0][1]);clipCar(fromNear(0,0,0,rail.lift));c.translate(-cx,-rail.upper[0][1]);
   }
   jaws(cx,lowered+20);c.restore();
  }
  if((state.cargo==='stand'||(put&&u>=.48))&&!carrying)jaws(stand.x,stand.y-24);
  crane(cx,lowered);
  if(touched)sparks(cx,lowered,clamp((u-.44)*2),amber);
 }
 let t=0,reduced=false;
 function render(s){
  const {job,run,jobs,transfer,stage,clock}=s;
  reduced=s.less;t=reduced?1:clock;
  const hook=job.kind==='hook',car=hook?jobs[0]:job;
  const ride=car.ride,passenger=ride-1;
  const event=run?.mode==='play'?run.trace.events[run.index]:null;
  const p=event?clamp(run.time/duration(event,reduced)):0;
  const state=run?.state??s.initial;
  const u=stage==='transfer'?transfer:stage==='done'?1:0;
  const returning=u>0&&s.index+1<jobs.length&&(hook||ride>0);
  const move=event?.kind==='move'?event.after:null;
  const f=progress(event,p);
  const lamp=host('light'),ore=host('ore');
  image('scene',hall.x,hall.y,cover*art.scene.width,cover*art.scene.height);
  for(const [x,y] of lamp.lamps)glow(x,y,84,amber,.11+.036*Math.cos(t*6+x));
  const pulse=returning?Math.sin(Math.PI*clamp((u-.39)/.33)):0;
  for(const [x,y] of ore.lights)glow(x,y,45,'#ec75ff',.06+.85*pulse);
  const next=returning?jobs[s.index+1]:null;
  const xStop=rail.docks[ride];
  const first=signalAt(car),destination=next?signalAt(next):first;
  const firstLever=first.stop;
  const reversal=ease((u-.50)/.13);
  const lever=mix(first.x,destination.x,reversal);
  const k=event?.kind==='switch'?f:hook||state.switched?1-reversal*Number(returning):0;
  switchAt(mix(first.stop,destination.stop,reversal),lever,mix(first.y,destination.y,reversal),k,!hook&&!state.switched&&!returning);
  if(event?.kind==='switch')sparks(signal.x,signal.y-6,p,amber);
  if(returning){
   const z=ease((u-.43)/.16);
   glow(mix(ore.x,lever,z),mix(ore.y,signal.y-24,z),50,'#fdb5ff',pulse);
   sparks(signal.x,signal.y-6,reversal,'#fdf1ff');
  }
  let x=hook?rail.docks[0]:where(job,state,move,f);
  let upper=hook||state.upper||!!move?.upper;
  const leave=ease(u/(returning?.15:.85));
  const board=returning?ease((u-.82)/.17):0;
  if(returning){
   if(u<.5)x=mix(xStop,firstLever,ease((u-.16)/.34));
   else x=mix(firstLever,rail.starts[next.ride],ease((u-.60)/.22));
   upper=u<.5;
  }
  const cx=hook?where(job,state,move,f):ride>0?stand.x:mix(xStop,hookMark(jobs[1],jobs[1].start),ease(u));
  const hold=hook?state.cargo==='cart'&&!(event?.kind==='take'&&p>.43):ride===0;
  const aboard=passenger>=0&&u===0?passenger:returning&&board===1?next.passenger:-1;
  const depot=rail.upper[0][1];
  spar(c,stand.x-stand.width/2,stand.y,stand.x+stand.width/2,stand.y,stand.height,true);
  for(const sign of [-1,1])spar(c,stand.x+sign*31,stand.y,stand.x+sign*31,depot,9);
  if(ride===0&&state.cargo!=='stand')jaws(stand.x,stand.y-24,1,.29);
  dwarf(stage==='done'||u>0||state.cargo==='stand',t%5<1.6);
  if(ride>0)jaws(stand.x,stand.y-24);
  if(hook&&state.cargo!=='stand')glow(state.cargo==='cart'?x:stand.x,state.cargo==='cart'?depot-68:stand.y-17,59,amber,.37+.12*Math.sin(t*5));
  // The number plates are bolted to the far bridge. The near trolley
  // runs in front of their supports on its way to the points.
  const showMarks=!u&&stage!=='done';
  const signs=showMarks?marks(job):[];
  for(const m of signs){
   if(!m.upper)continue;
   const lit=state.upper&&m.at===state.at;
   mark(m,lit,state.switched&&m.at===job.dock,stage==='error'&&lit,!state.switched&&m.at===job.dock);
  }
  // A correction can run either way on either branch. Turn the travellers
  // with the command instead of assuming all uphill journeys go left.
  const facing=move?Math.sign(move.at-state.at):upper||state.switched?-1:1;
  vehicle(x,upper,aboard,hold,facing);
  if(hook){
   for(const m of signs)spar(c,m.x,m.y+14,m.x,hoist.y-7,7,true);
   cargo(f,event,state,cx);
  }else crane(cx,hoist.raised);
  // Passenger and fox always board or leave in the scene. The empty
  // wagon takes the inclined route back before the crystal resets it.
  for(let i=0;i<(s.pair?2:1);i++){
   if(aboard===i)continue;
   for(const j of [0,1]){
    const [dx,dy,small]=people.onboard[j],h=people.height*(j?.55:1);
    let [a,b]=[people.wait[i][j],people.y];
    if(i<passenger||i===passenger&&u>0){
     const w=i===passenger?leave:1;
     hero(i,j,mix(xStop+dx,people.leave[i][j],w),mix(depot+dy,people.platform,w)-31*Math.sin(Math.PI*w),mix(small,h,w),w<1,-1);
    }else if(returning&&next.passenger===i&&board>0){
     hero(i,j,mix(a,x+dx,board),mix(b,rail.y+dy,board)-44*Math.sin(Math.PI*board),mix(h,small,board),true);
    }else hero(i,j,a,b,h);
   }
  }
  if(showMarks){
   for(const m of signs){
    if(m.upper)continue;
    const lit=m.at===state.at&&(hook||!state.upper);
    const goal=hook?m.at===(state.cargo==='cart'?job.pickup:job.dock):
     !state.switched&&m.at===job.lever;
    mark(m,lit,goal,stage==='error'&&lit,hook&&state.cargo==='cart'&&m.at===job.dock);
   }
   if(move&&event.progress===event.total)sparks(hook?cx:x,hook?hoist.y:trackPoint(x,upper).y,p,amber);
  }else if(stage==='done'||!returning){
   glow(stand.x,stand.y-23,78,jewel,.42);
   sparks(stand.x,stand.y-17,clamp(u*1.1),jewel);
  }
  panel({c,image,numeral,glow,hero,emblem,jaws,art,t},s);
 }
 return render;
}
