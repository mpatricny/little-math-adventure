// Two baskets must use the four stones exactly once. Build the questions
// from real decompositions so even a prompt showing a difference has a solution.
import {pickPuzzle,shuffle,seededRandom} from '../../../../src/systems/puzzles/PuzzleRandom';
import {crossesTen} from '../../../../src/systems/MathSkillRules';
import {participants} from './profile.js';

const pools=new Map();
export function signalPool({max,tier,crossing=true}){
 const key=`${max}-${tier}-${crossing}`;
 if(pools.has(key))return pools.get(key);
 const cap=Math.min(20,max),n=cap>10?10:cap;
 const lo=cap<=10?[0,3,5,6][tier]:[0,6,9,12][tier],
       hi=Math.min(cap,cap<=10?[0,7,9,10][tier]:[0,12,16,20][tier]);
 const bag=new Map();
 for(let left=lo;left<hi;left++)for(let gap=1;gap<=Math.min(hi-left,tier+2);gap++){
  const right=left+gap;
  for(let a=1;a*2<=left;a++)for(let b=1;b*2<=right;b++){
   if(!crossing&&([a,left-a].every(n=>crossesTen(n,left))||[b,right-b].every(n=>crossesTen(n,right))))continue;
   const w=[a,left-a,b,right-b].sort((a,b)=>a-b);
   if(w[3]>n||new Set(w).size<(tier===1?2:3))continue;
   if(tier===3&&(w.includes(left)||w.includes(right)))continue;
   const target=[left,right];
   bag.set(w.join(',')+':'+left,{weights:w,target});
  }
 }
 const set=[...bag.values()];
 pools.set(key,set);return set;
}

export function signalTask(index,seed,limit,looks,players){
 const options={band:limit===10?'C':'E',tier:3,players:players??(looks?[{},{}]:[{}])};
 const {learners}=participants('signal',options);
 const owner=index%learners.length,{id,profile}=learners[owner];
 const rng=seededRandom(seed+35473*(index+1));
 const all=signalPool(profile);
 const row=pickPuzzle(all,rng),weights=shuffle(row.weights,rng);
 return {owner,ownerId:id,band:profile.band,tier:profile.tier,max:profile.max,weights,target:row.target.slice(),difference:index?row.target[1]-row.target[0]:0};
}
