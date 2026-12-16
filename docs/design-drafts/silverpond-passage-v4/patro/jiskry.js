// Shared by the gallery around the terrace and the lower stations.
export function particles(g,id,rect,main,focus=false){
 const [x,y,w,h]=rect;
 const hot=focus||g.hover===id||g.focus===id,active=hot||main;
 const color=hot?'#93ffef':main?'#ffd66c':'#88dbd0';
 if(!active)return;
 const r=Math.min(w,h)*.47,u=.5+.5*Math.sin(g.t*3);
 g.light(x,y,r*1.52,color,(hot?.51:.23)+u*.14);
 for(let i=0;i<8;i++){
  const t=(i*.123+g.t*.46)%1;
  const px=x+r*.84*Math.sin(i*9.3+t*.72),py=y+r*.71-t*r*1.54;
  const q=Math.sin(t*Math.PI);
  g.light(px,py,14*q+.1,color,q*.7);
  g.dot(px,py,2.4*q,color)
 }
}
