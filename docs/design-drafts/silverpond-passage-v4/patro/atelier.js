import {prepareCrewLooks,createCrew,loadLooks,COLORS,drawBadge} from '../dvojice/crew.js';
// Autorská kniha, bez Phaseru. Všechny pevné scény a ukotvení se čtou z jednoho souboru.
import data from './scenes.json' with {type:'json'};
import freight from './naklad.json' with {type:'json'};
import mining from './haviri.scenes.json' with {type:'json'};
const {art,cells}=window.scenario;
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(n,hi));
export const ease=k=>clamp(k)**2*(3-2*clamp(k));
export const mix=(x,y,k)=>x+(y-x)*k;
export const smooth=(x,y,k)=>mix(x,y,ease(k));
export const {width:W,height:H}=data;
export class SceneBuilder{
 constructor(visit){
  this.hosts=Object.fromEntries([...data.elements,...mining.elements,...freight.elements].map(e=>[e.id,e]));
  const room=data.rooms[visit.split('-')[0]];
  this.room=below&&room?.interior?{...room,...room.interior}:room;
  if(draft&&room?.workshop)this.room={...this.room,...room.workshop};
  this.underMountain=below;
  this.workshop=draft;
 }
 get(id){return this.hosts[id]}
 y(x){return floorY(this.room,x)}
}
export function floorY(room,x){
  const path=room.path;
  for(let i=1;i<path.length;i++){
   const [a,b]=path[i-1],[u,v]=path[i];
   if(x<=u)return mix(b,v,clamp((x-a)/(u-a)));
  }
  return path.at(-1)[1];
}
// These alternatives are confined to the review link and use the exact
// same room graph. Anchors may follow a changed perspective. They never replace approved game art.
const interiors={'vrchol-dolu':'stanice.jpg',cech:'cech.webp',zbrojnice:'zbrojnice.webp','kovarna-pred':'kovarna-pred.webp','kovarna-po':'kovarna-po.webp'};
const minePieces=new Set(['zvonice','openCar','grille','basket','worker','queenWorker','pulley','bell','slate','brzda-pred','brzda-po']);
const below=typeof location!=='undefined'&&location.protocol!=='file:'&&['hora','dilny'].includes(new URLSearchParams(location.search).get('interier'));
const draft=below&&new URLSearchParams(location.search).get('interier')==='dilny';
const preview={zvonice:'dul/zvonice-schody',zbrojnice:'vstupy/zbrojnice-zakazky',newFreight:'dul/preklad-rovny',
 P01Fight:'dul/chodba-boj',P03Fight:'dul/preklad-boj',P05Fight:'dul/stola-boj',BXFight:'dul/kralovna-boj',
 hiveCircle:'dul/kralovna-kruh',cartBody:'koleje/model/vozik'};
