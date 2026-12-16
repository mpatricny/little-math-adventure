import {incomingPlan} from './odolnost.js';
import {createEncounterCatalog} from '../../../../../src/systems/EncounterCatalog';
import {getPlayerAttackDamageMultipliers} from '../../../../../src/systems/CombatAttackSystem';
import {resolveDamageAfterDefense,resolveDirectDamage} from '../../../../../src/systems/CombatDamageSystem';
import {getPetAttackPower,CATACOMB_FOX_PET} from '../../../../../src/systems/CatacombPetProgress';
import {getFoxJourney} from '../../../../../src/systems/FoxAbilitySystem';
import {PREPARATION_CONFIG} from '../../../../../src/systems/PreparationSystem';
import {PERSONAL_BONUS_CONFIG} from '../../../../../src/systems/PersonalBattleBonuses';
import {calculateShieldAnswerBlock} from '../../../../../src/systems/ShieldBlockSystem';
import {applyProblemComplexityDamage,isGenuineThreeOperandProblem} from '../../../../../src/systems/ProblemComplexity';
import {ProblemDatabase} from '../../../../../src/systems/ProblemDatabase';
import {getPracticeSelection} from '../../../../../src/systems/PracticeProgress';
import {getLearningFrontier} from '../../../../../src/systems/LearningProgress';

function complexity({mathStats,kit}){
 const data=mathStats.masteryData;
 const target=getPracticeSelection(data,kit).targetId??getLearningFrontier(data);
 const example=ProblemDatabase.getInstance().getProblemsForForm(target,'result_unknown').find(isGenuineThreeOperandProblem);
 return example?applyProblemComplexityDamage({...example,damageMultiplier:1}).damageMultiplier:1;
}

// Estimate the opening against an existing, homogeneous catalog roster once.
// No problems are drawn, equipment consumed or attempts recorded. A perfect
// fast answer is an upper estimate here, never a bonus awarded to either seat.
export function strongerOpponent(tables,players,foes){
 if(!players?.length)return false;
 const [{hp,attack,defense}]=foes;
 const damage=raw=>resolveDamageAfterDefense(raw,defense).damage;
 const quick=PERSONAL_BONUS_CONFIG.quickAttackDamage;
 let ordinary=0,fast=0,allGuarded=true;
 for(const profile of players){
  const player=profile.kit,effort=complexity(profile);
  const sword=tables.items.find(item=>item.id===player.equippedWeapon&&item.type==='weapon');
  const shield=tables.items.find(item=>item.id===player.equippedShield&&item.type==='shield');
  const guard=shield&&calculateShieldAnswerBlock(shield.blockPower??shield.blockAttempts??1,attack,true,false,false);
  if(!guard||guard<attack)allGuarded=false;
  const powers=getPlayerAttackDamageMultipliers(player.attack);
  if(sword?.mathProblemType)powers.push(sword.damageMultiplier||1);
  const prep=player.preparation;
  const rune=sword&&prep?.kind==='sword'&&prep.charges>0?PREPARATION_CONFIG.effects.sword.damagePerCharge:0;
  const base=powers.reduce((sum,n)=>sum+n*effort,rune);
  // Neither an overkill nor the second hero's sword spills into a new target.
  ordinary+=Math.min(hp,damage(base));
  fast+=Math.min(hp,damage(base+powers.length*quick));
  const fox=player.activePet===CATACOMB_FOX_PET&&tables.pets.find(pet=>pet.id===CATACOMB_FOX_PET);
  if(fox){
   const power=getPetAttackPower(fox,player)*effort;
   ordinary+=Math.min(hp,damage(power));
   fast+=Math.min(hp,damage(power+quick))+Math.min(hp,resolveDirectDamage(getFoxJourney(player).powers.strike).damage);
  }
 }
 // Also avoid a short fight where even an ordinary block negates every
 // counterattack. A strong partner alone must not penalize a beginner.
 const total=foes.length*hp;
 return fast>=total||allGuarded&&ordinary*2>=total;
}

// Estimate one round, in TurnManager order. Compare perfect ordinary and
// perfect quick answers only. No drawing, grading or reacting to elapsed time.
// Cap the reference at the entry weapon and ignore prepared runes and spells:
// buying a better sword or using a special always gives a real advantage.
function actions(tables,players){
 const heroes=[],pets=[];
 const ceiling=tables.items.find(item=>item.id==='sword_silverpond_depth').damageMultiplier;
 for(const profile of players){
  const player=profile.kit,effort=complexity(profile);
  const sword=tables.items.find(item=>item.id===player.equippedWeapon&&item.type==='weapon');
  const powers=getPlayerAttackDamageMultipliers(player.attack);
  if(sword?.mathProblemType)powers.push(Math.min(ceiling,sword.damageMultiplier||1));
  const owner=heroes.length;
  heroes.push({owner,values:powers});
  const fox=player.activePet===CATACOMB_FOX_PET&&tables.pets.find(pet=>pet.id===CATACOMB_FOX_PET);
  if(fox)pets.push({owner,values:[getPetAttackPower(fox,player)*effort]});
  for(let i=0;i<powers.length;i++)powers[i]*=effort;
 }
 return [...heroes,...pets];
}
export function roundAttacks(tables,players,defense){
 const attacks=actions(tables,players).map(action=>action.values);
 const output=bonus=>attacks.map(powers=>resolveDamageAfterDefense(
  powers.reduce((sum,n)=>sum+n+bonus,0),defense).damage);
 return {ordinary:output(0),fast:output(PERSONAL_BONUS_CONFIG.quickAttackDamage)};
}

