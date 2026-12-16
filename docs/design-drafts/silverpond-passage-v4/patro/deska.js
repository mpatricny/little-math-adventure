// Author view of the found tablet. It reads the live trip, rather than the
// canonical set of solved rooms used for a bookmark in the script.
import {mountain} from '../mapa/pohled.js';
import {objective,track} from '../mapa/cesty.js';

export function nextLandmark(s,data){
 const {rooms,events}=data,w=s.world,here=s.e.area;
 if(!w||w.hasWork||w.mode==='task')return here;
 const flag=s.trip.flags,active=events[s.trip.goal];
 if(active&&active.area!==here&&track(rooms,here,active.area,flag).length)return active.area;
 const main=objective(s.e);
 if(main&&track(rooms,here,main,flag).length)return main;
 return w.out.find(o=>o.reason==='goal')?.to??here;
}
export function openTablet(parent,s,signal,resume){
 const data=window.scenario,world=s.world;
 if(!world)return;
 const dialog=parent.closest('dialog'),scroll=dialog.scrollTop;
 const card=document.createElement('section');
 card.className='foundTablet';card.setAttribute('aria-label','Mapa hory');
 card.innerHTML='<nav><button data-locate="route">Cesta</button><button data-locate="here"></button><button data-locate="goal"></button><button data-locate="all">Objevená místa</button><button data-locate="back">Zpět do hry</button></nav><div class="mountain"></div>';
 const find=k=>card.querySelector('[data-locate='+k+']');
 const selection=nextLandmark(s,data),labels=data.rooms;
 find('here').textContent=labels[s.e.area].name;
 find('goal').textContent=labels[selection].name;
 find('goal').hidden=find('route').hidden=selection===s.e.area;
 const map=card.querySelector('.mountain');
 const prior=document.activeElement;
 parent.append(card);
 const view=mountain(map,{data,visit:s.id,author:true,all:false,progress:new Set(s.trip.flags),selection,focus:'route'});
 card.dataset.target=selection;card.dataset.location=s.e.area;
 let disposed=false;
 const clean=()=>{
  if(disposed)return;disposed=true;
  view.dispose();card.remove();dialog.scrollTop=scroll;
  signal.removeEventListener('abort',clean);
  dialog.removeEventListener('cancel',exit);
 };
 function exit(event){
  if(disposed)return;
  event.preventDefault();event.stopPropagation();
  clean();resume();prior?.focus({preventScroll:true});
 }
 card.addEventListener('click',event=>{
  const id=event.target.closest('button')?.dataset.locate;
  if(!id)return;
  event.stopPropagation();
  if(id==='back')return exit(event);
  view.center(id==='here'?s.e.area:id==='goal'?selection:id);
 });
 signal.addEventListener('abort',clean,{once:true});
 dialog.addEventListener('cancel',exit);dialog.scrollTop=0;
 find('back').focus({preventScroll:true});
 return clean;
}

// A brief in-world projection uses the same drawing, open routes and exact
// goal as the inspectable map. It has no buttons and cannot eat a tap.
export function projectMeasurement(canvas,s,signal){
 const map=document.createElement('div');
 map.className='thirdEcho';
 map.inert=true;map.setAttribute('aria-hidden','true');
 canvas.parentNode.append(map);
 const view=mountain(map,{data:window.scenario,visit:s.id,author:false,all:false,progress:new Set(s.trip.flags),selection:'D08',focus:'route'});
 let done=false;
 const clean=()=>{
  if(done)return;done=true;
  view.dispose();map.remove();signal.removeEventListener('abort',clean);
 };
 signal.addEventListener('abort',clean,{once:true});
 return {map,clean}
}
