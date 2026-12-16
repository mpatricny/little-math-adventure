import {routeLink} from '../silverpond-passage-v4/stezka/prejezd.js';
import {readProgress,writeProgress,watchTripSound,studyClock,tripHost} from '../silverpond-passage-v4/pribeh/zaznam.js';
import {prepareParty,expedition,selectedLooks} from '../silverpond-passage-v4/dvojice/cesta.js';
import {families,parseRoute,rooms} from './catalog.js';
import {src,stage,loadArt,toggleSound} from './stage.js';
const $=s=>document.querySelector(s);
const el=(tag,txt,cls)=>{let e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
const pict={
 map:'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17M15 5v17',
 comment:'M6 17H4q-2 0-2-2V5q0-2 2-2h16q2 0 2 2v10q0 2-2 2h-8l-6 5ZM7 8h10M7 12h6',
 on:'M3 9h4l5-5v16l-5-5H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
 off:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M22 9l-6 6',
 close:'M5 5l14 14M19 5L5 19',hint:'M9 21h6M10 17h4Q14 15 17 12a7 7 0 1 0-10 0Q10 15 10 17ZM10 8q0-2 2-2',
 reset:'M4 10a8.6 8.6 0 1 1 1 7M4 4v6h6',pause:'M6 4h3v16H6zM15 4h3v16h-3z',resume:'M6 3l14 9-14 9z',next:'M4 12h16M13 5l7 7-7 7'
};
function icon(id,k=id){$('#'+id).innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+pict[k]+'"/></svg>'}
for(const k of Object.keys(pict))if($('#'+k))icon(k);
for(const im of document.querySelectorAll('[data-art]'))im.src=src(im.dataset.art);
const saved=(k,d)=>readProgress('kamenohrad3.'+k,d);
const store=(k,v)=>writeProgress('kamenohrad3.'+k,v);
const done=new Set(saved('done',[])), dialog=$('#panel'), content=$('#content'), canvas=$('canvas');
const art=loadArt(), pkg={a:()=>import('./variants/a.js'),b:()=>import('./variants/b.js'),c:()=>import('./variants/c.js'),walk:()=>import('./walk.js')};
let route,room,active,state,manual=false,version=0,audible=saved('sound',true),flush=null;
let arrival=null,party,resetting=false;
const bridgeKey=()=> 'prvni-most.v2.'+(new URLSearchParams(location.search).has('dva')?'dva':'solo');
const linkedRoute=()=>window.chapterReview&&new URLSearchParams(location.search).has('cesta')&&room.id==='a-build-1';
const button=(txt,fn,selected)=>{const b=el('button',txt);b.onclick=fn;if(selected!==undefined)b.setAttribute('aria-pressed',String(selected));return b};
function go(id){if(dialog.open)dialog.close();if(room.id!==id)location.hash=id}
function refresh(){
 const {kind,letter,level}=route;
 $('#modes').replaceChildren(...Object.entries(families).map(([k,f])=>{
  const b=button('',()=>{if(k!==kind)go((f.titles[letter]?letter:'a')+'-'+k+'-1')},k===kind);
  b.title=f.label;b.setAttribute('aria-label',f.label);
  let img=el('img');img.src=src(f.icon);img.alt='';b.append(img,el('span',f.label));return b;
 }));
 const f=families[kind];
 $('#editions').replaceChildren(...Object.keys(f.titles).map(l=>{
   const b=button(kind==='walk'?(l==='a'?'I':'II'):l.toUpperCase(),()=>go(l+'-'+kind+'-'+(level+1)),letter===l);
   b.title=f.titles[l];return b
 }));
 $('#place').textContent=f.titles[letter];
 $('#levels').replaceChildren(...(kind==='walk'?[]:Array.from({length:f.count},(_,i)=>{
   const id=letter+'-'+kind+'-'+(i+1),b=button(String(i+1),()=>go(id),level===i);b.classList.toggle('done',done.has(id));return b;
 })));
 $('#next').classList.toggle('lit',done.has(room.id));
 canvas.setAttribute('aria-label',room.name);
 mark();
}
function pause(){
 studyClock()?.hold?.('manual',manual||dialog.open);
 $('#resume').hidden=!manual;icon('pause',manual?'resume':'pause');
 $('#pause').title=manual?'Pokračovat':'Pozastavit';$('#pause').setAttribute('aria-label',$('#pause').title);
 active?.pause(manual||dialog.open||document.hidden);
}
async function load(){
 const v=++version;
 active?.close();active=null;manual=false;state=null;pause();
 route=parseRoute(location.hash.slice(1));room=rooms.find(r=>r.id===route.id);
 refresh();$('#pending').hidden=false;$('#passTask').hidden=true;
 try{
  const {kind,letter,id}=route;
  const [images,mod]=await Promise.all([art,pkg[kind==='walk'?'walk':letter]()]);
  const params=new URLSearchParams(location.search);
  const looks=linkedRoute()?selectedLooks(params.has('dva')):null;
  if(looks){
   await prepareParty(images,looks);
   for(const key of Object.keys(window.__layers).filter(k=>k.startsWith('T03'))){
    if(images[key])continue;
    const im=new Image();im.src=window.__layers[key];await im.decode();images[key]=im;
   }
  }
  if(v!==version)return;
  party?.dispose();party=looks?expedition(images,looks):null;
  state=mod.notes?.[kind]?.[kind==='walk'?+(letter==='b'):route.level];
  const fromLift=arrival===id;arrival=null;
  const track=linkedRoute(),backFromVein=['guardian','mine'].includes(params.get('od'));
  const bridgeRun=track&&!resetting?(backFromVein?{...saved(bridgeKey(),{}),open:true}:saved(bridgeKey(),null)):null;
  resetting=false;
  const study=track&&!bridgeRun?.open?studyClock():null;
  active=stage(canvas,images,route,api=>{api.talk?.cast(looks);return mod[kind](Object.assign(api,{party,bridgeRun,study,crossingFromRight:!!(track&&backFromVein&&bridgeRun?.open),
   rememberBridge:data=>{if(v===version&&track)store(bridgeKey(),data)},
   toLedge:()=>{if(v===version&&track)toLedge()},toVein:()=>{if(v===version&&linkedRoute())toVein()}}),letter,next=>{if(v===version){arrival=next;go(next)}},fromLift)},(what)=>{
    if(what==='win'){$('#passTask').hidden=true;done.add(id);store('done',[...done]);refresh()}
  });
  $('#passTask').hidden=!linkedRoute()||!!bridgeRun?.open;$('#pending').hidden=true;pause();
 }catch(e){console.error(e);$('#pending span').textContent='Obnovit stránku';$('#pending').onclick=()=>location.reload()}
}
function audioLabel(){icon('mute',audible?'on':'off');$('#mute').setAttribute('aria-pressed',String(audible))}
audioLabel();if(!audible)toggleSound(false);
watchTripSound(mute=>{
 if(audible===!mute)return;
 audible=!mute;toggleSound(audible);audioLabel();
});
$('#mute').onclick=()=>{audible=!audible;store('sound',audible);toggleSound(audible);audioLabel()};
$('#passTask').onclick=()=>{
 if(!linkedRoute()||!active)return;
 studyClock()?.skip?.();manual=false;pause();active.skipTask();$('#passTask').hidden=true;
};
$('#hint').onclick=()=>{manual=false;pause();active?.hint()};
function returnTo(id){location.href=routeLink('Cesta.html?most'+(new URLSearchParams(location.search).has('dva')?'&dva':'&solo')+'#'+id,'bridge')}
function toVein(){returnTo('guardian')}
function toLedge(){returnTo('ledge')}
$('#next').onclick=()=>{
 if(linkedRoute()){toVein();return}
 go(rooms[(rooms.indexOf(room)+1)%rooms.length].id)
};
$('#pause').onclick=$('#resume').onclick=()=>{manual=!manual;pause()};
$('#reset').onclick=()=>{if(linkedRoute()){store(bridgeKey(),null);resetting=true}load()};
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();load()});
document.addEventListener('visibilitychange',pause);
window.addEventListener('blur',()=>{for(const key of ['ArrowLeft','ArrowRight','a','d'])active?.key(key,false)});
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
 if(dialog.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(type==='keydown'&&!e.repeat){
   if(e.key==='Escape')$('#pause').click();
   if(e.key==='?')$('#hint').click();
   if(e.code==='KeyP'&&!$('#passTask').hidden&&!e.target.closest?.('input,textarea,select,[contenteditable]')){e.preventDefault();$('#passTask').click()}
 }
 if(route.kind==='walk'&&['ArrowLeft','ArrowRight','a','d'].includes(e.key)){active?.key(e.key,type==='keydown');e.preventDefault()}
});
function openPanel(title,wide=false){
 $('#title').textContent=title;dialog.classList.toggle('wide',wide);content.replaceChildren();dialog.showModal();dialog.scrollTop=0;pause()
}
let mark,noteAt;
if(window.chapterReview){
 ({mark,at:noteAt}=window.chapterReview('v3',{room:()=>room,hint:()=>state,openPanel,dialog,content,button,el,pause}));
}else{
dialog.onclose=()=>{flush?.();flush=null;pause()};
const offline=location.protocol==='file:'||!!window.__layers;
const memo=saved('notes',{});
noteAt=id=>memo[id];
mark=()=>{$('#comment').classList.toggle('marked',!!memo[room?.id]?.text?.trim())}
let chain=Promise.resolve();
if(!offline)chain=fetch('/api/comments').then(r=>r.json()).then(data=>{
 for(const note of Object.values(data.notes))if(!memo[note.roomId]?.pending)memo[note.roomId]=note;
 store('notes',memo);mark();
}).catch(()=>{});
function exportNotes(){
 flush?.();
 const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,notes:Object.fromEntries(Object.entries(memo).map(([id,n])=>['v3:'+id,n]))},null,2)],{type:'application/json'}));
 a.download='kamenohrad-poznamky.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('#comment').onclick=()=>{
 const {id,name,concept}=room;
 openPanel(name);
 const input=el('textarea'),label=el('label','Poznámka k této úloze'),status=el('p','','faint');
 input.id='text';input.maxLength=20000;label.htmlFor='text';input.value=memo[id]?.text||'';
 let timer,dirty=false;
 function save(){
  clearTimeout(timer);if(!dirty)return;dirty=false;
  const note={worldId:'v3',roomId:id,roomName:name,concept,text:input.value,updatedAt:new Date().toISOString(),editId:Date.now()+'-'+Math.random(),pending:!offline};
  memo[id]=note;const ok=store('notes',memo);mark();
  const fallback=ok?'Uloženo v prohlížeči':'Použijte export poznámek';
  status.textContent=offline?fallback:'Ukládám…';
  if(!offline)chain=chain.then(async()=>{
   try{
    const r=await fetch('/api/comments',{method:'POST',keepalive:true,headers:{'content-type':'application/json','x-world-lab':'comments-v1'},body:JSON.stringify(note)});
    if(!r.ok)throw Error();
    const res=await r.json();if(memo[id]===note){memo[id]=res.note;store('notes',memo);status.textContent='Uloženo v projektu'}
   }catch{status.textContent=fallback}
  });
 }
 flush=save;
 input.oninput=()=>{dirty=true;status.textContent='…';clearTimeout(timer);timer=setTimeout(save,480)};
 const row=el('div','','row');row.append(button('Uložit',()=>{dirty=true;save()}),button('Exportovat vše',exportNotes));
 content.append(el('p',state||''),label,input,row,status);input.focus();
};
window.addEventListener('pagehide',()=>flush?.());
}
const chapter=window.__chapter?Promise.resolve(window.__chapter):fetch('chapter.tsv').then(r=>r.text()).catch(()=>'');
const routeIds={S1:'build-1',S2:'build-2',S3:'build-3',S4:'build-4',S5:'build-5',K1:'rail-1',K2:'rail-2',K3:'rail-3'};
$('#map').onclick=async()=>{
 openPanel('Průchod horou',true);
 content.append(el('p','54 míst a přechodů · 28 hlavních soubojů + 2 vedlejší · odhad 787 příkladů na přímé cestě. Zlaté řádky označují velké střety. V ukázce jsou hratelné tři podoby dvou hlavolamů a dvě volné místnosti.','faint'));
 const tabs=el('div','','row'),table=el('table');content.append(tabs,table);
 const data=(await chapter).trim().split('\n').slice(1).map(l=>l.split('\t'));
 const acts={I:'Podhůří',K:'Město',II:'Horní štoly',III:'Doly',IV:'Archiv',V:'Hlubina',X:'Odbočky',live:'Hratelné'};
 function show(act){
  table.replaceChildren();for(const b of tabs.children)b.classList.toggle('current',act===b.dataset.act);
  const h=el('tr');for(const txt of ['Místo a cesty','Souboj','Práce','Úkol a změna ve světě'])h.append(el('th',txt));table.append(h);
  for(const [a,id,place,links,enemy,n,m,puzzle,action]of data){
   const playable=routeIds[puzzle]?['a','b','c'].map(k=>k+'-'+routeIds[puzzle]):id==='P00'?['a-walk-1']:id==='M00'?['b-walk-1']:[];
   if(act==='live'?!playable.length:act&&a!==act)continue;
   const tr=el('tr','',+n>=28?'milestone':'');
   const name=el('td',id+' · '+place);name.append(el('em',links.replaceAll(',', ' · ')));
   const fight=el('td',enemy);if(+n)fight.append(el('b','  '+n));
   const task=el('td',+m?m:'–');if(puzzle!=='–')task.append(el('em',puzzle));
   const effect=el('td',action);
   if(playable.length){
    const row=el('div','','row demos');
    for(const key of playable){
     const b=button(playable.length>1?key[0].toUpperCase():'Vstoupit',()=>go(key),key===room.id);
     b.title=rooms.find(r=>r.id===key).name;
     if(noteAt(key)?.text?.trim())b.classList.add('noted');
     row.append(b);
    }
    effect.append(row);
   }
   tr.append(name,fight,task,effect);table.append(tr);
  }
 }
 for(const a of ['','live','I','K','II','III','IV','V','X']){
  const b=button(acts[a]||'Vše',()=>show(a));b.dataset.act=a;tabs.append(b);
 }
 show('');
};
window.lab=Object.freeze({debug:()=>active?.debug()});
load();
