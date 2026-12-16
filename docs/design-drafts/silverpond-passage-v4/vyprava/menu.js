import {hostMusic} from '../pribeh/hudba.js';
// The same BattleScene pause hosts, icon, colours and fullscreen controller.
// Keep it in the parent document, so switching rooms never ends fullscreen.
import {TvFullscreenController} from '../../../../src/remote/TvFullscreenController.ts';
import {requestLandscapeLock,createPortraitOverlay} from '../../../../src/utils/screenOrientation.ts';
const parentGame=document.documentElement.hasAttribute('data-public')&&window.frameElement?.mountain;
const rootDoc=parentGame?parent.document:document;
const layout=TRIP_HOSTS,fs=new TvFullscreenController(rootDoc.documentElement,rootDoc);
const frame=document.querySelector('body>iframe');
const el=(tag,container,data={})=>container.appendChild(Object.assign(document.createElement(tag),data));
const launcher=el('button',document.body,{id:'tripPause',type:'button',title:'Pauza'});
launcher.setAttribute('aria-label','Pauza');
const icon=el('img',launcher,{src:TRIP_ICON,alt:''});
const shade=el('div',document.body,{id:'tripMenu',hidden:true});
shade.setAttribute('role','dialog');shade.setAttribute('aria-modal','true');shade.setAttribute('aria-label','Pauza');
const panel=el('div',shade,{className:'card'});
const title=el('strong',shade,{textContent:'PAUZA'});
const button=(id,label)=>el('button',shade,{type:'button',id,textContent:label});
const back=button('tripResume','▶  POKRAČOVAT');
const screen=button('tripFullscreen','⛶  CELÁ OBRAZOVKA');
const sound=button('tripSound','♫  ZVUK');
const ship=parentGame?button('tripShip','ZYXOVA LOĎ'):null;
if(ship)ship.onclick=()=>window.returnToShip?.();
let soundtrackStore;
const nodes=new Map(),score=hostMusic({
 read:()=>soundtrackStore?.read(),
 write:positions=>soundtrackStore?.write(positions)
});
const portrait=createPortraitOverlay(true);
let quiet=false,pausedDocument=null,covered=false,layoutFrame=0;
try{quiet=localStorage.getItem('kamenohrad.zvuk')==='0'}catch{}
if(parentGame&&!Object.values(parentGame.settings).some(v=>v>0))quiet=true;
function mix(){
 score.hold(quiet||covered||!shade.hidden);
 for(const [ctx,bus] of nodes){
  if(ctx.state==='closed'){nodes.delete(ctx);continue}
  bus.gain.value=quiet||covered||!shade.hidden?0:1;
 }
 sound.textContent=quiet?'♫  ZAPNOUT ZVUK':'♫  ZTIŠIT';
 sound.setAttribute('aria-pressed',String(quiet));
}
function output(ctx){
 if(!nodes.has(ctx)){
  const gain=ctx.createGain();gain.connect(ctx.destination);
  frame.contentWindow?.addEventListener('pagehide',()=>nodes.delete(ctx),{once:true});
  nodes.set(ctx,gain);mix();
 }
 return nodes.get(ctx);
}
const style=el('style',document.head,{textContent:`
 #tripPause,#tripMenu button{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;box-sizing:border-box;position:fixed;transform:translate(-50%,-50%);padding:0}
 #tripPause{background:none;border:0;display:grid;place-items:center}
 #tripPause img{width:100%;height:100%;object-fit:contain;pointer-events:none}
 #tripPause:hover img{filter:brightness(1.15)}
 #tripPause:active img{scale:.93}
 #tripMenu[hidden],#tripPause[hidden]{display:none}
 #tripMenu{position:fixed;inset:0;background:#000c;color:#ffe1a0;touch-action:none;font-family:Palatino Linotype,Book Antiqua,Georgia,serif}
 #tripMenu .card,#tripMenu strong{position:absolute;box-sizing:border-box;transform:translate(-50%,-50%);display:grid;place-items:center}
 #tripMenu .card{background:#17110d;border:4px solid #9a6433;outline:1px solid #e1a85c;outline-offset:-10px}
 #tripMenu button{color:#f5d18b;font:bold var(--menu-size) Palatino Linotype,Book Antiqua,Georgia,serif;white-space:nowrap;background:#3b2618;border:2px solid #9a6433}
 #tripMenu button:hover,#tripMenu button:focus-visible{background:#56351d;color:white}
 #tripMenu button:active{background:#734424}
 #tripMenu button:disabled{opacity:.68}
 :root:fullscreen{background:#070e15}body>iframe[hidden]{display:none}
`});
function scheduleLayout(){
 if(!layoutFrame)layoutFrame=requestAnimationFrame(layoutMenu);
}
function layoutMenu(){
 layoutFrame=0;
 const w=innerWidth,h=innerHeight;
 if(!(w>0&&h>0))return;
 // Hiding the room does not close it. A manually opened menu must stay
 // open after rotating back, including if focus changed in the meantime.
 const rotated=h>w;
 portrait.style.display=rotated?'flex':'none';
 const blocked=rotated||document.hidden;
 if(covered!==blocked){
  covered=blocked;
  applyPause();
 }
 const scale=Math.min(w/1280,h/720),s=Math.min(w/470,h/495,Math.max(scale,.86));
 const place=(node,host,f=s)=>{
  const {x,y,width,height,depth}=layout[host];
  const px=v=>v+'px';
  Object.assign(node.style,{left:px(w/2+(x-640)*f),top:px(h/2+(y-360)*f),width:px(width*f),height:px(height*f),zIndex:depth});
 };
 place(launcher,'pauseButton',scale);
 const size=Math.max(44,Math.min(96,layout.pauseButton.width*scale));
 launcher.style.width=launcher.style.height=size+'px';
 if(size>96*scale)launcher.style.top=Math.max(size/2+2,parseFloat(launcher.style.top))+'px';
 shade.style.zIndex=layout.battlePauseOverlayHost.depth;
 if(ship)place(ship,'battlePauseQuitHost');
 place(panel,'battlePausePanelHost');place(title,'battlePauseTitleHost');
 place(back,'battlePauseResumeHost');place(screen,'battlePauseFullscreenHost');place(sound,'battlePauseTvHost');
 title.style.fontSize=36*s+'px';shade.style.setProperty('--menu-size',21*s+'px');
}
function pause(value){
 const doc=frame.contentDocument;
 if(!doc||doc.URL==='about:blank'||(pausedDocument===doc)===value)return;
 const control=doc.querySelector('#run,#pause');
 if(control)control.click();
 else doc.dispatchEvent(new frame.contentWindow.CustomEvent('revize-pauza',{detail:value}));
 pausedDocument=value?doc:null;
}
function applyPause(){
 const stop=covered||!shade.hidden;
 frame.inert=stop;launcher.hidden=stop;
 shade.inert=covered;
 pause(stop);mix();
}
function show(value){
 shade.hidden=!value;applyPause();
 if(value)back.focus({preventScroll:true});else frame.focus({preventScroll:true});
}
launcher.onclick=()=>show(true);
back.onclick=()=>show(false);
sound.onclick=()=>{
 quiet=!quiet;mix();
 try{localStorage.setItem('kamenohrad.zvuk',quiet?'0':'1')}catch{}
 const w=frame.contentWindow;
 w?.dispatchEvent(new w.CustomEvent('vyprava-zvuk',{detail:quiet}));
};
fs.onChange(state=>{
 screen.disabled=state==='unsupported';
 screen.textContent=screen.disabled?'⛶  NEDOSTUPNÉ':state==='fullscreen'?'⛶  ZMENŠIT':'⛶  CELÁ OBRAZOVKA';
 if(state==='fullscreen')void requestLandscapeLock();
 scheduleLayout();
});
screen.onclick=async()=>{
 try{
  await fs.toggle();
  if(fs.isFullscreen())show(false);
  else if(!document.fullscreenElement&&!document.webkitFullscreenElement)layoutMenu();
 }catch{screen.textContent='⛶  ZKUSIT ZNOVU'}
};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!shade.hidden){e.preventDefault();show(false)}});
for(const type of ['resize','orientationchange','pageshow'])addEventListener(type,scheduleLayout);
window.visualViewport?.addEventListener('resize',scheduleLayout);
window.screen?.orientation?.addEventListener?.('change',scheduleLayout);
document.addEventListener('visibilitychange',layoutMenu);
frame.addEventListener('load',()=>{
 for(const ctx of nodes.keys())if(ctx.state==='closed')nodes.delete(ctx);
 if(covered||!shade.hidden)pause(true);
});
window.tripMenu={output,show,rememberMusic:store=>{soundtrackStore=store},music:score.channel,soundtrack:score.status};
mix();layoutMenu();
