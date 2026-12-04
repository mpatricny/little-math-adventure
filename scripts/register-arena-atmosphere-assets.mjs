import fs from 'node:fs/promises';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const write=(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n');
const levels=process.argv.slice(2);
if(!levels.length)throw Error('Supply completed arena levels to register');
const [assets,textures,scenes,living,regions]=await Promise.all(['public/assets/data/assets.json','public/assets/data/textures.json','public/assets/data/scenes.json','src/data/living-backdrops.json','src/data/arena-atmosphere-regions.json'].map(read));
let profiles={};try{profiles=await read('src/data/arena-atmospheres.json')}catch{}
assets.arenaAtmosphere??={};
for(const level of levels){
 const spec=regions.arenas[level];
 const report=await read(`docs/design-drafts/mathoria-arena-atmosphere-v1/arena-${level}/source/asset-report.json`);
 const prefix=`arena-${level}-atmosphere`,base=`images/arenas/atmosphere-v1/arena-${level}`;
 const group=assets.arenaAtmosphere[level]={};
 const entries=[];
 const asset=(id,file)=>{const key=`${prefix}-${id}`;textures.images[key]=`${base}/${file}`;group[id]={type:'image',texture:key};return `arenaAtmosphere.${level}.${id}`};
 entries.push({id:'atmosphereBackground',asset:asset('clean','clean.webp'),x:640,y:360,width:1280,height:720,depth:-5});
 entries.push({id:'atmosphereEmissionMask',asset:asset('emission','emission-mask.png'),x:640,y:360,width:1280,height:720,depth:-6,visible:false});
 entries.push({id:'atmosphereParticlesHost',asset:'ui.containers.empty',x:640,y:180,width:1280,height:340,depth:-3});
 if(spec.floor)entries.push({id:'atmosphereFloor',asset:asset('floor','floor-emission.png'),x:640,y:360,width:1280,height:720,depth:-4.8,visible:false});
 else entries.push({id:'atmosphereLampImpact',asset:`arenaAtmosphere.${level}.emission`,x:640,y:360,width:1280,height:720,depth:-4.8,visible:false});
 for(const layer of report.layers){const b=layer.bounds,p=layer.pivot;
  const assetPath=asset(layer.id,`${layer.id}.png`);group[layer.id].origin=[(p[0]-b.left)/b.width,(p[1]-b.top)/b.height];
  entries.push({id:layer.id,asset:assetPath,x:p[0],y:p[1],width:b.width,height:b.height,origin:[(p[0]-b.left)/b.width,(p[1]-b.top)/b.height],depth:layer.depth??-4,visible:true});
 }
 const layout=`ArenaAtmosphere${level}`;
 scenes.scenes[layout]={viewport:{width:1280,height:720},elements:entries};
 profiles[`arena-${level}-bg`]={level:Number(level),layout,texture:`${prefix}-clean`,textures:Object.values(group).map(asset=>asset.texture),floor:!!spec.floor,impactTarget:spec.floor?'floor':'lamps',layers:report.layers.map(l=>({id:l.id,degrees:l.degrees,period:l.period,phase:l.phase, ...(l.parent?{parent:l.parent}:{}),...(l.rotationSeconds?{rotationSeconds:l.rotationSeconds}:{})}))};
 living[`${prefix}-clean`]={art:{width:1280,height:720},arena:{mask:`${prefix}-emission`,origin:spec.beam.origin,strength:spec.beam.strength,pulse:.14,prism:spec.beam.prism??0},particles:[{kind:'motes',count:spec.dust.count,box:spec.dust.box,color:[255,205,115],drift:[-3,1,-1.7,-.4],size:[1.2,2.35],brightness:[.18,.42]}]};
}
await write('public/assets/data/assets.json',assets);await write('public/assets/data/textures.json',textures);await write('public/assets/data/scenes.json',scenes);await write('src/data/living-backdrops.json',living);await write('src/data/arena-atmospheres.json',profiles);
