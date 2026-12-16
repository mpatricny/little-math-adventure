// The playable route shares each room's renderer, decisions and save format with
// the review book. No author controls, review history or microphone are mounted.
const frame = document.querySelector('iframe');
const retry = document.querySelector('#retry');
const warning = document.querySelector('output');
const faults = new Set();
function saveWarning(channel, failed) {
  if (failed) faults.add(channel);
  else faults.delete(channel);
  warning.hidden = !faults.size;
}
const args = new URLSearchParams(location.search);
const family=document.documentElement.hasAttribute('data-family');
const integrated=document.documentElement.hasAttribute('data-public');
let expedition,resumeProfile,account;
if(integrated){
 const host=window.frameElement?.mountain;
 if(!host)throw Error('Otevři Zyxovu loď.');
 window.returnToShip=()=>host.close();
 const {openParty}=await import('./browser.js');
 account=openParty(host,saveWarning);
 if(account.count===1)args.set('solo','');else args.delete('solo');
}
if(family){
  const host=document.querySelector('#dressing');
  frame.hidden=true;host.hidden=false;
  try{
    const partyModule=await import('./rodina.js');
    const {connectParty}=partyModule;
    resumeProfile=partyModule.resumeProfile;
    expedition=await connectParty(host,saveWarning,args,account);
  }catch{
    retry.hidden=false;retry.onclick=()=>location.reload();
    throw Error('Profily nejsou dostupné.');
  }
  host.hidden=true;frame.hidden=false;
  expedition.profiles.forEach(({band},i)=>{
    args.set(i?'obor2':'obor',band==='E'?'20':'10');
    args.set(i?'uroven2':'uroven',band==='E'?'3':'2');
  });
}
const team = args.has('solo') ? 'solo' : 'dva';
const field = key => args.get(key) === '20' ? '20' : '10';
const tier = key => ['1','2','3'].includes(args.get(key)) ? args.get(key) : '2';
const profile = {boj:'hra', obor:field('obor'), uroven:tier('uroven')};
if(team==='dva'){
  profile.obor2 = args.has('obor2') ? field('obor2') : profile.obor;
  profile.uroven2 = args.has('uroven2') ? tier('uroven2') : profile.uroven;
}
const slot = expedition?.slot??['kamenohrad.vyprava.v1', team, ...Object.values(profile)].join('.');
const rooms = {
 'Odpluti.html':[''],
 'Cesta.html':['lake','ledge','guardian','mine','return'],
 'Vystup.html':['landing','ascent','gorge','pass','gate','pass-back','gorge-back','fork'],
 'Most-v3.html':['a-build-1'],
 'Scenar.html':[(team==='dva'?'dva':'hra')+'/K00']
};
const here = new URL('.',location.href);
function allowed(url) {
  const name = url.pathname.slice(here.pathname.length);
  return new URL('.',url).href===here.href && Object.hasOwn(rooms,name) && rooms[name].includes(url.hash.slice(1));
}
function restore(){
  try{
    if(!args.has('nova')){
      const local = JSON.parse(localStorage.getItem(slot));
      const saved = account?.checkpoint?.savedAt>(local?.savedAt??0) ? account.checkpoint : local;
      if(saved?.data && allowed(new URL(saved.route,here)))return saved;
    }
  } catch {saveWarning('route',true)}
  return {route:'Odpluti.html?pribeh&'+team,data:{}};
}
const run = restore();
// Save only the playhead with this party's local journey, never in the
// children's math records. A fresh journey starts with a clean score.
window.tripMenu?.rememberMusic?.({
 read:()=>run.cues,
 write:pos=>{run.cues=pos;save()}
});
let study;
if(expedition&&document.documentElement.hasAttribute('data-study')){
  const {newTripId,attachStudy}=await import('./mereni.js');
  run.trip??=newTripId();
  expedition.begin(run.trip,run,save);
  study=attachStudy(frame,run.trip,expedition.seats,saveWarning,account);
  save();
}
if(args.has('nova')||args.has('vzhled')){
  args.delete('vzhled');
  args.delete('nova');
  history.replaceState(null,'',location.pathname+(args.size?'?'+args:''));
}
function save(){
  try{if(account){run.savedAt=Date.now();account.remember(run)}localStorage.setItem(slot, JSON.stringify(run));saveWarning('route',false);return true}
  catch{saveWarning('route',true);return false}
}
function withProfile(url){
  const options=expedition?resumeProfile(profile,new URL(run.route,here),url):profile;
  for(const [key,value] of Object.entries(options))url.searchParams.set(key,value);
  return url;
}
const progress = {
 getItem:key=>run.data[key]??null,
 setItem(key,value){run.data[key]=value;save()}
};
window.kamenohradStudio = Object.freeze({
 connect(w){
   if(w!==frame.contentWindow||!allowed(new URL(w.location.href)))return;
   return {progress,study,sound:window.tripMenu?.output,music:window.tripMenu?.music,attach:null,mark(){},playerMode:true,completed:run.finished===true,expedition,looks:expedition?.looks,
    finish(){study?.leave();run.finished=true;save();void expedition?.flush()}};
 }
});

