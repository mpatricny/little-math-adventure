import scene from './scenes.json';
// Optional director's view. The solo renderer never allocates a second roster.
import {loadLooks,selectedLooks,createOutfitAtlas,createOutfitNormals,recolor,HEIGHTS,drawBadge} from '../../silverpond-passage-v4/dvojice/crew.js';
import {actionAtlas,armedKey,prepareArmour} from '../../silverpond-passage-v4/dvojice/armour.js';
import {clamp,step,mix,arc} from '../odpluti/voyage.js';
export {loadLooks,selectedLooks,prepareArmour};
const sheets={
 posadka:[6,6,192,i=>i],
 ready:[5,2,160,()=>8],
 sword:[8,1,160,()=>8],
 stride:[3,3,160,()=>8],
 shield:[3,4,160,()=>8],
 foxA:[4,2,160,()=>16],
 sniff:[4,2,192,()=>16]
};
const name=(p,key)=>'study-'+p+'-'+key;
// The fox always retains the original normal. The boy has a matching second
// set of normals for travel and the actual sword, shield and stride poses.
const host=id=>scene.elements.find(x=>x.id===id);
export function colorCrew(a,looks){
 if(!looks)return;
 if(a.boat&&looks.length===2)boatTrim(a,looks);
 else for(const key of ['tether','insignia0','insignia1'])delete a[key];
 for(const [key,[cols,rows,side,pose]] of Object.entries(sheets)){
  const img=a[key];
  for(let p=0;p<looks.length;p++){
   const id=name(p,key);
   if(!img||p&&key==='sniff'){delete a[id];delete a[id+'-n'];continue}
   if(a[id])continue;
   if(key==='posadka'){
    a[id]=createOutfitAtlas(img,looks[p],side);
    if(looks[p].characterType==='boy_knight')a[id+'-n']=createOutfitNormals(a['posadka-n'],looks[p],side);
    continue;
   }
   if(armedKey(key)){
    const {image,normal}=actionAtlas(img,looks[p],key,side);
    a[id]=image;if(normal)a[id+'-n']=normal;
    continue;
   }
   const canvas=document.createElement('canvas');
   canvas.width=cols*side;canvas.height=rows*side;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(let i=0;i<cols*rows;i++){
    const x=i%cols*side,y=Math.floor(i/cols)*side;
    const frame=ctx.getImageData(x,y,side,side);
    recolor(frame.data,side,pose(i),looks[p]);
    ctx.putImageData(frame,x,y);
   }
   a[id]=canvas;
  }
 }
}
// Keep the tether and both insignia in the hull layer. The second player
// jumps in front of this plane. A full-screen effects pass would cut her in two.
function boatTrim(a,looks){
 const plate=(key,w,h)=>{
  const canvas=document.createElement('canvas');
  canvas.width=w*2;canvas.height=h*2;a[key]=canvas;
  const c=canvas.getContext('2d');c.scale(2,2);return c;
 };
 const z=host('moored'),b=host('tether');
 const c=plate('tether',b.width,b.height);
 c.translate(-b.x,-b.y);c.lineCap='round';
 c.beginPath();c.moveTo(z.x-60,z.y-60);c.bezierCurveTo(z.x-79,z.y-32,277,602,302,617);
 c.lineWidth=5;c.strokeStyle='#53331f';c.stroke();c.lineWidth=3;c.strokeStyle='#cb9358';c.stroke();
 c.setLineDash([2,4]);c.lineWidth=2;c.strokeStyle='#f6d69d';c.stroke();
 for(let p=0;p<2;p++)drawBadge(plate('insignia'+p,54,54),p,looks[p].color,27,27,24);
}
export function hullBadge(draw,p,x,y,r){
 const side=r*54/24;
 draw({im:'insignia'+p,kind:7,x:x-side/2,y:y-side/2,w:side,h:side});
}
export function dressed(draw,s,p){
 const looks=s.outfits||s.looks;
 if(!looks)return draw;
 return layer=>{
  if(!(layer.im in sheets))return draw(layer);
  const im=name(p,layer.im);
  const separate=looks[p].characterType==='boy_knight'&&(layer.im==='posadka'||armedKey(layer.im));
  draw({...layer,im,norm:separate?im+'-n':layer.norm});
 };
}
export function tall(s,p){const look=(s.outfits||s.looks)?.[p];return look?HEIGHTS[look.height]:1}
export function count(s){return s.looks?4:2}
export function turn(s){
 const batch=s.quick?1:2,turn=Math.floor(s.done/batch);
 return {player:s.looks?turn%2:0,fox:!!(Math.floor(turn/(s.looks?2:1))%2)};
}
export function emblem(c,s,p,x,y,r){
 if(!s.looks)return;
 drawBadge(c,p,s.looks[p].color,x,y,r);
}
export function stance(s,k,player){
 if(!s.looks)return k?[217,660,97]:[402,628,157*tall(s,0)];
 const [x,y,h]=player?k?[99,619,84]:[222,583,136]:k?[301,682,94]:[418,641,155];
 return [x,y,h*(k?1:tall(s,player))];
}
import {along} from './rozestupy.js';
export {along,queuePath} from './rozestupy.js';
// Each actor has its own time on the same footpath. Stairs have depth: sort
// by foot contact, slide to the side on very steep flights, then face the turn.
export function procession(s,u){
 const n=count(s),lag=s.path.lag;
 const tail=s.phase==='entering'?(n-1)*lag*step(u,0,s.looks?.85:.38):0;
 const line=[];
 for(let i=0;i<n;i++){
  const at=along(s,s.p,tail+(s.descending?i:-i)*lag);
  let [x,y,d,h]=s.path.at(at,s.dir);
  const p=i>>1,k=i%2;
  if(s.looks){

   if(s.index===2&&s.phase==='kindle'&&p)y+=arc(step(u,0,6.48))*19;
  }
  const alpha=s.index===5?1-step(at,s.path.end-.25,s.path.end):1;
  line.push({x,y:y+3*k,h,d,k,p,alpha});
 }
 return s.looks?line.sort((a,b)=>a.y-b.y):line;
}
export function landingMember(s,i){
 const k=i%2,p=i>>1;
 const start=1.57+k*.52;
 const [x,y,h]=k?[-22,80,58]:[-86,63,104];
 return {x,y,h,start,p,k};
}
export function portalMember(s,i,u){
 const p=i>>1,k=i%2;
 const a=s.looks?.09+i*.28:.16+k*.26,b=a+(s.looks?1.48:1.94);
 const v=s.phase==='lift'?step(u,a,b):0;
 const y=mix(s.looks?743:730,552,v);
 const x=mix(s.looks?[189,83,410,514][i]:k?84:186,s.looks?(p?324:279):308,step(v,0,.68));
 const h=mix(s.looks?94:116,19,v)*(k?.61:tall(s,p));
 return {k,p,x,y,h,v,d:p?-1:1,alpha:1-step(v,.80,1)};
}
