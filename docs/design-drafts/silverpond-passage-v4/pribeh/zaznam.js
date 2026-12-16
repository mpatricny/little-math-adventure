// The studio is a trusted, same-origin parent in the local author preview.
// No microphone, storage or audio node is opened by a normal game page.
// A released city remains one screen to the tablet shell. Its internal
// doors have a separate, party-specific checkpoint, including on an older shell.
let town;
export function enterTown(bindings){town=bindings}
function studio(){
 if(town)return town;
 try{
  if(typeof window==='undefined'||window===window.parent)return;
  return window.parent?.kamenohradStudio?.connect(window);
 }catch{return}
}
const buses=new WeakMap();
export function output(ctx,channel='fx'){
 const host=studio();
 if(host?.sound)return host.sound(ctx);
 if(!host?.attach)return ctx.destination;
 let routes=buses.get(ctx);
 if(!routes){routes={};buses.set(ctx,routes)}
 if(routes[channel])return routes[channel];
 try{
  const bus=ctx.createGain(),tap=ctx.createMediaStreamDestination();
  bus.connect(ctx.destination);bus.connect(tap);
  const release=host.attach(channel,tap.stream);
  window.addEventListener('pagehide',()=>{
   release();tap.stream.getTracks().forEach(t=>t.stop());
   try{bus.disconnect(tap)}catch{}
  },{once:true});
  routes[channel]=bus;return bus
 }catch(e){host.mark('chyba-zvuku',{channel,message:e.message});return ctx.destination}
}
export function audioCue(channel,name,duration,delay=0){
 studio()?.mark('zvuk',{channel,name,duration,delay});
}
export function readProgress(key,fallback){
 try{return JSON.parse((studio()?.progress||localStorage).getItem(key))??fallback}catch{return fallback}
}
export function writeProgress(key,value){
 try{(studio()?.progress||localStorage).setItem(key,JSON.stringify(value));return true}catch{return false}
}


// Review-only checkpoints. A standalone visit has its own lifecycle.
// The author can measure drills locally without ever becoming a family host.
// Author and family frames both run the game. A hand-off between documents
// can lose the query before the outer frame has a chance to restore it.
// Standalone art studies and local files retain their offline renderer.
export function gameBoards(room){
 if(location.protocol==='file:')return false;
 const host=studio();
 if(host?.playerMode)return true;
 if(host?.progress)return !host.archive||host.archive!==room;
 return new URLSearchParams(location.search).get('boj')==='hra';
}
export function musicChannel(){return studio()?.music?.()}
export function studyClock(){return studio()?.study}
export function reviewStore(){return studio()?.progress}

export function tripHost(){const host=studio();return host?.playerMode?host:null}

// Sound belongs to the expedition, also after loading another room. A
// silent narration must not keep an invisible gate closed for the listener.
export function tripMuted(){
 if(!tripHost())return false;
 try{return localStorage.getItem('kamenohrad.zvuk')==='0'}catch{return false}
}
export function watchTripSound(handle){
 if(!tripHost())return;
 handle(tripMuted());
 window.addEventListener('storage',event=>{
  if(event.key==='kamenohrad.zvuk'||event.key==null)handle(tripMuted());
 });
 window.addEventListener('vyprava-zvuk',event=>handle(!!event.detail));
}
