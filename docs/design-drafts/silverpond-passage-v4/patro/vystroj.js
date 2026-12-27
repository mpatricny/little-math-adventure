// Economy for trying the counter in the story book. No inventory or gold ever
// reaches a saved player. Only the book uses these example prices (gold coins).
import {PreparationSystem as Prep,PREPARATION_CONFIG as tune} from '../../../../src/systems/PreparationSystem';
import {damageBonusWouldHelp,resolveDamageAfterDefense,resolveProtectionAfterBlock} from '../../../../src/systems/CombatDamageSystem';
import {activeActor,blockFox,echoLoss,createParty,initialFoxPower} from './liska.js';
export const gear=['sword','shield'];
import {stock,itemSlot} from './sortiment.js';
export {stock};
export function loadout(s){
 const bag=s.trip.kit??={profiles:[]};
 if(bag.token===false){
  const owner=bag.profiles.find(p=>p.sword||p.shield);
  if(owner)owner.exchanged=true;
  delete bag.token;
 }
 const players=s.pair?2:1;
 while(bag.profiles.length<players){
  bag.profiles.push({gold:100,sword:0,shield:0,equippedWeapon:stock.sword[0].key,
   equippedShield:stock.shield[0].key,preparation:Prep.createInitialState(),attempts:[]});
 }
 return bag;
}
// A single recovered shield can be handed to either child. It upgrades the
// existing shield slot, never debits money, drops runes or lowers protection.
export function grantSurveyShield(s,player){
 const b=loadout(s),profile=b.profiles[player];
 if(!profile||b.shieldOwner!=null||(!s.pair&&player!==0))return false;
 b.shieldOwner=player;
 profile.shield=Math.max(profile.shield,stock.shield.findIndex(it=>it.key==='shield-star'));
 profile.equippedShield=stock.shield[profile.shield].key;
 return true
}

export function grantFossil(s,index){
 const b=loadout(s),profile=b.profiles[index];
 if(!profile||b.fossilOwner!=null||(!s.pair&&index!==0))return false;
 b.fossilOwner=index;
 return true
}
export function schoolFor(s,index){
 const p=loadout(s).profiles[index];
 const opt=s.options.players?.[index]||s.options;
 p.studies??={};
 return p.studies[opt.band]??=s.school(opt.band);
}
export function offer(s,index,k){
 const bag=loadout(s),profile=bag.profiles[index];
 if(!profile||!gear.includes(k))return;
 const tier=profile[k]+1;
 if(tier>=stock[k].length)return;
 const item=stock[k][tier];
 const token=!profile.exchanged&&tier===1;
 return {item,tier,token,canBuy:token||profile.gold>=item.price};
}
export function upgrade(s,index,k){
 const deal=offer(s,index,k);
 if(!deal?.canBuy)return false;
 const {item,tier,token}=deal,bag=loadout(s),p=bag.profiles[index];
 if(token)p.exchanged=true;
 else p.gold-=item.price;
 p[k]=tier;p[itemSlot(k)]=item.key;
 return true;
}
export function training(s,index,kind){
 const p=loadout(s).profiles[index];
 if(!p||!gear.includes(kind)||!Prep.hasRequiredEquipment(p,kind))return;
 const qs=schoolFor(s,index).prep(tune.maxProblems);
 if(!qs.length)return;
 return {type:'practice',index,kind,qs,q:qs[0],solved:0,turn:0,limit:Math.min(tune.initialProblems,qs.length),since:s.t};
}
export function record(s,a,value){
 if(a.last||a.end||!a.q.values.includes(value))return false;
 const p=loadout(s).profiles[a.index],practice=a.type==='practice';
 const correct=value===a.q.result,elapsed=Math.max(0,s.t-a.since);
 const context=practice?'shop_prep_'+a.kind:a.fox?'battle_pet':'battle';
 const serial=schoolFor(s,a.index).record(a.q,correct,elapsed,context);
 p.attempts.push({key:a.q.key,context,correct,elapsed,serial});
 a.last={correct,when:s.t,value,index:a.index};
 a.turn++;
 if(practice){
  if(correct)a.solved++;
  else if(a.limit<Math.min(tune.maxProblems,a.qs.length))a.limit++;
  a.end=a.solved>=tune.maxCharges||a.turn>=a.limit;
  if(a.end&&a.solved>0)Prep.prepare(p,a.kind,a.solved);
 }else{
  // Disperse waves frightening the bat. Defend against a returning echo, then
  // consume at most one useful charge on the active child's own equipment.
  if(correct){
   const basic=stock.sword[p.sword].power+Number(s.trip.kit.fossilOwner===a.index);
   const boost=tune.effects.sword.damagePerCharge;
   const bonus=!a.fox&&damageBonusWouldHelp(basic,boost,0)
     ?Prep.consume(p,'sword').bonus:0;
   // Match the untrained fox turn to one wave, independent of how many
   // attempts were misses. Retain every point gained during this walk.
   const echoDefense=a.fox?Math.max(0,initialFoxPower-stock.sword[0].power):0;
   const wave=resolveDamageAfterDefense(a.fox?activeActor(a).power:basic+bonus,echoDefense);
   if(bonus)a.last.rune='sword';
   a.rest=Math.max(0,a.rest-wave.damage);
   a.solved++;
  }
  if(a.rest>0&&(!correct||a.fox)){
   const prep=Prep.getState(p);
   const incoming=stock.shield[0].power+2-stock.shield[p.shield].power;
   const residual=resolveProtectionAfterBlock(blockFox(a,incoming),0,prep.kind==='shield'?
     {charges:prep.charges,blockPerCharge:tune.effects.shield.blockPerCharge}:null);
   if(residual.preparedBlock){Prep.consume(p,'shield');a.last.rune='shield'}
   a.last.echo=true;
   // Steadying the lantern brings the call a little closer. A missed answer
   // never advances progress or awards a new solve.
   if(correct)a.rest=Math.max(0,a.rest-(2-residual.damage));
   else echoLoss(a,residual.damage);
  }
  a.end=a.rest===0;
 }
 return true;
}
// Equipment can scatter more than one wave per answer. Show how much of
// the obstruction is gone, independent of the number of submitted attempts.
export function boardProgress(a){
 if(a.type==='practice')return Math.min(a.limit,a.turn+Number(!a.last));
 return Math.floor((a.max-a.rest)*a.limit/a.max);
}
export function encounter(s,total){
 const n=total*stock.sword[0].power;
 return {type:'encounter',...createParty(s),index:0,fox:false,max:n,rest:n,turn:0,limit:total,solved:0,
   q:schoolFor(s,0).next(),since:s.t};
}
export function again(s,a){
 if(a.end||!a.last)return;
 a.last=null;a.since=s.t;
 if(a.type==='practice')a.q=a.qs[a.turn];
 else{
  // Player A, B and their own foxes, in the same order as in the ascent.
  const count=s.pair?2:1;
  a.index=a.turn%count;a.fox=!!(Math.floor(a.turn/count)%2);
  a.q=schoolFor(s,a.index).next();
 }
}
