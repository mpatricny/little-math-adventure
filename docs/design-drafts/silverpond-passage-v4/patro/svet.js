import {paintBattleGallery} from './bojiste.js';
import {nestArrival,crystalEcho} from './hnizdo.js';
import {particles} from './jiskry.js';
import {drawLoad,loadLimit} from './naklad.js';
import {tripHost} from '../pribeh/zaznam.js';
import {railway,loadCart,dispatchPlan} from './preklad.js';
import {gallery,workerAdit} from './zaval.js';
import {guide,followGuide} from './vedouci.js';
import {bellLink,followBell} from './ochoz.js';
import {guildImages,schoolPress,schoolView} from './cech.js';
// A fixed, walkable room survives every line of dialogue. Only the child's
// action opens a close-up. When it ends we return to the same floor and exits.
import layout from './scenes.json' with {type:'json'};
import {clamp,ease,mix} from './atelier.js';
import {beginTrip,background,complete,paths,continueTrip} from './pruchod.js';
import {liftImages,station,ride,bug,balance,floorOrder,landingX,stationAt,stationTarget} from './sachta.js';
import {liftTask,answerFor} from './program.js';
import {bridgeSeconds,causeway,openingBox,pupX,flight,cling,echoes,tracedMap,colony,vein,followLight} from './stopa.js';
import {marketImages,counterOpen,counterPress,drawCounter} from './pult.js';
import {fitting,attach,vent} from './vazby.js';
import {mob,enemyScene,mobTarget,lowerEncounters} from './zvirata.js';
import {surveyShot,surveyProps,surveyGoods,surveyDuration,surveyPress} from './predkove.js';

import {returnTrail,onBend,byBoat,boardingX,outdoors,homeFilm,lastTask,homePictures} from './vyprava.js';
import {deepProps,deepGoods,freight,freightPath,waitingX} from './hlubina.js';
import {deepPress,deepMoment} from './srdce.js';
const {rooms,events}=window.scenario;

