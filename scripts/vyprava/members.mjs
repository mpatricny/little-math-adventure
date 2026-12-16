// The only code which knows about the private family bridge. This is never
// sent to a browser. The rehearsal below never opens a write handle.
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {root} from './engine.mjs';
import {DevSaveStore,validDevSave} from '../dev-save-store.mjs';
import {familyMembers,readFamilyCopies} from '../family-save-bridge.mjs';
import {devSaveRollbackReasons} from '../../src/systems/devSaveProgress.mjs';

export const home=join(root,'.local-saves/vyprava');
const dir=join(root,'.local-saves/development');
export async function inspect(file,otherwise=null){
  try{return JSON.parse(await readFile(file,'utf8'))}
  catch(e){if(e.code!=='ENOENT')throw e;return otherwise}
}
export async function replace(file,data){
  const temp=file+'.'+randomUUID()+'.tmp';
  await writeFile(temp,JSON.stringify(data),{mode:0o600,flag:'wx'});
  await rename(temp,file);
}
async function selected(names){
  if(names.length!==2||new Set(names).size!==2||names.some(n=>!n))throw Error('Zadej dvě různá známá jména.');
  const catalog=await new DevSaveStore(dir).catalog();
  return names.map(name=>{
    const found=catalog.records.filter(r=>r.save.player.name===name);
    if(found.length!==1)throw Error('Jméno neurčuje jedinou uloženou hru.');
    return found[0];
  });
}
function verify(local,remote){
  const {save}=remote;
  if(!validDevSave(save)||!save.mathStats.masteryData||save.player.gameplayProfileId!==local.profileId||
    save.player.name!==local.save.player.name||devSaveRollbackReasons(local.save,save).length)
    throw Error('Rodinné uložení má jiný profil nebo je starší. Nic nebudu přepisovat.');
  return remote;
}
export async function archive(chair,remote){
  const folder=join(home,'zaloha');
  await mkdir(folder,{recursive:true,mode:0o700});
  const file=join(folder,chair+'-'+remote.revision+'.json');
  try{await writeFile(file,JSON.stringify(remote),{mode:0o600,flag:'wx'})}
  catch(e){if(e.code!=='EEXIST')throw e}
}
export async function prepareRehearsal(names){
  const local=await selected(names);
  const copies=await readFamilyCopies(dir,local.map(x=>x.profileId), (url,options)=>{
    if(options.method&&options.method!=='GET')throw Error('Povoleno jen čtení.');
    return fetch(url,options);
  });
  await mkdir(home,{recursive:true,mode:0o700});
  const snapshots=copies.map((v,i)=>verify(local[i],v));
  await Promise.all(snapshots.map((s,i)=>archive(i,s)));
  await replace(join(home,'pro-zkousku.json'),snapshots);
}
export function rehearsals(rows){
  const copies=structuredClone(rows);
  return copies.map(current=>({
    async read(){return structuredClone(current)},
    async write(base,save){
      if(base!==current.revision)return null;
      current.save=structuredClone(save);
      return ++current.revision;
    }
  }));
}
export async function testCopies(){
  const rows=await inspect(join(home,'pro-zkousku.json'));
  if(!rows)throw Error('Chybí izolované kopie.');
  return rehearsals(rows);
}
export async function liveMembers(names){
  const local=await selected(names);
  const handles=await familyMembers(dir,local.map(x=>x.profileId));
  if(!handles)throw Error('Chybí připojení rodiny.');
  return handles.map((member,i)=>({
    async read(){return verify(local[i],await member.read())},
    write:member.write,
  }));
}
