// Prices here are in whole gold coins, converted by ProgressionSystem
// in the real counter. Both the free exchange and purchases use this list.
export const stock={
 sword:[{key:'sword-depth',power:6},{key:'sword-amber',power:7,price:42},{key:'sword-star',power:8,price:55},{key:'sword-iron',power:9,price:68}],
 shield:[{key:'shield-depth',power:6},{key:'shield-amber',power:7,price:40},{key:'shield-star',power:8,price:52},{key:'shield-iron',power:9,price:64}]
};
export const itemSlot=k=>k==='sword'?'equippedWeapon':'equippedShield';
export function offerFor(player,kind){
 const key=player?.[itemSlot(kind)];
 const items=stock[kind];
 if(!items||!key)return null;
 const n=key===kind+'_silverpond_depth'?0:items.findIndex(o=>o.key===key);
 return n<0?null:{item:items[n],next:items[n+1]??null};
}
export function localItem(id){
 return Object.values(stock).some(rows=>rows.slice(1).some(row=>row.key===id));
}
