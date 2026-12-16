// Same lens and fixed floor for the arrival, the web and the farewell.
// The ritual has its own canvas, so the painting, lights and animated
// strands are drawn here in a single shared 1280 × 720 coordinate system.
export function haloAt(c,x,y,r,color,k){
 if(k<=0)return;
 const l=c.createRadialGradient(x,y,0,x,y,r);
 l.addColorStop(0,color);l.addColorStop(1,color+'00');
 c.save();c.globalAlpha*=Math.min(1,k);c.globalCompositeOperation='screen';
 c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
}
export function nestLight(c,h,time,quiet=false,calm=false,charge=0){
 const t=quiet?0:time,v=calm?'#70dfef':'#c277f4';
 for(const [x,y]of h.lamps)haloAt(c,x,y,73+24*charge,'#ffb93d',.25+.08*Math.sin(t*3.1+y));
 for(const [x,y]of h.torches)haloAt(c,x,y,99,'#fc9139',.23+.085*Math.sin(t*4.7+y));
 c.save();
 // Sparse drifting motes share the outer rim, leaving the number sockets
 // and the arch unobstructed. They become blue as the queen recovers.
 for(let i=0;i<32;i++){
  const a=i*13.085+t*(.04+(.032*i%5)/12),r=.89+.22*Math.sin(7.7*i+t*.37);
  const x=h.x+Math.cos(a)*h.width*r/2,y=h.y+Math.sin(a)*h.height*r/2;
  const k=.48+.45*Math.sin(i+t*2);
  haloAt(c,x,y,7,v,.38*k);
  c.fillStyle=calm?'#adefff':'#ffe6b7';c.globalAlpha=.72*k;
  c.beginPath();c.arc(x,y,1.66,0,Math.PI*2);c.fill();
 }
 c.restore();
}
export function nestArrival(s,g,opacity=0){
 const h=g.host('hiveRitual'),a=g.host('hiveMother'),c=g.c;
 const calm=s.trip.flags.has('BX')||s.trip.calmed?.has('BX')||s.done;
 const t=s.reduced?0:s.t;
 g.backdrop('hiveCircle',opacity);
 nestLight(c,h,t,s.reduced,calm);
 const [x,y]=calm?a.return:[a.x,a.y];
 if(!calm){
  for(let i=0;i<8;i++){
   const k=i*Math.PI/4+t*.16;
   haloAt(c,x+Math.cos(k)*154,y-75+Math.sin(k*2)*44,128,'#9922ca',.26+.1*Math.sin(t*1.35+i));
  }
 }else haloAt(c,x,y-58,175,'#5ff1fb',.18+.09*Math.sin(t*2.7));
 c.save();c.fillStyle='#160c1b91';c.beginPath();c.ellipse(x,y-9,a.width*.43,18,0,0,Math.PI*2);c.fill();c.restore();
 const k=(calm?.74:1)*(1+.009*Math.sin(2*t));
 g.image('queenWorker',x,y,a.width*k,a.height*k,{base:true,flip:-1,angle:.012*Math.sin(2.1*t)});
}


// The colony's pulse probes the floor. A faint projection sinks back
// through the same rings. No gem enters the party's inventory here.
export function crystalEcho(s,g,time){
 const {x,y,width,height,fall,rings}=g.host('hiveEcho'),c=g.c;
 const [sx,sy,sw,sh]=g.host('hiveRitual').visitor;
 const t=s.reduced?0:time,progress=s.reduced?.32:Math.min(1,Math.max(0,(time-.4)/2.32));
 const pulse=.5-.5*Math.cos(t*3.1),k=1-progress*.53;
 const cy=y+progress*fall;
 haloAt(c,sx,sy-sh/2,112,'#c16bff',.37+.1*pulse);
 g.image('sage',sx,sy,sw,sh,{base:true,opacity:.97});
 // Ellipses have the same perspective as the ring set into the floor.
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<rings;i++){
  const p=(i/rings+t*.39)%1,r=width*(.72-.54*p);
  c.save();c.globalAlpha=.68*(1-p*.45);c.lineWidth=3.4-1.6*p;
  c.strokeStyle=p>.5?'#b8aaff':'#74eafa';c.shadowColor='#69d8ff';c.shadowBlur=9;
  c.beginPath();c.ellipse(x,y+height*.31+p*fall*.96,r,r*.23,0,0,Math.PI*2);c.stroke();
  c.restore();
 }
 for(let i=0;i<19;i++){
  const p=(i*.382+t*.43)%1,theta=i*2.39+t*.32;
  const radius=width*(.59-.44*p);
  haloAt(c,x+Math.cos(theta)*radius,y-6+p*fall*1.5+Math.sin(theta)*radius*.27,6.6-2*p,'#a4efff',.88);
 }
 haloAt(c,x,cy,height*k,'#ec60fa',.38+.14*pulse);
 g.image('prop:lastGem',x,cy,width*k,height*k,{opacity:(.54+.12*pulse)*(1-progress*.32)});
 c.restore();
}
