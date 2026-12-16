import {mountPanel} from './stezka/dolovani.js';
import {recoverable} from './revize/obnova.js';
import {routeLink} from './stezka/prejezd.js';
import {openFight,openMining} from './revize/boj/portal.js';
import {gameBoards,studyClock,tripHost,readProgress,writeProgress,watchTripSound} from './pribeh/zaznam.js';
import {rollingStock} from './dvojice/dilny.js';
import {decodeTrail} from './stezka/layers.js';
import {prepareParty,expedition,selectedLooks} from './dvojice/cesta.js';
import {setupReview} from './review-dialog.js';
import {families,rooms,lookup,groupRooms,storyIDs} from './catalog.js';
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
const saved=(k,d)=>readProgress('passage4.'+k,d);
const store=(k,v)=>writeProgress('passage4.'+k,v);
icon('prev','next');
const art=loadArt(),pkg={journey:()=>import('./journey.js'),lake:()=>import('./lake.js'),cubes:()=>import('./cubes.js'),rails:()=>import('./rails.js'),lift:()=>import('./lift.js'),forge:()=>import('./forge.js')};
const done=new Set(saved('done',[])),dialog=$('#panel'),content=$('#content'),canvas=$('canvas');
let room,active,state,manual=false,version=0,audible=saved('sound',true),arrival=null;
const params=new URLSearchParams(location.search);
let noFights=saved('noFights',false),quick=saved('quick',false),pair=params.has('dva')||!params.has('solo')&&saved('pair',false),limit=saved('limit',10);
if([10,20].includes(+params.get('obor')))limit=+params.get('obor');
const journal=saved('journal',{}),memory={};
const secondLimit=()=>pair&&[10,20].includes(+params.get('obor2'))?+params.get('obor2'):limit;
const legacyKey=r=>r.id+(['ledge','guardian','mine'].includes(r.id)&&gameBoards(r.id)?'.hra':'')+(r.id==='lake'?'.'+limit+(pair?'.2':'.1')+(secondLimit()!==limit?'.'+secondLimit():''):r.kind==='journey'?'.'+limit+(quick?'.q':'.f')+(pair?'.2':''):'');
// One physical visit per expedition, regardless of mid-trip promotions.
// Author samples remain separate by band, mode and party.
const inFamily=!!tripHost()?.expedition;
const key=r=>inFamily?'expedition.'+r.id:legacyKey(r);
const button=(txt,fn,selected)=>{const b=el('button',txt);b.onclick=fn;if(selected!==undefined)b.setAttribute('aria-pressed',String(selected));return b};
function go(id){
 if(dialog.open)dialog.close();
 const query=new URLSearchParams(location.search);
 // The single-file Cesta.html also works by itself. Only the linked edition
 // and the local preview server have the six new scenes next to it.
 const linked=document.body.hasAttribute('data-tour')||query.has('vystup')||(location.protocol!=='file:'&&!query.has('puvodni'));
 if(linked&&storyIDs.slice(2,8).includes(id)){
  location.href=routeLink('Vystup.html?z=jezera&cesta'+(pair?'&dva':'&solo')+'#'+id,room?.id);
  return;
 }
 if(linked&&id==='bridge'){location.href=routeLink('Most-v3.html?cesta'+(pair?'&dva':'&solo')+'#a-build-1',room?.id);return}
 if(linked&&id==='city'){
  const origin=room?.id==='return'?params.get('od'):'';
  const terrace=/^K00(?:-[\w-]+)?$/.test(origin)?origin:'K00';
  location.href=routeLink('Scenar.html#'+(pair?'dva':'hra')+'/'+terrace,room?.id);return
 }
 if(linked&&id==='pier'&&(pair||query.has('solo'))){location.href='Odpluti.html?'+(pair?'dva':'solo');return}
 if(room.id!==id){arrival={id,from:room.id};location.hash=id}
}
function skip(d){const arr=groupRooms(room.group);const i=room.order+d;go(arr[(i+arr.length)%arr.length].id)}
$('#prev').onclick=()=>skip(-1);$('#next').onclick=()=>skip(1);
function refresh(){
 const {group,id,order}=room;
 $('#modes').replaceChildren(...Object.entries(families).map(([k,f])=>{
  const b=button('',()=>{if(k!==group)go(k==='journey'?lookup(saved('resume','pier')).id:k+'-1')},k===group);
  b.title=f.label;b.setAttribute('aria-label',f.label);
  let img=el('img');img.src=src(f.icon);img.alt='';b.append(img,el('span',f.label));return b;
 }));
 $('#place').textContent=room.name;
 const list=groupRooms(group);
 $('#levels').replaceChildren(...(group==='journey'?[button((order+1)+' / '+list.length,()=>$('#map').click())]:list.map((r,i)=>{
  const b=button(String(i+1),()=>go(r.id),r===room);b.classList.toggle('done',done.has(key(r)));return b;
 })));
 $('#next').classList.toggle('lit',done.has(key(room)));
 canvas.setAttribute('aria-label',room.name);mark();
}
function pause(){
 studyClock()?.hold?.('manual',manual||dialog.open);
 $('#resume').hidden=!manual;icon('pause',manual?'resume':'pause');
 $('#pause').title=manual?'Pokračovat':'Pozastavit';$('#pause').setAttribute('aria-label',$('#pause').title);
 active?.pause(manual||dialog.open||document.hidden);
}
async function load(){
 studyClock()?.leave();
 const v=++version;
 active?.close();active=null;manual=false;state=null;pause();$('#skipFight').hidden=true;
 room=lookup(location.hash.slice(1)||saved('resume','pier'));
 if(room.group==='journey')store('resume',room.id);
 refresh();$('#pending').hidden=false;
 try{
  const {kind,id,level}=room;
  const [images,mod]=await Promise.all([art,pkg[kind]()]);
  const trail=['ledge','guardian','mine','return'].includes(id);
  const training=gameBoards(id);
  const linkedParty=(trail||['cubes','rails','forge'].includes(kind))&&!params.has('puvodni')?selectedLooks(pair):null;
  if(kind==='rails')await rollingStock(images);
  if(linkedParty)await prepareParty(images,linkedParty,id==='ledge'||id==='guardian');
  const localArt=trail&&linkedParty?await decodeTrail(images,id):images;
  if(v!==version)return;
  state=mod.notes?.[level];
  const arriving=arrival?.id===id,from=arriving?arrival.from:(params.get('od')||'');
  arrival=null;
  const name=key(room);
  const props={party:linkedParty?expedition(localArt,linkedParty):null,id,arriving,from,memory,quick,pair,limit,secondLimit:secondLimit(),noFights,
    backtrack:id==='ledge'&&from==='bridge'||id==='guardian'&&from==='mine',
    openMining:training&&linkedParty&&id==='mine'?settings=>mountPanel(canvas.parentElement,host=>recoverable(openMining,{room:'F02',host,looks:linkedParty,limit,bandB:params.get('obor2'),
     activity:'mine',continuous:true,keepVisible:true,speed:true,...settings})):null,
    openBattle:training&&linkedParty&&['ledge','guardian'].includes(id)?settings=>
     recoverable(openFight,{room:id==='ledge'?'T03':'F02',host:canvas.parentElement,looks:linkedParty,limit,bandB:params.get('obor2'),...settings}):null,
    offerSkip:(available,label='Přeskočit boj')=>{
     if(v!==version)return;
     const b=$('#skipFight');
     b.hidden=!available;b.title=label+' (P)';b.setAttribute('aria-label',label);
     b.querySelector('span').textContent=label;
    },
    saved:journal[name]??(inFamily?journal[legacyKey(room)]:undefined),save:value=>{if(v===version){journal[name]=value;store('journal',journal)}},
    travel:next=>{if(v===version){go(next)}},
    next:()=>{if(v===version)skip(1)}
  };
  active=stage(canvas,localArt,room,api=>{api.talk?.cast(linkedParty||(kind==="lake"?selectedLooks(pair):null));return mod[kind]({...api,...props})},what=>{
   if(what==='win'){done.add(name);store('done',[...done]);refresh()}
  });
  $('#pending').hidden=true;pause();
 }catch(e){console.error(e);$('#pending span').textContent='Obnovit stránku';$('#pending').onclick=()=>location.reload()}
}
function audioLabel(){icon('mute',audible?'on':'off');$('#mute').setAttribute('aria-pressed',String(audible))}
audioLabel();if(!audible)toggleSound(false);
watchTripSound(mute=>{
 if(audible===!mute)return;
 audible=!mute;toggleSound(audible);audioLabel();
});
$('#mute').onclick=()=>{audible=!audible;store('sound',audible);toggleSound(audible);audioLabel()};
$('#skipFight').onclick=()=>{manual=false;pause();active?.skipFight()};
$('#hint').onclick=()=>{manual=false;pause();active?.hint()};

