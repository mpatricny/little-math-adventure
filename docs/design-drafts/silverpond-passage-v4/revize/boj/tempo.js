import {PersonalBattleBonuses} from '../../../../../src/systems/PersonalBattleBonuses';
import {CoopSessionManager} from '../../../../../src/systems/CoopSessionManager';

// The same immutable per-player reference as BattleScene. No substitute time
// for a new player and no victory/payout call. Carry just the original pace
// across a visit interrupted while the next stone is being chosen.
export function miningPace(profiles,previous){
 const coop=CoopSessionManager.getInstance();
 const personal=profiles.snapshots().map(({mathStats},i)=>{
  const data=mathStats.masteryData;
  const saved=previous?.[i];
  const bonus=new PersonalBattleBonuses(data,coop.getFoxProgressForMastery(data),saved?'resume':'start');
  if(saved)bonus.restoreCheckpoint({...bonus.exportCheckpoint(),baselines:saved});
  return bonus;
 });
 return {
  answer:(owner,evidence)=>personal[owner-1].answer(evidence),
  refs:()=>personal.map(bonus=>bonus.exportCheckpoint().baselines)
 };
}
