import {HAIR,COLORS,HEIGHTS,recolor,sanitizeLook} from '../../appearance/appearance.js';
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const clamp=v=>Math.min(1,Math.max(0,v));
function ramp(palette,mid){
 const light=rgb(palette.hex),dark=rgb(palette.dark);
 return Array.from({length:256},(_,i)=>light.map((top,k)=>{
  if(i<52)return dark[k]*(.32+.68*i/52);
  if(i<mid)return dark[k]+(top-dark[k])*(i-52)/(mid-52);
  return top+(255-top)*(i-mid)/(255-mid)*.81;
 }));
}
// Keep warm cheek, ear and star highlights. Only the warm ochre hair, the
// blue textile and the luminous markings on the fox change material.
function material(name,boy,look){
 // Reuse a single cell, never a copy of the full 2048 px atlas per player.
 // The source is shared by the guild and by both players' sessions.
 const out=document.createElement('canvas');
 const ctx=out.getContext('2d',{willReadFrequently:true});
 const hair=ramp(HAIR[look.hair],181),cloth=ramp(COLORS[look.color],123);
 let last,previousX,previousY;
 return (img,x,y,w,h)=>{
  if(last===img && x===previousX && y===previousY && out.width===w && out.height===h)return out;
  if(out.width!==w||out.height!==h){out.width=w;out.height=h}
  else ctx.clearRect(0,0,w,h);
  ctx.drawImage(img,x,y,w,h,0,0,w,h);
  last=img;previousX=x;previousY=y;
  const frame=ctx.getImageData(0,0,out.width,out.height),p=frame.data;
  if(name==='fox')recolor(p,out.width,0,look,null,null,1,'fox');
  else {
   for(let i=0;i<p.length;i+=4){
    if(!p[i+3])continue;
    const x=(i/4%out.width)%w/w,y=Math.floor(i/4/out.width)%h/h;
    const r=p[i],g=p[i+1],b=p[i+2];
    const locks=boy?y<.49&&(y<.22||x<.4||x>.80&&y<.31):y<.52&&(x<.58||y<.29||x>.775&&y<.355);
    const mantle=boy?y>.355&&y<.82:y>.39&&y<.76;
    let dest,k;
    if(locks&&(!boy||look.hair!==1)&&r>g+19&&r>b+28){
     const tint=(g-b)/(r-b);
     k=clamp((r-b-28)/31)*clamp(((boy?.76:.36)-tint)*8);
     dest=hair[(r*.45+g*.63)|0]||hair[255];
    }else if(mantle&&b>r+6&&b>g+5){
     k=clamp((b-r-5)/19)*clamp((b-g-4)/15)*.98;
     dest=cloth[b];
    }
    if(dest)for(let c=0;c<3;c++)p[i+c]+=(dest[c]-p[i+c])*k;
   }
  }
  ctx.putImageData(frame,0,0);
  return out;
 };
}
function scale(rect,factor){
 const [x,y,w,h]=rect;
 return [x+w*(1-factor)/2,y+h*(1-factor),w*factor,h*factor];
}
export function wearCostume(name,actor,choice,boySheet){
 const look=sanitizeLook(choice);
 if(boySheet){
  const worldRect=scale([178,224,166,249],HEIGHTS[look.height]);
  return {still:boySheet,stillRect:worldRect,material:material(name,true,look),
    motion:{frameSize:[280,420],columns:2,rows:2,fps:13,worldRect,
     clips:{idle:[0,0,1,2,1,0,0,3,3,3,3,3,0]},sheets:[boySheet]}};
 }
 const m=actor.motion;
 const amount=name==='knight'?HEIGHTS[look.height]:1;
 return {...actor,material:material(name,false,look),stillRect:scale(actor.stillRect,amount),
  motion:m&&{...m,worldRect:scale(m.worldRect,amount)}};
}
