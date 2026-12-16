// All URLs are build-generated content hashes. No request can leave
// the sandbox or access the household's profile or application origin.
const jobs=new Map();
export function loadSheet(name){
 if(!/^misto-[0-9a-f]{14}\.js$/.test(name))return Promise.reject(Error('Neznámá sada'));
 if(!jobs.has(name))jobs.set(name,new Promise((ok,fail)=>{
  const sheet=document.createElement('script');
  sheet.src=name;
  sheet.onload=()=>{sheet.remove();ok()};
  sheet.onerror=()=>{jobs.delete(name);sheet.remove();fail(Error('Chybí obrázky.'))};
  document.head.append(sheet);
 }));
 return jobs.get(name);
}
export async function loadLayers(files){
 if(!files?.length)return;
 await Promise.all(files.map(loadSheet));
}
