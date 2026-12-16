// Load only the current scene. Discard its decoded surfaces with the scene.
export async function decodeTrail(shared,id){
 const source=window.__trail;if(!source)return shared;
 const group=id==='ledge'?'A':id==='return'?'F':'B',art=Object.create(shared);
 art.t4=source.cuts;
 for(const [key,src] of Object.entries(source.images)){
  if(key[0]!==group&&!(key==='cartBody'&&group!=='A'))continue;
  const image=new Image();image.src=src;await image.decode();art[key]=image;
 }
 return art;
}
