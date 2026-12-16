// Reuse the room's decoded art and colourised crew. Cloning the Stage
// instance would duplicate all four sprite atlases on each visit.
import {Stage,decode,W,H} from '../../../patro/atelier.js';
import {createCrew,prepareCrewLooks,sanitizeLook} from '../../../dvojice/crew.js';
import scene from './scenes.json' with {type:'json'};

const anchors=Object.fromEntries(scene.elements.map(a=>[a.id,a]));
const plate=anchors.plate;
const position=({x,y,width,height})=>`left:${(x-width/2)*100/W}%;top:${(y-height/2)*100/H}%;width:${width*100/W}%;height:${height*100/H}%`;

export function openPlate({host,stage,room='K01',looks,assets,label,draw,press,drag,onError}){
 const surface=document.createElement('section'),canvas=document.createElement('canvas');
 const behind=[...host.children].filter(el=>el.matches('canvas,.controls')&&!el.inert);
 for(const el of behind)el.inert=true;
 surface.setAttribute('aria-label',label);
 surface.style.cssText=`position:absolute;z-index:${plate.depth};touch-action:none;user-select:none;${position(plate)}`;
 canvas.width=W;canvas.height=H;
 canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
 surface.append(canvas);
 host.append(surface);
 const controls=new Map(),quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let g,destroyed=false,paused=false,raf,last,held;
 const sync=()=>{
  const keys=new Set();
  for(const {id,label,x,y,w:width,h:height} of g.hits){
   keys.add(id);
   let btn=controls.get(id);
   if(!btn){
    btn=document.createElement('button');btn.type='button';btn.dataset.hit=id;
    btn.onfocus=()=>{g.focus=btn.matches(':focus-visible')?id:''};
    btn.onblur=()=>{g.focus=''};
    btn.onclick=ev=>{
     ev.stopPropagation();
     if(!ev.detail&&!paused&&!destroyed)press(g,id);
    };
    surface.append(btn);controls.set(id,btn);
   }
   if(btn.getAttribute('aria-label')!==label)btn.setAttribute('aria-label',label);
   const css=position({x,y,width,height});
   if(btn.dataset.box!==css){
    btn.dataset.box=css;
    btn.style.cssText=`position:absolute;opacity:0;margin:0;padding:0;min-height:0;min-width:0;border:0;cursor:pointer;${css}`;
   }
  }
  for(const [id,b] of controls)if(!keys.has(id)){b.remove();controls.delete(id)}
 };
 const point=e=>{
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
  return {x,y,id:g.hit(x,y,e.pointerType==='touch'?Math.min(11,7*W/r.width):0)};
 };
 surface.onpointerdown=e=>{
  e.stopPropagation();
  if(!g||paused||!e.isPrimary||e.button!==0)return;
  const p=point(e);if(!p.id)return;
  surface.setPointerCapture(e.pointerId);g.down=p.id;held={...p,key:e.pointerId};
 };
 surface.onpointermove=e=>{
  if(!g||paused||!e.isPrimary)return;
  g.hover=point(e).id;
  if(held)g.down=held.id===g.hover?g.hover:'';
 };
 surface.onpointerleave=()=>{if(g)g.down=g.hover=''};
 surface.onpointercancel=surface.onlostpointercapture=()=>{held=null;if(g)g.down=''};
 surface.onpointerup=e=>{
  e.stopPropagation();
  if(!g||paused||held?.key!==e.pointerId)return;
  const p=point(e),from=held;held=null;g.down='';
  if(e.pointerType==='touch')g.hover='';
  if(p.id===from.id)press(g,p.id);
  else if(drag&&Math.hypot(p.x-from.x,p.y-from.y)>20)drag(g,from.id,p);
 };
 function frame(time){
  if(paused||destroyed||!g)return;
  if(!last||time-last>=(1000/(quiet?15:30)-2)){
   g.t+=last?Math.min(.1,(time-last)/1000):0;last=time;
   try{g.start();draw(g);if(destroyed)return;sync()}
   catch(err){onError(err);return}
  }
  raf=requestAnimationFrame(frame);
 }
 const api={
  surface,
  pause(value){
   if(paused===!!value||destroyed)return;
   paused=!!value;surface.inert=paused;held=null;last=0;
   if(g)g.down=g.hover='';
   cancelAnimationFrame(raf);
   if(!paused&&g)raf=requestAnimationFrame(frame);
  },
  dispose(){
   if(destroyed)return;
   destroyed=true;cancelAnimationFrame(raf);controls.clear();surface.remove();
   for(const el of behind)el.inert=false;
   if(g?.crew&&g.crew!==stage?.crew)g.crew.dispose();
   g=held=null;surface.replaceChildren();
   canvas.width=canvas.height=1;
  }
 };
 const keys=stage?assets.filter(key=>!stage.getAsset(key)):['crew','normals',...assets];
 decode(keys).then(async images=>{
  if(destroyed)return;
  const base=stage??new Stage(canvas,room,images);
  const cast=base.looks.map((look,i)=>looks?.[i]?sanitizeLook(looks[i],i):look);
  const changed=cast.some((look,i)=>Object.keys(look).some(k=>look[k]!==base.looks[i][k]));
  if(changed)await prepareCrewLooks(cast);
  if(destroyed)return;
  g=Object.create(base);
  g.host=id=>anchors[id]??base.host(id);
  g.getAsset=id=>images[id]??base.getAsset(id);
  if(changed){
   g.looks=cast;
   g.crew=createCrew(g.getAsset('crew'),window.scenario.cells,cast,g.getAsset('normals'));
  }
  g.c=canvas.getContext('2d',{alpha:false});
  Object.assign(g,{hits:[],hover:'',focus:'',down:'',t:0,quiet});
  if(!paused)frame(performance.now());
 }).catch(err=>{if(!destroyed)onError(err)});
 return api;
}
