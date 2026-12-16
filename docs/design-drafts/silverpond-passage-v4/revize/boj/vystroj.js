// Adapt just the local book's two equipment lines to the production shop.
// All arithmetic, strength, price, denomination and charging rules stay at
// their original sources. The story token is not a coin.
import {stock,loadout} from '../../patro/vystroj.js';
import {ProgressionSystem} from '../../../../../src/systems/ProgressionSystem';

export function samplePurse(){
 const {gold}=loadout({trip:{}}).profiles[0];
 return {copper:0,silver:0,gold,pouch:0};
}

export function addLocalEquipment(items){
 for(const [kind,offers] of Object.entries(stock)){
  const sword=kind==='sword',base=items.find(item=>item.id===kind+'_silverpond_depth');
  const label=sword?'meč':'štít';
  for(const [tier,offer] of offers.entries()){
   if(!tier)continue;
   const name=['','Jantarový ','Hvězdný ','Železný '][tier]+label;
   const strength=sword?{attackBonus:offer.power,damageMultiplier:offer.power}:{blockPower:offer.power};
   items.push({...base,...strength,shopCity:'kamenohrad',name,tier:base.tier+tier,
    description:(sword?'⚔ ':'🛡 ')+offer.power,id:offer.key,spriteKey:offer.key,
    price:ProgressionSystem.getTotalCoinValue({gold:offer.price})});
  }
 }
}
