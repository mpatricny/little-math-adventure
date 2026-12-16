// Four strictly registered 16:9 passes. The N and Z files are two separate
// Nano Banana 3 renders with the actual selected painting as the reference.
// The billboards and all the hit areas are attached by the live scene.
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import layouts from './scenes.json' with {type:'json'};

const width=1280,height=720;
const rgb={width,height,channels:3},rgba={...rgb,channels:4};
const clip=x=>Math.min(255,Math.max(0,Math.round(x)));

export async function renderRoom(activity){
 const {key,source,paint,elements}=layouts[activity];
 function plane(suffix=''){
  if(!suffix&&paint)return sharp(fileURLToPath(new URL('../'+paint,import.meta.url)));
  return sharp(fileURLToPath(new URL('../'+source+suffix+'.jpg',import.meta.url)));
 }
 for(const layer of ['','-n','-z']){
  const head=await plane(layer).metadata();
  if(!layer&&paint){
   if(head.width<width||Math.abs(head.width/head.height-width/height)>.003)throw Error('Změněná kompozice '+paint);
   continue;
  }
  if(head.width!==2720||head.height!==1530)throw Error('Změněná předloha interiéru '+source+layer);
 }
 const maps={};
 const add=async(name,img,lossless=false)=>{
  maps[name]='data:image/webp;base64,'+(await img.webp({quality:93,alphaQuality:100,effort:3,smartSubsample:true,lossless}).toBuffer()).toString('base64');
 };
 const wall=await plane().resize(width,height,{fit:"cover"}).ensureAlpha().raw().toBuffer();
 const normal=await plane('-n').resize(width).removeAlpha().raw().toBuffer();
 const depth=await plane('-z').resize(width).greyscale().raw().toBuffer();
 for(const h of elements){
  const u=h.data;
  if(u.cut){
   // An open arch is a separate plane behind the stonework. The moving
   // sparks are projected between them and the counter masks the clerk.
   const mask=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path fill="white" d="${u.cut}"/></svg>`)).extractChannel('alpha').raw().toBuffer();
   const patch=Buffer.from(wall);
   // Binary ownership prevents a second semitransparent edge on reassembly.
   for(let p=0;p<depth.length;p++){
    if(mask[p]>127)wall[4*p+3]=0;else patch[4*p+3]=0;
   }
   const [x,y]=[h.x-h.width/2,h.y-h.height/2];
   await add(h.id,sharp(patch,{raw:rgba}).extract({left:x,top:y,width:h.width,height:h.height}));
  }
  if(!u.color||h.id==='lampFollow')continue;
  // Bake directional diffuse transfer once for each emitter. Only a
  // scalar intensity is animated per frame, even on an older tablet.
  const planeW=width/2,planeH=height/2;
  const buf=Buffer.alloc(planeW*planeH*3);
  const color=[1,3,5].map(i=>parseInt(u.color.slice(i,i+2),16));
  for(let y=0;y<height;y+=2)for(let x=0;x<width;x+=2){
   const p=y*width+x,k=3*p,l=(y/2*planeW+x/2)*3;
   const dx=h.x-x,dy=y-h.y,d=depth[p]/255,dz=42+(u.lightZ-d)*224;
   const r=(dx*dx+dy*dy)/u.radius**2;
   if(r>2.25)continue;
   const cosine=((normal[k]-127.5)*dx+(normal[k+1]-127.5)*dy+(normal[k+2]-127.5)*dz)/(127.5*Math.sqrt(dx*dx+dy*dy+dz*dz));
   const power=Math.max(0,1-r/2.25)**2*(.22+.78*Math.max(0,cosine))/(1+6*r);
   for(let i=0;i<3;i++)buf[l+i]=clip(color[i]*power*(.23+wall[4*p+i]/380));
  }
  await add(h.id+'-light',sharp(buf,{raw:{width:planeW,height:planeH,channels:3}}));
 }
 await add('wall',sharp(wall,{raw:rgba}));
 // One tiny texture for the movable inspection light. The third normal
 // component is reconstructed for positive Z. Depth lives in blue.
 const packed=Buffer.alloc(width*height*3);
 for(let i=0;i<depth.length;i++){
  const k=i*3;
  packed[k]=normal[k];packed[k+1]=normal[k+1];packed[k+2]=depth[i];
 }
 await add('relief',sharp(packed,{raw:rgb}).resize(480),true);
 return {width,height,key,path:key+'-wall',maps};
}
