// Shared between Phaser and the isolated dressing room. Never touches save data.
export const HAIR = [
  {name:'Měděné', hex:'#DF6474', dark:'#5A233C'},
  {name:'Medové', hex:'#F4BB54', dark:'#91401E'},
  {name:'Půlnoční', hex:'#516298', dark:'#211434'},
  {name:'Kaštanové', hex:'#A45536', dark:'#381322'},
  {name:'Stříbrné', hex:'#D5E4F6', dark:'#5D588A'},
  {name:'Ostružinové', hex:'#AC69CC', dark:'#4E226C'}
];
export const COLORS = [
  {name:'Tyrkys', hex:'#26DFCF', dark:'#0A5166'},
  {name:'Jantar', hex:'#FFD14C', dark:'#8A330B'},
  {name:'Rubín', hex:'#FF5779', dark:'#790F3F'},
  {name:'Ametyst', hex:'#BA7AFF', dark:'#511D9B'},
  {name:'Safír', hex:'#4BA8FF', dark:'#183387'},
  {name:'Limetka', hex:'#AFE863', dark:'#246545'}
];
export const HEIGHTS=[.955,1,1.045];
export const DEFAULTS=Object.freeze([
  Object.freeze({characterType:'girl_knight',hair:0,color:0,height:0}),
  Object.freeze({characterType:'girl_knight',hair:1,color:3,height:2})
]);
const isType=t=>t==='boy_knight'||t==='girl_knight';
export function defaultLook(type='girl_knight'){
  return type==='boy_knight'
    ?{characterType:type,hair:1,color:2,height:1}
    :{characterType:'girl_knight',hair:0,color:0,height:1};
}
export function sanitizeLook(value,player=0,fallbackType){
  const legacy=DEFAULTS[player===1?1:0];
  const type=isType(value?.characterType)?value.characterType:fallbackType;
  const base=isType(type)?defaultLook(type):legacy;
  const valid=(key,choices)=>Number.isInteger(value?.[key])&&value[key]>=0&&value[key]<choices.length
    ?value[key]:base[key];
  return {characterType:base.characterType,hair:valid('hair',HAIR),color:valid('color',COLORS),height:valid('height',HEIGHTS)};
}
const clamp=x=>Math.min(1,Math.max(0,x));
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function ramp({hex,dark},mid,top,white){
  const shade=rgb(dark), body=rgb(hex);
  return Array.from({length:256},(_,v)=>body.map((channel,i)=>{
    if(v<mid)return shade[i]*(.23+.77*v/mid);
    if(v<top)return shade[i]+(channel-shade[i])*(v-mid)/(top-mid);
    return channel+(255-channel)*clamp((v-top)/(255-top))*white;
  }));
}
const hairRamps=HAIR.map(h=>ramp(h,86,215,.59));
const clothRamps=COLORS.map(c=>ramp(c,68,205,.63));
const markRamps=COLORS.map(c=>ramp(c,72,211,.62));

// Cuts follow the hem under the belt, excluding shoulder plates and sleeves.
// Coordinates are normalized to 192 independently of the decoded atlas resolution.
const hems=[
  [122,107],[117,104],[128,103],[116,102],
  [117,192],[116,192],[118,192],[118,192],
  [116,123],[116,80],[128,76],[116,123],
  [121,126],[148,73],[117,134],[127,132]
];
const hairFloor=[144,139,145,140,126,126,130,130,135,125,141,135,145,177,139,144];

