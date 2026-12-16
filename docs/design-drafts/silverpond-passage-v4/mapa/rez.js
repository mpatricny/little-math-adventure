import {layout,lock,engineReady,liftReady} from './cesty.js';
import {edge} from '../scenar/plan.js';

const {rooms,stations}=layout;
const shaft=layout.elements.find(e=>e.id==='shaft');
const hall=id=>rooms[id][1]+91;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const stroke=(c,pts,col,w)=>{
 c.beginPath();for(const [x,y]of pts)c.lineTo(x,y);
 c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();
};
function shade(c,x,y,r,inset,outer='#0000'){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inset);g.addColorStop(1,outer);
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
// Every walking edge is a passage cut into the same slab. A vertical lift is
// the only exception; it serves several stops but is painted exactly once.
const floorPath=points=>points.map(([x,y])=>[x,y+91]);
export function tunnel(c,art,points,bright,closed,stepback){
 const pts=floorPath(points);
 const cut=dy=>pts.map(([x,y])=>[x,y+dy]);
 const maxGrade=Math.max(...pts.slice(1).map(([x,y],i)=>Math.abs(y-pts[i][1])/Math.max(1,Math.abs(x-pts[i][0]))));
 const steep=maxGrade>1.8;
 stroke(c,cut(-20),'#05060cba',107);
 stroke(c,cut(-20),'#534652',91);
 stroke(c,cut(-22),'#231823',82);
 stroke(c,cut(-23),bright?'#462a20':'#130f18',70);
 const texture=art.floor;
 for(let i=1;i<pts.length;i++){
  const [x,y]=pts[i-1],[X,Y]=pts[i],dx=X-x,dy=Y-y;
  const n=Math.max(Math.ceil(Math.abs(dx)/43),Math.ceil(Math.abs(dy)/17));
  const ww=Math.max(42,Math.abs(dx)/n+4),step=Math.max(15,Math.abs(dy)/n+4);
  const xStart=dy>0?n:0;
  for(let j=0;j<=n;j++){
   const k=Math.abs(xStart-j),X1=x+dx*k/n,Y1=y+dy*k/n;
   const size=Math.max(ww,steep?73:55);
   c.fillStyle='#160f17';c.fillRect(X1-size/2-1,Y1-2,size+2,step+6);
   // Each slab is taken from the stone sill, never a stretched illustration.
   c.drawImage(texture,(k*59)%285,0,size,step+5,X1-size/2,Y1,size,step+5);
   c.fillStyle=bright?'#fda33aaa':'#eec8a040';c.fillRect(X1-size/2,Y1-2,size,4);
  }
 }
 if(closed){
  c.save();c.globalAlpha=bright?.19:.54;stroke(c,cut(-15),'#120e17',76);c.restore();
  const [x,y]=along(pts,.5);blit(c,art.rockfall,x,y+10,bright?130:79,bright?115:70);
 }
 if(stepback&&!closed){
  const [x,y]=along(pts,.44);
  blit(c,art.lamp,x-31,y-6,32,63);
 }
}
function along(pts,at){
 let total=0;const len=pts.slice(1).map(([x,y],i)=>{const n=Math.hypot(x-pts[i][0],y-pts[i][1]);total+=n;return n});
 let rest=at*total;
 for(let i=0;i<len.length;i++){
  if(rest>len[i]&&i<len.length-1){rest-=len[i];continue}
  const [x,y]=pts[i],[X,Y]=pts[i+1],f=rest/(len[i]||1);
  return [x+(X-x)*f,y+(Y-y)*f,Math.atan2(Y-y,X-x),total];
 }
}
function blit(c,img,x,y,w,h,flip=false){
 if(!img?.width)return;
 const scale=Math.min(w/img.width,h/img.height),W=img.width*scale,H=img.height*scale;
 c.save();c.translate(x,y);if(flip)c.scale(-1,1);c.drawImage(img,-W/2,-H,W,H);c.restore();
}
function cabin(c,art,points,here,flags,lit){
 const {x,y,width:w}=shaft;
 const top=y+32,bottom=hall(points.at(-1))+41;
 c.save();c.fillStyle='#090712';c.beginPath();c.roundRect(x-w/2,top,w,bottom-top,[72,72,5,5]);c.fill();
 c.strokeStyle='#514055';c.lineWidth=7;c.stroke();
 for(let side of [-1,1]){
  const X=x+side*(w/2-1);
  c.save();c.translate(X,(bottom+top)/2);c.rotate(Math.PI/2);
  for(let i=top+85;i<bottom-11;i+=55)c.drawImage(art.floor,(i%241),0,55,33,i-(bottom+top)/2,-16,55,33);
  c.restore();
 }
 const cable=art.rope;
 c.save();c.beginPath();c.rect(x-w/2,top+40,w,bottom-top-45);c.clip();
 for(let i=top+38;i<bottom;i+=167)blit(c,cable,x,i+168,52,170);
 c.restore();
 blit(c,art.winch,x,top+102,145,100);
 for(const id of points){
  const X=rooms[id][0]-97,Y=hall(id);
  const on=id==='K05'||flags.has(id);
  c.globalAlpha=on?1:.52;
  stroke(c,[[x+22,Y+7],[X,Y+7]],'#1b1117',34);
  for(let i=x+50;i<X+20;i+=50)c.drawImage(art.floor,Math.round(i)%197,0,50,27,i-25,Y,50,27);
  blit(c,art.landing,x+107,Y+34,114,97,true);c.globalAlpha=1;
  if(on||lit)shade(c,x+107,Y-22,53,'#f8ae394f');
 }
 const ready=liftReady(flags),idle=!flags.has('P04');
 const where=ready?points.filter(k=>flags.has(k)&&rooms[k][1]<=rooms[here][1]+55).at(-1)||'K05':!idle&&points.includes('P00')?'P00':'K05';
 const yCab=hall(where)-(idle?58:0);
 shade(c,x,yCab-68,100,'#e896356b');
 c.save();c.translate(x,yCab+10);c.rotate(idle?-.077:0);
 blit(c,art.cab,0,0,113,179);c.restore();
 if(!idle){
  const under=yCab<top+360;
  const by=under?Math.min(bottom-55,yCab+198):top+264;
  stroke(c,[[x+31,top+96],[x+31,by-82]],'#c59754',4);
  blit(c,art.basket,x+24,by,95,116);
  if(engineReady(flags)){
   shade(c,x+22,by-44,59,'#5eeeff59');blit(c,art.beetles,x+21,by-33,76,53);
  }
  if(flags.has('BX'))for(let j=0;j<3;j++)blit(c,art.worker,x-w*.42,by+j*59+22,44,37,true);
 }
 c.restore();
}
function chamber(c,art,id,enabled,loc,goal,path,hover){
 const [x,y,w]=rooms[id],h=w*art.arch.height/art.arch.width,base=y+91;
 const amber=goal||loc||path;
 c.save();c.translate(x,base);
 if(goal)shade(c,0,-80,w*.85,'#ffb32bdf');
 else if(loc||hover)shade(c,0,-78,w*.76,'#ffd47083');
 c.save();
 c.beginPath();c.roundRect(-w*.433,-h*.85,w*.866,h*.89,[w*.32,w*.32,0,0]);c.clip();
 c.fillStyle='#0c0a10';c.fillRect(-w/2,-h,w,h+20);
 // A shallow timbered room behind each pictogram, with stone and lantern light.
 const bg=art.deck;
 c.drawImage(bg,45,59,bg.width-90,bg.height-120,-w*.44,-h*.79,w*.88,h*.80);
 const gr=c.createLinearGradient(0,-h*.78,0,11);
 gr.addColorStop(0,goal?'#fb890aa6':'#11101bbc');gr.addColorStop(.8,goal?'#ff8b165c':'#16101d38');gr.addColorStop(1,'#56372696');
 c.fillStyle=gr;c.fillRect(-w/2,-h,w,h+20);
 shade(c,4,-h*.31,w*.49,goal?'#ffeb8cd9':loc?'#ffc0688c':'#d680385e');
 c.restore();
 c.save();
 if(!enabled)c.globalAlpha=.90;
 blit(c,art.arch,0,h*.10,w,h);
 if(goal){
  c.globalCompositeOperation='lighter';c.globalAlpha=.28;blit(c,art.arch,0,h*.1,w,h);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
 }
 const offset=loc?26:0;
 const model=art[id];
 c.fillStyle='#0009';c.beginPath();c.ellipse(offset,-4,w*.265,11,0,0,2*Math.PI);c.fill();
 blit(c,model,offset,-4,w*(loc?.48:.6),h*.63);
 if(goal){shade(c,0,-h*.85,87,'#ffab20cb');blit(c,art.star,0,-h*.724,82,82)}
 if(amber||hover){
  const xx=-w*.279,yy=-h*.416;shade(c,xx,yy,74,'#ffbe4582');blit(c,art.lamp,xx,yy,30,58);
 }
 c.restore();
 if(!enabled){shade(c,0,-h*.33,w*.64,'#11101e47')}
 if(hover){
  c.save();c.globalCompositeOperation='screen';shade(c,0,-80,w*.5,'#fff6cabf');c.restore();
 }
 c.restore();
}

