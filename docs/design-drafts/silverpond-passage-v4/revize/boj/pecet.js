import {initialGear} from './dilna.js';
import {PreparationSystem} from './priprava.js';
import {offerFor,itemSlot} from '../../patro/sortiment.js';

const gearOf=row=>({...initialGear,preparation:row?.rune,...row?.kit});
const kinds=['sword','shield'];
// A charge can be spent in combat. A trade permanently equips the next
// item instead. Keep the two independent, including across stale tabs.
export function keepUpgrades(row,owned){
 let result=row;
 for(const kind of kinds){
  const keep=offerFor(owned?.kit,kind)?.item;
  if(!keep||keep.power<=(offerFor(gearOf(row),kind)?.item.power??0))continue;
  result={...result,kit:{...result.kit,[itemSlot(kind)]:keep.key}};
 }
 return result;
}

// One existing F02 receipt may predate permanent equipment. Convert it
// once, retaining any preparation the player already has in that save.
export function convertedSeal(cache){
 const prior=cache.get('sealF02');
 if(!prior||prior.item||!kinds.includes(prior.kind)||!/^([01])-[A-E]$/.test(prior.seat))return;
 const row=cache.get(prior.seat);
 const offer=offerFor(gearOf(row),prior.kind);
 if(!row||!offer||row.expedition)return;
 return exchangePatch(row,prior,offer.next??offer.item);
}
function exchangePatch(row,receipt,item){
 const before={...row.kit};
 if(!before.preparation&&row.rune)before.preparation=row.rune;
 return {sealF02:{...receipt,item:item.key},[receipt.seat]:{
  ...row,kit:{...before,[itemSlot(receipt.kind)]:item.key}
 }};
}

export function forgeDoor(trainingCache,asBand){
 function read(options,cache,unavailable){
  const {looks,limit,bandB}=options;
  const bands=[asBand(limit),asBand(bandB||limit)].slice(0,looks?.length===2?2:1);
  const receipt=cache?.get('sealF02');
  const players=bands.map((band,index)=>{
   const row=cache?.get(index+'-'+band),player=gearOf(row);
   const preparation=PreparationSystem.getState(player);
   const offers=Object.fromEntries(kinds.map(kind=>[kind,offerFor(player,kind)]));
   const available=Object.fromEntries(kinds.map(kind=>[kind,!unavailable&&!receipt&&!!offers[kind]?.next]));
   return {owner:index+1,band,weapon:player.equippedWeapon,shield:player.equippedShield,preparation,
    offers,available,sword:available.sword,shieldAvailable:available.shield};
  });
  return {claimed:!!receipt,owner:receipt?.owner??null,kind:receipt?.kind??null,players};
 }
 function checked({sealId='F02',runId}){
  return sealId==='F02'&&(runId==null||typeof runId==='string'&&/^[a-z0-9-]{1,64}$/i.test(runId));
 }
 function sealChoices(options={}){
  if(!checked(options))return {...read(options,null,true),reason:'invalid'};
  try{
   const cache=trainingCache(options.runId);
   cache.refresh();
   return read(options,cache);
  }catch{return {...read(options,null,true),reason:'storage-error'}}
 }
 async function redeemSeal(options={}){
  const {owner,kind}=options;
  const deny=reason=>({...sealChoices(options),ok:false,reason});
  if(!checked(options)||!Number.isInteger(owner)||!kinds.includes(kind))return deny('invalid');
  try{
   const cache=trainingCache(options.runId);
   function commit(){
    // Re-read after the origin-wide lock. A retry in another tab cannot
    // apply the same seal to a different owner, band or piece of equipment.
    cache.refresh();
    const state=read(options,cache);
    if(state.claimed)return {...state,ok:false,reason:'claimed'};
    const selected=state.players[owner-1];
    if(!selected)return {...state,ok:false,reason:'invalid'};
    const {band}=selected,seat=(owner-1)+'-'+band;
    const row=cache.get(seat)??{band},player=gearOf(row);
    const offer=offerFor(player,kind);
    if(!offer?.next)return {...state,ok:false,reason:offer?'full':'unavailable'};
    cache.commit(exchangePatch(row,{owner,kind,seat},offer.next));
    return {...read(options,cache),ok:true};
   }
   if(!cache.persisted)return commit();
   if(!globalThis.navigator?.locks)return deny('storage-error');
   return await navigator.locks.request(cache.lock,commit);
  }catch{return deny('storage-error')}
 }
 return {sealChoices,redeemSeal};
}
