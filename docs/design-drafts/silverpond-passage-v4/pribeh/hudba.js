import {album} from './album.js';

// One mixer per expedition. The walking room, the board and both players only
// request a cue. No full-length PCM buffers or independent player soundtracks.
export function musicPlayer(ctx,{destination=ctx.destination,base=document.baseURI,
 read=()=>({}),write=()=>{},note=()=>{},fallback,media=()=>new Audio()}={}){
 const positions={...read()},decks=new Set(),master=ctx.createGain();
 master.connect(destination);
 // A double-clicked preview has an opaque file origin. Its sibling MP3s
 // play in <audio>, but Chrome silences them in MediaElementAudioSource.
 // Only that preview mirrors the WebAudio envelopes onto element.volume.
 const local=globalThis.location?.protocol==='file:';
 function localLevel(d){
  const level=held||ctx.state!=='running'?0:d.gain.gain.value*d.fade.gain.value*(destination.gain?.value??1);
  const value=Math.max(0,Math.min(1,level));
  if(d.audio.volume!==value)d.audio.volume=value;
 }
 let wanted=null,current=null,old=null,spoken=false,held=true,disposed=false,loopTimer;
 const active=d=>d&&decks.has(d);
 const remember=d=>{
  const time=d?.audio.currentTime;
  if(time>0)positions[d.id]=time;
 };
 function save(){remember(current);write(positions)}
 function destroy(d){
  if(!active(d))return;
  clearTimeout(d.timer);clearInterval(d.envelope);decks.delete(d);
  d.audio.onplaying=d.audio.onloadedmetadata=d.audio.onerror=null;
  d.audio.pause();d.audio.removeAttribute('src');d.audio.load();
  d.source?.disconnect();d.gain.disconnect();d.fade.disconnect();
  if(old===d)old=null;
  if(current===d)current=null;
 }
 function duck(value){
  if(disposed||value===spoken)return;
  spoken=value;
  for(const d of decks)d.gain.gain.setTargetAtTime(d.track.gain*(spoken?.29:1),ctx.currentTime,spoken?.065:.30);
 }
 function stopWatch(){clearInterval(loopTimer);loopTimer=undefined}
 function watch(){
  if(!loopTimer&&!held&&current?.started&&!current.track.circular)loopTimer=setInterval(overlap,110);
 }
 function overlap(){
  if(!active(current)||!current.started||held||current.track.circular)return;
  const {end,fade}=current.track;
  if(current.audio.currentTime>=end-fade)start(current.id,true);
 }
 function transition(d){
  if(!active(d)||current!==d||d.started||held)return;
  d.started=true;
  const sec=old?(d.repeat?d.track.fade:1.9):.62;
  const ramp=(deck,value)=>{
   const p=deck.fade.gain,t=ctx.currentTime;
   const now=p.value;
   p.cancelScheduledValues(t);p.setValueAtTime(now,t);p.linearRampToValueAtTime(value,t+sec);
  };
  ramp(d,1);
  if(old){
   const exit=old;
   ramp(exit,0);
   exit.timer=setTimeout(()=>destroy(exit),sec*1000+80);
  }
  watch();
  note(d.track.id,d.track.end,d.repeat);
 }
 function tryPlay(d){
  if(held||!active(d)||d.busy||!d.audio.paused)return;
  // Ignore a play() that settles after pausing and resuming in the same frame.
  if(local&&!d.envelope){
   localLevel(d);d.envelope=setInterval(()=>localLevel(d),40);
  }
  const ticket=d.busy=Symbol();
  d.audio.play().then(()=>{if(ticket===d.busy)transition(d)}).catch(()=>{
   // Mobile browsers can require the next gesture, including after a phone call.
  }).finally(()=>{if(ticket===d.busy)d.busy=null});
 }
 function start(id,repeat=false){
  const track=album[id];
  if(!track||disposed)return;
  stopWatch();
  // A fast exit before the requested cue plays keeps the previous stream.
  if(current&&!current.started&&old){destroy(current);current=old;old=null}
  if(!repeat&&current?.id===id){watch();tryPlay(current);return}
  if(old)destroy(old);
  if(!repeat){
   // Resume a refreshed ride in time with the cabin. A separate first ride has its own bell.
   if(current?.id===16)delete positions[16];else remember(current);
  }
  old=current;
  const audio=media(),source=local?null:ctx.createMediaElementSource(audio),gain=ctx.createGain(),fade=ctx.createGain();
  fade.gain.value=0;
  gain.gain.value=track.gain*(spoken?.29:1);
  if(local)audio.volume=0;
  source?.connect(gain);gain.connect(fade);fade.connect(master);
  const d={id,track,source,audio,gain,fade,repeat,started:false,busy:false};
  decks.add(d);current=d;
  audio.loop=true;audio.preload='auto';
  const position=Number(positions[id]);
  audio.onloadedmetadata=()=>{
   if(!active(d)||repeat||!(position>0)||position>=Math.min(audio.duration,track.end)-(track.circular?.1:track.fade+.05))return;
   audio.currentTime=position;
  };
  audio.onplaying=()=>transition(d);
  audio.onerror=()=>{
   if(!active(d))return;
   if(local&&fallback&&!d.backup&&d===current){
    // A copy of the HTML moved outside the project may have no sidecar.
    d.backup=true;d.busy=null;audio.src=fallback;tryPlay(d);return;
   }
   if(d===current){
    destroy(d);
    if(old){current=old;old=null;clearTimeout(current.timer);current.fade.gain.cancelScheduledValues(ctx.currentTime);current.fade.gain.value=1;if(!repeat)watch()}
   }else destroy(d);
  };
  audio.src=new URL(track.file,base).href;
  tryPlay(d);
 }
 function cue(id){
  if(disposed||wanted===id||!album[id])return;
  wanted=id;
  if(!held)start(wanted);
 }
 function resume(){
  if(disposed||held||!wanted)return;
  if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  if(!current||current.id!==wanted){start(wanted);return}
  watch();
  for(const d of decks)tryPlay(d);
 }
 function quiet(value){
  if(disposed)return;
  const changed=held!==value;held=value;
  if(held){
   if(changed){
    stopWatch();
    for(const d of decks){
     d.busy=null;d.audio.pause();
     if(d.envelope){clearInterval(d.envelope);d.envelope=null}
    }
   }
   master.gain.value=0;
  }else{
   master.gain.value=1;
   if(changed)resume();
  }
 }
 function dispose(){
  if(disposed)return;
  save();disposed=true;stopWatch();
  for(const d of decks)destroy(d);
  master.disconnect();
 }
 const status=()=>Array.from(decks,d=>({name:d.track.id,at:d.audio.currentTime,
  playing:!held&&!d.audio.paused,level:held?0:d.gain.gain.value*d.fade.gain.value,selected:d===current,spoken}));
 return {quiet,duck,cue,dispose,resume,status,save};
}

