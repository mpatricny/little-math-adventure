// A city frame owns only the changes since its own preceding report. Another
// document can pay, earn a reward or use a shard between any two reports.
const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
const attempts=row=>(row?.mathStats?.totalAttempts??0)+(row?.pending?.length??0);

function balance(before,after,now,units){
 // ShopScene can change denominations without buying anything. The city
 // provides the game's unit values, so compare actual purchasing power.
 const total=coins=>Object.entries(coins).reduce((n,[k,v])=>n+v*units?.[k],0);
 const base=total(before),mine=total(after)-base,other=total(now)-base;
 if(!Number.isSafeInteger(mine)||!Number.isSafeInteger(other))return null;
 if(!mine)return now;
 if(!other)return after;
 // Two purchases based on one purse must not equip a second item for free.
 if(mine<0&&other<0)return null;
 // Carry the other door's award over the paid balance. ShopScene converts
 // these copper units to the game's canonical change on its next opening.
 const paid=mine<0?after:now,credit=mine<0?other:mine;
 return {...paid,copper:(paid.copper??0)+credit};
}

function inventory(before,after,now){
 const current=new Map(now.crystals.map(c=>[c.id,c]));
 const previous=new Map(before.crystals.map(c=>[c.id,c]));
 for(const crystal of after.crystals){
  const old=previous.get(crystal.id);
  if(!old||!same(old,crystal)&&same(current.get(crystal.id),old))current.set(crystal.id,crystal);
  previous.delete(crystal.id);
 }
 // Only locally removed ids may be spent. An unchanged shard that was
 // used elsewhere must never reappear with a later mastery award.
 for(const id of previous.keys())if(!current.delete(id))return null;
 if(current.size>now.maxCapacity)return null;
 return {...now,crystals:[...current.values()]};
}

function journal(before,after,now){
 const result={...now};
 for(const [date,day] of Object.entries(after)){
  const original=before?.[date],saved=now[date];
  if(same(day,original))continue;
  if(!saved){result[date]=day;continue}
  const merged={...saved,milestones:[...new Set([...(saved.milestones??[]),...(day.milestones??[])])]};
  for(const field of ['coinsEarned','manaEarned','crystalsEarned'])
   merged[field]=(saved[field]??0)+Math.max(0,(day[field]??0)-(original?.[field]??0));
  result[date]=merged;
 }
 return result;
}

// null rejects the whole purchase, including equipment and the receipt.
export function cityReport(prior,row,live,units){
 if(!live||same(prior,live))return row;
 const merged={...row},kit={...row.kit};
 const fields=new Set([...Object.keys(live.kit??{}),...Object.keys(prior?.kit??{})]);
 for(const field of fields){
  const before=prior?.kit?.[field],after=row.kit?.[field],now=live.kit?.[field];
  if(same(now,before))continue;
  if(field==='dailyProgressLog'&&after&&now)kit[field]=journal(before,after,now);
  else if(before===undefined||same(after,before)){
   if(now===undefined)delete kit[field];else kit[field]=now;
  }else if(field==='coins'&&after&&now){
   kit.coins=balance(before,after,now,units);
   if(!kit.coins)return null;
  }else if(field==='crystals'&&after&&now){
   kit.crystals=inventory(before,after,now);
   if(!kit.crystals)return null;
  }else if(field==='mana'){
   kit.mana=now+(after-before);
   if(!Number.isSafeInteger(kit.mana)||kit.mana<0)return null;
  }
 }
 if(row.kit||live.kit)merged.kit=kit;
 // Changing the selected item or closing a door is not an exam result.
 if(live.mathStats&&(attempts(row)<attempts(live)||
    same(row.mathStats,prior?.mathStats)&&same(row.pending,prior?.pending))){
  merged.mathStats=live.mathStats;
  if(live.pending)merged.pending=live.pending;else delete merged.pending;
 }
 return merged;
}
