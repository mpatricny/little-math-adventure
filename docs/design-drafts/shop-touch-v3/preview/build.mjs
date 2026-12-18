import {execFileSync} from 'node:child_process';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {data, file, isolatedBundle, root} from '../../silverpond-passage-v4/revize/boj/izolace.mjs';
import {collectSceneAssets} from '../../../../scripts/scene-assets.mjs';

// The review file has no external requests. Use the same isolated city export
// that supplies the real armory, with only the shop part of that export.
const here = fileURLToPath(new URL('.',import.meta.url));
const dest = join(root,'artifacts/obchody');
await mkdir(dest,{recursive:true});
const temp = await mkdtemp(join(dest,'.balicek-'));
function assignment(source,prefix){
    const end=source.indexOf(';\n');
    if(!source.startsWith(prefix)||end<0) throw Error('Neznámý formát balíčku města.');
    return JSON.parse(source.slice(prefix.length,end));
}
async function armory(){
    try {
        execFileSync(process.execPath,[file('balicek-mesto.mjs')],{
            cwd:root,env:{...process.env,KAMENOHRAD_STUDIE:temp,KAMENOHRAD_SHARED:'0'},stdio:'inherit',
        });
        const {common,nine,packs}=assignment(await readFile(join(temp,'mesto.js'),'utf8'),'globalThis.__training=');
        const shop=assignment(await readFile(join(temp,packs.shop),'utf8'),'globalThis.__training.city=');
        return {common,nine,shop};
    } finally {
        await rm(temp,{recursive:true,force:true});
    }
}
const {common,nine,shop}=await armory();
const layout=(await data('scenes')).scenes.ShopScene;
const catalog=await data('textures');
const graph=collectSceneAssets(root);
const art={};
const uri=async (path,kind)=>'data:'+kind+';base64,'+(await readFile(path)).toString('base64');
// The full game also loads equipment via the inventory. This file opens directly in a shop.
const equipment=common.items.filter(i=>['weapon','shield'].includes(i.type)).map(i=>i.spriteKey);
for(const key of new Set([...graph.ShopScene,...graph.SilverpondShopMockScene,...equipment])){
    if(key!=='new-shop-bg' && (shop.tables.textures.images[key] || shop.tables.textures.spritesheets[key]))continue;
    const path=catalog.images[key];
    if(!path)throw Error('Chybí obrázek '+key);
    art[key]=path;
    shop.bank[path]=await uri(root+'public/assets/'+path,'image/'+path.split('.').at(-1));
}
const sounds={};
const {assets}=await data('audio');
for(const key of ['ui.confirm','ui.unavailable','math.correct','math.retry','reward.coins','item.equip','prep.charge',
    'vo.guide.shop.intro','vo.guide.shop.sword','vo.guide.shop.shield']){
    const {url,gain}=assets[key];
    sounds[key]={url:await uri(root+'public'+url,'audio/wav'),gain};
}
const code=await isolatedBundle(relative(file('.'),join(here,'play.js')),[
    'scenes/ShopScene','scenes/SilverpondShopMockScene','systems/ShopPayment','ui/ShopCoinTable','ui/ShopLighting','ui/PreparationTrainingOverlay',
]);
const pack=JSON.stringify({common,nine,shop,layout,art,sounds}).replaceAll('<','\\u003c');
let html=await readFile(join(here,'index.html'),'utf8');
for(const city of ['mathoria','silverpond','kamenohrad']){
    const pic=await sharp(join(here,'../../shop-touch-v5/runtime-'+city+'.webp')).resize(720).webp({quality:89}).toBuffer();
    html=html.replace('@@'+city+'@@','data:image/webp;base64,'+pic.toString('base64'));
}
html=html.replace('/* GAME */',()=>code.replace(/<\/script/gi,'<\\/script')).replace('/* DATA */',()=>pack);
const path=join(dest,'Obchody.html');
await writeFile(path,html);
console.log(path, Math.round(Buffer.byteLength(html)/1024)+' KiB');
