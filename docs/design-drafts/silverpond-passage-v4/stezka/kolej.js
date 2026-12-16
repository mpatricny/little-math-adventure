import layout from './scenes.json' with {type:'json'};
// The x coordinate refers to the contact point of the near axle, not the
// centre of the cart body. The latter swings sideways on both bends.
import {courtyard as railPose} from '../revize/varianty/koleje/model/jizda.js';
export {railPose};
export const siding=layout.return.cart[0],stop=layout.return.destination[0];
export function cartTrip(mode,t){
 if(mode==='free')return railPose(siding);
 if(mode==='trade'){
   const v=Math.max(0,Math.min(1,t/1.49));
   return railPose(siding+(stop-siding)*v*v*(3-2*v));
 }
 if(mode==='enter'){
   // Ease out of the loading bay. Speed falls with projected depth.
   const run=t<.30?565*t*t:339*(t-.15);
   const p=Math.max(0,run-120);
   return railPose(stop+Math.min(run,120)+p*(.52+.48/(1+p/135)));
 }
 return railPose(stop);
}
export function emptyTrain(s){
 if(!s.pick)return railPose(stop);
 const u=Math.max(0,s.time-s.flash);
 const x=stop-(u<.44?300*u*u:264*(u-.22));
 return x>=-96?railPose(x):null;
}