// Several opponents do not share an HP pool. An overkill is lost even if
// a second foe remains. Check both focus-fire and split targeting up front.
function turns(power,hp,count,players,split,stop,lastStand){
 const left=Array(count).fill(hp);
 for(let round=1;round<=stop;round++){
  for(let i=0;i<power.length;i++){
   const preferred=split?i%players:0;
   const index=left[preferred]>0?preferred:left.findIndex(n=>n>0);
   left[index]-=power[i];
   if(left[index]<=0&&lastStand){left[index]=1;lastStand=false}
   if(left.every(n=>n<=0))return {round,step:i+1};
  }
 }
 return {round:stop+1,step:power.length};
}
export function pacedHp(attack,count,seats,[fastGoal,normalGoal],scale,lastStand=false){
 const total=attack.fast.reduce((a,b)=>a+b,0);
 const max=Math.max(1,Math.ceil(total*normalGoal/count/scale));
 let best=1,score=Infinity;
 for(let base=1;base<=max;base++){
  const hp=Math.ceil(base*scale);
  let cost=0;
  for(const split of count>1&&seats>1?[true,false]:[false]){
   for(const [power,goal] of [[attack.fast,fastGoal],[attack.ordinary,normalGoal]]){
    const {round,step}=turns(power,hp,count,seats,split,normalGoal+1,lastStand);
    // Prefer a complete final pair, including the foxes if possible.
    cost+=Math.abs(round-goal)*(power===attack.ordinary?26:19)+Math.max(0,fastGoal-round)*40;
    // Without a speed bonus, leave room for both partners to defend.
    if(power===attack.ordinary&&round<seats+1&&normalGoal>seats)cost+=42;
    if(step<seats)cost+=round<=fastGoal?24:6;
    cost+=(power.length-step)*.36;
   }
  }
  if(cost<score||cost===score&&hp<=total*(fastGoal-.08)/count){score=cost;best=base}
 }
 return best;
}

export function paceEncounter(tables,room,players,input){
 const policy=tables.encounters.mountain,stage=policy.rooms[room];
 if(!stage||!players?.length||!players.every(row=>row.kit&&row.mathStats?.masteryData))return;
 const coop=players.length===2,goals=policy.tiers[stage.tier];
 const fit=(phases,count)=>incomingPlan(tables,players,actions(tables,players),phases,count,stage.tier);
 const calibrate=(actor,count,scale,target)=>{
  const attack=roundAttacks(tables,players,actor.defense);
  // A very weak opening should not turn into a stalemate against armour.
  if(attack.ordinary.every(n=>n===0)){
   actor.defense=0;
   Object.assign(attack,roundAttacks(tables,players,0));
  }
  actor.hp=pacedHp(attack,count,players.length,target,scale,actor.ability==='last_stand');
 };
 if(input.enemyDefs){
  const actor={...input.enemyDefs[0]};
  calibrate(actor,players.length,1,goals);
  input.enemyDefs=[actor];return fit([actor],players.length);
 }
 const catalog=createEncounterCatalog(tables.encounters,{core:tables.enemies});
 const encounter=catalog.getJourneyEncounterById(input.encounterId);
 const tuning=tables.encounters.multiplayerPolicies[encounter.multiplayerPolicy];
 if(encounter.bossId){
  const boss=tables.encounters.bosses[encounter.bossId];
  if(stage.phases.length!==boss.phases.length)throw Error('Chybí část souboje.');
  boss.phases.forEach((phase,i)=>calibrate(phase,1,coop?tuning.bossHpScale:1,stage.phases[i]));
  return fit(boss.phases.map(p=>({...p,hp:coop?Math.ceil(p.hp*tuning.bossHpScale):p.hp})),1);
 }else{
  const {enemies}=catalog.resolveJourneyEncounter(encounter.id,coop?'coop':'solo');
  if(!enemies.every(e=>e.id===enemies[0].id))throw Error('Nejednotná skupina.');
  const actor=tables.enemies.find(item=>item.id===enemies[0].id);
  calibrate(actor,enemies.length,coop&&tuning.nonBossStrategy==='scale-full-roster'?tuning.nonBossHpScale:1,goals);
  const updated=createEncounterCatalog(tables.encounters,{core:tables.enemies}).resolveJourneyEncounter(encounter.id,coop?'coop':'solo');
  return fit([updated.enemies[0]],updated.enemies.length);
 }
}