function showRoom(w){
  const doc = w.document;
  const canvas = doc.querySelector('#frame canvas,.stage canvas,#living');
  if(!canvas) {retry.hidden=false;return}
  const css = doc.createElement('style');
  css.textContent = `
    html,body,body>main,main>.viewport,#modal[open],#modal>#content,.authorLab {
      width:100%!important; height:100%!important; max-width:none!important; max-height:none!important;
      margin:0!important; padding:0!important; border:0!important; overflow:hidden!important;
      display:block!important; min-width:0!important; min-height:0!important; border-radius:0!important;
    }
    body>header,body>#layout,main>header,main>footer,#info,#modal>.heading,
    .labToolbar,.labFooter,#resume,.authorRecovery button:last-child { display:none!important }
    #frame,.stage,.liveWindow {
      width:100%!important; height:100%!important; max-width:none!important; max-height:none!important;
      margin:0!important; padding:0!important; border:0!important; border-radius:0!important;
    }
    #frame>canvas,.stage>canvas,#living { width:100%!important; height:100%!important; touch-action:none;
      -webkit-tap-highlight-color:transparent; -webkit-touch-callout:none; user-select:none;
    }
    #frame>canvas:focus:not(:focus-visible),.stage>canvas:focus:not(:focus-visible),#living:focus:not(:focus-visible){outline:none}
  `;
  doc.head.append(css);
  // P, Home and Escape in the author views skip, reset or leave a room.
  w.addEventListener('keydown',e=>{
    if(!e.altKey&&!e.metaKey&&!e.ctrlKey&&['p','P','Home','Escape'].includes(e.key)){
      e.preventDefault();e.stopImmediatePropagation();
      if(e.key==='Escape')window.tripMenu?.show(true);
    }
  },true);
  function remember(){
    const url = new URL(w.location.href);
    if(!allowed(url))return;
    run.route = url.pathname.slice(here.pathname.length)+url.search+url.hash;
    save();
  }
  remember();
  w.addEventListener('hashchange',remember);
  w.addEventListener('pagehide',e=>{if(!e.persisted){study?.leave();frame.style.opacity='0'}});
  retry.hidden=true;
  frame.style.opacity='1';
  frame.focus();
}
function resume(){
  retry.hidden=true;
  frame.style.opacity='0';
  frame.src=withProfile(new URL(run.route,here)).href;
}
frame.addEventListener('load',()=>{
  try{
    const w=frame.contentWindow;
    const url=new URL(w.location.href);
    if(!allowed(url)){retry.hidden=false;return}
    if(withProfile(url).href!==w.location.href){w.location.replace(url.href);return}
    showRoom(w);
  }catch{retry.hidden=false}
});
if(account)window.returnToShip=async()=>{
  study?.leave();
  save();
  try{await Promise.all([study?.flush(),expedition.drain()])}
  finally{account.close()}
};
retry.onclick=resume;
resume();
