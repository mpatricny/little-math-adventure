import {collectSeal,hasSeal} from '../revize/varianty/pecet/zasoba.js';
import plans from './scenes.json' with {type:'json'};
import {beast} from '../actors.js';
import {PI,clamp,ease,mix,star} from '../scenery.js';
import {cartPush,crossing} from './tlaceni.js';
import {quarryDrive,stationary} from '../revize/varianty/koleje/model/jizda.js';
import {drawCart} from '../revize/varianty/koleje/model/vozik.js';
import {footpath,drawRow,hot,target} from './pohyb.js';
import {backLayers,bedrock,nudge,fissure,chip,mineCart} from './stena.js';

export function mineWalk(api){
 const team=api.party,high=api.id==='ledge',mine=api.id==='mine',boss=api.id==='guardian';
 const layout=plans[api.id];
 const deliverEmpty=mine&&api.arriving&&!api.saved?.done;
 let cartPose=null,rows=[],depart=null,gateWait=false,rejoining=null,inspect=-50;
 let claimed=!high&&hasSeal('F02',team.count===2),take=false,lastTime=0;
 let lastKnock=-1,restSince,regrouped=false,formation=null;
 const speech=api.talk;
 // Keep the narrow fighting strip clear. Park the trolley only after the guardian calms.
 const backdrop=(c,t)=>{
  backLayers(c,api,t,high);
  if(!high)bedrock(c,api,t,0);
 };
 const mark=(c,t,u)=>{
  const [x,y,h]=plans.mine.calm;
  if(claimed&&!take)return;
  const show=clamp((t-inspect)*3)*clamp((inspect+2.6-t)*2);
  const amount=ease(u/.39);
  if(show>0){
   const receiver=rows.find(a=>!a.fox);
   const p=ease((t-inspect-1.09)/.98);
   const X=mix(x+9+show*113,receiver?.x??345,p),Y=mix(y-h*.79-show*99,(receiver?.y??596)-49,p)-Math.sin(p*PI)*131;
   api.glow(X,Y,92,'#ffb74c',show*.61);
   const d=(32+74*show)*(1-ease((p-.76)/.24));
   api.sprite('Btoken',X,Y,d,d,-.28+.28*show);
   if(p===1&&take){take=false;api.burst(X,Y,'#ffcb5c',14)}
  }
  if(claimed)return;
  c.save();
  c.globalAlpha*=amount;
  api.glow(x+10,y-h*.8,54,'#ffc946',.34+.1*Math.sin(t*4));
  api.sprite('Btoken',x+9,y-h*.79,33,33,-.28);
  star(c,x+3,y-h*.87,5+Math.sin(4*t)*3);
  c.restore();
 };
 function colony(c,t,state,u,cleared,done,total,now){
  if(high){
   const f=cleared?ease(u/1.53):0;
   layout.enemies.forEach(([x,y,h],i)=>{
    if(i===0&&done>=total/2)return;
    const px=x-f*(x+136),py=y-200*f+51*Math.sin(f*PI+i);
    if(f<1)beast(c,api,'bee',px,py,h,t+i*1.14,0,cleared);
   });
   return;
  }
  const [X,Y,H]=plans.mine.calm,[x,y,h]=plans.guardian.enemy;
  if(!cleared&&!mine){
   const cycle=t%3.1,p=ease((cycle-1.11)/.66)-ease((cycle-1.87)/.97);
   c.save();c.translate(x+p*91,y-7*Math.sin(p*PI));c.scale(-1,1);
   beast(c,api,'bug',0,0,h,t,0,false,(cycle>1.3&&cycle<2.1)?.53:0);
   c.restore();
   if(cycle>=1.77&&cycle<2.05&&lastKnock!==Math.floor(t/3.1)){
    lastKnock=Math.floor(t/3.1);api.burst(932,474,'#f1bc72',17);speech?.effect('kamen',.13);
   }
   return;
  }
  const p=mine?1:ease(u/1.74);
  // The beetle steps clear of the tracks, then climbs the shelf in the
  // alcove. Leave a whole car's height between its feet and the ore bed.
  const up=ease((p-.77)/.22);
  const a=mix(x,X,p),b=mix(y,Y+81,p)-Math.sin(PI*p)*26-up*81;
  beast(c,api,'bug',a,b,mix(h,H,p),t,0,p>.94);
  if(p>.97)mark(c,now,mine?1:u-1.53);
 }
 function workTime(t,owner,speed){
  // When the second player takes the pick after a reload, the longer walk
  // is often the companion's. Allow the empty wagon to park as they pass.
  return Math.max(0,deliverEmpty?2.08-t:0,...rows.map(a=>{
   const [x,y]=layout.work[Number(a.player!==owner)];
   return Math.hypot(a.x-x+(a.fox?68:0),1.46*(a.y-y))/speed;
  }));
 }
 function regroup([x,y],at,speed){
  if(!mine||!rows.length)return;
  regrouped=true;
  const path=crossing(rows,x,y,speed);
  formation={path,at};
  return path.duration;
 }
 function miners(c,t,state,u,last,done,batch,total,hero,walking,way,now,worker){
  // The board may be closing, just closed or skipped part-way through
  // a shift. In all three cases use the last visible positions.
  if(mine&&rows.length&&(state==='stowing'||state==='won'||state==='roam'&&done===total)){
   if(formation){
    const elapsed=now-formation.at;
    rows=formation.path.at(elapsed,t);
    if(elapsed>=formation.path.duration)formation=null;
   }else{
    rows=rows.map(({player,fox,x,y,h,dir,opacity})=>({player,fox,x,y,h,dir,opacity,moving:false,time:t+.13*player+.08*Number(fox)}));
   }
   drawRow(c,team,[...rows]);return;
  }
  const working=mine&&['answer','math'].includes(state);
  const struck=working&&state==='answer'&&last.hit;
  const current=Math.min(total-1,state==='answer'?last.index:done);
  const owner=worker==null?Math.floor(current/batch)%team.count:state==='answer'?last.owner:worker;
  const rotate=worker==null?struck:state==='answer'&&worker!==last.owner;
  const change=rotate&&done<total&&team.count===2?ease(struck?(u-.83)/1.01:(u-.41)/.63):0;
  let row=[];
  for(let player=0;player<team.count;player++){
   for(const fox of [false,true]){
    const f=Number(fox),dir=hero[2]||1;
    let x,y,busy=walking,facing=dir;
    if(mine&&(working||state==='won'&&done===total&&!regrouped)){
     const a=player===owner?0:1;
     const [w,b]=plans.mine.work;
     const p=a?change:1-change;
     x=mix(b[0],w[0],p)-f*68;
     y=mix(b[1],w[1],p)+(a?-117:65)*Math.sin(PI*change)+6*f;
     // Keep the trolley clear of the two opposite lanes.
     if(change>0&&change<1){busy=true;facing=a?1:-1}
     else facing=1;
    }else{
     const offset=team.count===2?131:0;
     const mid=clamp(hero[0],offset+103,1177);
     x=mid-offset*player-f*65;
     y=hero[1]+player*31+f*6;
     if(mine&&state==='walk'&&way){
      const p=clamp(u/Math.max(.01,way.span)),a=player===owner?0:1;
      const [tx,ty]=plans.mine.work[a];
      const x0=clamp(way.start[0],offset+103,1177)-offset*player;
      x=mix(x0,tx,p)-f*mix(65,68,p);
      // On a resumed second turn, step onto separate planes before walking past the fox.
      const lane=owner===1?(p<.18?p/.36:.5+(p-.18)/1.64):p;
      const bend=owner===1?(a?-66:54):a?0:43;
      y=mix(way.start[1]+player*31,ty,p)+bend*Math.sin(PI*lane)+f*6;
      facing=x0>tx&&p<1?-1:1;
     }
    }
    // Walk in front of the rail bed, even when the seam is tapped as the
    // empty car enters. Keep the two pairs in distinct crossing lanes.
    if(mine&&!working&&state!=='won'){
     const arrival=deliverEmpty?ease((now-.12)/.51)*(1-ease((now-1.6)/.48)):0;
     const crossing=ease((x-444)/58)*(1-ease((x-648)/82));
     const lane=Math.max(arrival,crossing);
     const low=plans.mine.passingLane[player]+f*6;
     if(y<low&&lane>0){
      const inMotion=arrival>0&&arrival<1;
      y=mix(y,low,lane);
      if(inMotion)busy=true;
     }
    }
    const was=rows.find(p=>p.player===player&&p.fox===fox);
    if(was&&Math.abs(was.x-x)+Math.abs(was.y-y)<.01)busy=false;
    const a={x,y,dir:facing,player,fox,h:(fox?47:80),moving:busy,time:(busy?now:t)+player*.13+f*.08};
    if(working&&owner===player&&!fox&&change===0)a.digs=true;
    if(rejoining){
     const old=rejoining.from.find(b=>b.fox===fox&&b.player===player);
     if(old){
      const blend=ease((now-rejoining.at)/.38);
      for(const field of ['x','y','h'])a[field]=mix(old[field],a[field],blend);
      a.opacity=mix(old.opacity??1,1,blend);a.moving=true;
      if(blend>=1)rejoining=null;
     }
    }
    row.push(a);
   }
  }
  rows=row;
  drawRow(c,team,[...row],a=>{
   const {x,y,h,player}=a;
   if(a.digs){
    const q=state==='answer'?clamp(u/(last.hit?.84:.40)):0;
    const strike=ease((q-.24)/.35)-ease((q-.59)/.41);
    team.draw(c,{...a,pose:strike>.5?9:8,dir:1});
    c.save();c.translate(x+16,y-(strike>.5?18:32));c.rotate(-.67-.63*Math.sin(PI*clamp(q/.40))+.94*strike);
    api.sprite('pick',30,-34,86,101);c.restore();
    team.badge(c,player,x-12,y-h-25,17);return true;
   }
   if(!a.fox&&!mine&&!walking&&state==='free'){team.armed(c,a);return true}
  });
 }
 function inspectSeal(now){
  inspect=now;
  if(!claimed){
   take=collectSeal('F02',team.count===2);
   claimed=take||hasSeal('F02',team.count===2);
  }
  speech?.say('F02','stamp',true);
  api.sound('bell');
 }
 function cancelDoor(t){
  if(depart?.cargo)return false;
  gateWait=false;
  formation=null;
  if(depart&&!mine)rejoining={from:rows.slice(),at:t};
  depart=null;
  return true;
 }
 function leave(then,age,reverse=false){
  if(boss&&!reverse){
   gateWait=true;
   if(age>1.97&&(!api.audible?.()||!speech?.active))then();
   return;
  }
  gateWait=false;rejoining=null;formation=null;
  if(mine&&rows.length){
   depart=reverse?{reverse,then,back:crossing(rows,...plans.guardian.arrival[0])}
    :{cargo:cartPush(rows),then,reverse,sounding:false};return;
  }
  const order=[...rows].sort((a,b)=>reverse?a.x-b.x:b.x-a.x);
  const exit=reverse?(high?[...layout.arrival].reverse():plans.guardian.arrival.slice().reverse()):layout.exit;
  const courses=order.map((a,i)=>{
   const start=[a.x,a.y];
   const via=exit.filter(([x])=>reverse?x<start[0]-9:x>start[0]+9);
   if(!via.length)via.push(exit.at(-1));
   const path=footpath([start,...via]);
   return {a,path,delay:i*.135,shift:i*72};
  });
  depart={courses,then,reverse};
 }
 function leaving(c,r,u){
  if(depart.back){
   rows=depart.back.at(u,r).map(a=>({...a,dir:-1,opacity:ease((a.x+42)/63)}));
   drawRow(c,team,[...rows]);
   if(u>=depart.back.duration){const then=depart.then;depart=null;then()}
   return;
  }
  if(depart.cargo){
   const convoy=depart.cargo.sample(u,r);
   if(convoy.rolling&&!depart.sounding){
    depart.sounding=true;api.talk?.effect('vuz',.37);
   }
   cartPose=convoy.pose;
   if(convoy.alpha>0){
    c.save();c.globalAlpha*=convoy.alpha;
    drawCart(c,api.art,cartPose,cartPose.dist,6);c.restore();
   }
   rows=convoy.row;drawRow(c,team,[...rows]);
   if(convoy.done){const then=depart.then;depart=null;then()}
   return;
  }
  let all=true;
  const row=depart.courses.map(({a,path,delay,shift})=>{
   const d=(u-delay)*303;
   const [x,y,dir]=path.point(d);
   if(d<path.length)all=false;
   const f=ease((552-y)/115);
   return {...a,x,y,dir,h:a.h*(1-f*.52),opacity:ease((path.length-d)/49),moving:d>0,time:r+shift*.002,
    ...(!a.fox&&f>.15?{pose:4+Math.floor((r+.002*shift)*11)%4}:{})};
  });
  rows=row.slice();drawRow(c,team,row);
  if(all){const f=depart.then;depart=null;f()}
 }
 function draw(c,s){
  lastTime=s.t;
  const {state,u,t,r,hero,walking,done,batch,total,last,cleared,help,next}=s;
  backLayers(c,api,r,high);
  if(!high&&!depart&&['free','won'].includes(state)){
   const aiming=Math.abs(api.pointer.x-layout.back[0])<layout.back[2]&&Math.abs(api.pointer.y-layout.back[1])<layout.back[3];
   api.glow(0,615,128,'#ffcd79',aiming?.59:.16+.06*Math.sin(r*2));
  }
  const loaded=mine&&state==='won';
  const highlight=help>t||hot(layout,state,api.pointer.x,api.pointer.y)||loaded&&hot(layout,'loaded',api.pointer.x,api.pointer.y);
  const hit=mine&&state==='answer'&&last.hit;
  const count=mine?Math.floor(done/batch)-Number(hit&&u<.51):0;
  const flight=hit&&u>=.51?(u-.51)/.71:-1;
  if(!high){
   bedrock(c,api,r,count,mine&&state==='free'||highlight);
   if(mine&&state!=='won'&&state!=='exit'){
    const effort=state==='answer'&&u<(last.hit?.51:.23)?last.index:done;
    fissure(c,count,(effort%batch)/batch);
   }
  }
  if(mine&&state==='answer'&&last.quick){
   const spark=1-clamp(Math.abs(u-(last.hit?.5:.23))/.24);
   const [x,y]=chip(Math.floor(last.index/batch));
   api.glow(x,y,102,'#ffffb3',spark*.85);star(c,x,y,39*spark,'#ffffed');
  }
  if(cleared&&restSince==null)restSince=api.saved?.done===total||api.saved?.practiceVictory||api.backtrack?t-4:t;
  colony(c,r,state,cleared?t-restSince:u,cleared,done,total,t);
  // Wait until the guardian has crossed the rails. The empty wagon only
  // enters along the near rail when the party starts working at the seam.
  if(state==='gone')return;
  if(!depart?.cargo&&(mine||api.backtrack&&boss)){
   if(deliverEmpty&&t<1.78&&!count&&flight<0){
    cartPose=quarryDrive(t);
    drawCart(c,api.art,cartPose,cartPose.dist);
   }else{
    mineCart(c,api,r,count,flight);
    cartPose=stationary();
   }
  }
  if(depart){leaving(c,r,u);return}
  if(cleared&&boss&&!api.backtrack&&restSince!=null&&t-restSince>=.42&&t-restSince<3.6)speech?.say('F02','mine');
  if(state==='won'&&boss){
   if(t-restSince>2&&gateWait&&(!api.audible?.()||!speech?.active||t-restSince>7)){next();return}
  }
  if(state==='won'&&mine)speech?.say('F02','finish');
  miners(c,r,state,u,last,done,batch,total,hero,walking,s.way,t,s.owner);
  if(state==='won'||state==='free')nudge(c,api,r,target(layout,loaded?'loaded':state),highlight);
  if(state==='free'&&boss&&!api.openBattle){
   const [x,y]=layout.targets.free;
   api.sprite('plaque',x,y-178,185,63);api.sprite('beetle',x-39,y-178,51,48);
   c.font='bold 27px Georgia';c.fillStyle='#ffedb3';c.textAlign='center';c.fillText('× '+total,x+27,y-169);
  }
 }
 if(boss&&!api.saved?.practiceVictory&&!api.backtrack&&api.saved?.done!==(api.quick?6:28))speech?.say('F02','start');
 if(mine&&!api.arriving&&api.saved?.done!==(api.quick?6:24))speech?.say('F02','mine');
 return {backdrop,draw,leave,cancelDoor,inspectSeal,
  canBack:(x,y)=>{const [cx,cy,w,h]=layout.back;return Math.abs(x-cx)<w&&Math.abs(y-cy)<h},
  onSeal:(x,y)=>{const [cx,cy,w,h]=plans.mine.seal;return !high&&Math.abs(x-cx)<w&&Math.abs(y-cy)<h},
  regroup,workTime,leader:()=>rows.filter(a=>!a.fox).sort((a,b)=>b.x-a.x)[0],
  spot:s=>target(layout,mine&&s==='won'?'loaded':s),
  click:(s,x,y)=>hot(layout,s,x,y)||mine&&s==='won'&&hot(layout,'loaded',x,y),
  chip:i=>chip(i),targets:layout.targets,debug:()=>({actors:rows,cartPose,depart:!!depart,reverse:!!depart?.reverse,inspect,claimed,showSeal:lastTime-inspect<2.6,restSince,regrouped})};
}
