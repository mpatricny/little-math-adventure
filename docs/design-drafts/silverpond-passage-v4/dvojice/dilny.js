// Same normal-mapped costumes as the approach to the gate. The cart has a
// raised rear bench. Both foxes sit on the front one, behind the brass rim.
export function passengers(c,party,t=0){
 const duo=party.count===2;
 for(let i=0;i<party.count;i++){
  const sign=i?1:-1;
  party.draw(c,{player:i,x:duo?sign*16:-14,y:duo?-70:-53,h:duo?53:63,dir:1,time:t});
 }
 for(let i=0;i<party.count;i++){
  party.draw(c,{player:i,fox:true,x:duo?(i?1:-1)*29:18,y:duo?-48:-46,h:duo?34:43,dir:i?-1:1,time:t});
 }
}
export function march(c,party,t,x,y,walking,roster=party.count===2?[-177,-121,-56,0]:[-62,0],height=65){
 for(let j=0;j<roster.length;j++){
  const player=Math.floor((roster.length-1-j)/2),fox=j%2===0;
  party.draw(c,{player,fox,x:x+roster[j],y:y-(player?4:0),h:height*(fox?.63:1),moving:walking,
   dir:1,time:t+player*.15});
 }
}
export const carParts=['serviceWheel','basket','worker','pulley','openCar','grille'];
export async function rollingStock(art){
 if(art.railParts)return;
 await Promise.all(carParts.map(async key=>{
  if(!window.__layers?.['rail-'+key])return;
  const image=new Image();image.src=window.__layers['rail-'+key];await image.decode();
  art['rail-'+key]=image;
 }));
 art.railParts=!!art['rail-serviceWheel'];
}
