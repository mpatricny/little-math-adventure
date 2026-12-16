import {clamp,smooth} from './atelier.js';
import {inspectRound} from './program.js';
import {mark} from './dilna.js';

function hookPreview(r){
 let n=r.otherStart;
 return [{position:n},...r.otherMoves.map(step=>({position:n+=step,step}))];
}
function sample(seq,t){
 const i=Math.min(Math.floor(t),seq.length-1);
 const here=seq[i],to=seq[i+1]||here;
 return {
  pos:smooth(here.position,to.position,t-i),
  z:smooth(Number(!!here.branch),Number(!!to.branch),t-i),
  i,command:here.command
 };
}
function startCrane(s){
 if(s.value.length!==s.r.slots)return s.fail();
 s.run=inspectRound(s.task,s.round,s.value);s.last=s.t;s.frame=-1;s.fx('vuz');
}
export const hooks={
 images:['mech-pas','track','lowerHook','upperHook','leverArm','band','odstavene','lamp'],
 initial:r=>({value:[],run:null,other:hookPreview(r),replay:null,frame:-1,badAt:-1}),
 draw(s,g){
  const r=s.r,t=g.host('hookLane'),a=g.host('program'),b=g.host('commandRack');
  const unit=Math.min(139,937/(r.max-r.min)),X=n=>t.x+(n-r.max/2)*unit;
  g.backdrop('mech-pas',.31);
  const c=g.c,base=t.y;
  if(s.replay==null)s.replay=s.t;
  const elapsed=(s.t-s.replay)/1.07,other=sample(s.other,elapsed);
  const u=s.run?(s.t-s.last)/.85:0;
  const active=sample(s.run?.frames||[{position:r.start}],u);
  const x=X(active.pos),dx=X(other.pos),switchX=X(r.fork);
  // The travelling jaw crosses to the upper guide only at the brass switch.
  for(const height of [base-123,base+122,base+154]){
   g.line([[X(0)-28,height],[X(r.max)+28,height]],'#241717',18);
   g.line([[X(0)-28,height-1],[X(r.max)+28,height-1]],'#9c6a45',11);
   g.line([[X(0)-28,height-5],[X(r.max)+28,height-5]],'#ffd490',3);
  }
  g.line([[switchX,base+122],[switchX,base+154]],'#ffce72',19);
  g.line([[switchX,base+122],[switchX,base+154]],'#614424',7);
  for(let n=r.min;n<=r.max;n++){
   const lit=Math.abs(active.pos-n)<.1;
   g.dot(X(n),base,30,lit?'#196e6b':'#1f1921',n===r.fork?'#ffcf49':'#d99e6e',n===r.fork?6:3);
   g.words(n,X(n),base+1,36);
  }
  g.image('leverArm',switchX,base+181,91,71,{angle:active.z*1.35-.64,glow:11});
  const coupled=s.run?.correct&&active.i===3&&elapsed>2;
  if(coupled){
   const amount=clamp((u-3)*2);
   g.light(x,base,129,'#79efff',.56);
   g.image('upperHook',dx,base-79+43*amount,107,110);
   g.image('lowerHook',x,base+76-43*amount,101,114);
   g.flecks(x,base,(u-3)*.84);
  }else{
   g.image('upperHook',dx,base-79,107,110);
   g.image('lowerHook',x,base+107-active.z*31,101,114);
  }
  const plan=g.host('targets');
  g.plaque(plan.x,plan.y-7,424,65,'#bd8e56','#19141be6');
  g.words(r.otherStart+'    '+r.otherMoves.map(mark).join('     '),plan.x,plan.y-6,37);
  const repeat=g.host('hookReplay');
  g.button('again','Přehrát pohyb',repeat.x,repeat.y,91,91,'↻');
  if(s.pair)g.turn(r.owners[Math.min(2,s.run?active.i:s.value.length)],'mineTurn');
  for(let i=0;i<r.slots;i++){
   const k=s.value[i];
   g.button('slot-'+i,k==null?'Volný krok':'Vyjmout krok',a.x+(i-1)*147,a.y-4,133,91,k==null?'':mark(r.stock[k]),s.badAt===i?'bad':s.run&&active.i===i?'on':'normal')
  }
  for(const [i,n]of r.stock.entries()){
   const xx=b.x+(i-(r.stock.length-1)/2)*145;
   if(s.value.includes(i)){g.dot(xx,b.y,8,'#ceaf76');continue}
   g.button('stone-'+i,n==='switch'?'Přehodit':mark(n),xx,b.y,133,96,mark(n));
  }
  const undo=g.host('takeBack'),ok=g.host('check');
  g.button('undo','Krok zpět',undo.x,undo.y,96,96,'↶');
  g.button('drive','Spojit háky',ok.x,ok.y,111,111,'▶','go');
  if(!s.run)return;
  if(s.frame!==active.i){s.frame=active.i;if(active.command==='switch')s.fx('brzda')}
  if(u<s.run.frames.length+.1)return;
  if(s.run.correct){s.fx('kov');s.nextRound()}
  else {s.badAt=s.run.step;s.fail();s.run=null}
 },
 press(s,id){
  if(s.run)return;
  s.error=false;s.badAt=-1;
  if(id==='again'){s.replay=s.t;s.fx('vuz');return}
  if(id==='undo')s.value.pop();
  if(id==='drive')startCrane(s);
  if(id.startsWith('slot-'))s.value.splice(+id.slice(5),1);
  if(id.startsWith('stone-')&&s.value.length<s.r.slots){
   const n=+id.slice(6);if(!s.value.includes(n))s.value.push(n)
  }
 },
 drag(s,from,to){
  if(s.run||!to.startsWith('slot-'))return;
  const i=+to.slice(5);
  if(from.startsWith('slot-')){
   const k=+from.slice(5);if(k>=s.value.length)return;
   const stone=s.value.splice(k,1)[0];s.value.splice(i,0,stone)
  }else if(from.startsWith('stone-')){
   const stone=+from.slice(6);
   if(s.value.includes(stone))return;
   s.value.splice(i,s.value.length===s.r.slots?1:0,stone)
  }
  s.badAt=-1;s.error=false
 }
};

