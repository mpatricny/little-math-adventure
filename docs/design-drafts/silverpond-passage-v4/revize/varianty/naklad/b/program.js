import {where} from './trat.js';

// The crossing has no dead end. The numbers are rail marks, the arrows
// distances. A lever beyond the blade selects the return rail to Brum.
// The calibration may extend past the gold marker on either side. The
// inspector tests each wheel step, never a prescribed list of commands.
const S='switch',T='take',P='put';
const cart=(start,fork,lever,dock,stock,max=lever,upperMin=dock)=>
 ({kind:'cart',start,fork,lever,dock,stock,
   max,upperMin,min:Math.min(start,upperMin)});
const hook=(start,pickup,dock,stock,min,max)=>
 ({kind:'hook',start,pickup,dock,stock,min,max});
const routes={
 // One move to each landmark. The spare stones require the child to
 // distinguish a distance from the number on the destination plate.
 5:[
  cart(1,3,5,2,[ 2,-3, 4,S,-4, 3]),
  hook(1,4,0,[-3, 3,P, 4,-2,T,-4],0,5),
  cart(0,4,5,3,[-1, 5,-2, 4,S, 3]),
  cart(2,4,5,0,[-2,S,-5, 1, 3, 4])
 ],
 8:[
  cart(2,6,8,3,[-2, 6, 1,-6,S, 4,-5]),
  hook(1,5,0,[T,-4,-3, 5,P,-5, 4, 1],0,6),
  cart(1,6,8,2,[ 6,-5, 2,S,-7,-6, 7]),
  cart(3,6,8,1,[ 6,-7,S, 2, 5, 4,-3])
 ],
 // Overshoot one mark and correct, first at the lever, then at the dock.
 10:[
  cart(3,7,9,2,[ 5,-7,-3,S, 7, 8,-1],10),
  hook(0,6,1,[-4,T, 8, 7,-5,P,-1,-3],0,8),
  cart(1,7,10,4,[-4, 8, 2, 1,S, 9,-7],10,3),
  cart(2,6,7,1,[ 3,-6, 6,-7,-1,S,-5],8)
 ],
 12:[
  cart(3,8,10,2,[5, -8, 4, S, 8, -3, 2, 6],12),
  hook(4,10,5,[4, 2, -3, T, 5, P, -5, 7],4,12),
  cart(2,9,11,4,[S, 8, 1, 7, 10, -7, -2, 4],12,3),
  cart(3,8,10,2,[7, 1, S, -7, 9, -9, 6, 8],11)
 ],
 15:[
  cart(4,11,13,4,[2, 7, 10, -9, 6, 3, S, -8],15,3),
  hook(8,13,7,[5, T, 3, 1, -7, P, 9, 4, -8],6,15),
  cart(2,11,13,5,[9, 7, S, 2, 4, 12, -3, -8],15,4),
  cart(4,12,14,7,[2, 7, 8, S, -3, 11, -7, 6],15)
 ],
 // Above ten, allow several different ways to combine distances. A
 // short solution is always available, and overshooting stays legal.
 20:[
  cart(7,16,19,10,[3, 13, 11, 9, -4, S, -9, 5],20),
  hook(11,17,11,[4, 2, 7, -6, P, T, -5, 1, 9],10,20),
  cart(4,16,18,8,[6, 15, -12, 4, -10, 13, 11, -3, S],20,7),
  cart(5,15,17,7,[12, 1, 10, 8, -11, -6, S, 3, 9],20)
 ]
};
const bands=Object.keys(routes).map(Number);
export const bandFor=limit=>limit>0?(bands.findLast(n=>n<=limit)??5):10;
export function stages({pair,limits}){
 const [a,b]=limits.map(bandFor);
 const shared=pair?Math.min(a,b??a):a;
 const pick=(slot,limit)=>{
  const row=routes[limit][slot];
  const job={...row,stock:[...row.stock],id:['celisti','jerab','prvni','druha'][slot],
   ride:Math.max(0,slot-1),band:bands.indexOf(limit),limit};
  if(job.kind==='cart')job.passenger=job.ride-1;
  return job;
 };
 const jobs=[pick(0,shared),pick(1,shared),pick(2,a)];
 if(pair)jobs.push(pick(3,b??a));
 return jobs;
}
export function initial(job){
 return {at:job.start,upper:false,switched:false,cargo:job.passenger>=0?'passenger':'cart'};
}
export function complete(job,state){
 return job.kind==='hook'?state.cargo==='stand':state.upper&&state.at===job.dock;
}
export function inspect(job,program){
 let state=initial(job);
 const used=new Set(),events=[];
 const result=(reason,slot)=>({events,state,slot,reason,correct:!reason&&complete(job,state)});
 const emit=(kind,slot,newValues,progress=1,total=1)=>{
  const before=state;
  state={...state,...newValues};
  events.push({kind,slot,before,after:state,progress,total});
 };
 if(!Array.isArray(program)||program.length>job.stock.length)return result('stock',0);
 for(const [slot,index] of program.entries()){
  if(index===null)continue;
  if(!Number.isInteger(index)||index<0||index>=job.stock.length||used.has(index))return result('stock',slot);
  used.add(index);
  const card=job.stock[index];
  if(state.cargo==='stand')return result('delivered',slot);
  if(card==='switch'){
   if(state.at!==job.lever||state.switched)return result('lever',slot);
   emit(card,slot,{switched:true});
  }else if(card==='take'){
   if(state.at!==job.pickup||state.cargo!=='cart')return result('pickup',slot);
   emit(card,slot,{cargo:'hook'});
  }else if(card==='put'){
   if(state.cargo!=='hook')return result('pickup',slot);
   if(state.at!==job.dock)return result('stand',slot);
   emit(card,slot,{cargo:'stand'});
  }else{
   const dir=Math.sign(card);
   for(let p=1;p<=Math.abs(card);p++){
    const at=state.at+dir;
    const upper=job.kind==='cart'&&state.switched&&at<job.fork;
    if(at>job.max||at<(job.kind==='hook'?job.min:upper?job.upperMin:job.start))return result('range',slot);
    emit('move',slot,{at,upper},p,Math.abs(card));
   }
  }
 }
 if(!complete(job,state))return result(job.kind==='hook'?state.cargo==='hook'?'stand':'pickup':state.switched?'dock':'lever',program.indexOf(null));
 return result(null,-1);
}

