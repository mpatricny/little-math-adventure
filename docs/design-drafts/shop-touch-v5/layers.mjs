// Run from the repository root. Generate the three transparent layers from
// the single Nano Banana sheet. Reuse the materials of the actual checkout.
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const dest = 'public/assets/ui/shop/';
const {data: art, info} = await sharp(fileURLToPath(new URL('layers.webp', import.meta.url))).removeAlpha().raw().toBuffer({resolveWithObject:true});
const {data: buy, info: sample} = await sharp(dest+'buy.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
if(info.width!==1600 || info.height!==900 || sample.width!==800 || sample.height!==230)
    throw Error('Recheck the player switch source and checkout swatches.');

// Only sample the thin enamel inset and brass trim. The yellow field, purse,
// shadows outside the plate and its gem are not part of the target palette.
function swatch(x,y,w,h,accept){
    const colors=[];
    for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++){
        const i=(row*sample.width+col)*4;
        const [r,g,b,a]=buy.subarray(i,i+4);
        if(a===255 && accept(r,g,b))colors.push([r,g,b]);
    }
    colors.sort((a,b)=>a[1]-b[1]);
    return pct=>colors[Math.round((colors.length-1)*pct)];
}
const teal=swatch(162,197,471,10,(r,g,b)=>b>r&&g>=r*1.5);
const brass=swatch(182,9,445,12,(r,g,b)=>r>b*1.35&&g>b*1.14&&b>=50);
const clamp=x=>Math.max(0,Math.min(1,x));
function ramp(stops){
    return v=>{
        const i=stops.findIndex(([value])=>value>=v);
        if(i<1)return stops[i===0?0:stops.length-1][1];
        const [x,a]=stops[i-1],[y,b]=stops[i];
        return a.map((n,k)=>Math.round(n+(b[k]-n)*(v-x)/(y-x)));
    };
}
const enamel=ramp([[0,[0,0,0]],[48,teal(.1)],[63,teal(.5)],[82,teal(.9)],[111,teal(.99)],[255,[255,255,255]]]);
const metal=ramp([[0,[0,0,0]],[43,[69,38,19]],[80,[132,84,42]],[120,brass(.1)],[150,brass(.5)],[191,brass(.9)],[255,[255,255,255]]]);
function cut(left,top,width,height){
    const rgba=Buffer.alloc(width*height*4);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=((top+y)*info.width+left+x)*3;
        const r=art[i],g=art[i+1],b=art[i+2];
        const alpha=clamp((178-(g-Math.max(r,b)))/158);
        if(!alpha)continue;
        // Suppress green chroma bleed without desaturating the enamel.
        const level=Math.min(g,Math.max(r,b)+3);
        const t=clamp((b-r+10)/30);
        const green=enamel(level), gold=metal(level);
        const j=(y*width+x)*4;
        for(let c=0;c<3;c++)rgba[j+c]=Math.round(gold[c]*(1-t)+green[c]*t);
        rgba[j+3]=Math.round(alpha*255);
    }
    return rgba;
}
async function save(name,pixels,width,height,size){
    await sharp(pixels,{raw:{width,height,channels:4}}).resize(size).webp({lossless:true}).toFile(dest+'switch-'+name+'.webp');
}
await save('frame',cut(96,83,1408,428),1408,428,704);
// Both icons have the same baseline, crop and center-to-center pitch.
// Keep a single silhouette through the cross-fade.
const idle=cut(394,549,286,286), lit=cut(394+526,549,286,286);
for(let i=3;i<idle.length;i+=4){
    if(lit[i]<idle[i])idle.copy(lit,i-3,i-3,i);
    lit[i]=idle[i];
}
await save('idle',idle,286,286,144);
await save('lit',lit,286,286,144);