export async function decode(ids){
 const textures={};
 await prepareCrewLooks();
 const requested=new Set(ids);
 if(requested.has('zvonice')){
  // The unframed book and its local download use the very same plates.
  // Keep the old control set available for an explicit visual comparison.
  if(below)requested.add('slate');
  if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('interier')!=='puvodni')
   for(const k of Object.keys(art))if(art[k].liftControl)requested.add(k);
 }
 // Load the small transparent boulders with the two mine paintings, never
 // with the lift, shops or teaching boards. A downloaded book is self-contained.
 if(requested.has('chodba-volna')&&requested.has('stola-po')){
  requested.add('math-plaque');requested.add('gem');
  if(location.protocol!=='file:')for(let i=0;i<9;i++)requested.add('kamen-'+i);
 }
 await Promise.all([...requested].map(async key=>{
  if(preview[key]&&(draft||!['zvonice','zbrojnice'].includes(key))){
   if(draft){
    const el=new Image();el.src='revize/varianty/'+preview[key]+'.webp';await el.decode();textures[key]=el;
   }
   return;
  }
  if(/^kamen-[0-8]$/.test(key)){
   const el=new Image();el.src='revize/varianty/tezba/c/'+key+'.webp';await el.decode();textures[key]=el;return;
  }
  const sprite=key.startsWith('prop:')?art[key.slice(5)]:art['shot-'+key]||art[key];if(!sprite&&!(below&&minePieces.has(key)))throw Error('Chybí obrázek '+key);
  const el=new Image();el.src=below&&minePieces.has(key)?'revize/varianty/dul/'+key+'.webp':below&&interiors[key]?'revize/varianty/vstupy/'+interiors[key]:sprite.data;await el.decode();textures[key]=el;
 }));
 return textures;
}
export class Stage{
 constructor(canvas,id,images){
  this.looks=loadLooks();
  this.crew=createCrew(images.crew,cells,this.looks,images.normals);
  this.c=canvas.getContext('2d',{alpha:false});
  this.getAsset=id=>images[id];
  this.builder=new SceneBuilder(id);
  this.host=id=>this.builder.get(id);
  this.hits=[];this.hover='';this.down='';this.focus='';this.t=0;
 }
 start(){this.incident=null;this.hits.length=0;this.cast=[];this.c.setTransform(1,0,0,1,0,0);this.c.fillStyle='#0c1523';this.c.fillRect(0,0,W,H)}
 image(id,x,y,w,h=w,options={}){
  const c=this.c,im=this.getAsset(id);
  if(!im)throw Error('Chybí vrstva '+id);
  const {angle=0,base=false,flip=1,opacity=1,glow=0,cut=null}=options;
  const fw=cut?cut[2]:im.width,fh=cut?cut[3]:im.height,s=Math.min(w/fw,h/fh),dx=fw*s,dy=fh*s;
  c.save();c.translate(x,y);if(angle)c.rotate(angle);if(flip===-1)c.scale(-1,1);
  c.globalAlpha*=clamp(opacity);if(glow){c.shadowColor='#ffbf4e';c.shadowBlur=glow}
  const surface=this.incident?.world(id,im,cut,flip,base?-dy/2:0);
  if(surface)c.drawImage(surface,-dx/2,base?-dy:-dy/2,dx,dy);
  else c.drawImage(im,...(cut||[0,0,fw,fh]),-dx/2,base?-dy:-dy/2,dx,dy);
  c.restore();
  return {w:dx,h:dy};
 }
 backdrop(id,shade=0){
  const c=this.c,base=this.host('floor'),im=this.getAsset(id),s=Math.max(base.width/im.width,base.height/im.height);
  c.drawImage(im,base.x-s*im.width/2,base.y-s*im.height/2,im.width*s,im.height*s);
  if(shade){c.fillStyle='rgba(6,11,22,'+shade+')';c.fillRect(0,0,W,H)}
 }
 light(x,y,r,color='#ffb739',alpha=.6){
  const c=this.c,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.save();c.globalAlpha*=alpha;c.globalCompositeOperation='screen';c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
 }
 words(text,x,y,size,color='#ffefc2',stroke=5,inkHeight=0){
  const c=this.c;c.save();c.font='bold '+size+'px Georgia, "Noto Sans", serif';c.textAlign='center';c.textBaseline='middle';
  if(inkHeight){
   // Georgia uses old-style figures. Respect the painted height of the
   // whole numeral, including a descender, instead of its line box.
   const m=c.measureText(text),h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
   if(h>0){
    c.translate(x,y);const k=inkHeight/h;c.scale(k,k);
    x=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)*.5;
    y=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
    stroke/=k;
   }
  }
  c.lineJoin='round';c.lineWidth=stroke;c.strokeStyle='#190f0c';if(stroke)c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);c.restore();
 }
 line(points,color,width=4){
  const c=this.c;c.save();c.strokeStyle=color;c.lineWidth=width;c.lineCap=c.lineJoin='round';c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);c.stroke();c.restore();
 }
 dot(x,y,r,color,outline,sw=2){
  const c=this.c;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();if(outline){c.strokeStyle=outline;c.lineWidth=sw;c.stroke()}
 }
 plaque(x,y,w,h,stroke='#c99045',fill='#151f29e8',r=16){
  const c=this.c;c.save();c.fillStyle=fill;c.strokeStyle='#28160d';c.lineWidth=7;c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,r);c.fill();c.stroke();
  c.strokeStyle=stroke;c.lineWidth=2.7;c.stroke();c.restore();
 }
 pips(count,x,y,unit=8,color='#fff0c1'){
  if(count===null){this.words('?',x,y+1,unit*4.8,'#acddff');return}
  if(!count){this.dot(x,y,unit,'#08132aaa','#938167');return}
  const a=unit*1.35;
  for(const [dx,dy] of [[0,0],[-a,-a],[a,a],[a,-a],[-a,a]].filter((_,i)=>!i?count%2:i<=count-(count%2)))this.dot(x+dx,y+dy,unit,color,'#6d4119',Math.max(1,unit/5))
 }
 button(id,label,x,y,w=90,h=w,text=null,kind='normal'){
  const c=this.c,hot=this.hover===id||this.focus===id,down=this.down===id;
  this.hits.push({id,label,x,y,w,h});
  if(text===null)return;
  const yt=y+(down?2:hot?-2:0),s=Math.min(w,h);
  const active=hot||kind==='go'||kind==='on';
  const rim=kind==='bad'?'#ff8570':kind==='good'?'#7bfff3':active?'#ffe090':'#dfab65';
  const fill=kind==='bad'?'#732f32':kind==='good'?'#115c64':kind==='on'?'#20577b':kind==='go'?'#0c625c':'#152532';
  if(active)this.light(x,yt,s*.93,rim,hot?.5:.23);
  if(w===h){
   this.image('tile',x,yt,s-4,s-4);
   this.plaque(x,yt,s*.79,s*.79,rim,fill,s*.08);
  }else this.plaque(x,yt,w-6,h-6,rim,fill,Math.min(h*.18,14));
  if(text.startsWith('@'))this.image(text.slice(1),x,yt,s*.72);
  else this.words(text,x,yt+2,Math.min(s*.52,w/(text.length*.76+.74)),kind==='bad'?'#ffd3cb':'#fff3c1',3);
  if(this.focus===id){c.save();c.setLineDash([5,4]);c.lineWidth=2;c.strokeStyle='white';c.strokeRect(x-w/2,y-h/2,w,h);c.restore()}
 }
 hit(x,y,tolerance=0){
  let nearest,dist=Infinity;
  for(const p of this.hits){
   const dx=Math.abs(x-p.x),dy=Math.abs(y-p.y),d=Math.hypot(dx,dy);
   if(dx<=p.w/2+tolerance&&dy<=p.h/2+tolerance&&d<=dist){nearest=p.id;dist=d}
  }return nearest||'';
 }
 turn(owner,host){
  const {x,y,width}=this.host(host);
  const player=owner==='B'?1:0,bright=COLORS[this.looks[player].color].hex;
  const r=width/2;
  this.dot(x,y,r+3,'#15141c','#e4b25c',3);
  this.dot(x,y,r,'#131f28',bright,3);
  this.light(x,y,r*.95,bright,.34);
  this.crew.draw(this.c,{player,x:x-r*.23,y:y+r*.79,h:r*1.6,time:this.t,dir:1});
  this.crew.draw(this.c,{player,fox:true,x:x+r*.53,y:y+r*.59,h:r*.79,time:this.t,dir:-1});
  drawBadge(this.c,player,this.looks[player].color,x-r*.8,y-r*.62,r*.36);
 }
 party(actors,lighting=this.builder.room,renderActor){
  this.cast=actors;
  for(const a of [...actors].sort((a,b)=>a.y-b.y)){
   if(a.opacity===0)continue;
   this.c.save();this.c.globalAlpha*=a.opacity??1;
   if(a.jamb){
    const l=a.jamb<W/2?a.jamb:0,r=l?W:a.jamb;
    this.c.beginPath();this.c.rect(l,0,r-l,H);this.c.clip();
   }
   if(a.sill){this.c.beginPath();this.c.rect(0,0,W,a.sill);this.c.clip()}
   if(!renderActor?.(a))this.actor(a.fox,a.x,a.y,a.h,a.moving,a.dir,a.time,a.player,a.pose,lighting);
   this.c.restore()
  }
 }
 actor(fox,x,y,h,moving=false,dir=1,time=this.t,player=0,pose,lighting=this.builder.room){
  const badge=this.cast?.length===4&&this.looks[0].color===this.looks[1].color&&h>45?11:false;
  this.crew.draw(this.c,{player,fox,x,y,h,moving,dir,time,pose,badge,light:lighting.lightMode},this.incident?.crew);
 }
 flecks(x,y,t,big=false){
  if(t>1.3||t<0)return;
  const c=this.c;c.save();c.globalAlpha=clamp(1.3-t);this.light(x,y,160,'#ffb126',.65);
  for(let i=0;i<(big?47:15);i++){
   const a=2.4*i,r=(big?260:100)*t*(1+.6*Math.sin(i*37)),xx=x+r*Math.cos(a),yy=y+r*Math.sin(a)-90*t+127*t*t;
   this.dot(xx,yy,(2+i%4)*(1-t*.58),i%4?'#ffe393':'#ffffff');
   if(i%7===1)this.light(xx,yy,17,'#ffac34',.6);
  }c.restore()
 }
}
