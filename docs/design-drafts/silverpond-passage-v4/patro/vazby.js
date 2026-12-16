// Fit physical rewards into the machine which asked for them. Between two
// pre-rendered states the child actually controls the moving part.
import scene from './scenes.json' with {type:'json'};
import {clamp,smooth} from './atelier.js';
export const fitting=id=>scene.fittings[id];
export function materials(id){
 const f=fitting(id);if(!f)return [];
 return [id==='N04'?'lensSeat':null,f.shot,f.after,f.item,...(id==='MA'?['redValve','para-domu']:id==='K06'?['tip','newPick']:[])].filter(Boolean);
}
export function attach(s){
 s.place={...fitting(s.id),inserted:[],action:null};
}
export function tryPart(s,key){
 const p=s.place;
 if(!p||p.action||!key)return;
 let index=key==='part'?p.slots.findIndex((v,i)=>!p.inserted.includes(i)):key.startsWith('joint-')?+key.slice(6):-1;
 if(index<0||index>=p.slots.length||p.inserted.includes(index))return;
 if(p.items&&index!==p.inserted.length){s.fx('kamen',.12);return}
 p.action={i:index,since:s.t};
 s.fx(s.id==='M04'?'brzda':'kov');
}
export function vent(g,k){
 const [x,y]=scene.fittings.MA.slots[0],t=g.t;
 g.light(x,y,74,'#ffba43',.25+.13*Math.cos(t*2.7));
 g.image('redValve',x,y,94,90,{angle:-1.57*(1-k)});
 if(k<1)for(let i=0;i<19;i++){
  const a=(t*.9+i/19)%1;
  g.light(x-30+6*Math.cos(3*i)+12*Math.sin(a*7),y-a*121,21+a*26,'#d7f0ff',.12*(1-a)*(1-k));
 }
 if(k>0){
  const a=g.host('glowingWindow'),im=g.getAsset('para-domu');
  const cut=[im.width*.798,im.height*.467,im.width*.073,im.height*.1];
  g.image('para-domu',a.x,a.y,a.width,a.height,{cut,opacity:k});
  g.light(a.x,a.y+6,44,'#ffaa30',(.49+.12*Math.sin(5*t))*k);
  for(let i=0;i<5;i++){const q=(t*.48+i/5)%1;g.light(x+q*560,y,50,'#ff9426',.4*k*Math.sin(q*Math.PI))}
 }
}
export function drawPart(s,g,drag){
 const p=s.place,at=g.host('specialItem'),a=p.action;
 const t=a?s.t-a.since:-1,done=p.inserted.length+1===p.slots.length&&a;
 const u=clamp(t/.42),wheel=s.id==='M06',rail=s.id==='P03';
 const item=p.items?.[p.inserted.length]||p.item;
 const until=p.duration+.47,flight=drag?.key==='part'&&drag.moved;
 g.backdrop(done&&p.after&&t>(wheel?1.27:.42)?p.after:p.shot,.03);
 if(s.id==='MA')vent(g,smooth(0,1,t/.83));
 if(s.id==='N04')g.image('lensSeat',684,418,171,94,{glow:7});
 if(p.item==='clamp')for(const i of p.inserted){const [x,y,w,h]=p.slots[i];g.image(p.item,x,y,w,h,{flip:i?-1:1})}
 if(p.items)for(const i of p.inserted){const [x,y,w,h]=p.slots[i];g.image(p.items[i],x,y,w,h,{glow:5})}
 if(s.pair)g.turn(s.id==='M03'||s.id==='MA'||(rail||p.items||p.item==='clamp')&&p.inserted.length===1?'B':'A','mineTurn');
 for(const [i,[x,y,w,h]] of p.slots.entries()){
  const occupied=p.inserted.includes(i),focus=a?.i===i;
  if(occupied||focus||p.items&&p.inserted.length!==i)continue;
  const over=g.hover==='joint-'+i;
  const c=g.c,glow=over?'#74fff7':'#ffc058';
  g.light(x,y,.75*w,glow,over?.66:.2+.09*Math.sin(s.t*3));
  c.save();c.lineWidth=5;c.strokeStyle=glow;c.setLineDash([12,10]);c.lineDashOffset=-s.t*26;
  c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,Math.min(w,h)*.38);c.stroke();c.restore();
  if(p.item)g.image(item,x,y,w*.88,h*.88,{opacity:over?.51:.26});
  if(!a)g.button('joint-'+i,p.label+' '+(i+1),x,y,w+26,rail?h:h+22);
 }
 if(p.item&&!a&&!flight){
  g.image('tile',at.x,at.y,at.width+29,at.height+29);
  g.image(item,at.x,at.y,at.width-6,at.height-6,{glow:11});
  if(!a)g.button('part',p.label,at.x,at.y,at.width+26,at.height+26);
  if(rail)g.words('×'+(2-p.inserted.length),at.x+114,at.y,48);
 }
 if(flight&&p.item)g.image(item,drag.x,drag.y,at.width,at.height,{glow:18});
 if(rail&&!(done&&u===1))for(const i of p.inserted){
  const [x,y,w,h]=p.slots[i];
  // Reuse the matching lit, bolted joint from the repaired rail, including its contact shadow.
  const c=g.c;c.save();c.beginPath();c.rect(x-w/2-13,y-h/2-7,w+26,h+15);c.clip();g.backdrop(p.after,.03);c.restore();
 }
 if(!a)return;
 const [x,y,w,h]=p.slots[a.i];
 if(p.item&&(!done||!p.after||u<1||wheel)){
  const k=wheel&&t>1.55?clamp((2.1-t)/.55):u;
  const angle=wheel?Math.PI*2*smooth(0,1,(t-.42)/.92):s.id==='K06'&&a.i===1?-Math.PI/6:0;
  g.image(item,smooth(at.x,x,k),smooth(at.y,y,k)-Math.sin(k*Math.PI)*67,smooth(at.width,w,k),smooth(at.height,h,k),{angle,glow:13});
 }
 if(t>.3)g.flecks(x,y,t-.3);
 if(s.id==='K06'&&t>.42&&a.i===1)g.flecks(x+105,y,t-.5);
 if(t<until)return;
 p.inserted.push(a.i);p.action=null;
 if(p.inserted.length===p.slots.length){
  if(s.id==='P03')s.attempt?.(true);
  s.place=null;s.attached=true;s.fittedAt=s.t;
  if(p.end){s.finish();return}
  if(s.task)s.speak(s.id==='N04'||s.id==='N01'?'start':'fit');
  else {s.word=s.words.length-1;s.speak('finish')}
 }
}
