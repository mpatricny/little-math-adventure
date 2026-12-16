import {SaveSystem as slots} from '../../cech/pamet.js';
import {playerIdentity} from '../../../../../src/systems/PlayerIdentity';

// SaveSystem.ts and the remote synchronizer are excluded by the bundler. These
// are short-lived sample slots, also for the fox's compare-and-swap checkpoints.
const observers=new Set();
const revisions=new Map();
const changed=i=>{revisions.set(i,(revisions.get(i)??0)+1);for(const listener of observers)listener('slots')};
export const SaveSystem=Object.freeze({
 ...slots,
 save(...args){
  const saved=slots.save(...args);
  if(saved)changed(args[0]);
  return saved;
 },
 revision:i=>revisions.get(i)??0,
 observeChanges(listener){observers.add(listener);return ()=>observers.delete(listener)},
 getProfileIdentity:(player,index)=>playerIdentity(player,index??0),
 writeFoxAbilityCheckpoint(index,id,next,expected,live){
  const stored=slots.readSnapshot(index),previous=stored?.player.foxAbilityBattle;
  if(!id||stored?.player.gameplayProfileId!==id||live&&live.player.gameplayProfileId!==id)return false;
  if(expected?previous?.battleId!==expected.battleId||previous?.revision!==expected.revision:previous!==undefined)return false;
  if(!Object.values(next.ledger.owners).some(owner=>owner?.profileId===id))return false;
  const {player,mathStats}=live??stored;
  player.foxAbilityBattle=structuredClone(next);
  const saved=slots.save(index,player,mathStats);
  if(saved)changed(index);
  return saved;
 }
});
