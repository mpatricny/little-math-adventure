import layouts from './scenes.json' with {type:'json'};

// Bind art to the actual scene before SceneBuilder constructs the hosts.
export function registerRoom(activity,tables,bank){
 const {scene,asset,key,elements}=layouts[activity];
 tables.textures.images[asset]=bank[key].path;
 for(const id of bank[key].layers)tables.textures.images[key+'-'+id]=key+'-'+id;
 tables.scenes.scenes[scene].elements.push(...elements.map(h=>({
  ...h,id:'light-'+h.id,asset:'ui.containers.empty'
 })));
}

// A pointer reveals small-scale grain. Work is bounded by the lamp footprint,
// independent of the display resolution. Canvas and WebGL read the same maps.
function inspection(scene,key,h){
 const normal=scene.textures.get(key+'-relief').getSourceImage();
 const read=document.createElement('canvas'),sw=normal.width,sh=normal.height;
 read.width=sw;read.height=sh;
 const ctx=read.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(normal,0,0);
 const src=ctx.getImageData(0,0,sw,sh).data;
 read.width=read.height=1;
 const r=h.data.radius,n=2*Math.ceil(r*sw/h.width);
 const name=key+'-follow',canvas=scene.textures.createCanvas(name,n,n);
 const surface=canvas.context,buffer=surface.createImageData(n,n);
 const lamp=scene.add.image(h.x,h.y,name).setDepth(h.depth).setScale(r*2/n)
  .setBlendMode('ADD').setAlpha(0).setName('changing-light');
 let tx,ty,hot=0,lastX,lastY;
 const moved=p=>{
  tx=p.x;ty=p.y;hot=scene.time.now+500;
 };
 scene.input.on('pointermove',moved);scene.input.on('pointerdown',moved);
 scene.events.once('shutdown',()=>{
  scene.input.off('pointermove',moved);scene.input.off('pointerdown',moved);
  lamp.destroy();scene.textures.remove(name);
 });
 return now=>{
  const strength=Math.min(1,Math.max(0,(hot-now+580)/580));
  lamp.setAlpha(strength);
  if(!strength||Math.abs(tx-lastX)+Math.abs(ty-lastY)<3)return;
  lastX=tx;lastY=ty;
  const x=Math.floor((tx-h.x+h.width/2)*sw/h.width),y=Math.floor((ty-h.y+h.height/2)*sh/h.height);
  const bytes=buffer.data;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=(j*n+i)*4,dx=n/2-i,dy=j-n/2,u=x-dx,v=y+dy;
   const fall=1-4*(dx*dx+dy*dy)/n**2;
   if(fall<=0||u<0||u>=sw||v<0||v>=sh){bytes[k+3]=0;continue}
   const l=(v*sw+u)*4;
   const nx=src[l]/127.5-1,ny=src[l+1]/127.5-1,nz=Math.sqrt(Math.max(.02,1-nx*nx-ny*ny));
   const z=src[l+2]/255,dz=9+42*(1-z);
   const dot=(dx*nx+dy*ny+dz*nz)/Math.sqrt(dx*dx+dy*dy+dz*dz);
   const alpha=(.10+.56*Math.max(0,dot)+.5*Math.max(0,dot)**12)*fall**2*(.33+.67*z);
   bytes[k]=255;bytes[k+1]=222;bytes[k+2]=148;bytes[k+3]=alpha*66;
  }
  surface.putImageData(buffer,0,0);canvas.refresh();lamp.setPosition(tx,ty);
 };
}

export function animateRoom(scene,activity){
 const {key,elements}=layouts[activity];
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const glow=[],sources=[],anchors=[];
 let follow;
 for(const spec of elements){
  const h=scene.sceneBuilder.getElementDef('light-'+spec.id);
  if(h.data.cut){
   const im=scene.add.image(h.x,h.y,key+'-'+spec.id).setName('layer-'+spec.id).setDepth(h.depth);
   im.setScale(Math.min(h.width/im.width,h.height/im.height));
  }
  if(spec.id==='lampFollow'){
   if(!still)follow=inspection(scene,key,h);
   continue;
  }
  if(!h.data.color)continue;
  const frame=scene.sceneBuilder.getElementDef('light-lampFollow');
  const im=scene.add.image(frame.x,frame.y,key+'-'+spec.id+'-light').setName('glow-'+spec.id)
   .setDepth(h.depth+.2).setBlendMode('ADD').setAlpha(.38);
  im.setScale(Math.min(frame.width/im.width,frame.height/im.height));
  glow.push({im,arch:spec.id==='opening',fire:spec.id.startsWith('brazier')});
  if(h.data.cut){sources.push(h);anchors.push({ry:spec.id==='opening'?h.height*.58:74,rx:h.width*.45})}
 }
 // No timers or free-running tweens. The scene clock is paused and torn down
 // by the same runtime as the shop, lessons, catacombs and co-op selection.
 if(still)return;
 const motes=scene.add.graphics().setBlendMode('ADD').setDepth(sources[0].depth+.7);
 let stamp=-1;
 const tick=()=>{
  const now=scene.time.now;
  if(now-stamp<42)return;
  stamp=now;const t=now*.001;
  follow?.(now);
  glow.forEach(({im,arch,fire},i)=>{
   const u=t+i*3.2;
   im.setAlpha(arch?.45+.18*Math.sin(t*1.6)+.06*Math.sin(t*3):
    fire?.48+.15*Math.sin(u*7)+.09*Math.sin(u*23)+.09*Math.sin(u*3.7):
    .24+.13*Math.cos(u*1.7));
  });
  motes.clear();
  sources.forEach((h,j)=>{
   const {rx,ry}=anchors[j];
   for(let i=0;i<(j?8:17);i++){
    const v=(i*.639+j*.6+t*(j?.47:.17)*(1+.4*Math.sin(i*12)))%1;
    const spread=rx*(j?.4:.65);
    const x=h.x+spread*Math.sin(i*181+j*13)+Math.sin(i+t*(j?3:1.9)+v*9)*5;
    const y=h.y+(j?10:ry*.49)-v*ry;
    const a=Math.sin(v*Math.PI)**2;
    motes.fillStyle(j?0xffba57:0x94f8fa,a*.67).fillCircle(x,y,.9+1.25*a);
    motes.fillStyle(j?0xff9229:0x26f6ff,a*.13).fillCircle(x,y,3.8);
   }
  });
 };
 scene.events.on('update',tick);scene.events.once('shutdown',()=>scene.events.off('update',tick));
}
