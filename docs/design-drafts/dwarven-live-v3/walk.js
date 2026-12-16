// The shaft is a direct connection between two samples after the upper brake repair.
export const notes={walk:[
 'Jděte po ochozu ťuknutím nebo šipkami. Zavolejte plošinu zvonkem u předáka. Do přistavené kabiny nastoupíte klepnutím, cesta vede do Opuštěné stanice. Zavěšenou lucernu můžete rozhýbat.',
 'Pákou u koryta pusťte zkušební proud vody. Dotkněte se slizu nebo hub. Vlevo se dá nastoupit do kabiny a vrátit na Horní ochoz.'
]};
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const smooth=t=>t*t*(3-2*t);
const tau=2*Math.PI;
export function walk(api,letter,travel,arriving){
 const {sprite,hero,fox,glow,sound,burst,reduced}=api;
 const top=letter==='a', X=top?1085:166, floor=494;
 const handle=top?868:815, lamp=top?377:662,L=top?181:194;
 let x=top?456:372, target=x, pet=x-110, face=1, pf=1, keys=0, action='',moving=false, t=0;
 let lampAngle=-.085,speed=0,grip=false, reach=0, tip=0, bounce=0, spring=0;
 let call=top?0:1,called=!top, trip=0,boarding=false,door=false,water=0,running=false,steam=0, cheer=0,ripple=0;
 let sent=false;
 let fade=arriving ? .68 : 0;
 if(arriving){
  x=X+(top?-26:26);pet=X+(top?55:-55);pf=face=top?-1:1;
  called=true;call=1;target=top?989:373;
 }
 function line(c,x,y,u,v,col,w){
  c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
 }
 function orb(c,x,y,r,color,stroke='',w=2){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
 }
 function shade(c,x,y,w,h){c.fillStyle='#140d1990';c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill()}
 function cord(c,x,y,end,s){
  line(c,x,y,x,end,'#20141e',8);line(c,x,y,x,end,'#be7941',4);
  c.save();c.beginPath();c.rect(x-7,y,14,Math.max(0,end-y));c.clip();
  for(let i=y-15+((s%16)+16)%16;i<end;i+=16){
    c.beginPath();c.ellipse(x,i,4,7,0,0,tau);c.strokeStyle='#321818';c.lineWidth=5;c.stroke();c.strokeStyle='#f6bd65';c.lineWidth=2;c.stroke()
  }
  c.restore();
 }
 function cue(c,u,v,down=true){
  const y=v+(reduced?0:5*Math.sin(4*t));glow(u,y,34,'#ffd262',tip?.87:.42);
  c.save();c.translate(u,y);if(!down)c.scale(1,-1);
  c.beginPath();c.moveTo(-14,-4);c.lineTo(0,8);c.lineTo(14,-4);
  c.lineWidth=10;c.strokeStyle='#532812';c.stroke();c.lineWidth=6;c.strokeStyle='#ffea89';c.stroke();c.restore();
 }
 function lightPoint(){
  return [lamp-L*Math.sin(lampAngle),L*Math.cos(lampAngle)-15]
 }
 function lamps(c){
  c.save();c.translate(lamp,-15);c.rotate(lampAngle);cord(c,0,0,L-69,0);
  glow(0,L,170,'#fa7f23',.26);sprite('lamp',0,L,90,149);glow(0,L+16,56,'#ffa121',.4+.12*Math.sin(t*7));c.restore();
  if(Math.abs(speed)>1.1&&!grip&&!reduced){const [lx,ly]=lightPoint();if(Math.sin(55*t)>.7)burst(lx,ly+50,'#f7b041',2)}
 }
 function cartway(c){
  // A second arcade is far behind the player. A loaded wagon coasts down at intervals.
  const a=((t+2.6)%17)/17, u=1340-1490*a;
  c.save();c.globalAlpha=.81;
  c.translate(0,352);c.rotate(-.048);
  for(let i=0;i<2;i++)sprite('trestle',315+686*i,77,710,172);
  line(c,-10,0,1400,0,'#2d2130',8);line(c,-10,-3,1400,-3,'#ecad77',2);
  for(let i=0;i<2;i++){
   const off=u+i*75;
   if(i)line(c,off-60,-18,off-16,-18,'#804732',4);
   sprite('crystal',off,-42,54,30);sprite('cart',off,-25,67,48);
   for(const j of [-19,19])sprite('cog',off+j,-10,20,20,-t*7);
   glow(off,-44,23,'#72ffff',.34);
  }
  c.restore();
 }
 function shaft(c,y){
  for(const s of [-1,1])cord(c,X+s*73,-26,y-281,y);
  const ang=(y-505)/54;
  sprite('beam',X,43,425,234);
  for(const s of [-1,1])sprite('cog',X+s*73,25,114,114,s*ang);
  sprite('cog',X,36,64,64,-ang*1.73);
  glow(X,y-134,160,'#71dbe9',.23);
  sprite('cage',X,y-144,252,315);
  if(!door&&called&&call===1)cue(c,X,y-139,top);
 }
 function valve(c){
  // A hand bell on the balcony, a long-handled stopcock at the station.
  const v=handle;
  line(c,v,485,v,365,'#311625',18);line(c,v-2,485,v-2,365,'#dd8e39',8);
  sprite('cog',v,470,55,55);
  if(top){
   const u=cheer>0?Math.sin(cheer*18)*.33:0;
   line(c,v,411,v,314,'#332231',19);line(c,v,317,v+45,317,'#392332',18);
   line(c,v,411,v,314,'#f3bf61',8);line(c,v,317,v+45,317,'#f3bf61',8);
   c.save();c.translate(v+40,316);c.rotate(u);
   line(c,0,0,0,19,'#624023',6);
   glow(0,52,68,'#ffb526',.55);orb(c,0,69,11,'#eb783a','#482622',4);
   const g=c.createLinearGradient(-33,0,33,0);['#a35114','#fff59d','#f6af26','#8c3813','#fdc555'].forEach((col,i)=>g.addColorStop(i/4,col));
   c.beginPath();c.moveTo(-32,62);c.bezierCurveTo(-8,46,-31,19,0,17);c.bezierCurveTo(31,19,8,46,32,62);c.lineTo(32,68);c.lineTo(-32,68);c.closePath();c.strokeStyle='#391925';c.lineWidth=7;c.stroke();c.fillStyle=g;c.fill();
   line(c,-28,62,28,62,'#f7cf55',4);c.restore();
   if(!called)cue(c,v+40,282);
  }else{
   const a=water*1.28-.64,u=v+Math.sin(a)*86,b=433-Math.cos(a)*86;
   sprite('cog',v,429,94,94,water*2);
   line(c,v,431,u,b,'#250f19',22);line(c,v,431,u,b,'#ffc471',11);
   glow(u,b,69,'#ff9b28',.48);
   orb(c,u,b,21,'#df4f18','#391422',6);orb(c,u,b,18,'#ec601a','#f7a94d',3);orb(c,u-5,b-7,7,'#fff0ab');
   if(!running&&!water)cue(c,u,b-53);
  }
 }
 function stream(c){
  if(!water)return;
  // Water arrives from the collector above, then leaves through the spillway below the trestle.
  c.save();c.globalAlpha=water;
  for(let i=0;i<33;i++){
   let x=898+4.3*i+Math.sin(t*4+i)*1.5;
   line(c,x,82,x-26,464,'#38c8e527',8);
   let y=103+(i*101+t*(255+31*Math.sin(i)))%331;
   line(c,x-(y-82)*.066,y,x-(y-82)*.066-2,y+22+(i%6)*3,'#b3fffd78',2.2+i%4);
   if(i%4===0)glow(x-26,452+8*Math.sin(i+t*6),70,'#55e4f8',.22);
  }
  for(let i=0;i<47;i++){
   const p=(t*1.9+i*.27)%1,x=878+i*3.1+Math.cos(i)*p*40,y=459-130*p*(1-p)+Math.sin(i)*10;
   orb(c,x,y,(1-p)*4.3,'#ceffffa6')
  }
  c.restore();
 }
 function backdrop(c){
  if(top){
   cartway(c);
   sprite('arch',131,331,595,355);
   glow(143,389,110,'#ff9840',.22);
   sprite('crystal',21,437,335,178);
   sprite('block',217,439,100,98,.1);sprite('block',298,450,86,80,-.13);sprite('block',244,378,72,72,-.44);
   sprite('mushroom',213,453,163,78);
  }else{
   stream(c);
   sprite('support',973,286,691,433);
   line(c,995,188,995,123,'#593823',24);line(c,995,188,995,123,'#b97438',10);
   sprite('cog',1115,156,182,182,steam);
   sprite('cog',995,188,77,77,-steam*2.35);
   sprite('crystal',1257,402,514,269);
   glow(1272,334,140,'#4fc3fa',.29);
   sprite('mushroom',60,463,175,89);
   sprite('crystal',466,442,254,131);
   sprite('mushroom',571,470,172,78);
   glow(570,443,82,'#eeb838',.25+ripple*.5);
  }
  sprite('roof',top?66:168,-61,784,300);
  sprite('roof',top?900:1090,-82,774,292,0,true);
  lamps(c);
 }
 function deck(c){
  sprite(top?'arcade':'trestle',640,top?642:636,1400,360);
  if(!top&&water>0){
   c.save();c.globalAlpha=water*.8;
   for(let i=0;i<21;i++){
    const u=790+i*4+Math.sin(t+i),y=566+(i*47+t*(173+i*4))%204;
    line(c,u,559,u-26,740,'#6ddce73b',8);
    line(c,u-(y-559)*.14,y,u-4-(y-559)*.14,y+27,'#86f5ffad',3);
   }
   c.restore();
  }
  if(top){
   shade(c,742,490,71,10);sprite('dwarf',742,391+3*Math.sin(t*1.5)-12*Math.sin(cheer*3),165,209,-.018*Math.cos(t*2));
  }else{
   const j=90*Math.sin(Math.PI*bounce);
   api.actor('slime',1066+13*Math.sin(t),floor-j,91,-1);
  }
  valve(c);
 }
 function foreground(c){
  const yy=top?706:670;
  sprite(top?'mushroom':'crystal',37,yy,491,253);
  sprite(top?'crystal':'mushroom',1240,yy-5,533,281);
  glow(top?39:1220,yy-65,115,'#ff962c',.28+.07*Math.sin(t*3));
  glow(top?1250:55,yy-91,125,'#44c4fb',.23);
 }
 function invok(){
  let a=action;action='';
  if(a==='call'){
   if(!called){called=true;cheer=1;sound('bell');burst(handle+40,374,'#ffdd72',27)}
   else {cheer=1;sound('bell')}
  }else if(a==='ride'){door=true;boarding=true;sound('switch')}
  else if(a==='tap'){running=!running;sound('switch');burst(handle,415,'#faca77',22)}
  else if(a==='say'){cheer=1;sound('bell');burst(742,341,'#ffe19f',20)}
 }
 function advance(dt){
  t+=dt;fade=Math.max(0,fade-dt);tip=Math.max(0,tip-dt);cheer=Math.max(0,cheer-dt);bounce=Math.max(0,bounce-dt*1.6);ripple=Math.max(0,ripple-dt);
  if(!grip){
   speed+=(-5.4*Math.sin(lampAngle)-speed*.72+(reduced?0:.18*Math.sin(t*1.85)))*dt;
   lampAngle=clamp(lampAngle+speed*dt,-1.12,1.12);
  }
  if(keys&&!door){action='';target=keys>0?1190:83}
  const dx=target-x;
  moving=Math.abs(dx)>1.8;
  if(moving){face=Math.sign(dx);x+=clamp(dx,-dt*317,dt*317)}
  else if(action)invok();
  const gap=(door?X+(top?-52:52):clamp(x-face*103,66,1217))-pet;
  if(Math.abs(gap)>3){pf=Math.sign(gap);pet+=clamp(gap,-dt*387,dt*387)}
  spring=Math.abs(gap)>5?Math.abs(Math.sin(t*13))*10:0;
  if(called&&call<1){
   call=Math.min(1,call+dt*.49);
   if(call===1){
    burst(X,476,'#98fff1',64);sound('hit');api.win(X,379);cheer=1;
   }
  }
  if(running&&water<1){
   water=Math.min(1,water+dt*1.5);
   if(water===1){burst(942,441,'#9bfff9',69);api.win(955,386)}
  }
  if(!running&&water>0)water=Math.max(0,water-dt*1.5);
  steam+=water*dt;
  if(boarding&&Math.abs(gap)<5){boarding=false;trip=.001;sound('whoosh')}
  if(trip>0){
   trip=Math.min(1,trip+dt*.56);
   if(trip===1&&!sent){sent=true;queueMicrotask(()=>travel((top?'b':'a')+'-walk-1'))}
  }
 }
 function draw(c,time,dt){
  advance(dt);backdrop(c);
  const offset=(1-smooth(call))*427+(top?1:-1)*608*smooth(trip);
  shaft(c,510+offset);deck(c);
  if(!door||offset<30){
   c.save();c.beginPath();c.rect(0,-200,1280,710);c.clip();
   hero(x,floor+(door?offset:0),168,face,moving);
   fox(pet,floor-spring+(door?offset:0),98,pf);
   c.restore();
  }
  if(tip>0){
   const v=top?(called?X:handle+40):handle;
   const y=top?(called?405:366):407;
   c.save();c.strokeStyle='#fff5a9';c.globalAlpha=.8;c.lineWidth=4;
   c.beginPath();c.arc(v,y,44+21*((t*1.4)%1),0,tau);c.stroke();
   const dest=top?(called?X:570):701;
   for(let i=0;i<6;i++)orb(c,x+(dest-x)*((i+t*2)%6)/6,498,4,'#ffed97');
   c.restore();
  }
  foreground(c);
  if(fade>0){c.fillStyle='rgba(4,9,21,'+fade/.68+')';c.fillRect(0,0,1280,720)}
  if(trip>.6){c.fillStyle='rgba(4,9,21,'+clamp((trip-.6)*2.5,0,1)+')';c.fillRect(0,0,1280,720)}
 }
 function down(u,v){
  if(door)return false;
  tip=0;keys=0;const [lx,ly]=lightPoint();
  if(Math.abs(u-lx)<65&&Math.abs(v-ly)<92){
   grip=true;reach=lampAngle;speed=0;sound('tap');return true
  }
  if(Math.abs(u-X)<125&&v>175&&v<545){
   if(call===1){target=X+(top?24:-24);action='ride'}
   else{target=570;action='call'}
  }else if(top&&Math.abs(u-handle-26)<73&&v>238&&v<508){action='call';target=570}
  else if(!top&&Math.abs(u-handle)<106&&v>252&&v<515){action='tap';target=701}
  else if(top&&Math.abs(u-740)<78&&v>278&&v<510){action='say';target=592}
  else if(!top&&Math.abs(u-1066)<78&&v>310&&v<508){bounce=1;sound('tap');burst(u,v,'#a5fb72',23)}
  else if(!top&&Math.abs(u-555)<88&&v>382&&v<486){ripple=1;sound('bell');burst(u,v,'#ffcf51',26)}
  else{target=clamp(u,82,1192);action='';sound('tap')}
  return true;
 }
 function move(u,v){
  if(!grip)return;const next=clamp(Math.atan2(lamp-u,Math.max(v+15,12)),-1.1,1.1);
  speed=clamp(7*(next-lampAngle),-2,2);lampAngle=next
 }
 function up(){
  if(!grip)return;grip=false;if(Math.abs(lampAngle-reach)<.05)speed+=1.55;
  const [u,v]=lightPoint();burst(u,v+58,'#ffcc5e',24);sound('bell')
 }
 function key(k,held){
  const d=(k==='a'||k==='ArrowLeft')?-1:1;
  if(door)return;
  if(held)keys=d;else if(keys===d){keys=0;target=x}
 }
 return {draw,down,move,up,cancel(){grip=false;keys=0},key,hint(){tip=4;sound('tap')},
   debug:()=>({x,pet,called,call,trip,water,running,lampAngle,moving})}
}
