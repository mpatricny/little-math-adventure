import {pointAt,samplePlates,showOnce} from './ukazka.js';
import {clamp,mix,ease,smooth} from './atelier.js';
import {inspectRound} from './program.js';

function hand(g,x,y,w,key,amount,lit,wrong,extra=0){
 const over=g.hover===key;
 const cy=y+(g.down===key?3:over?-3:0);
 if(wrong||lit)g.light(x,cy,w*.85,wrong?'#ff6339':'#ffd877',.75);
 g.image('tile',x,cy,w,w,{glow:over||lit?10:0});
 if(amount!=null){
  if(extra)g.pips(amount,x,cy-10,w*.084,'#ffd974');
  else g.pips(amount,x,cy,w*.103);
 }
 if(wrong){g.line([[x-w*.35,cy+w*.36],[x+w*.35,cy+w*.36]],'#ff795b',7);g.words('×',x+w*.31,cy-w*.32,34,'#ff8360',4)}
 if(extra)g.words('+'+extra,x,cy+w*.245,w*.266,'#83ecff',3);
}
// The die has a single hinge. The left impression can be inspected from either
// side. Turning the die does not spend a strike or fill the child's blank.
const firstLesson=7.95;
function compareFields(s,g,a,b,t){
 const x=s.reduced?(t<1.53?a.x:b.x):mix(a.x,b.x,smooth(0,1,(t-1.16)/.95));
 if(t>=0&&t<=3.3)pointAt(s,g,x,b.y,clamp(t/3.3)*.52,.38);
}
const turnControls=['mould','turn'];
function toggle(s){
 const p=turnProgress(s);
 s.turned=!s.turned;if(s.error)s.errorAt=s.t;s.flipAt=s.t;s.flipFrom=p;s.fx('kov',.09);
}
function turnProgress(s){
 return smooth(s.flipFrom,Number(s.turned),s.reduced?1:(s.t-s.flipAt)/.58);
}
const forgeShots={
 'K01-spojky':[['zlom','Prasklá kolej'],['sablona','Plánek od Bruma'],['kolo-prazdne','Brzda bez pojistky']],
 K01:[['newPick','Nová hlavice'],['dul-zasypan','Zavalená trať']],
 M05:[['dlane-forma','Forma od strážce'],['struska','Zatvrdlá struska']]
};
function order(s,g){
 const o=g.host('order');
 const shots=s.id==='K01'?[]:forgeShots[s.id];
 shots.forEach(([key,name],i)=>{
  const x=o.x+(i-(shots.length-1)/2)*(o.width+38),active=g.hover==='order-'+i;
  const y=o.y+(active?-4:0);
  g.plaque(x,y,o.width+12,o.height+12,active?'#ffe091':'#b77a43','#28190fea',9);
  g.image(key,x,y,o.width,o.height);
  g.button('order-'+i,name,x,o.y,o.width+12,o.height+12);
  if(i)g.words(s.id==='K01-spojky'?(i===1?'←':'→'):'→',x-(o.width+38)/2,y,30,'#ffde87',3);
 });
 if(s.pair)g.turn(s.r.ownerId||(s.id==='K01-spojky'?'B':'A'),'mineTurn');
 if(s.task.rounds.length>1){
  const at=g.host('orderCount');
  g.words((s.round+1)+' / '+s.task.rounds.length,at.x,at.y,44);
 }
}
export const stamp={
 images:['kovarna-vrstva','scarab','mallet','dily','newPick','dul-zasypan','zlom','sablona','kolo-prazdne','dlane-forma','struska'],
 initial:r=>({value:r.active.map(()=>0),working:false,wrong:[],changed:null,history:[],turned:false,flipAt:-10,flipFrom:0,closeup:null}),
 draw(s,g){
  const first=s.id==='K01'&&s.round===0;
  const practice=showOnce(s,first?firstLesson:5.08);
  const demo=practice>=0,lesson=first&&demo;
  // A replay never borrows marks, mistakes, orientation or undo history
  // from the real workpiece. Even a partly filled plate survives reloading.
  const strike=lesson?5.89:2.42,showUntil=lesson?firstLesson:3.93;
  const compare=lesson&&practice>=2.06,settled=lesson&&practice>6.56;
  const firstMiss=first&&!demo&&s.turned&&s.wrong.length?s.wrong[0]:-1;
  const r=practice<0?s.r:samplePlates[s.r.turn],base=g.host('forgeBoard'),a=g.host('sourceMould'),b=g.host('targetMould'),size=[,,,112,99][r.cols]||129;
  const mirror=r.turn==='mirror';
  const rotate=practice<0?turnProgress(s):lesson?(s.reduced?Number(practice>.7):smooth(0,1,(practice-.7)/.63)):s.reduced?Number(practice>.7&&practice<4.44)
    :smooth(0,1,(practice-.7)/.63)-smooth(0,1,(practice-4.39)/.59);
  const p=rotate,w=size*r.cols+41,h=size*r.rows+42;
  // Both independent examples are missing the same single corner.
  const mark=practice<0?-1:0;
  const ghost=practice>strike&&practice<showUntil;
  const showTurn=practice<0?s.turned:rotate>.54;
  let touch;
  g.backdrop('kovarna-vrstva',.14);
  g.light(152,254,178,'#ff630c',.48);
  if(s.closeup!=null){
   const key=forgeShots[s.id][s.closeup][0];
   if(key==='newPick'){
    g.backdrop('kovarna-vrstva',.34);const at=g.host('reveal');g.light(at.x,at.y,235,'#ffb02c',.48);g.image(key,at.x,at.y,310,340,{glow:20});
   }else g.backdrop(key,.05);
   const at=g.host('go');
   g.button('back','Zpět k raznici',at.x,at.y,101,101,'↶','go');
   return;
  }
  order(s,g);
  const c=g.c,raised=['mould','turn'].includes(g.hover);
  for(const [j,obj] of [a,b].entries()){
   const source=!j;
   c.save();
   if(source){
    c.translate(obj.x,obj.y);
    // Keep the pivot fixed while showing the thickness of the brass edge.
    if(mirror){
     const ox=Math.cos(Math.PI*p);
     const z=Math.sin(Math.PI*p);
     if(z>.01)g.plaque(0,0,Math.abs(ox)*w+z*28,h+2,'#d49150','#794122',9);
     c.scale(ox||.00001,1);
    }else c.rotate(p*Math.PI*.5);
    c.translate(-obj.x,-obj.y);
   }
   g.plaque(obj.x,obj.y,w,h,j?'#f7bc70':raised||showTurn?'#88efe1':'#c48c52','#28190fea',19);
   for(let i=0;i<r.stamp.length;i++){
    const x=obj.x+(i%r.cols-(r.cols-1)/2)*size,y=obj.y+(Math.floor(i/r.cols)-(r.rows-1)/2)*size;
    const k=r.active.indexOf(i),name='strike-'+k,active=k>=0&&j===1;
    const example=active&&mark===k;
    if(example)touch={x,y};
    const move=example&&ghost&&!s.reduced?clamp((practice-strike)*2.65):!demo&&active&&s.changed===k?clamp((s.t-s.last)*4):1;
    const value=active?(demo?Number(example&&ghost&&!settled):s.value[k]):0;
    const baseCount=j?r.stock[i]+Number(example&&settled):r.stamp[i];
    // In the turned plate the bottom left cell is now the top left.
    const dest=source?(i%r.cols)*r.rows+r.rows-1-Math.floor(i/r.cols):i;
    const pair=compare&&dest===0&&(source||practice>=3.65)||firstMiss>=0&&firstMiss===dest;
    hand(g,x,y,size-6,active?name:'fixed',baseCount,value>0||pair,!demo&&s.wrong.includes(i)&&j,value);
    if(pair)g.light(x,y,size*.71,'#ffde81',s.reduced?.44:.42+.16*Math.sin(s.t*5));
    if(active)g.button(name,'Počet úderů '+(i+1),x,y,size-1,size-1);
    if(j&&!active)g.dot(x+size*.33,y+size*.33,8,'#94d3b3','#77683a');
    if(move<1){g.image('mallet',x+27,y-30,122,122,{angle:-.55*Math.cos(Math.PI*move)});g.flecks(x,y,move)}
   }
   c.restore();
   const q=j?1:p;
   const bx=obj.x+(mirror?1-2*q:-1+q)*(w/2-27);
   const by=obj.y-h/2-28;
   if(s.id==='M05'){
    g.light(bx,by,54,'#ffc347',.38);g.words('★',bx,by,64,'#ffd44b',6);
   }else g.image('scarab',bx,by,83,83,{angle:mirror?(1-2*q)*.45:Math.PI+q*Math.PI/2,glow:source&&(raised||showTurn)?13:0});
   if(!source&&first&&!demo){
    // Use the existing second scarab. It cannot consume a strike.
    const at=s.error?s.errorAt:s.helpOrigin??(s.helpOrigin=s.t);
    const dt=(s.t-at)%12;
    if(g.hover==='again'||s.error||dt<2.8)g.light(bx,by,72,'#ffd57d',.5);
    g.button('again','Ukázat postup',bx,by,101,96);
    if(!s.history.length&&!s.turned&&!s.error&&dt<2.8)pointAt(s,g,bx,by,dt,1.52);
    if(s.error)pointAt(s,g,bx,by,dt,4.92);
   }
   if(source)g.button('mould',s.turned?'Vrátit raznici':mirror?'Překlopit raznici':'Otočit raznici',obj.x,obj.y-33,w+32,h+80);
  }
  const glyph=mirror?'⇄':showTurn?'↶':'↻';
  g.button('turn',s.turned?'Vrátit zpět':mirror?'Překlopit':'Otočit doprava',base.x,base.y-9,108,108,glyph,showTurn?'good':'go');
  if(showTurn)g.words('✓',base.x,base.y+78,50,'#71ffe6');
  const redo=g.host('takeBack'),ok=g.host('check');
  g.button('undo','Zpět',redo.x,redo.y,96,96,'↶');
  g.button('try','Kovat',ok.x,ok.y,111,111,'@mallet','go');
  if(practice>=0){
   pointAt(s,g,base.x,base.y-9,practice,.7);
   if(lesson&&touch){
    compareFields(s,g,{x:a.x+touch.x-b.x},touch,practice-2.1);
   }
   if(touch)pointAt(s,g,touch.x,touch.y,practice,strike);
   if(!lesson)pointAt(s,g,redo.x,redo.y,practice,3.93);
  }else if(first&&s.error){
   const t=(s.t-s.errorAt)%12;
   if(!s.turned)pointAt(s,g,base.x,base.y-9,t,1.05);
   else if(firstMiss>=0){
    const dx=(firstMiss%r.cols-(r.cols-1)/2)*size;
    const dy=(Math.floor(firstMiss/r.cols)-(r.rows-1)/2)*size;
    compareFields(s,g,{x:a.x+dx},{x:b.x+dx,y:b.y+dy},t-.35);
   }
  }
 },
 drag(s,from){if(turnControls.includes(from))toggle(s)},
 press(s,id){
  if(id==='again'&&s.id==='K01'&&!s.round){
   s.replayAt=s.t;s.demonstrated=false;s.helpOrigin=s.t+firstLesson;
   s.explainStamp?.();return;
  }
  if(id.startsWith('order-')){s.closeup=Number(id.slice(6));return}
  if(id==='back'){s.closeup=null;return}
  if(turnControls.includes(id)){toggle(s);return}
  s.wrong=[];s.error=false;
  if(id.startsWith('strike-')){
   const i=+id.split('-')[1];s.history.push([...s.value]);s.changed=i;
   s.value[i]=(s.value[i]+1)%5;s.last=s.t;s.fx('kov',.15);
  }else if(id==='undo'){if(s.history.length)s.value=s.history.pop();s.changed=null}
  else if(id==='try'){
   const test=inspectRound(s.task,s.round,s.value);
   s.attempt?.(test.correct);
   if(!test.correct){s.wrong=test.mismatches||[];s.fail();return}
   s.fx('kov');s.nextRound()
  }
 }
};