$('#pause').onclick=$('#resume').onclick=()=>{manual=!manual;pause()};
$('#reset').onclick=()=>{delete journal[key(room)];store('journal',journal);done.delete(key(room));store('done',[...done]);load()};
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();load()});
document.addEventListener('visibilitychange',pause);
window.addEventListener('blur',()=>{for(const key of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','d','w','s'])active?.key(key,false)});
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
 if(dialog.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(type==='keydown'&&!e.repeat){
   if(e.key==='Escape')$('#pause').click();
   if(e.key==='?')$('#hint').click();
   if(e.code==='KeyP'&&!$('#skipFight').hidden&&!e.target.closest?.('input,textarea,select,[contenteditable]')){e.preventDefault();$('#skipFight').click()}
 }
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','d','s','w'].includes(e.key)){active?.key(e.key,type==='keydown');e.preventDefault()}
});
function openPanel(title,wide=false){
 $('#title').textContent=title;dialog.classList.toggle('wide',wide);content.replaceChildren();dialog.showModal();dialog.scrollTop=0;pause()
}
const {mark,at:noteAt}=setupReview('v4',{room:()=>room,hint:()=>state,openPanel,dialog,content,button,el,pause});

$('#map').onclick=()=>{
 openPanel('Od jezera k bráně',true);

 const opts=el('div','','row');
 for(const [k,val,label]of [['quick',quick,'Krátká ukázka'],['pair',pair,'Dva hráči'],['limit',limit===20,'Do 20'],['noFights',noFights,'Bez soubojů']]){
  const b=button(label,()=>{
   if(k==='noFights'){noFights=!noFights;store('noFights',noFights)}
   if(k==='quick'){quick=!quick;store('quick',quick)}
   if(k==='pair'){pair=!pair;store('pair',pair)}
   if(k==='limit'){limit=limit===10?20:10;store('limit',limit)}
   if(k==='pair'||k==='limit'){
    const url=new URL(location.href);
    url.searchParams.delete(pair?'solo':'dva');url.searchParams.set(pair?'dva':'solo','');
    if(k==='limit')url.searchParams.set('obor',limit);
    history.replaceState(null,'',url);
    // replaceState emits neither hashchange nor load. Persist the selection
    // now, even when the very next action is Reload or Místa → Pokračovat.
    window.dispatchEvent(new Event('kamenohrad-nastaveni'));
   }
   dialog.close();load();
  },val);b.className='option';opts.append(b)
 }
 content.append(opts);
 for(const [k,f] of Object.entries(families)){
  content.append(el('h2',f.label));const row=el('div','','chapter-grid');
  for(const r of groupRooms(k)){
   const b=button('',()=>go(r.id),r===room),im=el('img');im.alt='';im.src=src(r.icon==='crab'?'jetty':r.icon);
   b.append(im,document.createTextNode((r.order+1)+' · '+r.name));
   if(done.has(key(r)))b.append(el('b','✓'));
   if(noteAt(r.id)?.text?.trim())b.append(el('span','●'));
   row.append(b)
  }
  content.append(row)
 }
};
window.lab=Object.freeze({debug:()=>active?.debug()});
load();
