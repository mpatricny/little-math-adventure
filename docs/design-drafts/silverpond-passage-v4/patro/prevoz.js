// P03. Keep the two physical joints. After mounting we look straight along
// the repaired rail, then up into Brum's loading bay. One canvas keeps
// the room's heroes, pause, clock, comments and workbench on the same visit.
import {littleOne} from './stopa.js';
import {drawBadge} from '../dvojice/crew.js';
import {artFiles} from '../revize/varianty/naklad/b/vrstvy.js';
import {stationRenderer} from '../revize/varianty/naklad/b/obraz.js';
import {belt,host,W} from '../revize/varianty/naklad/b/trat.js';
import {initial,replay,stageContext} from '../revize/varianty/naklad/b/program.js';
import {controls,description} from '../revize/varianty/naklad/b/rizeni.js';

const parts=Object.keys(artFiles).filter(k=>k!=='people');
const ui=id=>id==='drive'?'play':id?.replace(/^stone-/,'stock-')||'';
function hardware(g){
 const art=Object.fromEntries(parts.map(k=>[k,g.getAsset('haul-'+k)]));
 return stationRenderer(g.c,art,g.crew,g.looks,drawBadge);
}
function connect(s,g){
 const jobs=s.task.rounds,job=s.r,draft=s.railDraft,index=s.round;
 const snap=10*W/Math.max(1,g.c.canvas.getBoundingClientRect().width);
 const tape=belt(job,draft?.program,snap);
 const p={pair:s.pair,index,job,jobs,belt:tape,row:tape.row(),clock:0,acted:0,less:s.reduced,
  initial:initial(job),stage:'edit',run:null,transfer:0,hot:'',down:'',attempts:[],skipped:s.skipRides??=[]};
 p.onExample=()=>{s.exampleSeen?.();p.example=true;p.onExample=null};
 const setMode=mode=>{
  p.stage=mode;p.acted=p.clock;
  s.error=mode==='error';s.run=mode==='play'||mode==='transfer';
  if(mode==='done')s.nextRound();
 };
 function save(){
  if(s.round!==index||s.done)return;
  s.value=p.row.filter(Number.isInteger);
  s.remember?.();
 }
 const callbacks={setMode,store:save,begin(){s.nextRound();s.remember?.()},
  answer(valid){s.attempt?.(valid)},
  effects(name,volume){s.fx(({'reward.crystal':'odil','math.retry':'kamen','puzzle.place':'kov'})[name]||name,volume)},
  spark(){s.speak(index===1?'flash':'again')}
 };
 const player=controls(p,callbacks);
 // An accepted delivery in the middle of its transfer is already done.
 // Rebuild its final physical state but never submit the same solution twice.
 if(draft?.transfer){
  p.run=replay(job,p.row);p.run.state=p.run.trace.state;p.run.index=p.run.trace.events.length;
  p.run.mode='won';setMode('transfer');
 }else if(draft?.running&&p.row.some(Number.isInteger))player.operation('play');
 s.value=p.row.filter(Number.isInteger);
 const rig={checkpoint:()=>({program:p.row.slice(),running:p.stage==='play',
  ...(p.stage==='transfer'&&!p.skipped.includes(job.id)?{transfer:true}:{})})};
 function grip(key){
  const m=/^(stone|slot)-(\d+)$/.exec(key);
  if(!m||['transfer','done','play'].includes(p.stage))return false;
  const i=+m[2],kind=m[1]==='stone'?'stock':'slot';
  if(i>=job.stock.length)return false;
  if(!tape.drag)tape.down(kind,i);
  return true;
 }
 function drop(key,point){
  if(!grip(key))return;
  const dest=point?[point.x,point.y]:tape.target(key.startsWith('stone')?'stock':'slot',+key.split('-')[1]);
  if(point)tape.move(...dest);
  if(tape.up(...dest))player.changed();
 }
 return {p,rig,player,grip,drop};
}
function register(g,p){
 if(p.stage==='transfer'||p.stage==='done')return;
 const moving=p.stage==='play',ready=p.row.some(Number.isInteger);
 if(ready){
  const label=moving?'Zastavit':p.stage==='pause'?'Pokračovat':'Spustit';
  const actions=moving?[['play',label]]:[['play',label],['step','Jeden příkaz'],['undo','Krok zpět']];
  for(const [id,title] of actions){
   const h=host(id);
   g.button(id==='play'?'drive':id,title,h.x,h.y,h.width,h.height);
  }
 }
 if(moving)return;
 const items=host('stock'),slots=host('steps');
 for(const [i,n] of p.job.stock.entries()){
  if(!p.row.includes(i))g.button('stone-'+i,description(n),...p.belt.target('stock',i),items.width,items.height);
  g.button('slot-'+i,(i+1)+' · '+(p.row[i]==null?'Volné místo':description(p.job.stock[p.row[i]])),...p.belt.target('slot',i),slots.width,slots.height);
 }
}
export function cartContext(s,root){
 const p=s.engine?.p;
 if(s.place||!p||s.done||s.world&&s.world.mode!=='task'){
  if(root.dataset.delivery)for(const id of ['delivery','haul','program','position','railMode','limit','exampleRail'])delete root.dataset[id];
  return;
 }
 const mark=p.run?.state??p.initial;
 root.dataset.delivery=p.job.id;
 root.dataset.haul=stageContext(p.job,mark);
 root.dataset.program=p.row.filter(Number.isInteger).map(i=>description(p.job.stock[i])).join(' · ');
 root.dataset.position=mark.at;
 root.dataset.railMode=p.stage;
 root.dataset.limit=p.job.limit;
 root.dataset.exampleRail=String(!!p.example);
}
export const cart={
 images:parts.map(k=>'haul-'+k),
 ownDrag:true,
 initial:()=>({engine:null,value:[],run:false,railDraft:null}),
 draw(s,g,drag){
  const engine=s.engine??=connect(s,g);
  const {p,player,grip}=engine;
  if(drag?.moved&&grip(drag.key))p.belt.move(drag.x,drag.y);
  else if(!drag)p.belt.cancel();
  p.hot=ui(g.hover||g.focus);p.down=ui(g.down);
  if(!s.done)player.tick(s.dt);
  if(!s.haulRender||s.haulCrew!==g.crew){s.haulRender=hardware(g);s.haulCrew=g.crew}
  g.c.save();g.c.lineJoin='round';g.c.lineCap='round';g.c.imageSmoothingQuality='high';
  s.haulRender(p);
  // The rescued pup waits with the last pair, then glides to Brum as
  // they alight. It never sits on a number or a control.
  if(s.trip?.flags.has('P02')){
   const b=g.host('haulPup'),[tx,ty]=b.perch;
   const a=p.index===p.jobs.length-1&&!p.skipped.length?p.transfer:0;
   const f=a*a*(3-2*a),t=g.quiet?0:g.t;
   const x=b.x+(tx-b.x)*f+11*Math.sin(1.7*t)-77*Math.sin(Math.PI*f);
   const y=b.y+(ty-b.y)*f+5*Math.sin(3*t);
   littleOne(g,x,y,b.width,.06*Math.sin(3.4*t));
  }
  g.c.restore();
  if(s.round===p.index)register(g,p);
 },
 press(s,key){
  const handler=s.engine;
  if(!handler)return;
  if(['drive','step','undo'].includes(key)){
   handler.player.operation(ui(key));return
  }
  handler.drop(key);
 },
 drop(s,from,point){s.engine?.drop(from,point)}
};
