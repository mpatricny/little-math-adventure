// The same frame and mirror sign drive both textures in a 2D-only browser.
// Work on just the current actor, at preview resolution, and cache decoded poses.
import {clamp} from './voyage.js';
export function lightSprites(images,colors,material){
 const pool=new Map();
 function decode(img,u,v,r,t,w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,u*img.width,v*img.height,r*img.width,t*img.height,0,0,w,h);
  return [g,g.getImageData(0,0,w,h)];
 }
 return function shade(s,im,norm,uv,x,y,width,height,flip,mode){
  const id=[im,uv.join('/'),width>200?2:1].join(':');
  if(!pool.has(id)){
   const size=material?.size(im,width)||(width>200?244:144);
   const w=Math.min(size,Math.ceil(images[im].width*uv[2])),h=Math.round(w*height/width);
   const [ctx,base]=decode(images[im],...uv,w,h),[,n]=decode(images[norm],...uv,w,h);
   pool.set(id,{ctx,b:base.data,n:n.data,out:ctx.createImageData(w,h),w,h});
   if(pool.size>80)pool.delete(pool.keys().next().value);
  }
  const buffer=pool.get(id),{ctx,b,n,out,w,h}=buffer,a=out.data;
  if(mode===0&&material?.paint(buffer,s,im,x,y,width,height,colors[s.color],flip))return ctx.canvas;
  buffer.last=undefined;
  const tint=colors[s.color],ambient=[1.11-.72*s.dusk,1.10-.57*s.dusk,1.07-.31*s.dusk];
  const z=clamp((y+height)/675,.36,.95)*255;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=(j*w+i)*4;
   if(!b[p+3])continue;
   a[p+3]=b[p+3];
   if(mode===1){a[p]=a[p+1]=a[p+2]=z;continue}
   if(mode===2){a[p]=flip<0?255-n[p]:n[p];a[p+1]=n[p+1];a[p+2]=n[p+2];continue}
   const nx=(1-n[p]/127.5)*flip,ny=n[p+1]/127.5-1,nz=n[p+2]/127.5-1;
   const dx=s.light.x-x-(flip<0?1-i/w:i/w)*width,dy=y+j/h*height-s.light.y;
   const d2=dx*dx+dy*dy+2116,q=d2/25921;
   const nd=Math.max(0,(nx*dx+ny*dy+nz*46)/Math.sqrt(d2));
   const range=s.power*(.1+nd*1.05)/(1+q*1.65+q*q*1.35);
   for(let c=0;c<3;c++){
    const intensity=b[p+c]*(ambient[c]+.14*Math.max(0,ny))+(b[p+c]+20)*range*tint[c];
    a[p+c]=intensity>202?202+53*(1-Math.exp((202-intensity)/53)):intensity;
   }
  }
  ctx.putImageData(out,0,0);return ctx.canvas;
 };
}
