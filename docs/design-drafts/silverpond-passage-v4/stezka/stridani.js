// Count successful physical swings. Power, misses and choosing a new rock
// cannot change whose turn it is. Old checkpoints had one swing per shift.
export const shiftSize=3;
export function miner(turns,players,from=0){
 if(players===1)return 1;
 return 1+(turns<from?turns:from+Math.floor((turns-from)/shiftSize))%players;
}
export function share(turns,players,from,owner){
 // Only for the six-stone checkpoint. Count agrees with exactly the same
 // owner sequence, including the prefix played under the previous rules.
 let n=0;
 for(let i=0;i<turns;i++)if(miner(i,players,from)===owner)n++;
 return n;
}