const names={
 'R01-domu':'Nová objednávka',Z00:'Zyxova loď',
 D05:'Splaz',D06:'Houby',DX:'Ulita',D07:'Páka',D08:'Ruce','K05-domu':'Zvon','K00-domu':'Zásilka',
 N01:'Reliéf předků',N02:'Schody',N03:'Miska',NX:'Police',N04:'Čočka',N05:'Archiv',N06:'Dalekohled',
 G00:'Pečetě',D00:'Mapa',D01:'Stupně',D02:'Řetěz',D03:'Most',D04:'Vozík',
 K05:'Brum',P00:'Zvon','P04-obhlidka':'Brzda','P03-obhlidka':'Zlomená kolej',
 P01:'Zával',P02:'Jeřáb',P03:'Vozík',P04:'Brzda',P05:'Zavalená štola',P06:'Netopýři',BX:'Královna',
 K01:'Kovadlina',K02:'Zbrojnice',K03:'Tlapka',K06:'Brus',M01:'Měď',M02:'Pumpa',
 M03:'Měchy',MX:'Zámek',M04:'Strážce',M05:'Raznice',MA:'Ventil',M06:'Kotel'
};
// Spoken scenes and visual clues. A single physical object can trigger
// several short shots. Their pacing never depends on audio permission.
const findings={
 'R01-domu':['R01-domu'],Z00:['stroj-na-konci'],
 D07:['plosina-volna'],D08:['kamen-na-dlani'],'K05-domu':['bell'],'K00-domu':['exportCart'],
 N03:['hlidka-vchod'],D00:['prah-vyhlidka'],D02:['schody-pasovec'],
 N00:['spodni-prasklina'],K02:['token'],K03:['K03'],P00:[],
 'P04-obhlidka':['kolo-prazdne'],'P03-obhlidka':['zlom','sablona']
};
const endings={
 D05:['splaz-volny'],D06:['jezero-hub'],DX:['ulita-poklad'],
 N01:['relief-volny'],N02:['schody-cele'],NX:['sklad-mericu'],N04:['lavice-cocka'],N05:['pad-lodi','ulomeny-krystal','vyhybka','skryte-zasilky','zablesk-brouku','ruka','archiv-sklo'],N06:['uzel-svit'],
 G00:['brana-chodba'],D01:['remesla-nahore'],D03:['most-cely'],D04:['konec-koleji'],
 K01:['newPick'],'K01-spojky':['spojky'],P02:['boxOpen','bat'],
 P04:['kolo-drzi'],P05:[],P06:['matka'],BX:['prop:lastGem','kralovna-po'],
 M01:['med-nalez'],M02:['pumpa-proud','terasa-proud','lamp'],M03:['odstavene'],MX:['truhla-po'],
 M04:['pec-po'],M05:['dlane-pomoc','dlane-zvrat','tip'],MA:['para-domu'],M06:['topime','terasa-tepla','runeHammer'],K06:['starPick']
};
const tokens=new Set(['starPick','tip','newPick','token','lamp','runeHammer']);
const props={
 N00:['runeHammer'],K03:guildImages,K00:['sage','token','terasa-vyhen','terasa-proud','terasa-kabina'],K01:['smithWoman','token'],K02:['armorer','token','scarab'],K05:['brum-list','horn'],P00:['serviceWheel','lamp','prop:brum'],
 P01:['greenRock','pulley','bell','P01Fight','deepCreatures'],P02:['kolej-praskla','kolej-spojena','bat','pad','boxShut','boxOpen','most-sestaven','old-cog'],P03:['kolej-praskla','kolej-spojena','newFreight','P03Fight','guards','coupler','horn','pad','freightRail','preklad-po','smithWoman'],P04:['brum-list','pad','serviceWheel','blueWorker','zlom','lamp'],
 P05:['worker','bat','deepCreatures','P05Fight'],P06:['bat','relief'],PX:['worker','hiveWall','guideBeetle0','guideBeetle2','guideBeetle3'],BX:['worker','queenWorker','hiveCircle','BXFight','nestBattle','cageMark','sage'],M00:['engineer','merchant'],M01:['gasket','band'],
 M02:['lamp'],M03:['band','lamp'],M04:['tip'],M05:['tip'],MA:['redValve'],M06:['runeHammer','slag','topime'],MX:['ingot'],K06:['tip','ingot']
};
export function worldImages(e){
 const r=layout.rooms[e.area];
 return [...(['P01','P02','P03'].includes(e.area)?['cartBody','greenRock','pad',...(e.area==='P03'?['pin']:[])]:[]),r.plate,r.repaired,'bat','batWing',...homePictures(e),...deepGoods[e.area]||[],...deepGoods[e.id]&&e.id!==e.area?deepGoods[e.id]:[],...marketImages(e),...surveyGoods(e),...props[e.area]||[],...endings[e.id]||[],...findings[e.id]||[],
  ...(layout.stations[e.area]||e.area==='N00'?liftImages:[]),
  ...('PX P06 P05 P04'.split(' ') .includes(e.area)?['worker','queenWorker']:[])].filter(Boolean)
}
const ground=(g,x)=>g.builder.y(x);
function limits(s,g,solo=false){
 const r=g.builder.room;
 const n=solo||!s.pair?40:109;
 // No crossing the broken bridge, walking inside a rubble pile, or walking
 // over the far handrail of the terrace.
 const stop=r.limit??({P02:418,P01:813,P05:819,M01:796})[s.e.area];
 const high=stop&&!s.trip.flags.has(s.e.area)&&!bridgeDone(s)?stop:r.path.at(-1)[0];
 return [r.path[0][0]+n,Math.min(high,loadLimit(s,g,solo))-n]
}
const mode=(s,name)=>{s.world.mode=name;s.world.since=s.t};
const unlocked=s=>s.trip.flags.has(s.id);
// The deck survives a retreat or reload. The pup and jaws join the party
// only after the encounter, or after the author's explicit test skip.
const bridgeDone=s=>s.id==='P02'&&s.trip.bridgeBuilt&&!unlocked(s);
const offsets=s=>s.pair?layout.landing.pair:layout.landing.solo;
function available(s){
 if(s.id==='K00'&&tripHost()&&!tripHost().town){s.world.out=[];s.world.hasWork=false;return}
 s.world.out=paths(s.trip,s.e,events,rooms);
 const town=tripHost()?.town;
 if(town)s.world.out=s.world.out.filter(exit=>town.allows(exit.id));
 s.world.hasWork=!unlocked(s)&&!bridgeDone(s)&&(!!s.task||!!fitting(s.id)||!!findings[s.id]||s.id==='K05');
}
const workPoint=(s,pos)=>s.id==='P00-zvon'?(s.pair?228:252):pos;
function newDestination(s,g,x,key='',to=null){
 const w=s.world;
 s.keys.clear();s.advice=false;
 w.target=clamp(x,...limits(s,g));
 if(w.split)for(const [i,p]of w.split.entries())p.dest=w.target+(s.pair?(i?65:-68):0);
 w.action=key;w.exit=to;
 mode(s,'move');
}
function stairStart(s,route){
 if(!route)return;
 const x=route[0][0],side=Math.sign(route.at(-1)[0]-x)||1;
 return x-(s.pair?109:46)*side;
}
export function enterRoom(s,g,onExit){
 s.trip??=beginTrip(s.e,events);
 if(s.id==='P04-zapojeni'&&g.builder.room.escort){
  const room=g.builder.room;
  g.builder.room={...room,way:{...room.way,P00:room.escort}};
 }
 const area=s.e.area,r=g.builder.room,at=stationAt(g,area);
 const entry=r.doors[s.trip.from]||at?.car||[area==='N00'?320:150,556,168,250];
 const fromLift=!!(at&&!r.doors[s.trip.from]&&stationAt(g,s.trip.from));

 const stairs=r.way?.[s.trip.from];
 // The lip can be in the middle of the screen. Send the traveller
 // furthest from that lip down first so the others never overtake a fox.
 const dir=stairs?Math.sign(stairs[0][0]-entry[0])||1:entry[0]>735?-1:1;
 const start=clamp(stairStart(s,r.way?.[s.trip.from])??(s.id==='P02'&&!unlocked(s)?r.work[4]:entry[0]+dir*(s.pair?210:130)),...limits(s,g));
 const history=unlocked(s);
 s.world={mode:'enter',since:s.t,entry,dir,center:start,target:start,fromLift,history,onExit};
 if(history||!s.task&&!fitting(s.id)&&!findings[s.id]&&s.id!=='K05')complete(s.trip,s.e);
 s.world.plate=background(s.e,s.trip.flags);
 if(fromLift&&s.trip.landed){
  s.world.center=s.world.target=s.trip.landed;
  s.trip.landed=null;mode(s,'room')
 }
 available(s);
 if(s.id==='BX'&&history&&s.trip.ritualResult?.visit===s.id){
  s.world.center=s.world.target=r.work[4];s.world.dir=1;s.finish();return
 }
 if(s.recovered&&s.world.hasWork){
  const w=s.world;
  w.center=w.target=clamp(workPoint(s,workOf(s,g)[4]),...limits(s,g));w.dir=1;
  if(s.id==='P00-zvon')s.boarding=partyOnFloor(s,g,w.center).map(a=>({...a,moving:false}));
  mode(s,'task');
  if(s.id==='P02')s.workTeam=partyOnFloor(s,g,w.center);
  Object.assign(s,s.recovered);s.recovered=null;
  return
 }
 if(s.id==='P03-obhlidka'&&!history&&s.trip.cartReady){
  s.world.center=s.world.target=r.work[4];s.world.dir=1;
  if(s.trip.incomingPlan)sceneDetail(s,findings[s.id]);else mode(s,'pipe')
 }

 if(byBoat(area,s.trip.from)){
  s.world.center=s.world.target=boardingX(area,s.pair);s.world.arrivedFerry=true;
  mode(s,'mooring')
 }
 if(freightPath(area,s.trip.from)&&s.trip.flags.has('D07')){
  s.world.center=s.world.target=waitingX(area);
  mode(s,'unloading')
 }
 if(s.id==='DX'&&history&&s.trip.kit?.fossilOwner==null){
  s.world.center=s.world.target=r.work[4];sceneDetail(s,endings.DX)
 }
 if(s.id==='NX'&&history&&s.trip.kit?.shieldOwner==null){
  // Reopening the settings between the last bolt and the hand-off must not
  // leave a completed, empty store. Resume the hand-off without new sums.
  s.world.center=s.world.target=r.work[4];sceneDetail(s,endings.NX);
 }
}
// The guild hall itself is K03. Its catacombs are nested in that same
// scene. On closing the desk, leave by the door we came in through.
export function openGuildHall(s){
 if(s.id!=='K03'||!s.boards)return false;
 const w=s.world;
 complete(s.trip,s.e);
 available(s);
 const exit=w.out.find(o=>o.to===s.trip.from)??w.out.find(o=>o.to==='K00')??w.out[0];
 if(!exit)throw Error('Chybí východ z cechu');
 w.exit=exit;
 mode(s,'hall');
 s.remember?.();
 s.boards.visit('guild',()=>depart(s));return true;
}
function depart(s){
 if(s.world.exited)return;
 s.world.exited=true;
 const {exit,onExit}=s.world;
 continueTrip(s.trip,s.e,exit);
 onExit(exit.id)
}
function faceRoom(s){
 const w=s.world;
 // A reload between the last answer and the end of the two shots should
 // replay the discovery, without replaying the ritual or crediting it twice.
 const discovery=s.id==='BX'&&w.mode==='shot'&&s.trip.ritualResult?.visit===s.id;
 if(discovery)delete s.trip.ritualResult;
 w.plate=background(s.e,s.trip.flags);
 w.action='';w.split=null;w.exit=null;
 available(s);
 mode(s,'room');
 if(discovery)s.remember?.();
}
function sceneDetail(s,images){
 const w=s.world;
 w.frames=images||[];w.picture=-1;
 if(!w.frames.length)faceRoom(s);
 else mode(s,'shot');
}
export function completeRoom(s,g){
 const w=s.world;
 if(!w||w.finished)return;
 w.finished=true;
 if(s.id==='P02'&&s.boards)s.trip.bridgeBuilt=true;
 else complete(s.trip,s.e);
 if(s.id==='D04')w.landing=layout.stations.D04;
 // The final passenger has already stepped off the cart by Brum.
 // Do not return to the bottom platform for a second walk up the track.
 if(s.id==='P03'){
  w.exit=paths(s.trip,s.e,events,rooms).find(x=>x.to==='P04');
  if(w.exit){depart(s);return}
 }
 if(s.id==='P00-zvon'){
  rememberWeight(s.trip,'M00',s);
  s.trip.landed=layout.landing.center;
  w.exit=paths(s.trip,s.e,events,rooms).find(x=>x.to==='M00');
  depart(s);return
 }
 w.plate=background(s.e,s.trip.flags);
 if(s.id==='P02'){
  mode(s,'bridge');w.before=w.center;w.target=g.getAsset('cartBody')?(s.pair?737:801):(s.pair?885:945);w.dir=1;
  return
 }
 sceneDetail(s,endings[s.id])
}
function settlePup(s){
 const waiting=bridgeDone(s);
 const finish=()=>{
  if(waiting){complete(s.trip,s.e);delete s.trip.bridgeBuilt;s.fx('kridla')}
  faceRoom(s);
 };
 if(waiting&&s.boards){
  faceRoom(s);
  s.boards.guard(finish,()=>faceRoom(s),true);
 }else finish();
}
function rememberWeight(trip,stop,load){
 (trip.weights??={})[stop]=load.value.map(i=>load.r.weights[i]);
}
function lift(s,g){
 const w=s.world,target=w.exit.to;
 const stop=target==='N00'||s.e.area==='N00'?'N00':'M00';
 w.start=partyOnFloor(s,g,w.center).map(person=>({...person,moving:false}));
 s.arrivalFx=false;
 if(!s.trip.weights?.[stop]){
  const task=liftTask(s.options,stop==='N00');
  const r=task.rounds[0];
  if(target==='N00'&&!s.trip.seen.has('N00')){
   w.load={...balance.initial(),trip:s.trip,origin:s.e.area,plate:w.plate,t:s.t,task,r,round:0,
    boarding:w.start,pair:s.pair,fx:s.fx,fail:s.fail,speak(){},error:false,errorAt:-100};
   mode(s,'weigh');return;
  }
  // Direct entries from the book may begin beyond the first working lift.
  rememberWeight(s.trip,stop,{value:answerFor(task,0),r});
 }
 w.weights=s.trip.weights[stop];
 s.fx('zvon');mode(s,'ride');
}
function resolve(s,g){
 const w=s.world;
 if(w.action==='rail'){
  s.trip.sawRail=true;s.fx('retez',.16);w.dir=-1;mode(s,'rail');return
 }
 if(w.action==='brum'){
  w.dir=1;s.requestBrum();faceRoom(s);return
 }
 if(w.action==='exchange'&&s.boards){
  if(s.boards.canOffer())s.boards.trade(()=>faceRoom(s));else faceRoom(s);
  return
 }
 if(w.action==='market'&&s.boards){s.boards.visit('shop',()=>faceRoom(s));return}
 if(w.action==='calm'&&s.boards&&s.id==='P02'){
  settlePup(s);return
 }
 if(w.action==='market'||w.action==='calm'){s.keys.clear();w.dir=1;w.home=partyOnFloor(s,g,w.center);counterOpen(s,w.action==='calm');return}
 if(w.action==='guild'){
  s.keys.clear();
  if(s.boards)s.boards.visit('guild',()=>faceRoom(s));
  else mode(s,'guild');
  return
 }
 if(w.action==='pythia'){s.advice=true;s.ask();mode(s,'room');return}
 if(w.action==='work'){
  // Once per visit, including when a player skips combat in the preview.
  // A cancelled combat never advances the room or claims the find.
  if(s.boards?.guard(()=>resolve(s,g),()=>faceRoom(s)))return;
  if(s.boards&&['BX','P06'].includes(s.id)){
   s.boards.visit('ritual',r=>{
    if(r.outcome==='finished'||r.outcome==='skipped')s.finish();
    else faceRoom(s);
   });
   return
  }
  if(s.id==='P03-obhlidka'){
   w.dir=1;w.split=null;mode(s,'cargo');return
  }
  if(s.id==='P01'||s.id==='P05')s.workTeam=partyOnFloor(s,g,w.center);
  if(s.task||fitting(s.id)){
   mode(s,'task');
   if(fitting(s.id)&&!fitting(s.id).end)attach(s);
   if(s.id==='P02'||s.id==='P06'){
    w.dir=1;
    s.workTeam=partyOnFloor(s,g,w.center);
    if(s.id==='P06')s.family=s.workTeam;
   }
   if(s.id==='P00-zvon')s.boarding=partyOnFloor(s,g,w.center).map(a=>({...a,moving:false}));
   s.startWork();s.resumeExcavation?.();return
  }
  if(s.id!=='D08'&&s.id!=='Z00')complete(s.trip,s.e);
  w.plate=background(s.e,s.trip.flags);
  if(s.id==='K02'){
   // Showing the courier's mark opens the desk for the whole party.
   // Learning about the missing shipment never requires a purchase.
   w.tokenAt=s.t;
   if(s.trip.tokenAtShop)s.speak(s.trip.redeemedToken?'charge':'trade');
   else{
    s.trip.tokenAtShop=true;
    s.remember?.();
    s.speak('start');s.speak('past');s.speak('offer');
   }
   faceRoom(s);return
  }
  if(s.id==='P04-obhlidka'){
   s.requestBrum(false,true);w.dir=1;sceneDetail(s,findings[s.id]);return
  }
  if(s.id==='P00'){
   s.fx('lano');s.speak('start');s.speak('guide');
   w.dir=1;w.split=null;mode(s,'trail');return
  }
  if(s.id==='R01-domu'||s.id==='Z00')s.speak('start');
  if(!['N00','D02','D07','D08','K05-domu','K00-domu','R01-domu','Z00'].includes(s.id))s.speak();sceneDetail(s,findings[s.id]);return;
 }
 if(w.exit){
  if(byBoat(s.e.area,w.exit.to)){s.fx('veslo');mode(s,'crossing')}
  else if(freightPath(s.e.area,w.exit.to)){s.fx('retez');mode(s,'freight')}
  else if(w.exit.shaft)lift(s,g);else mode(s,'leave')
 }else mode(s,'room')
}
function takeExit(s,g,exit){
 if(!exit)return;
 const r=g.builder.room,station=stationAt(g,s.e.area);
 if(byBoat(s.e.area,exit.to)){newDestination(s,g,boardingX(s.e.area,s.pair),'exit',exit);return}
 if(freightPath(s.e.area,exit.to)){newDestination(s,g,waitingX(s.e.area),'exit',exit);return}
 const u=exit.shaft?station.car[0]:r.doors[exit.to][0];
 const d=s.pair?210:130,[lo,hi]=limits(s,g);
 const side=u-d<lo?1:u+d>hi?-1:s.world.center<u?-1:1;
 const x=exit.shaft?(station.approach??Math.min(u-d,s.pair?244:282)):(stairStart(s,r.way?.[exit.to])??u+side*d);
 newDestination(s,g,x,'exit',exit);
}
export function goWorld(s,g,key,x,player){
 const w=s.world;
 if(w.mode==='enter'){w.queued={key,x,player};return}
 if(w.mode==='pipe'){
  if(key!=='pipe')return;
  s.trip.incomingPlan=true;
  s.fx('retez',.12);s.speak();sceneDetail(s,findings[s.id]);s.remember?.();return
 }
 if(w.mode==='trail'||w.mode==='rail'){
  if(s.t-w.since>=.52)faceRoom(s);
  return
 }
 if(w.mode==='guild'||w.mode==='shot'&&s.id==='K03'&&key&&key!=='shot'){
  if(w.mode==='shot')mode(s,'guild');
  if(schoolPress(s,key)==='closed')faceRoom(s);
  return
 }
 if(w.mode==='room'&&key==='missing-joint'){w.guideAt=s.t;s.fx('kov',.08);s.speak('finish');return}
 if(w.mode==='room'&&key==='guild'&&s.id==='K03'&&unlocked(s)){newDestination(s,g,g.builder.room.work[4],'guild');return}
 if(w.mode==='counter'){if(counterPress(s,key)==='closed')faceRoom(s);return}
 if(w.mode==='room'&&key==='market'&&s.id==='K02'&&unlocked(s)){newDestination(s,g,g.builder.room.work[4],'market');return}
 if(w.mode==='room'&&key==='calm'&&canSoothe(s)){newDestination(s,g,bridgeDone(s)?g.host('boxLedge').x-(s.pair?130:86):g.builder.room.stance,'calm');return}
 if(w.mode==='weigh'){
  if(key==='cancel-lift'){w.load=null;faceRoom(s);return}
  w.load.t=s.t;balance.press(w.load,key);return;
 }
 if(w.mode==='shot'){
  if(s.id==='BX'&&(w.markSince==null||s.t-w.markSince<1.1))return;
  // A tap left over from the previous action cannot skip a new reward.
  if(lastTask(s,key)||deepPress(s,key)||surveyPress(s,key))return;
  const min=surveyDuration(s)??({'P03-obhlidka':s.reduced?3.3:4.7,P02:s.reduced?2.54:5.41,N00:3.3,P06:2.24})[s.id]??.22;
  if(s.t-w.since>=min){if(s.id==='K03')mode(s,'guild');else if(bridgeDone(s))settlePup(s);else if(s.id==='P03-obhlidka'){if(w.smith!=null)receivePlan(s)}else faceRoom(s)}
  return;
 }
 if(w.mode==='floor'){
  if(key.startsWith('door-'))takeExit(s,g,w.out.find(o=>'door-'+o.id===key));
  else mode(s,'room');
  return;
 }
 if(!['enter','room','move'].includes(w.mode))return;
 if(key==='exchange'&&s.boards?.canOffer())newDestination(s,g,sealHost(s,g).approach,'exchange');
 else if(key==='rail'&&s.id==='P04-obhlidka')newDestination(s,g,g.host('railPeek').approach,'rail');
 else if(key==='brum'&&s.id==='P04-obhlidka')newDestination(s,g,g.host('brumTalk').approach,unlocked(s)?'brum':'work');
 else if(key==='pythia')newDestination(s,g,g.host('pythia').x-(s.pair?183:117),'pythia');
 else if(key==='work'||key==='guard'||key==='board-car'&&s.id==='P00-zvon'&&w.hasWork||key==='wagon'&&s.id==='P03-obhlidka'){
  const pos=workOf(s,g)[4];
  newDestination(s,g,workPoint(s,pos),'work')
 }else if(key==='lift')mode(s,'floor');
 else if(key.startsWith('door-'))takeExit(s,g,w.out.find(o=>'door-'+o.id===key));
 else if(Number.isFinite(x)){
  if(Number.isInteger(player)){
   independent(s);
   w.split[player].dest=clamp(x,...limits(s,g,true));
  }else newDestination(s,g,x);
 }
}
export function independent(s){
 const w=s.world;
 if(w.mode==='enter'){w.queued={independent:true};return}
 if(!w.split)w.split=(s.pair?[-68,65]:[0]).map(dx=>({x:w.center+dx,dest:w.center+dx,moving:false,dir:w.dir}));
 w.action='';w.exit=null;s.advice=false;
 mode(s,'room')
}
function partyOnFloor(s,g,cx,moving=false){
 const w=s.world;
 const squeeze=w.split?.length>1?clamp((155-Math.abs(w.split[0].x-w.split[1].x))/109):0;
 return offsets(s).map((offset,i)=>{
  const player=i>>1,fox=!!(i%2),a=w.split?.[player],x=a?a.x+(fox?33:-32):cx+offset;
  const front=player?1:-1;
  let y=ground(g,x)+(fox?4:0)+front*(s.pair?3+34*squeeze:0);
  if(s.e.area==='P02'&&(unlocked(s)||s.trip.bridgeBuilt)){
   const deck=g.host('supportDeck');
   const blend=ease((deck.width*.5+deck.blend-Math.abs(x-deck.x))/deck.blend);
   // The front fascia is vertical. Both passing lanes belong on the stone
   // top, including the paws of the following fox. Ease onto the ledges.
   const lane=mix(ground(g,x)+front*(s.pair?3:0),deck.lanes[player],squeeze);
   y=mix(y,clamp(lane,...deck.lanes)+(fox?4:0),blend);
  }
  if(s.e.area==='N00'&&s.trip.flags.has('N03'))y=Math.min(y,706);
  if(s.e.area==='K00')y=Math.min(y,771-.278*x);
  const h=clamp(84+(y-590)*.086,71,91)*(fox?.567:1);
  return {x,y,h,fox,player,dir:a?.dir??w.dir,moving:a?.moving??moving,time:g.t+.19*i,pose:s.advice&&!fox?8:undefined};
 })
}
function drawWalk(s,g){
 const w=s.world,t=s.t-w.since,r=g.builder.room;
 const entering=w.mode==='enter',leaving=w.mode==='leave',moving=w.mode==='move';
 if(w.split)for(const [i,p]of w.split.entries()){
  const keys=i?['ArrowRight','ArrowLeft']:['KeyD','KeyA'];
  let d=+s.keys.has(keys[0])-s.keys.has(keys[1]);
  if(!s.pair)d+=+s.keys.has('ArrowRight')-s.keys.has('ArrowLeft');
  if(d)p.dest=clamp(p.x+340*d*s.dt,...limits(s,g,true));
  const step=clamp(p.dest-p.x,-332*s.dt,332*s.dt);
  if(step)p.dir=Math.sign(step);
  p.moving=!!step;p.x+=step
 }
 // A narrow deck permits passing, but never let two families park in the
 // same square. Move apart along the deck once the last direction is released.
 if(w.mode==='room'&&w.split?.length===2&&!s.keys.size&&s.e.area==='P02'&&(unlocked(s)||s.trip.bridgeBuilt)){
  const [a,b]=w.split;
  const spacing=layout.landing.pair[2]-layout.landing.pair[0];
  if(Math.abs(a.dest-b.dest)<spacing-1&&w.split.every(p=>!p.moving)){
   const [lo,hi]=limits(s,g,true);
   const left=clamp((a.dest+b.dest-spacing)/2,lo,hi-spacing);
   const [first,second]=a.x<=b.x?[a,b]:[b,a];
   first.dest=left;second.dest=left+spacing;
  }
 }
 if(moving){
  if(w.split){
   if(w.split.every(p=>Math.abs(p.dest-p.x)<.01)){
    w.center=w.target;w.dir=w.split[0].dir;w.split=null;resolve(s,g)
   }
  }else{
   const step=clamp(w.target-w.center,-s.dt*398,s.dt*398);
   if(step)w.dir=Math.sign(step);
   w.center+=step;
   if(Math.abs(w.target-w.center)<.01)resolve(s,g)
  }
 }
 const walking=partyOnFloor(s,g,w.center,moving);
 if(entering||leaving){
  const entry=entering?w.entry:r.doors[w.exit.to];
  const [u,v]=entry;
  const dir=entering?w.dir:Math.sign(u-w.center)||1;
  let all=true;
  const passage=entering?s.trip.from:w.exit.to;
  const route=r.way?.[passage],jamb=r.portals?.[passage];
  const scenic=route?.[0]?.length===3;
  const travel=r.crossing?.[passage];
  const duration=travel?travel*(s.reduced?.54:1):jamb?(Math.abs(route.at(-1)[0]-w.center)+(s.pair?100:36))/(s.reduced?858:439):scenic?clamp(route.length*(s.reduced?.27:.62),s.reduced?1.06:2.68,s.reduced?3.02:8.82):(s.reduced?.32:.93)+(route?(s.reduced?.55:1.55):0);
  const steep=(s.e.area==='D06'&&route===r.way.D05)||(s.e.area==='D05'&&route===r.way.D06);
  const delay=travel?(s.reduced?.043:.112):jamb?0:scenic?(s.reduced?.22:.49):route?(s.reduced?steep?.19:.14:steep?.47:.29):(s.reduced?.068:.195);
  const track=scenic&&returnTrail(s,route,walking[0]);
  const lead=followGuide(s);
  if(leaving)w.fadeWhen=lead+duration+(track?0:(walking.length-1)*delay);
  for(const [i,a]of walking.entries()){
   const turn=dir<0?i:walking.length-1-i;
   const k=clamp((t-lead-(track?0:turn*delay))/duration);
   const p=entering?1-k:k;
   if(track){onBend(track,a,i,p,entering);if(k<1)all=false;continue}
   if(jamb){
    // Everyone moves the same distance at the same speed. Leading feet
    // enter first and disappear behind the side pier, not into the roof.
    const facing=jamb<640?-1:1;
    const run=Math.abs(route.at(-1)[0]-w.center)+(s.pair?100:36);
    a.x+=facing*p*run;
    const exitX=route[0][0];
    const join=clamp((a.x-exitX)/(jamb-exitX));
    a.y=mix(ground(g,a.x),route.at(-1)[1],join)+(a.fox?4:0);
    a.jamb=jamb;a.moving=k>0&&k<1;a.dir=entering?-facing:facing;
    if((a.x-jamb)*facing>45)a.opacity=0;
    if(k<1)all=false;
    continue;
   }
   if(route){
    // Stair treads belong to the door. Walk the same line going both
    // ways, at one physical speed even if the treads have varying depth.
    const path=[[a.x,a.y],...route];
    const lengths=path.slice(1).map(([x,y],j)=>Math.hypot(x-path[j][0],y-path[j][1]));
    let distance=p*lengths.reduce((sum,n)=>sum+n,0);
    for(const [j,l]of lengths.entries()){
     if(distance>l&&j<lengths.length-1){distance-=l;continue}
     const [x,y]=path[j],[vx,vy]=path[j+1],q=clamp(distance/Math.max(1,l));
     a.x=mix(x,vx,q);a.y=mix(y,vy,q)+(a.fox?2:0)*p;
     if(s.e.area==='D06'&&route===r.way.DX&&j>0)a.y-=(s.reduced?3:a.fox?31:21)*Math.sin(q*Math.PI);
     if(scenic){
      const scale=a.fox?.567:1;
      a.h=mix(path[j][2]*scale||a.h,path[j+1][2]*scale,q)
     }else a.h*=mix(1,.72,p);a.moving=k>0&&k<1;
     a.dir=(Math.sign(vx-x)||1)*(entering?-1:1);
     a.opacity=1-ease((p-.89)/.11);
     if(g.builder.underMountain&&s.e.area==='P04'&&route===r.way.P00&&j>=3)a.sill=518;
     break
    }
    if(k<1)all=false;
    continue
   }
   const d=ease((p-.51)/.49);
   a.x=mix(a.x,u,ease(p));
   a.y=mix(ground(g,a.x)+(a.fox?4:0),v-(w.fromLift&&entering?19:7),d);
   a.h*=1-d*.33;
   a.moving=k>0&&k<1;a.dir=dir;
   const emerge=s.e.area==='P02'&&s.pair&&a.fox&&entering?.46:.69;
   a.opacity=1-ease((p-emerge)/.31);
   if(k<1)all=false
  }
  if(all){
   if(!entering)depart(s);
   else {
    mode(s,'room');
    const pending=w.queued;
    w.queued=null;
    if(pending?.independent)independent(s);
    else if(pending)goWorld(s,g,pending.key,pending.x,pending.player);
   }
  }
 }
 if(s.boards?.fighting)return;
 w.wagon=drawLoad(s,g,walking);
 g.party(walking);
 const flags=s.trip.flags;
 if(bridgeDone(s)&&w.mode!=='bridge')openingBox(s,g,5,1,waitingPup(g));
 else if(flags.has('P02')&&!flags.has('P06')&&w.mode!=='bridge')flight(s,g,walking[1]);
}
function hotspot(g,id,label,rect,main=false){
 const [x,y,w,h]=rect;
 g.button(id,label,x,y,w,h);particles(g,id,rect,main)
}
function waitingPup(g){const a=g.host('boxLedge');return {x:a.x-38,y:a.y+12,dir:-1}}
export const canSoothe=s=>!s.trip.calmed?.has(s.id)&&(s.id==='P02'&&(bridgeDone(s)||unlocked(s)&&!s.boards&&!s.trip.skipped?.has('P02-fight'))||s.id==='P06'&&!s.boards&&!unlocked(s)||lowerEncounters.includes(s.id)&&!unlocked(s));
const workOf=(s,g)=>g.builder.room.returnWork?.[s.id]||g.builder.room.work;
const sealHost=(s,g)=>g.host('counterSeal');
function exits(s,g){
 const w=s.world,r=g.builder.room;
 const exits=w.out.filter(exit=>!exit.shaft);
 const floors=w.out.filter(exit=>exit.shaft);
 for(const o of exits){
  const [x,y,b,h]=r.doors[o.to];
  const name=events[o.id]?.name||rooms[o.to]?.name;
  hotspot(g,'door-'+o.id,name,[clamp(x,b*.5,1280-b*.5),clamp(y-h*.42,h*.5,720-h*.5),b,h],o.reason!=='return'&&!w.hasWork);
 }
 if(s.id==='P03-obhlidka'&&unlocked(s)&&!s.trip.flags.has('P03')&&w.mode==='room'){
  const a=g.host('freightBreak'),back=g.host('freightReturn');
  g.button('missing-joint','Chybějí spojky',a.x,a.y,a.width,a.height);
  const age=s.t-(w.guideAt??w.since);
  if(age<4||g.hover==='missing-joint'){
   const k=g.hover==='missing-joint'?1:1-ease((age-3)/1);
   g.light(back.x,back.y,back.width,'#ffb644',.44*k);
   const c=g.c;c.save();c.globalAlpha=k;
   g.dot(back.x,back.y,back.width*.57,'#15141c','#e4b25c',3);
   g.dot(back.x,back.y,back.width*.51,'#183142','#ffc75c',3);
   g.image('smithWoman',back.x,back.y,back.width*.87,back.height*.82,{glow:4});
   c.restore();
   if(!g.getAsset('newFreight'))for(const side of [-1,1])g.image('coupler',a.x-94+side*7,a.y+22+side*16,66,21,{opacity:k*(.37+.28*Math.sin(5*g.t)),glow:7});
  }
 }
 if(floors.length){
  const key=floors.length>1?'lift':'door-'+floors[0].id;
  hotspot(g,key,floors.length>1?'Výtah':rooms[floors[0].to].name,stationTarget(g,s.e.area),floors.some(o=>o.reason==='goal')&&!w.hasWork);
 }
 if(w.mode==='room'&&unlocked(s)&&s.boards?.canOffer()){
  const a=sealHost(s,g),raised=g.hover==='exchange'?4:0;
  // Same seal as on the calmed beetle. The counter keeps its separate
  // courier token, even when this independent offer has been redeemed.
  const [bx,by,font]=a.badge;
  const diameter=Math.min(a.width,a.height)-20;
  // The cyan +1 belongs to the beetle's seal, never to preparation.
  g.light(a.x,a.y,a.width*.82,'#69ecff',.53+.12*Math.cos(g.t*2));
  g.image('scarab',a.x-8,a.y-raised,diameter,diameter,{glow:7});
  g.words('+1',bx,by-raised,font,'#95f7ff',5);
  g.button('exchange','Směnit pečeť',a.x,a.y,a.width,a.height);
 }
 if(w.mode==='room'&&s.id==='K03'&&unlocked(s))hotspot(g,'guild',s.boards?'Cech a katakomby':'Katakomby',r.work,true);
 if(w.mode==='room'&&s.id==='K02'&&unlocked(s))hotspot(g,'market','Výstroj',[478,433,201,183],g.t-w.since<4);
 if(w.mode==='room'&&canSoothe(s)){
  if(lowerEncounters.includes(s.id))hotspot(g,'calm','Vyzkoušet boj',mobTarget(s,g),false);
  else if(s.id==='P02'){
   const v=bridgeDone(s)?waitingPup(g):g.cast[1];
   if(v)hotspot(g,'calm','Uklidnit mládě',[pupX(s,v),v.y-131,111,113],true)
  }else hotspot(g,'calm','Uklidnit matku',r.work,true);
 }
 if(s.id==='P04-obhlidka'){
  const b=g.host('brumTalk'),a=g.host('railPeek');
  if(!w.out.some(o=>o.to==='P03')&&!s.trip.flags.has('P03'))hotspot(g,'rail','Prohlédnout kolej',[a.x,a.y,a.width,a.height],g.hover==='rail');
  hotspot(g,'brum','Brum',[b.x,b.y,b.width,b.height],w.hasWork||s.trip.sawRail&&s.reply==='basket');
 }
 if(w.hasWork){
  const a=s.id==='P06'&&canSoothe(s)?r.echo:workOf(s,g).slice(0,4);
  const sentries=watch(s,g),patrol=sentries.length&&s.id==='P03-obhlidka';
  if(patrol)g.button('work','Překladiště',...a);
  else hotspot(g,'work',names[s.id]||names[s.e.area]||s.e.name,a,true);
  // At the first boarding the bell and the cabin both lead to the scales.
  if(s.id==='P00-zvon'&&s.trip.flags.has('P04-zapojeni'))
   g.button('board-car','Nastoupit',...stationTarget(g,s.e.area));
  if(w.wagon&&s.id==='P03-obhlidka')g.button('wagon','Vozík',w.wagon.x,w.wagon.y-29,145,111);
  if(sentries.length){
   const [x,y,h]=sentries[0],last=sentries.at(-1);
   const area=[(x+last[0])/2,y-h*.46,last[0]-x+h,h+26];
   if(patrol)hotspot(g,'guard','Hlídka',area,true);
   else g.button('guard','Hlídka',...area);
  }
  if(s.id==='P02')g.light(392,454,96,'#fff4bd',.25)
 }
 if(showSage(s)){
  const a=g.host('pythia');
  const {width,above,below}=a.target;
  hotspot(g,'pythia','Za Pythií',[a.x,a.y+(below-above)/2,width,above+below])
 }
}
function chooseFloor(s,g){
 const w=s.world,p=g.host('liftDeck');
 const floors=w.out.filter(o=>o.shaft).sort(floorOrder);
 const c=g.c;c.save();c.fillStyle='#061521ae';c.fillRect(0,0,1280,720);c.restore();
 const width=Math.min(315,p.width/floors.length-19);
 for(const [i,exit]of floors.entries()){
  const x=p.x+(i-(floors.length-1)/2)*(width+22);
  const key='door-'+exit.id,bg=background(events[exit.id],s.trip.flags);
  g.plaque(x,p.y,width+8,width*.58+8,exit.reason==='goal'?'#ffeb8f':'#a58552');
  g.image(bg,x,p.y,width-8,width*.56);
  hotspot(g,key,rooms[exit.to].name,[x,p.y,width,width*.56],exit.reason==='goal');
 }
}
function showSage(s){return s.id==='K00'||s.e.area==='K00'&&s.trip.flags.has('P02')&&!s.trip.flags.has('P06')&&s.e.act!==6}
function inhabitants(s,g){
 const w=s.world,id=s.e.area,flags=s.trip.flags;
 const t=s.t;
 if(id==='K00'){
  if(!flags.has('M06')){
   const mark=g.host('brassShield');
   if(flags.has('K01')&&!flags.has('K02'))g.light(mark.x,mark.y,mark.width*.85,'#ffc946',.24+.12*Math.cos(t*3));
   g.image('token',mark.x,mark.y,mark.width,mark.height);
  }
  if(showSage(s)){
   const a=g.host('pythia'),close=s.advice||g.hover==='pythia';
   g.light(a.x,a.y-54,close?77:49,'#9968de',close?.43:.19);
   g.image('sage',a.x,a.y,124,a.height,{base:true,flip:-1});
   if(tripHost()&&!tripHost().town&&(s.asked||tripHost()?.completed)){
    if(s.celebratedAt!=null&&!s.reduced)g.flecks(a.x,a.y-a.height,t-s.celebratedAt);
    g.words('✓  Výprava splněna',a.x,a.y-a.height-34,32,'#ffe19a');
   }else if(s.trip.advice!==(flags.has('P02')?'bat':'rada'))g.words('?',a.x,a.y-a.height-21+Math.sin(g.t*3)*3,close?36:29,'#fadfff')
  }
  if(!flags.has('M06'))g.light(1093,315,102,'#6bd9fe',.23+.14*Math.sin(t*2.7));
 }
 if(id==='N00'&&!flags.has('N00'))vein(g,0);
 surveyProps(s,g);
 deepProps(s,g);
 if(lowerEncounters.includes(s.id))enemyScene(s,g);
 if(id==='K01')g.image('smithWoman',669,535,140,110,{base:true,flip:-1});
 if(id==='K02'){
  const counter=g.host('armorerToken');
  g.image('armorer',478,458,136,123,{base:true,flip:-1});
  if(!s.trip.redeemedToken&&(flags.has('K02')||s.trip.tokenAtShop)){
   const dt=w.tokenAt==null?3:t-w.tokenAt;
   const k=ease(dt/(s.reduced?.48:1.04)),a=Math.sin(k*Math.PI);
   const from=w.center+(s.pair?65:29);
   const x=mix(from,counter.x,k),y=mix(ground(g,from)-95,counter.y,k)-a*56;
   const size=mix(35,counter.width,k)+a*12;
   g.light(x,y,size*.93,'#ffc663',.33+.13*Math.cos(t*2.7));
   g.image('token',x,y,size,size,{angle:(1-k)*-1.6,glow:7});
   if(k===1&&!w.presented&&w.tokenAt!=null){w.presented=true;s.fx('odil',.13)}
  }
 }
 if(id==='K05'){
  if(s.id==='K05'&&!flags.has('P00')){
   guide(s,g,'brumTop');
  }else if(['K05','K05-naklad','K05-spojky'].includes(s.id)){
   const h=g.host('brumHorn');
   g.image('horn',h.x,h.y,h.width,h.height);g.light(h.x-27,h.y-20,61,'#ffd57f',.28+.17*Math.sin(t*5))
  }
 }
 if(id==='P00'&&flags.has('P04-zapojeni')&&!flags.has('P00-zvon'))guide(s,g,'brumBell');
 if(id==='P01')gallery(s,g,flags.has('P01'),false);
 for(const [i,[x,y,h]]of watch(s,g).entries())mob(g,g.builder.room.watch.type,x,y,h,'idle',1,i*.912);
 if(id==='P04'&&!flags.has('P00-zvon')){
  const [x,y]=g.builder.room.doors.P00;
  if(flags.has('P03')&&!flags.has('P04')&&g.builder.underMountain){
   // The upper crane has already delivered the matching brake shoes.
   // Their linings face the rim. They are still apart until the fit succeeds.
   for(const name of ['brakeDeliveryLeft','brakeDeliveryRight']){
    const b=g.host(name);
    g.image('pad',b.x,b.y,b.width,b.height,{flip:b.flip,glow:4+2*Math.cos(t*2)});
   }
  }
  guide(s,g,'brumTalk');
  if(flags.has('P04-obhlidka')&&!flags.has('P03')&&!flags.has('P04')){
   g.light(x,y-6,75,'#ffb448',.27+.11*Math.cos(t*3));
   const spot=g.host('railPeek');
   g.light(spot.x-11,spot.y+71,41,'#ffe7c0',.09+.05*Math.cos(t*3));
  }
 }
 if(id==='M00'&&tripHost()?.town&&flags.has('P00-zvon')){
  g.words('✓  Výprava splněna',640,118,36,'#ffe19a');
  if(!s.reduced&&t<2.1)g.flecks(640,165,t);
 }
 if(id==='M00'&&flags.has('M06')){
  g.image('engineer',230,558,105,90,{base:true});
  g.image('merchant',311,548,98,86,{base:true,flip:-1});
 }
 if(id==='P02'){
  const building=s.world.mode==='bridge';
  const built=flags.has('P02')||bridgeDone(s);
  causeway(s,g,building?t-s.world.since:Infinity,built,!building&&built);
 }
 if(id==='P04'&&flags.has('P04')&&!flags.has('P04-zapojeni'))for(let i=0;i<6;i++)g.light(929+34*i,552-i*i*.88,19,'#4ef5ff',.26+.2*Math.sin(t*2-i));

 if(id==='PX'||flags.has('BX')&&(id==='P05'||id==='P04'&&!flags.has('P00-zvon')))colony(g,flags.has('BX'),s);
 if(id==='P06'&&flags.has('P06'))cling(g);
 if(id==='MA')vent(g,flags.has('MA')?1:0);
 if(id==='M06'){
  if(!flags.has('M06')){
   for(const [x,y]of [[640,219],[598,323],[734,375]])g.image('slag',x,y,167,156);
  }else g.light(640,457,162,'#ffb74c',.16+.1*Math.sin(t*5));
 }
}
function watch(s,g){
 const group=g.builder.room.watch;
 if(!group||!g.builder.workshop||!s.boards||unlocked(s)||!s.world.hasWork||
    s.trip.calmed?.has(s.id)||!['P01','P03-obhlidka','P05'].includes(s.id))return [];
 return group.seats.slice(0,s.pair?group.seats.length:group.solo);
}
function receivePlan(s){
 complete(s.trip,s.e);
 delete s.trip.cartReady;delete s.trip.incomingPlan;
 s.world.center+=111;s.world.dir=-1;s.world.guideAt=s.t;faceRoom(s);s.remember?.();
}
// Wait for the voice when enabled. With sound off or unavailable, the
// projection and the mark still play as two self-contained visual beats.
function nestDiscovery(s,g){
 const w=s.world,t=s.t-w.since;
 if(w.markSince==null){
  if(t<(s.reduced?1.9:3.05)||s.speaking&&s.voice!=='dvojice-bx-2'&&t<12){
   w.picture=0;
   if(g.getAsset('hiveCircle'))nestArrival(s,g,.13);else g.backdrop(w.plate,.13);
   const party=partyOnFloor(s,g,w.center);
   if(s.trip.flags.has('P02')&&!s.trip.flags.has('P06'))flight(s,g,party[1]);
   g.party(party);
   crystalEcho(s,g,t);
   return;
  }
  w.markSince=s.t;w.picture=1;
 }
 const age=s.t-w.markSince,minimum=s.reduced?1.72:2.99;
 if(age<minimum||s.speaking&&age<9)queenSign(s,g,age,Math.max(minimum,s.speaking?age+.55:0));
 else {faceRoom(s);exits(s,g)}
}
// Show the mark above the queen's own ledge. The crew, the rescued bat
// and the exit all stay where they were when the ritual started.
function queenSign(s,g,t,duration){
 const {from:[u,v],over:[x,y,height]}=g.getAsset('hiveCircle')?
  {from:g.host('hiveMother').return,over:g.host('hiveMother').sign}:layout.counterweightMark;
 const show=s.reduced?1:ease((t-.05)/.93),fade=ease((duration-t)/.52);
 const glow=show*fade;
 if(g.getAsset('hiveCircle'))nestArrival(s,g,.11*glow);else g.backdrop(s.world.plate,.11*glow);
 // The light leads back toward the nest exit, to the left of the party.
 if(show>.52)s.world.dir=-1;
 const team=partyOnFloor(s,g,s.world.center);
 if(s.trip.flags.has('P02')&&!s.trip.flags.has('P06'))flight(s,g,team[1]);
 g.party(team);
 const h=height*(.26+.74*show),tx=mix(u,x,show),ty=mix(v,y,show)-Math.sin(Math.PI*show)*72;
 g.light(u,v-41,137,'#ffe07d',.5*fade);
 if(!s.reduced)g.flecks(tx,ty,t-.62);
 g.light(tx,ty,h*1.12,'#ffc554',glow*.52);
 g.image('cageMark',tx,ty,h,h,{opacity:fade,glow:glow*20,angle:(1-show)*.25});
 g.button('shot','Zpět do místnosti',640,360,1278,719);
}
function shot(s,g){
 const w=s.world;
 if(s.id==='P03-obhlidka'){
  if(dispatchPlan(s,g,partyOnFloor(s,g,w.center)))receivePlan(s)
  return
 }
 if(s.id==='BX'){nestDiscovery(s,g);return}
 const home=homeFilm(s,g,s.t-w.since);
 if(home!=null){if(home)faceRoom(s);return}
 const deep=deepMoment(s,g,partyOnFloor(s,g,w.center),s.t-w.since);
 if(deep!=null){if(deep)faceRoom(s);return}
 if(surveyDuration(s)!=null){
  if(surveyShot(s,g,partyOnFloor(s,g,w.center),s.t-w.since))faceRoom(s);
  return
 }
 const duration=s.id==='N00'?3.57:s.id==='P06'?4.5:s.reduced?1.4:2.99;
 const t=s.t-w.since,i=Math.floor(t/duration);
 if(!w.frames[i]){if(s.id==='K03')mode(s,'guild');else if(bridgeDone(s))settlePup(s);else {faceRoom(s);exits(s,g)}return}
 if(w.picture!==i){
  w.picture=i;
  if(i===1&&s.id==='P02'){s.speak('bat');s.fx('kridla')}
 }
 const im=w.frames[i];
 if(s.id==='K03'){schoolView(s,g,true);return}
 if(['P02','P06','N00'].includes(s.id)){
  g.backdrop(w.plate);
  const team=partyOnFloor(s,g,w.center);
  if(s.id==='N00'){
   const evidence=new Set(s.trip.flags);if(t<2.78)evidence.delete('N00');
   station(g,s.e.area,evidence);followLight(g,team,t);
   if(t>.72&&!w.spark){w.spark=true;s.fx('odil');s.speak('guide')}
  }else{
   if(s.id==='P02'){
    causeway(s,g,Infinity,true,i>0||t>=.21);
    const wagon=drawLoad(s,g,team,i?{}:{box:t/duration});
    if(i||!wagon&&t>=.21)openingBox(s,g,t-i*duration,i,team[1]);
   }else{cling(g);echoes(g,t);tracedMap(g,team[1],t)}
   g.party(team);
  }
  g.button('shot','Zpět do místnosti',640,360,1278,719);return;
 }
 if(tokens.has(im)){
  g.backdrop(w.plate,.23);g.light(640,342,169,'#ffb945',.59);
  g.image(im,640,355,268,261,{glow:21});
 }else g.backdrop(im);
 if(im==='odstavene'&&s.trip.flags.has('M02')){
  g.light(179,362,157,'#ffd174',.43+.06*Math.sin(g.t*4));
  g.image('lamp',177,387,75,92,{glow:11});
 }

 if(im==='pec-po')g.light(902,433,143,'#ffb545',.26+.1*Math.sin(t*7));
 const c=g.c;c.save();c.fillStyle='#07090fc9';c.fillRect(0,0,1280,35);c.fillRect(0,685,1280,35);c.restore();
 if(s.done)g.flecks(640,367,t);
 g.button('shot','Zpět do místnosti',640,360,1278,719);
}
// Transparent combat panels must not include the smaller walking party
// or a second queen. Freeze only scenery. Restore the party for Pythia.
export function battleFloor(s,g,kind){
 const {area}=s.e,w=s.world;
 g.start();g.t=s.t;
 if(kind==='fight'&&g.getAsset(area+'Fight')){
  if(g.builder.room.gallery)return paintBattleGallery(g,area+'Fight',s.reduced);
  g.backdrop(area+'Fight');
  for(const [x,y,r=99,color='#ffb648']of g.builder.room.battleLights)g.light(x,y,r,color,.22+.05*Math.sin(3*s.t+y));
  return;
 }
 if(area==='BX'&&g.getAsset('hiveCircle'))nestArrival(s,g);
 else if(area==='BX'&&kind==='fight')g.backdrop('nestBattle');
 else if(area==='P03')railway(s,g);
 else if(area==='P05')workerAdit(s,g,false);
 else if(!outdoors(s,g))g.backdrop(w.plate);
 for(const [x,y]of g.builder.room.light)g.light(x,y,73,'#ffb648',.12+.05*Math.sin(3*s.t+y));
 if(area==='P01')gallery(s,g,false,false);
 if(area==='P02')causeway(s,g,Infinity,true,true);
 if(kind==='ritual'){
  const group=partyOnFloor(s,g,w.center);
  g.party(group);
  if(s.trip.flags.has('P02')&&!s.trip.flags.has('P06'))flight(s,g,group[1]);
 }
}
export function worldFrame(s,g){
 if(s.world.mode==='hall')return;
 const w=s.world,r=g.builder.room;
 if(w.mode==='counter'){if(drawCounter(s,g)!=='closed')return;faceRoom(s);g.hits.length=0;}
 if(w.mode==='shot'){
  shot(s,g);if(w.mode==='shot')return;
  // A cut back to the floor is a new frame, not two overlapping sets
  // of doors and a leftover full-screen target for dismissing the insert.
  g.start();
 }
 if(w.mode==='guild'){schoolView(s,g);return}
 if(w.mode==='weigh'){
  const load=w.load;load.t=s.t;
  if(load.ring==null){balance.draw(load,g);return}
  rememberWeight(s.trip,w.exit.to,load);
  w.weights=s.trip.weights[w.exit.to];w.manualLoad=true;w.load=null;
  mode(s,'ride');
 }
 if(w.mode==='crossing'||w.mode==='mooring'){
  const arriving=w.mode==='mooring';
  if(!outdoors(s,g,partyOnFloor(s,g,w.center),s.t-w.since,arriving))return;
  if(!arriving){depart(s);return}
  faceRoom(s)
 }
 if(w.mode==='rail'){
  // View from the brake side. The trolley is across the gap and only
  // carries the jaws once the chest has actually been opened.
  const im=g.getAsset('zlom'),age=s.t-w.since;
  const loaded=s.trip.flags.has('P03-obhlidka')||s.trip.cartReady;
  const push=s.reduced?1:ease(age/2.4);
  const cx=loaded?.55:.467+.099*push,cy=loaded?.604:.785+.075*push;
  const z=loaded?.79-.048*push:.435-.20*push;
  const dw=z*im.width,dh=dw*720/1280;
  g.image('zlom',640,360,1280,720,{cut:[cx*im.width-dw/2,Math.min(im.height-dh,cy*im.height-dh/2),dw,dh]});
  const u=640+(.619-cx)*1280/z,v=360+(.876-cy)*720/z;
  g.light(u,v,89,'#ffca7b',.18+.16*Math.cos(age*4));
  g.button('shot','Zpět k Brumovi',640,360,1280,720);
  if(age>4.5){g.hits=[];faceRoom(s);exits(s,g)}
  return
 }
 if(w.mode==='unloading'||w.mode==='freight'){
  const arriving=w.mode==='unloading';
  if(!freight(s,g,s.t-w.since,partyOnFloor(s,g,w.center),arriving))return;
  if(!arriving){depart(s);return}
  faceRoom(s)
 }
 if(w.mode==='ride'){
  const origin=s.e.area;
  if(ride(g,s,s.t-w.since,origin,w.exit.to,w.weights,w.start)){
   s.trip.landed=landingX(w.exit.to,g);depart(s);
  }return
 }
 if(w.mode==='cargo'||w.mode==='pipe'){
  const time=s.t-w.since;
  const team=partyOnFloor(s,g,w.center);
  if(loadCart(s,g,team,time)){
   s.trip.cartReady=true;mode(s,'pipe');
  }
  if(w.mode==='pipe'){
   const h=g.host(g.getAsset('newFreight')?'quayHorn':'freightHorn');hotspot(g,'pipe','Zavolat Bruma',[h.x,h.y,h.width,h.height],true);
  }
  return
 }
 if(s.e.area==='P03')railway(s,g);
 else if(s.e.area==='BX'&&g.getAsset('hiveCircle'))nestArrival(s,g);
 else if(s.e.area==='PX')g.backdrop('hiveWall');
 else if(s.e.area==='P05')workerAdit(s,g,s.trip.flags.has('P05'));
 else if(!outdoors(s,g))g.backdrop(w.plate);
 const swing=s.e.area==='P00'&&w.mode==='trail'&&!s.reduced?.026*Math.sin((s.t-w.since)*22)*Math.exp(-2*(s.t-w.since)):0;
 station(g,s.e.area,s.trip.flags,swing);
 for(const [x,y]of r.light)g.light(x,y,73,'#ffb648',.12+.05*Math.sin(3*s.t+y));
 if(s.e.area==='P00')bellLink(s,g);
 inhabitants(s,g);
 if(w.mode==='trail'){
  if(followBell(s,g,partyOnFloor(s,g,w.center))){faceRoom(s);exits(s,g)}
  return
 }
 if(w.mode==='bridge'){
  const dt=s.t-w.since,wait=bridgeSeconds(s);
  if(dt>=wait&&!w.snap){w.snap=true;s.fx('kov')}
  const k=clamp((dt-wait)/(s.reduced?1.2:2.59));
  w.center=mix(w.before,w.target,ease(k));
  const team=partyOnFloor(s,g,w.center,k>0&&k<1);
  drawLoad(s,g,team);g.party(team);
  if(k===1){s.speak('finish');s.fx('odil');sceneDetail(s,endings.P02)}
  return;
 }
 drawWalk(s,g);
 if(s.boards?.fighting)return;
 // The walk can end on this very frame. Paint its targets together with
 // the new mode, even when the caller pauses to inspect the first frame.
 if(w.mode==='weigh'){g.start();balance.draw(w.load,g);return}
 if(w.mode==='counter'){g.start();drawCounter(s,g);return}
 if(['room','enter','move'].includes(w.mode))exits(s,g);
 if(w.mode==='floor'){g.hits=[];chooseFloor(s,g)}
 if(w.mode==='leave'){
  const span=s.reduced?.18:.47;
  const t=clamp((s.t-w.since-(w.fadeWhen??1.56)+span)/span);
  g.c.fillStyle='rgba(6,10,18,'+t+')';g.c.fillRect(0,0,1280,720);
 }
}
