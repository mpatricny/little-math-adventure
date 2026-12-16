import {sealChoices,redeemSeal} from '../../boj/portal.js';
import {journeyPocket} from './zasoba.js';

const source='F02';

// The training ledger owns inventory. It is the only place that can change
// equipment, in the same commit that permanently records this seal's use.
export function exchangeFor({pair,looks,limit,bandB,runId,pocket=journeyPocket}){
 const options={sealId:source,limit,bandB,runId,looks:Array.from({length:pair?2:1},(_,i)=>looks?.[i]??{})};
 const eligible=()=>pocket.canTradeSeal(source,pair);
 function reconcile(receipt){
  if(receipt.claimed)pocket.markTraded(source,pair);
  return receipt;
 }
 return {
  read(){
   if(!eligible())return {reason:'missing'};
   // A previous tab may have closed after upgrading the item, before it
   // had time to hide the offer. Never try to grant a second upgrade for it.
   return reconcile(sealChoices(options));
  },
  async buy(owner,kind){
   if(!eligible())return {ok:false,reason:'missing'};
   return reconcile(await redeemSeal({...options,owner,kind}));
  }
 };
}
