import {drawCart} from '../revize/varianty/koleje/model/vozik.js';
import {oreInBox} from '../revize/varianty/koleje/model/osy.js';
import {cartTrip} from './kolej.js';
import {doorway,scree} from './dvere.js';
import plans from './scenes.json' with {type:'json'};
import {clamp,mix,ease,base,star,PI} from '../scenery.js';
import {friend} from '../actors.js';
import {nudge} from './stena.js';
import {footpath,drawRow,approach,hot,target} from './pohyb.js';

const gate=plans.return;
function detail(c,api,progress,draw){
 if(progress<=0)return;
 const [x,y,w,h]=gate.memory;
 c.save();c.globalAlpha=progress;c.translate(x,y);
 c.beginPath();c.roundRect(-w/2,-h/2,w,h,34);c.shadowBlur=22;c.shadowColor='#080812ba';
 const g=c.createRadialGradient(0,0,10,0,0,w*.6);
 g.addColorStop(0,'#805536');g.addColorStop(1,'#0c1826');
 c.fillStyle=g;c.fill();c.shadowBlur=0;c.save();c.clip();
 draw(w,h);c.restore();
 c.beginPath();c.roundRect(-w/2,-h/2,w,h,34);
 c.strokeStyle='#572e18';c.lineWidth=7;c.stroke();c.strokeStyle='#e2b761';c.lineWidth=3;c.stroke();c.restore();
}
export function repairCycle(u){
 const progress=ease((u-1.42)/.24)*(1-ease((u-5.86)/.48));
 const count=clamp(Math.ceil((u-1.85)/.62),0,4);
 return {count,progress,link:ease((u-4.58)/.32),bridge:ease((u-4.9)/.89),gate:ease((u-5.92)/1.86)};
}
function repair(c,api,t,u,cycle){
 const {progress,link,bridge,count}=cycle;
 const [X,Y]=gate.memory;
 detail(c,api,progress,()=>{
  // The cutaway is the one the foreman showed on the first visit.
  const a=api.art,x=-174,y=0,bend=.28*(1-bridge);
  c.save();c.translate(x,y);c.rotate(bend);
  c.drawImage(a.beam,-25,-15,354,354*a.beam.height/a.beam.width);c.restore();
  api.sprite('chain',x,-89,94,187);
  const ax=x+300,ay=-57,dx=x+300*Math.cos(bend),dy=y+300*Math.sin(bend);
  api.sprite('Fchain',ax,-114,115,115);
  api.sprite('Fchain',dx,dy-57,96,96,PI);
  const strike=(u-2.27)% .62;
  const beat=u<2.27||u>4.49?0:ease(strike/.135)-ease((strike-.135)/.23);
  const gear=bridge*2.9;
  for(const [a,b,r] of [[152,-134,73],[201,-87,58]])api.sprite('cog',a,b,r,r,gear*(a===152?1:-1));
  const stationY=27+104*Math.sin(bend)-54;
  api.sprite('anvil',-42,stationY,96,60);
  api.sprite('hammer',-42,stationY-115+39*beat,68,90);
  const heated=u>4.18?4:0;
  if(heated){
   const fly=ease((u-4.28)/.49);
   const cx=mix(-42,(ax+dx)/2,fly),cy=mix(stationY-36,(ay+dy-103)/2,fly)-41*Math.sin(PI*fly);
   const len=34+link*89*(1-bridge);
   api.glow(cx,cy,57,'#ffac29',.39+beat*.55);
   api.sprite('chain',cx,cy,49,len,1.57*(1-fly));
   for(let i=0;i<heated;i++)star(c,cx+13*Math.cos(t*2+i*3),cy+14*Math.sin(t*3+i*1.6),4+beat*6);
  }
  if(link>0)api.glow(ax,ay,77,'#ffc540',link*(1-bridge)*.84);
  for(let i=0;i<4;i++){
   const x0=-73+46*i,arrive=2.3+i*.62;
   if(u<arrive)continue;
   // Each billet is consumed into the glowing repair link, never duplicated.
   const consume=ease((u-4-.045*i)/.27);
   const px=mix(x0,-42,consume),py=mix(141,stationY-39,consume);
   if(consume<1){api.sprite('ore',px,py,36,36,i*.71);api.glow(px,py,30,'#ffbc47',.24)}
  }
 });
 for(let i=0;i<count;i++){
  const {x,y,size}=oreInBox(cartTrip('won',0),5-i),v=clamp((u-1.85-.62*i)/.52);
  if(v>=1)continue;
  const px=mix(x,X-42,ease(v)),py=mix(y,Y-70,ease(v))-54*Math.sin(v*PI);
  const w=mix(size,36,v);
  api.sprite('ore',px,py,w,w,(5-i)*1.859+v*4);
  api.glow(px,py,40,'#ffbb47',.46);
 }
}
export function homecoming(api){
 const team=api.party,{talk}=api;
 const outside=/^K00(?:-[\w-]+)?$/.test(api.from);
 const repaired=!outside&&api.saved?.repaired===true;
 let state=outside?'descending':repaired?'won':'free',t=0,from=0,hint=0,at=0,spoken=0,lastClank=-1;
 let row=[],cart=gate.cart,travel=repaired?footpath([[426,619],[615,625]]):null,walking=null,look=1,pending=false,requested=false,explained=repaired&&api.saved.explained===true;
 if(repaired)spoken=explained?-12:.25;
 function enter(){change('enter');talk?.effect('vuz',.29)}
 let pose=cartTrip('free',0);
 const approachPath=footpath([[426,619],[615,625],...gate.exit]);
 const descent=outside?footpath([...gate.exit].reverse().concat([[615,625],[426,619]])):null;
 const entry=approachPath.length-footpath([[615,625],...gate.exit]).length;
 const showWhen=()=>target(gate,state==='outside'?'won':state);
 const change=s=>{state=s;from=t};
 function waiting(x,y,move){
  const actors=[];
  for(let i=0;i<2*team.count;i++){
   const px=x+(state==='outside'?63:-63)*i,py=y+(619-y)*i/3;
   actors.push({x:px,y:py+(i%2)*4,player:i>>1,fox:i%2===1,dir:look,h:i%2?47:80,time:t+i*.16,moving:move});
  }
  return actors;
 }
 let here=[292,615];
 function down(x,y){
  if(outside){
   if(state==='outside'&&(hot(gate,'won',x,y)||x>653&&x<1028&&y>500&&y<629)){
    const lead=here[0]+63*(2*team.count-1);
    travel=footpath([[lead-189,here[1]],[lead,here[1]],[Math.max(lead+1,665),622],...gate.exit]);
    walking=null;change('enter');
   }
   else if(state==='outside'&&y>514){
    const dest=[clamp(x,team.count===2?281:202,469),clamp(y,611,619)];
    look=dest[0]<here[0]?-1:1;
    walking=footpath([here,dest]);at=t;
   }
   return;
  }
  if(state==='free'){
   if(hot(gate,'free',x,y)||Math.abs(x-cart[0])<88&&Math.abs(y-cart[1]+44)<82||x>836&&Math.abs(y-381)<201){
    walking=null;look=1;travel=footpath([here,[318,615],[426,619],[615,625]]);
    change('trade');talk?.say('F01-ruda','start');talk?.effect('vuz',.4);return;
   }
   if(y>525){
    const dest=[clamp(x,team.count===2?266:139,312),clamp(y,611,619)];
    look=dest[0]<here[0]?-1:1;
    walking=footpath([here,dest]);at=t;
   }
  }else if(state==='won'){
   if(requested)return;
   if(explained&&t-spoken>10.23&&Math.hypot(x-701,y-495)<53){spoken=t;talk?.say('F01-ruda','lift',true);return}
   if(hot(gate,'won',x,y)||x>653&&x<1028&&y>500&&y<629){
    requested=true;
   }
  }
 }
 function paint(c,now){
  t=now;
  let age=t-from;
  const r=api.reduced?0:t;
  const u=state==='free'?0:state==='trade'?age:8;
  const cycle=repairCycle(u);
  pose=cartTrip(state,age);
  cart=[pose.x,pose.y,pose.h];
  if(state==='trade'){
   if(u>2.42&&u<4.64){
    const hit=Math.floor((u-2.42)/.62);
    if(hit>lastClank){lastClank=hit;talk?.effect('kov',.23);api.burst(gate.memory[0]-42,gate.memory[1]-69,'#ffba3d',19)}
   }
   if(u>=4.88&&!pending){pending=true;talk?.effect('retez',.42)}
   if(u>=5.89&&!spoken){spoken=t;talk?.say('F01-ruda','open');talk?.effect('vrata',.43)}
   if(u>=7.85){
    api.save({repaired:true});api.win(911,406);change('won');age=0;spoken=t+1.95;
   }
  }
  doorway(c,api,r,cycle.gate);
  const step=ease((u-5)/1.4);
  const [mx,my,mh]=gate.foreman,[gx,gy,gh]=gate.sentinel;
  friend(c,api,'guard',gx+61*step,gy+9*step,gh,step>.6?2:0);
  friend(c,api,'miner',mx-174*step,my-14*step,mh,Math.floor(r*1.35)%2);
  if(state==='descending'){
   const distance=age*205;
   row=approach(team,descent,Math.min(distance,descent.length),r,{spacing:63,vanish:false,climbing:false});
   if(distance>=descent.length){here=[426,619];look=-1;change('outside')}
  }else if(state==='outside'){
   if(walking){
    here=walking.point((t-at)*241).slice(0,2);
    if((t-at)*241>=walking.length)walking=null;
   }
   row=waiting(...here,!!walking);
   nudge(c,api,r,[915,418],hint>t||hot(gate,'won',api.pointer.x,api.pointer.y));
  }else if(state==='free'){
   if(walking){
    here=walking.point((t-at)*241).slice(0,2);
    if((t-at)*241>=walking.length)walking=null;
   }
   row=waiting(...here,!!walking);
   nudge(c,api,r,[mx,my-69],hint>t||hot(gate,state,api.pointer.x,api.pointer.y));
   nudge(c,api,r,[cart[0],cart[1]-77],hint>t);
  }else if(state==='trade'||state==='won'){
   const v=ease(u/1.49);
   row=waiting(...travel.point(travel.length*v).slice(0,2),v<1);
   if(state==='won'){
    if(!requested)nudge(c,api,r,[915,418],hint>t||hot(gate,state,api.pointer.x,api.pointer.y));
    if(!explained&&t>=spoken){explained=true;talk?.say('F01-ruda','lift');api.save({repaired:true,explained:true})}
    // Keep an early tap. When muted, let the basket be seen without waiting for a full voiceover.
    const hold=api.audible?.()?9.83:2.5;
    if(requested&&explained&&t-spoken>hold+.36)enter();
    detail(c,api,ease((t-spoken)/.42)*(1-ease((t-spoken-hold)/.36)),(w,h)=>{
     const im=api.art.Fworkers,ratio=h/im.height;
     c.drawImage(im,-.48*im.width*ratio,-h/2,im.width*ratio,h);
     api.glow(73,121,68,'#ffde72',.18+.15*Math.sin(r*2));
    });
   }
  }else if(state==='enter'){
   const path=outside?travel:approachPath;
   const travelNow=outside?189+age*204:entry+Math.max(0,age-.32)*204;
   row=approach(team,path,travelNow,r,{spacing:outside?63:entry/3,reverse:outside});
   if(!outside&&age<=.32)for(const a of row)a.moving=false;
   if((outside||pose.near[0]>1210)&&travelNow>path.length+(outside?63:entry/3)*(2*team.count-1)+16){
    change('gone');api.next();
   }
  }
  drawRow(c,team,row);
  if(!outside&&pose.near[0]<1220)drawCart(c,api.art,pose,pose.dist,6-cycle.count);
  scree(c,api.art);
  if(cycle.progress>0)repair(c,api,r,u,cycle);
 }
 return {draw:paint,down,hint(){hint=t+4},dispose(){team.dispose()},debug:()=>({state,outside,pair:team.count===2,target:showWhen(),row,cart,contact:pose.near,yaw:pose.yaw,roll:pose.dist,explained,requested,remaining:6-repairCycle(state==='free'?0:state==='trade'?t-from:8).count})};
}
