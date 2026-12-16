// Test and author tool only. No answers are sent to the game. A blank
// socket is skipped by inspect, so each program is listed without blanks.
// A legal completed cart may leave the dock and return again. Continue
// searching those branches too, including every shorter successful prefix.
import {inspect} from './program.js';
export function solutions(job){
 const rows=[],prefix=[];
 function extend(used){
  for(let i=0;i<job.stock.length;i++){
   const flag=1<<i;
   if(used&flag)continue;
   prefix.push(i);
   const result=inspect(job,prefix);
   if(result.correct)rows.push(prefix.slice());
   if(result.slot===-1&&result.state.cargo!=='stand')extend(used|flag);
   prefix.pop();
  }
 }
 extend(0);
 return rows;
}
