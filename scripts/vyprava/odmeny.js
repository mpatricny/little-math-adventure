// Trusted side of the household bridge. The game never submits a balance,
// an experience level, a saved player, or an arbitrary inventory patch.
import enemies from '../../public/assets/data/enemies.json';
import encounters from '../../public/assets/data/encounters.json';
import {createEncounterCatalog} from '../../src/systems/EncounterCatalog';
import {ManaSystem} from '../../src/systems/ManaSystem';
import {PersonalBattleBonuses} from '../../src/systems/PersonalBattleBonuses';
import {ProgressionSystem} from '../../src/systems/ProgressionSystem';
import {getOpenPracticeTargets,setPracticeSelection} from '../../src/systems/PracticeProgress';
import {prepareEncounter} from '../../docs/design-drafts/silverpond-passage-v4/revize/boj/stret.js';
import {stock,itemSlot,localItem} from '../../docs/design-drafts/silverpond-passage-v4/patro/sortiment.js';

const valid=ok=>{if(!ok)throw new TypeError('Nesouhlasí doklad výpravy.')};
const bounds=new Map();
// Ask the same catalog used by BattleScene. "strong" only selects between
// the two valid variants, without passing another participant's data here.
export function ranges(room,coop){
 const key=room+'-'+coop;
 if(bounds.has(key))return bounds.get(key);
 const rows=coinRolls(room,coop).map(rolls=>[0,1].map(i=>rolls.reduce((sum,r)=>sum+r[i],0)));
 bounds.set(key,rows);
 return rows;
}
// BattleScene rolls once per enemy. Keep those bounds separate so the
// economy report can distinguish two dice from one uniform total.
export function coinRolls(room,coop){
 const rows=[];
 for(const strong of [false,true]){
  const tables=structuredClone({enemies,encounters});
  const seats=coop?[{},{}]:[{}];
  const input=prepareEncounter(tables,room,{},undefined,seats,()=>strong).input;
  const defs=input.enemyDefs?seats.map(()=>input.enemyDefs[0]):(()=>{
   const catalog=createEncounterCatalog(tables.encounters,{core:tables.enemies});
   const fight=catalog.resolveJourneyEncounter(input.encounterId,coop?'coop':'solo');
   return fight.enemies;
  })();
  rows.push(defs.map(e=>e.goldReward));
 }
 return rows;
}
export function equipment(player){
 const kit={};
 for(const kind of ['sword','shield']){
  const slot=itemSlot(kind),item=player.kamenohradVyprava?.gear?.[slot];
  if(stock[kind].slice(1).some(r=>r.key===item))kit[slot]=item;
 }
 return kit;
}
export const gearPrice=item=>ProgressionSystem.getTotalCoinValue({gold:item.price});
function purchase(player,receipt,row){
 const {item,courier}=row;
 valid(localItem(item)&&typeof courier==='boolean');
 const kind=item.startsWith('shield-')?'shield':'sword';
 const slot=itemSlot(kind),line=stock[kind],old=receipt.gear?.[slot];
 const rank=line.findIndex(r=>r.key===item),prev=old?line.findIndex(r=>r.key===old):0;
 if(prev>=rank)return;
 if(courier){
  // A token replaces payment only for the next eligible item.
  if(receipt.exchange||rank!==prev+1)return;
  receipt.exchange=item;
 }else{
  const price=gearPrice(line[rank]);
  if(!ProgressionSystem.spendCoins(player,price))return;
 }
 (receipt.gear??={})[slot]=item;
}
function practice(data,player,{mode,target,guild}){
 valid(['progress','practice'].includes(mode));
 if(target!=null&&!getOpenPracticeTargets(data).includes(target))return;
 const prev=data.practice?.defaultMode??data.practice?.mode??'progress';
 if(!setPracticeSelection(data,mode,target??undefined,player))return;
 if(mode==='progress'&&target)Object.assign(data.practice,{pinnedTargetId:target,lastTargetId:target});
 if(guild)data.practice.introductionSeen=true;
 data.practice.defaultMode=guild?mode:prev;
}
export function expeditionLedger(player,data,mastery,stream){
 const receipt=player.kamenohradVyprava??={receipts:{}};
 const open=receipt.encounters??={};
 let bonuses;
 function evidence(row,answer){
  if(!row.bout){delete open[stream];return}
  valid(/^[a-f0-9]{32}$/.test(row.bout)&&row.context.startsWith('battle')&&(!row.duo||row.duo===row.bout));
  const room=row.location?.room;
  valid(typeof room==='string'&&room.length<=20);
  let live=open[stream];
  if(live?.id!==row.bout){
   live=open[stream]={id:row.bout,coop:!!row.duo,room};
   bonuses=null;
  }
  valid(live.coop===!!row.duo&&room===live.room);
  if(!bonuses){
   bonuses=new PersonalBattleBonuses(data,player,live.performance?'resume':'start');
   if(live.performance)valid(bonuses.restoreCheckpoint(live.performance));
  }
  bonuses.answer({...answer,defense:row.context==='battle_block'});
  live.performance=bonuses.exportCheckpoint();
 }
 function settle(row){
  const live=open[stream],{won,coins}=row.result??{};
  valid(live&&live.id===row.bout&&live.coop===(row.kind==='duoEnd')&&
    typeof won==='boolean'&&Number.isSafeInteger(coins)&&coins>=0);
  // An offline T01 victory can still be waiting in the old outbox. Honor
  // that recorded amount once, without offering it to a new battle.
  const pendingT01=live.room==='T01'&&row.result.rewardVersion===undefined&&
   (live.coop?coins>=24&&coins<=32:coins>=12&&coins<=16);
  valid(won?pendingT01||ranges(live.room,live.coop).some(([lo,hi])=>lo<=coins&&coins<=hi):coins===0);
  mastery.recordFightEnd();
  if(won){
   // Some older purses contain just the denominations they own.
   player.coins={copper:0,silver:0,gold:0,pouch:0,...player.coins};
   ProgressionSystem.awardBattleCoin(player,coins);
   const practice=new PersonalBattleBonuses(data,player,'resume');
   valid(practice.restoreCheckpoint(live.performance));
   practice.claim(player,live.id,true,amount=>ManaSystem.add(player,amount));
  }
  if(live.coop)mastery.applyCoopAutoPromotions(false);
  delete open[stream];bonuses=null;
 }
 return {evidence,settle,practice:r=>practice(data,player,r),purchase:r=>purchase(player,receipt,r),
  close(){if(!Object.keys(open).length)delete receipt.encounters}};
}
