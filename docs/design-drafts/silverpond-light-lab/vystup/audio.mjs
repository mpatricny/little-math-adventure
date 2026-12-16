import {output,audioCue} from '../../silverpond-passage-v4/pribeh/zaznam.js';
// The build embeds only these recordings. Decode on first use, after a gesture.
export const clips=[
 'amb.lake','amb.forest','amb.fire','step.stone','step.grass','lock.turn','lock.open',
 'combat.hit','combat.swing','combat.block','combat.spell','combat.release','combat.phase',
 'puzzle.place','puzzle.stone_move','reward.crystal','water.splash','item.equip','ui.back'
];

export function soundscape(ctx,samples){
 const cache=new Map();
 function buffer(name){
  if(!cache.has(name)){
   const bytes=Uint8Array.from(atob(samples[name]),c=>c.charCodeAt(0));
   cache.set(name,ctx.decodeAudioData(bytes.buffer).catch(()=>null));
  }
  return cache.get(name);
 }
 const dry=ctx.createGain(),echo=ctx.createDelay(.3),wall=ctx.createBiquadFilter(),wet=ctx.createGain();
 dry.gain.value=.78;
 dry.connect(output(ctx));
 // One soft, dark reflection in the exposed rock rooms, no feedback loop.
 echo.delayTime.value=.135;wall.frequency.value=1850;wet.gain.value=0;
 dry.connect(echo).connect(wall).connect(wet).connect(output(ctx));
 let room,ambient,air,foot=0,steps=0,nextBed=0;
 // Do not schedule an AudioParam event every animation frame, especially when
 // the page is paused or hidden. Leave the mix free to decay between footsteps.
 function target(p,v,tau=.18){
  if(p)p.setTargetAtTime(v,ctx.currentTime,tau);
 }
 const voices=new Set();
 async function play(name,level,pitch=1,x=680,delay=0,loop=false){
  const owner=room,clip=await buffer(name);
  if(!clip||owner!==room||ctx.state==='closed')return;
  const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
  src.buffer=clip;src.playbackRate.value=pitch;src.loop=loop;
  gain.gain.value=level;pan.pan.value=(x-680)/1100;
  const source=src.connect(gain);
  let filter;
  if(loop==='woods'){
   // An independent recording of the treeline, heard through the rock walls.
   // The short fire and coin transients keep their own high-frequency detail.
   filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=2800;filter.Q.value=.3;
   source.connect(filter).connect(pan);air={filter,gain:gain.gain,pan:pan.pan};
  }else source.connect(pan);
  pan.connect(dry);
  voices.add(src);
  src.onended=()=>{voices.delete(src);src.disconnect();gain.disconnect();filter?.disconnect();pan.disconnect()};
  if(loop===true)ambient=gain.gain;
  src.start(ctx.currentTime+delay);audioCue('fx',name,loop?null:clip.duration/pitch,delay);
 }
 function change(s){
  if(room===s)return;
  for(const src of voices)src.stop();
  voices.clear();ambient=air=null;room=s;foot=steps=0;nextBed=0;
  wet.gain.value=s.index<2?0:(s.index===2||s.index===5)?.18:.10;
  const bed=['amb.lake','amb.forest','amb.fire','fx.navrsi','fx.navrsi','amb.fire'][s.index];
  if(bed)play(bed,0,s.index===2||s.index===5?.87:1,s.index===2||s.index===5?s.room.lights[0][0]:540,0,true);
  if(s.index>=2)play('amb.forest',0,s.index===2||s.index===5?.81:.91,400,.02,'woods');
 }
 function move(s){
  change(s);
  const [x,y,,height]=s.path.at(s.p);
  if(ambient&&ctx.currentTime>=nextBed){
   const t=ctx.currentTime;
   nextBed=t+.078;
   const [fireX,fireY]=s.room.lights[0];
   const canyon=s.index===2||s.index===5;
   const near=1/(1+Math.hypot(x-fireX,y-100-fireY)**2/85000);
   const speaking=s.voicePending||s.phase==='trade',quiet=s.phase==='duel'?.5:speaking?.71:1;
   const level=canyon?.085+.39*near:s.index===0?.34:s.index>=3?.46:.49;
   target(ambient,level*quiet);
   if(air){
    const gust=.58+.24*Math.cos(t*.74)+.18*Math.sin(t*1.41),rise=Math.max(0,Math.min(1,(525-y)/273));
    target(air.gain,(canyon?.63:.45)*quiet*(.77+.34*gust+.31*rise),.41);
    target(air.filter.frequency,2830+820*gust+1310*rise,.32);
    target(air.pan,-.33+.36*Math.sin(.28*t),.8)
   }
  }
  const n=Math.floor(s.walkTime*4.4);
  if(n!==foot&&s.phase==='walk'){
   foot=n;
   const stone=s.index>=2;
   const h=Math.max(.56,Math.min(1.25,height/88));
   const pitch=[.82,.97,.88,1.04,.84,1.08,.96,.91][steps++%8];
   play(stone?'step.stone':'step.grass',.61*h,pitch,x);
   if(stone&&n%3!==1)play('step.grass',.23*h,pitch*.78,x,.043);
   if(s.looks?.length>1&&n%2)play('step.stone',.29*h,pitch*1.13,x-103,.091);
  }
 }
 function cue(s,event){
  change(s);
  const [x]=s.path.at(s.p);
  switch(event){
   case 'tap':
    if(s.index===5)break;
    if(s.phase==='lock')play('puzzle.place',.14,.86+Math.random()*.10,897);
    else play('lock.turn',.24,1.20);
    break;
   case 'call':play('combat.phase',.27,1.14);play('item.equip',.28,.82,x);break;
   case 'swing':play(s.attack.fox?'combat.spell':'combat.swing',.22,.92,600);break;
   case 'hit':play('combat.hit',.36,.9,966);break;
   case 'block':play('combat.block',.18,.78,398);play('combat.hit',.25,.84,384);break;
   case 'gear':play('fx.kov',.18,1,x);break;
   case 'weight':play('puzzle.stone_move',.14,.94,x);break;
   case 'rumble':play('fx.vrata',.4,1,302);break;
   case 'land':break;
   case 'chip':play('fx.kamen',.33,1,290);break;
   case 'wave':if(s.index===0)play('water.splash',.19,.88,x);break;
   case 'sniff':play('step.grass',.78,.74,930);play('step.grass',.55,.91,913,.142);break;
   case 'scratch':play('step.grass',.84,1.15,948);play('fx.kamen',.42,1.25+Math.cos(s.time*8)*.16,941,.045);break;
   case 'token':play('item.equip',.29,1.12,899);play('fx.kov',.14,1.19,944,.087);break;
   case 'flag':play('fx.lano',.26,1,x);break;
   case 'snap':play('fx.retez',.16,1,975);break;
   case 'order':play('fx.lano',.2,.9,847);break;
   case 'error':case 'skip':break;
   case 'win':
    if(s.index===4||s.index===5||s.index===2&&s.phase==='summit')break;
    if(s.phase==='kindle'){
     play('combat.release',.19,.84,s.room.lights[0][0]);
     play('reward.crystal',.14,1.15,s.room.lights[2][0],.47);
    }else if(s.phase==='victory')play('combat.release',.26,.86,978);
    else play('reward.crystal',.2,.92,x);
  }
 }
 return {move,cue,change,board:key=>{if(clips.includes(key)&&!key.startsWith('amb.'))play(key,.24,1,680)},quiet:off=>{
  if(off&&ctx.state==='running')ctx.suspend().catch(()=>{});
  if(!off&&ctx.state==='suspended')ctx.resume().catch(()=>{});
 }};
}
