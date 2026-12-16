import {turn,count,queuePath,along} from './dvojice.js';
import {initRubble,available,quarryTarget,quarryCamera} from './quarry.js';
import layout from './scenes.json';
import {shotPath} from '../../silverpond-passage-v4/shot-motion.js';
import {network,inscribe,webTarget,sockets,saveWeb,gateLearners,helpWeb,eraseWebAnswer} from './weave.js';
export {network} from './weave.js';
import {signalTask} from '../../silverpond-passage-v4/ulohy/navesti.js';
import {balance,balanceTarget,changeBalance,signalKey} from './signal.js';
import {question} from '../../silverpond-passage-v4/arithmetic.js';
import {clamp,step,mix,arc} from '../odpluti/voyage.js';

export const {width:W,height:H,rooms}=layout;
export const host=id=>layout.elements.find(a=>a.id===id);
export const zone=(s,id)=>s.room.zones.find(o=>o.id===id);
export const {hypot,abs,min,max,cos,sin,PI}=Math;
export {clamp,step,mix,arc};
const approach=(p,to,speed)=>p+clamp(to-p,-speed,speed);
export const fight=s=>['duel','hit','reply','victory'].includes(s.phase);
export const active=s=>s.phase==='trail'||s.phase==='walk';
export const sealed=s=>s.index===1&&s.round<3;
// A pair shares one ornament. The stone only moves after all three are lit.
export const gateSteps=s=>3*(s.learners?.length||1);
export const gateDone=s=>s.round>=3?gateSteps(s):s.round*(s.learners?.length||1)+(s.web?.index||0);
export const digging=s=>s.index===5;
export const cleared=s=>digging(s)||s.skipped||!!s.practiceVictory||s.done===s.total;
export const closeup=s=>['lock','partner','gear','lift'].includes(s.phase);
export const lamplight=s=>step(s.dusk,.34,.70);
export const illumination=s=>s.power*(s.light.manual||s.view===5?1:lamplight(s));
export const current=s=>question(s.limit,s.done,s.seed);
export const endPoint=s=>s.path.at(s.path.end);
export const slot=s=>sockets(s.web)[s.web.focus];
export const phase=(s,name)=>{s.phase=name;s.t=0;s.hover=null;s.idle=0};
export const project=(s,x,y)=>[(x-s.camera.x)*s.camera.z+W/2,(y-s.camera.y)*s.camera.z+H/2];
export const world=(s,x,y)=>[(x-W/2)/s.camera.z+s.camera.x,(y-H/2)/s.camera.z+s.camera.y];
export function enter(index,{saved={},limit=10,quick=false,peace=false,reduced=false,descending=false,looks=null,players,seed=Math.floor(Math.random()*2**31)}={}){
 const room=rooms[index],path=shotPath({point:([x,y])=>[x,y],scale:1},room.trail,{pace:3.72,lag:.225});
 const at=id=>{const a=room.zones.find(o=>o.id===id);return a?a.at==null?path.nearest(a.x,a.y):path.times[a.at]:Infinity};
 const total=quick?room.short:room.count;
 const round=index===1&&saved.lockVersion===2?clamp(saved.round||0,0,3):0;
 const settled=clamp(saved.done||0,0,total);
 const spawn=looks&&index!==5?max(at('start'),(index===0?3.72:3)*path.lag):at('start'),foe=at('foe'),station=index===1?at('operator'):Infinity;
 const practiceVictory=index<3&&!!saved.practiceVictory;
 // A return through the gorge reuses its victory. A preview that starts
 // there without a first visit can still traverse it without earning XP.
 const skipped=index<3&&!practiceVictory&&(descending||peace||saved.skipped===true)&&settled<total;
 const past=index>=3||skipped||settled===total||practiceVictory;
 const marks=descending&&index===3?2:saved.signalVersion===1?clamp(saved.marks||0,0,2):0;
 const stop=!past?foe-.41:index===3&&marks<2?at(marks?'second':'first'):index===5&&settled<total?at('rock'):round<3?min(station,path.end):path.end;
 const position=index===1&&saved.beforeDoor?clamp(path.times[5],spawn,stop):saved.position!=null?clamp(saved.position,0,index===5?min(at('rock'),stop):stop):spawn;
 const begin=index===0&&saved.position==null;
 const s={room,index,path,looks,seed:saved.seed??seed,quick,limit,peace,reduced,total,done:settled,skipped,round,
   time:0,t:0,idle:0,toast:-20,splash:-20,flash:-20,lastWave:-20,help:-20,err:-20,errIndex:-1,
   walkTime:0,practiceVictory,receipt:saved.receipt,marks,pick:!!saved.pick,phase:begin?'arrive':'trail',spawn,foe,station,p:position,dest:position,dir:1,intent:'',
   angle:round===3?1:0,stamp:index===0&&past&&!!saved.stamp,lit:!!saved.badge,badge:!!saved.badge,click:null,hover:null,drag:null,mark:null,attack:null,assist:false,
   camera:{x:W/2,y:H/2,z:1},light:{x:room.lights[0][0],y:room.lights[0][1],manual:false},
   color:1,dusk:room.dusk,power:.91,view:0,solo:'',facing:1,replay:false,fx:[]};
 // A completed slab has no pending web. Keep both seats on restore so
 // the review counter still says six personal webs after the last turn.
 if(index===1)s.learners=gateLearners(limit,looks,players);
 if(index===1&&round<3){
  const owner=looks&&saved.web?.index===1&&saved.web?.ownerId===s.learners[1].id?1:0;
  s.web=network(s.seed,round,limit,saved.web,s.learners,owner);
  if(past&&saved.closeup&&position>=station-.001)phase(s,'lock');
 }
 if(index===3&&!descending)s.flags=[0,1].map(i=>signalTask(i,s.seed,limit,looks,players));
 if(index===3&&marks<2&&saved.balance?.index===marks&&position>=stop-.001){s.balance=balance(marks,saved.balance,s.flags[marks]);phase(s,'weigh')}
 if(index===4&&s.pick)s.dir=-1;
 if(index===3){
  s.mapFound=!!saved.mapFound||!!marks||descending;s.seen=!!saved.seen&&!!saved.mapFound;
  if(saved.reading&&s.seen&&!descending)phase(s,'relief');
 }
 s.descending=descending;queuePath(s);
 if(descending){
  const top=along(s,path.end,-(count(s)-1)*path.lag);
  Object.assign(s,{descending:true,pick:true,lit:true,badge:true,dir:-1,p:top,dest:top});
 }
 if(index===5){
  s.excavation=saved.excavation;
  s.pick=s.lit=s.badge=true;initRubble(s,saved);
  if(settled<total&&saved.digging){
   s.camera=quarryCamera(1);phase(s,s.selected==null?'quarry':'mine');
  }
 }
 return s;
}
// A level may change in the preceding encounter. Bind both networks to
// one snapshot at first contact, before any choice or hint is visible.
export function prepareDoor(s){
 if(!s.playersAtDoor)return;
 s.puzzleProfiles=s.playersAtDoor().map(player=>({...player}));
 delete s.playersAtDoor;
 s.learners=gateLearners(s.limit,s.looks,s.puzzleProfiles);
 s.web=network(s.seed,s.round,s.limit,undefined,s.learners,0);
}
export function save(s){
 if(s.previewProgress)return s.previewProgress;
 const m={stamp:s.stamp,badge:s.badge,seed:s.seed,done:s.done,round:s.round,lit:s.lit,marks:s.marks,pick:s.pick,skipped:s.skipped&&!s.peace,
  signalVersion:1,lockVersion:2,seen:!!s.seen,closeup:closeup(s),digging:['quarry','mine','strike'].includes(s.phase)};
 if((s.index===1&&m.closeup||s.phase==='weigh')&&s.puzzleProfiles)m.puzzleProfiles=s.puzzleProfiles;
 if(s.index===3){m.mapFound=s.mapFound;m.reading=s.phase==='relief'}
 if(s.practiceVictory)m.practiceVictory=true;
 if(s.receipt)m.receipt=s.receipt;
 if(s.excavation)m.excavation=s.excavation;
 if(s.index===5){m.removed=s.removed.slice(s.quick?3:0);if(s.phase==='mine')m.selected=s.selected}
 if(s.phase==='weigh')m.balance={index:s.balance.index,set:s.balance.legacy?null:signalKey(s.balance),places:s.balance.places.slice()};
 // A reload during the animation must never take back a finished web.
 if(s.phase==='gear')m.round=s.round+1;
 else if(s.web&&s.round<3)m.web=saveWeb(s.nextWeb||s.web);
 if(s.phase!=='arrive')m.position=s.index===5?Math.min(s.p,s.path.times[zone(s,'rock').at]):s.p;
 return m;
}
export function destination(s){
 if(!cleared(s))return 'enemy';
 if(s.index===0&&!s.stamp&&s.p<s.path.times[zone(s,'sealStep').at]-.03)return 'stamp';
 if(sealed(s))return 'machine';
 if(s.index===2&&!s.lit)return 'fire';
 if(s.index===3&&!s.mapFound)return 'marker';
 if(s.index===3&&s.marks<2)return s.marks?'second':'first';
 if(s.index===4&&!s.pick)return 'miner';
 if(digging(s)&&!s.previewProgress&&s.done<s.total)return 'rock';
 return 'exit';
}
export function goal(s,kind=destination(s)){
 if(s.descending&&kind==='exit'&&s.index===2){const a=zone(s,'side');return [a.x,a.y-25]}
 if(s.descending&&kind==='exit')return s.path.at(.25).slice(0,2);
 if(kind==='enemy'){const a=zone(s,'foe');return [a.x,a.y-a.height*.61]}
 if(kind==='stamp'){const a=host('stamp');return [a.x,a.y-.5*a.width]}
 if(kind==='map'){const a=host('fragment');return [a.x,a.y]}
 if(kind==='machine'){const a=host('portal');return [a.x,a.y-111]}
 if(kind==='miner'){const a=zone(s,kind);return [a.x,a.y-32]}
 if(kind==='fire')return [host('ash').x,host('ash').y-24];
 const a=zone(s,kind);return [a.x,a.y];
}
export function cueSpot(s){
 const type=destination(s),[x,y]=goal(s,type);
 return [x,max(42,y-(type==='machine'?155:type==='exit'?28:type==='miner'?61:80))];
}
export function engage(s,kind,coords){
 if(!active(s))return;
 const [x,y]=coords||goal(s);
 let dest=kind==='exit'?(s.index===4?0:s.path.end):kind==='machine'?s.station:
  kind==='stamp'?s.path.times[zone(s,'sealStep').at]:
  kind==='fire'?s.path.nearest(zone(s,'cinders').x,zone(s,'cinders').y):kind==='enemy'?s.foe-.41:s.path.nearest(x,y);
 if(s.descending){
  const spot=s.index===2?s.path.nearest(264,663):0;
  if(kind==='exit'||dest<=spot+.25){kind='exit';dest=spot}
 }else if(!cleared(s)&&dest>=s.foe-.42){kind='enemy';dest=s.foe-.41}
 else if(sealed(s)&&dest>=s.station){kind='machine';dest=s.station}
 else if(s.index===2&&!s.lit&&dest>=s.path.nearest(999,661)){kind='fire';dest=s.path.nearest(zone(s,'cinders').x,zone(s,'cinders').y)}
 else if(s.index>=3){
  const next=destination(s),a=zone(s,next);
  const stop=next==='miner'?s.path.end:next==='exit'?(s.index===4?s.spawn:s.path.end):a.at==null?s.path.nearest(a.x,a.y):s.path.times[a.at];
  if(kind===next||kind==='exit'||(s.index===4&&s.pick?dest<.38:dest>=stop-.065)){kind=next;dest=stop}
 }else if(kind==='ground'&&dest>=s.path.end-.065)kind='exit';
 const edge=s.index===4?s.spawn:s.descending?0:s.looks?min(s.spawn,3*s.path.lag):.20;
 s.mapFocus=false;s.dest=clamp(dest,edge,s.path.end);
 if(kind==='ground'&&abs(s.dest-s.p)<.025){
  // A tap on one's own feet must not flicker between battle and travel poses.
  s.dest=s.p;s.mark=null;s.intent='';
  if(s.phase==='walk'){phase(s,'trail');s.fx.push('save')}
  return;
 }
 s.intent=kind;s.mark=kind==='ground'?s.path.at(s.dest):null;
 phase(s,'walk');
}
export function target(s,x,y,tolerance=1){
 const dist=(a,b)=>hypot(a-x,b-y);
 if(s.phase==='weigh')return balanceTarget(s,x,y);
 if(s.phase==='quarry')return quarryTarget(s,x,y,tolerance);
 if(s.phase==='mine'){
  [x,y]=project(s,x,y);x-=host('workBoard').x-host('battle').x;
 }
 if(s.phase==='trade')return 'listen';
 if(s.phase==='duel'||s.phase==='mine'){
  const i=[492,640,788].findIndex(x0=>abs(x-x0*W/1280)<min(77,71*tolerance)&&abs(y-259*W/1280)<46*tolerance);
  return i>=0?'n'+i:null;
 }
 if(s.phase==='lock'){
  const door=host('slab');
  if(abs(x-door.x)<door.width/2&&y>266&&y<door.y)return 'listenDoor';
  return webTarget(s.web,x,y,tolerance)
 }
 if(!active(s))return null;
 const kind=destination(s);
 if(s.index===2&&!s.descending){
  const post=host('post');
  if(abs(x-post.x)<post.width*.56&&y>=post.y-post.width-9&&y<post.y+6)return 'sign';
 }
 if(s.index===3&&s.mapFound&&!s.descending&&dist(...goal(s,'map'))<min(60,47*tolerance))return 'map';
 // The forest marker sits off the path. Its hit area must not eat the steps
 // or the exit, even with an enlarged touch tolerance or after walking by.
 if(s.index===0&&cleared(s)){
  if(!s.stamp&&(dist(...goal(s,'stamp'))<min(55,43*tolerance)
    ||kind==='stamp'&&dist(...cueSpot(s))<min(50,40*tolerance)))return 'stamp';
  if(dist(...goal(s,'exit'))<min(65,53*tolerance))return 'exit';
 }else if(dist(...goal(s))<70*tolerance||dist(...cueSpot(s))<47*tolerance)return kind;
 if(s.index===1&&cleared(s)&&abs(x-host('portal').x)<128&&y>host('portal').y-284&&y<host('portal').y+26)return kind;
 if(s.index===4&&!s.pick&&x>820&&x<1120&&y>185&&y<574)return kind;
 if(s.index===5&&x>88&&x<337&&y>365&&y<626)return kind;
 if(s.index===2&&cleared(s)&&!s.lit&&dist(...s.room.lights[0])<117*tolerance)return 'fire';
 if(s.index===2&&s.descending&&x<390&&y>379&&y<675)return 'exit';
 if(s.index===0&&x<285&&y>515)return 'wave';
 if(s.index===2&&!s.descending&&x<365&&y>416&&y<662)return 'tracks';
 if(s.index===0&&abs(x-717)<48&&y>245&&y<511)return 'spray';
 const t=s.path.nearest(x,y),[px,py]=s.path.at(t);
 if(dist(px,py)<max(92,64*tolerance))return 'ground';
 return null;
}
// Skip only the active study. The reload checkpoint remains the last
// genuine attempt, including the other player's board and partial input.
export function previewLabel(s){
 if(!cleared(s)||s.descending||s.previewProgress)return '';
 if(sealed(s)&&['lock','partner','gear','zoom'].includes(s.phase))return 'Přeskočit úlohu';
 if(s.index===3&&s.marks<2&&['weigh','signal'].includes(s.phase))return 'Přeskočit úlohu';
 if(digging(s)&&s.done<s.total&&['approach','quarry','mine','strike'].includes(s.phase))return 'Přeskočit těžbu';
 return '';
}
export function skipPreview(s){
 if(!previewLabel(s))return;
 s.previewProgress=save(s);
 s.attack=s.drag=s.mark=null;s.err=s.help=-20;s.dest=s.p;
 if(s.index===1){
  s.round=3;s.angle=1;s.nextWeb=null;
  phase(s,'lift');s.fx.push('rumble');
 }else if(s.index===3){
  s.marks=2;s.balance=null;s.flash=s.time;
  phase(s,'trail');s.fx.push('flag','say:answer');
 }else{
  s.removed=[0,1,2,3,4,5];s.selected=undefined;
  s.camera=quarryCamera(0);s.flash=s.time;phase(s,'trail');
  s.fx.push('chip','say:finish');
 }
}
export function skip(s){
 if(cleared(s)||!['arrive','walk','trail','duel','hit','reply','challenge'].includes(s.phase))return;

 s.skipped=true;s.attack=null;s.err=-20;s.mark=null;
 if(s.phase==='arrive')return;
 s.dest=s.p;phase(s,'trail');s.fx.push('skip','save');
}
export function press(s,k,x,y){
 if(s.phase==='relief'){proceed(s);return}
 if(s.phase==='arrive'){s.t=4;return}
 if(s.phase==='summit'){s.fx.push('advance');return}
 if(!k)return;
 if(s.phase==='trade'){proceed(s);return}
 if(s.phase==='quarry'){
  const picked=available(s).find(z=>k==='chunk'+z.id);
  if(picked){s.selected=picked.id;s.help=s.err=-20;phase(s,'mine');s.fx.push('tap','save')}
  else s.help=s.time;
  return;
 }
 if(s.phase==='weigh'){
  if(changeBalance(s,k)){
   s.marks++;s.flash=s.time;phase(s,'signal');s.fx.push('flag');
   if(s.marks===2)s.fx.push('say:answer');
  }
  return;
 }
 if(k==='wave'){s.lastWave=s.time;s.fx.push('wave');if(!cleared(s))s.fx.push('say:start');return}
 if(k==='map'&&s.mapFound&&active(s)){
  s.dest=s.p;s.mark=null;s.seen=true;phase(s,'relief');s.fx.push('save','stopSpeech','say:map');return
 }
 if(k==='sign'){s.postTime=s.time;s.fx.push('say:sign');return}
 if(k==='tracks'){s.fx.push('say:start');return}
 if(k==='spray'){s.splash=s.time;s.fx.push('wave');return}
 if(active(s)){engage(s,k,[x,y]);return}
 if(s.phase==='lock'&&k==='listenDoor'){s.fx.push('storyDoor');return}
 if(s.phase==='lock'&&s.web.p.unknowns.includes(k)){
  s.web.focus=k;s.idle=0;s.help=-20;s.fx.push('tap');
  if(eraseWebAnswer(s.web,k)){s.err=-20;s.fx.push('save')}
  return;
 }
 if(!/^n\d+$/.test(k)||s.time-s.err<.41)return;
 const i=+k.slice(1);
 s.idle=0;s.help=s.err=-20;
 if(s.phase==='lock'){
  const result=inscribe(s.web,i);
  if(!result)return;
  if(result.complete)s.study?.answer(result.correct);
  if(result.correct&&s.web.index+1<s.learners.length){
   s.nextWeb=network(s.seed,s.round,s.limit,undefined,s.learners,s.web.index+1);
   phase(s,'partner');s.fx.push('win','save');
  }else if(result.correct){phase(s,'gear');s.fx.push('gear','save')}
  else if(result.complete){s.err=s.time;s.fx.push('error','save')}
  else s.fx.push('tap','save');
 }else if(s.phase==='duel'||s.phase==='mine'){
  const q=current(s);
  if(q.values[i]!==q.result){s.errIndex=i;s.err=s.time;s.help=s.time;s.fx.push('error');return}
  const batch=s.quick?1:2;
  s.attack={q,...turn(s),charge:(s.done+1)%batch===0||s.done+1===s.total};
  if(digging(s))s.removed.push(s.selected);
  s.done++;phase(s,digging(s)?'strike':'hit');s.fx.push('tap','save');
 }
}
export function proceed(s){
 if(s.phase==='relief'){
  s.mapFocus=false;phase(s,'trail');s.fx.push('save');return;
 }
 if(!cleared(s)){skip(s);return}
 if(s.phase==='arrive'){s.t=4;return}
 if(s.phase==='summit'){s.fx.push('advance');return}
 if(s.phase==='trade'){s.fx.push('stopSpeech');trade(s,s.line+1);return}
 if(s.phase==='lock'){helpWeb(s.web);s.fx.push('save')}
 if(['quarry','weigh','lock','mine'].includes(s.phase)){s.help=s.time;return}
 if(active(s)&&s.mapFocus){press(s,'map');return}
 if(active(s))engage(s,destination(s));
}
function trade(s,line){
 if(line>=6){
  s.pick=true;s.flash=s.time;s.dir=-1;phase(s,'trail');s.fx.push('save');return;
 }
 phase(s,'trade');s.line=line;s.voicePending=false;
 s.fx.push('line:'+line);
 if(line===1)s.fx.push('snap');
 if(line===5)s.fx.push('order');
}
export function stepRoute(s,dt){
 s.t+=dt;s.time+=dt;s.idle+=dt;
 const rate=s.reduced?3:1,u=s.t*rate,p=s.phase;
 const crossed=at=>u>=at&&u-dt*rate<at;
 if(p==='sniffMap'){
  const k=s.reduced?0:step(u,0,.62)*(1-step(u,2.7,3.8));
  s.camera={x:W/2-172*k,y:H/2+162*k,z:1+.64*k};
  if(crossed(.58)||crossed(1.14))s.fx.push('sniff');
  if(crossed(1.43)||crossed(1.87))s.fx.push('scratch');
  if(crossed(2.07))s.fx.push('token');
  if(u>=3.8){s.camera={x:W/2,y:H/2,z:1};s.mapFound=true;s.mapFocus=true;phase(s,'trail');s.fx.push('save')}
 }
 if(p==='kindle'){
  const zoom=s.reduced?0:step(u,0,.8)*(1-step(u,5.25,6.45));
  s.camera={x:W/2+270*zoom,y:H/2+160*zoom,z:1+.83*zoom};
  if(crossed(.55)||crossed(1.37))s.fx.push('sniff');
  if(crossed(1.5))s.fx.push('say:scratch');
  if(crossed(1.97)||crossed(2.36)||crossed(2.75))s.fx.push('scratch');
  if(crossed(2.96)){s.fx.push('token','say:fire');s.flash=s.time}
  if(crossed(5.18)){s.badge=s.lit=true;s.fx.push('save')}
 }
 if(p==='gear'&&s.round===2&&crossed(.75)&&!s.reduced)s.fx.push('rumble');
 if(p==='gear'&&s.round===2&&crossed(1.65))s.fx.push('land');
 if(p==='entering'){
  s.walkTime+=dt*rate;
  if(u>=(s.looks?.87:.39)&&(!s.voicePending||s.t>7)){phase(s,'summit');s.fx.push('advance')}
 }
 if(p==='strike'&&crossed(.42))s.fx.push('chip');
 if(p==='approach'){
  s.camera=quarryCamera(step(u,0,.52));
  if(u>=.52){phase(s,'quarry');s.fx.push('save')}
 }
 if(p==='strike'&&s.done===s.total)s.camera=quarryCamera(1-step(u,.88,1.43));
 if(p==='reply'&&crossed(.28))s.fx.push('block');
 if(p==='hit'&&s.attack.charge){
  if(crossed(.31))s.fx.push('swing');
  if(crossed(.51))s.fx.push('hit');
 }
 // Disembarking, including a tap that shortens the landing, introduces the ferryman.
 if(p==='arrive'&&!s.greeted&&u>=1.38){
  s.greeted=true;s.lastWave=s.time;s.fx.push('say:start');
 }
 if(p==='arrive'&&u>=3.65){phase(s,'trail');s.fx.push('save')}
 if(p==='walk'){
  const delta=s.dest-s.p;
  const pace=s.descending?2.3:1;
  s.p=approach(s.p,s.dest,dt*(s.reduced?3:1)*pace);s.walkTime+=dt*pace;
  if(abs(delta)>.001)s.dir=Math.sign(delta);
   if(s.index===2&&s.descending&&s.p<s.path.nearest(1000,655)&&!s.turned){s.turned=true;s.fx.push('say:turn')}
  if(abs(s.dest-s.p)<.001){
   s.mark=null;
   const act=s.intent;
   if(act==='enemy'){phase(s,'challenge');s.dir=1;s.fx.push('call')}
   else if(act==='stamp'&&cleared(s)&&!s.stamp){s.dir=1;s.stamp=true;s.flash=s.time;phase(s,'trail');s.fx.push('stopSpeech','token','say:clear')}
   else if(act==='machine'){prepareDoor(s);phase(s,'zoom');s.dir=1;s.fx.push('say:door')}
   else if(act==='fire'){s.dir=-1;phase(s,'kindle')}
   else if(act==='marker'){s.dir=1;phase(s,'sniffMap')}
   else if(act==='first'||act==='second'){
    s.balance=balance(s.marks,null,s.flags[s.marks]);phase(s,'weigh');
   }else if(act==='miner')trade(s,0);
   else if(act==='rock'){phase(s,'approach');s.dir=-1}
   else if(act==='exit'&&s.index===1&&s.room.steps)phase(s,'lift');
   else if(act==='exit'&&s.index===5)phase(s,'entering');
   else if(act==='exit'){phase(s,'summit');s.fx.push(s.index===2&&!s.descending?'win':'advance')}
   else phase(s,'trail');
   s.fx.push('save');
  }
 }
 if(p==='signal'&&u>1.5){s.balance=null;phase(s,'trail')}
 // Let the voice finish each shot. A muted walkthrough keeps its own visual beat.
 if(p==='trade'&&((!s.voicePending&&s.t>[1.7,2.7,2.5,2.7,1.3,3.2][s.line])||s.t>9))trade(s,s.line+1);
 if(p==='strike'&&u>(s.done===s.total?1.43:.95)){
  s.selected=undefined;
  if(s.done>=s.total){phase(s,'trail');s.flash=s.time;s.fx.push('win','save','say:finish')}
  else phase(s,'quarry');
 }
 if(p==='challenge'&&u>.58){phase(s,'duel');s.err=-20;s.help=-20}
 if(p==='hit'&&u>(s.attack.charge?1.14:.36)){
  if(s.done===s.total){phase(s,'victory');s.fx.push('win')}
  else if(s.attack.charge&&s.done%4===0)phase(s,'reply');
  else phase(s,'duel');
 }
 if(p==='reply'&&u>.68)phase(s,'duel');
 if(p==='victory'&&u>1.36){phase(s,'trail');s.flash=s.time;s.fx.push('save')}
 if(p==='zoom'&&u>.53){phase(s,'lock');s.fx.push('save')}
 if(p==='lock'&&s.idle>8&&s.idle-dt<=8&&!s.web.round.owners[s.web.ownerId].assisted){helpWeb(s.web);s.fx.push('save')}
 if(p==='gear'&&s.round===2)s.angle=step(u,.75,1.65);
 if(p==='partner'&&u>.93){s.web=s.nextWeb;s.nextWeb=null;phase(s,'lock');s.fx.push('save')}
 if(p==='gear'){
  if(u>(s.round===2?1.98:1.55)){
   s.round++;s.fx.push('save');
   if(s.round<3){s.web=network(s.seed,s.round,s.limit,undefined,s.learners);phase(s,'lock')}
   else {phase(s,'lift');s.fx.push('win');s.flash=s.time}
  }
 }
 if(p==='lift'&&u>(s.looks?2.54:2.45)){phase(s,'summit');s.fx.push('save','advance')}
 if(p==='kindle'&&u>6.48){s.camera={x:W/2,y:H/2,z:1};s.badge=s.lit=true;s.fx.push('save');engageAfterLight(s)}
 if(!s.light.manual){
  let [x,y]=s.path.at(s.p);
  if(fight(s)){x=565;y=521}
  if(closeup(s)){x=273;y=303}
  const m=s.reduced?0:s.time;
  s.light.x=approach(s.light.x,x+55+sin(m*1.6)*73,dt*720);
  s.light.y=approach(s.light.y,y-83+cos(m*.97)*32,dt*650);
 }
}
function engageAfterLight(s){phase(s,'trail');engage(s,'exit')}
