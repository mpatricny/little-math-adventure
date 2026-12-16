// The same timber arch after the last stone has been removed. Coordinates are in the original 250 × 248 crop.
export function openAdit(c,inside){
  c.beginPath();
  for(const [x,y] of [[61,193],[66,166],[76,133],[82,108],[107,94],[128,93],[149,102],[164,120],[178,138],[184,171],[199,198],[171,210],[120,216],[97,208],[78,208]])c.lineTo(x,y);
  c.closePath();c.clip();c.drawImage(inside,55,53,146,166);
}