const offset=i=>[i%3-1,Math.floor(i/3)-.5];
function plan(g,p,x,y,w,active,done,error,diff){
 g.plaque(x,y,3*w+17,2*w+17,error?'#fa8865':done?'#5ad7c0':active?'#ffda78':'#997347',active?'#482e21fa':'#141c27ef',12);
 p.forEach((value,i)=>{
  const [col,row]=offset(i),u=x+col*w,v=y+row*w;
  const miss=error&&value!=null&&value!==diff[i];
  g.plaque(u,v,w-5,w-5,miss?'#ff8b76':'#71502e',miss?'#76332c':value==null?'#253848':'#152432',5);
  g.pips(value,u,v,w*.136);
 });
 if(done)g.words('✓',x+1.48*w,y-w,34,'#7effce');
}
export const blocks={
 images:['lavka-cela','lavka-usi','lavka-mezera','lavka-hotova','cube','bat','pad','crew'],
 initial:r=>({value:[],grid:r.start.slice(),selected:-1,flight:null,view:false,wrong:false}),
 draw(s,g){
  const b=g.host('bridge'),a=g.host('plans'),step=s.value.length,plans=s.r.plans;
  g.backdrop('lavka-mezera',.1);
  const span=Math.min(249,1150/plans.length);
  for(const [i,p]of plans.entries()){
   const x=a.x+(i-(plans.length-1)/2)*span;
   if(i>0)g.words('→',x-span/2,a.y,35,'#ffd474');
   plan(g,p,x,a.y,53,i===step+1,i<=step,s.wrong&&i===step+1,s.grid);
  }
  const pos=(i,num)=>{
   const [col,row]=offset(i);return [b.x+col*159,b.y+row*173+55-(s.view?0:num*30)];
  };
  const time=s.flight?clamp((s.t-s.last)/.5):1;
  for(const [i,count] of s.grid.entries()){
   const [x,y]=pos(i,0),high=s.selected===i;
   const target=s.selected>=0&&!high;
   g.image('tile',x,y,155,155,{glow:high?24:target?7:0});
   if(high||target)g.light(x,y,90,high?'#ffcd57':'#7bebef',.5);
   const top=s.flight?.to===i&&time<1?count-1:count;
   if(s.view)g.pips(top,x,y,17,high?'#ffc243':'#ffefcc');
   else for(let j=1;j<=top;j++){
    const [xx,yy]=pos(i,j);
    g.image('cube',xx,yy,119,119,{glow:j===top&&high?20:0});
    if(j===top)g.pips(top,xx,yy-21,8.5,high?'#ffcd37':'#fffbdd');
   }
   const n=s.view?0:Math.min(53,top*23);
   const name='cell-'+i;
   g.button(name,'Sloupec '+(i+1)+' · '+count,x,y-n,150,152+n*.48);
   if(s.wrong&&s.flight&&i===s.flight.to){g.light(x,y-n,92,'#ff5539',.48);g.words('↶',x,y-58-n,53,'#ff9461')}
   if(high)g.words('▼',x,y-83-n,31,'#ffca44');
  }
  if(s.flight&&time<1){
   const {from,to}=s.flight,p=pos(from,s.grid[from]+1),q=pos(to,s.grid[to]);
   g.image('cube',smooth(p[0],q[0],time),smooth(p[1],q[1],time)-Math.sin(Math.PI*time)*91,113,113,{glow:14});
  }
  if(s.wrong){g.words('↶',b.x,654,63,'#ffab89');if(s.t-s.last>1.18){s.wrong=false;s.grid=s.old;s.flight=null}}
  if(s.locked&&s.t-s.last>1)s.nextRound();

  const back=g.host('takeBack'),go=g.host('check');
  g.button('undo','Vzít zpět',back.x,back.y,99,99,'↶');
  g.button('view','Pohled shora',go.x,go.y,103,103,s.view?'@cube':'⠿');
 },
 press(s,id){
  if(s.locked)return;
  if(id==='view'){s.view=!s.view;return}
  if(s.wrong){s.grid=s.old;s.wrong=false;s.error=false;s.flight=null;if(id==='undo')return}
  if(id==='undo'){
   s.selected=-1;s.flight=null;s.error=false;
   const last=s.value.pop();
   if(last){s.grid[last.from]++;s.grid[last.to]--}
   return
  }
  if(!id.startsWith('cell-'))return;
  const k=+id.slice(5);
  if(s.selected<0){if(s.grid[k])s.selected=k;return}
  if(s.selected===k){s.selected=-1;return}
  const move={from:s.selected,to:k};
  const next=s.grid.slice();next[move.from]--;next[k]++;
  s.selected=-1;s.old=s.grid;s.grid=next;s.last=s.t;s.flight=move;
  const trial=inspectRound(s.task,s.round,[...s.value,move]);
  if(trial.reason){s.fail();s.wrong=true;s.reason=trial.reason;return}
  s.error=false;s.value.push(move);s.fx('kamen');
  if(trial.correct)s.locked=true;
 }
};
export const mark=m=>m==='switch'?'@leverArm':m==='unload'?'@pad':m>0?m+' →':'← '+(-m);
