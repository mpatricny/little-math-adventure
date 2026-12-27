// One successful fight per room, no spending, trials or repeat visits.
// Arguments are the room IDs with harder opponents, followed by one or two
// starting balances. The ledger, not the report, resolves all enemy rewards.
import {makeEngine} from './engine.mjs';
import {main} from '../../docs/design-drafts/silverpond-passage-v4/scenar/plan.js';
import {stock} from '../../docs/design-drafts/silverpond-passage-v4/patro/sortiment.js';
import encounters from '../../public/assets/data/encounters.json' with {type:'json'};

const [selection='-',...initial]=process.argv.slice(2);
const strong=new Set(selection==='-'?[]:selection.split(','));
const purses=initial.length?initial.map(Number):[0,0];
const upper=main.filter(id=>Object.hasOwn(encounters.mountain.rooms,id));
if(purses.length>2||!purses.every(n=>Number.isSafeInteger(n)&&n>=0)||[...strong].some(id=>!upper.includes(id)))
  throw Error('node scripts/vyprava/ekonomika.mjs R01,T01,T03 0 0');
const engine=await makeEngine();
const stages=new Map([
  ['F02','První návštěva'],['P03-obhlidka','Pro spojky'],['BX','Po královně'],
]);
const rows=[],chances=[];
// The array index counts coins over the cumulative minimum. Convolve
// each enemy's inclusive roll, then apply both starting balances.
let min=0,probability=[1];
for(const id of upper){
  const rolls=engine.coinRolls(id,purses.length===2)[Number(strong.has(id))];
  for(const [lo,hi] of rolls){
    min+=lo;
    const next=Array(probability.length+hi-lo).fill(0);
    probability.forEach((p,i)=>{
      for(let d=0;d<=hi-lo;d++)next[i+d]+=p/(hi-lo+1);
    });
    probability=next;
  }
  if(!stages.has(id))continue;
  const max=min+probability.length-1;
  const range=balance=>`${balance+min}–${balance+max} (Ø ${balance+(min+max)/2})`;
  rows.push({místo:stages.get(id),výdělek:range(0),A:range(purses[0]),...(purses.length===2?{B:range(purses[1])}:{})});
  const entry={místo:stages.get(id)};
  purses.forEach((balance,i)=>{
    for(const sword of stock.sword.slice(1)){
      const need=engine.gearPrice(sword)-balance-min;
      const pct=100*probability.slice(Math.max(0,need)).reduce((a,b)=>a+b,0);
      entry[(i?'B':'A')+' +'+sword.power]=need<=0?'100 %':need>=probability.length?'0 %':
        pct>99.9?'>99.9 %':pct<0.1?'<0.1 %':pct.toFixed(1)+' %';
    }
  });
  chances.push(entry);
}
console.table(rows);
console.table(chances);
