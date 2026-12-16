// Use the original inlay. A link in the braid, the tree and the peak
// receive light independently. The mask is calculated once at room load.
// No second tracing of the engraving and no per-frame pixel readbacks.
const clamp=x=>Math.min(1,Math.max(0,x));
export function cutInlay(stone){
 const sheet=()=>{
  const canvas=document.createElement('canvas');
  canvas.width=stone.width;canvas.height=stone.height;
  return canvas.getContext('2d')
 };
 const base=sheet(),hot=[sheet(),sheet(),sheet()];
 const {width:w,height:h}=stone;
 base.drawImage(stone,0,0);
 const gray=base.getImageData(0,0,w,h),a=gray.data;
 const bands=hot.map(c=>c.createImageData(w,h));
 for(let row=0;row<h;row++){
  const y=row*790/h;
  for(let col=0;col<w;col++){
   const j=4*(row*w+col),r=a[j],g=a[j+1],b=a[j+2];
   if(!a[j+3])continue;
   const dx=Math.abs(col*520/w-260);
   const jewel=dx*1.52+Math.abs(y-291)<54;
   const metal=clamp((r-b-26)/58)*clamp((g-b-5)/18)*clamp((r-73)/61);
   const light=Math.max(metal,jewel?clamp((b-r-12)/32):0);
   if(!light)continue;
   // Put each full, continuous line into only one mask.
   const peak=y<122+.73*dx,gem=dx*1.48+Math.abs(y-291)<84;
   const band=y>=649?0:(peak||gem)?2:1;
   const out=bands[band].data,l=.2*r+.69*g+.11*b;
   out[j]=Math.max(33,(l-88)*1.6);out[j+1]=172+.48*l;out[j+2]=148+.59*l;
   out[j+3]=a[j+3]*light;
   // Unpowered wire reads as a cut in the original slate.
   const m=light*.92,val=32+l*.35;
   a[j]=r*(1-m)+val*m;a[j+1]=g*(1-m)+(val+1)*m;a[j+2]=b*(1-m)+(val+6)*m;
  }
 }
 base.putImageData(gray,0,0);
 const out={slab:base.canvas};
 hot.forEach((ctx,i)=>{
  ctx.putImageData(bands[i],0,0);
  const c=sheet();
  c.shadowBlur=15*w/520;c.shadowColor='#12dcc9';c.drawImage(ctx.canvas,0,0);
  c.shadowBlur=6*w/520;c.drawImage(ctx.canvas,0,0);
  out['wire'+i]=c.canvas;
 });
 return out;
}
export function charge(s,index){
 if(index<s.round)return 1;
 if(index!==s.round)return 0;
 const t=s.t*(s.reduced?3:1),mix=clamp((t-.03)/.54);
 const start=s.web?.index===1?.4:0;
 if(s.phase==='partner')return .4*mix;
 return s.phase==='gear'?start+(1-start)*mix:start;
}
