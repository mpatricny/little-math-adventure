import layouts from '../revize/varianty/dilny/scenes.json' with {type:'json'};
import sharp from 'sharp';
import {readFile} from 'node:fs/promises';

const file=relative=>new URL(relative,import.meta.url);
const assets=async relative=>readFile(file('../../../../public/assets/'+relative));
export async function merchandise(){
 const art={};
 function save(id,bytes,title=id){
  art[id]={title,data:'data:image/webp;base64,'+bytes.toString('base64')};
 }
 const picture=id=>sharp(file('../pribeh/art/'+id+'.png').pathname);
 // Both ways of upgrading an item take place at the same underground desk.
 save('shopTop',await sharp(file('../revize/varianty/'+layouts.shop.paint).pathname).resize(1280,720,{fit:'cover'}).webp({quality:90}).toBuffer(),'Pult zbrojířky');
 save('batWing',await picture('mlade-ciste').resize(768,384,{fit:'contain',background:'#0000'}).webp({quality:93,alphaQuality:96}).toBuffer(),'Netopýří mládě');
 const leader=picture('cech-mistr'),side=Math.floor((await leader.metadata()).width/2);
 save('guildMaster',await leader.clone().resize(728).webp({quality:93,alphaQuality:97}).toBuffer(),'Mistr cechu');
 save('mentor',await leader.extract({left:0,top:0,width:side,height:side}).resize(185).webp({quality:94}).toBuffer(),'Mistr cechu');
 const textures=JSON.parse(await assets('data/textures.json'));
 const signals={'tame-heart':'character-book-editor-hp-heart','guild-shield':'battle-dock-shield-normal-v3','guild-heal':'battle-dock-heal-normal-v3','guild-strike':'battle-dock-strike-normal-v3',
  'guild-star':'catacomb-crafted-swords-normal','guild-paw':'catacomb-crafted-paw-active','guild-lock':'catacomb-progress-journey-lock-closed',
  'guild-medal':'catacomb-crafted-socket'};
 for(const [id,key]of Object.entries(signals))save(id,await sharp(await assets(textures.images[key])).resize({width:155,withoutEnlargement:true}).webp({quality:94}).toBuffer());
 for(const name of ['sword','shield']){
  save(name+'-depth',await assets('items/silverpond/'+name+'-depth.webp'));
  for(const lvl of ['amber','star','iron'])
   save(name+'-'+lvl,await readFile(file('../revize/varianty/dilny/vrstvy/'+name+'-'+lvl+'.webp')));
 }
 for(const v of ['empty','charged'])save('charge-'+v,await assets('ui/mock/battle-hud/v1/rune-'+v+'.png').then(b=>sharp(b).resize({width:96}).webp({quality:92}).toBuffer()));
 save('gold',await sharp(await assets('town/shop/coins.webp')).extract({left:0,top:0,width:239,height:241}).resize(101).webp({quality:95}).toBuffer());
 for(const key of ['knight-attack','knight-idle','girl-knight-def'])save(key,await assets('sprites/'+key+'.webp'));
 return art;
}
