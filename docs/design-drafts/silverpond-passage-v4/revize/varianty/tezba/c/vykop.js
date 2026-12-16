import {openMining} from '../../../boj/portal.js';
import {watchRuntime} from '../../../boj/dohled.js';
import {excavation} from './lom.js';

// Keep this module safe to inline in the ascent's IIFE. The local renderer
// and its large wardrobe are requested only after entering the close-up.
const artwork=()=>typeof EXPEDITION_CANYON!=='undefined'&&EXPEDITION_CANYON?import('./obraz.js'):import(new URL('revize/varianty/tezba/c/obraz.js',document.baseURI).href);
export function openExcavation({host,room='F03-zaval',looks,limit,bandB,runId,ore=false,better=false,resume,clearedStones,onEvent,onExit,site,openBoard=openMining}){
 const team=looks?.length?looks.slice(0,2):[{}];
 const game=excavation({room,looks:team,limit,bandB,ore,better,resume,clearedStones,stones:site?.pieces}),s=game.state;
 const scope=new AbortController(),{signal}=scope;
 const append=(parent,tag,style)=>{
  const item=document.createElement(tag);item.style.cssText=style;parent.append(item);return item;
 };
 const root=append(host,'div','position:absolute;inset:0;overflow:hidden;isolation:isolate;z-index:10');
 root.className='practiceBoard excavation';
 const canvas=append(root,'canvas','position:absolute;inset:0;width:100%;height:100%;touch-action:manipulation;pointer-events:auto');
 canvas.setAttribute('aria-label','Zával a krumpáč');canvas.tabIndex=0;
 const math=append(root,'div','position:absolute;aspect-ratio:16/9;filter:drop-shadow(0 10px 11px #1a080955)');
 math.className='mineBoard';
 let board,view,stats=[],report,frame=0,last=0,waiting=false,loading=true,paused=false,closing=false;
 const frozen=()=>paused||document.hidden;
 const watch=watchRuntime(reason=>close('error',reason));
 const guard=setTimeout(()=>close('error','asset-timeout'),25000);
 const mark=()=>({...game.snapshot(),stats:stats.map(row=>({...row}))});
 const sound=key=>{if(!frozen()&&!signal.aborted)onEvent?.({type:'sound',key})};
 function sync(paint=true){
  if(signal.aborted)return;
  report=mark();
  const choosing=s.phase==='choose';
  math.inert=loading||closing||s.phase!=='board'&&(!s.pending||waiting);
  math.style.pointerEvents=math.inert?'none':'auto';
  math.style.opacity=choosing?'.56':'1';
  canvas.style.cursor=choosing&&s.hover!=null?'pointer':'default';
  root.dataset.phase=s.phase;root.dataset.owner=report.owner;
  root.dataset.quick=report.quick;root.dataset.hits=report.hits;
  root.dataset.left=report.total-report.removed.length;
  if(paint)view?.paint(s,report,0);
  onEvent?.({...report,type:'state'});
 }
 function close(outcome,reason){
  if(signal.aborted)return;
  scope.abort();watch.dispose();
  clearTimeout(guard);cancelAnimationFrame(frame);
  board?.dispose();board=null;
  view?.dispose();root.remove();
  if(outcome){
   const snapshot=mark();
   if(outcome==='finished')snapshot.progress.closed=true;
   onExit?.({...snapshot,outcome,...(reason?{reason}:{})});
  }
 }
 function pause(value){
  if(signal.aborted)return;
  paused=!!value;
  watch.pause(frozen());
  root.inert=frozen()||closing;
  board?.pause(frozen());
  cancelAnimationFrame(frame);frame=0;last=0;
  if(!frozen()&&!closing&&view)pump();
 }
 function skip(){
  if(signal.aborted||closing)return false;
  closing=true;root.inert=true;cancelAnimationFrame(frame);
  if(!board)close('skipped');
  else if(!board.skip())close('error','board-unavailable');
  return true;
 }
 function finish(){
  if(closing||signal.aborted)return;
  closing=true;root.inert=true;
  // Reload after the final answer can restore the full cart without
  // opening a new maths frame. Finish the departure, never score again.
  if(!board&&s.phase==='done'&&s.progress.removed.length===s.total)return close('finished');
  if(!board?.finish())close('error','finish-unavailable');
 }
 function pump(){
  if(!signal.aborted&&!frame&&!closing&&!frozen())frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=0;
  if(signal.aborted||closing||frozen())return;
  const dt=last?Math.min(.15,(now-last)/1000):0;
  if(last&&dt<1/(s.pending||s.phase==='leave'?48:28))return pump();
  last=now;
  try{
   const before=s.phase,actions=game.advance(dt);
   if(before!==s.phase||actions.length)sync(false);
   if(signal.aborted||closing)return;
   for(const action of actions){
    if(action==='next')startTurn();
    else if(action==='impact')sound('kov');
    else if(action==='break'||action==='load')sound('kamen');
    else if(action==='leave')sound('vuz');
    else if(action==='finish')return finish();
   }
   view.paint(s,report,dt);watch.frame();
  }catch(error){console.error(error);close('error','render-error');return}
  pump();
 }
 function choose(id){
  if(frozen()||signal.aborted||closing||s.phase!=='choose'||id==null)return;
  const accepted=game.choose(id);
  if(accepted){sound('puzzle.place');startTurn()}
  else sound('kamen');
  sync();
 }
 function remember(event){
  if(event.stats?.length)stats=event.stats;
  const stroke=event.stroke;
  if(stroke&&stroke.turn===s.turn+1&&!s.pending&&s.phase==='board'){
   if(!game.accept(stroke))return false;
  }
  return true;
 }
 function receive(event){
  if(signal.aborted)return;
  if(event.type==='sound'||event.type==='storage-error'){onEvent?.(event);return}
  if(!remember(event))return close('error','turn-mismatch');
  if(event.type==='turn-done'&&!closing){
   if(!game.acknowledge(event))return close('error','turn-mismatch');
   waiting=true;
  }
  if(event.type==='state'&&event.phase==='mine')loading=false;
  sync();
 }
 function exit(event){
  board=null;
  if(!remember(event))return close('error','turn-mismatch');
  if(event.outcome==='skipped')return close('skipped');
  if(event.outcome==='finished'&&s.phase==='done')return close('finished');
  close('error',event.reason||'board-error');
 }
 function startTurn(){
  if(signal.aborted||closing||s.phase!=='board')return;
  loading=true;
  if(!board){
   board=openBoard({host:math,looks:team,limit,bandB,runId,room,owner:s.progress.owner,
    count:1,continuous:true,keepVisible:true,speed:true,paceId:s.progress.paceId,onEvent:receive,onExit:exit});
   board.pause(frozen());
  }else if(waiting&&board.next(s.progress.owner)){
   waiting=false;math.querySelector('iframe')?.focus({preventScroll:true});
  }else close('error','next-unavailable');
 }
 async function start(){
  if(s.progress.closed){await Promise.resolve();return close('skipped','already-finished')}
  const {createView}=site||await artwork();
  if(signal.aborted)return;
  const ready=await createView(canvas,math,team,site);
  if(signal.aborted){ready.dispose();return}
  view=ready;clearTimeout(guard);watch.monitor(canvas);
  const hover=e=>{
   const id=e&&s.phase==='choose'&&!frozen()?view.target(report,e):null;
   if(s.hover===id)return;
   s.hover=id;canvas.style.cursor=id==null?'default':'pointer';
  };
  canvas.addEventListener('pointermove',hover,{signal});
  canvas.addEventListener('pointerleave',()=>hover(null),{signal});
  canvas.addEventListener('click',e=>choose(view.target(report,e)),{signal});
  document.addEventListener('keydown',e=>{
   if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,dialog')||frozen()||root.hidden)return;
   if(s.phase==='choose'&&/^[1-6]$/.test(e.key)){e.preventDefault();choose(Number(e.key)-1)}
  },{signal});
  document.addEventListener('visibilitychange',()=>pause(paused),{signal});
  sync();startTurn();pause(paused);
 }
 start().catch(error=>{if(!signal.aborted){console.error(error);close('error','asset-error')}});
 return {
  pause,skip,dispose:()=>close(),
  setTool(better){
   if(signal.aborted||closing||frozen()||!game.setTool(better))return false;
   sync();return true;
  }
 };
}