// Navigation replaces the inner document. Keep the two small streaming
// elements in the parent and relinquish ownership after a real exit.
export function hostMusic({connect,read,write,note}={}){
 let ctx,music,release,owner=0,localPause=true,menuPause=false,leave;
 const apply=()=>music?.quiet(localPause||menuPause||document.hidden);
 function channel(){
  const mine=++owner;
  clearTimeout(leave);
  if(!music){
   ctx=new AudioContext();
   const bus=ctx.createGain();bus.connect(ctx.destination);
   release=connect?.(ctx,bus);
   music=musicPlayer(ctx,{destination:bus,read,write,note});
  }
  const active=()=>owner===mine?music:null;
  music.duck(false);
  return {
   cue(id){active()?.cue(id)},
   duck(v){active()?.duck(v)},
   status(){return active()?.status()||[]},
   save(){active()?.save()},
   quiet(v){if(active()){localPause=v;apply()}},
   resume(){active()?.resume()},
   dispose(){
    if(!active())return;
    ++owner;music.save();music.duck(false);
    leave=setTimeout(()=>{localPause=true;apply()},2400);
   }
  };
 }
 function reset(){
  clearTimeout(leave);owner++;localPause=true;
  music?.dispose();music=null;
  release?.();release=null;
  ctx?.close().catch(()=>{});ctx=null;
 }
 document.addEventListener('visibilitychange',apply);
 window.addEventListener('pagehide',()=>{music?.save();music?.quiet(true)});
 window.addEventListener('pageshow',apply);
 return {channel,reset,hold(value){menuPause=value;apply()},status:()=>music?.status()||[]};
}
