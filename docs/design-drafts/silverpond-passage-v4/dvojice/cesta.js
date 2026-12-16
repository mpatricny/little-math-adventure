// Shared by the linked bridge and the last part of the author's walk.
import {createCrew,drawBadge,selectedLooks as savedLooks,defaultLook,prepareCrewLooks,COLORS,HEIGHTS} from './crew.js';
import {prepareArmour,actionAtlas} from './armour.js';
// The linked trail needs a complete crew even when opened directly before the wardrobe.
export const selectedLooks=pair=>savedLooks(pair)??[defaultLook()];
import cells from '../../silverpond-light-lab/odpluti/plany/cells.json' with {type:'json'};

export async function prepareParty(art,looks=selectedLooks(true),combat=true){
 if(window.__layers?.readyParty)await prepareArmour(looks,combat);
 else await prepareCrewLooks(looks);
 if(art.expedition)return;
 for(const id of ['expedition','expeditionLight','readyParty']){
  if(!window.__layers?.[id])continue;
  const image=new Image();image.src=window.__layers[id];await image.decode();art[id]=image;
 }
}
export function expedition(art,looks=selectedLooks(true)){
 if(!art.expedition||!looks)return null;
 const crew=createCrew(art.expedition,cells,looks,art.expeditionLight),cache=new Map();
 function badge(c,player,x,y,r){drawBadge(c,player,looks[player].color,x,y,r)}
 function armed(c,{player,x,y,h,moving=false,dir=1,time=0,attack=-1}){
  const swing=attack>=0&&attack<=1;
  const sheet=swing?art.attack:art.readyParty,cols=swing?8:5;
  if(!sheet)return crew.draw(c,{player,x,y,h,moving,dir,time});
  const index=swing?Math.min(7,Math.floor(attack*8)):Math.floor((time+.37*player)*8)%10;
  const key=player+'/'+swing,tile=160;
  if(!cache.has(key)){
   cache.set(key,actionAtlas(sheet,looks[player],swing?'sword':'ready',tile,false).image);
  }
  const ratio=h*HEIGHTS[looks[player].height]/(swing?136:142);
  c.save();c.translate(x,y);c.scale(dir<0?-1:1,1);
  c.fillStyle='#160c18a1';c.beginPath();c.ellipse(0,0,h*.36,h*.067,0,0,Math.PI*2);c.fill();
  c.drawImage(cache.get(key),index%cols*tile,Math.floor(index/cols)*tile,tile,tile,-(swing?99:100)*ratio,-(swing?190:171)*ratio,200*ratio,200*ratio);
  c.restore();
 }
 function draw(c,a){
  const light=art.Afly?'dawn':art.Ftown&&a.x>760?'forge':'dusk';
  if(!a.pushing||a.fox)return crew.draw(c,{light,...a});
  // Pose 8 keeps both hands against the rim. Take just the stepping boots
  // from the same knight and keep both passes in the same light and scale.
  const h=a.h*HEIGHTS[looks[a.player].height],belt=Math.round(a.y-h*.233);
  const clip=(top,key)=>{
   c.save();c.beginPath();c.rect(a.x-h,top,2*h,h*1.5);c.clip();
   crew.draw(c,{light,...a,...key});c.restore();
  };
  clip(belt,{moving:true});
  clip(belt-h*1.5,{pose:8,shadow:false});
 }
 return {draw,armed,badge,looks,count:looks.length,color:i=>COLORS[looks[i].color],dispose(){
  crew.dispose();for(const canvas of cache.values())canvas.width=canvas.height=0;cache.clear();
 }};
}
