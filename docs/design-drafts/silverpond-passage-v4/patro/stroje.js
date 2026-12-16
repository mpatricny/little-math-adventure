import {pointAt,sampleBrake,showOnce} from './ukazka.js';
import {clamp,ease,mix,smooth} from './atelier.js';
import {stopAfter,inspect as inspectBrake} from '../ulohy/brzda.js';
import {inspectRound} from '../ulohy/index.js';

export const brake={
 images:['strojovna-vrstva','drum','pad','pin','thread','handle','kolo-drzi','kos-prazdny'],
 initial:()=>({value:{left:0,right:0},lockTime:null,previous:0,turn:null}),
 draw(s,g){
  const {turn,lockTime}=s;
  const practice=showOnce(s,3.55);
  // One tooth takes the example jaw to contact and back again. Neither
  // the direction nor the values come from the child's first puzzle.
  const r=practice<0?s.r:sampleBrake,example=practice<0?null:'left';
  const adding=practice>=.86&&practice<2.77;
  const v=example?{left:adding?1:0,right:0}:s.value;
  const fixed=lockTime!=null,phase=fixed?g.t-lockTime:0;
  const {x,y,width:w}=g.host('wheel');
  const current=inspectBrake(r,v);
  g.backdrop('strojovna-vrstva',.14);
  g.light(x,y,293,fixed?'#ffd146':'#4197c5',.25);
  g.image('drum',x,y,w,w,{angle:(fixed?lockTime:g.t)*.61});
  for(const [side,sign] of [['left',-1],['right',1]]){
   const a=g.host(side),{start,target}=r[side];
   const state=current[side].state;
   const now=example===side&&!s.reduced?smooth(0,1,(practice-.86)/.32)-smooth(0,1,(practice-2.77)/.32):turn===side?smooth(s.previous,v[side],(g.t-s.last)/.24):v[side];
   const gap=target-start-now,stop=x+sign*158,step=22;
   const edge=stop+sign*Math.max(gap,0)*step,px=edge+sign*38;
   const jam=state==='blocked',ok=state==='touch';
   const color=jam?'#ff8b6a':ok?'#8effd0':'#ffdf97';
   const c=g.c;
   c.save();c.beginPath();c.rect(Math.min(edge,a.x+sign*147),y-38,Math.abs(a.x+sign*147-edge),76);c.clip();
   for(let j=0;j<3;j++)g.image('thread',a.x+sign*(100-j*200-now*22),y,219,57);
   c.restore();
   g.image('pad',px+(jam?Math.sin(40*g.t)*1.6:0),y,100,217,{flip:-sign});
   if(ok||jam)g.light(stop,y,84,color,.88);
   // One illuminated tooth per remaining turn. The rack contracts in the direction of rotation.
   for(let n=0;n<Math.max(0,Math.floor(gap+.05));n++){
    const u=stop+sign*(n+.65)*step;
    g.line([[u,y-39],[u,y-12]],'#4e2c14',11);g.line([[u,y-38],[u,y-14]],'#ffe0a2',7);
   }
   const dial=a.x+sign*125;
   g.image('handle',dial,y,140,140,{angle:sign*now*.94});
   g.button('plus-'+side,'Otočit '+(sign<0?'vlevo':'vpravo'),dial,y,137,137);
   g.plaque(a.x,120,278,86,ok?'#85ffdf':'#cc9a56');
   g.words(start+' + '+v[side],a.x-50,124,44,color);
   g.words('→',a.x+34,124,36);g.words(target,a.x+91,124,46,'#fff2bb');
   if(!fixed){
    g.button('remove-'+side,'O zub zpět',a.x-87,538,99,99,'−',s.error&&jam?'go':'normal');
    g.words(v[side],a.x,539,49,color);
    g.button('plus2-'+side,'Přidat zub',a.x+87,538,99,99,'+',s.error&&state==='gap'?'go':'normal');
    if(example===side){
     pointAt(s,g,a.x+87,538,practice,.86);
     pointAt(s,g,a.x-87,538,practice,2.77);
    }
    if(s.error&&state!=='touch'){
     g.words('↓',a.x+(jam?-87:87),444+Math.sin(g.t*7)*6,56,color);
    }
   }
  }
  const pin=g.host('pin'),py=smooth(pin.y,y,phase/.47);
  g.light(x,py,115,'#ffc038',current.correct?.8:.32);
  if(!example&&current.correct&&!fixed&&!s.pinSpoken){s.pinSpoken=true;s.speak?.('pin')}
  g.image('pin',x,py,119,fixed?127:154,{glow:current.correct?14:0});
  if(!fixed)g.button('lock','Zasunout pojistku',x,py,154,166);
  if(fixed)g.flecks(x,y,phase-.31,true);
  const a=g.host('targets');
  for(let i=0;i<4;i++)g.dot(a.x+(i-1.5)*39,a.y,12,i<s.round+Number(fixed)?'#64ead4':i===s.round?'#ffdc6b':'#251819','#f1be76',3);
  if(phase>1.55)s.nextRound();
 },
 press(s,id){
  if(s.lockTime!=null)return;
  if(id==='lock'){
   const fits=inspectRound(s.task,s.round,s.value).correct;
   s.attempt?.(fits);
   if(!fits)return s.fail();
   s.lockTime=s.t;s.fx('brzda');return;
  }
  const [cmd,side]=id.split('-');
  if(!['left','right'].includes(side))return;
  const limit=stopAfter(s.r[side],s.task.profile);
  const next=clamp(s.value[side]+(cmd==='remove'?-1:1),0,limit);
  if(s.value[side]===next){
   if(next===limit)s.fail();
   return
  }
  s.previous=s.value[side];s.turn=side;s.value[side]=next;
  s.last=s.t;s.error=false;s.fx('kov',.08)
 }
};

export {balance} from './sachta.js';
