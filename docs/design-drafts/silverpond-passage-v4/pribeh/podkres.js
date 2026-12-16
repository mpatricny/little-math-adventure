import {output,audioCue,readProgress,writeProgress,musicChannel} from './zaznam.js';
import {musicPlayer} from './hudba.js';

// The environment belongs to its room, the score follows the party. A page
// opened on its own uses the same streaming player with the scene's context.
export function underscoring(ctx,samples,wind=false){
 const controller=new AbortController(),key='kamenohrad.podkres.2';
 const shared=musicChannel();
 const offline=location.protocol==='file:'&&samples['hudba-dilna'];
 const music=shared||musicPlayer(ctx,{
  destination:output(ctx),read:()=>readProgress(key,{}),write:value=>writeProgress(key,value),
  fallback:typeof offline==='string'?'data:audio/mpeg;base64,'+offline:null,
  note:(name,duration)=>audioCue('fx',name,duration)
 });
 let held=true,spoken=false,closed=false,air;
 const sound=samples['fx.navrsi'];
 if(wind&&sound){
  const audio=new Audio();
  audio.preload='metadata';audio.loop=true;
  audio.src=typeof sound==='string'?'data:audio/mpeg;base64,'+sound:sound.file;
  const src=ctx.createMediaElementSource(audio),gain=ctx.createGain();
  gain.gain.value=0;
  src.connect(gain);gain.connect(output(ctx));
  air={audio,gain,src};
  audio.addEventListener('loadedmetadata',()=>audioCue('fx','fx.navrsi',audio.duration),{once:true,signal:controller.signal});
 }
 function mix(){
  air?.gain.gain.setTargetAtTime(held?0:.132*(spoken?.29:1),ctx.currentTime,spoken?.07:.31);
 }
 function resume(){
  if(held||closed)return;
  music.resume();
  if(air?.audio.paused)air.audio.play().catch(()=>{});
 }
 function quiet(value){
  if(closed)return;
  music.quiet(value);
  if(value!==held){held=value;mix()}
  if(value)air?.audio.pause();else resume();
 }
 function dispose(){
  if(closed)return;
  closed=true;controller.abort();music.dispose();
  if(air){
   const {audio,src,gain}=air;
   audio.pause();src.disconnect();gain.disconnect();
   audio.removeAttribute('src');audio.load();
  }
 }
 window.addEventListener('pagehide',event=>event.persisted?music.save():dispose(),{signal:controller.signal});
 for(const type of ['pointerdown','keydown'])window.addEventListener(type,resume,{signal:controller.signal,capture:true});
 return {quiet,save:music.save,dispose,cue:music.cue,
  duck(v){if(v!==spoken){spoken=v;mix();music.duck(v)}},
  status(){
   const list=music.status();
   if(air)list.push({name:'fx.navrsi',at:air.audio.currentTime,playing:!air.audio.paused,level:air.gain.gain.value});
   return list;
  }
 };
}
