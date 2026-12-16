import {fitSurface} from './plocha.js';
import {nestLight,haloAt} from '../../patro/hnizdo.js';
import {playRitual} from '../../../../../src/ui/pythia/RitualRoom';
import {WorkshopVisit} from '../../../../../src/ui/pythia/WorkshopVisit';
import {workshopLayout} from '../../../../../src/ui/pythia/WorkshopLayout';
import {Stage,W,H,halo} from '../../../../../src/ui/pythia/scenery';
import {energyColumn} from '../../../../../src/ui/pythia/EnergyEffects';
import {Inlay} from '../../../../../src/ui/pythia/inlay';
import {RITUAL_SITES} from '../../../../../src/systems/puzzles/RitualNetwork';
import {practiceProfiles} from './profily.js';
import {openWebs} from './pavuciny.js';
import {watchRuntime} from './dohled.js';

const local=globalThis.__training,channel='kamenohrad-board-v1',origin=location.origin;
const query=new URLSearchParams(location.search),accelerated=query.has('gl');
const root=document.querySelector('main'),stage=root.querySelector('.pythia-stage');
const [landscape,front]=stage.querySelectorAll('canvas'),touch=stage.querySelector('.pythia-targets');
const style=document.createElement('style');style.textContent=local.css;document.head.append(style);
const store=new Map();
local.memory={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
let edits;
function send(data){
 if(edits)edits.postMessage({channel,...data});
 else if(window!==parent)parent.postMessage({channel,...data},origin);
}
const sound=key=>send({type:'sound',key});
const scenes=new Map(local.scene.map(e=>[e.id,e]));
const read=id=>scenes.get(id);
const {host,ritual:layout}=workshopLayout({get:read,getElementDef:read});
const ctx=front.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const tint=RITUAL_SITES.find(s=>s.biome==='mushrooms').color;
const art={},test={hide:false};
const health=watchRuntime(reason=>exit('error',reason));
let paused=false,ended=false,room,visit,web,world,altar,options,screen='boot',errorAt,elapsed=0,last,frame,pending=false;
function resize(){
 const scale=Math.min(root.clientWidth/W,root.clientHeight/H);
 stage.style.transform='translate('+((root.clientWidth-W*scale)/2)+'px,'+((root.clientHeight-H*scale)/2)+'px) scale('+scale+')';
 const width=Math.min(W,Math.round(Math.max(960,Math.min(accelerated?W:host.width,root.clientWidth*devicePixelRatio))));
 for(const canvas of [front,landscape]){
  canvas.width=width;canvas.height=Math.round(H*width/W);
 }
 ctx.setTransform(width/W,0,0,width/W,0,0);
}
function state(){
 const info=web?.state()??{owner:1,required:options.team.length,solved:0,answers:0,correct:0,stats:[]};
 const current=info.stats[info.owner-1];
 const phase=screen==='task'?(current.solved?'partner':errorAt!==undefined?'retry':'answer'):screen;
 return {room:options.room,screen,phase,...info};
}
function sync(){
 if(ended||!options)return;
 if(room)screen=web.round.rewarded?'after':touch.querySelector('#awaken')?'task':'hint';
 const value=state();
 document.body.dataset.state=JSON.stringify(value);
 send({type:'state',state:value,records:web?.records()});
}
function changed(){
 if(pending||ended)return;
 pending=true;
 queueMicrotask(()=>{pending=false;sync()});
}
function exit(outcome,reason){
 if(ended)return;
 // Once the last real submit was accepted, the reviewer can also dismiss
 // its result with P. An interrupted or errored turn never takes this path.
 if(outcome==='skipped'&&web?.round.rewarded)outcome='finished';
 ended=true;
 health.dispose();
 cancelAnimationFrame(frame);
 observer.disconnect();
 const data=options?state():undefined;
 room?.destroy();
 root.inert=true;
 if(landscape.dataset.mode==='webgl')landscape.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
 send({type:'exit',state:reason?{...data,reason}:data,records:web?.records(),outcome});
}
function failed(error){console.error(error);exit('error','init-error')}
function pause(value){if(value&&!paused&&screen==='task')sync();paused=!!value;health.pause(paused);root.inert=paused;last=undefined}
function control(id,label,rect,fn){
 const b=document.createElement('button');
 b.id=id;b.setAttribute('aria-label',label);
 const {x,y,width,height}=rect;
 b.style.cssText='left:'+(x-width/2)+'px;top:'+(y-height/2)+'px;width:'+width+'px;height:'+height+'px';
 b.onclick=()=>{try{fn()}catch(e){failed(e)}};touch.append(b);
 return b;
}
function locationOfVisitor(){
 if(art.circle){
  const [x,y,width,height]=local.hive.visitor,k=W/1280;
  return {x:x*k,y:(y-height/2)*k,width:width*k,height:height*k};
 }
 const {x,width,height}=local.visitor,path=local.foyer[options.room];
 const i=path.findIndex(p=>p[0]>=x);
 const [x0,y0]=path[i-1],[x1,y1]=path[i];
 const floor=y0+(y1-y0)*(x-x0)/(x1-x0);
 const scale=W/host.width;
 return {x:x*scale,y:(floor-height/2)*scale,width:width*scale,height:height*scale};
}
function arrival(t){
 ctx.clearRect(0,0,W,H);
 const spot=locationOfVisitor(),{x,y,width,height}=spot;
 const k=reduced.matches?1:Math.min(1,t/1.6);
 const gain=Math.sin(k*Math.PI);
 const pulse=reduced.matches?0:Math.sin(t*3);
 const ground=y+height/2;
 const image=art.visitor;
 const fit=Math.min(width/image.width,height/image.height);
 halo(ctx,x,y,height*.87,tint,.22+.43*gain+.06*pulse);
 ctx.save();
 ctx.globalAlpha=Math.min(1,Math.max(0,(k-.22)*2.1));
 ctx.drawImage(image,x-image.width*fit/2,ground-image.height*fit,image.width*fit,image.height*fit);
 ctx.restore();
 if(k<1){
  energyColumn(ctx,x,ground,ground,height*.55,t,tint,gain,reduced.matches);
  return;
 }
 if(screen==='arrival'){
  screen='offer';
  control('sage','Pythie',spot,begin);
  control('accept','Rituál',layout.check,begin);
  sync();
 }
 const b=touch.querySelector('#accept');
 const lit=b.matches(':hover,:focus-visible,:active')||touch.querySelector('#sage').matches(':hover,:focus-visible');
 const a=layout.check;
 const dy=b.matches(':active')?3:lit?-4:0;
 altar.action(a.x,a.y+dy,true,lit,true);
 ctx.save();
 ctx.fillStyle='#fff4c4';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 36px Georgia, serif';
 if(!test.hide)ctx.fillText('Rituál',a.x-31,a.y+3+dy);
 ctx.font='bold 49px Georgia, serif';
 ctx.fillText('➜',a.x+(test.hide?0:94),a.y+3+dy);
 ctx.restore();
}
const observer=new MutationObserver(()=>{
 // The atelier removes its submit button during a demonstration. Observe
 // that native transition, including its automatic end and the Escape key.
 if(room&&screen!=='after'&&(screen==='hint')===!!touch.querySelector('#awaken'))changed();
});
// The global web renderer still owns turns, number sockets, effects and
// scoring. Only the occupied room changes. Do not initialize a second GPU
// context for den artwork we cannot see under the original mine floor.
function nestWorld(){
 const img=art.circle,k=Math.max(W/img.width,H/img.height);
 return {view:{dx:0,dy:0},followPointer:()=>false,hide(){},draw(_pet,_den,t,charge,color,quiet,_runes,light){
  ctx.drawImage(img,(W-k*img.width)/2,(H-k*img.height)/2,k*img.width,k*img.height);
  ctx.save();
  ctx.fillStyle='rgba(15,9,38,0.12)';ctx.fillRect(0,0,W,H);
  if(light)haloAt(ctx,light.x,light.y,193,color,.13+.14*charge);
  ctx.scale(W/1280,W/1280);nestLight(ctx,local.hive,t,quiet,charge>.64,charge);ctx.restore();
 }};
}
function begin(){
 if(screen!=='offer'||ended||paused||room)return;
 web=openWebs(options,visit.readers);
 const stone=RITUAL_SITES.find(s=>s.biome==='storm');
 const site={...stone,id:web.round.siteId,petId:'',name:options.room==='BX'?'Broučí královna':'Netopýří hnízdo'};
 // Preserve the actual co-op identities, portrait painter and interactions.
 // This visit cannot unlock the forest, trade a crystal or draw player mana.
 visit.focus=(_,who)=>{web.focus(who);errorAt=undefined;changed()};
 visit.save=changed;
 visit.submit=(round,who)=>{
  const result=web.submit(round,who);
  if(result.accepted){
   errorAt=result.correct?undefined:elapsed;
   sound(result.ritualCompletedNow?'puzzle.solved':result.correct?'math.correct':'math.retry');
   changed();
  }
  return result;
 };
 world=art.circle?nestWorld():new Stage(landscape,stage,accelerated,art,ctx);
 room=playRitual(stage,touch,world,ctx,art,visit,web.round,site,layout,test.hide,()=>{
  exit(web.round.rewarded?'finished':'cancelled');
 },'nest');
 observer.observe(touch,{childList:true});
 room.render(elapsed/1000);
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&screen==='task')sync();
 last=undefined;
});
let nextSnapshot=8000;
function loop(now){
 if(ended)return;
 frame=requestAnimationFrame(loop);
 if(paused||document.hidden){last=undefined;return}
 const dt=last===undefined?0:Math.max(0,now-last);
 if(last!==undefined&&dt<1000/(accelerated?40:30))return;
 last=now;elapsed+=dt;
 if(!room)arrival(elapsed/1000);
 else{
  if(screen==='task'){
   web.tick(dt);
   // A child thinking through a puzzle can be active without editing it.
   if(elapsed>=nextSnapshot){nextSnapshot=elapsed+8000;changed()}
  }
  room.render(elapsed/1000);
  if(errorAt!==undefined&&elapsed-errorAt>5000){errorAt=undefined;changed()}
 }
 health.frame();
}
async function start(args){
 if(options||ended)return;
 if(args.activity!=='ritual'||!['BX','P06'].includes(args.room))return exit('error');
 options=args;art.room=args.room;
 pause(args.paused);
 // Read each mastery as of entry. Only the fight/mining importer may flush
 // pending arithmetic; this view writes to separate puzzle records.
 practiceProfiles({...args,previous:args.previous.map(row=>row?{...row,pending:[]}:row)},new Map());
 visit=new WorkshopVisit();
 const circle=args.room==='BX'&&query.get('interier')==='dilny';
 const jobs=Object.entries(local.art).filter(([id])=>{
  if(id==='circle'||id==='mother')return circle;
  if(circle&&(id.startsWith('den-')||id==='BX'))return false;
  return !['BX','P06'].includes(id)||id===args.room;
 });
 await Promise.all(jobs.map(async([id,url])=>{
  const image=new Image();image.src=url;await image.decode();art[id]=image;
 }));
 if(ended)return;
 if(circle){art.hive=local.hive;art.BX=art.mother}
 delete local.art;
 if(query.has('kontrola')&&!args.expedition){
  Object.defineProperties(test,{round:{get:()=>web?.round},time:{get:()=>elapsed},state:{get:state}});
  window.__kontrola=test;
 }
 resize();
 // The landscape already has a live Canvas fallback on WebGL loss.
 health.monitor(front);
 window.addEventListener('resize',resize);
 altar=new Inlay(ctx,art.atlas);
 screen='arrival';
 sync();
 frame=requestAnimationFrame(loop);
}
window.addEventListener('keydown',e=>{
 if(e.code==='KeyP'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
  e.preventDefault();exit('skipped');return;
 }
 if(paused){e.preventDefault();e.stopImmediatePropagation();return}
 if(!room&&e.key==='Escape')exit('cancelled');
},true);
window.addEventListener('message',ev=>{
 if(ev.source!==parent||ev.origin!==origin||ev.data?.channel!==channel||ended)return;
 if(ev.data.type==='start'||ev.data.type==='surface')fitSurface(ev.data.surface);
 if(ev.data.type==='start'&&!options){
  edits=ev.ports?.[0];
  start(ev.data).catch(failed);
 }
 if(ev.data.type==='pause')pause(ev.data.paused);
 if(ev.data.type==='skip'&&!options?.expedition)exit('skipped');
});
send({type:'ready'});
