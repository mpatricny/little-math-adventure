import layout from './scenes.json' with {type:'json'};
import {clamp,mix,ease,star} from '../scenery.js';
const {bridge}=layout;
export function ledges(c,api,t){
 const {art}=api;
 const wind=api.reduced?0:t;
 c.drawImage(art.T03cave,0,0);
 // Water falls far behind the bridge and never passes through its abutments.
 c.save();
 c.lineWidth=1.5;
 for(const [x,y,w] of [[592,413,19],[736,441,8],[772,368,8]]){
  for(let i=0;i<11;i++){
   const u=(wind*.63+i*.091)%1;
   c.strokeStyle='rgba(102,214,244,'+.19*Math.sin(Math.PI*u)+')';
   const dx=i*123.38%w;
   c.beginPath();c.moveTo(x+dx,y+u*144);c.lineTo(x+dx+.7,y+u*144+38);c.stroke();
  }
 }
 c.restore();
 api.glow(636,448,180,'#64dfea',.045+.023*Math.sin(wind*1.6));
 c.drawImage(art.T03walls,0,0);
 api.glow(1177,197,58,'#29bdff',.23+.07*Math.sin(wind*3));
 api.glow(119,193,68,'#ffb434',.27+.06*Math.sin(wind*5));
 c.drawImage(art.T03arch,0,0);
 const [x,y,size]=bridge.scar;
 api.sprite('T03hand',x,y,size,size,.09);
 const pulse=.5+.5*Math.cos(wind*2.7);
 api.glow(x+6,y+14,58,'#b233ff',.11+pulse*.29);
 for(let i=0;i<11;i++){
  const u=(wind*.61+i*.136)%1;
  star(c,x+Math.sin(54*i)*71,y+49*u,2.4*Math.sin(Math.PI*u),'#ffdf85');
 }
 for(let i=0;i<39;i++){
  const p=(i*249.75+wind*9)%720;
  star(c,(i*133.2)%1280,720-p,1+Math.sin(wind+6*i),'#defaff');
 }
}
export function bridgeJourney(api){
 const {left,right,door,rack}=bridge;
 const x=i=>rack[0]+(i-2.5)*rack[2];
 // A single distance coordinate for each traveller. The last member
 // must reach the threshold before a room transition is committed.
 let leader=api.crossingFromRight?1123:348,goal=leader,doorway='',direction=api.crossingFromRight?-1:1;
 const rear=(2*api.party.count-1)*62;
 const moveTo=x=>{direction=x===leader?direction:Math.sign(x-leader);goal=x};
 let passNow=false,waiting=false;
 function leave(key,x){
  // A second deliberate click may skip the speech. Walking away cancels
  // the exit; muted, suspended and unavailable audio never gate traversal.
  passNow=doorway===key;doorway=key;moveTo(x);
 }
 const distance=(from,to)=>.23+Math.abs(to-from)/1160;
 return {
  left,right,rack,x,distance,
  get xFoot(){return leader},
  get path(){return doorway},
  startCross(){doorway='';moveTo(1123)},
  arriveRight(){leader=goal=1123},
  reset(){doorway='';moveTo(348)},
  steer(x,y,ready){
   const [u,v,w,h]=bridge.back;
   if(Math.abs(x-u)<=w&&Math.abs(y-v)<=h){
    leave('back',92);return true;
   }
   if(ready&&this.atDoor(x,y)){
    leave('exit',1234+rear);return true;
   }
   if(y<bridge.floor-92||y>bridge.floor+86||(!ready&&x>left))return false;
   doorway='';moveTo(Math.max(177+rear,Math.min(ready?1123:426,x)));return true;
  },
  advance(dt,auto=false){
   const step=dt*(auto?305:333);
   const listen=doorway&&!passNow&&api.talk?.speaking;
   const stop=doorway==='back'?Math.min(leader,158+rear):Math.max(leader,1138);
   const target=listen?stop:goal;
   leader+=Math.max(-step,Math.min(step,target-leader));
   waiting=!!listen&&leader===target;
   if(waiting)return;
   if(doorway&&leader===goal){
    const was=doorway;doorway='';return was;
   }
  },
  atDoor:(a,b)=>Math.abs(a-door[0])<door[2]&&Math.abs(b-door[1])<door[3],
  paintDoor(c,t){
   const [x,y]=door;
   // The fox reaches the stone first. Its pulse travels up into the socket.
   const u=api.reduced?1:clamp(t/1.1);
   const px=mix(1121,x,u),py=mix(259,y+23,u)-47*Math.sin(u*Math.PI);
   api.glow(px,py,38,'#6be6fe',.67);
   star(c,px,py,10,'#b4ffff');
   api.glow(x,y+21,93,'#fff0a7',u*(.24+.08*Math.sin(3*t)));
   for(let i=0;i<9;i++){
    const u=(t*.44+i/9)%1;
    star(c,x+35*Math.cos(17*i),y+53-85*u,Math.sin(Math.PI*u)*4.1);
   }
  },
  walk(c,t){
   const team=api.party;
   for(let i=0;i<2*team.count;i++){
    const player=i>>1,fox=i%2===0;
    const px=leader-i*62;
    const leftDepth=ease((167-px)/63),rightDepth=ease((px-1115)/97),inDoor=Math.max(leftDepth,rightDepth);
    const x=Math.min(1221,Math.max(92,px));
    const y=bridge.floor+2-63*inDoor;
    const h=(fox?46:78)*(1-.49*inDoor);
    c.save();c.globalAlpha*=(1-ease((px-1182)/37))*(1-ease((128-px)/32));
    team.draw(c,{x,y:y+(fox?2:0),player,fox,h,dir:direction,moving:goal!==leader&&!waiting,time:t+i*.13,
     ...(!fox&&inDoor>.14?{pose:4+Math.floor((t+.1*i)*11)%4}:{})});
    c.restore();
   }
  }
 };
}
