import {join} from 'node:path';
import {build} from 'esbuild';
import {readFile,writeFile,rename,appendFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
export const file=name=>fileURLToPath(new URL(name,import.meta.url));
export const root=file('../../../../../');
export const data=name=>readFile(root+'public/assets/data/'+name+'.json','utf8').then(JSON.parse);

export async function isolatedBundle(entry,needed,extra=[]){
const stubs={
 AnalyticsClient:'export const analytics=()=>null;export class AnalyticsClient {}',
 RemoteInputService:'export const RemoteInputService={getInstance:()=>({getRoom:()=>null,onCommand:()=>()=>{},publishState(){}})}',
 SceneDebugger:'export class SceneDebugger{register(){}setBattleCallbacks(){}}',
 AudioDirector:`const audio={settings:{voice:0},setPaused(){},cancel(){},stopVoice(){},async afterEffects(){},
   async effect(key){globalThis.__training.sound?.(key)}};
   export const gameAudio=()=>audio,voice=()=>{},sfx=(_,key)=>audio.effect(key);`,
 AudioSettingsScene:'export const openAudioSettings=()=>{},audioSettingsButton=scene=>scene.add.container().setVisible(false)',
 'virtual:scene-assets':'export default {}',
 // Embedded rooms load their own art packs. AssetPreparation still reads the plan on import.
 'virtual:asset-downloads':'export default { sceneKeys: {}, scenes: {}, images: {}, all: [] }'
};
const isolated={name:'training-only',setup(b){
 // The classic script has no Vite URL loader. Only the existing guild
 // needs the catacomb panels. The other boards still use their old layouts.
 b.onLoad({filter:/ui\/paths\/RescueArt\.ts$/},()=>({contents:'export const rescueArt={}'}));
 b.onLoad({filter:/ui\/paths\/materials\.ts$/},async({path})=>{
  if(entry!=='mesto-vstup.js')return {contents:'export const materials={}'};
  const code=await readFile(path,'utf8'),material={};
  const allowed=['10-hotovo','liska','vavrin','07-katakomby','12-zamek'];
  const ids=new Set([...allowed,'hvezda','hrdinka','01-liska','02-trenink','05-uroven','06-cesta-k-cechu',
    '06-zyx','07-cech-otevreny','08-jen-liska','08-oboje']);
  for(const [,id,channel] of code.matchAll(/\.\/art\/(.+?)-(albedo|normals|depth)\.webp/g)){
   if(!ids.has(id))continue;
   const bytes=await readFile(root+'src/ui/paths/art/'+id+'-'+channel+'.webp');
   (material[id]??={})[channel]='data:image/webp;base64,'+bytes.toString('base64');
  }
  return {contents:'export const materials='+JSON.stringify(material)};
 });
 b.onResolve({filter:/\/SaveSystem$/},()=>({path:file('pamet.js')}));
 b.onResolve({filter:/\/PauseMenu$/},()=>({path:file('pauza.js')}));
 b.onResolve({filter:/.*/},({path})=>{
  const id=path.split('/').at(-1);
  if(Object.hasOwn(stubs,id))return {path:id,namespace:'training'};
 });
 b.onLoad({filter:/.*/,namespace:'training'},({path})=>({contents:stubs[path]}));
}};
const result=await build({absWorkingDir:root,entryPoints:[file(entry)],target:'es2022',bundle:true,
 write:false,format:'iife',plugins:[isolated,...extra],metafile:true,minify:true,charset:'utf8',
 define:{'import.meta.env':'{"MODE":"pilot","DEV":false,"PROD":false,"BASE_URL":"/"}',
  'process.env.NODE_ENV':'"production"',localStorage:'globalThis.__training.memory',sessionStorage:'globalThis.__training.memory'}});
const inputs=Object.keys(result.metafile.inputs);
if(process.env.CHAPTER_SOURCES)await appendFile(process.env.CHAPTER_SOURCES,inputs.filter(p=>p.startsWith('docs/')).join('\n')+'\n');
const forbidden=inputs.filter(path=>/(?:^|\/)(?:server|prisma|migrations|auth|account)\/|\/(?:SaveSystem|AnalyticsClient|RemoteInputService|AudioDirector|BootScene|AssetLoaderScene)\.ts$/.test(path));
if(forbidden.length)throw Error('Nedovolený vstup: '+forbidden.join(', '));
for(const key of needed)if(!inputs.includes('src/'+key+'.ts'))throw Error('Chybí herní součást '+key);
return result.outputFiles[0].text;
}

export async function publish(name,content){
 // Local visual checks can use a separate bundle without replacing an open playtest.
 const target=process.env.KAMENOHRAD_STUDIE?join(process.env.KAMENOHRAD_STUDIE,name):file(name);
 await writeFile(target+'.new',content);
 await rename(target+'.new',target);
}
