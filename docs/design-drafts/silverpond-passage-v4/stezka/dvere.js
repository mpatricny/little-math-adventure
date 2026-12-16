import plans from './scenes.json' with {type:'json'};
const gate=plans.return;
export function doorway(c,api,t,angle){
 // Use the very same registered plates as Výstup. No substitute scenery at the return.
 const {art}=api;
 for(const {name,x,y,w,h} of art.t4){
  if(name==='foreground')continue;
  const k=16/17;
  c.drawImage(art['F'+name],x*k,y*k,w*k,h*k);
  if(name==='sky')api.glow(385,151,257,'#ffe7b0',.18+.04*Math.sin(t*.51));
  if(name==='clouds')api.glow(216,288,153,'#ffb17a',.105+.065*Math.sin(t*.82));
 }
 if(!angle)return;
 const [x0,y0,x1,y1]=gate.door,[x,y,l,v,c1,c2,m,n,c3,c4,r,z,e,f]=gate.inner;
 c.save();
 c.beginPath();c.moveTo(x,y);c.lineTo(l,v);c.quadraticCurveTo(c1,c2,m,n);c.quadraticCurveTo(c3,c4,r,z);
 c.lineTo(e,f);c.closePath();c.clip();
 const scale=(y1-y0)/art.Ftown.height;
 c.fillStyle='#182032';c.fillRect(x0,y0,x1-x0,y1-y0);
 c.drawImage(art.Ftown,912-art.Ftown.width*scale*.41,y0,art.Ftown.width*scale,y1-y0);
 const shade=c.createLinearGradient(0,y0,0,y1);
 shade.addColorStop(0,'#1d0f0eb2');shade.addColorStop(.83,'#fdac641a');shade.addColorStop(1,'#48291c90');
 c.fillStyle=shade;c.fillRect(x0,y0,x1-x0,y1-y0);
 api.glow(922,356,68,'#ff9850',.29+.09*Math.sin(t*5));
 // The original leaves slide into grooves on either side, inside the arch.
 for(const side of [-1,1]){
  const offset=side*71*angle;
  c.save();
  c.translate(offset,0);c.beginPath();c.rect(side<0?x0:912,y0,side<0?912-x0:x1-912,y1-y0);c.clip();
  const face=art.t4.find(a=>a.name==='ridge');
  const k=16/17;c.drawImage(art.Fridge,face.x*k,face.y*k,face.w*k,face.h*k);
  c.fillStyle='#170f0fcc';c.fillRect(912+(side<0?-3:0),y0,3,y1-y0);
  c.restore();
 }
 c.restore();
 api.glow(911,467,147,'#ffcf6a',angle*(.19+.04*Math.sin(t*4)));
}

// Keep the actual painted ledge in front of the wheels until the complete
// rear axle has rolled out of sight. It does not dim with the door leaves.
export function scree(c,art){
 const {x,y,w,h}=art.t4.find(a=>a.name==='foreground');
 const k=16/17;
 c.drawImage(art.Fforeground,x*k,y*k,w*k,h*k);
}
