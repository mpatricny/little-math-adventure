// Same scene, terrain and actions as the review room. Keep the outer address
// at the city gate, even for tablets that reached it with yesterday's shell.
import {liveRoom} from '../patro/prohlidka.js';
import {main,branches} from '../scenar/plan.js';
import {enterTown,tripHost} from '../pribeh/zaznam.js';
import {recoverTrip} from '../patro/pruchod.js';
import {townInventory} from './vybava.js';

const host=tripHost(),{events}=window.scenario;
const visits=new Set([...main.slice(main.indexOf('K00'),main.indexOf('M00')+1),...branches.K01]);
const allowed=id=>visits.has(id);
const slot='ochoz.pruchod.1';
const modal=document.querySelector('#modal');
let close;
function mount(title,html,style){
 modal.className=style;
 document.querySelector('#content').innerHTML=html;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
function show(id){
 close?.();
 close=liveRoom(events[id],mount,()=>{},()=>show(id));
}
function resume(){
 const value=host.progress.getItem(slot);
 if(value)try{
  const {visit}=JSON.parse(value);
  if(allowed(visit)&&recoverTrip(value,visit,events))return visit;
 }catch{}
 return 'K00';
}
if(host?.expedition){
 const {expedition,progress,study}=host;
 const {inventory,openBoard}=townInventory(expedition,progress);
 const town={inventory,allows:allowed,finished:()=>progress.getItem('vytah.jizda')==='1',
  go(id){if(allowed(id))queueMicrotask(()=>show(id))}};
 const timer=study&&{...study,hold:study.hold??((_,pause)=>study.wait(pause)),skip(){},reset(){},ritual:study.ritual??(()=>{})};
 enterTown({...host,town,study:timer,expedition:{...expedition,town:true,openBoard},
  finish(){progress.setItem('vytah.jizda','1');host.finish()}});
 modal.addEventListener('cancel',e=>e.preventDefault());
 show(resume());
}
