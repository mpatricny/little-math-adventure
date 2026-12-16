import {tripHost} from '../pribeh/zaznam.js';
import {DEFAULTS, COLORS, HEIGHTS, sanitizeLook, recolor} from '../../../../src/appearance/appearance.js';
import boySources from './art/travel.json' with {type:'json'};
export * from '../../../../src/appearance/appearance.js';
let boy, loading;
export async function decodePair(sources){
  const load=async src=>{
    const image=new Image();image.src=src;await image.decode();return image;
  };
  const [image,normal]=await Promise.all([load(sources.image),load(sources.normal)]);
  return {image,normal};
}
export async function prepareCrewLooks(looks=loadLooks()){
  if(!looks?.some(v=>v?.characterType==='boy_knight'))return;
  if(!boy)boy=await (loading??=decodePair(boySources));
}
const isBoy=look=>look?.characterType==='boy_knight';
const KEY='kamenohrad.studie.dvojice.v1';
export function loadLooks(){
  const family=tripHost()?.looks;if(family)return family.map((look,i)=>sanitizeLook(look,i));
  let stored;
  try {stored=JSON.parse(localStorage.getItem(KEY))} catch {}
  return DEFAULTS.map((_,player)=>sanitizeLook(stored?.[player],player));
}
export function selectedLooks(pair){
  if(pair||tripHost()?.looks)return loadLooks();
  // Leave the original solo actors in place until the first wardrobe selection.
  try{
    const data=JSON.parse(localStorage.getItem(KEY));
    if(data?.[0])return [sanitizeLook(data[0])];
  }catch{}
  return null;
}
export function saveLooks(looks){
  if(tripHost()?.looks)return false;
  try{
    const previous=loadLooks();
    localStorage.setItem(KEY,JSON.stringify(previous.map((stored,p)=>sanitizeLook(looks[p]??stored,p))));
    return true;
  }catch{return false}
}

export const LIGHTS={
  forge:{x:-.78,y:.50,z:.37,ambient:[.83,.72,.69],tint:[.68,.46,.24]},
  dusk:{x:.69,y:.61,z:.38,ambient:[.65,.70,.86],tint:[.38,.55,.72]},
  dawn:{x:-.55,y:.65,z:.53,ambient:[.87,.86,.88],tint:[.32,.29,.26]}
};

// Diffuse and tangent-space textures have identical UVs, even for a mixed pair.
function plates(image,look,tile,normal){
  const el=document.createElement('canvas');
  el.width=el.height=6*tile;
  const c=el.getContext('2d',{willReadFrequently:true});
  c.imageSmoothingQuality='high';
  c.drawImage(image,0,0,el.width,el.height);
  if(isBoy(look)){
    if(!boy)throw new Error('Zavolej prepareCrewLooks před vykreslením.');
    const src=normal?boy.normal:boy.image,t=src.width/4;
    for(let i=0;i<16;i++){
      const x=i%6*tile,y=Math.floor(i/6)*tile;
      c.clearRect(x,y,tile,tile);
      c.drawImage(src,i%4*t,Math.floor(i/4)*t,t,t,x,y,tile,tile);
    }
  }
  return el;
}
export function createOutfitNormals(image,look,tile=192){
  return isBoy(look)?plates(image,look,tile,true):image;
}
export function createOutfitAtlas(image,look,tile=192){
  const profile=sanitizeLook(look), el=plates(image,profile,tile,false);
  const c=el.getContext('2d');
  for(let f=0;f<34;f++){
    const x=(f%6)*tile,y=Math.floor(f/6)*tile;
    const frame=c.getImageData(x,y,tile,tile);
    recolor(frame.data,tile,f,profile);
    c.putImageData(frame,x,y);
  }
  return el;
}

// The mark is independent of every customization. Identical outfits remain identifiable.
export function drawBadge(c,player,color,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);
  const gold=c.createLinearGradient(0,-1,0,1);
  gold.addColorStop(0,'#fff5b4');gold.addColorStop(.4,'#e3a745');
  gold.addColorStop(.68,'#96511f');gold.addColorStop(1,'#ffcc6d');
  const disc=(s,v)=>{c.fillStyle=v;c.beginPath();c.arc(0,0,s,0,Math.PI*2);c.fill()};
  disc(1.05,'#261323');disc(.98,gold);disc(.86,'#1c1730');
  const enamel=c.createRadialGradient(0,-.8,0,0,0,1.1);
  enamel.addColorStop(0,COLORS[color].hex);
  enamel.addColorStop(.6,COLORS[color].dark);enamel.addColorStop(1,'#161632');
  disc(.79,enamel);
  c.fillStyle='#fffae1';
  c.beginPath();
  if(!player){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,len=i%2?.34:.69;
      c.lineTo(Math.cos(a)*len,Math.sin(a)*len);
    }
    c.fill();disc(.24,'#ffe398');
  }else{
    c.moveTo(.10,-.60);
    c.bezierCurveTo(-.72,-.25,-.11,.58,.59,.19);
    c.bezierCurveTo(.26,.94,-.66,.59,-.60,-.04);
    c.bezierCurveTo(-.57,-.44,-.17,-.65,.10,-.60);c.fill();
    c.save();c.translate(.35,-.28);c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,len=i%2?.09:.26;
      c.lineTo(Math.cos(a)*len,Math.sin(a)*len);
    }
    c.fill();c.restore();
  }
  c.restore();
}

