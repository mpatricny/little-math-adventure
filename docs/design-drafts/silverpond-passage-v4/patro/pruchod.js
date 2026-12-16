// An event is a visit to a physical room. Looking round or taking a detour
// never rewinds the expedition or consumes another set of materials.
import {reviewStore,tripHost} from '../pribeh/zaznam.js';
import layout from './scenes.json' with {type:'json'};
import {main,edge,roomsOf,branches} from '../scenar/plan.js';
import {lock,track,layout as mapLayout} from '../mapa/cesty.js';


export const canWalk=e=>Boolean(e&&layout.rooms[e.area]?.plate&&(!layout.rooms[e.area].returnOnly||e.act===6));
export function snapshot(e,events){
 const flags=new Set(main.slice(0,e.key));
 if(e.branch){
  flags.add(e.branch);
  for(const id of branches[e.branch]){if(id===e.id)break;flags.add(id)}
  if(e.branch==='M00-teplo'){flags.add('MX');flags.add('M03-zpet')}
 }
 const seen=new Map();
 for(const id of flags)if(canWalk(events[id]))seen.set(roomsOf(id),id);
 return {flags,seen,goal:e.id,from:events[e.prev]?.area,fromVisit:e.prev};
}
export function ready(room,flags){
 return room.unlock&&room.unlock.split('+').every(id=>flags.has(id));
}
export function background(e,flags){
 const room=layout.rooms[e.area];
 if(e.id==='K00-domu')return 'terasa-svetla';
 if(e.area==='K00'&&!flags.has('M06')){
  if(flags.has('M02'))return 'terasa-proud';
  if(flags.has('P00-zvon'))return 'terasa-kabina';
  if(flags.has('P03-obhlidka')&&!flags.has('K01-spojky'))return 'terasa-vyhen';
 }
 return ready(room,flags)?room.repaired:room.plate;
}
export function complete(trip,e){
 trip.flags.add(e.id);
 if(e.id===trip.goal||!trip.seen.has(e.area))trip.seen.set(e.area,e.id);
}
const isShaft=(a,b)=>mapLayout.lifts.includes(edge(a,b));
export function paths(trip,e,events,rooms){
 const at=e.area,here=trip.flags.has(e.id),active=events[trip.goal];
 const outcomes=new Map();
 // Select the room's material state before deduplicating doors. A detour via
 // the guild, smith or service hall never takes the splice plates away.
 const carrying=trip.flags.has('K01-spojky')&&!trip.flags.has('P03');
 const bell=trip.flags.has('P04-zapojeni')&&!trip.flags.has('P00-zvon');
 const seeking=trip.flags.has('P03-obhlidka')&&!trip.flags.has('K01-spojky');
 const delivering=trip.flags.has('P03')&&!trip.flags.has('P04');
 const loaded=carrying?{K00:'K00-spojky',K05:'K05-spojky',P00:'P00-spojky',P01:'P01-zpet',P02:'P02-spojky',P03:'P03'}:seeking?{K00:'K00-naklad',K01:'K01-spojky'}:delivering?{P04:'P04'}:bell?{P00:'P00-zvon'}:null;
 const offer=(id,reason)=>{
  if(!id)return;
  const to=roomsOf(id);
  if(to===at||outcomes.has(to)||!rooms[at].neighbors.includes(to))return;
  if(!layout.rooms[at].doors[to]&&!isShaft(at,to))return;
  if(lock(edge(at,to),trip.flags))return;
  if(loaded?.[to]){
   id=loaded[to];
   if(!trip.flags.has(id)&&(bell||delivering||seeking&&to==='K01'||active.key<events[id].key&&e.id!==trip.goal))reason='supply';
  }
  if(!canWalk(events[id])&&id!=='F01-ruda')return;
  outcomes.set(to,{id,to,reason,shaft:isShaft(at,to)});
 };

 // Once the crystal is in the bag, these same doors lead to a homecoming,
 // not earlier supply requests. Backtracking stays within the return leg.
 if(trip.flags.has('D08')&&(e.id==='D08'||e.act===6)){
  if(here)offer(e.next,'goal');
  if(e.id!=='D08')offer(e.prev,'return');
  return [...outcomes.values()]
 }
 if(here&&e.id===trip.goal){
  offer(e.next,'goal');
  if(e.side&&e.id!=='K01'&&(e.id!=='M00-teplo'||trip.flags.has('MX')&&!trip.flags.has('K06')))offer(e.side,'extra');
 }
 // The market can also be visited directly from the terrace. The normal
 // K01 → K00 route and the optional K01 → K00 variant share one threshold.
 if(at==='K00'&&trip.flags.has('K01')&&active.key<events.P00.key){
  if(!trip.flags.has('K02'))offer('K02','extra');
  if(!trip.flags.has('K03'))offer('K03','extra');
  if(!trip.flags.has('K05'))offer('K05','extra');
 }
 if(at==='K01'&&here&&e.id==='K01'&&active.key<events.P00.key&&!trip.flags.has('K02'))offer('K02','extra');
 // Open workshop and market doors stay open if an optional request is
 // paused. Choosing the main route changes the goal, never the saved work.
 if(active.key<events.P00.key&&trip.flags.has('K01')){
  if(at==='K02'&&!trip.flags.has('K03'))offer('K03','extra');
  if(at==='K03'){
   if(!trip.flags.has('K02'))offer('K02','extra');
   offer('K00-sachta','extra');
  }
 }
 if(at==='N03'&&trip.flags.has('N03')){
  if(!trip.flags.has('NX'))offer('NX',trip.goal==='N03'?'extra':'detour');
  if(!trip.flags.has('N04')&&['N03','NX','N03-zpet'].includes(trip.goal))offer('N04','extra');
 }
 if(at==='M03'&&trip.flags.has('M03')&&!trip.flags.has('P06'))offer('P06','extra');
 if((at==='K05'||at==='M00')&&trip.flags.has('M00-teplo')&&!trip.flags.has('N00'))offer('N00','extra');
 // A child who passed the guild on the first ascent can still use the
 // same front and side entrances when returning with ore or a broken rail.
 if(trip.flags.has('K01')&&active.key>=events.P00.key){
  if(!trip.flags.has('K02'))offer('K02','detour');
  if(!trip.flags.has('K03'))offer('K03','detour');
 }
 if(trip.flags.has('M03')&&at==='M03'&&!trip.flags.has('MX'))offer('MX',trip.goal==='M03'?'extra':'detour');
 if(at==='M00'&&!trip.flags.has('N00')&&trip.flags.has('M00-teplo')&&trip.flags.has('MX')&&!trip.flags.has('K06'))offer('K05-slitina','extra');
 if(at==='K01'&&trip.flags.has('M00-teplo')&&trip.flags.has('MX')&&trip.flags.has('M05')&&!trip.flags.has('K06'))offer('K06',trip.flags.has('N00')?'detour':'extra');

 if(at==='D04'&&trip.flags.has('D04')&&!trip.flags.has('D05'))offer('D05','goal');
 if(at==='D06'&&trip.flags.has('D06')){
  if(!trip.flags.has('DX'))offer('DX',trip.goal==='D06'?'extra':'detour');
  if(!trip.flags.has('D07')&&['D06','DX','D06-zpet'].includes(trip.goal))offer('D07','extra');
 }
 if(e.id!==trip.goal){
  const returnPath=track(rooms,at,active.area,trip.flags);
  const target=returnPath[1];
  if(target)offer(target===active.area?active.id:trip.seen.get(target),'goal');
  // If a non-essential room was reached through its own exit, that exit
  // is still usable even when the main objective is elsewhere.
 }
 if(at==='K00')offer('F01-ruda','return');
 if(trip.from&&trip.from===active.area)offer(active.id,'return');
 for(const [to,id] of trip.seen)if(to!==at)offer(to===active.area?active.id:id,'return');
 // A return to a currently outstanding task must never use its earlier visit.
 if(e.id!==active.id)offer(active.id,'goal');
 return [...outcomes.values()];
}
export function advance(trip,e,exit){
 trip.from=e.area;
 trip.fromVisit=e.id;
 trip.seen.set(e.area,e.id);
 if(exit.reason==='supply'||exit.reason==='extra'||(e.id===trip.goal&&exit.reason==='goal'))trip.goal=exit.id;
 return exit.id;
}
const memory='ochoz.pruchod.1';
// This journal belongs to a single author run. In particular a preview that
// starts with a plan in hand cannot contaminate the children's adventure.
const journal=()=>tripHost()&&!tripHost().town?null:reviewStore();
export function serializeTrip(trip,visit){
 return JSON.stringify({visit,trip:{...trip,flags:[...trip.flags],seen:[...trip.seen],
  calmed:[...trip.calmed??[]],skipped:[...trip.skipped??[]]}});
}
export function recoverTrip(value,visit,events){
 try{
  const saved=JSON.parse(value);
  if(!saved||saved.visit!==visit)return;
  const t=saved.trip;
  if(!events[t.goal]||!t.flags.every(id=>events[id])||!t.seen.every(([key,id])=>events[id]?.area===key))return;
  return {...t,flags:new Set(t.flags),seen:new Map(t.seen),skipped:new Set(t.skipped),calmed:new Set(t.calmed)};
 }catch{return}
}
export function checkpoint(trip,visit){
 const store=journal();
 if(!store||!trip)return;
 const data=serializeTrip(trip,visit);
 if(store.getItem(memory)!==data)store.setItem(memory,data);
}
let pending;
export function beginTrip(e,events){
 const old=pending;
 pending=null;
 return old?.to===e.id?old.trip:recoverTrip(journal()?.getItem(memory),e.id,events)??snapshot(e,events)
}
export function continueTrip(trip,e,exit){
 pending={trip,to:advance(trip,e,exit)};
}

// Switching learning bands changes the task, not the gear or the previously explored rooms.
export function reopenTrip(trip,id){if(trip)pending={trip,to:id}}
