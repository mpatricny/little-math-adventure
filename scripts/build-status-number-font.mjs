/** Runtime numeric bitmap font rasterized by the same local text renderer as the approved UI composites. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const root=process.cwd();
const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'lma-status-font-'));
const config=path.join(scratch,'fonts.conf');
const escapeXml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('\"','&quot;');
await fs.writeFile(config,`<?xml version=\"1.0\"?><!DOCTYPE fontconfig SYSTEM \"urn:fontconfig:fonts.dtd\"><fontconfig><dir>${escapeXml(path.join(root,'public/assets/ui/mathboard-v4'))}</dir><cachedir>${escapeXml(scratch)}</cachedir></fontconfig>`);
process.env.FONTCONFIG_FILE=config;
const {default:sharp}=await import('sharp');
const destination=path.join(root,'public/assets/ui/combat-status-v3');
const fontfile=path.join(root,'public/assets/ui/mathboard-v4/Gelasio.ttf');
const sizes={};const layers=[];const width=260,height=132;let rowY=2;
async function raster(value,size,color){return sharp({text:{text:`<span foreground="${color}">${value}</span>`,font:`Gelasio Bold ${size}`,fontfile,rgba:true,dpi:72}}).png().toBuffer();}
for(const size of [22,23,24,30]){
 const color=size===23?'#873e29':'#fff0c9';
 const full=await raster('0 1 2 3 4 5 6 7 8 9',size,color);
 const {data,info}=await sharp(full).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const digitWidth=(await sharp(await raster('0',size,color)).metadata()).width;
 const advance=(await sharp(await raster('00',size,color)).metadata()).width-digitWidth;
 const step=(await sharp(await raster('0 0',size,color)).metadata()).width-digitWidth;
 const runs=[];let start=null;
 for(let x=0;x<=info.width;x++){
  let ink=false;if(x<info.width)for(let y=0;y<info.height;y++)if(data[(y*info.width+x)*4+3]>0){ink=true;break;}
  if(ink&&start===null)start=x;
  if(!ink&&start!==null){runs.push([start,x-1]);start=null;}
 }
 if(runs.length!==10)throw Error(`Expected 10 separate glyphs at ${size}px, got ${runs.length}`);
 const glyphs={};
 for(let digit=0;digit<10;digit++){
  const [left,right]=runs[digit];let top=info.height,bottom=-1;
  for(let y=0;y<info.height;y++)for(let x=left;x<=right;x++)if(data[(y*info.width+x)*4+3]>0){top=Math.min(top,y);bottom=Math.max(bottom,y);}
  const single=await raster(String(digit),size,color);
  const {data:one,info:singleInfo}=await sharp(single).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let singleLeft=singleInfo.width,singleTop=singleInfo.height;
  for(let sy=0;sy<singleInfo.height;sy++)for(let sx=0;sx<singleInfo.width;sx++)if(one[(sy*singleInfo.width+sx)*4+3]>0){singleLeft=Math.min(singleLeft,sx);singleTop=Math.min(singleTop,sy);}
  // Preserve the original text buffer, including Pango's transparent edge row.
  glyphs[String(digit)]={x:2+digit*26,y:rowY,width:singleInfo.width,height:singleInfo.height,xOffset:left-digit*step-singleLeft,yOffset:top-singleTop,advance};
  layers.push({input:single,left:2+digit*26,top:rowY});
 }
 sizes[String(size)]={lineHeight:info.height,baseline:info.height,color,glyphs};
 rowY+=32;
}
await sharp({create:{width,height,channels:4,background:'#0000'}}).composite(layers).webp({lossless:true,effort:5}).toFile(path.join(destination,'numbers.webp'));
await fs.writeFile(path.join(destination,'number-font.json'),JSON.stringify({texture:'combat-status-numbers-v3',sizes},null,2)+'\n');
await fs.rm(scratch,{recursive:true,force:true});
console.log('Numeric glyph atlas: four sizes, 40 locally rasterized glyphs, dynamic numeric text.');
