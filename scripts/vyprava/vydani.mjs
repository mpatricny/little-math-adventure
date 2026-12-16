// Prepared LAN packages only. No user-supplied request can select a path.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {home} from './members.mjs';

const pointer=join(home,'aktivni.txt');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function edition(requested,verifyBytes=false){
 const version=requested??await readFile(pointer,'utf8').then(s=>s.trim(),err=>{
  if(err.code!=='ENOENT')throw err;
  return null; // Existing installations used the unversioned folder.
 });
 if(version!==null&&!/^[a-f0-9]{16}$/.test(version))throw Error('Neplatné číslo vydání.');
 const bundle=version?join(home,'vydani',version):join(home,'hora');
 const release=JSON.parse(await readFile(join(bundle,'manifest.json'),'utf8'));
 if(version&&release.version!==version||hash(JSON.stringify(release.files)).slice(0,16)!==release.version||
   !release.files['Scenar.html']||!release.files['Vyprava.html'])throw Error('Chybí úplné vydání.');
 for(const [name,sha] of Object.entries(release.files)){
  if(!/^[a-zA-Z0-9_./-]+\.(js|css|html|mp3|webp|jpg)$/.test(name)||name.startsWith('/')||
     name.includes('..')||!/^[a-f0-9]{64}$/.test(sha))throw Error('Neplatná cesta ve vydání.');
  if(verifyBytes&&hash(await readFile(join(bundle,name)))!==sha)throw Error('Poškozený soubor '+name);
 }
 return {bundle,release};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [verb,id]=process.argv.slice(2);
 if(!['overit','zvolit'].includes(verb)||!id)throw Error('Použití: vydani.mjs overit|zvolit VERZE');
 const {release}=await edition(id,true);
 if(verb==='zvolit'){
  const tmp=pointer+'.'+process.pid;
  await writeFile(tmp,release.version+'\n',{mode:0o600});
  await rename(tmp,pointer);
 }
 console.log(verb,release.version,Object.keys(release.files).length);
}
