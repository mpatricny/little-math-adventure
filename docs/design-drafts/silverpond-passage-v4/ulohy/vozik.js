// P03 uses the same numbered machine, limits and evaluator in the author's
// book, the standalone review and the continuous trip.
import {stages,inspect} from '../revize/varianty/naklad/b/program.js';
import {obmena} from '../revize/varianty/naklad/b/obmeny.js';
import {solutions} from '../revize/varianty/naklad/b/reseni.mjs';
export {inspect};

const direction=n=>n==='switch'?'výhybka':n==='take'?'zvednout':n==='put'?'položit':n>0?'→'+n:'←'+Math.abs(n);
const names=['Čelisti','Jeřáb','První dvojice','Druhá dvojice'];
function upperTen(job){
 // The 12-series routes have a span of at most ten and several
 // possible routes. Align their highest mark with 20, keeping all distances and
 // all valid orderings intact. This is a label shift, not a rescale.
 const offset=20-job.max;
 if(job.min+offset<10)throw Error('Trať přesahuje horní desítku');
 const out={...job,limit:20};
 for(const k of ['start','lever','fork','dock','pickup','min','max','upperMin']){
  if(Number.isInteger(out[k]))out[k]+=offset;
 }
 return out;
}
export function answer(job){
 const rows=solutions(job);
 if(job.limit>10?rows.length<3||rows.length>5:rows.length!==1)throw Error('Neplatný počet cest k Brumovi · '+job.id);
 // A worked example is only for the book. Play accepts every valid route.
 const distance=row=>row.reduce((sum,k)=>sum+(Math.abs(job.stock[k])||0),0);
 return rows.sort((a,b)=>a.length-b.length||distance(a)-distance(b))[0];
}
export function make({learners,profile,seed}){
 const limit=p=>p.max>10&&!p.crossing?12:p.max;
 const limits=learners.map(x=>limit(x.profile));
 const raw=stages({pair:learners.length===2,limits});
 const rounds=raw.map(base=>{
  const owner=base.passenger>=0?base.passenger:null;
  const level=owner==null?profile:learners[owner].profile;
  const job=obmena(base,seed);
  const calibrated=level.max>10&&!level.crossing?upperTen(job):job;
  return {...calibrated,owner,profile:level};
 });
 const example=rounds.map((r,i)=>names[i]+' · '+[r.start,r.lever??r.pickup,r.dock].join(' → ')).join('. ');
 // Only the book displays the worked solution. It never advances the simulator.
 const solution=rounds.map((r,i)=>names[i]+' · '+answer(r).map(k=>direction(r.stock[k])).join(', ')).join('. ');
 return {rounds,example,solution};
}
