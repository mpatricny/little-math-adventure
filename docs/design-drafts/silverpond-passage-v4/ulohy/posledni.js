import {lastRoute,rails} from '../rails.js';
import {shuffle,pick} from '../../../../src/systems/puzzles/PuzzleRandom';

// Keep the exact approved route. The shelf, crane starting point,
// last split and ruler can vary. Every stone is physically unique.
export function crossing(ctx){
 const {profile,seed,rng}=ctx;
 const order=xs=>seed?shuffle(xs,rng):xs.slice();
 const rack=seed?pick([1,2,3],rng):1;
 const start=seed?profile.tier===1?rack-1:rack+pick(profile.tier===2?[1,2]:[3,4],rng):3;
 const end=seed?profile.tier===1?2:pick([1,3],rng):3;
 const route={...lastRoute,stock:order([end,2,4-end,4,'switch','switch']),crane:{...lastRoute.crane,start,rack,
  stock:order([4-rack,4,rack-start,'take','take','put','put'])}};
 const sign=n=>(n<0?'−':'+')+Math.abs(n);
 const offset=profile.max>=20?route.first:0;
 const r={kind:'lastRail',route,offset,stock:[...route.stock,...route.crane.stock]};
 return {rounds:[r],example:'Vozík stojí na '+offset+', kleště na '+(offset+route.crane.start)+'. Polož kolej do mezer '+route.gaps.map(i=>i+offset).join(' a ')+'.',
 solution:'Vozík +2 a výhybka. Kleště '+sign(rack-start)+', nahoru, '+sign(4-rack)+', dolů. Vozík +4 a výhybka. Kleště nahoru, +4, dolů. Vozík '+sign(end)+', '+sign(4-end)+'. Kolo se vrátí do brašny.'};
}
export function answer(r){
 const bank=r.stock.slice(),{rack,start}=r.route.crane;
 const end=bank.slice(0,6).find(n=>n===1||n===3)??2;
 return [2,'switch',rack-start,'take',4-rack,'put',4,'switch','take',4,'put',end,4-end].map((n,i)=>{
  const driver=i<2||i===6||i===7||i>10;
  const slot=bank.findIndex((v,j)=>v===n&&(j<r.route.stock.length)===driver);
  if(slot<0)throw Error('Chybí kámen pro poslední kolej');
  bank[slot]=null;
  return slot;
 });
}
// Execute the original state machine without a renderer to validate the
// printed solution. No independent simulator or hard-coded answer check.
export function inspect(r,order){
 if(!Array.isArray(order)||order.some(i=>!Number.isInteger(i)||i<0||i>=r.stock.length)||new Set(order).size!==order.length)return {correct:false,reason:'stone'};
 if(!order.length)return {correct:false,reason:'empty'};
 const noop=()=>{};
 const rig=rails({route:r.route,level:3,limit:r.offset?20:10,art:{},unloadAtStation:true,sound:noop,burst:noop,fail:noop,win:noop});
 const put=(x,y)=>{rig.down(x,y);rig.up(x,y)};
 for(const i of order)put(rig.trayX(i),rig.trayY);
 put(rig.playX,rig.rowY);
 const steps=[];
 for(let n=0;n<550;n++){
  rig.update(.08);
  const a=rig.debug();
  if(steps.at(-1)!==a.cargo)steps.push(a.cargo);
  if(a.won||a.mode==='error')return {correct:a.won,reason:a.problem||null,steps};
 }
 return {correct:false,reason:'timeout'};
}
