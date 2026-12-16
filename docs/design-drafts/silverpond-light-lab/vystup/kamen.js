// Canvas companion to role 9 in light.glsl. Render at door resolution and
// cache between pointer changes. A stationary plate costs a single drawImage.
import {clamp} from '../odpluti/voyage.js';
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
export const stoneLight={
 size(im,width){return im==='slab'?width>200?412:175:0},
 paint(buf,s,im,x,y,width,height,tint){
  if(im!=='slab')return false;
  const {ctx,b,n,out,w,h}=buf,a=out.data,t=s.crop||1;
  const d=s.dusk,l=s.light;
  const key=[d,t,s.color,s.power,s.power&&l.x,s.power&&l.y,x,y,width,height].join('/');
  if(buf.last===key)return true;
  const base=[1.038-.808*d,1.027-.667*d,1.02-.34*d];
  const glint=[.11,.081,.05];
  for(let j=0;j<h;j++){
   const v=(j+.5)/h;
   if(v<1-t)continue;
   const shade=.54+.46*smooth(Math.min(v-(1-t),1-v)/.086);
   const dy=y+v*height-l.y;
   for(let i=0;i<w;i++){
    const u=(i+.5)/w,k=4*(j*w+i);
    a[k+3]=b[k+3];
    if(!a[k+3])continue;
    const nx=1-n[k]/127.5,ny=n[k+1]/127.5-1,nz=n[k+2]/127.5-1;
    const bay=(.61+.39*smooth(Math.min(u,1-u)/.061))*shade*n[k+3]/255;
    const sun=.68+.72*Math.max(0,(-.63*nx+.69*ny+.52*nz)/1.069);
    const highlight=Math.pow(clamp((-.37*nx+.41*ny+.83*nz)/.997),19)*(1-d*.66)*255;
    const dx=l.x-x-u*width,d2=dx*dx+dy*dy+2116,q=d2/20736;
    const range=s.power?.74*s.power*(.11+1.5*Math.max(0,(nx*dx+ny*dy+nz*46)/Math.sqrt(d2)))/(1+q*1.65+q*q*1.35):0;
    for(let c=0;c<3;c++){
     const intensity=(b[k+c]*base[c]*sun+glint[c]*highlight)*bay+(b[k+c]+21.7)*range*tint[c];
     a[k+c]=intensity>202?202+53*(1-Math.exp((202-intensity)/53)):intensity;
    }
   }
  }
  ctx.putImageData(out,0,0);buf.last=key;return true;
 }
};
