import {createEncounterCatalog} from '../../../../../src/systems/EncounterCatalog';
import {strongerOpponent,paceEncounter} from './obtiznost.js';

// A disposable actor dressing, never a regional enemy catalog. Statistics
// always come from the original core id, turns and scaling from BattleScene.
export function prepareEncounter(tables,room,art,appearance,players,chooseStrong=strongerOpponent){
 const result=resolve(tables,room,art,appearance,players,chooseStrong);
 const forecast=paceEncounter(tables,room,players,result.input);
 if(forecast)result.forecast=forecast;
 return result;
}
function resolve(tables,room,art,appearance,players,chooseStrong){
 const route=tables.encounters.mountain.rooms[room];
 const source=createEncounterCatalog(tables.encounters,{core:tables.enemies});
 const get=enemyId=>source.resolveEnemy({source:'core',enemyId});
 const mode=players?.length===2?'coop':'solo';
 const elite=id=>tables.enemies.find(enemy=>enemy.baseEnemyId===id&&enemy.rank==='elite').id;
 if(room==='R01'){
  const crab=get(route.enemyId);
  // The direct R01 input uses CoopSessionManager's extra crab. Keep its
  // approved appearance even when borrowing the stronger catalog sibling.
  if(!chooseStrong(tables,players,Array(players?.length||1).fill(crab)))return {input:{enemyDefs:[crab]},borrowedFrom:null};
  const deep=get(elite(crab.id));
  const displayed={...deep,name:crab.name,spriteKey:crab.spriteKey,animPrefix:crab.animPrefix,scale:crab.scale};
  for(const key of ['rank','baseEnemyId','frameTopInset','battleScale','battleOffsetX','battleOffsetY'])delete displayed[key];
  return {input:{enemyDefs:[displayed]},borrowedFrom:deep.id};
 }
 const grove=source.getJourneyEncounterById('forest-room-grove-treant');
 const pair=source.getJourneyEncounterById('silverpond-garden-patrol');
 function dress(ref,visual){
  // The trusted reward calculation asks for a roster without a skin.
  // Replacing its catalog name with undefined invalidates the entire
  // encounter on the second lookup, after the last answer was saved.
  if(!art?.name&&!visual)return;
  const actor=tables.enemies.find(e=>e.id===ref.enemyId);
  for(const key of ['rank','baseEnemyId','frameTopInset','battleScale','battleOffsetX','battleOffsetY'])delete actor[key];
  if(art?.name)Object.assign(actor,{name:art.name,nameCs:art.name});
  Object.assign(actor,visual);
 }
 if(room==='T01'){
  const {spriteKey,animPrefix,scale}=get('leafy');
  const visual={spriteKey,animPrefix,scale};
  const normal=source.resolveJourneyEncounter(grove.id,mode).enemies;
  if(chooseStrong(tables,players,normal)){
   // The borrowed Silverpond elite has a cheaper drop than the grove enemy.
   // Shift its roll just above the normal maximum on this room's private copy.
   const id=elite(route.enemyId);
   const actor=tables.enemies.find(e=>e.id===id);
   const [lo,hi]=actor.goldReward;
   const bonus=Math.max(0,normal[0].goldReward[1]+1-lo);
   actor.goldReward=[lo+bonus,hi+bonus];
   return stage(id,grove,1,visual);
  }
  dress(grove.enemies[0],visual);
  return {input:{encounterId:grove.id},borrowedFrom:grove.enemies[0].enemyId};
 }
 // The preview works on an in-memory copy of the validated scene document.
 // No pre-scaling or second append. Pass only the id to the real resolver.
 function stage(enemyId,policy=grove,count=1,visual=appearance){
  const ref={source:'core',enemyId};
  source.resolveEnemy(ref);
  const encounterId='rehearsal-'+room;
  const group=tables.encounters.scenes.ForestRoomScene;
  group.roomOrder.push(room);
  group.rooms[room]={encounters:[{
   id:encounterId,objectId:room,kind:'battle',multiplayerPolicy:policy.multiplayerPolicy,
   enemies:Array.from({length:count},()=>ref)
  }]};
  if(players&&(room==='F03'||room==='T03')){
   // Resolve the ordinary encounter with its real multiplayer policy for
   // comparison only. Never feed an already scaled roster to BattleScene.
   const base=createEncounterCatalog(tables.encounters,{core:tables.enemies}).resolveJourneyEncounter(encounterId,mode);
   if(chooseStrong(tables,players,base.enemies))ref.enemyId=elite(enemyId);
  }
  dress(ref,visual);
  return {input:{encounterId},borrowedFrom:ref.enemyId};
 }
 function guardian(){
  // Retain every real phase, ability and reward. The forest-only art overrides
  // are not applicable to the local bat and the queen's helper.
  const gate=source.getJourneyEncounterById('forest-room-guardian-boss');
  const ref=gate.enemies[0];
  dress(ref,appearance);
  // Each encounter receives a private copy of the validated scene document.
  // Keep the guardian's three abilities, healing and rewards. The queen has
  // a deeper reserve and hits hard enough for city shields to matter.
  const bosses=tables.encounters.bosses;
  if(room==='BX'){
   const tier=bosses['depth-guardian-v1'].phases;
   const sourceBoss=bosses[gate.bossId];
   const phases=sourceBoss.phases.map((base,i)=>({...base,attack:tier[i].attack,
    // Four parts deep guardian, one part forest guardian. Round each
    // phase before the ordinary co-op multiplier is applied by the catalog.
    hp:Math.ceil((base.hp+4*tier[i].hp)/5)}));
   bosses[gate.bossId]={...sourceBoss,phases};
  }
  for(const phase of bosses[gate.bossId].phases){
   for(const key of ['idleAnim','attackAnim','transitionAnim','deathSequence'])delete phase[key];
  }
  return {input:{encounterId:gate.id},borrowedFrom:gate.bossId};
 }
 if(room==='P06'||route?.roster==='guardian')return guardian();
 if(!route)throw Error('Neznámý střet '+room);
 return stage(route.enemyId,route.roster==='pair'?pair:grove,route.count??1);
}
