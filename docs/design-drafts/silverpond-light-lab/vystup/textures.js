import {cutInlay} from './rytiny.js';
import {pierRipples} from './vlnky.js';
import {openAdit} from './usti.js';
import {splitRubble} from './quarry.js';
// The offline file stores all compressed plates. Only keep decoded images for
// the current room, including its alternate views and (where present) battle.
export function usedInRoom(key,i){
 if(i===5&&/^[bt]\d/.test(key))return key.startsWith('t2');
 if(/^[bt]\d/.test(key))return key.startsWith('t'+i)||key.startsWith('b'+i);
 if(/^(boat|bort|lod-|vesl|prevoznik|crab)/.test(key))return i===0;
 if(key==='relief')return i===3;
 if(/^(arch|doorway|slab|leaf)/.test(key))return i===1;
 if(/^sniff/.test(key))return i===2||i===3;
 if(/^(inside|mouth|ash|rail)/.test(key))return i===2||i===5;
 if(/^sign/.test(key))return [2,5].includes(i);
 if(/^token/.test(key))return [0,1,2,4,5].includes(i);
 if(/^box/.test(key))return i===0;
 if(/^chain/.test(key))return i===4;
 if(/^(memory|deck|links)/.test(key))return i===4;
 if(/^(basket|tile)/.test(key))return i===3;
 if(key==='chip')return i===2||i===3||i===5;
 if(/^flag/.test(key))return i===3||i===4;
 if(/^winch/.test(key))return i===3||i===4;
 if(/^ram/.test(key))return i===2||i===5&&key.startsWith('ram3');
 if(/^(sword|ready|shield|stride|foxA)/.test(key))return i<3;
 if(/^guard/.test(key))return i===3||i===4;
 if(/^(miner|cart)/.test(key))return i===4;
 if(key==='pick')return i>=2;
 if(/^ore/.test(key))return i>=4;
 if(/^rubble/.test(key))return i===2||i===5;
 return true;
}

export async function decodeRoom(i,art,sources,current){
 const next={};
 const keys=Object.keys(sources).filter(k=>usedInRoom(k,i));
 for(let n=0;n<keys.length;n+=2){
  if(!current())return;
  await Promise.all(keys.slice(n,n+2).map(async key=>{
   if(art[key]){next[key]=art[key];return}
   const img=new Image();
   img.src=sources[key];
   try{await img.decode()}catch(e){throw Error(key+': '+e.message)}
   next[key]=img;
  }));
 }
 if(!current())return;
 for(const key of Object.keys(art))if((key in sources||/^rubble[0-5]$/.test(key))&&!(key in next))delete art[key];
 if(i===1&&next.slab&&next.slab!==art.slab)Object.assign(next,cutInlay(next.slab));
 if(i!==1)for(let k=0;k<3;k++)delete art['wire'+k];
 if(next.mouth&&next.chip){
  // Darken the existing stone locally. Source-atop also works in Safari
  // without a Canvas filter and preserves the alpha of the cliff edge.
  const rock=next.chip,tile=document.createElement('canvas');
  tile.width=rock.width;tile.height=rock.height;
  const c=tile.getContext('2d');
  c.drawImage(rock,0,0);c.globalCompositeOperation='source-atop';
  c.fillStyle='rgba(0,0,0,.5)';c.fillRect(0,0,tile.width,tile.height);
  next.rockShelf=tile;
 }else delete art.rockShelf;
 if(next.mouth&&next.mouth!==art.mouth)for(const suffix of ['','-n']){
  const name='mouth'+suffix,img=next[name],block=document.createElement('canvas');
  block.width=img.width;block.height=img.height;
  const c=block.getContext('2d');
  c.drawImage(img,0,0);c.scale(img.width/250,img.height/248);
  openAdit(c,next['inside'+suffix]);
  next[name]=block;
 }
 if(next.rubble&&i===5)Object.assign(next,splitRubble(next.rubble));
 if(i===0)next.pierRipples=art.pierRipples||pierRipples(next.t0water);
 else delete art.pierRipples;
 Object.assign(art,next);
}
