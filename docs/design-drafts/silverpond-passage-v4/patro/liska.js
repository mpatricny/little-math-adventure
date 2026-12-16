// Book-only encounter adapter. A lesson supplies evidence, not a UI flag.
// The same FoxAbilitySystem used by BattleScene decides which moves work,
// spends them once per owner, and applies shields before shop preparation.
import {FoxAbilitySystem,FOX_ABILITY_IDS} from '../../../../src/systems/FoxAbilitySystem';
import {getPetAttackPower,CATACOMB_FOX_PET} from '../../../../src/systems/CatacombPetProgress';
import pets from '../../../../public/assets/data/pets.json';
import {firstBonus,pupil,recordKey} from '../cech/zaznam.js';

export const moves=FOX_ABILITY_IDS;
const fox=pets.find(p=>p.id===CATACOMB_FOX_PET);
const owner=i=>i?'B':'A';
const initial={catacombFoxBonus:firstBonus};
export const initialFoxPower=getPetAttackPower(fox,initial);
export function createParty(s){
 const seats=Array.from({length:s.pair?2:1},(_,i)=>({
  id:owner(i),profileId:recordKey(s,i),player:pupil(s,i)?.previous.player??initial
 }));
 const actors=Object.fromEntries(seats.map(({id,player})=>[id,{
  foxEquipped:true,hp:5,maxHp:5,power:getPetAttackPower(fox,player)
 }]));
 const book=new FoxAbilitySystem('ozvena-'+s.id,seats,()=>true);
 return {actors,book};
}
const phase=a=>({
 phase:a.end?'victory':'player_turn',paused:!!a.cancel,busy:!!a.last,
 owners:a.actors,targets:[{id:'echo',hp:a.rest}]
});
export const activeActor=a=>a.actors[owner(a.index)];
export const moveState=a=>a.book.readOwner(owner(a.index),phase(a));
export function cast(s,a,move){
 if(a?.type!=='encounter'||a.end||a.cancel||a.last||!moves.includes(move))return false;
 const result=a.book.useAbility(owner(a.index),move,phase(a),'echo');
 if(!result.ok)return false;
 const {after,amount}=result.effect;
 a.spell={move,amount,at:s.t,index:a.index};
 if(move==='heal')activeActor(a).hp=after;
 if(move==='strike'){
  a.rest=after;
  // A final strike succeeds without counting the pending expression.
  if(!after){a.end=true;a.last={finish:true,when:s.t,index:a.index}}
 }
 return true;
}
export function blockFox(a,incoming){
 const {blocked,damage}=a.book.absorbDamage(owner(a.index),incoming);
 a.last.protected=blocked;
 return damage;
}
export function echoLoss(a,damage){
 // This is a repeatable, optional rehearsal. It cannot knock out a pupil.
 // The last heart always stays lit and there is no loss of earned progress.
 const p=activeActor(a);
 const hurt=Math.min(damage,p.hp-1);
 p.hp-=hurt;
 a.last.lost=hurt;
}