// Crops are relative to the source pose, not the avatar's stage position.
// Boy hair shares a palette with the sword, so each armed pose has its own
// silhouette window and blade clearance. Coordinates are in 200px atlas cells.
const attackHeads=[
 [48,120,31],[46,119,43],[46,121,43],[50,126,37],[56,129,26],
 [56,129,23],[56,130,31],[59,132,27],[64,138,26],[66,141,25],
 [66,141,25],[66,141,25],[66,141,25],[66,141,25],[54,129,28]
];
const walkHeads=[
 [69,142,34],[74,146,30],[74,146,30],[76,149,30],[77,150,30],
 [79,150,30],[82,153,29],[72,146,30],[70,141,32],[64,138,31]
];
const maleSwing='boy-knight-attack-sheet',maleWalk='boy-knight-walk-sheet';
const femaleSwing='knight-attack-sheet',femaleWalk='girl-knight-walk-sheet';
const torsoSwing=[[89,115],[102,121],[93,107],[128,112],[102,111],[84,107],[83,109],[100,122]];
const torsoWalk=[[101,97],[98,96],[95,96],[93,98],[94,97],[98,98],[96,98],[95,98],[101,97]];
function blade(key,frame,x,y) {
  if(key==='boy-knight-idle-sheet'&&frame===6)return x<75;
  if(key===maleSwing){
    if(frame===8)return y>=12&&Math.abs(x-(88+.13*(y-12)))<6.4;
    if(frame===6)return x<90-.53*y;
    if(frame===4||frame===5)return x<57+(70-y)*.17;
    if(frame>=10&&frame<=13)return x>133&&y>65;
  }
  if(key!==maleWalk)return false;
  if(frame===0)return y>=43&&Math.abs(x-81)<7;
  if(frame===7)return y>=48&&Math.abs(x-(117-.33*(y-48)))<6.5;
  if(frame===8)return x<82;
  return frame>=1&&frame<=6&&x>165-.58*(y-23)+(frame>=5?9:0);
}
// Local coordinates in 224px travel tiles. On the two crouching poses the
// trailing scarf is higher than the chin, while the clasp stays at the neck.
const travelEars=[[94,92],[94,89],[96,95],[94,89],null,null,null,null,
 [90,87],[103,98],[109,121],[91,89],[86,89],[84,121],[90,88],[89,89]];
