// Artwork, foot contacts and foreground masks share one source pixel grid.
export function shotFrame(image,{width=1280,height=720,cx=width/2,cy=height/2}={}){
 const scale=Math.min(width/image.width,height/image.height);
 const w=image.width*scale,h=image.height*scale,left=cx-w/2,top=cy-h/2;
 const point=([x,y])=>[left+x*scale,top+y*scale];
 const source=([x,y])=>[(x-left)/scale,(y-top)/scale];
 function clip(c,polygon,outside=false){
  c.beginPath();
  if(outside)c.rect(0,0,c.canvas.width,c.canvas.height);
  c.moveTo(...point(polygon[0]));
  for(const p of polygon.slice(1))c.lineTo(...point(p));
  c.closePath();c.clip('evenodd');
 }
 return {scale,point,source,clip,cx,cy,width:w,height:h};
}

// Each [x,y,height] marks a foot contact and its local character height.
// The same clock drives travel, hit projection and the companion's trail.
export function shotPath(frame,marks,{pace=4.2,lag=.23}={}){
 if(marks.length<2||!(pace>0)||!(lag>=0)||marks.some(p=>!(p[2]>0)))throw new RangeError('Invalid shot path');
 const points=marks.map(frame.point), heights=marks.map(p=>p[2]*frame.scale);
 const times=[0],dirs=[];
 for(let i=1;i<marks.length;i++){
  const [x,y]=points[i], [a,b]=points[i-1];
  const speed=pace*(heights[i]+heights[i-1])/2;
  const dt=Math.hypot(x-a,1.46*(y-b))/speed;
  if(!Number.isFinite(dt)||dt<=0)throw new RangeError('Invalid shot segment '+i);
  times.push(times[i-1]+dt);dirs.push(Math.sign(x-a)||dirs[i-2]||1);
 }
 const end=times.at(-1);
 function at(t,direction=1){
  // Extend the initial approach by one companion spacing before the first stop.
  t=Math.max(-lag,Math.min(end,t));
  let i=0;
  while(i<times.length-2&&times[i+1]<t)i++;
  const f=(t-times[i])/(times[i+1]-times[i]);
  const [x,y]=points[i],[a,b]=points[i+1];
  return [x+f*(a-x),y+f*(b-y),dirs[i]*direction,heights[i]+f*(heights[i+1]-heights[i])];
 }
 function nearest(x,y){
  let min=Infinity,t=0;
  for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],dx=points[i][0]-a,dy=points[i][1]-b;
   const f=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
   const dist=Math.hypot(x-a-f*dx,y-b-f*dy);
   if(dist<min){min=dist;t=times[i-1]+f*(times[i]-times[i-1])}
  }
  return t;
 }
 // When turning back the fox leads down the trail, without changing sides.
 const pairAt=(t,d=1)=>[at(t,d),at(t-lag,d)];
 return {points,times,end,lag,at,nearest,pairAt};
}
