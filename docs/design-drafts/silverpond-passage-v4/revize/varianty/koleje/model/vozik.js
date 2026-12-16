import {orientation,tile,clipRim,oreInBox,wheel,pitch,up,uv} from './osy.js';
const {cos,sin,PI}=Math;
const band=[(5+2/9)/8,(7+1/7)/8,(5/9)/8,(5/7)/8]; // 120px drum insert in cell 61
// Same three passes in both rooms and both renderers. Only the riveted
// steel ring rotates. The reflection and projecting brass hub do not.
export function carriage(pose,distance,draw){
 const {x,y,h,yaw}=pose,m=h/80;
 const {frame,c,s,project}=orientation(yaw);
 const material={im:'cartBody',norm:'cartBody-n',kind:6};
 draw({...material,x:x-tile.ox*m,y:y-tile.oy*m,w:tile.w*m,h:tile.h*m,uv:uv(frame)});
 if(c<.12)return;
 const direction=cos(yaw)<0?-1:1;
 const spin=direction*distance/wheel.r,co=cos(spin),si=sin(spin);
 // Project the plane of the wheel after applying the axle rotation.
 const basis=[c*co, up*si-pitch*s*co,-c*si,up*co+pitch*s*si];
 const radius=14.1*m;
 for(const u of [-wheel.axle,wheel.axle]){
  const [dx,dy]=project(u,30.26,wheel.r);
  draw({...material,uv:band,x:x+dx*m-radius,y:y+dy*m-radius,w:2*radius,h:2*radius,basis});
 }
}

export function cargo(c,ore,pose,count){
 if(count<=0)return;
 const points=clipRim(pose.yaw),m=pose.h/80;
 const sorted=Array.from({length:count},(_,i)=>oreInBox(pose,i)).sort((a,b)=>a.depth-b.depth);
 c.save();c.beginPath();
 // The far lip disappears behind the stones. The close lip and the short
 // end facing the viewer must occlude the bottom of every stone.
 c.moveTo(pose.x-100*m,pose.y-124*m);
 c.lineTo(pose.x+points[0][0]*m,pose.y+points[0][1]*m);
 for(const [a,b] of points.slice(1))c.lineTo(pose.x+a*m,pose.y+b*m);
 c.lineTo(pose.x+100*m,pose.y-124*m);c.closePath();c.clip();
 for(const {index,x,y,size} of sorted){
  c.save();c.translate(x,y);c.rotate(index*1.859);
  c.drawImage(ore,-size/2,-size/2,size,size);c.restore();
 }
 c.restore();
}
export function cartShadow(c,pose){
 const {x,y,h}=pose,m=h/80;
 const {s,c:co,project}=orientation(pose.yaw);
 c.save();c.translate(x,y);c.scale(m,m);
 c.save();c.transform(co,-s*pitch,s,co*pitch,0,0);
 const shade=c.createRadialGradient(0,0,7,0,0,50);
 shade.addColorStop(0,'#1a0c11bf');shade.addColorStop(.8,'#1809146e');shade.addColorStop(1,'#18091400');
 c.scale(1.31,.91);c.fillStyle=shade;c.fillRect(-51,-51,102,102);c.restore();
 for(const u of [-wheel.axle,wheel.axle])for(const v of [-wheel.track,wheel.track]){
  const [px,py]=project(u,v,0);
  c.fillStyle='#160b15a0';c.beginPath();c.ellipse(px,py,7,1.8,0,0,PI*2);c.fill();
 }
 c.restore();
}
export function drawCart(c,art,pose,distance,count=0){
 cartShadow(c,pose);
 carriage(pose,distance,({im,x,y,w,h,uv,basis})=>{
  const img=art[im],[u,v,r,t]=uv;
  c.save();c.translate(x+w/2,y+h/2);
  if(basis)c.transform(...basis,0,0);
  c.drawImage(img,u*img.width,v*img.height,r*img.width,t*img.height,-w/2,-h/2,w,h);
  c.restore();
 });
 cargo(c,art.ore,pose,count);
}