const travelHair=[99,95,101,96,104,104,104,104,95,106,129,94,95,127,94,96];
const scarf=[103,99,106,98,103,103,103,103,98,111,135,97,96,129,97,95];
function travelHairPixel(frame,x,y){
  if(y>travelHair[frame])return false;
  if(frame===14&&y>65&&(x<67||x>161))return false;
  if(frame===12&&x>149&&y>61)return false;
  const ear=travelEars[frame];
  if(!ear)return true;
  return ((x-ear[0])/8)**2+((y-ear[1])/7.5)**2>1;
}
const torsoDefault=[102,97];
function hairStrength(r,g,b){
  // Amber mid-tones and umber shadow. Peach skin has much lower chroma,
  // pink reflected light has a distinctly red hue. Keep both out.
  const range=r-b;
  if(range<26)return 0;
  const hue=(g-b)/range;
  if(hue>.625)return clamp((hue-.625)/.105)*clamp((range-25)/35);
  return clamp((hue-.152)/.095)*clamp((range-48)/52)*clamp((.55*r-b+15)/16);
}
export function recolor(pixels,tile,frame,look,normal=null,light=null,flip=1,key='travel'){
  const fur=key==='fox'||key==='travel'&&frame>=16;
  const native=key.endsWith('-sheet'),portrait=key.startsWith('catacomb-header-');
  const boy=native?key.startsWith('boy-knight-'):portrait?key==='catacomb-header-hero':look.characterType==='boy_knight';
  const hair=hairRamps[look.hair],fabric=clothRamps[look.color],marks=markRamps[look.color];
  // Frames 16+ on the travel sheet belong to the fox. There is no hem there.
  // Read mask coordinates directly, including when WebKit restores a page mid-draw.
  const cut=fur?undefined:hems[frame], ix=(native?200:boy&&!portrait?224:192)/tile;
  const hem=cut?.[0],right=cut?.[1];
  const headCut=(key===maleSwing?attackHeads[frame]:key===maleWalk?walkHeads[frame]:null);
  const left=headCut?.[0]??65,end=headCut?.[1]??142,top=headCut?.[2]??31;
  const torso=(key===femaleSwing?torsoSwing[frame]:key===femaleWalk?torsoWalk[frame]:null)||torsoDefault;
  const cx=torso[0],cy=torso[1];
  for(let i=0;i<pixels.length;i+=4){
    if(!pixels[i+3])continue;
    let r=pixels[i], g=pixels[i+1], b=pixels[i+2], dest, a=0;
    if(fur){
      const cyan=Math.min(g,b)-r;
      if(cyan>12 && Math.abs(g-b)<72) {
        a=clamp((cyan-12)/46);
        dest=marks[Math.max(b,g)];
      }
    }else{
      const y=Math.floor(i/4/tile)*ix,x=((i/4)%tile)*ix;
      if(boy){
        const head=native?x>=left&&x<=end&&y>=top-2&&y<top+48&&!blade(key,frame,x,y):
          portrait?y<122:travelHairPixel(frame,x,y);
        const collar=native?top+60:(frame===9&&x<87||frame===10&&x<92)?96:scarf[frame];
        if(head){
          a=hairStrength(r,g,b);
          // Keep the native ginger hue for the original honey selection.
          if(look.hair===1)a=0;
          dest=hair[Math.min(255,Math.round(r*.40+g*.64))];
        }else if(portrait&&y>=122&&r>64&&r-g>30&&b-g>-12&&.37*(r-g)>b-g){
          // The collar below the chin is the same cloth as the in-world scarf.
          a=clamp((r-g-29)/34);
          dest=fabric[Math.round(r*.87)];
        }else if(!portrait&&y>collar&&y<(native?161:183)&&r-g>27&&r-b>25){
          const hue=(g-b)/(r-b);
          a=clamp(((native?.189:.216)-hue)/.062)*clamp((r-g-27)/40);
          dest=fabric[Math.round(r*.87)];
        }
      }else if(native||portrait){
        // Hair extends behind the shield. Keep cheeks, the open mouth in the
        // running animation and the raised shield rim out of the costume.
        const mouth=key===femaleWalk&&y>80&&y<99&&x>88&&x<115;
        const raised=key==='girl-knight-def-sheet'&&frame>=9&&frame<=10;
        if(look.hair!==0&&!mouth&&r>72&&y<(portrait?163:157)&&r-g>17&&g-b<.243*(r-b)){
          a=clamp((r-g-17)/27)*clamp((.243-(g-b)/(r-b))/.09);
          dest=hair[r];
        }else if(native&&!raised&&y>cy+4&&y<cy+26&&Math.abs(cx-x)<11&&b-r>10&&b-g>8){
          a=clamp((b-r-10)/11);
          dest=fabric[b];
        }
      }else if(look.hair!==0 && y<hairFloor[frame] && r-g>13 && g-b<=10 && b-g>-.2*(r-g)){
        a=clamp(((b-g)/(r-g)+.20)/.16)*clamp((r-g-13)/24);
        dest=hair[r];
      }else if(y>hem && x<right && b>g && b>r && g-r<28){
        a=clamp((b-Math.max(r,g)-6)/19);
        dest=fabric[b];
      }
    }
    if(a){
      r+=(dest[0]-r)*a;
      g+=(dest[1]-g)*a;
      b+=(dest[2]-b)*a;
    }
    // Use the original tangent-space normal. Mirror X with the sprite, never Y.
    if(normal && light){
      const nx=(normal[i]-128)/127*flip,ny=(normal[i+1]-128)/127;
      const nz=(normal[i+2]-128)/127;
      const dot=clamp(nx*light.x+ny*light.y+nz*light.z);
      const rim=dot*dot;
      r=r*(light.ambient[0]+light.tint[0]*dot)+light.tint[0]*rim*22;
      g=g*(light.ambient[1]+light.tint[1]*dot)+light.tint[1]*rim*22;
      b=b*(light.ambient[2]+light.tint[2]*dot)+light.tint[2]*rim*22;
    }
    pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;
  }
  return pixels;
}


// Paint a private copy. Texture keys, atlas geometry, alpha and directional
// lighting belong to the game and are independent of a player's palette.
export function outfitTexture(image,look,key){
  const copy=document.createElement('canvas');
  copy.width=image.naturalWidth||image.width;
  copy.height=image.naturalHeight||image.height;
  const ctx=copy.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const animal=key.includes('fox'),portrait=/^catacomb-header-(hero|heroine)$/.test(key);
  if(!animal&&!portrait&&!/^(boy-|girl-)?knight-(attack|idle|walk|def)-sheet$/.test(key))return copy;
  const tile=animal?Math.min(512,copy.width,copy.height):portrait?copy.width:200;
  if(!tile||copy.width%tile||copy.height%tile)return copy;
  const profile=sanitizeLook(look);
  let frame=0;
  for(let y=0;y<copy.height;y+=tile){
    for(let x=0;x<copy.width;x+=tile){
      const data=ctx.getImageData(x,y,tile,tile);
      recolor(data.data,tile,frame++,profile,null,null,1,animal?'fox':key);
      ctx.putImageData(data,x,y);
    }
  }
  return copy;
}