// Preview animations consume the same trace as validation. Partial attempts
// end on the last reachable mark without awarding a delivery.
export function duration(event,less=false){
 if(less)return event.kind==='move'?.095:.35;
 return event.kind==='move'?(event.seconds??.43):event.kind==='switch'?.66:1.55;
}
// Ease into and out of a whole command. A sixteen-step stone passes the
// intermediate marks without braking to a standstill sixteen times.
export function progress(event,f){
 if(event?.kind!=='move'||event.total===1)return f*f*(3-2*f);
 if(event.progress===1)return f*f*(2-f);
 if(event.progress===event.total)return 1-(1-f)*(1-f)*(1+f);
 return f;
}
export function replay(job,program,step=false){
 const trace=inspect(job,program);
 for(const event of trace.events)if(event.kind==='move'){
  const distance=Math.abs(where(job,event.after)-where(job,event.before));
  const end=event.progress===event.total||event.progress===1;
  event.seconds=Math.max(.105,distance/(388+event.total*32))+(end?.075:0);
 }
 return {trace,mode:'play',step,index:0,time:0,state:initial(job)};
}
export function advance(run,seconds,less=false){
 if(run.mode!=='play')return;
 const event=run.trace.events[run.index];
 if(!event){
  run.mode=run.trace.correct?'won':'error';
  return run.mode;
 }
 run.time+=seconds;
 if(run.time<duration(event,less))return;
 run.time-=duration(event,less);run.state=event.after;run.index++;
 const next=run.trace.events[run.index];
 if(next&&next.slot!==event.slot&&run.step){run.mode='pause';run.time=0}
 return event.kind;
}
export function stageContext(job,step){
 return job.kind==='hook'?(step.cargo==='cart'?'Uchopení čelistí':'Předání Brumovi'):
  job.ride===0?'Čelisti ve vozíku':job.ride===1?'První dvojice':'Druhá dvojice';
}
