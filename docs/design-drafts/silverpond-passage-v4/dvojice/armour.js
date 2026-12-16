import combat from './art/combat.json' with {type:'json'};
import {decodePair,prepareCrewLooks,recolor} from './crew.js';

// The original boy's defend animation comes from the first three frames of
// the attack atlas. Repeat the held shield, not the subsequent lunge.
const plans={
  ready: ['idle',  5, [0,1,2,3,4,5,6,7,9,11], 'knight-idle-sheet'],
  sword: ['attack',8, [0,2,4,6,7,8,11,14],     'knight-attack-sheet'],
  stride:['walk',  3, [0,1,2,3,4,5,6,7,9],     'girl-knight-walk-sheet'],
  shield:['attack',3, [0,1,2,2,2,2,2,2,2,2,1,0],'girl-knight-def-sheet']
};
const delta=[24,24,24,11,26,38,24,20,24,24,24,24,24,24,24];
const sources={};
export function armedKey(key){return Object.hasOwn(plans,key)}
export async function prepareArmour(looks,required=true){
  await prepareCrewLooks(looks);
  if(!required||!looks?.some(v=>v.characterType==='boy_knight')){
    // Drop six decoded image planes on noncombat floors. Keep only the much
    // smaller compressed source in case the party returns to the landing.
    for(const key of Object.keys(sources))delete sources[key];
    return;
  }
  for(const [name,source] of Object.entries(combat)){
    if(!sources[name])sources[name]=await decodePair(source);
  }
}
function blank(width,height){
  const c=document.createElement('canvas');
  c.width=width;c.height=height;
  return c.getContext('2d',{willReadFrequently:true});
}
// Reuse the female UVs throughout both renderers. Paint the native pixels first,
// then scale uniformly, with the same offsets in the diffuse and normal layers.
export function actionAtlas(original,look,key,tile=160,withNormal=true){
  const [pose,cols,sequence,girlKey]=plans[key];
  const boy=look.characterType==='boy_knight',source=boy?sources[pose].image:original;
  const w=cols*tile,h=sequence.length/cols*tile;
  const image=blank(w,h),normal=boy&&withNormal?blank(w,h):null;
  const c=blank(200,200),width=source.width/(boy?pose==='idle'?4:5:cols);
  const texture=boy?'boy-knight-'+pose+'-sheet':girlKey;
  for(let i=0;i<sequence.length;i++){
    const f=boy?sequence[i]:i,x=f*width%source.width,y=Math.floor(f*width/source.width)*width;
    const dx=i%cols*tile,dy=Math.floor(i/cols)*tile;
    const shift=boy?(key==='sword'?delta[f]:5):0;
    c.clearRect(0,0,200,200);
    c.drawImage(source,x,y,width,width,0,0,200,200);
    const frame=c.getImageData(0,0,200,200);
    recolor(frame.data,200,f,look,null,null,1,texture);
    c.putImageData(frame,0,0);
    const span=200-shift;
    image.drawImage(c.canvas,0,0,200,span,dx,dy+shift*tile/200,tile,span*tile/200);
    if(normal)normal.drawImage(sources[pose].normal,x,y,width,span,dx,dy+shift*tile/200,tile,span*tile/200);
  }
  c.canvas.width=c.canvas.height=0;
  return {image:image.canvas,normal:normal?.canvas};
}
