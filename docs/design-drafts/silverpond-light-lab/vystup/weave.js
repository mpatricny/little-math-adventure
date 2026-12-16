import {network as gateNetwork,answerWeb} from '../../silverpond-passage-v4/ulohy/vrata.js';
export {locks,saveWeb,gateLearners,helpWeb,eraseWebAnswer} from '../../silverpond-passage-v4/ulohy/vrata.js';
import layout from './scenes.json';

const host=id=>layout.elements.find(a=>a.id===id);
export function network(...args){
 const web=gateNetwork(...args);
 web.focus=nextSlot(web);
 return web;
}
function nextSlot(w){
 const step=w.steps.find(v=>w.answers[v.target]==null);
 if(step)return step.target;
 const bad=w.bad.map(i=>w.p.template.edges[i]);
 return w.steps.find(({target})=>bad.some(e=>touches(e,target)))?.target||w.focus||w.p.unknowns[0];
}
export const touches=(e,k)=>k==='n:'+e.from||k==='n:'+e.to||k==='r:'+e.rule;
export function inscribe(w,i){
 if(!w.options.includes(w.options[i])||!w.p.unknowns.includes(w.focus))return;
 const result=answerWeb(w,w.options[i]);if(!result)return;
 w.bad=result.complete?result.badEdges:[];
 if(!result.correct)w.focus=nextSlot(w);
 return result;
}
// All geometry, including the drop radius, is shared by the hit test and the painted relief.
export function sockets(w){
 const b=host('web'),l=host('legend'),{nodes,rules}=w.p.template;
 const xy=(axis,v)=>{
  const values=nodes.map(n=>n[axis]),min=Math.min(...values),max=Math.max(...values);
  return b[axis]+((v-min)/(max-min)-.5)*b[axis==='x'?'width':'height'];
 };
 const spots={};
 for(const n of nodes)spots['n:'+n.id]=[xy('x',n.x),xy('y',n.y)];
 for(const [i,r] of rules.entries())spots['r:'+r.id]=[l.x+(i-(rules.length-1)/2)*l.width/rules.length+51,l.y];
 return spots;
}
export function tiles(w){
 const t=host('stones'),n=w.options.length,dx=Math.min(t.width/n,92);
 return w.options.map((_,i)=>[t.x+dx*(i-(n-1)/2),t.y]);
}
export function dropKey(w,x,y,pad=0){
 const points=sockets(w);
 return w.p.unknowns.find(k=>Math.hypot(x-points[k][0],y-points[k][1])<=39+Math.min(pad,24));
}
export function webTarget(w,x,y,tolerance){
 const key=dropKey(w,x,y,18*(tolerance-1));
 if(key)return key;
 const i=tiles(w).findIndex(([a,b])=>Math.abs(a-x)<35&&Math.abs(b-y)<38*tolerance);
 return i<0?null:'n'+i;
}
