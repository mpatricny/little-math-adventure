// One physical seal for the whole party. The lakeside imprint is a clue
// (pribeh/pecet.js), and the lost courier's token in F03 is a different item.
import {readProgress,writeProgress} from '../../../pribeh/zaznam.js';

const slot=pair=>'kamenohrad.kovarna.v1.'+(pair?'dva':'solo');
const valid=(source,pair)=>source==='F02'&&typeof pair==='boolean';

function pocket(read,write){
 function stock(pair){
  const saved=read(slot(pair),{});
  return {found:saved?.found===true,forged:saved?.forged===true,spent:saved?.spent===true};
 }
 function setFlag(pair,flag){
  const record=stock(pair);
  if(record[flag])return false;
  record[flag]=true;
  return write(slot(pair),record)&&stock(pair)[flag];
 }
 function canTradeSeal(source,pair){
  if(!valid(source,pair))return false;
  const {found,forged,spent}=stock(pair);
  return found&&forged&&!spent;
 }
 return {
  // True only on first pickup. The beetle stays empty after a trade.
  collectSeal:(source,pair)=>valid(source,pair)&&setFlag(pair,'found'),
  hasSeal:(source,pair)=>valid(source,pair)&&stock(pair).found,
  finishForge:pair=>typeof pair==='boolean'&&setFlag(pair,'forged'),
  canTradeSeal,
  // This flag hides the offer. The training ledger owns the receipt and
  // must acknowledge the rune first, so an interrupted sale can retry.
  markTraded:(source,pair)=>canTradeSeal(source,pair)&&setFlag(pair,'spent')
 };
}

export const journeyPocket=pocket(readProgress,writeProgress);
export const {collectSeal,hasSeal,finishForge,canTradeSeal,markTraded}=journeyPocket;

// The standalone review has an in-memory training ledger. Its find must
// have the same lifetime. Never seed or reset a real walk in this sample.
export function examplePocket(){
 const goods=new Map();
 return pocket(key=>goods.get(key),(key,value)=>{goods.set(key,value);return true});
}
