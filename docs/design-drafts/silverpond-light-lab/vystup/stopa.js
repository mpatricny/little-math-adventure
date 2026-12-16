import {host,step,clamp,mix,sin,arc,cleared,min,max,PI} from './route.js';
const timer=s=>s.t*(s.reduced?3:1);
function place(a,draw,key,id,change={}){
 const b=host(id),img=a[key],w=b.width,h=w*img.height/img.width;
 draw({im:key,norm:key+'-n',kind:6,x:b.x-w/2,y:b.y-h,w,h,...change});
}
export function traceProps(s,a,draw){
 if(s.index===0&&cleared(s)&&!s.stamp&&s.phase!=='arrive')place(a,draw,'token','stamp',{angle:.18});
 if(s.index===2||s.index===5){
  const cap=host('rockShelf'),w=cap.width,h=w*a.rockShelf.height/a.rockShelf.width;
  draw({im:'rockShelf',kind:7,x:cap.x-w*.5,y:cap.y-h*.5,w,h,angle:cap.angle*PI/180});
  place(a,draw,'rail','spur');
  place(a,draw,'mouth','tunnel');
  if(s.index===2)place(a,draw,'rubble','rubble');
  place(a,draw,'sign','post');
  const u=s.phase==='kindle'?timer(s):0;
  place(a,draw,'ash','ash',{alpha:1-(s.badge?.78:.72*step(u,1.9,3.2))});
 }
 if(s.index===3){
  // The fragment is in the retaining wall by the first step, present both
  // before the fox finds the gilding and on the walk back from the gate.
  const b=host('fragment'),w=b.width,h=w*a.chip.height/a.chip.width;
  draw({im:'shade',kind:7,x:b.x-w*.67,y:b.y+h*.32,w:w*1.35,h:w*.22,alpha:.83});
  draw({im:'chip',kind:7,x:b.x-w*.5,y:b.y-h*.5,w,h,angle:-.07});
 }
 if(s.index===4){
  place(a,draw,'chain','chain',{angle:.017*sin(1.7*s.time)});
  const f=host('flag-reply');
  draw({im:'shade',kind:7,x:f.x-.54*f.width,y:f.y-7,w:.58*f.width,h:10,alpha:.69});
  place(a,draw,'flag','flag-reply');
 }
}
// Paws are registered to the same contact line in every illustrated animation cell.
export function hunt(s,draw,x,y,h){
 const finding=s.phase==='sniffMap';
 const u=timer(s)*(finding?6.48/3.8:1);
 const approach=step(u,0,.61),seek=step(u,1.34,1.96),back=step(u,4.7,6.32);
 const px=mix(mix(x,finding?551:987,approach)+(finding?9:-6)*seek,x,back);
 const py=mix(mix(y,finding?689:642,approach),y,back);
 const n=u<.3?0:u<.57?1:u<1.88?[2,3,2,1,2,3,2][Math.floor((u-.57)*5)]:
     u<3.05?[4,5,6][Math.floor((u-1.88)*7.69)%3]:u<3.34?1:7;
 const size=h*.61*443/302;
 draw({im:'shade',kind:7,x:px-h*.32,y:py-6,w:h*.64,h:12,alpha:.66});
 draw({im:'sniff',norm:'sniff-n',kind:6,x:px-size/2,y:py-size*.882,w:size,h:size,
  uv:[(n%4)/4,Math.floor(n/4)/2,.25,.5]});
}
function item(c,im,x,y,w,alpha=1){
 const h=w*im.height/im.width;
 c.save();c.globalAlpha=alpha;c.drawImage(im,x-w/2,y-h/2,w,h);c.restore();
}
export function traceFx(c,s,a,glow,burst){
 const t=s.reduced?0:s.time;
 if(s.index===0&&cleared(s)&&!s.stamp&&s.phase!=='arrive'){
  const b=host('stamp');
  glow(c,b.x,b.y-b.width*.5,44,'#ffb934',s.hover==='stamp'?.46:.23+.11*sin(4*t));
 }
 if(s.index===0&&s.stamp&&s.time-s.flash<1){
  const b=host('stamp'),u=step(s.time-s.flash,.05,.97);
  const x=b.x,y=b.y-b.width*.5-70*u;
  glow(c,x,y,53,'#ffb934',.58*(1-u));item(c,a.token,x,y,b.width*(1+.68*arc(u)),1-step(u,.72,1));
 }
 if(s.index===3&&!s.descending&&(s.phase==='sniffMap'||s.mapFound)){
  const b=host('fragment'),u=timer(s),k=s.mapFound?1:step(u,1.97,2.4);
  if(k){
   const very=s.hover==='map'||s.mapFocus;
   const w=b.width,y=b.y;
   c.save();c.translate(b.x,y);c.rotate(-.08);
   glow(c,0,0,w*(very?.93:.69),'#ffc350',k*(very?.68:.41)*(.82+.18*sin(5*t)));
   // Follow the chipped edge of the stone. Only the ridge and the glowing
   // switchbacks are exposed here. Pressing the stone reveals the full relief.
   c.scale(w/100,w/100);c.beginPath();
   c.moveTo(-38,11);c.lineTo(-27,-13);c.lineTo(-4,-30);c.lineTo(12,-23);
   c.lineTo(37,-3);c.lineTo(19,3);c.lineTo(2,17);c.lineTo(-24,22);
   c.closePath();c.clip();c.globalAlpha=.73*k;
   c.drawImage(a.relief,0,0,1060,509,-45,-31,104,50);
   c.globalCompositeOperation='overlay';c.globalAlpha=.75;
   item(c,a.chip,0,0,100,.66);
   c.restore();
   if(s.phase==='sniffMap')burst(c,b.x,y,81,u-2.0,'#ffd470',20);
  }
  return;
 }
 if(s.index!==2)return;
 const b=host('badge'),spur=host('post'),fire=s.room.lights[0];
 if(s.phase==='kindle'){
  const u=timer(s);
  for(const time of [1.97,2.36,2.75]){
   const f=(u-time)*2.65;
   if(f<0||f>1||s.reduced)continue;
   c.save();c.globalAlpha=1-f;
   for(let i=0;i<15;i++){
    const z=(i%3)+.4;
    c.fillStyle=['#a19586','#514337','#eacc90','#5b5050'][i%4];
    c.beginPath();c.arc(b.x+(13+(i*29%43))*f,b.y+11-arc(f)*(10+i*41%29)+f*14,z,0,2*PI);c.fill();
   }
   c.restore();
  }
  if(u>2.65&&u<5.85){
   const rise=step(u,2.65,3.65),take=step(u,4.69,5.63);
   const x=mix(b.x,1004,rise),y=mix(b.y+8,476,rise)+take*131;
   const w=mix(22,91,rise)*(1-.79*take);
   const alpha=step(u,2.65,2.93)*(1-step(u,5.44,5.84));
   glow(c,x,y,w*1.03,'#ffbd50',alpha*.81);
   item(c,a.token,x,y,w,alpha);
   burst(c,x,y,61,u-3.54,'#ffe8a0',21);
  }
  if(u>5.2)for(let i=0;i<12;i++){
   const k=step(u,5.22+i*.056,5.88+i*.056);
   glow(c,mix(fire[0],1151,k),mix(fire[1],269,k),23,'#ffd055',.6*arc(k));
  }
 }
 if(!s.descending&&(s.hover==='sign'||s.time-s.postTime<2)){
  const k=step(s.time-s.postTime,0,1.3);
  glow(c,spur.x,spur.y-45,53,'#ffc450',.48);
  if(k>=0&&k<1&&!s.reduced)glow(c,mix(spur.x,207,k),mix(spur.y-44,528,k)-arc(k)*17,31,'#ffb541',.77*arc(k));
 }
 if(s.descending||s.lit){
  const k=.48+.19*sin(4*t);
  glow(c,spur.x+6,spur.y-42,51,'#ffbf4e',k);
  if(s.descending)for(let i=0;i<4;i++){
   const f=(.4*t+i*.25)%1;
   glow(c,mix(399,183,f),mix(649,572,f),17,'#fec94c',.66*arc(f));
  }
 }
}
