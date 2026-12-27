import {localItem,offerFor,stock} from './sortiment.js';

const wears=(kit,item)=>kit?.equippedWeapon===item||kit?.equippedShield===item;

// Missing or early equipment can be exchanged for the first local tier.
// At the top of the local line there is nothing further to offer.
export function tokenItem(player,kind){
 const current=offerFor(player,kind);
 return current?current.next:stock[kind][1];
}

// F03 belongs to each traveller, independently of their current maths band.
// The old shared receipt stored only the item. Prefer a confirmed personal
// exchange, then the matching kit. An ambiguous old pair keeps one free turn.
export function exchanges(get){
 const saved=get('delivery');
 const used=[0,1].map(i=>get('exchange'+i)||(Array.isArray(saved)?saved[i]:null));
 if(typeof saved==='string'){
  const owner=used.indexOf(saved);
  const equipped=i=>[...'ABCDE'].some(b=>wears(get(i+'-'+b)?.kit,saved));
  const index=owner>=0?owner:equipped(1)&&!equipped(0)?1:0;
  used[index]=saved;
 }
 return used;
}

// Commit the receipt with the correct owner's equipment, even if both
// travellers choose the very same item or the board repeats its last report.
export function recordExchange(get,rows,{index,item}){
 const used=exchanges(get);
 if((index!==0&&index!==1)||!rows[index]||used[index]||!localItem(item)||!wears(rows[index].kit,item))return;
 used[index]=item;
 return rows.length===1&&!used[1]?item:used;
}
