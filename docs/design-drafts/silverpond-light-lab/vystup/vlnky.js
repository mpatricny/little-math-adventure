// The ripples are already painted in the lake below the first pier post.
// Sample their bright strokes once at native resolution. Leave the post,
// its shadow and the continuous lake colour on the original plate.
export function pierRipples(water){
 const layer=document.createElement('canvas'),w=126,h=34;
 layer.width=w;layer.height=h;
 const ctx=layer.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(water,299,299,w,h,0,0,w,h);
 const tile=ctx.getImageData(0,0,w,h),src=tile.data.slice();
 const light=(x,y)=>src[4*(y*w+x)+1];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x);
  const shore=Math.abs(x-w/2),band=Math.abs(y-h/2);
  const fade=Math.min(1,(shore-11)/8,(w/2-shore)/11,(h/2-band)/7);
  const local=(light(x,Math.max(0,y-3))+light(x,Math.min(h-1,y+3)))*.5;
  const stroke=Math.max(0,light(x,y)-local-3);
  const visibility=Math.max(0,fade)*src[i+3]/255;
  tile.data[i]=193;tile.data[i+1]=231;tile.data[i+2]=240;
  tile.data[i+3]=Math.min(135,stroke*2.35)*visibility;
 }
 ctx.putImageData(tile,0,0);
 return layer;
}

// A submerged stern displaces water on both sides. Draw after the
// reflection, before the hull. The bow and the deck stay completely dry.
export function waterline(draw,x,y,w,dir,time,dusk){
 const t=time*(dir>0?2.6:2.1)+(dir>0?0:.5);
 const width=w*(.435+.021*Math.sin(t-.36)),height=width*34/126;
 const cx=x-dir*w*.298,cy=y-w*.0015+.65*Math.sin(t-.85);
 draw({im:'pierRipples',kind:7,x:cx-width/2,y:cy-height/2,w:width,h:height,
  alpha:(.91+.08*Math.sin(t-.7))*(1-.5*dusk),flip:dir});
}
