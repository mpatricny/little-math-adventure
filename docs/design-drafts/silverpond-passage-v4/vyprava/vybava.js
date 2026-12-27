import {tripKit} from '../revize/boj/dilna.js';
import {localItem} from '../patro/sortiment.js';
import {recordExchange} from '../patro/zetony.js';

// Keep equipment throughout this exact party's walk. The parent drains its
// receipts before loading either profile, so the two currencies and confirmed
// fox allocations always start at the account's latest revision.
export function townInventory(expedition,progress){
 const key='vyprava.dilna.v1';
 let held={};
 try{held=JSON.parse(progress.getItem(key))||{}}catch{}
 const {profiles}=expedition;
 function apply(){
  profiles.forEach((profile,i)=>{
   const saved=held['kit'+i];
   if(saved){
    const current=profile.kit;
    // A pre-city checkpoint can omit the wallet, mana and all fox lessons.
    // It may supply local equipment, but cannot clear fields it never knew.
    const kit=tripKit(saved);
    profile.kit={...current,...kit,level:Math.max(current.level||1,kit.level||1)};
    for(const field of ['coins','mana','maxHp','attack']){
     if(current[field]!==undefined)profile.kit[field]=current[field];
    }
    for(const slot of ['equippedWeapon','equippedShield']){
     if(localItem(current[slot]))profile.kit[slot]=current[slot];
    }
    if(current.catacombFoxJourney){
     const remote=current.catacombFoxJourney,here=kit.catacombFoxJourney??{};
     const awards={...remote.awards};
     for(const [target,tiers] of Object.entries(here.awards??{}))awards[target]={...tiers,...awards[target]};
     profile.kit.catacombFoxJourney={version:1,awards,lessons:{...remote.lessons,...here.lessons}};
     profile.kit.catacombFoxBonus=Math.max(current.catacombFoxBonus??0,kit.catacombFoxBonus??0);
    }
   }
  });
 }
 apply();
 const seat=k=>/^[01]-[A-E]$/.test(k);
 function commit(patch){
  const next={...held};
  for(const [k,v] of Object.entries(patch)){
   if(seat(k))next['kit'+k[0]]=tripKit(v.kit);
   else next[k]=v;
  }
  const row=JSON.stringify(next);
  if(row!==JSON.stringify(held)){
   progress.setItem(key,row);
   if(progress.getItem(key)!==row)throw Error('Výbava se neuložila.');
   held=next;
  }
 }
 const inventory={
  persisted:false,counter:key+'.pult',refresh(){},
  get:k=>seat(k)?profiles[Number(k[0])]:/^exchange[01]$/.test(k)?profiles[Number(k.at(-1))]?.exchange:held[k],
  commit(patch){commit(patch);apply()}
 };
 function openBoard(room,stone){
  const channel=expedition.openBoard(room,stone);
  return {...inventory,
   get:k=>k.startsWith('pace-')?channel.get(k):inventory.get(k),
   save(keys,rows,delivery){
    if(!Array.isArray(rows)||keys.length!==rows.length)return false;
    if(keys.every(k=>k.startsWith('pace-')))return channel.save(keys,rows);
    const patch=Object.fromEntries(keys.map((k,i)=>[k,rows[i]]));
    if(delivery){
     patch.delivery=recordExchange(inventory.get,rows,delivery);
     if(!patch.delivery)return false;
    }
    const crystals=keys.every(k=>k.startsWith('web-')||k.startsWith('draft-'));
    if(!crystals&&(!keys.every(seat)||!channel.save(keys,rows)))return false;
    try{commit(patch);return true}catch{return false}
   }
  };
 }
 return {inventory,openBoard};
}
