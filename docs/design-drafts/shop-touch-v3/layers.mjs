// Run from the repository root with node docs/design-drafts/shop-touch-v3/layers.mjs
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const src = fileURLToPath(new URL('.', import.meta.url));
const dir = 'public/assets/ui/shop/';
await mkdir(dir, {recursive:true});
const load = name => sharp(src+name+'.jpg').removeAlpha();
const input = await load('props').metadata();
const read = async (name,width) => load(name).resize(width).raw().toBuffer();
const art = await read('props',input.width);
const scale = input.width / 950;
// Regions in a 950px-wide inspection copy. Cut only along fully empty gutters.
const regions = {
  buy: [7,10,428,150], prep: [435,18,790,146], back: [804,12,945,145],
  shelf: [9,157,610,324], sign: [620,158,937,281], legend: [620,282,843,528],
  tray: [5,351,382,529], cushion: [383,344,615,523], badge:[844,360,941,457],
};
function key(data, width, x,y) {
  const offset=(y*width+x)*3;
  const r=data[offset],g=data[offset+1],b=data[offset+2];
  const spill = Math.min(r,b) - g;
  // Suppress JPEG chroma bleed on the edges of brass, brown and teal shapes.
  const alpha = Math.min(1,Math.max(0,(169-spill)/127));
  if(!alpha) return [0,0,0,0];
  const limit = Math.max(0,spill-4);
  return [Math.max(0,r-limit),g,Math.max(0,b-limit),Math.round(255*alpha)];
}
function cut(data,b,channels=3){
  const [x0,y0,x1,y1]=b, w=x1-x0,h=y1-y0;
  const out=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=x0+x,dy=y0+y;
    const rgba=key(data,input.width,dx,dy);
    if(channels===4){
      const offset=(dy*input.width+dx)*3;
      rgba.splice(0,3,...material.subarray(offset,offset+3));
    }
    out.set(rgba,(y*w+x)*4);
  }
  return sharp(out,{raw:{width:w,height:h,channels:4}});
}
async function packed(name,w) {
  const normals=await read(name+'-normal',w);
  const height=await read(name+'-depth',w);
  if(normals.length!==height.length)throw Error('Different map sizes');
  // Tangent-space X/Y + local depth. Positive Z is recovered at runtime.
  for(let i=2;i<normals.length;i+=3)normals[i]=height[i];
  return normals;
}
for(const town of ['mathoria','silverpond']) {
  const width=640,height=360;
  await sharp(await packed(town,width),{raw:{width,height,channels:3}})
    .webp({quality:90,smartSubsample:true}).toFile(dir+town+'-relief.webp');
}
const material=await packed('props',input.width);
const boxes={},parts=[];
for(const [name,box] of Object.entries(regions)){
  const [x,y,right,bottom]=box.map(t=>Math.round(t*scale));
  let l=right,t=bottom,r=x,b=y;
  for(let j=y;j<bottom;j++)for(let i=x;i<right;i++){
    if(key(art,input.width,i,j)[3]>145){
      l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);b=Math.max(b,j);
    }
  }
  if(l<=x||t<=y||r>=right-1||b>=bottom-1)throw Error('Clipped '+name);
  const bounds=[l-3,t-3,r+4,b+4];
  const width=Math.min(r-l+7,2*(name==='shelf'?574:name==='tray'?425:name==='badge'?56:400));
  await cut(art,bounds).resize(width).webp({quality:94,smartSubsample:true}).toFile(dir+name+'.webp');
  const left=Math.round(bounds[0]/scale), top=Math.round(bounds[1]/scale);
  const img=await cut(art,bounds,4).resize(Math.round((r-l+7)/scale)).png().toBuffer({resolveWithObject:true});
  boxes[name]=[left,top,img.info.width,img.info.height];
  parts.push({input:img.data,left,top});
}
console.log(boxes);
await sharp({create:{width:950,height:535,channels:4,background:'#00000000'}})
  .composite(parts).webp({lossless:true}).toFile(dir+'props-relief.webp');
await writeFile('src/data/shop-relief.json',JSON.stringify(boxes,null,2)+'\n');
const icons=await read('icons',input.width);
// Both rows get one identical square crop per column, including the same padding.
// The second row is translated by the sheet's common center-to-center pitch.
for(const [name,cx] of [['purse',101],['sword',280],['shield',458]]) {
  const x=Math.round(cx*input.width/560),pad=Math.round(68*input.width/560);
  for (const [state,cy] of [['idle',85],['lit',232]]) {
    const y=Math.round(cy*input.width/560);
    await cut(icons,[x-pad,y-pad,x+pad,y+pad]).resize(176).webp({quality:94,smartSubsample:true}).toFile(dir+name+'-'+state+'.webp');
  }
}
