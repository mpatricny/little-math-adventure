import {clamp,step,mix} from '../odpluti/voyage.js';
import {charge} from './rytiny.js';
import {along,count,procession} from './dvojice.js';

// Selection is per tab, before enter() builds the single path used by
// walking, the pointer and the queue. It never writes to the playthrough.
export function chooseAscent(room,art,query){
 if(!room?.steps||!art)return;
 const {old}=room.steps;
 if(new URLSearchParams(query).get('pruh')==='stary'||!art.t1triRock){
  room.trail.splice(old.from,room.trail.length,...old.tail);
  const exit=room.zones.find(z=>z.id==='exit');
  [exit.x,exit.y]=old.exit;
  room.lights=old.lights;
  delete room.steps;
  delete room.bends;
  for(const key of Object.keys(art))if(key.startsWith('t1tri'))delete art[key];
 }else{
  // Use the ordinary renderer, with one active environment normal/depth
  // pair. Do not retain both variants in the decoded room cache.
  art.t1n=art.t1triN;art.t1z=art.t1triZ;
  delete art.t1triN;delete art.t1triZ;
  // The retired freestanding surround and its normal would occupy another
  // 3 MiB. The close-up has its own independent painting.
  delete art.arch;delete art['arch-n'];
 }
}

const age=s=>s.t*(s.reduced?3:1);
export const returning=s=>s.room.steps&&s.phase==='gear'&&s.round===2;
export const wideGate=s=>s.room.steps&&(s.phase==='lift'||returning(s)&&age(s)>=.72);
export const rise=s=>s.phase==='lift'&&s.previewProgress&&s.room.steps?step(age(s),.03,.86):s.angle;

// All of B's cuts share one scale and the same centre. The reference is
// fractionally wider than 16:9, so trim less than a pixel at either side.
export function fitSteps(s,W,H){
 const p=s.room.steps,[w,h]=p.size,k=H/h;
 const rect=([x,y,width,height])=>({x:(W-w*k)*.5+x*k,y:y*k,w:width*k,h:height*k});
 return {rock:rect(p.rock),door:rect(p.door),path:rect(p.path),front:rect(p.front)};
}

export function paintSteps(s,draw,show,bounds,door,screen){
 const b=bounds.door,amount=s.view===4?0:rise(s);
 if(show('portal')){
  // Reuse the actual corridor seen behind the leaf in the approved detail.
  // Its vanishing point, floor and joint at the sill move as one.
  const scale=door.width*s.room.steps.corridor/b.w;
  const w=b.w*scale,h=b.h*scale;
  draw({...b,im:'doorway',uv:[.5+(door.x-screen.x-w/2)/screen.width,.5+(door.y-screen.y-h)/screen.height,w/screen.width,h/screen.height]});
  if(amount<1){
   const crop={...b,h:b.h*(1-amount),uv:[0,amount,1,1-amount]};
   draw({...crop,im:'t1triSlab'});
   if(s.view===0)for(let i=0;i<3;i++){
    const alpha=charge(s,i);
    if(alpha>0)draw({...crop,im:'t1triInlay'+i,kind:7,alpha});
   }
  }
 }
 // The genuine rock edge is in front of the upper groove and the plate,
 // including on the very first and last animation frames.
 if(show('ridge'))draw({...bounds.rock,im:'t1triRock'});
 if(show('path'))draw({...bounds.path,im:'t1triPath'});
}

// Travel all the way through the doorway. Each foot and paw follows the
// same steps at its own place in the queue, then recedes into the corridor.
// The elapsed clock here only stages the exit. It cannot change a save.
export function stairParty(s,t){
 const m=s.room.steps,path=s.path;
 if(!m)return procession(s,t);
 const crossing=s.phase==='lift'||s.phase==='summit';
 let at=s.p;
 if(crossing){
  const end=along(s,path.end,(count(s)-1)*path.lag);
  const duration=Math.min(s.looks?2.40:2.31,end-at);
  at=duration>0&&s.phase==='lift'?mix(at,end,clamp((t-.05)/duration)):end;
 }
 const foot=path.points[m.turn][1],sill=path.points[m.sill][1],dark=path.points.at(-1)[1];
 return procession(crossing?{...s,p:at}:s,t).map(member=>{
  const y=member.y-3*member.k;
  const climb=y<=foot&&(crossing||s.phase==='walk');
  const alpha=step(y,dark,sill-3);
  return {...member,alpha:alpha<1/255?0:alpha,climb};
 });
}
