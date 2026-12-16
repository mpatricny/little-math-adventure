// Magnify the real artwork and the corresponding accessibility layer together.
// A first touch on a small control only enlarges its neighbourhood. On the
// second touch all input still goes through the original in-scene evaluator.
export function touchDetail(host,targets,W=1280,H=720,signal){
 const surface=targets[0],items=targets.filter(Boolean);
 let magnified=false;
 function reset(){
  if(!magnified)return;
  magnified=false;
  delete host.dataset.magnified;
  for(const item of items){
   item.style.removeProperty('transform');
   item.style.removeProperty('transform-origin');
  }
 }
 function focus(event,point){
  if(magnified||event.pointerType!=='touch'||!point)return false;
  const {x,y,w,h}=point;
  const r=surface.getBoundingClientRect();
  const actual=Math.min(w*r.width/W,h*r.height/H);
  if(!Number.isFinite(actual)||actual<=0||actual>=43.95)return false;
  const z=49/actual;
  const crop=(center,extent)=>Math.max(0,Math.min(extent-extent/z,center-extent/(2*z)));
  const left=crop(x,W)*z/W,top=crop(y,H)*z/H;
  for(const item of items){
   item.style.transformOrigin='0 0';
   item.style.transform='translate('+(-100*left)+'%,'+(-100*top)+'%) scale('+z+')';
  }
  magnified=true;host.dataset.magnified='true';
  return true;
 }
 const stop=()=>{reset();window.removeEventListener('resize',reset)};
 if(typeof window!=='undefined'){
  window.addEventListener('resize',reset);
  signal?.addEventListener('abort',stop,{once:true});
 }
 return {focus,reset,get active(){return magnified}};
}
