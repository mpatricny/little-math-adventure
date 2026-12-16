import scene from './scenes.json';
import {step,mix,arc} from '../odpluti/voyage.js';
import {label,star,shadow} from '../../silverpond-passage-v4/scenery.js';
const host=id=>scene.elements.find(x=>x.id===id);
function sprite(c,im,x,y,h,angle=0){
 const w=h*im.width/im.height;c.save();c.translate(x,y);c.rotate(angle);
 c.drawImage(im,-w/2,-h/2,w,h);c.restore();
}
function broken(c,a,u,glow){
 // The bridge is secured on the left. The other end hangs below the broken link.
 const d=step(u,.42,.99),bend=.28*d;
 const x=-174,y=0;
 c.save();
 c.translate(x,y);c.rotate(bend);
 const L=354,h=L*a.deck.height/a.deck.width;
 c.drawImage(a.deck,-25,-15,L,h);c.restore();
 sprite(c,a.links,x,-90,187);
 sprite(c,a.chain,x+300,-114,115);
 sprite(c,a.chain,x+300*Math.cos(bend),y+300*Math.sin(bend)-57,96,Math.PI);
 const X=x+300,Y=-55+32*d;
 glow(c,X,Y,85,'#ffb32e',.9);
 for(let i=0;i<12;i++){
  const t=step(u,.55,.88+i*.06);
  star(c,X+Math.cos(i*14)*t*75,Y-arc(t)*42+t*70,arc(t)*7,'#fff0a8');
 }
}
export function discussion(c,s,a,glow,burst){
 if(s.phase!=='trade')return;
 const t=s.reduced?0:s.time,index=s.line,u=s.t*(s.reduced?3:1);
 const pos=host('history');
 const [x,y,,h]=s.path.at(s.p);
 const speaker=index===0||index===4?[x,y-h-25]:[s.room.zones[1].x,s.room.zones[1].y-102];
 glow(c,...speaker,38,'#ffdf86',.56);star(c,...speaker,10+Math.sin(3*t),'#fff3ad');
 if(index>=1&&index<=3){
  c.save();
  c.translate(pos.x,pos.y);c.globalAlpha=s.reduced?1:step(u,0,.24);
  const W=pos.width,H=pos.height;
  const border=()=>{c.beginPath();c.roundRect(-W/2,-H/2,W,H,39)};
  border();c.fillStyle='#18202a';c.shadowColor='#080812ca';c.shadowBlur=22;c.fill();
  c.shadowBlur=0;c.save();c.clip();
  if(index===1){
   const wash=c.createRadialGradient(0,0,10,0,0,W*.6);
   wash.addColorStop(0,'#805536');wash.addColorStop(1,'#0c1826');
   c.fillStyle=wash;c.fillRect(-W/2,-H/2,W,H);
   broken(c,a,u,glow);
  }else{
   const img=index===2?a.memoryGoods:a.memoryGuard;
   const scale=Math.max(W/img.width,H/img.height)*(s.reduced?1:1+.055*step(u,0,4.4));
   c.drawImage(img,-img.width*scale/2,-img.height*scale/2,img.width*scale,img.height*scale);
   if(index===3){
    glow(c,42,105,82,'#ffb320',.38+.12*Math.sin(6*t));
    burst(c,50,109,91,u-.68,'#ffa744',24);
   }
  }
  c.restore();border();c.lineWidth=7;c.strokeStyle='#572e18';c.stroke();c.lineWidth=3;c.strokeStyle='#e2b761';c.stroke();
  c.restore();
 }
 if(index===5){
  const pos=host('trade'),{x,y}=pos;
  const plate=a.plaque,w=pos.width,h=w*plate.height/plate.width;
  c.drawImage(plate,x-w/2,y-h/2,w,h);
  sprite(c,a.ore,x-63,y,53);
  label(c,'× 6',x+28,y,43);
  const cart=s.room.zones.find(z=>z.id==='cart');
  // Empty sockets are a request. No ore has been earned at this point.
  for(let i=0;i<6;i++){
   const k=step(u,.13*i,.13*i+.53);
   const px=mix(x-65,cart.x-29+i%3*29,k),py=mix(y,cart.y-64-23*Math.floor(i/3),k)-arc(k)*56;
   c.save();c.globalAlpha=.88*k;shadow(c,px,py,13,12,'#201726');
   c.beginPath();c.arc(px,py,12,0,2*Math.PI);c.strokeStyle='#ffcb6a';c.lineWidth=2;c.stroke();c.restore();
  }
  burst(c,812,495,88,u-2.14,'#ffe98d');
 }
}
