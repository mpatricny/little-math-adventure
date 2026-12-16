import {output,audioCue,reviewStore,studyClock,tripHost} from '../../silverpond-passage-v4/pribeh/zaznam.js';
import {W,H,command,hit,fresh,skip,tick,clamp,lamps} from './voyage.js';
import {gpu,cpu,layerNames,closeLamp} from './render.js';
import {opening} from './vzpominka.js';
import {dubbing} from '../../silverpond-passage-v4/pribeh/dabing.js';
import {effects} from './magic.js';
import {createOutfitAtlas,createOutfitNormals,prepareCrewLooks,selectedLooks} from '../../silverpond-passage-v4/dvojice/crew.js';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const canvas=$('canvas'),frame=$('#frame'),body=document.body;
const media=matchMedia('(prefers-reduced-motion: reduce)');
let audio,voices;
function unlock(){
 if(window.AudioContext){audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});voices?.unlock(audio)}
}
function chime(event,n=0){
 if(!audio||audio.state!=='running')return;
 audioCue('fx','znelka.'+event);
 if(event==='board')voices?.effect('veslo',.22);
 if(event==='win')voices?.effect('odil',.12);
 const seq=({tap:[[440,659,880][n]],win:[523,659,784,1046,1318],board:[392,523],land:[294+n*98],lake:[392,493,587,784]})[event];
 for(const [i,tone]of seq.entries()){
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.112;
  osc.frequency.value=tone;osc.type='sine';gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.063,t+.013);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.72);osc.connect(gain);gain.connect(output(audio));osc.start(t);osc.stop(t+.8);
 }
}
async function boot(){
 const art={};
 await Promise.all(Object.entries(window.pier.art).map(async([name,src])=>{
  const im=new Image();im.src=src;await im.decode();art[name]=im;
 }));
 const shade=document.createElement('canvas');shade.width=shade.height=96;
 const brush=shade.getContext('2d'),g=brush.createRadialGradient(48,48,0,48,48,48);
 g.addColorStop(0,'#1b0925d4');g.addColorStop(.55,'#1a1025a6');g.addColorStop(1,'#14082200');brush.fillStyle=g;brush.fillRect(0,0,96,96);
 art.shade=shade;
 const params=new URLSearchParams(location.search);
 const duo=params.has('dva');
 const looks=duo||params.has('solo')?selectedLooks(duo):null;
 if(looks){
  await prepareCrewLooks(looks);
  const [first,second]=looks.map(look=>createOutfitAtlas(art.posadka,look));
  const [normal,other]=looks.map(look=>createOutfitNormals(art['posadka-n'],look));
  art.posadka=first;art['posadka-n']=normal;
  if(second){art.druha=second;art['druha-n']=other}
 }
 const width=innerWidth<740?1024:1600;
 canvas.width=width;canvas.height=width*9/16;
 const overlay=document.createElement('canvas');overlay.width=width;overlay.height=canvas.height;overlay.id='fx';
 overlay.setAttribute('aria-hidden','true');frame.insertBefore(overlay,$('#info'));
 const fx=overlay.getContext('2d');fx.scale(width/W,canvas.height/H);
 const accelerated=params.has('cpu')?null:gpu(canvas,art),render=accelerated||cpu(canvas,art);
 voices=dubbing(window.pier.voices,clip=>{frame.dataset.line=clip?.id||''},{bed:10});
 const review=reviewStore(),key='molo.'+(duo?'dva':'solo');
 let dock;
 try{dock=JSON.parse(review?.getItem(key)||'null')}catch{}
 const memory=dock?null:await opening(art,voices,params,()=>frame.dataset.line);
 voices.cast(looks);

 const prefs={power:.93,dusk:.44,view:0,solo:0,compare:2,facing:1,inspectWave:false,color:1,looks};
 const comparing=()=>s.view===3&&s.solo===11;
 let s=Object.assign(fresh(media.matches,dock?.bits??5,duo),prefs),prev=0,raf,pointer=null,freeze=false,preset=0;
 const chooser=all('[data-view]'),go=$('#go'),play=$('#run'),info=$('#info'),inputs=all('[data-tint]');
 const live=()=>[0,1,2,5].includes(s.view);
 const status=['Rozsviť všechny ryby','Hloubka · blízké plochy jsou světlé','Normály v pohybu','Samostatné vrstvy','Předloha · Nano Banana 3','Osvětlení a normály'];
 $('#source').textContent='Nano Banana 3  /  '+(accelerated?'WebGL':'Canvas');
 let memo='';
 function ui(){
  const phase=memory?.phase||s.phase,busy=['board','approach','sail','release','exchange'].includes(phase);
  const title=phase==='lake'?'Mapa větrů ↗':phase==='sail'?'Plavba':busy?'Nástup':s.bits===7?'Nastoupit':'Přeskočit';
  const label=comparing()?'Klepni na rybu':s.view!==0?status[s.view]:phase==='lake'?'K jezeru':busy?'Směr hory':s.bits===7?'Klepni na loď':'Rozsviť všechny ryby';
  frame.dataset.compare=s.compare;
  const key=[title,label,s.view,s.bits,phase].join(':');
  if(key!==memo){
   memo=key;go.textContent=title;go.disabled=busy;
   info.hidden=!!memory?.phase||s.view!==0||busy||s.moves>0||s.bits===7;
   $('#explain').textContent=label;
   if(review&&!memory?.phase&&s.view===0){
    review.setItem('molo.'+(duo?'dva':'solo'),JSON.stringify({bits:s.bits}));
   }
   frame.dataset.phase=phase;frame.dataset.fish=s.bits;frame.dataset.mode=s.view;
  }
 }
 const study=studyClock();
 let fishing=false;
 function paint(){
  voices.music(memory?.phase?10:8);
  if(study&&!memory?.phase&&s.view===0){
   if(s.bits!==7&&!fishing&&s.phase==='free'){
    study.focus({kind:'fish',room:'S00',index:0,layout:'lights',slots:3,partial:dock?.bits!=null&&dock.bits!==5});
    fishing=true;
   }
   if(fishing){
    if(s.bits===7){study.answer(true);fishing=false}
    else{
     study.wait(s.phase!=='free');
     if(s.hint!=null&&(s.assist>0||s.idle>6))study.hint();
    }
   }
  }
  if(memory?.phase){memory.paint(fx,s);canvas.style.cursor='pointer'}
  else {render(s);effects(fx,s)}
  ui();
 }
 function loop(now){
  const elapsed=now-prev;
  if(elapsed>=(accelerated?22:34)){
   const dt=clamp(elapsed*.001,0,.14);prev=now;
   if(s.view===5){
    s.time+=dt;
    if(!s.light.manual){
     s.light.x=680-535*Math.cos(s.time*.83);s.light.y=178+63*Math.sin(s.time*1.72);
    }
   }else if(memory?.phase)memory.advance(dt);
   else {
    const prior=s.phase;
    tick(s,dt,chime);
    if(prior!=='sail'&&s.phase==='sail')voices.say('S00','sail');
   }
   paint();
  }
  schedule();
 }
 function schedule(){
  cancelAnimationFrame(raf);
  if(!freeze&&!document.hidden&&live()&&!s.paused)raf=requestAnimationFrame(loop);
 }
 function pause(value){
  study?.hold?.('manual',value);
  s.paused=value;voices.quiet(value||s.view!==0);
  if(audio&&value)audio.suspend().catch(()=>{});
  else if(audio&&s.view===0&&audio.state==='suspended')unlock();
  prev=performance.now();
  play.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(value?'M6 4l13 8L6 20z':'M8 5v14M16 5v14')+'"/></svg>'+(value?'Přehrát':'Zastavit');
  schedule();
 }
 function color(n){
  s.color=n;inputs.forEach((b,j)=>b.setAttribute('aria-pressed',j===n));paint();
 }
 const layers=layerNames.map((name,i)=>{
  const b=document.createElement('button');b.textContent=name;
  b.onclick=()=>{s.solo=i;frame.dataset.solo=i>0;layers.forEach((a,j)=>a.setAttribute('aria-pressed',j===i));paint()};
  $('#layers').append(b);return b;
 });
 let savedLight=null,studyT=0;
 function mode(n){
  if(n!==0&&memory?.phase)memory.skip();
  voices.quiet(n!==0||s.paused);
  if(n===5&&s.view!==5){
   savedLight=s.light;studyT=s.time;s.light={x:180,y:175,manual:false};
  }else if(n!==5&&s.view===5){
   s.light=savedLight;s.time=studyT;
  }
  s.view=n;s.hover=null;prev=performance.now();
  frame.dataset.solo=n===3&&s.solo>0;
  chooser.forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.view)===n));
  $('#motion').hidden=!live();$('#sliders').hidden=![0,5].includes(n);
  $('#layers').hidden=n!==3;go.hidden=n!==0;
  $('#face').hidden=$('#pose').hidden=n!==5;
  $('fieldset').hidden=![0,5].includes(n);
  if(n===3)layers[s.solo].click();
  paint();schedule();
 }
 function reset(again=false){
  if(s.view===5){
   s.light={x:180,y:180,manual:false};s.facing=1;s.inspectWave=false;$('#pose').textContent='Zamávat';s.time=0;
  }else{
   if(again)preset=(preset+1)%3;
   const n=s.view;
   s=Object.assign(fresh(media.matches,[5,2,4][preset],duo),prefs);mode(n);
  }
  frame.classList.remove('touched');
  $('#power').value=93;$('#depth').value=44;s.dusk=.44;s.power=.93;color(1);pause(false);paint();
 }
 const lake=()=>{location.href=new URL(duo?'Cesta.html?dva#lake':'Cesta.html?solo#lake',location.href).href};
 chooser.forEach(b=>b.onclick=()=>mode(Number(b.dataset.view)));
 inputs.forEach((b,i)=>b.onclick=()=>color(i));
 play.onclick=()=>pause(!s.paused);
 $('#restart').onclick=()=>reset(s.phase==='lake');
 $('#face').onclick=()=>{s.facing*=-1;paint()};
 $('#pose').onclick=()=>{s.inspectWave=!s.inspectWave;$('#pose').textContent=s.inspectWave?(duo?'Běžet':'Veslovat'):'Zamávat';paint()};
 $('#power').oninput=e=>{s.power=Number(e.target.value)/100;paint()};
 $('#depth').oninput=e=>{s.dusk=Number(e.target.value)/100;paint()};
 $('#full').hidden=!document.fullscreenEnabled;
 $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('main').requestFullscreen();
 go.onclick=()=>{
  if(s.phase==='lake'){lake();return}
  unlock();if(s.paused)pause(false);
  if(memory?.phase){memory.skip();paint();return}
  if(s.bits!==7)chime('win');skip(s);paint();
 };
 function xy(e){
  const b=canvas.getBoundingClientRect();
  return [clamp((e.clientX-b.left)/b.width)*W,clamp((e.clientY-b.top)/b.height)*H];
 }
 function move(x,y){if(review&&s.view===0)return;s.light={x,y,manual:true};paint()}
 function act(item,x,y){
  if(item==='lake'){lake();return}
  if(s.paused)pause(false);
  if(item==='boat')voices.say('S00','ferry');
  if(item!==null)command(s,item,x,y);
  paint();
 }
 canvas.onpointerdown=e=>{
  if(memory?.phase&&e.button===0){unlock();if(s.paused)pause(false);memory.play();paint();return}
  if(comparing()){
   const [x,y]=xy(e),i=lamps.findIndex(l=>{const [cx,cy]=closeLamp(l);return Math.hypot(x-cx,y-cy)<93});
   if(i>=0){s.compare^=1<<i;paint()}return;
  }
  if(!live()||pointer||e.button!==0)return;
  unlock();const [x,y]=xy(e);canvas.setPointerCapture(e.pointerId);
  pointer={id:e.pointerId,x,y,touch:e.pointerType==='touch'?clamp(765/canvas.clientWidth,1,1.9):1};
  frame.classList.add('touched');
 };
 canvas.onpointermove=e=>{
  if(memory?.phase||!live()||pointer&&pointer.id!==e.pointerId)return;
  const [x,y]=xy(e);
  if(pointer){
   if(Math.hypot(x-pointer.x,y-pointer.y)>6)pointer.drag=true;
   if(pointer.drag)move(x,y);
  }else if(s.view===5)move(x,y);
  else{
   s.hover=hit(s,x,y);canvas.style.cursor=s.hover===null?'grab':'pointer';
   if(s.paused)paint();
  }
 };
 canvas.onpointerup=e=>{
  if(!pointer||e.pointerId!==pointer.id)return;
  const {drag,touch}=pointer;pointer=null;
  const [x,y]=xy(e);
  if(drag&&!review||s.view===5){move(x,y);return}
  const item=hit(s,x,y,touch);
  if(item===null)move(x,y);else act(item,x,y);
 };
 canvas.onpointercancel=canvas.onlostpointercapture=()=>{pointer=null};
 canvas.onpointerleave=()=>s.hover=null;
 canvas.ondblclick=e=>{if(s.view!==5&&hit(s,...xy(e))!==null)return;s.light.manual=false};
 canvas.onkeydown=e=>{
  if(memory?.phase){if(e.key==='Escape'){memory.skip();paint();return}if(e.key==='Enter'||e.code==='Space'){e.preventDefault();unlock();memory.play();paint()}return}
  if(comparing()&&/^[123]$/.test(e.key)){s.compare^=1<<(Number(e.key)-1);paint();return}
  if(e.code==='Space'){e.preventDefault();pause(!s.paused);return}
  if(e.key==='Home'){reset();return}
  if(!live())return;
  if(s.view!==5&&/^[123]$/.test(e.key)){act(Number(e.key)-1);return}
  if(e.key==='Enter'&&s.view===0&&s.bits===7){go.click();return}
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir)return;
  e.preventDefault();move(clamp(s.light.x+dir[0]*45,0,W),clamp(s.light.y+dir[1]*45,0,H));
 };
 function suspend(v){freeze=v;prev=performance.now();schedule();if(audio)(v||s.paused?audio.suspend():audio.resume()).catch(()=>{})}
 document.addEventListener('visibilitychange',()=>suspend(document.hidden));
 window.onpagehide=()=>suspend(true);window.onpageshow=()=>suspend(false);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();suspend(true)});
 canvas.addEventListener('webglcontextrestored',()=>location.reload());
 media.addEventListener('change',()=>{s.reduced=media.matches;paint()});
 if(params.has('stavy'))s.solo=11;
 mode(params.has('postavy')?5:params.has('stavy')?3:0);color(1);pause(false);paint();
 body.dataset.ready=accelerated?'webgl':'canvas';
}
boot().catch(e=>{console.error(e);$('#source').textContent='Chyba načítání'});
