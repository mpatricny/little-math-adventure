import {underscoring} from './podkres.js';
import {clueTake} from './pecet.js';
import {output,audioCue,tripHost} from './zaznam.js';
import {speechAt,spokenTake,sharedPast} from './repliky.js';

// Cues queue while the browser waits for the first gesture. A scene switch invalidates
// pending decodes as well as running speech. Never send text or telemetry at play time.
// The second traveller notices the tracks, the animals and the missing orders.
// The first follows the machinery and Zyx's signal. Keep one speaker per cue.
const scout=new Set(('L00 R01 F03 F03-zpet F02 K00-poukaz K02 K00-cech K05 P01 P04-obhlidka P03-obhlidka P02-naklad P00-naklad P00-spojky P02 P05 P06 PX BX PX-zpet P05-zpet P04-zapojeni M01 M03 MX M03-zpet M05 K00-slitina N01 N03 NX N05 N00-svetlo D00 D03 D05 DX D07 D04-zpet K00-domu F03-domu').split(' '));
export function dubbing(samples,observe=()=>{},{fullReading=false,bed=false}={}){
 let context,background,own=false,out,token=0,queue=[],current,busy=false,pause=false;
 let score=bed==='wind'?11:bed==='town'?12:typeof bed==='number'?bed:null;
 function music(id){
  if(id===score)return;
  score=id;
  background?.cue(id);
 }
 let crew=[],request=0,playing=null;
 function cast(looks){
  const nextCrew=(looks||[]).map(look=>look.characterType==='boy_knight');
  if(crew.length===nextCrew.length&&nextCrew.every((boy,i)=>boy===crew[i]))return;
  crew=nextCrew;
  // Finish the line in progress. Anything still loading belongs to the new crew.
  if(busy&&!current){request++;busy=false;next()}
 }
 function speakAs(id,take,recipient){
  if(take.who!=='h'||!crew.length)return take;
  // The same exchange gets the same speaker on replay and on a direct jump.
  // An answer in a later cue can be given by the other traveller.
  const cues=[...new Set(speechAt(id).filter(t=>t.who==='h').map(t=>t.cue))];
  const anchor=scout.has(id)?1:0;
  const index=(anchor+cues.indexOf(take.cue))%crew.length;
  const mixed=crew.length>1&&crew.includes(true)&&crew.includes(false);
  // Assign the whole exchange to one speaker. A mixed pair can use the
  // recorded masculine plural without re-recording a third set of lines.
  const group=mixed&&speechAt(id).some(t=>t.cue===take.cue&&sharedPast(t));
  const owner=group?crew.indexOf(true):crew[recipient]!=null?recipient:index;
  const out=spokenTake(take,crew[owner]&&!!samples['kluk-'+take.id]);
  return {...out,owner};
 }
 const seen=new Set(),pending=new Set(),cache=new Map();
 async function readClip(source){
  if(typeof source==='string')return Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer;
  const response=await fetch(source.file,{mode:'same-origin'});
  if(!response.ok)throw Error('Nedostupná stopa '+source.file);
  return response.arrayBuffer();
 }
 async function decode(id){
  if(cache.has(id))return cache.get(id);
  if(!samples[id])throw Error('Chybí stopa '+id);
  if(cache.size>=12)cache.delete(cache.keys().next().value);
  const result=readClip(samples[id]).then(bytes=>context.decodeAudioData(bytes));
  cache.set(id,result);
  try{return await result}catch(error){if(cache.get(id)===result)cache.delete(id);throw error}
 }
 function start(id,clip,level,ended,range){
  const node=context.createBufferSource(),gain=context.createGain();
  node.buffer=clip;gain.gain.value=level;
  const fx=id.startsWith('fx.');
  node.connect(gain);gain.connect(fx?output(context):out);
  pending.add(node);node.onended=()=>{
   node.disconnect();gain.disconnect();pending.delete(node);ended?.();
  };
  const from=range?.from||0,duration=Math.min(range?.until||clip.duration,clip.duration)-from;
  if(range&&duration>0)node.start(0,from,duration);else node.start();
  audioCue(fx?'fx':'voice',id,duration>0?duration:clip.duration);return node;
 }
 async function next(){
  if(!context||busy||pause||!queue.length)return;
  // Keep the original cue at the head until it actually starts. Casting it
  // on enqueue would freeze the voice before the first gesture or outfit edit.
  const {id,original,recipient}=queue[0],ticket=++request,stamp=token;
  const line=speakAs(id,original,recipient);
  const take=fullReading?line:clueTake(line,crew.length===2);
  busy=true;
  const end=()=>{
   if(stamp!==token)return;
   current=null;busy=false;playing=null;observe(null,take);next();if(!busy)background?.duck(false);
  };
  let clip;
  try{clip=await decode(take.soundId||take.id)}
  catch(err){
   if(stamp!==token||ticket!==request)return;
   console.warn(err);queue.shift();end();return;
  }
  if(stamp!==token||ticket!==request)return;
  if(pause){busy=false;return}
  queue.shift();
  try{current=start(take.soundId||take.id,clip,.93,end,take.range)}
  catch(err){console.warn(err);end();return}
  playing=take.id;background?.duck(true);observe(take);
 }
 function unlock(ctx){
  if(!context){
   if(!ctx&&!window.AudioContext)return;
   context=ctx||new AudioContext();own=!ctx;
   out=context.createGain();out.connect(output(context,'voice'));
  }
  if(score&&!background&&typeof Audio!=='undefined'&&context.createMediaElementSource){
   background=underscoring(context,samples,bed==='wind');
   background.cue(score);
  }
  background?.quiet(pause);
  if(!pause&&context.state==='suspended')context.resume().catch(()=>{});
  next();
 }
 function stop(){
  token++;queue=[];busy=false;current=null;seen.clear();
  for(const src of pending){src.onended=null;src.stop();src.disconnect()}
  pending.clear();playing=null;background?.duck(false);observe(null,null);
 }
 function say(id,cue,repeat=false,clipId,recipient){
  for(const take of speechAt(id)){
   // A return visit needs just one of the armorer's two offers. The pause
   // between them is at 2.25–2.50 s in the original k02.4 recording.
   if(id==='K02'&&take.id==='k02.4'&&(cue==='trade'||cue==='charge')){
    const [trade,charge]=take.text.split('. ');
    const line=cue==='trade'?{text:trade+'.',range:{until:2.34}}:{text:charge,range:{from:2.42}};
    queue.push({id,original:{...take,...line},recipient});
    continue;
   }
   if(!cue&&!clipId&&(take.cue==='rada'||id==='K00'&&take.cue==='bat'))continue;
   if(!cue&&!clipId&&id==='P04-obhlidka'&&['broken','jaws','pins'].includes(take.cue))continue;
   if(clipId&&clipId!==take.id||cue&&take.cue!==cue||!repeat&&seen.has(take.id))continue;
   seen.add(take.id);
   if(id==='K00'&&take.id==='rada-o-lodi-v3'&&tripHost()&&!tripHost().town){
    // The full city continues at the forge. This trip ends here. Both
    // boundaries lie within measured pauses in the original recording.
    const [opening,end]=take.text.split(' Začni u kovářky. ');
    queue.push({id,original:{...take,text:opening,range:{until:12.98}},recipient},
               {id,original:{...take,text:end,range:{from:14.60}},recipient});
   }else queue.push({id,original:take,recipient});
  }
  next();
 }
 async function effect(key,level=.22){
  if(!context||pause)return;
  const stamp=token;
  const clip=await decode('fx.'+key);
  if(stamp===token&&!pause)start('fx.'+key,clip,level);
 }
 function quiet(value){
  pause=value;background?.quiet(value);
  if(!context)return;
  if(own&&value&&context.state==='running')context.suspend().then(()=>{
   if(!pause&&context.state==='suspended')return context.resume();
  }).catch(()=>{});
  if(!value){if(own&&context.state==='suspended')context.resume().catch(()=>{});next()}
 }
 // Walking through a doorway starts a new set of cues. The voice that was
 // speaking and any already announced lines keep their place in the queue.
 function doorway(){seen.clear()}
 return {cast,unlock,stop,music,doorway,dispose(){stop();background?.dispose();background=null},mix:()=>background?.status()||[],get playing(){return playing},say,effect,quiet,get speaking(){return !pause&&context?.state==='running'&&(!!current||busy||queue.length>0)},get active(){return !!current||busy||queue.length>0}};
}
