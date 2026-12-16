import {layout,graph,journey,lock} from './cesty.js';
import {edge,roomsOf} from '../scenar/plan.js';
import {paintCut} from './rez.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const controls=mini=>[['plus','Přiblížit'],['minus','Oddálit']].map(([id,label])=>'<button type="button" class="cutZoom" data-cmd="'+id+'" aria-label="'+label+'" title="'+label+'"><img alt="" src="'+mini[id]+'"></button>').join('');
const dot=(id,x,y,w)=>'data-place="'+id+'" style="left:'+100*x/layout.width+'%;top:'+100*y/layout.plateHeight+'%;width:'+100*w/layout.width+'%"';

export function mountain(root,{data,visit,author=false,all=author,focus='route',progress,selection,go}){
 const {rooms,events,mini}=data;
 const {width:W,plateHeight:H}=layout;
 const info=journey(rooms,events,visit,selection,progress);
 const {flags,here,target,path}=info;
 const lower=all||flags.has('D00'),threshold=!lower&&(here==='D00'||!lock('D00-G00',flags));
 const height=lower?layout.height:threshold?layout.rooms.D00[1]+220:H;
 const open=new Set([...flags].map(roomsOf));open.add(here);
 const revealed=new Set([...open,...path,here,target]);
 for(const room of open)for(const to of rooms[room]?.neighbors||[]){
  if(!lock(edge(room,to),flags))revealed.add(to);
 }
 // The third measurement is a permanent discovery, even on a side trip.
 if(flags.has('D06'))revealed.add('D08');
 const sight=id=>all||((!id.startsWith('D')||lower||id==='D00'&&threshold)&&(id!=='D08'||flags.has('D06'))&&revealed.has(id));
 const pathSet=new Set(path.slice(1).map((a,i)=>edge(path[i],a)));
 const edges=graph(rooms).filter(({a,b,key})=>sight(a)&&sight(b)&&(all||pathSet.has(key)||!lock(key,flags)));
 const allPoints=Object.keys(rooms).filter(sight);
 let initialFocus=focus;
 const tool=layout.elements.find(a=>a.id==='tools');
 root.classList.add('mountain');root.classList.toggle('isAuthor',author);
 root.setAttribute('aria-label','Mapa hory');
 delete root.dataset.painted;
 root.innerHTML='<div class="mountWindow" role="group" tabindex="0" aria-label="Řez horou"><canvas class="cut"></canvas><canvas class="shine"></canvas><div class="mountPaint">'+
  allPoints.map(id=>{
   const label=rooms[id].name;
   return '<button type="button" '+dot(id,...layout.rooms[id])+' class="mountPlace'+(id===here?' loc':'')+(id===target?' goal':'')+'" aria-label="'+label+'"'+(id===here?' aria-current="location"':'')+'></button>';
  }).join('')+
  '</div></div><div class="mountTools" style="bottom:'+tool.y+'px;right:'+tool.x+'px;z-index:'+tool.depth+'">'+controls(mini)+'</div><output class="mapToast" hidden></output>';
 const find=sel=>root.querySelector(sel);
 const frame=find('.mountWindow'),plane=find('.mountPaint');
 const toast=find('.mapToast');
 const painted=paintCut(root,mini,edges,allPoints,info);
 const maxZoom=23;
 let scale=1,tx=0,ty=0,w=0,h=0,base=1,zoom=1,ox=W/2,oy=H/2;
 let cleanup=new AbortController(),opts={signal:cleanup.signal};
 const on=(el,n,fn,extra={})=>el.addEventListener(n,fn,{...opts,...extra});
 function draw(){
  scale=base*zoom;
  const rw=W*scale,rh=height*scale;
  const offset=(v,s,len)=>s<=len?clamp(len/2-v*scale,-s*.02,len*.94):clamp(len/2-v*scale,len-s-len*.18,len*.18);
  tx=offset(ox,rw,w);ty=offset(oy,rh,h);
  ox=(w/2-tx)/scale;oy=(h/2-ty)/scale;
  plane.style.width=rw+'px';plane.style.height=H*scale+'px';
  plane.style.transform='translate3d('+tx+'px,'+ty+'px,0)';
  root.dataset.zoom=zoom.toFixed(2);root.dataset.here=here;root.dataset.goal=target||'';
  root.dataset.route=path.join(' ');
  painted.view(w,h,scale,tx,ty);
  find('[data-cmd=plus]').disabled=zoom>=maxZoom-.001;
  find('[data-cmd=minus]').disabled=zoom<=1.001;
 }
 function fit(x,y,distX,distY){
  ox=x;oy=y;zoom=clamp(Math.min(w/distX,h/distY)/base,1,maxZoom);draw();
 }
 function focusPlaces(ids){
  const pts=ids.map(id=>layout.rooms[id]).filter(Boolean);
  if(!pts.length)return;
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
  fit((a+b)/2,(c+d)/2,Math.max(b-a+476,970),Math.max(d-c+384,585));
 }
 const center=id=>{
  if(id==='all')all?fit(W/2,height/2,W,height):focusPlaces(allPoints);
  else if(id==='route'){
   const route=path.length?[...path]:[here];
   if(layout.stations.includes(here)&&route.length===2&&layout.lifts.includes(edge(here,route[1]))){
    const y=layout.rooms[here][1],Y=layout.rooms[route[1]][1];
    fit(525,(y+Y)/2,1120,Math.abs(y-Y)+420);
   }else if(['K00','K00-sachta'].includes(visit))fit(786,1162,1560,754);
   else if(visit==='K05')focusPlaces(['K05','P00']);
   else if(visit==='P00'||visit==='P00-zadani')fit(...layout.focusBell);
   else focusPlaces(route);
  }
  else if(typeof id==='number'&&layout.focus[id]&&(id<5||lower))fit(...layout.focus[id]);
  else if(layout.rooms[id]&&sight(id))focusPlaces([id]);
  else focusPlaces([here]);
 };
 function size(){
  const box=frame.getBoundingClientRect();if(!box.width||!box.height)return;
  w=box.width;h=box.height;base=Math.min(w/W,h/height);
  if(initialFocus!=null){center(initialFocus);initialFocus=null}else draw();
 }
 const observer=new ResizeObserver(size);observer.observe(frame);size();
 function magnify(k,x=w/2,y=h/2){
  const z=clamp(k,1,maxZoom),f=base*z;
  ox=(x-tx)/scale+(w/2-x)/f;oy=(y-ty)/scale+(h/2-y)/f;
  zoom=z;draw();
 }
 const xy=e=>{const box=frame.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]};
 const points=new Map();let start,dragged=false,ignore=0,tid;
 const gesture=()=>{
  const [[x,y],[a,b]=[x,y]]=points.values();
  return {x:(x+a)/2,y:(y+b)/2,span:Math.hypot(x-a,y-b),tx,ty,scale,zoom};
 };
 on(frame,'pointerdown',e=>{
  if(e.button!==0)return;
  points.set(e.pointerId,xy(e));
  if(points.size===1){dragged=false;ignore=0}
  if(points.size>1)dragged=true;
  start=gesture();
 });
 on(frame,'pointermove',e=>{
  if(!points.has(e.pointerId))return;
  points.set(e.pointerId,xy(e));
  const g=gesture();
  if(Math.hypot(g.x-start.x,g.y-start.y)>5)dragged=true;
  if(!dragged)return;
  if(!frame.hasPointerCapture(e.pointerId))frame.setPointerCapture(e.pointerId);
  zoom=clamp(start.zoom*(start.span>0?g.span/start.span:1),1,maxZoom);
  ox=(start.x-start.tx)/start.scale+(w/2-g.x)/(base*zoom);
  oy=(start.y-start.ty)/start.scale+(h/2-g.y)/(base*zoom);
  draw();
 });
 const end=e=>{
  if(!points.delete(e.pointerId))return;
  if(dragged)ignore=performance.now()+360;
  if(points.size)start=gesture();
 };
 on(window,'pointerup',end);on(window,'pointercancel',end);
 on(frame,'wheel',e=>{
  e.preventDefault();magnify(zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-160,160)*.0029),...xy(e));
 },{passive:false});
 on(frame,'dblclick',e=>{if(!e.target.closest('[data-place]'))magnify(zoom*1.65,...xy(e))});
 on(frame,'keydown',e=>{
  const k=e.key;
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','-','=','Home'].includes(k))return;
  e.preventDefault();e.stopPropagation();
  if(k==='Home')return center('all');
  if(k.length===1)return magnify(zoom*(k==='-'?1/1.45:1.45));
  ox+=(k==='ArrowLeft'?-1:k==='ArrowRight'?1:0)*82/scale;
  oy+=(k==='ArrowUp'?-1:k==='ArrowDown'?1:0)*82/scale;
  draw();
 });
 on(frame,'focusin',e=>{
  if(e.target.matches('[data-place]:focus-visible')){center(e.target.dataset.place);tip(e.target.dataset.place)}
 });
 function tip(id){
  if(!author)return;
  toast.hidden=!id;
  toast.textContent=id?rooms[id].name:'';
  painted.hover(id);
 }
 on(frame,'pointerover',e=>{if(e.pointerType==='mouse'&&!points.size)tip(e.target.dataset.place)});
 on(frame,'pointerleave',()=>tip(null));
 on(frame,'focusout',()=>tip(null));
 on(root,'click',e=>{
  const button=e.target.closest('button');
  if(!button||!root.contains(button))return;
  if(button.dataset.cmd){
   const cmd=button.dataset.cmd;
   if(cmd==='plus'||cmd==='minus')magnify(zoom*(cmd==='plus'?1.45:1/1.45));
   else center(cmd==='goal'?target:cmd==='here'?here:cmd);
   return;
  }
  if(!button.dataset.place||performance.now()<ignore&&e.detail)return;
  const id=button.dataset.place;
  // At overview scale a first tap enlarges the room before opening it.
  if(e.detail&&button.getBoundingClientRect().height<44){center(id);tip(id);return}
  if(go){go(id);return}
  center(id);
  if(!author)return;toast.hidden=false;toast.textContent=rooms[id].name;
  clearTimeout(tid);tid=setTimeout(()=>toast.hidden=true,2200);
 });
 return {center,info,resize:size,dispose(){clearTimeout(tid);observer.disconnect();cleanup.abort();painted.dispose();root.replaceChildren()}};
}
