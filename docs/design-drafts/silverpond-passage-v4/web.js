import {mix,PI,shadow,label,base,star,ease} from './scenery.js';
const nodes=[[107,265],[387,99],[387,431],[667,265]];
const lines=[[0,1,0],[1,3,1],[0,2,1],[2,3,0]];
const axle=[761,411];
export function tablet(api,seed){
 const unit=api.limit===20?4:2;
 const a=1+seed%unit,b=a+unit,d=a+unit+1,e=b+unit+1;
 const values=[a,b,d,e],hole=seed%2===0?2:1;
 let error,when=-5,help=-5,t=0,last=null,solved=0;
 const midpoint=values[hole];
 const choices=[midpoint-1,midpoint+1,midpoint].map((_,i,list)=>[233+i*154,648,list[(i+(seed%3))%3]]);
 function barrier(c,time,open){
  const y=504-80*open;
  for(const x of [761,975])shadow(c,x,549,33,7);
  c.save();
  c.beginPath();c.rect(723,414,296,133);c.clip();
  for(const x of [812,924])base(api,'chain',x,y,107);
  c.restore();
  api.sprite('rack',868,y,184,67);
  base(api,'beam',868,553,166);
  for(const x of [761,975]){
   api.sprite('cog',x,411,66,66,(x===761?1:-1)*open*PI*1.6);
   api.glow(x,411,35,open?'#3ae7ca':'#f6ae33',.39+.08*Math.sin(time*4));
  }
  api.sprite('cog',868,y-5,56,56,open*PI);
  api.glow(868,y-5,40,'#68fff4',.32+.25*open);
 }
 function draw(c,time){
  t=time;const r=api.reduced?0:t;
  const u=last?t-solved:0,turn=ease((u-.28)/.84);
  c.save();
  c.globalAlpha=1-ease((u-.88)/.56);
  const shade=c.createLinearGradient(0,0,848,0);
  shade.addColorStop(0,'#061b2bcc');shade.addColorStop(.71,'#071d30af');shade.addColorStop(1,'#071d3000');
  c.fillStyle=shade;c.fillRect(0,0,850,720);
  // The last cog drives the left pulley of the barrier on the actual trail.
  const [sx,sy]=nodes[3];
  const angle=-Math.atan2(axle[0]-sx,axle[1]-sy);
  for(const f of [.33,.73])api.sprite('chain',mix(sx,axle[0],f),mix(sy,axle[1],f),26,82,angle);
  const spark=last?ease((u-.22)/.43):(r*.69)%1;
  if(last){
   for(let f=.37;f<spark;f+=.085){
    api.glow(mix(sx,axle[0],f),mix(sy,axle[1],f),25,'#4ef9ed',.58);
   }
   api.glow(...axle,83,'#78ffec',ease((u-.52)/.13)*.74);
  }
  const zx=mix(sx,axle[0],spark),zy=mix(sy,axle[1],spark);
  api.glow(zx,zy,last?42:30,'#80ffef',last?.93:.55);
  star(c,zx,zy,last?17:10,'#b7fff8');
  for(const [i,j,k]of lines){
   const [x,y]=nodes[i],[u,v]=nodes[j],col=k?'#ffe388':'#6ffaff';
   c.save();c.lineCap='round';
   for(const [w,color] of [[15,'#2b1d22'],[9,'#876044'],[4,col]]){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
   }
   for(let q=0;q<3;q++){
    const f=.23+.53*((q/3+r*.38)%1);
    api.glow(mix(x,u,f),mix(y,v,f),21,col,.68);star(c,mix(x,u,f),mix(y,v,f),6,col);
   }
   // The colour is also coded by one or two directional notches.
   const px=(x+u)/2,py=(y+v)/2;
   c.save();c.translate(px,py);c.rotate(Math.atan2(v-y,u-x));
   for(let m=0;m<=k;m++){
    const l=71+m*16;
    c.lineJoin='round';c.beginPath();c.moveTo(l-11,-9);c.lineTo(l,0);c.lineTo(l-11,9);
    c.strokeStyle='#321e20';c.lineWidth=11;c.stroke();c.strokeStyle=col;c.lineWidth=6;c.stroke();
   }c.restore();
   api.sprite('wood',px,py,83,55);
   label(c,'+'+(unit+k),px,py,30,col);
   c.restore();
  }
  for(const [i,[x,y]]of nodes.entries()){
   api.sprite('cog',x,y,134,134,(i===0||i===3?1:-1)*turn*PI);
   shadow(c,x,y,49,49,'#11273e');c.beginPath();c.arc(x,y,45,0,2*PI);
   if(i===hole&&!last)c.setLineDash([6,6]);c.lineWidth=3;c.strokeStyle='#ffd994';c.stroke();c.setLineDash([]);
   if(i!==hole)label(c,values[i],x,y,52);
   else if(last){
    const f=api.reduced?1:ease(u/.31);
    label(c,values[i],mix(last[0],x,f),mix(last[1],y,f),52,'#88ffe4');
   }
   else if(t<help)api.glow(x,y,76,'#00ffe1',.44+.13*Math.cos(r*4));
  }
  if(!last)for(const [x,y,v]of choices){
   const wrong=v===error&&t-when<.6;
   const over=Math.abs(api.pointer.x-x)<68&&Math.abs(api.pointer.y-y)<40;
   c.save();c.translate(x+(wrong?6*Math.sin(r*53):0),y+(over?api.pointer.down?2:-4:0));
   api.sprite('wood',0,0,136,77);
   if(over||wrong){
    c.beginPath();c.roundRect(-63,-32,126,64,10);c.lineWidth=4;c.strokeStyle=wrong?'#ba4233':'#fff0c1';c.stroke();
   }
   label(c,v,0,0,45,wrong?'#ff9585':'#fff4cd');
   if(wrong)label(c,'×',49,-20,32,'#ffb18e');
   c.restore();
  }
  if(t<help&&!last){
   const phase=ease(((t+4-help)%2)/1.8);
   const p=nodes[0],f=nodes[hole];
   api.glow(mix(p[0],f[0],phase),mix(p[1],f[1],phase),62,'#fecc3c',.6);
   const n=unit+hole-1;
   for(let i=0;i<a+n;i++){
    const x=387+(i-(a+n-1)*.5)*22;
    shadow(c,x,265,10,10,'#271b23');
    shadow(c,x,265,8,8,i<a?'#fff9de':hole===1?'#6ffaff':'#ffe388');
   }
  }
  c.restore();
 }
 return {draw,barrier,answer(x,y){
  const row=choices.find(([px,py])=>Math.abs(x-px)<68&&Math.abs(y-py)<40);
  if(!row||last)return false;
  if(row[2]!==midpoint){error=row[2];when=t;help=t+4;api.fail(x,y);return false}
  last=row;solved=t;api.sound('bell');api.burst(...nodes[hole],'#98fff6',28);return true;
 },hint(){help=t+4},debug:()=>({choices,values:values.map((v,i)=>i===hole?null:v),hole})}
}
