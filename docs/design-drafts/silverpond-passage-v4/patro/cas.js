// Only measure a decision the player can actually make. Staging a flight,
// riding the lift, showing the hammer, dialogue and author review are idle time.
const tracked=new Set(['K01','K01-spojky','P02','P03','P04','P00-zvon']);
export function attachWorkshopClock(s,clock){
 if(!clock||!s.task||!tracked.has(s.id))return;
 // A saved choice made before timing was available can only make its own
 // exercise incomplete. Later jaws or the rail program start here in full.
 const resumed=s.recovered?(s.recovered.place?'joints':s.task.kind)+'/'+s.round:'';
 let previous='';
 const step=()=>{
  if(s.world?.mode!=='task'||s.done){if(previous)clock.leave();previous='';return}
  const kind=s.place?'joints':s.task.kind;
  const code=kind+'/'+s.round;
  if(code!==previous){
   previous=code;
   const owner=kind==='cart'?s.r.owner??null:kind==='stamp'?(s.pair&&s.id==='K01-spojky'?1:0):null;
   const slots=kind==='joints'?s.place.slots.length:kind==='stamp'?s.r.active.length:
    kind==='blocks'?s.r.moves:kind==='cart'?s.r.stock.length:kind==='brake'?2:s.r.weights.length;
   clock.focus({room:s.id,kind,index:s.round,owner,profile:kind==='cart'&&s.r.profile||s.task.profile,
    slots,layout:kind==='cart'&&s.r.id?'prevoz-'+s.r.id:s.r.turn||kind,seed:s.task.seed,partial:code===resumed});
  }
  const sample=s.sampleTime>=0;
  clock.wait(sample||s.closeup!=null||!!s.place?.action||s.lockTime!=null||
    !!s.run||kind==='blocks'&&!s.engine?.rig?.ready||s.ring!=null||!!s.waiting);
  if(sample&&s.sampleTime>=.23)clock.example?.();
  if(kind==='balance'&&s.ring!=null)clock.answer(true);
 };
 s.measure=step;
 // Only called by the actual evaluator on committed actions.
 s.attempt=right=>{if(previous&&s.world?.mode==='task')clock.answer(right)};
 s.exampleSeen=()=>{if(previous&&s.world?.mode==='task')clock.example?.()};
 s.pauseDrill=paused=>clock.hold('tools',paused);
 s.dropDrill=()=>{clock.hold('tools',false);clock.leave()};
 s.skipDrill=()=>{if(previous)clock.skip()};
 s.restartDrill=()=>clock.reset();
}
