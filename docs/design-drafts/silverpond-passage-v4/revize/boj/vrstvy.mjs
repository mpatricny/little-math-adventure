// Static art only. Extract identical images used by the same combination
// of boards, so the browser caches them once even across different frames.
import {createHash} from 'node:crypto';
import {publish} from './izolace.mjs';

export async function publishGroup(code){
 const hash=createHash('sha256').update(code).digest('hex').slice(0,14);
 const file='misto-'+hash+'.js';
 await publish(file,code);
 return file;
}
export async function separate(banks,write=publishGroup){
 const shared=banks.map(()=>[]),groups=new Map();
 const list=new Set(banks.flatMap(b=>Object.keys(b)));
 for(const key of list){
  const members=banks.map((b,i)=>Object.hasOwn(b,key)?i:-1).filter(i=>i!==-1);
  const original=banks[members[0]][key];
  if(members.length<2||typeof original!=='string'||!original.startsWith('data:image/')||
     !members.every(i=>banks[i][key]===original))continue;
  const group=members.join('-');
  if(!groups.has(group))groups.set(group,{members,files:{}});
  groups.get(group).files[key]=original;
  for(const i of members)delete banks[i][key];
 }
 for(const {members,files} of groups.values()){
  const file=await write('Object.assign(globalThis.__training.layers??={},'+JSON.stringify(files)+');\n');
  for(const i of members)shared[i].push(file);
 }
 return shared;
}
