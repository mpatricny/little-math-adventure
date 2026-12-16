import {march} from './dvojice/dilny.js';
import {base,shadow,label,cue,mix,clamp,PI,ease,star,shade} from './scenery.js';
export const notes=[
 'Doleva se díváš na vzor, vpravo je rozpracované kolo. Podle hvězdy a modrého kamene zjisti, o kolik je pootočené. Každé klepnutí do důlku přidá plánovaný úder. Zlaté tečky už v materiálu jsou. Spusť lis zeleným kolem.',
 'Modrý kámen je z opačné strany hvězdy. Čti vzor zrcadlově a dopočítej údery, které chybějí do otisku. Jednotlivé údery můžeš vracet modrým kolem.',
 'Kovář potřebuje ozubení pro zdviž. Dítě nejdřív srovná pootočené vzory a zjistí, kolik teček kde chybí. Každý úder přidá tečku do dvou sousedních důlků po směru hodin. Když chybí osm teček, kolik úderů stačí? Které dva důlky se změní najednou? Zkus předpověď před spuštěním. Dítě tak procvičí doplňování do počtu, rozklad na dvojice a plánování s překryvem. Modré kolo vrací tah, zelené spustí lis.'
];
const jobs=[
 {stock:[0,1,2,1,2],stamp:[3,2,2,4,1],shift:1,dir:1},
 {stock:[2,0,2,1,1],stamp:[3,2,1,4,2],shift:3,dir:-1},
 {stock:[0,1,1,0,1],stamp:[3,3,2,1,2],shift:2,dir:1,twin:true}
];
const lx=336,rx=896,y=373,R=107,a=i=>i*PI*2/5;
const pt=(cx,i,rad=R)=>[cx+rad*Math.sin(a(i)),y-rad*Math.cos(a(i))];
const inside=(x,y,p,r)=>Math.hypot(x-p[0],y-p[1])<r;
const play=[1169,607],undo=[647,621];
function disk(c,x,y,r,cols){
 const g=c.createLinearGradient(x,y-r,x,y+r);
 cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));
 shadow(c,x,y,r,r,g);
}
function cup(c,x,y){
 disk(c,x,y,40,['#41211c','#a55b2d','#ffe799']);
 disk(c,x,y,36,['#130e15','#523426']);
}
function pip(c,x,y,newHit){
 disk(c,x,y,11,newHit?['#efffff','#5af2ff','#0090b8']:['#ffffdd','#ffe686','#c87218']);
 shadow(c,x-2,y-2,4,3,'#fffada');
}
function control(c,api,pos,run,enabled){
 const [x,y]=pos,over=inside(api.pointer.x,api.pointer.y,pos,61);
 c.save();c.translate(x,y+(over&&enabled?(api.pointer.down?2:-2):0));
 if(over&&enabled)api.glow(0,0,81,'#ffe9a3',.52);
 api.sprite('cog',0,0,132,132);
 disk(c,0,0,45,['#180f18','#fff891']);disk(c,0,0,41,enabled?(run?['#bffa90','#4caa62','#104239']:['#6ce0ff','#1a717e','#113356']):['#677d94','#32465c','#16253c']);
 c.beginPath();c.fillStyle=enabled?'#fffee6':'#abb3bf';c.strokeStyle=c.fillStyle;
 if(run){c.moveTo(-12,-19);c.lineTo(22,0);c.lineTo(-12,19);c.closePath();c.fill()}
 else{c.lineWidth=7;c.arc(1,1,16,-2.62,2.25);c.stroke();c.beginPath();c.moveTo(-25,-3);c.lineTo(-21,-23);c.lineTo(-4,-6);c.fill()}
 c.restore();
}
export function forge(api){
 const job=jobs[api.level],{stock,stamp,shift,dir,twin}=job;
 const orient=i=>(5+shift+dir*i)%5;
 const target=Array(5);
 stamp.forEach((v,i)=>{target[orient(i)]=v});
 const need=(target.reduce((s,n,i)=>s+n-stock[i],0))/(twin?2:1);
 let moves=[],t=0,mode='plan',start=0,hintEnd=0,flash=-1,pulse=-3,wrong=[],machine=rx,spin=0,arm=166,stroke=0,demo=0;
 const spots=i=>twin?[i,(i+1)%5]:[i];
 function metal(history){
  const load=stock.slice();
  for(const idx of history)for(const i of spots(idx))load[i]++;
  return load;
 }
 function down(x,v){
  if(mode!=='plan')return;
  const i=stock.findIndex((_,i)=>inside(x,v,pt(rx,i),50+Math.min(api.snap,9)));
  if(i>=0){
   const test=metal([...moves,i]);
   if(moves.length>=need||test.some(n=>n>4)){hintEnd=t+2.9;api.sound('error');return}
   demo=-10;moves.push(i);api.sound('tap');flash=i;pulse=t;wrong=[];hintEnd=0;
  }else if(inside(x,v,undo,64)&&moves.length){
   moves.pop();api.sound('switch');wrong=[];hintEnd=0;
  }else if(inside(x,v,play,67)&&moves.length){
   mode='run';wrong=[];start=t;stroke=0;hintEnd=0;api.sound('whoosh');
  }else hintEnd=t+4;
 }
 function advance(){
  if(mode!=='run')return;
  const elapsed=(t-start)/(api.reduced?.60:1.04),j=Math.floor(elapsed);
  if(j>=moves.length){
   const from=pt(rx,moves.at(-1))[0];
   machine=mix(from,rx,ease((elapsed-j)*3));
   if(elapsed>=moves.length+.34){
    const val=metal(moves);wrong=target.map((v,i)=>v!==val[i]?i:-1).filter(i=>i>=0);
    if(wrong.length){mode='plan';hintEnd=t+3.4;api.fail(...pt(rx,wrong[0]))}
    else{mode='won';api.win(rx,y);start=t}
    arm=166;machine=rx;
   }
   return;
  }
  const i=moves[j],p=elapsed-j,first=j?pt(rx,moves[j-1])[0]:rx;
  const [tx,ty]=pt(rx,i);
  machine=mix(first,tx,ease(p/.35));
  arm=166+(ty-166)*(ease((p-.31)/.3)-ease((p-.70)/.3));
  if(p>.61&&stroke<=j){
   stroke=j+1;api.sound('hit');
   for(const k of spots(i))api.burst(...pt(rx,k),'#ffb229',44)
  }
 }
 function paintGear(c,cx,targetFace,r){
  const hot=!targetFace,angle=spin,mark=hot?shift:0;
  const current=targetFace?stamp:metal(moves);
  const completed=mode==='won'?moves.length:mode==='run'?stroke:0;
  const pressed=targetFace?stamp:metal(moves.slice(0,completed));
  c.save();c.translate(cx,y);c.rotate(angle);c.translate(-cx,-y);
  api.sprite(hot?'hot':'cold',cx,y,414,414);
  for(let i=0;i<5;i++){
   const [x,v]=pt(cx,i);
   const glowing=hot&&mode==='plan'&&inside(api.pointer.x,api.pointer.y,[x,v],50);
   cup(c,x,v);
   if(glowing||hot&&t-pulse<.35&&spots(flash).includes(i))api.glow(x,v,54,'#18edff',.53);
   const n=current[i];
   for(let j=0;j<n;j++){
    const dx=n===1||n===3&&j===0?0:((j+(n===3?1:0))%2?13:-13),dy=n<3?0:j<(n===3?1:2)?-13:13;
    pip(c,x+dx,v+dy,j>=pressed[i]);
   }
   if(hot&&wrong.includes(i)){
    c.lineWidth=4;c.strokeStyle='#ff8184';c.beginPath();c.arc(x,v,39,0,PI*2);c.stroke();
    label(c,current[i]<target[i]?'+':'−',x+31,v-30,31,'#ffecbb','#64231a');
   }
  }
  const [sx,sy]=pt(cx,mark,162);
  shadow(c,sx,sy,19,19,'#713115');star(c,sx,sy,22,'#fff798');
  const [gx,gy]=pt(cx,mark+(hot?dir:1),163);
  api.sprite('gempic',gx,gy,33,33);
  if(t<hintEnd&&mode==='plan'){
   const i=Math.floor((hintEnd-t)*1.3)%2;
   api.glow(i?gx:sx,i?gy:sy,60,i?'#00ffeb':'#fff410',.62);
  }
  c.restore();
  if(hot&&twin&&mode==='plan'){
   let pick=stock.findIndex((_,k)=>inside(api.pointer.x,api.pointer.y,pt(rx,k),52));
   if(pick===-1)pick=flash<0?0:flash;
   const [x,v]=pt(cx,pick),[x2,v2]=pt(cx,(pick+1)%5);
   c.save();c.translate(x,v);c.rotate(Math.atan2(v2-v,x2-x));
   c.translate(63,0);c.scale(.66,.66);cue(c,api,0,0,r,-PI/2)
   c.restore();
  }
 }
 function machinery(c,r){
  for(const x of [123,474,825,1176])api.sprite('rack',x,48,390,141);
  const x=machine;
  c.save();c.beginPath();c.rect(x-45,78,90,Math.max(1,arm-108));c.clip();
  for(const k of [-1,1])for(let dy=0;dy<arm;dy+=108)api.sprite('chain',x+k*17,arm-78-dy,37,138);
  c.restore();
  api.sprite('driver',x,76,151,131);
  for(const k of [-1,1]){
   api.sprite('cog',x+k*41,46,54,54,(x-rx)/26);
   api.sprite('cog',x+k*37,106,38,38,k*(arm-166)/18);
  }
  const stage=(t-start)/(api.reduced?.60:1.04),idx=moves[Math.floor(stage)];
  if(twin){
   const [x2,y2]=idx!==undefined&&mode==='run'?pt(rx,(idx+1)%5):[x+78,166];
   const q=stage%1,f=mode==='run'?ease((q-.26)/.34)-ease((q-.7)/.3):0;
   const u=mix(x+78,x2,f),v=mix(166,y2,f);
   c.save();c.lineWidth=13;c.strokeStyle='#532915';c.beginPath();c.moveTo(x,arm-30);c.lineTo(u,v-30);c.stroke();c.lineWidth=7;c.strokeStyle='#efb758';c.stroke();c.restore();
   base(api,'press',u,v,61);base(api,'press',x,arm,68);
  }else base(api,'press',x,arm,86);
  if(mode==='run'&&stage%1>.5&&stage%1<.76)api.glow(x,arm,83,'#ffb31e',.68);
 }
 function align(c,r){
  if(mode!=='plan'||api.reduced||t-demo>3.9)return;
  // Demonstrate the two index marks. None of the five answers is demonstrated.
  const phase=(t-demo)/1.95,k=phase>=1?1:0,u=ease(phase-k);
  const from=pt(lx,k,162),to=pt(rx,orient(k),162);
  const x=mix(from[0],to[0],u),v=mix(from[1],to[1],u)-82*Math.sin(u*PI),hue=k?'#41ffff':'#ffd700';
  c.save();
  c.strokeStyle=k?'#5cfff7a6':'#fff79d9c';c.lineWidth=3;c.setLineDash([6,9]);c.beginPath();
  c.moveTo(...from);
  for(let n=0;n<=32*u;n++)c.lineTo(mix(from[0],to[0],n/32),mix(from[1],to[1],n/32)-82*Math.sin(n/32*PI));
  c.stroke();api.glow(x,v,55,hue,.7);
  if(k)api.sprite('gempic',x,v,38,38);else star(c,x,v,24,'#ffffc1');
  c.restore()
 }
 function draw(c,time,dt){
  t=time;const r=api.reduced?0:t;advance();
  if(mode==='won')spin+=dt*(api.reduced?.14:.94)*ease(t-start);
  shade(c,0,720,'#14153316','#140b1b84');
  base(api,'crag',-106,678,791,true);base(api,'crag',1385,679,792);
  for(const x of [lx,rx]){
   base(api,'anvil',x,675,232);
   api.glow(x,y,285,x===rx?'#f87012':'#94bbff',x===rx?.28:.12);
  }
  base(api,'arcade',640,990,365);
  api.sprite('rack',616,373,277,100);
  for(let i=0;i<3;i++)api.sprite('cog',552+i*64,373,77,77,(i%2?1:-1)*spin*5.4);
  paintGear(c,lx,true,r);paintGear(c,rx,false,r);
  machinery(c,r);align(c,r);
  base(api,'lamp',195,194,131);api.glow(197,152,91,'#ffc347',.37+.1*Math.cos(r*5));
  if(api.party?.draw)march(c,api.party,r,api.party.count===2?200:96,645,false,api.party.count===2?[-164,-111,-51,0]:[-55,0],61);
  else{api.hero(94,637,67);api.fox(45,648,43)}
  base(api,'miner0',523,648,95);
  if(mode!=='won'){
   control(c,api,undo,false,mode==='plan'&&!!moves.length);
   control(c,api,play,true,mode==='plan'&&!!moves.length);
   api.sprite('plaque',902,632,253,75);api.sprite('hammer',832,631,66,59);
   label(c,moves.length+' / '+need,934,630,35);
   if(mode==='plan'&&(t<hintEnd||(!moves.length&&t-demo>4&&t-demo<7))){
    if(moves.length>=need||wrong.length)cue(c,api,647,531,r);
    else cue(c,api,rx,190,r);
   }
   if(mode==='plan'&&moves.length===need&&!wrong.length)cue(c,api,1169,517,r);
  }else{api.glow(rx,y,273,'#ffac29',.32)}
 }
 return {draw,down,dispose(){api.party?.dispose()},hint(){if(mode==='plan'){hintEnd=t+5;demo=t}},debug:()=>({moves,mode,stock,need,target,wrong,stroke})}
}
