// An unrelated global error is not proof that a running canvas has failed.
// A successful post-step cancels suspicion. No player input, answer, network
// traffic or turn expiry is required to keep an idle, healthy board alive.
export function watchRuntime(onFailure){
 const lifetime=new AbortController(),signal=lifetime.signal;
 let timer,reason,paused=false,lost=false;
 function arm(){
  clearTimeout(timer);
  if(!reason||paused||document.hidden||signal.aborted)return;
  timer=setTimeout(()=>{
   if(!paused&&!document.hidden&&!signal.aborted)onFailure(reason);
  },lost?12000:5000);
 }
 function suspect(event){
  if(reason||signal.aborted)return;
  // This browser notification is sent for undelivered observations deferred
  // to the next layout. It must not be interpreted as a script exception.
  if(event.type==='error'&&/^ResizeObserver loop/i.test(event.message||''))return;
  reason='game-stalled';arm();
 }
 function loss(event){
  if(event.type==='webglcontextlost')event.preventDefault();
  if(lost)return;
  lost=true;reason='context-lost';arm();
 }
 function restore(){
  if(!lost)return;
  lost=false;reason='game-stalled';arm();
 }
 window.addEventListener('error',suspect,{signal});
 window.addEventListener('unhandledrejection',suspect,{signal});
 document.addEventListener('visibilitychange',arm,{signal});
 return {
  monitor(canvas){
   for(const event of ['webglcontextlost','contextlost'])canvas.addEventListener(event,loss,{signal});
   for(const event of ['webglcontextrestored','contextrestored'])canvas.addEventListener(event,restore,{signal});
  },
  frame(){
   if(lost||!reason)return;
   reason=undefined;clearTimeout(timer);
  },
  pause(value){
   if(paused===!!value)return;
   paused=!!value;arm();
  },
  dispose(){
   clearTimeout(timer);lifetime.abort();
  }
 };
}