export function paintCut(root,mini,edges,ids,info){
 const {here,target,path,flags}=info;
 const canvas=root.querySelector('.cut'),trace=root.querySelector('.shine');
 const ctx=canvas.getContext('2d',{alpha:false}),fx=trace.getContext('2d');
 const art={},stopList=stations.filter(k=>ids.includes(k));
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const order=new Map(path.slice(1).map((id,i)=>[edge(id,path[i]),i]));
 const discovered=new Set([...flags].map(id=>id.split('-')[0]));
 const track=[],allPassages=edges.filter(link=>!link.lift);
 for(const e of edges){
  const i=order.get(e.key);if(i==null)continue;
  const pts=floorPath(e.points);if(path[i]!==e.a)pts.reverse();
  track[i]={pts,lift:e.lift};
 }
 const prints=[];
 for(const leg of track.filter(Boolean)){
  const total=along(leg.pts,0)[3],n=Math.max(3,Math.floor(total/54));
  for(let j=1;j<=n;j++){
   const [x,y,a]=along(leg.pts,j/(n+1));
   if(Math.hypot(x-rooms[here][0],y-hall(here))<65)continue;
   prints.push([x,y-6+(j%2?4:-3),a]);
  }
 }
 let ready=false,last,dead=false,anim,hover=null,painted=0;
 const needed=new Set([...ids,'car','bat','bell','queenWorker','worker','beetles','drum','basket','opened','dryCity','wetCity','pin','greenRock','newPick','loaded','pad','K00','P00','K05','kolo','krumpac','bedna','K01','fox','arch','deck','floor','star','cab','rope','winch','landing','stone','lamp','rockfall','paw']);
 Promise.all([...needed].map(async id=>{
  const image=new Image();image.src=mini[id];await image.decode();art[id]=image;
 })).then(()=>{if(dead)return;
 art.K00=flags.has('M06')?art.wetCity:art.dryCity;
 art.P00=art.bell;art.P06=art.bat;art.P05=art.worker;art.PX=art.beetles;art.BX=art.queenWorker;
 art.P04=art.drum;
 if(flags.has('P01'))art.P01=art.opened;
 if(flags.has('P02'))art.P02=art.pad;
 if(flags.has('P03-obhlidka')&&!flags.has('P03'))art.P03=art.loaded;
 if(flags.has('P03'))art.P03=art.car;
 root.dataset.lift=liftReady(flags)?'ready':engineReady(flags)?'balance':flags.has('BX')?'colony':flags.has('P04')?'brake':'blocked';
 ready=true;repaint();root.dataset.painted='yes';if(motion&&prints.length)anim=requestAnimationFrame(tick)});
 function resize(c,w,h,ratio){
  const W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(c.canvas.width!==W||c.canvas.height!==H){c.canvas.width=W;c.canvas.height=H}
  c.setTransform(ratio,0,0,ratio,0,0);
  c.imageSmoothingQuality='high';
 }
 function repaint(){
  if(!ready||!last||dead)return;
  const {w,h,s,x,y}=last,ratio=Math.min(window.devicePixelRatio||1,2);
  resize(ctx,w,h,ratio);resize(fx,w,h,ratio);
  ctx.fillStyle='#0a0913';ctx.fillRect(0,0,w,h);
  ctx.translate(x,y);ctx.scale(s,s);
  const visible=(X,Y,m=265)=>X+m>=-x/s&&X-m<=(w-x)/s&&Y+m>=-y/s&&Y-m<=(h-y)/s;
  const rock=art.stone;
  ctx.save(); const z=Math.max(2.23,.74/s);ctx.scale(z,z);
  for(let j=Math.floor(-y/s/z/rock.height);j*rock.height<(h-y)/s/z;j++){
   for(let i=Math.floor(-x/s/z/rock.width);i*rock.width<(w-x)/s/z;i++){
    ctx.save();ctx.translate(i*rock.width,j*rock.height);
    if(i%2){ctx.translate(rock.width,0);ctx.scale(-1,1)}
    if(j%2){ctx.translate(0,rock.height);ctx.scale(1,-1)}
    ctx.drawImage(rock,0,0);ctx.restore();
   }
  }
  ctx.restore();ctx.fillStyle='#110d192b';ctx.fillRect(-x/s,-y/s,w/s,h/s);
  if(stopList.length)cabin(ctx,art,stopList,here,flags,track.some(l=>l?.lift));
  for(const e of allPassages){
   if(!e.points.some(([u,v])=>visible(u,v,540)))continue;
   tunnel(ctx,art,e.points,order.has(e.key),lock(e.key,flags),e.key==='K05-P00');
  }
  for(const id of ids){
   if(!visible(...rooms[id]))continue;
   chamber(ctx,art,id,discovered.has(id)||path.includes(id)||id===target||id===here,id===here,id===target,path.includes(id),hover===id);
  }
  const [X,Y]=rooms[here],flip=path[1]&&rooms[path[1]][0]<X;
  shade(ctx,X-68,Y+50,74,'#fff2a87b');
  blit(ctx,art.fox,X-64,Y+101,114,94,!flip);
  fx.translate(x,y);fx.scale(s,s);
  paintLights(performance.now());
 }
 function paintLights(t){
  const {w,h,x,y,s}=last;
  fx.clearRect(-x/s,-y/s,w/s,h/s);
  const phase=motion?t*.002:0;
  if(target&&ids.includes(target)){
   const [X,Y,W]=rooms[target];
   fx.globalAlpha=.31+Math.sin(phase*1.6)*.16;
   fx.globalCompositeOperation='lighter';
   shade(fx,X,Y-77,W*.56,'#ff92254b');
   shade(fx,X,Y-114,65,'#ffb71ed4');
   fx.globalAlpha=1;fx.globalCompositeOperation='source-over';
  }
  for(const [i,[X,Y,a]] of prints.entries()){
   if(X*s+x<-28||Y*s+y<-30||X*s+x>w+29||Y*s+y>h+30)continue;
   const hot=motion?(1+Math.cos(i*.85-phase*2))*.5:1;
   fx.save();fx.translate(X,Y);fx.rotate(a+Math.PI/2);
   shade(fx,0,0,27+hot*11,'#ff9200c2');
   const r=19+5*hot;
   blit(fx,art.paw,0,r*.5,r,r);fx.restore();
  }
 }
 function tick(t){
  if(dead)return;
  if(t>painted+72&&!document.hidden&&last){painted=t;paintLights(t)}
  anim=requestAnimationFrame(tick);
 }
 return {
  view(w,h,s,x,y){last={w,h,s,x,y};repaint()},
  hover(id){if(id===hover)return;hover=id;repaint()},
  dispose(){dead=true;cancelAnimationFrame(anim);canvas.width=trace.width=1}
 };
}
