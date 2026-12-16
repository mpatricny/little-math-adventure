import {approachCue} from '../../silverpond-passage-v4/pribeh/tema.js';
import {startBoard,startDig,boardLabel} from './zkouska.js';
import {rememberSeal} from '../../silverpond-passage-v4/pribeh/pecet.js';
import {gameBoards,readProgress,writeProgress,watchTripSound,reviewStore,studyClock,tripHost} from '../../silverpond-passage-v4/pribeh/zaznam.js';
import {touchDetail} from '../../silverpond-passage-v4/priblizeni.js';
import {selectedLooks,colorCrew,prepareArmour} from './dvojice.js';
import {available} from './quarry.js';
import {balanceView,dropWeight} from './signal.js';
import {speechAt} from '../../silverpond-passage-v4/pribeh/repliky.js';
import {dubbing} from '../../silverpond-passage-v4/pribeh/dabing.js';
import {trail} from '../../silverpond-passage-v4/scenar/trail.js';
import * as review from '../../silverpond-passage-v4/review.js';
import {gateSteps,gateDone,previewLabel,skipPreview,W,H,host,rooms,enter,stepRoute,save,proceed,press,target,active,cleared,destination,engage,world,project,closeup,clamp,current,goal} from './route.js';
import {dropKey,tiles,sockets} from './weave.js';
import {slices} from './stage.js';
import {gpu,cpu} from './render.js';
import {effects} from './effects.js';
import {decodeRoom} from './textures.js';
import {soundscape} from './audio.mjs';
import {shots,baseRoom} from '../../silverpond-passage-v4/scenar/trail.js';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const canvas=$('canvas'),frame=$('#frame'),params=new URLSearchParams(location.search);
// The free light is a tool for the stand-alone art lab. A finger slipping
// during a tap in the journey must not turn it on or consume the walk.
const journey=!!reviewStore();
const media=matchMedia('(prefers-reduced-motion: reduce)');
const file=location.protocol==='file:';
const single=file&&!params.has('cesta')&&!document.body.hasAttribute('data-tour');
const outfits=params.has('dva')||params.has('solo')?selectedLooks(params.has('dva')):null;
const looks=outfits?.length===2?outfits:null;
const pref='vystup5.'+(looks?'dva.':'');
const read=readProgress,write=writeProgress;
const options=read(pref+'options',{limit:10,quick:false,peace:false});
if(params.get('z')==='jezera'){
 for(const k of ['limit','quick','peace'])options[k]=read('passage4.'+(k==='peace'?'noFights':k),options[k]);
}
const preview=['predvraty','vrata','stopa','vlajky','predak','sutiny','zpet'].some(name=>params.has(name));
if([10,20].includes(+params.get('obor')))options.limit=+params.get('obor');
const level=n=>[1,2,3].includes(+n)?+n:3;
const study=studyClock(),expedition=tripHost()?.expedition;
const previewProfiles=()=>{
 const one={tier:level(params.get('uroven'))};
 if(!looks)return [one];
 const band=+params.get('obor2');
 return [one,{tier:level(params.get('uroven2')),band:band===20?'E':band===10?'C':undefined}];
};
const personal=['uroven','uroven2','obor2'].some(k=>params.has(k))?'/'+previewProfiles().map(q=>q.tier+(q.band||'')).join('.'):'';
const training=gameBoards;
const previousKey=id=>pref+(preview?'preview.':'')+id+'/'+options.limit+'/'+(options.quick?'short':'full')+(['ascent','pass'].includes(id)?personal:'')+(id==='landing'&&options.peace?'/peace':'')+(['landing','ascent','gorge','fork'].includes(id)&&training(id)?'/hra':'');
// Family slots already identify the party. Moving to a higher arithmetic
// domain must not reset victories, a half-filled web or the return trip.
const progress=id=>expedition?pref+'vyprava.'+id:previousKey(id);
const checkpoint=id=>read(progress(id),null)??(expedition?read(previousKey(id),{}):{});
const shot=()=>Math.max(0,shots.indexOf(location.hash.slice(1)));
async function boot(){
 const art={};
 let loading=false,revision=0;
 const shade=document.createElement('canvas');shade.width=shade.height=96;
 const brush=shade.getContext('2d'),g=brush.createRadialGradient(48,48,0,48,48,48);
 g.addColorStop(0,'#1b0925d4');g.addColorStop(.55,'#1a1025a6');g.addColorStop(1,'#14082200');brush.fillStyle=g;brush.fillRect(0,0,96,96);
 art.shade=shade;
 canvas.width=params.has('low')?800:innerWidth<740?1024:1600;canvas.height=canvas.width*9/16;
 const overlay=document.createElement('canvas');overlay.width=canvas.width;overlay.height=canvas.height;overlay.id='fx';
 overlay.setAttribute('aria-hidden','true');frame.insertBefore(overlay,$('#info'));
 const detail=touchDetail(frame,[canvas,overlay],W,H);
 const fx=overlay.getContext('2d');fx.scale(canvas.width/W,canvas.height/H);
 const accelerated=params.has('cpu')?null:gpu(canvas,art),render=accelerated||cpu(canvas,art);
 const go=$('#go'),play=$('#run'),dialog=$('#notes'),note=$('textarea');
 const mapView=$('#mapView'),atlas=$('#atlas');
 let collected=read(pref+'relief-at-pass',false);
 const chooser=all('[data-view]'),tints=all('[data-tint]');
 const live=()=>s.view===0||s.view===5;
 let s,prev=0,raf,pointer,freeze=false,paused=false,memo='',snapshot,changed=false;
 let audio,carrySpeech,board,observed=null;
 const voice=dubbing(window.trek.samples,(t,end)=>{
  frame.dataset.speech=t?.id||'';
  if(end&&end.id===s.utterance)s.voicePending=false;
 },{bed:11});
 voice.cast(outfits);
 let sound,muted=!read('passage4.sound',true);
 function quiet(){
  if(observed)study?.wait(loading||freeze||dialog.open||mapView.open||paused||s?.view!==0);
  board?.pause(loading||freeze||document.hidden||dialog.open||mapView.open||paused||s?.view!==0);
  const child=frame.querySelector('.practiceBoard');if(child)child.hidden=s?.view!==0;
  if(muted&&s?.voicePending){s.voicePending=false;voice.stop()}
  voice.quiet(muted||loading||freeze||document.hidden||dialog.open||mapView.open||paused||s?.view!==0);
  sound?.quiet(muted||loading||freeze||document.hidden||dialog.open||mapView.open||paused||s?.view!==0);
 }
 function unlock(){
  if(muted||!window.AudioContext||s.view!==0)return;
  audio??=new AudioContext();sound??=soundscape(audio,window.trek.samples);
  voice.unlock(audio);
  quiet();
 }
 watchTripSound(value=>{muted=value;if(!value&&s&&!loading)unlock();quiet()});
 window.addEventListener('storage',e=>{
  if(e.key==='passage4.sound'||!e.key){muted=!read('passage4.sound',true);quiet()}
 });
 const status=['','Mapa hloubky','Normály','Samostatné vrstvy','Předloha','Osvětlení a normály'];
 function ui(){
  const p=s.phase,clear=cleared(s);
  const title=s.mining&&s.board?'Přeskočit těžbu':p==='trade'?'Dál':p==='relief'?'Zpět na cestu':s.mapFocus?'Ukázat mapu':!clear?'Přeskočit boj':p==='summit'?'Serpentiny ↗':['lock','mine','quarry','weigh'].includes(p)?'Nápověda':
   p==='arrive'?'Vystoupit':({marker:'Ke schodům',stamp:'K pečeti',machine:'K vratům',fire:'K ohni',first:'K vlajce',second:'K druhé vlajce',miner:'K předákovi',rock:'K závalu',
   exit:s.descending?(s.index===3?'Do soutěsky':'K odbočce'):s.index===4?'Pro rudu':s.index===5?single?'Na začátek':'Na římsu':'Pokračovat'})[destination(s)];
  const label=s.view?status[s.view]:s.mining&&s.board?'Zával · '+(s.board.removed?.length??0)+' / 6'+(s.board.owner&&s.looks?' · Hráč '+s.board.owner:''):s.training&&!closeup(s)&&p!=='zoom'?boardLabel(s):s.previewProgress&&p==='trail'?'Přeskočeno':p==='relief'?'Mapa hory':closeup(s)||p==='zoom'?'Kamenná vrata · '+gateDone(s)+' / '+gateSteps(s):
   s.descending?'Cesta pro rudu':s.index===3?'Návěstidla · '+s.marks+' / 2':s.index===4?(s.pick?'Krumpáč':'Kamenohrad'):s.index===5?'Zával · '+s.done+' / '+s.total:
   p==='summit'?'Průsmyk':s.skipped?'Boj přeskočen':s.room.enemy+'  ·  '+s.done+' / '+s.total;
  const key=[title,label,s.view,p,s.round,s.line].join(':');
  if(key!==memo){
   memo=key;const pass=$('#passTask'),skipLabel=previewLabel(s);
   pass.hidden=!skipLabel||s.mining&&!!s.board||s.view!==0;pass.textContent=skipLabel;
   go.title=!clear?'Přeskočit boj (P)':title;
   go.textContent=title;go.disabled=clear&&!['arrive','trail','walk','lock','mine','quarry','weigh','trade','summit','relief'].includes(p);
   if(s.seen&&s.mapFound&&!collected){collected=true;if(!preview&&!s.previewProgress)write(pref+'relief-at-pass',true)}
   atlas.hidden=!collected||s.view!==0||p==='relief'||p==='lift';
   $('#explain').textContent=label;
   Object.assign(frame.dataset,{phase:p,room:s.room.id,mode:s.view,done:s.done,round:s.round,line:s.line??''});
   $('#source').textContent=s.board?(s.mining?'Těžba · Zkouška':'Herní souboj · Zkouška'):((closeup(s)||p==='relief')&&!s.view||['duel','hit','reply','victory'].includes(p)?'ImageGen':s.room.steps?'Nano Banana + ImageGen':'Nano Banana 3')+'  /  '+(accelerated?'WebGL':'Canvas');
  }
 }
 function measure(){
  if(!study)return;
  const task=s.phase==='lock'?s.web:s.phase==='weigh'?s.balance:null;
  if(task!==observed){
   observed=task;
   if(!task){study.leave();return}
   if(s.phase==='lock'){
    const owner=task.round.owners[task.ownerId];
    study.focus({room:'T01',kind:'web',owner:task.index,index:s.round,profile:owner.profile,
     layout:task.p.template.id,slots:task.p.unknowns.length,partial:!!owner.submissions||Object.keys(task.answers).length>0});
   }else study.focus({room:'T02',kind:'scales',owner:task.owner,index:task.index,profile:task,
     layout:task.index?'difference':'sums',slots:4,partial:task.places.some(p=>p>=0)});
  }
  if(task&&s.phase==='lock'&&task.round.owners[task.ownerId].assisted)study.hint();
 }
 function paint(){
  if(s)voice.music(approachCue(s.phase,s.mining,s.visit));
  measure();
  const dig=s.mining&&['mine','quarry'].includes(s.phase);
  if(!board&&(s.training&&s.phase==='duel'||dig)){
   const source=s;
   board=(dig?startDig:startBoard)({s,host:frame,options,looks:outfits,bandB:params.get('obor2'),
    play:key=>{
     const cue={kov:'gear',kamen:'chip',vuz:'rumble'}[key];
     if(cue)sound?.cue(s,cue);else sound?.board(key)
    },refresh:ui,save:()=>write(progress(shots[s.shot]),save(s)),
    finish:()=>{
     if(s!==source)return;
     board=null;prev=performance.now();canvas.focus({preventScroll:true});drain();paint();schedule();
    }});
   quiet()
  }
  render(s);effects(fx,s,art);ui()
 }
 function navigate(i){
  if(i>=0&&i<shots.length)location.hash=shots[i];
  else if(single)location.hash=shots[i<0?shots.length-1:0];
  else {
   const extras=[file&&'vystup',looks?'dva':'solo',training()&&'boj=hra',...['obor','obor2','uroven','uroven2'].filter(k=>params.has(k)).map(k=>k+'='+Number(params.get(k)))].filter(Boolean).join('&');
   location.href='Cesta.html'+(extras?'?'+extras:'')+(i<0?'#lake':'#ledge');
  }
 }
 function drain(){
  const list=s.fx.splice(0);
  if(list.includes('save')&&!s.descending){
   write(progress(shots[s.shot]),save(s));
   if(s.index===0&&!preview)rememberSeal(!!looks,s.stamp);
  }
  for(const name of list){
   if(name==='stopSpeech')voice.stop();
   else if(name==='storyDoor'){if(!voice.active)voice.say(s.visit,'door',true)}
   else if(name.startsWith('line:')){
    const part=speechAt(s.visit)[Number(name.slice(5))];
    s.utterance=part?.id;s.voicePending=!!(audio&&!muted&&part);
    if(s.voicePending)voice.say(s.visit,null,true,part.id);
   }
   else if(name.startsWith('say:')){
    const cue=name.slice(4);
    if(s.visit==='R01'&&cue==='start'&&s.greeted&&!audio)unlock();
    if(s.visit==='F03-zaval'&&cue==='finish'&&audio&&!muted){
     s.utterance=speechAt(s.visit).find(part=>part.cue===cue)?.id;
     s.voicePending=!!s.utterance;
    }
    voice.say(s.visit,cue,!voice.active&&((cue==='sign'||cue==='start')&&s.visit==='F03'||s.visit==='R01'&&cue==='start'&&s.phase!=='arrive'));
   }
   else if(name!=='save'&&name!=='advance')sound?.cue(s,name);
  }
  if(list.includes('advance')){
   // A natural cut must not cut off narration. Manual jumps still stop it.
   if(audio&&!muted&&voice.active)carrySpeech=shots[s.shot+1];
   navigate(s.shot+1);
  }
 }
 function loop(now){
  const elapsed=now-prev;
  if(elapsed>=(accelerated?22:34)){
   const dt=clamp(elapsed*.001,0,.32);prev=now;
   if(s.view===5){
    s.time+=dt;
    if(!s.light.manual){
     s.light.x=680-535*Math.cos(s.time*.83);s.light.y=178+63*Math.sin(s.time*1.72);
    }
   }else {stepRoute(s,dt);drain();sound?.move(s)}
   paint();
  }
  schedule();
 }
 function schedule(){
  cancelAnimationFrame(raf);
  if(!board&&!loading&&!freeze&&!document.hidden&&!dialog.open&&!mapView.open&&live()&&!paused)raf=requestAnimationFrame(loop);
 }
 function pause(value){
  paused=value;prev=performance.now();quiet();
  const label=value?'Přehrát':'Zastavit';
  play.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(value?'M6 4l13 8L6 20z':'M8 5v14M16 5v14')+'"/></svg>'+label;
  play.setAttribute('aria-label',label);schedule();
 }
 function color(n){
  s.color=n;s.light.manual=true;tints.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tint===n));paint();
 }
 function layers(){
  const items=[['','Celek'],...slices(s)];
  const btns=items.map(([id,label])=>{
   const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-pressed',s.solo===id);
   b.onclick=()=>{s.solo=id;frame.dataset.solo=!!id;btns.forEach(a=>a.setAttribute('aria-pressed',a===b));paint()};
   return b;
  });
  $('#layers').replaceChildren(...btns);
 }
 function mode(n){
  cancelPointer();
  if(snapshot){Object.assign(s,snapshot);snapshot=null}
  if(n===5||n===4||n===3){
   snapshot={time:s.time,light:s.light,camera:s.camera};
   s.camera={x:W/2,y:H/2,z:1};s.light={x:180,y:175,manual:false};
  }
  s.view=n;s.solo='';s.hover=s.choice=null;frame.dataset.solo=false;
  chooser.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.view===n));
  for(const b of [$('#settings'),$('#restart'),go])b.hidden=n!==0;
  $('#motion').hidden=$('#sliders').hidden=!live();
  $('#face').hidden=n!==5;$('#pose').hidden=n!==5||s.index===5;
  $('#layers').hidden=n!==3;
  if(n===3)layers();
  canvas.style.cursor=live()?'grab':'default';
  prev=performance.now();quiet();schedule();paint();
 }
 let editing,dirty;
 function markNote(){
  if(!s)return;
  $('#comment').classList.toggle('marked',!!review.getNote('vystup',shots[s.shot])?.text.trim());
  if(editing){
   $('#saved').textContent=review.statusText('vystup',editing);
   if(!dirty)note.value=review.getNote('vystup',editing)?.text||'';
  }
 }
 review.connect(markNote);
 async function load(reset=false,view=0){
  study?.leave();observed=null;
  board?.dispose();board=null;
  cancelPointer();
  if(mapView.open)mapView.close();
  if(dialog.open){changed=false;dialog.close()}
  const step=shot(),id=shots[step],i=rooms.findIndex(r=>r.id===baseRoom(id));
  const task=++revision;
  if(i!==s?.index||loading){
   loading=true;quiet();cancelAnimationFrame(raf);
   $('main').inert=true;
   try{
    await decodeRoom(i,art,window.trek.art,()=>task===revision);
    if(task===revision&&outfits){
     await prepareArmour(outfits,i<3);
     if(task===revision)colorCrew(art,outfits);
    }
   }catch(error){
    if(task!==revision)return;
    console.error(error);$('#source').textContent='Chyba načítání';
    return;
   }finally{
    if(task===revision){loading=false;$('main').inert=false}
   }
   if(task!==revision)return;
  }
  if(reset)write(progress(id),null);
  snapshot=null;memo='';
  const doors=params.has('vrata')&&id==='ascent';
  const stops=params.get('vlajky')==='2'?1:0;
  const before=params.has('predvraty')&&id==='ascent';
  const saved=before?{skipped:true,beforeDoor:true}:doors?{skipped:true,position:1e4,closeup:true,lockVersion:2}:
   params.has('stopa')&&id==='gorge'?{skipped:true,position:2.9}:
   params.has('vlajky')&&id==='pass'?{signalVersion:1,marks:stops,position:1e4,balance:{index:stops},mapFound:true}:
   params.has('predak')&&id==='gate'?{position:1e4}:
   params.has('sutiny')&&id==='fork'?{position:1e4}:checkpoint(id);
  // Return visits have separate movement saves. They inherit the earlier
  // encounter result, never the position, the direction or a second reward.
  if(id==='gorge-back'){
   const visit=checkpoint('gorge');
   if(visit?.practiceVictory&&visit.receipt?.outcome==='victory'){
    saved.practiceVictory=true;saved.receipt=visit.receipt;saved.skipped=false;
   }
  }
  const legacy=!!(saved.closeup||saved.balance);
  const players=(saved.puzzleProfiles??(expedition&&!legacy?expedition.puzzleProfiles:previewProfiles())).map(player=>({...player}));
  s=enter(i,{...options,saved,looks,players,descending:id!==baseRoom(id),reduced:media.matches});
  // Walking down from the ledge proves that the return tunnel is open.
  // Never score a skipped stone or write this proof into a maths save.
  if(id==='fork'&&params.get('od')==='ledge'&&!reset&&s.done<s.total){
   s.previewProgress=save(s);s.done=s.total;s.p=s.dest=s.path.nearest(392,649);
   s.phase='trail';s.camera={x:680,y:382.5,z:1};s.removed=[0,1,2,3,4,5];s.selected=undefined;
  }
  if(study){
   s.study=study;if(expedition)s.puzzleProfiles=players;
   if(expedition&&i===1&&!saved.closeup&&!saved.puzzleProfiles&&!s.round)s.playersAtDoor=()=>expedition.puzzleProfiles;
  }
  s.outfits=outfits;s.training=i<=2&&training(id);s.mining=i===5&&training(id);
  s.shot=step;s.visit=Object.keys(trail)[step];
  if(i<2)rememberSeal(!!looks,!preview&&(i===0?s.stamp:!!checkpoint('landing').stamp));
  if(reset||carrySpeech!==id)voice.stop();
  carrySpeech=null;if(s.phase!=='relief'&&i!==4&&i!==0&&(i!==2||s.descending))voice.say(s.visit,'start');
  // An explicit approach already spoke this line. Never queue a voice on the first answer.
  if(s.phase==='relief')voice.say(s.visit,'map');
  if(s.index===3&&s.mapFound&&!s.seen&&s.marks===0&&s.phase==='trail')s.mapFocus=true;
  sound?.change(s);
  $('.logo small').textContent='Kamenohrad  ·  '+(step+1)+' / '+shots.length;
  $('h1').textContent=s.room.name;canvas.setAttribute('aria-label',s.room.name);
  document.title=s.room.name+' · Výstup ke Kamenohradu';
  $('#depth').value=s.dusk*100;$('#power').value=s.power*100;
  $('#pose').textContent=i===5?'':i>=3?'Gesto':'Útok';
  tints.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tint===s.color));
  // A refresh may put the first gesture on the outer fullscreen menu,
  // with no click on the inner canvas until the first answer.
  voice.music(approachCue(s.phase,s.mining,s.visit));
  markNote();mode(view);pause(false);
  if(!audio&&approachCue(s.phase,s.mining,s.visit)===15)unlock();
 }
 window.addEventListener('hashchange',()=>load(false,s?.view));
 $('#prev').onclick=()=>navigate(s.shot-1);$('#next').onclick=()=>navigate(s.shot+1);
 $('#restart').onclick=()=>load(true);
 atlas.onclick=()=>{
  $('#mapView img').src=window.trek.art.relief;
  mapView.showModal();quiet();schedule();
 };
 mapView.onclose=()=>{$('#mapView img').removeAttribute('src');prev=performance.now();quiet();schedule()};
 chooser.forEach(b=>b.onclick=()=>mode(+b.dataset.view));
 tints.forEach(b=>b.onclick=()=>color(+b.dataset.tint));
 $('#power').oninput=e=>{s.power=+e.target.value/100;s.light.manual=true;paint()};
 $('#depth').oninput=e=>{s.dusk=+e.target.value/100;paint()};
 $('#face').onclick=()=>{s.facing*=-1;paint()};
 $('#pose').onclick=e=>{s.replay=!s.replay;e.currentTarget.textContent=s.replay?'Klid':s.index>=3?'Gesto':'Útok';paint()};
 $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('main').requestFullscreen();
 if(!document.fullscreenEnabled)$('#full').hidden=true;
 play.onclick=()=>{if(paused)unlock();pause(!paused)};
 $('#passTask').onclick=()=>{
  if(loading||!s||!previewLabel(s)||!live())return;
  unlock();if(paused)pause(false);
  if(board){board.skip();return}
  study?.skip?.();detail.reset();pointer=null;skipPreview(s);drain();paint()
 };
 window.addEventListener('keydown',e=>{
  if(e.code!=='KeyP'||e.repeat||e.metaKey||e.ctrlKey||e.altKey||!s||s.view||loading||dialog.open||mapView.open||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  e.preventDefault();
  if(board||!cleared(s))go.click();else if(previewLabel(s))$('#passTask').click()
 });
 go.onclick=()=>{unlock();if(paused)pause(false);if(board){board.skip();return}proceed(s);drain();paint()};
 function open(prefs){
  changed=false;$('#review').hidden=prefs;$('#prefs').hidden=!prefs;
  $('dialog h2').textContent=prefs?'Nastavení':s.room.name;
  if(prefs)for(const k of ['quick','peace','limit'])$('#'+k).setAttribute('aria-pressed',k==='limit'?options[k]===20:options[k]);
  else {editing=shots[s.shot];dirty=false;markNote()}
  dialog.showModal();quiet();schedule();if(!prefs)note.focus();
 }
 $('#settings').onclick=()=>open(true);$('#comment').onclick=()=>open(false);
 for(const k of ['quick','peace','limit'])$('#'+k).onclick=e=>{
  options[k]=k==='limit'?(options[k]===20?10:20):!options[k];
  e.target.setAttribute('aria-pressed',k==='limit'?options[k]===20:options[k]);changed=true;
 };
 dialog.onclose=()=>{
  if(editing){review.flush('vystup',editing);editing=null}
  if(changed){
   write(pref+'options',options);
   if(journey&&!expedition){
    const url=new URL(location.href);url.searchParams.set('obor',options.limit);
    history.replaceState(null,'',url);window.dispatchEvent(new Event('kamenohrad-nastaveni'));
   }
   if(!single&&!looks)for(const k of ['limit','quick','peace'])write('passage4.'+(k==='peace'?'noFights':k),options[k]);
   changed=false;load()
  }
  prev=performance.now();quiet();schedule();
 };
 note.oninput=()=>{dirty=true;review.edit('vystup',editing,note.value,s.room.name)};
 $('#review button:last-child').onclick=()=>review.flush('vystup',editing);
 $('#export').onclick=review.download;
 function point(e){
  const b=canvas.getBoundingClientRect();
  return world(s,clamp((e.clientX-b.left)/b.width)*W,clamp((e.clientY-b.top)/b.height)*H);
 }
 function hover(x,y,down,tolerance=1){
  const [sx,sy]=project(s,x,y);
  const dx=s.phase==='mine'?host('workBoard').x-host('battle').x:0;
  s.choice={x:(sx-dx)*1280/W,y:sy*1280/W,down};
  s.hover=target(s,x,y,tolerance);canvas.style.cursor=s.hover!==null||s.phase==='summit'||s.phase==='relief'?'pointer':'grab';
 }
 function light(x,y){if(journey&&s.view===0)return;s.light={x,y,manual:true};if(paused)paint()}
 function act(k,x,y){
  if(paused)pause(false);
  press(s,k,x,y);
  drain();paint();
 }

 function nearby(k){
  if(k==null||s.view!==0)return;
  const tile=([x,y],size)=>{
   const [px,py]=project(s,x,y);
   return {x:px,y:py,w:size*s.camera.z,h:size*s.camera.z};
  };
  if(s.index===0&&active(s)&&cleared(s)&&['stamp','exit'].includes(k))return tile(goal(s,k),k==='stamp'?86:106);
  if(s.phase==='lock'){
   const n=/^n[0-9]+$/.test(k);
   const point=n?tiles(s.web)[+k.slice(1)]:sockets(s.web)[k];
   if(point)return tile(point,n?70:78);
  }
  if(s.phase==='weigh'&&/^weight[0-3]$/.test(k)){
   const index=+k.at(-1);
   return tile(balanceView(s).stones[index],s.balance.places[index]<0?114:82);
  }
  if(s.phase==='mine'||s.phase==='duel'){
   const x=s.phase==='mine'?host('workBoard').x:host('battle').x;
   return {x,y:188*W/1280,w:133*W/1280,h:78*W/1280};
  }
 }
 canvas.onpointerdown=e=>{
  if(board||!live()||pointer||e.button!==0)return;
  unlock();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  const [x,y]=point(e),tol=e.pointerType==='touch'?clamp(890/canvas.clientWidth,1,1.65):1;
  if(e.pointerType==="touch"&&detail.focus(e,nearby(target(s,x,y)))){
   s.hover=null;s.choice=null;return;
  }
  hover(x,y,true,tol);
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,tol,k:s.hover,phase:s.phase};
 };
 canvas.onpointermove=e=>{
  if(!live()||pointer&&pointer.id!==e.pointerId)return;
  const [x,y]=point(e);
  if(pointer){
   if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>7)pointer.drag=true;
   if(pointer.drag){
    if(s.view===0&&s.phase==='lock'&&/^n\d+$/.test(pointer.k)){
     s.drag={i:+pointer.k[1],x,y};if(paused)paint();
    }else if(s.view===0&&s.phase==='weigh'&&/^weight[0-3]$/.test(pointer.k)){
     const unit=W/(canvas.getBoundingClientRect().width*s.camera.z);
     s.drag={weight:+pointer.k.at(-1),x,y,over:dropWeight(s,x,y,10*unit)};if(paused)paint();
    }else light(x,y);
   }
  }else if(s.view===5)light(x,y);
  else {hover(x,y,false);if(paused)paint()}
 };
 canvas.onpointerup=e=>{
  if(!pointer||e.pointerId!==pointer.id)return;
  const {drag,tol,k,phase}=pointer,coin=s.drag;pointer=null;s.drag=null;
  const [x,y]=point(e),width=canvas.getBoundingClientRect().width;
  detail.reset();hover(x,y,false,tol);
  if(coin?.weight!=null){
   const unit=W/(width*s.camera.z);
   // A fingertip can move slightly between the final pointermove and lift.
   const latched=coin.over?.startsWith('pan')&&Math.hypot(x-coin.x,y-coin.y)<=18*unit;
   const key=latched?coin.over:dropWeight(s,x,y,10*unit);
   if(phase===s.phase&&key){s.balance.selected=coin.weight;act(key,x,y)}else paint();
   return;
  }
  if(coin){
   const key=dropKey(s.web,x,y,10*W/(width*s.camera.z));
   if(key&&phase===s.phase){s.web.focus=key;act(k,x,y)}
   else paint();
   return;
  }
  if(s.view===5||drag&&!journey){light(x,y);return}
  if(phase!==s.phase)return;
  if(s.hover===null&&!['summit','arrive','relief'].includes(s.phase)){
   if(s.light.manual){s.light.manual=false;paint()}
  }
  else if(k===s.hover)act(k,x,y);
 };
 function cancelPointer(){detail.reset();pointer=null;if(!s)return;s.drag=null;s.hover=null;s.choice=null}
 canvas.onpointercancel=cancelPointer;
 canvas.onlostpointercapture=()=>{if(pointer)cancelPointer()};
 canvas.onpointerleave=()=>{if(s&&!pointer)s.hover=s.choice=null};
 canvas.ondblclick=e=>{if(s.view===5||target(s,...point(e))===null)s.light.manual=false};
 document.addEventListener('keydown',e=>{
  if(board||loading||!live()||dialog.open||mapView.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea'))return;
  if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();pause(!paused);return}
  if(s.view!==0)return;
  if(e.key==='Home'){e.preventDefault();load(true);return}
  if(s.phase==='quarry'&&/^[1-6]$/.test(e.key)){e.preventDefault();unlock();act('chunk'+(+e.key-1));return}
  if(s.phase==='weigh'&&(/^[1-4]$/.test(e.key)||['ArrowLeft','ArrowRight','Backspace'].includes(e.key))){
   e.preventDefault();unlock();act(({ArrowLeft:'pan0',ArrowRight:'pan1',Backspace:'tray'})[e.key]||'weight'+(+e.key-1));return;
  }
  if(s.phase==='trade'&&e.key==='Enter'&&!e.target.matches('button')){e.preventDefault();unlock();act('listen');return}
  if(['lock','duel','mine'].includes(s.phase)&&/^[1-9]$/.test(e.key)){
   const index=Number(e.key)-1;
   if(index<(s.phase==='lock'?s.web.options.length:3)){unlock();act('n'+index)}
   return;
  }
  if(s.phase==='lock'&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();const w=s.web,keys=w.p.unknowns;
   w.focus=keys[(keys.indexOf(w.focus)+keys.length+(e.key==='ArrowRight'?1:-1))%keys.length];
   s.idle=0;s.help=-20;paint();return;
  }
  if(s.phase==='lock'&&['Backspace','Delete'].includes(e.key)){
   e.preventDefault();act(s.web.focus);return;
  }
  if(e.key==='Enter'&&!e.target.matches('button')){
   unlock();if(active(s))act(destination(s),...goal(s));
   else if(['summit','arrive','relief'].includes(s.phase))act(null);
  }
  if(active(s)&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();if(paused)pause(false);
   unlock();engage(s,'ground',s.path.at(s.p+(e.key==='ArrowRight'?.36:-.36)));
  }
 });
 function suspend(v){freeze=v;prev=performance.now();schedule();quiet()}
 document.addEventListener('visibilitychange',()=>suspend(document.hidden));
 window.onpagehide=()=>suspend(true);window.onpageshow=()=>suspend(false);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();suspend(true)});
 canvas.addEventListener('webglcontextrestored',()=>location.reload());
 media.addEventListener('change',()=>{s.reduced=media.matches;paint()});
 window.trailStudy=Object.freeze({debug:()=>structuredClone({id:s.room.id,manualLight:s.light.manual,reviewVersion:['R01','T01','T02','F03','F03-zaval','F01'].includes(s.visit)?4:2,mapFound:s.mapFound,mapFocus:s.mapFocus,mapSpot:s.mapFound?goal(s,'map'):null,seen:s.seen,leaving:s.index===0&&(s.intent==='exit'||s.p>=s.path.times[s.room.zones.find(o=>o.id==='sealStep').at]-.03),training:s.training,mining:s.mining,opened:s.index===5&&(s.done===s.total||!!s.previewProgress),board:s.board,receipt:s.receipt,cleared:cleared(s),phase:s.phase,position:s.path.at(s.p),done:s.done,total:s.total,
  u:s.t,line:s.line,looks:s.looks,boardX:host(s.index===5?'workBoard':'battle').x,quarry:s.index===5?available(s).map(z=>({id:z.id,point:project(s,...z.center)})):null,selected:s.selected,balance:s.balance&&{...s.balance,...balanceView(s),over:s.drag?.over},visit:s.visit,stamp:s.stamp,badge:s.badge,speaking:frame.dataset.speech,skipped:s.skipped,lit:s.lit,round:s.round,angle:s.angle,websDone:s.index===1?gateDone(s):null,marks:s.marks,pick:s.pick,web:s.web&&{...s.web,tiles:tiles(s.web),slots:sockets(s.web)},question:!s.board&&['mine','duel'].includes(s.phase)?current(s):null,goal:goal(s),camera:s.camera})});
 await load(false,params.has('postavy')?5:params.has('stavy')?3:0);
 if(!s)return;
 document.body.dataset.ready=accelerated?'webgl':'canvas';
}
boot().catch(e=>{console.error(e);$('#source').textContent='Chyba načítání'});