function seal(g,shape,x,y){
 const c=g.c;c.save();c.translate(x,y);
 g.dot(0,0,32,'#172335','#d89d53',3);
 if(shape==='star')g.words('★',0,1,55,'#ffce4d',2);
 else{
  c.beginPath();c.moveTo(0,-24);c.bezierCurveTo(8,-11,19,-4,17,8);
  c.bezierCurveTo(15,26,-15,26,-17,8);c.bezierCurveTo(-19,-4,-8,-11,0,-24);
  const grad=c.createLinearGradient(-14,-3,13,16);
  grad.addColorStop(0,'#c4f6ff');grad.addColorStop(1,'#23abc9');c.fillStyle=grad;c.fill();
  g.dot(-8,6,3,'#fff');
 }
 c.restore()
}
export const cipher={
 images:['sklad-slitiny','ingot','lamp','opened'],
 initial:()=>({value:[null,null,null,null],active:0,wrong:[],history:[]}),
 draw(s,g){
  const r=s.r,a=g.host('clueBoard'),b=g.host('combination'),k=g.host('keys');
  g.backdrop('sklad-slitiny',.04);
  g.plaque(a.x,a.y,523,209,'#d7984f','#221a13f2');
  for(let i=0;i<2;i++){
   const y=a.y+(i-.5)*95;
   seal(g,r.first,a.x-183,y);g.words('+',a.x-94,y,57);
   seal(g,i?r.second:r.first,a.x-5,y);
   if(s.ex){
    // Leave the same gap between the two strokes on tablets, where
    // Georgia may be replaced by a font with a much smaller equals sign.
    const x=a.x+90;
    for(const dy of [-13,13])for(const [width,colour] of [[13,'#190f0c'],[9,'#ffefc2']]){
     g.line([[x-22,y+dy],[x+22,y+dy]],colour,width);
    }
   }else g.words('=',a.x+90,y+1,79);
   g.words(String(r.sums[i]),a.x+179,y,52,'#ffefc2',5,s.ex?36:0);
  }
  if(s.pair)g.turn(r.ownerId,'mineTurn');
  const count=g.host('orderCount');
  g.plaque(count.x,count.y,149,79);g.words((s.round+1)+' / 4',count.x,count.y,38);
  for(const [i,n]of [r.first,...r.code].entries()){
   const x=b.x+(i-1.5)*149+(i?29:-41),y=b.y+8;
   seal(g,n,x,y-94);
   const v=s.value[i],sel=s.active===i;
   g.button('seal-'+i,i?'Kód '+i:'První značka',x,y,116,116,v===null?'':String(v),s.wrong.includes(i)?'bad':sel?'go':'normal');
   if(sel)g.line([[x-25,y+66],[x+25,y+66]],'#8efbfa',7);
   if(!i)g.line([[x+106,y-118],[x+106,y+54]],'#fbc35a',4);
  }
  for(const [i,n]of r.choices.entries()){
   g.button('digit-'+n,String(n),k.x+(i-(r.choices.length-1)/2)*130,k.y,106,106,String(n))
  }
  const undo=g.host('takeBack'),ok=g.host('check');
  g.button('undo','Krok zpět',undo.x,undo.y,96,96,'↶');
  g.button('try','Otevřít zámek',ok.x,ok.y,110,110,'✓','go')
 },
 press(s,id){
  s.error=false;s.wrong=[];
  if(id.startsWith('seal-'))s.active=+id.slice(5);
  if(id.startsWith('digit-')){
   s.history.push([[...s.value],s.active]);s.value[s.active]=+id.slice(6);s.fx('kov',.08);
   const next=s.value.indexOf(null);s.active=next<0?(s.active+1)%4:next;
  }
  if(id==='undo'&&s.history.length)[s.value,s.active]=s.history.pop();
  if(id==='try'){
   const v=inspectRound(s.task,s.round,s.value);
   if(!v.correct){s.wrong=v.mismatches||[];s.active=s.wrong[0]??0;s.fail();return}
   s.fx('kov');s.nextRound()
  }
 }
};
