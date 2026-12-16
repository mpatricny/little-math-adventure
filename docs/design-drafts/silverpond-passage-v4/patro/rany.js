// Author checkpoints for P01 and P05. Do not copy mastery data or a board's
// generated question here. The board remains the only source of attempts.
export const pickPower=3;
export const mineVisit=id=>id==='P01'||id==='P05';
const int=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function validMine(p,count,rounds=6){
 if(!p||p.version!==1||typeof p.paceId!=='string'||!/^[\da-z-]{1,64}$/i.test(p.paceId))return false;
 const a=p.broken,m=p.current;
 if(!Array.isArray(a)||a.length>=rounds||new Set(a).size!==a.length||
   !a.every((i,j)=>int(i,rounds-1)&&((i<3)===(j<3))))return false;
 if(m!=null&&(!int(m.index,rounds-1)||a.includes(m.index)||(m.index<3)!==(a.length<3)||
   !int(m.correct,count)||!int(m.answers,Number.MAX_SAFE_INTEGER)||m.answers<m.correct||
   !int(m.removed,count*pickPower)||m.removed<m.correct*pickPower||m.removed>m.correct*(pickPower+1)))return false;
 const current=m?.correct??0,min=Math.ceil(count*pickPower/(pickPower+1));
 return int(p.hits,a.length*count+current)&&p.hits>=a.length*min+current;
}
export function digState(trip,id,count){
 if(!mineVisit(id)||!trip||trip.flags.has(id))return;
 trip.excavations??={};
 const current=trip.excavations[id];
 if(validMine(current,count))return current;
 return trip.excavations[id]={version:1,hits:0,broken:[],current:null,
  paceId:Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-')};
}
