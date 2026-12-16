import {output,audioCue} from './pribeh/zaznam.js';
import {touchDetail} from './priblizeni.js';
import {dubbing} from './pribeh/dabing.js';
import {inks} from './textures.js';
const TAU=Math.PI*2;
export const src=k=>window.__layers?.[k]||'art/layers/'+k+'.webp';
export async function loadArt(){
 const a={};
 await Promise.all(inks.map(async key=>{const im=new Image();im.src=src(key);await im.decode();a[key]=im}));
 return a;
}
let audio, activeSound=true, voice;
export function toggleSound(v){activeSound=v;voice?.quiet(!v);if(!v)audio?.suspend();else unlock()}
export function unlock(){
 if(!activeSound||!window.AudioContext)return;
 if(!audio)audio=new AudioContext();
 if(audio.state==='suspended')audio.resume().catch(()=>{});
 voice?.unlock(audio);
}
function tone(f,to,d,v,lag=0,type='sine'){
 if(!activeSound||!audio||audio.state!=='running')return;
 const t=audio.currentTime+lag;
 const n=audio.createOscillator(),g=audio.createGain();
 n.type=type;n.frequency.setValueAtTime(f,t);n.frequency.exponentialRampToValueAtTime(to,t+d);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+0.009);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
 n.connect(g).connect(output(audio));n.start(t);n.stop(t+d+.03);
}
function sound(name){
 if(activeSound&&audio?.state==='running')audioCue('fx','ton.'+name);
 switch(name){
 case 'stone':case 'hit':tone(140,46,.2,.11,0,'triangle');tone(name==='hit'?914:341,164,.09,.04);break;
 case 'bell':tone(784,784,.54,.055);tone(1568,1567,.38,.012);break;
 case 'switch':tone(315,112,.07,.07,0,'triangle');tone(350,150,.065,.08,.105,'triangle');break;
 case 'error':tone(290,248,.19,.075);tone(223,204,.24,.062,.14);break;
 case 'whoosh':tone(124,580,.27,.04);break;
 default:tone(520,645,.12,.038);break;
 }
}
const actors={
 girl:[200,5,[0,1,2,3,4,5,6,7,8,9],6,143,171,105,1],
 fox:[240,4,[0,1,2,3,4,5,6,7,8,9],6,186,225,129,-1],
 slime:[200,5,[0,0,0,0,0,1,2,4,5,0],6,108,197,100,-1]
};
export function stage(canvas,art,route,make,notify){
 const c=canvas.getContext('2d',{alpha:false});
 const scale=Math.min(2,Math.max(1,(devicePixelRatio||1)*canvas.clientWidth/1280));
 canvas.width=Math.round(1280*scale);canvas.height=Math.round(720*scale);
 const {kind,level}=route;
 const bg=kind==='lift'?(level?'station':'town'):kind==='forge'?'forge':'grotto';
 const warm=bg==='forge';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const pointer={x:-1000,y:-1000,down:false};
 let now=0,stopped=false,won=false,n=0,attempts=0,wonAt,center,pressed=null;
 let parts=[];
 const clip=(v,l,h)=>Math.max(l,Math.min(v,h));
 function sprite(key,x,y,w,h,ang=0,flip=false){
  const img=art[key];if(!img)return;
  const s=Math.min(w/img.width,h/img.height);
  const dw=img.width*s,dh=img.height*s;
  c.save();c.translate(x,y);if(ang)c.rotate(ang);if(flip)c.scale(-1,1);
  c.drawImage(img,-dw/2,-dh/2,dw,dh);c.restore();
 }
 function glow(x,y,r,color='#ffb342',a=.5){
  if(!(r>0&&a>0))return;
  c.save();c.globalAlpha*=Math.min(1,a);
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.globalCompositeOperation='lighter';c.fillRect(x-r,y-r,2*r,2*r);c.restore();
 }
 function actor(id,x,y,h=144,dir=1,advance=true){
  const [tile,cols,seq,fps,hh,base,cx,orient]=actors[id],s=h/hh;
  const j=seq[advance?Math.floor(now*fps)%seq.length:0];
  c.save();c.translate(x,y);c.scale(orient*dir<0?-1:1,1);
  c.fillStyle='#10091469';c.beginPath();c.ellipse(0,-2,h*.33,h*.057,0,0,TAU);c.fill();
  c.drawImage(art[id],(j%cols)*tile,Math.floor(j/cols)*tile,tile,tile,-cx*s,-base*s,tile*s,tile*s);c.restore();
 }
 function hero(x,y,h=68,d=1,walking=false,pose=null){
  if(pose===null&&!walking)return actor('girl',x,y,h,d);
  const frame=pose??Math.floor(now*11)%4;
  const s=h/251;
  c.save();c.fillStyle='#27111c5c';c.beginPath();c.ellipse(x,y-2,h*.33,h*.057,0,0,TAU);c.fill();c.restore();
  sprite('hike'+frame,x,y-(285-156.5)*s,313*s,313*s,0,d<0);
 }
 function burst(x,y,color='#ffba48',count=32){
  count=Math.min(reduced?7:110,count);
  for(let i=0;i<count;i++){
   const angle=Math.random()*TAU,speed=50+Math.random()*240;
   const life=.45+Math.random()*1;
   parts.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-140,life,total:life,r:1+Math.random()*4,color});
  }
  if(parts.length>520)parts=parts.slice(-480);
 }
 function win(x=640,y=325){
  if(won)return;won=true;wonAt=now;center=[x,y];
  for(const [i,f] of [392,494,587,784,988,1175].entries()){tone(f,f,1.35,.055,i*.1);tone(f*2,f*2,1.2,.009,i*.1)}
  burst(x,y,'#ffe398',92);burst(x,y,'#78fff0',55);notify('win',attempts);
 }
 function fail(x=640,y=360){if(won)return;attempts++;sound('error');notify('fail',attempts)}
 const talk=(art.t4||window.__bridgeTalk||window.__trail?.data)?dubbing(window.__bridgeTalk||window.__trail.data,undefined,{bed:kind==='lake'?8:'wind'}):null;
 // Re-entering Cesta from the bridge creates a fresh document. Resume as
 // early as browser policy allows. A gesture still calls unlock() on iPad.
 voice=talk;if(talk&&activeSound)unlock();
 const api={art,talk,audible:()=>activeSound&&audio?.state==='running', get snap(){return 12800/Math.max(1,canvas.getBoundingClientRect().width)},pointer,level,sprite,glow,sound,burst,win,fail,reduced,
  hero,
  fox:(x,y,h=42,d=1,w=false)=>{if(!w)return actor('fox',x,y,h,d);
   const img=art['run'+(Math.floor(now*11)%8)],k=h/206;
   c.save();c.fillStyle='#16081866';c.beginPath();c.ellipse(x,y-2,h*.46,h*.057,0,0,TAU);c.fill();c.restore();
   sprite('run'+Math.floor(now*11)%8,x+d*.04*h,y-(Math.floor(now*11)%8<4?125:120)*k,img.width*k,img.height*k,0,d>0);
  },actor};
 const scene=make(api);
 const dust=Array.from({length:62},(_,i)=>[Math.random()*1280,Math.random()*740,Math.random()*6+4,Math.random()*1.7+.55,Math.random()*TAU]);
 const haze=c.createLinearGradient(0,0,0,720);
 haze.addColorStop(0,'#03081b40');haze.addColorStop(.45,'#0a142811');haze.addColorStop(1,'#060719ae');
 function background(){
  if(kind==='journey'||kind==='lake')return;
  const t=reduced?0:now;
  const px=(pointer.x<0?0:clip(pointer.x/1280-.5,-.5,.5))*(reduced?0:5);
  sprite(bg,640+px+Math.sin(t*.09)*3,360,1320,748);
  if(warm){for(const [x,y] of [[121,402],[548,397],[1078,380]])glow(x,y,148,'#fa6410',.18+.08*Math.sin(t*5+x))}
  if(bg==='town'){
   for(let i=0;i<11;i++){let x=848+i*21,y=112-i*3+Math.sin(i)*17;glow(x,y,24,'#ffb541',.08+.07*Math.cos(t*2+i))}
  }
  c.fillStyle=haze;c.fillRect(0,0,1280,720);
  for(const [x,y,s,r,a] of dust){
   let X=x+Math.sin(a+t*.48)*23,Y=(y-(t*s)%740+740)%740;
   c.fillStyle=warm?'#ffbf68':'#beffff';c.globalAlpha=.35+Math.cos(a+t*r)*.32;
   c.beginPath();c.arc(X,Y,r,0,TAU);c.fill();
  }
  c.globalAlpha=1;
 }
 function triumph(x,y,t){
  if(reduced||t>=2.4)return;
  const u=t/2.4;
  c.save();c.translate(x,y);
  // Beams break around the successful machine and taper, leaving the result in view.
  const ray=c.createLinearGradient(0,0,320,0);
  ray.addColorStop(0,'#ffec8400');ray.addColorStop(.28,'#ffcb56');ray.addColorStop(1,'#ffde8200');
  c.fillStyle=ray;c.rotate(t*.18);
  for(let i=0;i<17;i++){
   c.rotate(TAU/17);
   const w=9+8*Math.cos(i*13.8),r=180+95*Math.sin(2*i+1)+75*u;
   c.globalAlpha=Math.min(1,t*9)*Math.max(0,1-u*1.7)**2*.38;
   c.beginPath();c.moveTo(29,0);c.lineTo(r,w);c.lineTo(r,-w);c.closePath();c.fill();
  }
  c.restore();
  for(let i=0;i<38;i++){
   const p=(u-(i%7)*.047)*1.41;if(p<=0||p>=1)continue;
   const a=i*2.39996,r=55+(70+(i*47)%145)*(1-(1-p)**3);
   const sx=x+r*Math.cos(a),sy=y+.79*r*Math.sin(a)-p*42;
   const s=(6+(i*13)%12)*Math.sin(Math.PI*p)**.6;
   const pastel=i%3?'#ffc348':'#47ffe7';
   c.globalAlpha=1;glow(sx,sy,s*2.5,pastel,.38);
   c.save();c.translate(sx,sy);c.rotate(.32*Math.sin(i+3*t));c.globalAlpha=.9;
   c.fillStyle=i%3?'#fff5b4':'#afffff';c.beginPath();
   for(let j=0;j<4;j++){c.rotate(TAU/4);c.lineTo(0,-s);c.quadraticCurveTo(s*.1,-s*.1,s,0)}
   c.closePath();c.fill();c.restore();
  }
 }
 function front(dt){
  c.save();c.globalCompositeOperation='lighter';
  if(won){
   const t=now-wonAt;
   triumph(center[0],center[1],t);
   if(t<1.6){
    const [x,y]=center;
    glow(x,y,240,'#ffcf65',Math.max(0,.35-t*.3));
    if(!reduced)for(let i=0;i<3;i++){
     const u=(t-i*.17)/1.1;if(u<0||u>1)continue;
     c.strokeStyle=i===1?'#59ede7':'#ffd280';c.lineWidth=(1-u)*7;
     c.globalAlpha=(1-u)**2*.67;c.beginPath();c.arc(x,y,50+300*u,0,TAU);c.stroke();
    }
   }
  }
  for(const p of parts){
   p.vy+=380*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;
   const f=Math.max(0,p.life/p.total);
   c.globalAlpha=f;c.fillStyle=p.color;
   const radi=p.r*f;
   c.fillRect(p.x-radi,p.y-.4*radi,radi*2,.8*radi);
   c.fillRect(p.x-.4*radi,p.y-radi,.8*radi,radi*2);
  }
  parts=parts.filter(p=>p.life>0);c.restore();
 }
 function draw(dt){
  now+=dt;
  c.setTransform(canvas.width/1280,0,0,canvas.height/720,0,0);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
  c.save();background();c.restore();
  c.save();scene.draw(c,now,dt);c.restore();front(dt);
 }
 function clear(){detail.reset();if(pressed!=null)scene.cancel?.();pointer.down=false;pressed=null}
 const events=new AbortController();
 const detail=touchDetail(canvas.parentElement,[canvas],1280,720,events.signal);
 function on(type,fn){canvas.addEventListener(type,fn,{signal:events.signal})}
 function track(e){
  const b=canvas.getBoundingClientRect();pointer.x=(e.clientX-b.left)*1280/b.width;pointer.y=(e.clientY-b.top)*720/b.height;
 }
 on('pointerdown',e=>{
  if(stopped||pressed!==null||e.button!==0)return;
  unlock();track(e);
  if(e.pointerType==='touch'&&detail.focus(e,scene.detail?.(pointer.x,pointer.y))){pointer.x=pointer.y=-500;return}
  pressed=e.pointerId;canvas.setPointerCapture(pressed);pointer.down=true;scene.down?.(pointer.x,pointer.y);
 });
 on('pointermove',e=>{if(stopped||(pressed!==null&&pressed!==e.pointerId))return;track(e);scene.move?.(pointer.x,pointer.y)});
 on('pointerup',e=>{if(pressed!==e.pointerId)return;track(e);pointer.down=false;pressed=null;scene.up?.(pointer.x,pointer.y);detail.reset();if(e.pointerType!=='mouse'){pointer.x=pointer.y=-500}});
 on('pointerleave',()=>{if(pressed===null){pointer.x=pointer.y=-500;scene.move?.(-500,-500)}});
 on('lostpointercapture',e=>{if(pressed===e.pointerId)clear()});
 on('pointercancel',clear);
 let last=0;
 function frame(stamp){
  const dt=last?Math.min(.05,(stamp-last)/1000):0;
  last=stamp;
  if(!stopped&&!document.hidden)draw(dt);
  n=requestAnimationFrame(frame);
 }
 draw(0);n=requestAnimationFrame(frame);
 return {
  pause(v){if(v)clear();stopped=v;last=0;scene.pause?.(v);
   talk?.quiet(v||!activeSound);
   if(talk&&audio&&activeSound){if(v)audio.suspend().catch(()=>{});else if(audio.state==='suspended')unlock()}
  },
  skipFight(){if(!stopped&&!won){clear();unlock();scene.skipFight?.()}},
  hint(){if(!stopped&&!won){unlock();scene.hint?.()}},
  key(k,v){if(!stopped)scene.key?.(k,v)},
  debug(){return {id:route.id,won,attempts,stopped,mix:talk?.mix(),line:talk?.playing,speech:!!talk?.active,scene:scene.debug?.()}},
  close(){talk?.dispose();if(voice===talk)voice=null;clear();events.abort();cancelAnimationFrame(n);scene.dispose?.()}
 };
}
