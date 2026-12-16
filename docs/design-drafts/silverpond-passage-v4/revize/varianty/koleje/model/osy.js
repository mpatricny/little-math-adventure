// Orthographic mine trolley. +x runs along the track, +y is across it
// towards the camera, +z above the tread. The rail anchor never bobs.
export const tile={w:144,h:112,ox:72,oy:88,cols:8,steps:60};
export const pitch=.384,up=Math.sqrt(1-pitch*pitch);
export const wheel={axle:25.5,track:26.5,r:14.5,cap:31.3};
export const rim={x:54,y:32,z:65};
const {cos,sin,PI}=Math;
export function facing(yaw){
 // Identical end walls. A bend beyond 90° shows the other long wall.
 const n=Math.atan2(sin(yaw),cos(yaw));
 const a=n>PI/2?n-PI:n< -PI/2?n+PI:n;
 return Math.round((a/PI+.5)*tile.steps);
}
export function camera(frame){
 const a=PI*(frame/tile.steps-.5),c=cos(a),s=sin(a);
 return {c,s,project(x,y,z){
  const front=y*c-x*s;
  return [x*c+y*s,front*pitch-z*up,front*up+z*pitch];
 }};
}
export function orientation(yaw){
 const frame=facing(yaw);
 return {frame,...camera(frame)};
}
export function uv(frame){
 const {cols}=tile;
 return [frame%cols/cols,Math.floor(frame/cols)/cols,1/cols,1/cols];
}
export function fromNear(x,y,yaw,h){
 const {c,s}=orientation(yaw),dy=wheel.track*h/80;
 return {x:x-dy*s,y:y-dy*c*pitch,h,yaw,near:[x,y]};
}
// Six separate sockets in the bed. The two remaining pieces sit on opposite
// sides of the open box after four pieces are handed over to the foreman.
const bed=[[-20,-1,64,33],[16,1,65,33],[31,-12,69,32],[-32,11,69,30],[2,-10,78,35],[1,11,70,34]];
export function oreInBox(pose,index){
 const [x,y,z,size]=bed[index],m=pose.h/80;
 // Turning past an end face changes the visible wall, never the sockets.
 const dir=cos(pose.yaw)<0?-1:1;
 const [u,v,depth]=orientation(pose.yaw).project(x*dir,y*dir,z);
 return {x:pose.x+m*u,y:pose.y+m*v,size:m*size,depth,index};
}
export function clipRim(yaw){
 const {s,project}=orientation(yaw);
 const {x,y,z}=rim;
 // Polyline along the inside edge of the two walls that face the viewer.
 const a=x-3,b=y-3;
 const path=[[-a,-b],[-a,b],[a,b],[a,-b]];
 if(s>0)path.pop();else path.shift();
 return path.map(([u,v])=>project(u,v,z+.4).slice(0,2));
}
