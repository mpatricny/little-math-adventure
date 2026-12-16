import {shadow,clamp,base,mix,PI,rings,flame,ease} from './scenery.js';
const frames={
 crab:[200,200,4,100,151,108],crabH:[200,200,4,100,155,108],crabA:[200,200,4,100,152,108],
 leaf:[176,160,8,90,134,132],leafA:[220,200,6,110,172,149],
 attack:[200,200,8,99,189,136],foxA:[240,240,4,128,222,186]
};
function clip(c,api,k,x,y,h,n,flip=false){
 const [w,b,cols,cx,feet,visible]=frames[k],s=h/visible;
 shadow(c,x,y,h*.42);
 c.save();c.translate(x,y);if(flip)c.scale(-1,1);
 c.drawImage(api.art[k],n%cols*w,Math.floor(n/cols)*b,w,b,-cx*s,-feet*s,w*s,b*s);
 c.restore();
}
export function player(c,api,x,y,h,d,walk,fox,attack=-1){
 if(attack>=0&&attack<=1){
  const n=fox?7:8;
  clip(c,api,fox?'foxA':'attack',x,y,h,Math.min(n-1,Math.floor(n*attack)),fox);
 }else (fox?api.fox:api.hero)(x,y,h,d,walk);
}
export function friend(c,api,k,x,y,h,frame=0,flip=false){
 shadow(c,x,y,h*.34);
 base(api,k+frame,x,y+h*.069,h*1.135,flip);
}
export function beast(c,api,k,x,y,h,t,hurt=0,defeated=false,charge=0){
 const wind=api.reduced?0:t;
 if(k==='bee'){
  // Align the head between the distinct upstroke and downstroke drawings.
  // Keep the flight phase independent of x, including during a dive.
  const impact=Math.sin(PI*hurt),dive=Math.sin(PI*charge)**2;
  const drift=wind*2.35+.24*Math.sin(wind*2.8);
  const cx=x+h*(.19*Math.sin(drift)+.054*Math.sin(2.7*wind));
  const cy=y-h*(.92+.094*Math.sin(drift*2)+.052*Math.sin(3.9*wind)+.21*impact-.29*dive);

  if(api.art.Afly){
   // Anchor the thorax in the eight separately drawn wing and action poses.
   const wing=[0,1,2,3,2,1][Math.floor(wind*16)%6];
   const f=defeated?7:hurt>.12&&hurt<.74?6:charge>.18&&charge<.78?4:wing;
   const [px,py]=[[.49,.50],[.46,.51],[.48,.55],[.49,.55],[.49,.49],[.48,.50],[.49,.56],[.46,.53]][f];
   const w=h*1.35;
   shadow(c,cx,y,h*(.31+.09*dive),h*.052,'#26132351');
   c.drawImage(api.art.Afly,(f%4)*320,Math.floor(f/4)*320,320,320,cx-w*px,cy-w*py,w,w);
   api.glow(cx,cy,h*.49,'#ffeab4',impact*.67);
   return;
  }
  const frame=hurt>0&&hurt<.67?2:Math.floor(wind*14)%2;
  const [dx,dy]=[[12,-46],[47,-85],[12,-24]][frame],s=h/407;
  shadow(c,cx,y,h*(.31+.09*dive),h*.052,'#26132351');
  const img=api.art[k+frame];
  api.sprite(k+frame,cx+dx*s,cy+dy*s,img.width*s,img.height*s);
  api.glow(cx,cy,h*.49,'#ffeab4',impact*.67);
  return;
 }
 shadow(c,x,y,h*.4,h*.060,'#391e262f');
 if(k==='crab'){
  let frame=Math.floor(9*wind)%24;if(frame>12)frame=24-frame;
  const key=hurt?'crabH':charge?'crabA':'crab';
  clip(c,api,key,x,y,h,charge||hurt?Math.min(6,Math.floor((charge||hurt)*7)):frame,defeated);
 }else if(k==='leaf'){
  clip(c,api,charge?'leafA':'leaf',x,y,h,charge?Math.min(11,Math.floor(charge*12)):Math.floor(wind*7)%8,defeated);
 }else{
  const hop=charge?Math.sin(PI*charge):0,cyc=(wind+(x%61)*.011)%3.5;
  const f=defeated?3:hurt?1:charge?(charge<.22||charge>.84?1:2):cyc>3.1?1:0;
  base(api,k+f,x,y+h*.078-hop*42,h*1.13);
  if(!defeated){
   const px=x+(k==='bug'?.22:.07)*h,py=y-h*(f===1?.60:.72)-hop*42;
   api.glow(px,py,h*.36,'#d153ff',.36+.2*Math.sin(wind*3));
  }
 }
 if(hurt)api.glow(x,y-h*.54,h*.84,'#ffeab4',Math.sin(PI*hurt)*.61);
}
export function skiff(c,api,t,x,y,row,people){
 const top=y-166;
 const wave=api.reduced?0:Math.sin(t*2.3);
 rings(c,x-13,y-8,t,119);
 c.save();c.translate(x,y+wave*3);c.rotate(wave*.012);c.translate(-x,-y);
 base(api,'boat',x,y,166);
 const strokes=row?(t*1.28)%1:(t*.43)%1;
 const stage=strokes<.45?0:1;
 base(api,'sailor'+stage,x+31+(row?Math.sin(strokes*PI*2)*4:0),y-33,107);
 people();
 // Fore planking masks passengers at the gunwale while the hull heaves.
 c.save();c.beginPath();c.moveTo(x-117,y-60);
 c.quadraticCurveTo(x-18,y-39,x+72,y-73);c.lineTo(x+95,y-74);c.lineTo(x+98,y+6);c.lineTo(x-117,y+6);
 c.closePath();c.clip();base(api,'boat',x,y,166);c.restore();
 api.glow(x+102,top+51,32,'#ffd344',.38+.10*wave);
 c.restore();
}
export const gateway={x:830,y:542,h:518};
export function gatehouse(c,api,t,aperture,inside){
 const {x,y,h}=gateway,scale=h/api.art.portal.height;
 const u=e=>x+(e-232.5)*scale,v=e=>y+(e-402)*scale;
 c.save();
 c.beginPath();c.moveTo(u(116),y);c.lineTo(u(116),v(217));c.bezierCurveTo(u(116),v(60),u(350),v(60),u(350),v(217));c.lineTo(u(350),y);c.closePath();c.clip();
 c.fillStyle='#160f17';c.fillRect(x-190,100,380,460);
 if(aperture){
  api.sprite('town',x,349,761,429);
  c.fillStyle='#150c1a67';c.fillRect(x-170,136,340,411);
  c.drawImage(api.art.pave,168,26,481,198,x-180,439,360,148);
  for(const s of [-1,1]){base(api,'braze',x+s*97,475,93);flame(c,api,x+s*97,405,t,.82)}
  api.glow(x,395,165,'#ffc347',.29);
 }
 const im=api.art.doors,w=347,dw=w/2,dh=w*im.height/im.width;
 for(const side of [-1,1]){
  const off=(side<0?-dw:0)+side*aperture*dw;
  c.drawImage(im,side<0?0:im.width/2,0,im.width/2,im.height,x+off,y-dh+7,dw,dh);
 }
 if(aperture>.89)inside();
 c.restore();
 base(api,'portal',x,y,h);
 for(const side of [-1,1]){
  base(api,'braze',x+side*229,y+4,119);
  flame(c,api,x+side*229,y-80,t,1.08);
 }
}
