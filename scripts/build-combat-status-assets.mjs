/** Deterministic extraction of the author's approved ImageGen layers. */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const design = path.join(root, 'docs/design-drafts/playtest-mathoria-padani-voda');
const source = path.join(design, 'boj-v3/zdroje');
const destination = path.join(root, 'public/assets/ui/combat-status-v3');
await fs.mkdir(destination, { recursive: true });
const bounds = {};
async function save(key, pipeline) {
  const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left=info.width, right=-1, top=info.height, bottom=-1;
  for (let y=0;y<info.height;y++) for (let x=0;x<info.width;x++) {
    if (data[(y*info.width+x)*4+3] <= 24) continue;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  bounds[key]={width:info.width,height:info.height,left,right,top,bottom};
  await sharp(data,{raw:info}).webp({lossless:true,effort:5}).toFile(path.join(destination,key+'.webp'));
}
const roleRects={hero:[119,54,248,297,54],sword:[491,49,252,298,43],shield:[863,51,255,306,54],paw:[1238,78,269,248,54],threat:[1647,49,197,304,42]};
for(const [key,[left,top,width,height,box]] of Object.entries(roleRects)) {
  for(const [suffix,dy] of [['',0],['-active',388]]) {
    await save(key+suffix,sharp(path.join(source,'symboly.png')).extract({left,top:top+dy,width,height}).resize({width:box,height:box,fit:'inside'}));
  }
}
for(const [key,col,row] of [['empty',0,0],['ok',1,0],['quick',2,0],['miss',0,1],['current',1,1]]) {
  await save('slot-'+key,sharp(path.join(source,'zarezy.png')).extract({left:[263,768,1270][col]-224,top:[278,774][row]-205,width:448,height:340}).resize({width:54}));
}
await save('seal',sharp(path.join(source,'zarezy.png')).extract({left:1111,top:596,width:319,height:325}).resize({height:47}));
await save('link',sharp(path.join(source,'zarezy.png')).extract({left:195,top:165,width:115,height:17}).resize({height:4}));
const paperFull=await sharp(path.join(source,'pergamen.png')).resize({width:1280,height:720,fit:'cover'}).png().toBuffer();
const {data:paper,info:paperInfo}=await sharp(paperFull).extract({left:278,top:24,width:728,height:190}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const smooth=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
for(let y=0;y<paperInfo.height;y++)for(let x=0;x<paperInfo.width;x++)paper[(y*paperInfo.width+x)*4+3]=Math.round(255*smooth(Math.min(x,paperInfo.width-1-x)/32)*smooth(y/6)*smooth((paperInfo.height-1-y)/7));
await save('parchment-patch',sharp(paper,{raw:paperInfo}));
// Exam tiles share one registered canvas; only the current state uses its upper triangle.
// Extract the actual approved artwork, retaining its original texture and proportions.
const exam = await sharp(path.join(design,'zkouska-v1.png')).resize({width:1280,height:720,fit:'cover'}).png().toBuffer();
const tileWidth=68,tileHeight=96,tileTop=100;
for(const [key,cx] of [['ok',407],['miss',474],['current',541],['empty',607]]) {
  const tile=await sharp(exam).extract({left:cx-34,top:tileTop,width:tileWidth,height:tileHeight}).png().toBuffer();
  const triangle=key==='current'?'<path d="M19 5 L49 5 Q51 6 49 9 L35 31 Q34 33 32 30 L18 9 Q16 6 19 5 Z" fill="white"/>':'';
  const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="96"><defs><filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.5"/></filter></defs><g filter="url(#shadow)"><rect x="6" y="36" width="56" height="55" rx="9" fill="white"/>${triangle}</g><rect x="7" y="37" width="54" height="53" rx="8" fill="white"/>${triangle}</svg>`);
  await save('exam-'+key,sharp(tile).composite([{input:svg,blend:'dest-in'}]));
}
// Exam's board is 30 px lower; the same clear parchment layer aligns at (278,54).
await save('exam-parchment-patch',sharp(paper,{raw:paperInfo}));
await fs.writeFile(path.join(destination,'alpha-bounds.json'),JSON.stringify(bounds,null,2)+'\n');
console.log('Extracted '+Object.keys(bounds).length+' approved layers into '+destination);
