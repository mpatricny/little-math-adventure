// Production chapter, built from reviewed art and real modules. It is
// independent of the private LAN packer, local notes and family saves.
import {execFileSync} from 'node:child_process';
import {cp,copyFile,mkdir,mkdtemp,readFile,readdir,rename,rm,writeFile,appendFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {draft,root,isolatedEngine} from './engine.mjs';
import {isolateBook} from '../../docs/design-drafts/silverpond-passage-v4/patro/oddeleni.mjs';

const media=join(root,'chapters/kamenohrad');
const text=file=>readFile(file,'utf8');
const env={'import.meta.env':'{"MODE":"pilot","DEV":false,"PROD":false,"BASE_URL":"/"}'};
const noReviews={name:'no-editor',setup(b){
 b.onResolve({filter:/\/review(?:-dialog)?\.js$/},args=>({path:args.path,namespace:'no-editor'}));
 b.onLoad({filter:/.*/,namespace:'no-editor'},()=>({contents:
  'export function setupReview(){return {mark(){},at(){}}} export const connect=()=>{},getNote=()=>null,statusText=()=>"",edit=()=>{},flush=()=>{},download=()=>{},listNotes=()=>[];'}));
}};

export async function buildChapter(output){
 const stage=await mkdtemp(join(tmpdir(),'mountain-'));
 try{
  const path=file=>join(stage,file);
  async function copy(file){
   await mkdir(dirname(path(file)),{recursive:true});
   await copyFile(join(draft,file),path(file));
  }
  async function bundle(name,entry,opts={}){
   const result=await build({absWorkingDir:root,entryPoints:[resolve(draft,entry)],outfile:path(name),metafile:true,
    target:'es2022',charset:'utf8',bundle:true,format:'iife',minify:true,plugins:[noReviews],define:env,
    loader:{'.glsl':'text'},...opts});
   const inputs=Object.keys(result.metafile.inputs);
   if(inputs.some(f=>/(^|\/)(?:server|prisma|auth|account)\/|\/(?:SaveSystem|AnalyticsClient)\.ts$/.test(f)))throw Error('Unexpected chapter dependency: '+name);
   if(process.env.CHAPTER_SOURCES)await appendFile(process.env.CHAPTER_SOURCES,inputs.filter(p=>p.startsWith('docs/')).join('\n')+'\n');
  }
  for(const name of ['art','pribeh','revize','scenar'])await cp(join(media,name),path(name),{recursive:true});
  for(const page of ['Odpluti','Cesta','Vystup','Most-v3','Scenar']){
   await copyFile(join(media,'rooms',page+'.html'),path(page+'.html'));
  }
  const mining=join(draft,'revize/varianty/tezba');
  await bundle('Odpluti.js','../silverpond-light-lab/odpluti/demo.js');
  await bundle('Vystup.js','../silverpond-light-lab/vystup/demo.js',{define:{...env,'import.meta.url':'""',EXPEDITION_CANYON:'true',
    EXPEDITION_PICTURES:await text(join(media,'rooms/tezba.json')),
    EXPEDITION_PLAN:await text(join(mining,'a/scenes.json')),EXPEDITION_HOSTS:await text(join(mining,'c/scenes.json'))}});
  await bundle('Cesta.js','main.js');
  await bundle('Most-v3.js','../dwarven-live-v3/main.js');
  await bundle('Scenar.js','vyprava/mesto.js',{plugins:[noReviews,isolateBook],define:{'import.meta.env':'{}'}});
  await bundle('vyprava/browser.js',join(root,'scripts/vyprava/browser.js'),{format:'esm',plugins:[isolatedEngine]});
  for(const module of ['hra','rodina','mereni'])await copy('vyprava/'+module+'.js');
  await mkdir(path('revize/boj'),{recursive:true});
  for(const name of ['index','mesto','ritual'])await copy('revize/boj/'+name+'.html');
  function run(file,options){
   execFileSync(process.execPath,[file],{cwd:draft,stdio:'inherit',env:{...process.env,VIPS_CONCURRENCY:'1',...options}});
  }
  run('vyprava/menu.mjs',{VYPRAVA_MENU:path('Vyprava.html')});
  const base=(await text(path('Vyprava.html'))).replace('<html lang="cs">','<html lang="cs" data-family data-study data-public>');
  if(!base.includes('data-public'))throw Error('Missing family host.');
  await writeFile(path('Vyprava.html'),base);
  for(const script of ['balicek','balicek-mesto','balicek-ritual'])
   run('revize/boj/'+script+'.mjs',{KAMENOHRAD_STUDIE:path('revize/boj'),KAMENOHRAD_SHARED:'1'});
  // Guard file-size and content limits before the public hosting step.
  let count=0,total=0;
  async function inspect(dir){
   for(const f of await readdir(dir,{withFileTypes:true})){
    const full=join(dir,f.name);
    if(f.isDirectory()){await inspect(full);continue}
    const {size}=await stat(full);
    if(!f.isFile()||size>25*1024*1024||!/\.(?:js|html|mp3|webp|jpg)$/.test(f.name))throw Error('Unexpected chapter asset: '+relative(stage,full));
    if(/\.(?:html|js)$/.test(f.name)){
     const code=await text(full);
     if(/\.local-saves\/|\/Users\/|file:\/\/\/|littleMathAdventure_slot_\d+/.test(code))throw Error('Unpublished local data: '+f.name);
    }
    count++;total+=size;
   }
  }
  await inspect(stage);
  await mkdir(dirname(output),{recursive:true});
  await rm(output,{force:true,recursive:true});
  try{await rename(stage,output)}catch(e){if(e.code!=='EXDEV')throw e;await cp(stage,output,{recursive:true})}
  console.log('Kamenohrad:',count,'files,',Math.ceil(total/1048576),'MiB');
 }finally{await rm(stage,{force:true,recursive:true})}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await buildChapter(join(root,'node_modules/.cache/kamenohrad'));
