import {PreparationSystem} from './priprava.js';

// The same disposable profile travels between the two city doors, the mine
// and BattleScene. Never transport a player's identity or the full save slot.
export const initialGear=Object.freeze({
 equippedWeapon:'sword_silverpond_depth',equippedShield:'shield_silverpond_depth'
});
const fields=['coins','equippedWeapon','equippedShield','preparation','catacombFoxBonus','catacombPetUpgrades',
 'catacombFoxJourney','activePet','maxHp','attack','mana','crystals','dailyProgressLog'];
export function kitOf(p){
 return Object.fromEntries(fields.filter(k=>p?.[k]!==undefined).map(k=>[k,p[k]]));
}
export function admitKit(p,kit){
 Object.assign(p,kitOf(kit));p.hp=p.maxHp;
}

// The expedition host imports this module directly under Node. No DOM, game
// singleton, account, profile name, saved slot or persistent battle checkpoint.
const foxAbilities=['shield','heal','strike'];
const validTarget=id=>/^(?:[A-H][1-4]|comparison_symbols)$/.test(id);
function foxJourney(source){
 if(source?.version!==1)return;
 const ids=new Map(),progress={version:1,awards:{}};
 // Only equality of two receipts matters in the game. Replace identifiers
 // with local numbers, keeping the distinction between tiers and duplicates.
 function receipt(r){
  if(typeof r?.evidenceId!=='string'||!r.evidenceId.trim()||!Number.isFinite(r.earnedAt)||r.earnedAt<=0)return;
  if(!ids.has(r.evidenceId))ids.set(r.evidenceId,'r'+(ids.size+1));
  return {evidenceId:ids.get(r.evidenceId),earnedAt:r.earnedAt};
 }
 for(const [target,tiers] of Object.entries(source.awards??{})){
  if(!validTarget(target))continue;
  for(const tier of ['I','II']){
   const r=tiers?.[tier],value=receipt(r);
   if(!value)continue;
   if(r.allocation===null||foxAbilities.includes(r.allocation))value.allocation=r.allocation;
   else if(r.allocation!==undefined)continue;
   (progress.awards[target]??={})[tier]=value;
  }
 }
 for(const key of foxAbilities){
  const lesson=source.lessons?.[key],value=receipt(lesson);
  if(value&&typeof lesson.targetId==='string'&&validTarget(lesson.targetId)){
   (progress.lessons??={})[key]={...value,targetId:lesson.targetId};
  }
 }
 return progress;
}

export function expeditionKit(player={}){
 const result={};
 for(const field of ['level','hp','maxHp','attack','defense','potions','catacombFoxBonus']){
  const value=player[field];
  if(Number.isSafeInteger(value)&&value>=0)result[field]=value;
 }
 if(player.attackPowerVersion===1)result.attackPowerVersion=1;
 if(['healthy','přizabitý'].includes(player.status))result.status=player.status;
 if(typeof player.hasPotionSubscription==='boolean')result.hasPotionSubscription=player.hasPotionSubscription;
 // Only item ids, never an item object or its human-readable description.
 for(const [field,prefix] of [['equippedWeapon','sword'],['equippedShield','shield'],['equippedHelmet','helmet'],['equippedArmor','armor']]){
  const value=player[field];
  if(value===null||typeof value==='string'&&value.startsWith(prefix+'_')&&
     /^(wooden|iron|reinforced|steel|golden|silverpond_(tide|pearl|depth))$/.test(value.slice(prefix.length+1)))result[field]=value;
 }
 if(player.preparation)result.preparation=PreparationSystem.getState({preparation:player.preparation});
 const pet=id=>typeof id==='string'&&/^pet_catacomb_[A-E]$/.test(id);
 const enemy=id=>typeof id==='string'&&/^catacomb_creature_[A-E]$/.test(id);
 if(player.activePet===null||pet(player.activePet))result.activePet=player.activePet;
 if(Array.isArray(player.ownedPets))result.ownedPets=player.ownedPets.filter(pet);
 if(Array.isArray(player.unlockedPets))result.unlockedPets=player.unlockedPets.filter(enemy);
 if(player.catacombPetUpgrades){
  result.catacombPetUpgrades=Object.fromEntries(Object.entries(player.catacombPetUpgrades)
   .filter(([id,value])=>(pet(id)||enemy(id)||/^[A-H]$/.test(id))&&Number.isSafeInteger(value)&&value>=0));
 }
 const journey=foxJourney(player.catacombFoxJourney);
 if(journey)result.catacombFoxJourney=journey;
 return result;
}

// Runtime-only contents of the expedition purse. No objects or identifiers
// from the household's crystal inventory enter these temporary slots.
export function tripKit(player={}){
 const value=expeditionKit(player);
 const amount=x=>Number.isSafeInteger(x)&&x>=0?x:0;
 if(player.coins)value.coins=Object.fromEntries(['copper','silver','gold','pouch'].map(k=>[k,amount(player.coins[k])]));
 if(player.mana!=null)value.mana=amount(player.mana);
 for(const [type,slot] of [['sword','equippedWeapon'],['shield','equippedShield']]){
  if(['amber','star','iron'].some(kind=>player[slot]===type+'-'+kind))value[slot]=player[slot];
 }
 return value;
}