export function createCrew(image,cells,looks=loadLooks(),normals=null){
  const tile=image.width/6, cache=new Map();
  const outfit=DEFAULTS.map((_,i)=>sanitizeLook(looks[i],i));
  const work=document.createElement('canvas');
  work.width=work.height=tile;
  const read=work.getContext('2d',{willReadFrequently:true});
  function extract(atlas,frame,cols=6){
    const t=atlas.width/cols;
    read.clearRect(0,0,tile,tile);
    read.drawImage(atlas,frame%cols*t,Math.floor(frame/cols)*t,t,t,0,0,tile,tile);
    return read.getImageData(0,0,tile,tile);
  }
  function flush(key){
    const surface=cache.get(key);
    if(surface)surface.width=surface.height=0;
    cache.delete(key);
  }
  function sprite(frame,p,light,flip){
    const lighting=normals&&LIGHTS[light];
    const key=p+'/'+frame+(lighting?'/'+light+'/'+flip:'');
    if(cache.has(key))return cache.get(key);
    const male=frame<16&&isBoy(outfit[p]),cols=male?4:6;
    const data=extract(male?boy.image:image,frame,cols);
    const normal=lighting?extract(male?boy.normal:normals,frame,cols).data:null;
    recolor(data.data,tile,frame,outfit[p],normal,lighting,flip);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=tile;
    canvas.getContext('2d').putImageData(data,0,0);
    if(cache.size>=56)flush(cache.keys().next().value);
    cache.set(key,canvas);
    return canvas;
  }
  function setLook(p,value){
    const next=sanitizeLook(value,p);
    if(next.color!==outfit[p].color||next.hair!==outfit[p].hair||next.characterType!==outfit[p].characterType){
      for(const key of cache.keys())if(key.startsWith(p+'/'))flush(key);
    }
    outfit[p]=next;
  }
  function draw(c,{player=0,fox=false,x,y,h,moving=false,dir=1,time=0,badge=false,pose,light,shadow=true},shade){
    const p=player===1?1:0, profile=outfit[p];
    const meta=cells.meta[fox?moving?'trot':'fox':'walk'];
    const phase=time+p*1.63;
    const action=moving?Math.floor(time*(fox?14:12))%(fox?8:4)
      :fox?Math.floor(phase*6)%10:phase%4>3.80?15:11;
    const frame=meta.start+(Number.isInteger(pose)&&pose>=0&&pose<meta.count?pose:action);
    // At full stride the fox crouches. Do not inflate its 182px silhouette
    // to the standing height (248px). Align ear-to-jaw scale across both sets.
    const crouch=fox&&moving?meta.visible/cells.meta.fox.visible*1.055:1;
    const breath=!fox&&!moving&&pose===undefined?1+.006*Math.sin(phase*2.85):1;
    const height=h*crouch*breath*(fox?1:HEIGHTS[profile.height]),s=cells.tile*height/meta.visible;
    const flip=(dir<0?-1:1)*meta.flip;
    c.save();c.translate(x,y);
    if(shadow){
      c.save();c.scale(1,.18);
      const r=height*(fox?.63:.45),shadow=c.createRadialGradient(0,0,0,0,0,r);
      shadow.addColorStop(0,'#1c0c21d9');shadow.addColorStop(.63,'#1c0c2170');shadow.addColorStop(1,'#1c0c2100');
      c.fillStyle=shadow;c.fillRect(-r,-r,r*2,r*2);c.restore();
    }
    c.save();c.scale(flip,1);
    const top=-meta.base*height/meta.visible;
    if(shade&&normals){
      // A room may sample the live light field at the exact position
      // of this frame. Keep the boy, girl and fox atlas UVs independent.
      const male=frame<16&&isBoy(outfit[p]),atlas=male?boy.normal:normals,cols=male?4:6;
      const t=atlas.width/cols,uv=[frame%cols*t,Math.floor(frame/cols)*t,t,t];
      const surface=shade(sprite(frame,p,null,flip),atlas,uv,flip,top+s/2);
      c.drawImage(surface,-s/2,top,s,s);
    }else c.drawImage(sprite(frame,p,light,flip),-s/2,top,s,s);
    c.restore();
    if(badge){
      const radius=typeof badge==='number'?badge:Math.max(10,Math.min(19,height*.19));
      drawBadge(c,p,profile.color,0,-height-1.6*radius,radius);
    }
    c.restore();
  }
  function dispose(){for(const key of cache.keys())flush(key);work.width=work.height=0}
  return {draw,setLook,dispose};
}
