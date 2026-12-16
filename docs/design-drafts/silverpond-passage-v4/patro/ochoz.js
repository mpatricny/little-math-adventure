// The bell's cord runs through an eye in the front edge of the landing.
// It never crosses the moving car, the counterweight or a walkable door.
import {clamp, ease, mix} from './atelier.js';

export function redCord(g, points, strain=0, thickness=1){
 const c=g.c;
 c.save();
 c.lineCap=c.lineJoin='round';
 c.beginPath();
 for(const [x,y] of points)c.lineTo(x,y);
 const layer=(color,width)=>{c.strokeStyle=color;c.lineWidth=width*thickness;c.stroke()};
 c.shadowColor='#080509e0';c.shadowBlur=4;c.shadowOffsetY=3;
 layer('#27131b',9);c.shadowColor='transparent';
 layer('#8c201e',6.9);layer('#dc4833',4.5);
 c.setLineDash([1.2,5]);c.lineDashOffset=-4*strain;layer('#fdb56a',3.3);
 c.restore();
}
export function bellLink(s,g){
 const flags=s.trip.flags,port=g.host('bellLink'),light=g.host('brumLight');
 const trace=s.world.mode==='trail',t=trace?s.t-s.world.since:0;
 const free=flags.has('P01'),p=trace&&t>.08&&!s.reduced?Math.sin(22*t)*Math.exp(-2.2*t):0;
 const x=port.x,y=port.y;
 const start=flags.has('P00')&&!flags.has('P04-obhlidka');
 if(!flags.has('P00-zvon')){
  const line=[[x,y],[x,y+34],[x+2.3*p,y+96],[x,y+147],[x+4,570],[x+15,600],[x+52,608],[x+84,615],[596,616],[714,615],[976,614],[1045,607],[1070,590],[1097,570],[1101,551]];
  // The cord rounds the jamb into the right-hand gallery. The end
  // disappears in the shadow of the track rather than hanging in air.
  for(let i=14;i<26;i++){
   const k=(i-14)/12,x=1101+40*ease(k),y=551-50*k;
   const c=g.c;c.save();c.globalAlpha=(1-k)*.94;
   redCord(g,[[x,y],[1101+40*ease(k+1/12),551-50*(k+1/12)]],p,1-.56*k);
   c.restore()
  }
  redCord(g,line,p);
  for(const [a,b] of [line[3],line[5],line[7],line[10],line[12]]){
   g.image('pulley',a,b,17,17,{angle:p*.08});
  }
  if(trace&&t<1.6){
   const f=clamp(t/1.26)*(line.length-1),i=Math.min(Math.floor(f),line.length-2);
   const p=mix(line[i][0],line[i+1][0],f-i),q=mix(line[i][1],line[i+1][1],f-i);
   g.light(p,q,36,'#ffb35a',.6);
  }
  if(!free&&flags.has('P04-obhlidka')){
   g.light(1092,560,50,'#ffc056',.23+.14*Math.sin(5*g.t));
  }
 }
 if(start||trace){
  const u=trace?ease((t-.7)/1.8):1;
  g.image('lamp',light.x,light.y,light.width,light.height,{opacity:.43+.57*u,angle:.038*Math.sin(g.t*3)});
  g.light(light.x,light.y,32+u*52,'#ffae43',.34+u*.36+.09*Math.sin(g.t*4));
  for(let i=0;i<4;i++)g.light(light.x-14,light.y+27+12*i,16,'#ffc169',u*(.24+.17*Math.sin(g.t*3+i)));
 }
}

// The leading fox stops under the lantern, then rejoins the group.
// Moving only the fox's actual walk cycle keeps all four feet on the floor.
export function followBell(s,g,party){
 const t=s.t-s.world.since,duration=s.reduced?2.45:5.48;
 const f=party.at(-1),start=f.x,end=g.host('brumLight').x-32;
 const u=ease((t-.3)/(duration*.34))-ease((t-duration*.65)/(duration*.35));
 const moving=u>0&&u<1;
 f.x=mix(start,end,u);
 f.y=g.builder.y(f.x)+4;
 f.moving=moving;f.dir=t>duration*.65?-1:1;
 if(s.pair)party[1].dir=1;
 for(const member of party)if(!member.fox)member.dir=1;
 g.party(party);
 if(t>=duration)return true;
 g.button('shot','Liška a lucerna',640,360,1280,720);
 return false;
}
