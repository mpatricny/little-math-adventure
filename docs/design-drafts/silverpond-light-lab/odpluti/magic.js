import {W,H,clamp,lamps,step,get,mix,arc,switches,poses} from './voyage.js';
import tips from './plany/veslo.json';
import {rgb,lamp} from './render.js';
import {drawBadge,HEIGHTS} from '../../silverpond-passage-v4/dvojice/crew.js';
const {sin,cos,PI}=Math,turn=2*PI;
const amber='255,173,61',mint='93,255,245',pearl='229,251,255';
export function effects(c,s){
 c.clearRect(0,0,W,H);
 if(![0,5].includes(s.view))return;
 const t=s.reduced?0:s.time,l=s.light,b=s.boat,u=s.phaseT;
 function glow(x,y,r,col,a){
  if(a<.003||r<=0)return;
  c.save();c.globalAlpha=clamp(a);c.globalCompositeOperation='lighter';
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgb('+col+')');g.addColorStop(.31,'rgba('+col+',.34)');g.addColorStop(1,'rgba('+col+',0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
 }
 function mote(x,y,r,col,a){
  c.globalAlpha=clamp(a);c.fillStyle='rgb('+col+')';
  c.beginPath();c.arc(x,y,r,0,turn);c.fill();c.globalAlpha=1;
 }
 function star(x,y,r,col,a){
  c.save();c.translate(x,y);c.globalAlpha=clamp(a);c.fillStyle='rgb('+col+')';c.beginPath();
  c.moveTo(0,-r);for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r*.78,0);c.rotate(PI*.5)}
  c.fill();c.restore();
 }
 const ring=(x,y,r,k,col,a,line=1.2)=>{
  c.strokeStyle='rgba('+col+','+clamp(a)+')';c.lineWidth=line;c.beginPath();c.ellipse(x,y,r,r*k,0,0,turn);c.stroke();
 };
 const sparkle=(x,y,k,col,n=34)=>{
  if(k<0||k>=1)return;
  for(let i=0;i<(s.reduced?3:n);i++){
   const a=72*i+3,d=(.5+.45*sin(i*2))*k*115;
   const px=x+d*cos(a),py=y+d*sin(a)-88*k+135*k*k;
   const r=(2+3.1*(i%3))*(1-k);
   star(px,py,r,i%4?col:pearl,1-k);
   if(i%5===0)glow(px,py,r*2,col,.67*(1-k));
  }
 };
 if(s.power>.01){
  const x=l.x,y=l.y,k=s.power;
  glow(x,y,65,rgb[s.color],k*.19);glow(x,y,20,rgb[s.color],k*.52);
  star(x,y,11+2*sin(6*t),pearl,.92*k);mote(x,y,2.4,pearl,k);
  for(let j=0;j<4;j++)mote(x+sin(t*1.6+j*2.7)*12,y+cos(t*3+j*1.6)*11,1.3,pearl,k*.66);
 }
 if(s.view===5)return;
 const on=1-step(s.time-s.success,0,1.1),f=s.fairy;
 const water=(x,y,scale)=>{
  for(let i=0;i<3;i++){
   const life=(t*.44+i/3)%1;
   ring(x,y+life*3,(11+life*21)*scale,.22,'176,221,244',(.42-.42*life),1);
  }
 };
 for(const [x,y,r]of [[110,550,58],[215,506,46],[65,459,44],[308,413,31],[591,403,15],[112,456,15],[455,437,14], [...lamp(s),b.w*.17]]){
  glow(x,y,r,amber,.32+sin(t*4.9+x)*.034);glow(x,y,r*.28,amber,.28);
 }
 if(s.pair){
  const [x,y]=lamp(s.pair),r=s.pair.boat.w*.17;
  glow(x,y,r,amber,.34);glow(x,y,r*.28,amber,.28);
 }
 for(let i=0;i<84;i++){
  const x=710+(i*83.57+t*3.1)%633,y=427+(i*125.45)%328;
  if(x<b.x+b.w*.49&&x>b.x-b.w*.48&&y<b.y&&y>b.y-b.w*.53)continue;
  if(s.pair){
   const q=s.pair.boat;
   if(x<q.x+q.w*.49&&x>q.x-q.w*.48&&y<q.y&&y>q.y-q.w*.53)continue;
  }
  const a=sin(i*314+t*1.75);
  if(a>.75)star(x,y,(a-.71)*14,pearl,(a-.75)*2.1);
 }
 for(let i=0;i<37;i++){
  const x=(i*321.4+sin(i+t*.42)*21+80)%780,y=496-((i*33.9+t*8)%373);
  const a=.5+.49*sin(t*1.6+i*83);
  mote(x,y,1.56,amber,a);glow(x,y,8,amber,.27*a);
 }
 for(let i=0;i<3;i++)water(lamps[i].x,682,1);
 function wake(team,index){
 const b=team.boat,r=b.w/313,stroke=poses(s,index).sailor;
 for(let j=0;j<24;j++){
  const a=Math.sin(t*2.6+j*9.1);
  c.fillStyle='rgba(236,245,247,'+(.27+.18*a)+')';
  c.beginPath();c.ellipse(b.x+(-128+j*9+6*a)*r,b.y+(a*3-j*.17)*r,(6+4*a)*r,r*.87,0,0,turn);c.fill();
 }
 if(stroke>=8){
  const returning=s.phase==='exchange'&&index===1;
  const speed=s.phase==='exchange'?step(u,0,.7)*(1-step(u,returning?2.75:1.75,returning?3.5:2.55)):step(u,0,1)*(1-step(u,5.75,6.6));
  for(let i=0;i<83;i++){
   const age=(i/83+u*.88)%1,edge=i%2?1:-1;
   const x=b.x+(returning?1:-1)*r*(46+age*216),y=b.y+r*(7+age*49+edge*(7+age*21)+sin(i*6)*4);
   c.fillStyle='rgba(196,250,255,'+speed*(1-age)*(.49+.33*sin(i*3.11))+')';
   c.beginPath();c.ellipse(x,y,(5+3*sin(i*22))*r,1.3*r,-.14,0,turn);c.fill();
  }
  const [dx,dy]=tips[stroke-8];
  if(dy>-4){
   const blade=dx-dy*.48,x=b.x+(returning?108-blade:blade)*b.w/378;water(x,b.y+4*r,r);
   for(let j=0;j<10;j++)mote(x+12*sin(2*j+t*4)*r,b.y+r*(5-13*Math.pow(sin(88*j+t*5),2)),1.52*r,pearl,.83);
  }
 }else water(b.x-b.w*.34,b.y+4,r);
 }
 wake(s,0);
 if(s.pair){
  wake(s.pair,1);
  for(const [i,team] of [s,s.pair].entries()){
   const boat=team.boat,hero=team.hero,look=s.looks[i];
   drawBadge(c,i,look.color,boat.x+boat.w*.094,boat.y-boat.w*.105,boat.w*.039);
   if(!hero.aboard)drawBadge(c,i,look.color,hero.x,hero.y-hero.jump-get('posadka').height*HEIGHTS[look.height]-18,13);
  }
 }
 if(s.success<0||on>0){
  const a=get('uvaz'),x=b.x-b.w*.46,y=b.y-b.w*.34;
  const k=step(s.time-s.success,0,.7),pull=s.bits===7?k:0;
  c.save();c.lineCap='round';c.beginPath();c.moveTo(a.x,a.y);
  c.quadraticCurveTo(mix((a.x+x)*.5,a.x+5,pull),y+18-14*pull,mix(x,a.x+5,pull),mix(y,a.y,pull));
  for(const [width,col]of [[4.7,'#342331'],[2.8,'#c99655'],[1,'#ffdea3']]){
   c.lineWidth=width;c.strokeStyle=col;c.stroke();
  }
  c.restore();
 }
 const inactive=s.bits!==7;
 const pick=typeof s.hover==='number'?s.hover:s.target?.item;
 const focus=typeof pick==='number'?pick:inactive&&s.hint!=null?s.hint:-1;
 for(let i=0;i<3;i++){
  const x=lamps[i].x-3,y=lamps[i].y-26,k=s.lit[i],pulse=.5+.5*sin(t*3.75+i);
  glow(x,y,62,mint,k*(.35+.08*pulse));glow(x,y,19,mint,k*.35);
  if(k>.7)star(x+9,y-8,8,pearl,.6+.35*pulse);
  if(i<2){
   const a=lamps[i],b=lamps[i+1];
   const active=focus>=0&&(focus===i||focus===i+1),alpha=active?.98:.32;
   c.save();c.strokeStyle='rgba(138,222,229,'+alpha+')';c.lineWidth=active?1.9:1;
   c.beginPath();c.moveTo(a.x+2,a.y+3);c.quadraticCurveTo((a.x+b.x)*.5,a.y+28,b.x-1,b.y+3);c.stroke();c.restore();
   if(active){
    const v=(t*1.1)%1;
    const px=mix(a.x,b.x,focus===i?v:1-v),py=a.y+3+arc(v)*12;
    star(px,py,8,pearl,1);glow(px,py,17,mint,.8);
   }
  }
  if(inactive&&focus>=0&&switches[focus]&(1<<i)){
   ring(x,y,focus===i?29+3*pulse:25,1,focus===i?amber:mint,focus===i?.82:.35,focus===i?2:1.3);
  }
  if(s.bits===7)sparkle(x,y,(s.time-s.success)/1.07,mint);
  else if(i===s.last)sparkle(x,y,(s.time-s.startFX)/.61,amber,16);
 }
 if(s.phase==='release'){
  const part=step(u,.22,.93),[lx,ly]=lamp(s);
  for(const a of lamps){const x=mix(a.x,lx,part),y=mix(a.y-26,ly,part)-arc(part)*124;
   glow(x,y,32,mint,.72);star(x,y,17,pearl,1)}
 }
 const fading=1-step(s.phase==='lake'?7:s.phase==='sail'?u:0,1.2,3.8);
 glow(f.x,f.y-43,82,'105,180,255',.24*fading);
 for(let i=0;i<18;i++){
  const a=i/18,v=(a+t*.36)%1;
  star(f.x+37*sin(i*18+t),f.y+9-v*76,4.7*(1-v),pearl,(1-v)*fading);
 }
 if(inactive&&s.hint!=null){
  const end=lamps[s.hint],v=s.reduced?1:clamp(((t+.3)%3.3)/1.46);
  const x=mix(f.x-12,end.x-6,v),y=mix(f.y-53,end.y-27,v)-arc(v)*48;
  if(v<1){star(x,y,13,pearl,.95);glow(x,y,25,mint,.7)}
  else ring(x,y,30+6*sin(4*t),1,pearl,.66,1.6);
 }
 if((!inactive&&s.phase==='free')||s.phase==='lake'){
  const x=b.x-4,y=b.y-b.w*.54-13+4*sin(4*t);
  glow(x,y,32,amber,.45);
  c.save();c.translate(x,y);if(s.phase==='lake')c.rotate(-PI/2);c.lineJoin='round';c.lineCap='round';
  c.beginPath();c.moveTo(-10,-5);c.lineTo(0,5);c.lineTo(10,-5);
  for(const [w,col]of [[9,'#362335'],[5,'#ffdb85']]){c.lineWidth=w;c.strokeStyle=col;c.stroke()}c.restore();
 }
}
