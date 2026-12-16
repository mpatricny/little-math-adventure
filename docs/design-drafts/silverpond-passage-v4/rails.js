import {passengers} from './dvojice/dilny.js';
// Krápníková trať • standalone selection prototype. Drawing primitives from v3 A.
export const notes = [
  'Vozík veze posádku k výtahu. Zastav pod vykovaným kolem, zacouvej k páce a přehoď ji. Číslo říká, o kolik úseků popojet. Každý kámen využiješ jednou. Klepnutím ho vložíš nebo vrátíš, tažením přesuneš či vyměníš.',
  'Páku můžeš přehodit jen ve chvíli, kdy vozík stojí na výhybce. Přes první odbočku pokračuj dál, ze druhé přivez kolo pro výtah.',
  'Jediná řada řídí oba stroje zleva doprava. Tyrkysové kameny ovládají vozík, zlaté jeřáb. Kleště se šipkou nahoru zvednou kolo, se šipkou dolů je položí na vozík. Oba stroje musí při předání stát pod sebou.',
  'Povez Brumovo kolo k výtahu. Jeřábem zvedni z police jediný díl koleje a polož ho do první mezery. Po přejezdu vozíku ho přenes znovu před sebe. Každý kámen využiješ jen jednou.',
];

// Each entry in a machine's stock is one physical stone, including duplicates.
const leverStone='switch';
const routes = [
  {height:[369,369,331,314,381,420,420,361,361], sidings:{3:[254,226]}, dock:3, first:0,
    stock:[2,2,3,3,-2,leverStone]},
  {height:[360,352,315,262,243,243,303,366,414,393,356], sidings:{2:[388,432],6:[248,224]}, dock:6, first:2,
    stock:[2,2,2,3,3,-2,leverStone,leverStone]},
  {height:[369,359,338,326,390,430,409,382,350,350], sidings:{3:[275,253]}, dock:3, first:0,
    stock:[2,3,3,3,-2,leverStone],crane:{start:1,rack:7,stock:[3,3,-2,'take','put']}},
  {height:[373,370,332,285,285,285,321,277,277,277,344], sidings:{2:[391,427],6:[389,423]}, first:7,
    stock:[1,2,3,4,leverStone,leverStone],crane:{start:3,rack:1,stock:[3,4,-2,'take','take','put','put']},gaps:[4,8]},
];
export const lastRoute=routes[3];
const tau = Math.PI * 2;
const mix = (a,b,f) => a+(b-a)*f;
const clamp = f => Math.max(0, Math.min(1,f));
const smooth = f => (f=clamp(f), f*f*(3-2*f));
const gold = ['#fff8b6','#ffc455','#ab5521','#63311e','#e89935'];
const steel = ['#d3effc','#7891ac','#3c526f','#1c324f','#5b7b9b'];
const resin = ['#236577','#0d404d','#0d2b37','#08202a'];
const ink = '#100f1a';
function grad(c,x,y,u,v,colors) {
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
  return g;
}
function vertical(c,y,h,colors){ return grad(c,0,y-h/2,0,y+h/2,colors); }
function paint(c,fill,edge,width=1) {
  if(fill) { c.fillStyle=fill; c.fill(); }
  if(edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
}
function polygon(c,p,fill,stroke,width=1) {
  c.beginPath(); c.moveTo(...p[0]);
  for(let i=1;i<p.length;i++)c.lineTo(...p[i]);
  if(fill||p.closed)c.closePath();
  paint(c,fill,stroke,width);
}
function rect(c,x,y,w,h,s,fill,stroke,width=1){
  const a=w/2,b=h/2;
  const p=[[x-a+s,y-b],[x+a-s,y-b],[x+a,y-b+s],[x+a,y+b-s],
    [x+a-s,y+b],[x-a+s,y+b],[x-a,y+b-s],[x-a,y-b+s]];
  p.closed=true;
  polygon(c,p,fill,stroke,width);
}
function disc(c,x,y,radius,fill,edge,width){
  c.beginPath();c.arc(x,y,radius,0,tau);paint(c,fill,edge,width);
}
function line(c,a,b,u,v,fill,w){
  c.beginPath();c.moveTo(a,b);c.lineTo(u,v);paint(c,null,fill,w);
}
function rivet(c,x,y,s=5){
  disc(c,x,y+1,s+1,ink);
  disc(c,x,y,s,vertical(c,y,s*2,gold));
  disc(c,x-s*.22,y-s*.45,s*.33,'#fff7b0');
}
function tick(c,x,y,s=1){
  const p=[[x-10*s,y],[x-3*s,y+7*s],[x+10*s,y-9*s]];
  polygon(c,p,null,'#092826',9*s);
  polygon(c,p,null,'#b3ffb3',5*s);
}
function spar(c,x,y,u,v,h=16,metal=false){
  const w=Math.hypot(u-x,v-y);
  c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));
  rect(c,w/2,0,w,h,2,vertical(c,0,h,metal?steel:['#e69b4c','#986032','#693421','#3a1c17','#6e4228']),ink,2);
  if(!metal)for(const d of [1,-1]) {
    const m=d*h*.22;
    polygon(c,[[2,m],[w*.32,m*.74],[w*.36,m*1.1],[w*.8,m],[w-3,m*.8]],null,'#472018aa',1.4);
  }
  c.restore();
}
function lever(c,api,x,y,k=0,size=1,hot=false){
  c.save();c.translate(x,y);c.scale(size,size);
  const a=mix(-.53,.53,k),sx=30*Math.sin(a),sy=-30*Math.cos(a);
  c.beginPath();c.arc(0,0,26,-2.16,-.98);paint(c,null,'#10121c',8);paint(c,null,'#eec78d',3);
  rect(c,0,4,43,12,4,vertical(c,3,14,gold),ink,2);
  c.save();c.rotate(a);api.sprite('lever',0,-15,21,49);c.restore();
  disc(c,sx,sy,11,vertical(c,sy,20,hot?['#fffeae','#78ffb4','#018675']:['#fff2a1','#ff8241','#ae2028']),ink,2);
  disc(c,sx-3,sy-4,3.8,'#fff8de');
  rivet(c,0,0,8); c.restore();
}
function hand(c,x,y,p){
  c.save();c.translate(x,y);c.rotate(-.43);c.scale(1-p*.09,1-p*.09);
  disc(c,0,0,17+p*6,'#ffec8939','#fff1a7',3);
  c.beginPath();c.moveTo(-6,30);c.lineTo(-6,0);c.bezierCurveTo(-6,-9,7,-9,7,0);
  c.lineTo(7,19);c.bezierCurveTo(8,12,18,14,18,21);c.bezierCurveTo(21,15,29,18,29,24);
  c.bezierCurveTo(33,19,40,24,39,32);c.lineTo(35,51);c.lineTo(28,57);
  c.lineTo(1,57);c.lineTo(-20,33);c.bezierCurveTo(-27,23,-16,18,-6,30);
  paint(c,vertical(c,24,60,['#fffef1','#ffdc99','#e28b52']),'#3a1c23',3);
  rect(c,14,59,39,14,4,vertical(c,59,14,gold),ink,2);c.restore();
}
function lantern(c,api,x,y,t){
  const a=api.reduced?0:Math.sin(t*1.35+x)*.06;
  line(c,x,-5,x,y,'#25151b',6);line(c,x,-5,x,y,'#daa957',2);
  c.save();c.translate(x,y);c.rotate(a);
  line(c,0,0,0,49,'#25151b',6);line(c,0,0,0,49,'#daa957',2);
  api.glow(0,89,113,'#ffb129',.55+.05*Math.sin(t*6+x));
  api.sprite('lamp',0,78,58,98);c.restore();
}

function numeral(c,x,y,v,size=28,color='#fff0c4') {
  c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px Arial, sans-serif';
  c.strokeStyle='#111627';c.lineWidth=3.5;c.strokeText(v,x,y+1);
  c.fillStyle=color;c.fillText(v,x,y+1);
}
const teal=['#ccfff6','#42e7d4','#04809a','#06384b'];
// The book reuses these material and moving-part renderers at the cargo dock.
export const railParts={cartShell,wheel,claw,spar,rivet,disc,vertical,gold,steel,teal,ink,polygon};
const amber=['#fff9b5','#ffbd32','#e77e12','#a54709'];
function gear(c,api,x,y,s=1,empty=false,bad=false,angle=0) {
  c.save();c.translate(x,y);c.scale(s,s);
  if(empty){
    disc(c,0,0,25,'#1c1732ba',ink,5);
    c.setLineDash([6,5]);
    disc(c,0,0,25,null,bad?'#ff785f':'#ffeba0',3);c.setLineDash([]);
    disc(c,0,0,8,'#2d2736','#ffd061',3);
  }else{
    api.glow(0,0,56,'#ffa219',.7);
    api.sprite('cog',0,0,60,60,angle);
    rivet(c,0,0,6);
  }
  c.restore();
}
function wheel(c,x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  disc(c,0,0,r,'#522c25',ink,1.8);
  disc(c,0,0,r-1,vertical(c,0,2*r,steel),'#ffd287',1.2);
  disc(c,0,0,r*.66,'#3f2a2a','#44201c',1);
  for(let i=0;i<5;i++){
    c.rotate(tau/5);line(c,0,0,0,r*.69,'#e6a558',1.7);
  }
  rivet(c,0,0,r*.33);c.restore();
}
function cartShell(c,api,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  api.sprite('cart',0,0,80,62);
  rect(c,0,-7,62,20,5,vertical(c,-7,20,teal),ink,2);
  for(const a of [-25,25])rivet(c,a,-7,2.7);
  c.restore();
}
function cartBody(c,api,x,y,angle,spin,load=false,scale=1,time=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
  if(api.party?.draw)passengers(c,api.party,time);
  else{api.hero(-14,-29,64,1);api.fox(17,-32,45,1)}
  cartShell(c,api,0,-27,1);
  if(load&&api.art?.railParts)api.sprite('rail-serviceWheel',0,-32,45,45);
  else if(load)gear(c,api,0,-34,.68);
  else rivet(c,0,-34,5);
  wheel(c,-18,-10.8,10.6,spin);
  wheel(c,17.4,-10.8,10.6,spin);
  c.restore();
}
function claw(c,x,y,grip,s=1){
  c.save();c.translate(x,y);c.scale(s,s);
  for(const a of [-1,1]){
    const p=[[0,0],[a*(30-grip*10),14],[a*(32-grip*20),28+grip*8]];
    polygon(c,p,null,ink,10);
    polygon(c,p,null,vertical(c,16,30,amber),6);
    rivet(c,...p[1],3);
  }
  rect(c,0,-4,30,18,4,vertical(c,-4,18,amber),ink,2);
  rivet(c,0,0,6);c.restore();
}
function stone(c,api,x,y,tile,active=false,spent=0){
  c.save();c.translate(x,y);
  const {kind,n}=tile,hook=kind==='hook';
  const face=hook?['#ffcc5e','#b8610e','#69300e']:['#31d7c6','#087483','#043441'];
  rect(c,0,2,65,66,11,'#673920',ink,4);
  rect(c,0,-1,65,66,11,vertical(c,0,66,hook?gold:teal),active?'#fffddb':ink,2);
  rect(c,0,-1,58,59,9,vertical(c,0,59,face),'#382129',1.8);
  c.save();c.globalAlpha=.35;c.globalCompositeOperation='overlay';
  api.sprite('block',0,-1,57,58);
  c.restore();
  if(n==='unload'&&api.unloadIcon)api.unloadIcon(c);
  else if(n==='take'||n==='put'){
    const take=n==='take';
    claw(c,-13,-13,take?1:.22,.49);
    c.save();c.translate(13,0);if(!take)c.scale(1,-1);
    polygon(c,[[-6,21],[-6,-4],[-14,-4],[0,-23],[14,-4],[6,-4],[6,21]],'#fffcd8',ink,2.4);
    c.restore();
  }else{
    if(hook)claw(c,-14,-19,.35,.45);
    else if(n===leverStone)cartShell(c,api,-16,-16,.28);
    else cartShell(c,api,-14,-12,.34);
    if(n===leverStone)lever(c,api,8,17,spent,.76,spent>.5);
    else{
      numeral(c,10,-10,Math.abs(n),32,'#fff9e1');
      c.save();if(n<0)c.scale(-1,1);
      const p=[[-21,10],[6,10],[6,3],[23,14],[6,25],[6,18],[-21,18]];
      polygon(c,p,hook?'#fff3b9':'#bafff9',ink,2);c.restore();
      for(let i=0;i<spent;++i) disc(c,-13+8*i,14,2.4,'#22584b');
    }
  }
  c.restore();
}
function plate(c,x,y,w,h,inner=resin){
  rect(c,x,y+4,w,h,17,'#522918',ink,5);
  rect(c,x,y,w,h,17,vertical(c,y,h,gold),ink,2.5);
  rect(c,x,y,w-9,h-9,14,vertical(c,y,h,inner),'#452829',2);
  rect(c,x,y,w-18,h-18,11,'#02152664','#8bdde362',1.2);
  for(const a of [-1,1])for(const b of [-1,1])rivet(c,x+a*(w/2-13),y+b*(h/2-14),3.3);
}
export function rails(api,workshop=null) {
  const {height,sidings,dock,first:offset,stock,crane,gaps}=workshop?.route??api.route??routes[api.level];
  const first=workshop||api.limit===20?offset:0;
  const direction=workshop?-1:1;
  const goal=height.length-1,station=dock==null?null:dock+sidings[dock].length;
  const pitch=(workshop?.span??922)/goal, X=i=>(workshop?.origin??171)+direction*pitch*i;
  const Y=(i,k=null)=>k==null||i<=k?height[i]:sidings[k][i-k-1];
  const stationY=station==null?null:Y(station,dock),rackY=182;
  const railY=66,crateY=127,goalY=Y(goal);
  const tiles=[...stock.map(n=>({kind:'cart',n})),...(crane?.stock??[]).map(n=>({kind:'hook',n}))];
  const row=Array(tiles.length).fill(null);
  const cart={kind:'cart',start:workshop?station:0};
  const hook=crane&&{kind:'hook',start:crane.start};
  let mode,elapsed,problem,cargo,raised,switches,held,flight,gesture,demo,active,focus=-1,proof,step;
  const busy=()=>mode==='run'||mode==='arrival';
  const reset=()=>{
    for(const m of hook?[cart,hook]:[cart])Object.assign(m,{
      state:'idle',age:0,at:m.start,spur:null,next:null,spent:0,
      spin:0,visited:new Set(),failed:false,
    });
    mode='edit';elapsed=0;problem='';cargo='rack';raised=0;switches={};active=-1;
    if(workshop){step=-1;cart.spur=dock;cargo='cart';}
  };
  reset();
  demo=10;gesture=workshop?9:api.level===0||api.level===2?-1.35:9;
  const position=m=>({x:X(m.at),y:m===hook?railY:Y(m.at,m.spur)});
  function phase(m,state){m.state=state;m.age=0;}
  function launch(){
    reset();focus=-1;
    if(!row.some(Boolean)){gesture=0;return;}
    if(workshop)proof=workshop.validate(row.filter(Boolean).map(tile=>tiles.indexOf(tile)));
    api.sound('switch');mode='run';
  }
  function fault(m,reason){
    mode='error';elapsed=0;problem=reason;m.failed=true;phase(m,'fault');
    const {x,y}=position(m);
    api.fail(x,y);api.burst(x,y,'#ff8157',14);
  }
  function nextStep(m) {
    const dir=direction*Math.sign(row[active].n);
    const to=m.at+dir;
    let spur=m.spur;
    if(m===cart){
      if(dir===1&&spur==null&&sidings[m.at]&&!switches[m.at])spur=m.at;
      if(dir===-1&&to===spur)spur=null;
      if(spur==null&&gaps?.includes(to)&&cargo!==to){fault(m,'gap');return;}
    }
    if(Y(to,spur)==null){fault(m,'buffer');return;}
    m.next={to,spur};
    phase(m,'ride');
  }
  function atDock(m){return m.at===station&&(m===hook||m.spur===dock);}
  function actionY(){
    if(!gaps)return row[active].n==='take'?rackY:stationY-34;
    return hook.at===crane.rack?rackY:Y(hook.at)+9;
  }
  function read(){
    const i=row.findIndex((tile,j)=>j>active&&tile);
    if(i===-1){
      if(workshop){
        if(!proof.correct||cart.at!==goal||cargo!=='dock')return fault(cart,'short');
        mode='arrival';elapsed=0;api.sound('bell');
        api.burst(X(goal),goalY-39,'#95fffc',30);
        return;
      }
      if(!gaps&&cargo!=='cart')return fault(hook&&cargo==='rack'?hook:cart,'empty');
      if(cart.at!==goal||cart.spur!=null)return fault(cart,'short');
      mode='arrival';elapsed=0;api.sound('bell');
      api.burst(X(goal),goalY-39,'#95fffc',30);
      return;
    }
    active=i;
    const {kind,n}=row[i],m=kind==='cart'?cart:hook;
    m.spent=0;
    if(workshop){
      if(proof.step===++step)return fault(m,proof.reason);
      if(n==='unload'){phase(cart,'unload');api.sound('switch');return;}
    }
    if(n===leverStone){
      if(m.spur!=null||!sidings[m.at])return fault(m,'lever');
      phase(m,'toggle');api.sound('switch');
    }else if(n==='take'){
      const atRack=cargo==='rack'&&hook.at===crane.rack;
      const atRail=gaps&&cargo===hook.at;
      if(!atRack&&!atRail)return fault(hook,'take');
      if(atRail&&cart.spur==null&&cart.at===hook.at)return fault(cart,'occupied');
      phase(hook,n);
    }else if(n==='put'){
      if(cargo!=='hook')return fault(hook,'empty');
      if(gaps?!gaps.includes(hook.at):!atDock(hook)||!atDock(cart))return fault(hook,'put');
      phase(hook,n);
    }else nextStep(m);
  }
  function stop(m) {
    if(!workshop&&!hook&&cargo==='rack'&&atDock(cart))phase(m,'load');
    else phase(m,'idle');
  }
  // The distance along each section drives wheel rotation, also in reverse.
  // Curve length is integrated once per frame between the previous and new poses.
  function rideTime(m){return m===cart?.33:.28;}
  function travel(m) {
    const f=clamp(m.age/rideTime(m));
    const a=m.spent===0,b=m.spent+1===Math.abs(row[active].n);
    return a&&b?smooth(f):a?f*f*(2-f):b?f*(1+f-f*f):f;
  }
  function sample(m){
    if(m.state!=='ride')return {...position(m),rot:0};
    const {to,spur}=m.next;
    const f=travel(m),x=X(mix(m.at,to,f));
    if(m===hook)return {x,y:railY,rot:0};
    const start=Y(m.at,m.spur),end=Y(to,spur);
    // Two wheel contact points on the same curved rail that is drawn below.
    let a,b,d=17.7/pitch;
    for(let j=0;j<4;j++){
      a=mix(start,end,smooth(f-d));b=mix(start,end,smooth(f+d));
      d=17.7/pitch/Math.hypot(1,(b-a)/(2*d*pitch));
    }
    return {x,y:(a+b)/2,rot:Math.atan2((b-a)*(to-m.at)*direction,2*d*pitch)};
  }
  function advance(m,dt) {
    const before=m.state==='ride'?sample(m):null;
    m.age+=dt;
    switch(m.state){
      case 'ride':{
        const {to,spur}=m.next,p=sample(m);
        m.spin+=direction*Math.sign(to-m.at)*Math.hypot(p.x-before.x,p.y-before.y)/(m===cart?10.6:9);
        if(m.age<rideTime(m))break;
        const i=Math.min(to,m.at),k=m.spur??spur;
        m.visited.add(i+':'+k);
        m.at=to;m.spur=spur;++m.spent;
        api.sound('stone');api.burst(p.x,p.y,'#ffc56b',4);
        if(m.spent<Math.abs(row[active].n))nextStep(m);
        else stop(m);
        break;
      }
      case 'toggle':
        if(m.age>=.44){
          switches[m.at]=!switches[m.at];
          api.burst(X(m.at),Y(m.at)+60,'#ffda79',10);
          phase(m,'idle');
        }
        break;
      case 'unload':
        if(m.age>=workshop.duration){
          cargo='dock';api.sound('bell');
          api.burst(X(goal),goalY-70,'#ffd978',13);
          phase(m,'idle');
        }
        break;
      case 'load': case 'take': case 'put':
        if(m.age>=(m===hook?1.12:.64)){
          cargo=m.state==='take'?'hook':gaps?hook.at:'cart';
          api.sound('bell');
          api.burst(X(m.at),m===hook?actionY():stationY-34,'#ffd978',13);
          phase(m,'idle');
        }
        break;
    }
  }
  // Exactly one stone can be in flight on either machine. The next instruction
  // waits even for the return stroke of the claw and the fixed loading winch.
  function update(dt){
    elapsed+=dt;
    if(mode==='arrival'){
      if(api.unloadAtStation){
        if(elapsed>.72){mode='won';api.win(X(goal),goalY-65)}
        return
      }
      if(workshop){
        if(elapsed>.72){mode='won';api.win(X(goal),goalY-65);}
        return;
      }
      const wait=api.art.railParts?(gaps?2.36:1.55):gaps?0:.47;
      raised=126*smooth((elapsed-wait)/(gaps?1.26:.95));
      if(elapsed>(api.art.railParts?wait+1.43:1.45)){mode='won';api.win(X(goal),goalY-raised-65);}
    }else if(mode==='run'){
      const m=row[active]?.kind==='hook'?hook:cart;
      if(m.state==='idle'){
        if(elapsed>=.13)read();
      }else{
        advance(m,dt);
        if(m.state==='idle')elapsed=0;
      }
    }
  }

  const trayY=workshop?.stones.y??api.tray?.y??562,rowY=workshop?.steps.y??api.steps?.y??663,spacing=84;
  const slotX=i=>(workshop?.steps.x??api.steps?.x??584)+spacing*(i-(row.length-1)/2);
  const trayX=i=>slotX(i)+(workshop?workshop.stones.x-workshop.steps.x:hook?(i<stock.length?-7:7):0);
  const playX=slotX(row.length-1)+109;
  const nextEmpty=()=>focus>=0?focus:row.indexOf(null);
  function slotAt(x,y,pad=0){
    const i=Math.max(0,Math.min(row.length-1,Math.round((x-slotX(0))/spacing)));
    if(Math.abs(x-slotX(i))>spacing/2+pad||Math.abs(y-rowY)>39+pad)return null;
    return {type:'slot',x:slotX(i),y:rowY,i,tile:row[i]};
  }
  function hit(x,y){
    if(mode==='won'||mode==='arrival')return null;
    if(Math.hypot(x-playX,y-rowY)<=49)return {type:'play',x:playX,y:rowY};
    if(busy())return null;
    if(Math.abs(y-trayY)<=39){
      const i=tiles.findIndex((v,j)=>!row.includes(v)&&Math.abs(x-trayX(j))<=40);
      if(i>=0)return {type:'stone',x:trayX(i),y:trayY,i,tile:tiles[i]};
    }
    return slotAt(x,y);
  }
  function same(a,b){return a&&b&&a.type===b.type&&a.i===b.i;}
  function down(x,y) {
    if(held)return false;
    demo=10;gesture=9;flight=null;
    const h=hit(x,y);
    if(!h)return false;
    held={...h,startX:x,startY:y,px:x,py:y,drag:false};
    return true;
  }
  function move(x,y) {
    if(!held)return;
    held.px=x;held.py=y;
    if(held.tile&&Math.hypot(x-held.startX,y-held.startY)>10)held.drag=true;
    // The bright outline and the release use this very same target. In
    // particular, leaving the row must switch off ALL other focus indicators.
    if(held.drag)held.target=slotAt(x,y,Math.max(28,2*api.snap));
  }
  function up(x,y) {
    if(!held)return;
    // A small touch-end jitter must not silently change a visible destination.
    if(!held.target||Math.hypot(x-held.px,y-held.py)>api.snap)move(x,y);
    const h=held,to=hit(x,y);
    held=null;
    if(h.drag){
      if(h.target){
        if(same(h,h.target))return;
        if(h.type==='slot')row[h.i]=h.target.tile;
        row[h.target.i]=h.tile;focus=-1;
      }else if(h.type==='slot'&&Math.abs(y-trayY)<55){
        row[h.i]=null;focus=-1;
      }else return;
    }else{
      if(!same(h,to))return;
      if(h.type==='play'){
        if(busy()){reset();api.sound('tap');}
        else launch();
        return;
      }
      if(h.type==='slot'){
        row[h.i]=null;focus=h.tile?-1:h.i;
      }else{
        const i=nextEmpty();
        if(i<0)return;
        row[i]=h.tile;focus=-1;
        if(!api.reduced)flight={...h,i,age:0};
      }
    }
    reset();api.sound('tap');
  }
  function toggle(i){
    const from=switches[i]?1:0;
    return cart.state==='toggle'&&cart.at===i?mix(from,1-from,smooth(cart.age/.44)):from;
  }
  function arrow(c,x,y,size,active){
    const p=[[x-size*.46,y-size*.77],[x+size*.81,y],[x-size*.46,y+size*.77]];
    polygon(c,p,active?'#fffbd9':'#bbcbda',active?'#195630':'#2f4055',size*.14);
  }
  function renderPanel(c,t,dt){
    const hover=held?.drag?null:hit(api.pointer?.x??-1,api.pointer?.y??-1);
    const lift=(x,y)=>hover?.x===x&&hover.y===y?held?same(hover,held)?2:0:-3:0;
    if(flight&&(flight.age+=dt)>.22)flight=null;
    gesture+=dt;
    const pulse=.5+.5*Math.cos(t*4);
    const demonstrating=gesture>=0&&gesture<2.8&&!busy()&&!held;
    const lifting=demonstrating&&gesture>.38&&gesture<2.09;
    const selected=held?.drag?held.target?.i:busy()||mode==='won'?-1:
      !demonstrating&&hover?.type==='slot'?hover.i:nextEmpty();
    const enabled=row.some(Boolean);
    const h=96;
    rect(c,640,630,1350,245,20,vertical(c,630,245,['#985621','#361d1c','#0e101c']),ink,5);
    for(const v of [trayY,rowY]){
      spar(c,0,v,1280,v,19,true);
      for(const x of [19,1261])rivet(c,x,v,6);
    }
    const group=(start,len,inner)=>plate(c,(trayX(start)+trayX(start+len-1))/2,trayY,len*spacing+8,h,inner);
    group(0,stock.length,resin);
    if(hook)group(stock.length,crane.stock.length,['#986231','#67361a','#411e12','#291824']);
    plate(c,workshop?.steps.x??584,rowY,row.length*spacing+18,h);
    spar(c,slotX(0)-29,rowY,slotX(row.length-1)+29,rowY,12,true);
    for(const [i,tile] of tiles.entries()){
      const x=trayX(i);
      if(row.includes(tile)||held?.drag&&held.tile===tile||lifting&&i===0){
        rect(c,x,trayY,64,65,11,'#120f1c96','#070d1d',2);
        continue;
      }
      if(hover?.x===x&&hover.y===trayY)api.glow(x,trayY,50,'#c7ffff',.43);
      stone(c,api,x,trayY+lift(x,trayY),tile);
    }
    for(const [i,tile] of row.entries()){
      const x=slotX(i),now=active===i;
      const bad=!held?.drag&&now&&mode==='error',play=busy()&&now;
      const accent=bad?'#ff785f':play?'#fff59e':selected===i?'#95fff4':'#3e5b72';
      if(bad||play||selected===i)api.glow(x,rowY,54,accent,.26+.36*pulse);
      rect(c,x,rowY,74,74,12,'#071424',accent,bad||play||selected===i?4:2);
      if(!tile||held?.drag&&held.tile===tile){
        c.setLineDash([6,6]);rect(c,x,rowY,57,57,9,null,selected===i?'#99fff5':'#829db1',2.5);c.setLineDash([]);
      }else if(flight?.i!==i){
        const m=tile.kind==='hook'?hook:cart;
        const progress=tile.n===leverStone?m.state==='toggle'?smooth(m.age/.44):1:m.spent;
        stone(c,api,x,rowY+lift(x,rowY),tile,play,play?progress:0);
        if(mode==='won'||active>i)tick(c,x+22,rowY-24,.7);
      }
    }
    const y=rowY+lift(playX,rowY);
    if(enabled)api.glow(playX,y,69,'#9bff61',.33+.14*pulse);
    api.sprite('cog',playX,y,106,106,busy()?t:0);
    disc(c,playX,y,39,vertical(c,y,78,gold),ink,2.5);
    disc(c,playX,y,34,vertical(c,y,68,busy()?['#ffb854','#d84524','#661c2b']:
      enabled?['#f5ff9f','#84cf39','#19803e','#084b37']:steel),ink,2.6);
    disc(c,playX,y,29,null,'#f9ffc883',1.8);
    if(mode==='won')tick(c,playX,y,1.8);
    else if(busy())rect(c,playX,y,24,24,1,'#fff6d8','#73341d',2);
    else arrow(c,playX,y,23,enabled);
    if(flight){
      const f=smooth(flight.age/.22);
      stone(c,api,mix(flight.x,slotX(flight.i),f),mix(flight.y,rowY,f),flight.tile);
    }
    if(held?.drag)stone(c,api,held.px,held.py-17,held.tile,true);
    if(demonstrating){
      const i=nextEmpty(),p=smooth((gesture-.44)/1.34);
      const x=mix(trayX(0),slotX(i),p),y=mix(trayY,rowY,p);
      c.save();c.globalAlpha=clamp(gesture*4)*clamp((2.8-gesture)*3)*.86;
      if(lifting)stone(c,api,x,y,tiles[0]);
      hand(c,x,y-14,.5+.45*Math.sin(10*gesture));c.restore();
    }
  }

  function cable(c,x,y,v,travel=0){
    line(c,x,y,x,v,'#1c1520',7);
    line(c,x,y,x,v,'#915329',4.4);
    for(let cy=y+((travel%9)+9)%9;cy<v-2;cy+=9)
      line(c,x-1,cy+2,x+1,cy,'#ffe393',2.2);
  }
  function fitCliff(c,left,y) {
    const sign=left?-1:1,edge=left?208:1150;
    const px=edge+sign*282;
    if(api.art?.crag){
      const rock=api.art.crag,span=left?310:399;
      const h=span*rock.height/rock.width;
      const x=edge+sign*(span*.5+22);
      for(let j=0;j<Math.ceil((650-y)/(h*.66));j++)
        api.sprite('crag',x,y+h*(.43+.66*j),span,h,0,!left);
    }else{
      for(let j=0;j<4;j++)api.sprite('roof',px+sign*32,y+240-j*58,656,253,0,!left);
    }
    api.sprite('cliff',px,y+54,588,225,0,!left);
  }
  function cavern(c,t){
    const floor=workshop?goalY:height[0],perch=workshop?height[0]:goalY-126;
    fitCliff(c,true,floor);fitCliff(c,false,perch);
    api.sprite('mushroom',19,floor-24,125,62);
    api.sprite('crystal',1266,perch-14,84,53,0,true);
    if(workshop)lantern(c,api,338,19,t);
    else lantern(c,api,81,72,t);
    if(!hook)lantern(c,api,976,15,t);
    api.sprite('roof',8,-16,683,266);
    api.sprite('roof',1251,-7,660,239,0,true);
    if(!hook){
      api.sprite('crag',X(station),-57,152,188,Math.PI);
      api.sprite('roof',X(station)-13,5,367,151);
    }
    api.sprite('roof',-39,24,497,199);
    api.sprite('roof',1292,12,468,188,0,true);
    // Cold drips and warm spores against the trestles in the lower cavern.
    if(!api.reduced)for(const [x,y] of [[121,103],[62,123],[918,126]]){
      const f=((t+x)*.47)%1,v=y+570*f*f;
      if(x>800&&hook)continue;
      c.save();c.globalAlpha=.74*(1-f);
      if(f<.065)api.glow(x,v,21,'#92ffff',.7);
      line(c,x,v,x,v+3+13*f,'#98eaff',2);
      disc(c,x,v+3+13*f,2.4,'#fff');c.restore();
    }
    const low=489;
    api.sprite('mushroom',1240,low,194,88);
    api.sprite('crystal',35,low,208,108,0,true);
    api.glow(57,low-17,75,'#25e4ff',.24+.07*Math.sin(t*2));
    api.glow(1247,low-24,76,'#ffc471',.18+.08*Math.sin(t*2.7));
  }
  function upright(c,x,y,foot){
    // Isolate the middle column of a painted wooden trestle, preserving its grain.
    const post=api.art?.trestle;
    for(const a of [-13,13])spar(c,x+a,y,x+a,foot,16);
    if(post){
      c.save();c.beginPath();c.rect(x-32,y,64,foot-y);c.clip();
      const scale=420/post.width;
      for(let py=y;py<foot;py+=268*scale){
        const h=268*scale;
        c.drawImage(post,747,71,157,268,x-78*scale,py,157*scale,h);
      }
      c.restore();
    }
    for(let cy=y+16;cy<foot;cy+=110){
      rect(c,x,cy,51,13,3,vertical(c,cy,13,gold),ink,2);
      for(const a of [-17,17])rivet(c,x+a,cy,3.8);
    }
  }
  function supports(c){
    for(let i=1;i<goal;i+=2){
      const x=X(i),y=Y(i)+9;
      for(const s of [-1,1]){
        const end=i+s;
        if(end===goal||!end||gaps?.includes(end))continue;
        spar(c,x,y+135,X(end),Y(end)+16,16);
        rivet(c,X(end),Y(end)+22);
      }
      upright(c,x,y,620);
    }
    for(const [id,path] of Object.entries(sidings)){
      const i=+id+path.length;
      const u=Y(i,+id),v=Y(i);
      if(u<v){
        spar(c,X(i)-10,u,X(i)-10,v,15);
        spar(c,X(i)+10,u,X(i)+10,v,15);
      }else upright(c,X(i),u,620);
      if(path.length>1){
        const j=i-1;
        spar(c,X(j),Y(j,+id)+15,X(i),u+88,13);
      }
    }
  }
  function curve(i,k,f){return [X(i+f),mix(Y(i,k),Y(i+1,k),smooth(f))];}
  function span(c,i,k){
    const start=k==null&&gaps?.includes(i) ? .5 : 0;
    const end=k==null&&gaps?.includes(i+1) ? .5 : 1;
    const segment=(off,w,hue)=>{
      const points=Array.from({length:16},(_,j)=>{
        const [x,y]=curve(i,k,mix(start,end,j/15));
        return [x,y+off];
      });
      polygon(c,points,null,hue,w);
    };
    segment(16,18,'#120f19');segment(15,13,'#6a3b2a');segment(10,4,'#dd8846');
    segment(18,1,'#da9b52');
    for(let j=1;j<=4;j++){
      if(j/5<start||j/5>end)continue;
      const [x,y]=curve(i,k,j/5);
      line(c,x,y+8,x-3,y+22,ink,7);
      line(c,x,y+8,x-3,y+21,'#9b5832',4);
      line(c,x+1,y+10,x-2,y+20,'#ffc26b',1.4);
    }
    segment(5,14,'#140f21');segment(5,9,'#667792');segment(1,4,'#deeffc');
    if(cart.visited.has(i+':'+k))segment(1,4,'#9cfeec');
    if(cart.state==='ride'&&Math.min(cart.at,cart.next.to)===i&&(cart.spur??cart.next.spur)===k)
      segment(0,4,'#ffec8c');
  }
  function points(c,i,t) {
    const p=toggle(i);
    const mid=f=>{
      const a=curve(i,i,f),b=curve(i,null,f);
      return [a[0],mix(a[1],b[1],p)+1];
    };
    const path=Array.from({length:16},(_,j)=>mid(j*.74/15));
    polygon(c,path,null,'#3f210f',14);
    polygon(c,path,null,'#db7c21',10);
    polygon(c,path,null,'#ffec8b',5);
    const [x,y]=mid(.24+.44*(api.reduced?1:t%1));
    api.glow(x,y,24,'#ffab2f',.58);
    disc(c,x,y,3,'#ffffe8');rivet(c,...path.at(-1),4.8);
    const u=X(i),v=Y(i)+67;
    spar(c,u,v-40,u,v,19,true);
    disc(c,u,v,28,vertical(c,v,56,gold),ink,3);
    disc(c,u,v,24,'#452327',ink,2);
    lever(c,api,u,v+11,p,.87,p>.5);
  }
  function mark(c,x,y,i,current,bad,large=false) {
    const color=bad?'#ff8b67':current?large?'#befff6':'#fff4b7':'#fff0c8';
    const w=large?45:41,h=large?40:36;
    if(current)api.glow(x,y,52,color,.52);
    rect(c,x,y,w,h,7,vertical(c,y,h,gold),bad||current?color:ink,2.8);
    const fill=large?'#087483':'#ae5c11';
    rect(c,x,y,w-8,h-7,5,bad?'#8a2429':current?fill:'#122538','#532d25',1.4);
    numeral(c,x,y,first+direction*i,large?25:23,color);
  }
  function stopBlock(c,i,k){
    const x=X(i),y=Y(i,k);
    if(workshop&&k!=null){c.save();c.translate(x*2,0);c.scale(-1,1)}
    spar(c,x,y+6,x+55,y+6,13,true);
    spar(c,x+28,y+1,x+50,y-30,8);
    rect(c,x+48,y-15,15,37,2,vertical(c,y-15,37,gold),ink,2);
    for(const a of [-6,-17,-28])line(c,x+44,y+a-2,x+52,y+a+3,'#492537',4);
    rivet(c,x+48,y+2,3);
    if(workshop&&k!=null)c.restore();
  }
  function tracks(c,t) {
    supports(c);
    if(workshop)stopBlock(c,0,null);
    else spar(c,X(0)-39,Y(0)+7,X(0),Y(0)+7,14,true);
    for(let i=0;i<goal;i++)span(c,i,null);
    for(const [id,path] of Object.entries(sidings)){
      const j=+id;
      for(let k=0;k<path.length;k++)span(c,j+k,j);
      stopBlock(c,j+path.length,j);points(c,j,t);
      for(let k=1;k<=path.length;k++)sleeper(j+k,j);
    }
    for(let i=0;i<=goal;i++)sleeper(i,null);
    function sleeper(i,k){
      const active=cart.at===i&&cart.spur===k&&cart.state!=='ride';
      mark(c,X(i),Y(i,k)+(k==null&&gaps?.includes(i)?42:20),i,active,active&&cart.failed,true);
    }
  }
  function counterweight(c,x,y,base,travel,clock,t){
    // One cable travels over two bearings. The cage and the beetle basket
    // are always on opposite sides. The workers use the wall, not the rope.
    const pulleyY=hook?24:44,right=x+111,deck=base-194+travel;
    const ring=(x,angle)=>api.sprite('rail-pulley',x,pulleyY,38,38,angle);
    const top=Math.max(pulleyY+4,y-144);
    // The hoist labels occupy the left pulley position. Route its rope
    // to the inside rail of the cage, away from the top trolley.
    const offset=hook?38:0;
    cable(c,x+offset,pulleyY,top+offset*.56,-travel);
    if(offset)line(c,x+offset,top+offset*.56,x,top,'#c18343',5);
    cable(c,right,pulleyY,deck-39,travel);
    line(c,x+offset+17,pulleyY-18,right-17,pulleyY-18,'#ab7943',5);
    ring(x+offset+18,travel/18);ring(right-18,travel/18);
    api.sprite('rail-openCar',x,y-72,137,158);
    const wall=x+165;
    spar(c,wall,-21,wall,base+162,13);
    const cycle=api.reduced?0:t;
    const seated=smooth((clock-.35)/1.08);
    for(let i=0;i<3;i++){
      const u=smooth((clock-.20-.17*i)/.9),sx=wall-4,sy=base-68+i*68;
      const ex=right+15*(i-1),ey=deck+(i===1?-12:2);
      const side=smooth((u-.61)/.39);
      const px=mix(sx,ex,side),py=mix(sy,deck-21,smooth(u/.65))+side*(ey-deck+21);
      const turn=mix(Math.PI/2,0,side)+Math.sin(cycle*(u&&u<1?32:4)+2*i)*.07;
      api.sprite('rail-worker',px,py,30,22,turn,true);
    }
    api.sprite('rail-basket',right,deck,79,79);
    if(seated)api.glow(right,deck+18,51,'#ffc752',seated*(.33+.10*Math.sin(5*cycle)));
  }
  function elevator(c,t) {
    const x=X(goal),y=goalY-raised;
    for(const a of [-42,42]){
      if(!api.art.railParts){
       cable(c,x+a,0,y-131,-raised);
       api.sprite('cog',x+a,hook?25:46,hook?29:49,hook?29:49,raised/18);
      }
    }
    if(api.art.railParts)counterweight(c,x,y,goalY,raised,mode==='arrival'||mode==='won'?elapsed:0,t);
    else api.sprite('cage',x,y-61,130,163);
    api.glow(x,y-38,99,'#ffcd48',.2+.07*Math.sin(t*2));
    for(const s of [-1,1]){
      const u=x+s*46,v=[ [u-s*10,y-49],[u,y-49],[u,y],[u-s*10,y] ];
      polygon(c,v,null,ink,9);polygon(c,v,null,raised?'#8cffa3':'#ffce54',5);
    }
    if(api.art.railParts){
      const completed=!gaps&&(mode==='won'||mode==='arrival'&&elapsed>.83);
      if(!completed)gear(c,api,x+60,y-109,.75,true,problem==='empty');
    }else if(!gaps&&mode!=='won'&&(mode!=='arrival'||elapsed<.38))gear(c,api,x,y-119,.86,true,problem==='empty');
  }
  function railPiece(c,x,y,empty=false,bad=false){
    c.save();c.translate(x,y);
    const w=pitch;
    if(empty){
      rect(c,0,0,w,25,4,'#102135da',ink,4);
      c.setLineDash([8,6]);
      rect(c,0,0,w,25,4,null,bad?'#ff785f':'#ffeba0',3);
    }else{
      api.glow(0,0,62,'#ffc549',.35);
      rect(c,0,5,w,13,2,vertical(c,5,14,gold),ink,2.4);
      for(const d of [-.36,-.12,.12,.36])rivet(c,w*d,5,3.8);
      rect(c,0,-5,w,11,2,vertical(c,-5,12,steel),ink,2);
      line(c,-w/2,-8,w/2,-8,'#fff8a5',3);
    }
    c.restore();
  }
  function hoist(c,x,y,grip,spin){
    const mount=railY+9;
    for(const a of [-7,7])cable(c,x+a,mount,y-34,y);
    api.glow(x,mount,61,'#ffb42c',.4);
    rect(c,x,mount,77,20,5,vertical(c,mount,20,amber),ink,2.4);
    for(const a of [-29,29])rivet(c,x+a,mount,4);
    for(const a of [-25,25])wheel(c,x+a,railY-8,9,spin);
    api.sprite('cog',x,mount-2,33,33,(y-crateY)/12);
    claw(c,x,y-28,grip,.95);
  }
  function pickup(c,t){
    const taking=hook?.state==='take',putting=hook?.state==='put';
    const failure=['take','put','empty','gap','occupied'].includes(problem);
    const receive=stationY-34;
    if(gaps){
      for(const i of gaps){
        if(cargo===i)continue;
        railPiece(c,X(i),Y(i)+9,true,problem==='gap'&&Math.abs(i-cart.at)===1);
      }
    }else if(cargo!=='cart'&&!putting&&cart.state!=='load'){
      const x=X(station);
      const top=crane?crateY:stationY-135;
      c.save();c.setLineDash([6,7]);
      line(c,x,top,x,receive,'#391633',5.5);
      line(c,x,top,x,receive,failure?'#ff7950':'#ffea97',3);c.restore();
      api.glow(x,receive,69,'#ffb343',.5+.13*Math.cos(t*3));
      const d=receive-44+(api.reduced?0:((t*1.35)%1)*13);
      polygon(c,[[x-10,d-6],[x,d+1],[x+10,d-6]],null,ink,8);
      polygon(c,[[x-10,d-6],[x,d+1],[x+10,d-6]],null,'#ffea97',4);
      gear(c,api,x,receive,.83,true,failure);
    }
    if(!crane){
      const x=X(station);
      const f=cart.state==='load'?clamp(cart.age/.64):cargo==='cart'?1:0;
      const hanger=receive-120,release=smooth(f/.26),fall=clamp((f-.19)/.81);
      rect(c,x,14,79,20,5,vertical(c,14,20,steel),ink,2.4);
      for(const a of [-30,30])rivet(c,x+a,14,5.5);
      cable(c,x,21,hanger-24);
      api.sprite('cog',x,19,36,36,1.3*release);
      if(cargo==='rack')gear(c,api,x,mix(hanger,receive,fall*fall),mix(.93,.68,fall));
      claw(c,x,hanger-24,1-release,.96);
      return;
    }
    const q=X(crane.rack),w=gaps?55:37;
    const shelf=rackY+(gaps?14:25);
    for(const a of [-w,w])cable(c,q+a,railY+5,shelf);
    api.sprite('beam',q,shelf+22,92,55);
    spar(c,q-w-5,shelf,q+w+5,shelf,8,true);
    for(const a of [-w,w])rivet(c,q+a,shelf,4);
    for(const u of [X(0),X(goal-1)])spar(c,u,-12,u,railY,16);
    spar(c,X(0)-39,railY,X(goal)+40,railY,12,true);
    for(let i=0;i<=goal;i++){
      const u=X(i),on=i===hook.at&&hook.state!=='ride';
      spar(c,u,33,u,railY,9,true);
      mark(c,u,27,i,on,on&&hook.failed);
      rivet(c,u,railY,4.2);
    }
    const p=sample(hook);
    let loadY=crateY,grip=cargo==='hook'?1:0;
    if(taking||putting){
      const f=hook.age/1.12;
      loadY=mix(crateY,actionY(),smooth(f/.4)-smooth((f-.59)/.41));
      grip= taking?smooth((f-.4)/.19):1-smooth((f-.4)/.19);
    }
    if(cargo!=='cart'){
      const carried=taking?grip===1:cargo==='hook'&&(!putting||grip>0);
      const u=carried?p.x:cargo==='rack'?q:X(cargo==='hook'?hook.at:cargo);
      const y=carried?loadY:cargo==='rack'?rackY:cargo==='hook'?actionY():Y(cargo)+9;
      if(gaps)railPiece(c,u,y);
      else gear(c,api,u,y,putting?mix(.86,.68,clamp(hook.age*2)):.86);
    }
    hoist(c,p.x,loadY,grip,hook.spin);
    if(hook.failed&&failure){
      // Show what was attempted at the actual column, without revealing a move.
      const y=crateY+40;
      disc(c,p.x,y,23,'#70202d',ink,2);
      claw(c,p.x,y-9,.55,.57);
      line(c,p.x-16,y-16,p.x+16,y+16,ink,8);
      line(c,p.x-16,y-16,p.x+16,y+16,'#ff815e',4);
    }
  }
  function train(c,t){
    const {x,y,rot}=sample(cart);
    const v=y-raised;
    const shake=cart.failed&&!api.reduced?Math.sin(38*elapsed)*Math.max(0,6-15*elapsed):0;
    api.glow(x,v-22,72,'#4de4c8',.22);
    const arriving=mode==='arrival'||mode==='won';
    cartBody(c,api,x+shake,v,rot,cart.spin,cargo==='cart'&&!arriving,1,t);
    if(api.art.railParts&&(gaps||arriving)){
      if(api.unloadAtStation){api.sprite('rail-serviceWheel',x+shake+4,v-29,37,37,rot);return}
      // The service wheel unlocks the brake. The claw slides sideways
      // along the front of the cart, then up the outside of its right post.
      // It stows the wheel again before boarding the upper platform.
      const clock=arriving?elapsed:0;
      const back=gaps?smooth((clock-1.54)/.41):0;
      const across=smooth(clock/.36)-(gaps?smooth((clock-1.95)/.38):0);
      const up=smooth((clock-.36)/.42)-back;
      const dx=mix(x+shake+(gaps?4:0),X(goal)+60,across),dy=v-mix(gaps?29:34,109,up);
      const grip=arriving?smooth(clock/.12)-(gaps?smooth((clock-2.2)/.13):smooth((clock-.77)/.19)):0;
      if(grip){
        const edge=X(goal)+60;
        spar(c,edge,v-129,edge,dy-6,9,true);
        spar(c,edge,dy-6,dx,dy-6,10,true);
        rivet(c,edge,dy-6,5.6);
      }
      const spin=Math.PI*2*smooth((clock-.79)/.73);
      if(gaps){
        if(up)api.glow(dx,dy,34,'#ecbd7f',up*.59);
        api.sprite('rail-serviceWheel',dx,dy,37+10*up,37+10*up,rot+spin);
      }else gear(c,api,dx,dy,.68+.095*up,false,spin+raised/12);
      if(grip){
        for(const h of [-1,1]){
          const a=h*(17+4*up);
          line(c,dx+a*.54,dy-6,dx+a,dy+5,'#301a14',7);
          line(c,dx+a*.54,dy-6,dx+a,dy+5,'#ffb83d',3);
        }
        rivet(c,dx,dy,5);
      }
    }else if(arriving&&!gaps){
      const f=smooth(elapsed/.47);
      gear(c,api,x,v-34-85*f,.68+.18*f,false,raised/12);
    }
    if(problem==='lever'){
      disc(c,x,v-29,26,'#67212e',ink,3);
      lever(c,api,x,v-19,0,.84);
      line(c,x-18,v-47,x+18,v-11,ink,9);
      line(c,x-18,v-47,x+18,v-11,'#ff815e',5);
    }
    if(problem==='buffer'||problem==='short'){
      const m=cart.failed?cart:hook,p=position(m);
      const side=row[active].n>0?1:-1;
      api.glow(p.x+side*32,p.y,51,'#ff6439',.36+.2*Math.cos(t*5));
    }
  }
  // An isolated teaching loop with a different starting point. It never writes
  // a command or touches the position, cargo or score of the live machines.
  function practice(c){
    const max=crane?5.9:6.25;
    if(demo>=max)return;
    const f=demo;
    c.save();c.globalAlpha=clamp(f*5)*clamp((max-f)*4);
    c.translate(640,crane?295:156);
    plate(c,0,0,crane?456:648,crane?285:247);
    if(crane){
      const a=smooth((f-1.42)/.92),b=smooth((f-3.98)/1.07);
      const x=-62+124*a,cartX=-186+372*b;
      const lift=smooth((f-.23)/.44)-smooth((f-.86)/.4);
      const drop=smooth((f-2.6)/.49)-smooth((f-3.34)/.51);
      const y=-73+lift*39+drop*(gaps?103:71);
      const grip=smooth((f-.67)/.19)-smooth((f-3.09)/.22);
      spar(c,-203,-112,203,-112,9,true);
      spar(c,-203,26,203,26,10,true);
      for(const v of [-186,-62,62,186]){
        rivet(c,v,-112);rivet(c,v,26);
      }
      spar(c,-110,-16,-14,-16,7,true);
      cartBody(c,api,gaps?cartX:62,21,0,cartX/10,false,.68);
      const u=f<.86?-62:x,loadY=f<.86?-34:f>3.32?(gaps?30:-2):y;
      if(gaps){
        if(f<3.32)railPiece(c,62,30,true);
        railPiece(c,u,loadY);
      }else gear(c,api,u,loadY,.62);
      cable(c,x,-112,y-21);
      claw(c,x,y-21,grip,.73);
      wheel(c,x,-112,10,x/10);
      const step=f<1.38?0:f<2.48?1:f<3.95?2:3;
      const actions=gaps?['take',1,'put',3]:['take',1,'put'];
      actions.forEach((n,i)=>{
        const tile={kind:i===3?'cart':'hook',n},u=(i-(actions.length-1)/2)*86;
        if(i===step)rect(c,u,87,75,77,12,'#071424','#ffff99',4);
        stone(c,api,u,87,tile,i===step);
        if(i<step)tick(c,u+21,61,.7);
      });
    }else{
      const a=smooth((f-.46)/1.2),b=smooth((f-2.08)/.88);
      const toggle=smooth((f-3.23)/.66),go=smooth((f-4.32)/.91);
      const x=-245+208*a-104*b+104*go;
      const y=-1-51*smooth((a-.5)*2)+51*b+58*go;
      spar(c,-266,-1,-141,-1,12,true);
      for(const v of [-52,57])spar(c,-141,-1,-37,v,11,true);
      line(c,-140,-3,-65,mix(-41,40,toggle),'#ffdf67',5);
      for(const [u,v,n] of [[-245,-1,6],[-141,-1,7],[-37,-52,8],[-37,57,8]])
        mark(c,u,v+16,n-first,false,false);
      disc(c,-141,67,26,'#48262a','#ffc974',2.4);
      lever(c,api,-141,76,toggle,.85);
      cartBody(c,api,x,y,0,x/9,false,.73);
      const step=f<1.95?0:f<3.1?1:f<4.2?2:3;
      [2,-1,leverStone,1].forEach((n,i)=>stone(c,api,43+i*72,0,{kind:'cart',n},step===i,i===2?toggle:0));
      hand(c,43+step*72,35,.5+.5*Math.sin(f*7));
    }
    c.restore();
  }
  function draw(c,t,dt){
    c.save();c.lineJoin='round';c.lineCap='round';
    update(dt);demo+=dt;
    const clock=api.reduced?0:t;
    if(!workshop){
      c.save();
      if(!api.reduced&&!api.unloadAtStation&&api.art.railParts&&mode==='arrival'){
        const finish=gaps?3.79:2.98;
        const z=1+1.24*smooth(elapsed/.59)*(1-smooth((elapsed-finish+.61)/.56));
        c.translate(1280*(1-z),(goalY-94-raised*.65)*(1-z));c.scale(z,z);
      }
    }
    cavern(c,clock);
    if(workshop){
      tracks(c,clock);
      workshop.train(c,clock,{...sample(cart),spin:cart.spin,failed:cart.failed,problem,
        startX:X(station),startY:Y(station,dock),dockX:X(goal),dockY:goalY,
        unload:cargo==='dock'?1:cart.state==='unload'?clamp(cart.age/workshop.duration):0});
      renderPanel(c,clock,dt);
    }else{
      if(!api.unloadAtStation)elevator(c,clock);
      else{
        api.sprite('rail-openArch',X(goal)+48,goalY-95,182,242);
        api.glow(X(goal)+65,goalY-78,96,'#affeeb',.28);
      }
      tracks(c,clock);
      // In the two-gap set, the rack is on the far edge. The cart and
      // its riders pass in front when they wait below the rack.
      if(api.unloadAtStation&&gaps){pickup(c,clock);train(c,clock)}
      else{train(c,clock);pickup(c,clock)}
      c.restore();renderPanel(c,clock,dt);practice(c);
    }
    c.restore();
  }
  function status(m){
    if(!m)return null;
    return {at:m.at+first,branch:m.spur==null?null:m.spur+first,
      state:m.state,progress:m.spent,failed:m.failed};
  }
  if(workshop?.draft){
    workshop.draft.program.forEach((key,i)=>{row[i]=key==null?null:tiles[key]});
    if(workshop.draft.running)launch();
  }
  if(workshop)return {
    checkpoint:()=>({program:row.map(tile=>tile?tiles.indexOf(tile):null),running:busy()||mode==='won'}),
    draw,down,move,up,cancel(){held=null;},
    undo(){
      const i=row.findLastIndex(Boolean);
      if(i<0||busy()||mode==='won')return;
      row[i]=null;focus=-1;gesture=9;flight=null;
      reset();api.sound('tap');
    },
    get mode(){return mode},
    get selected(){return active},
    get program(){return row.map(tile=>tile?tiles.indexOf(tile):null)},
    get holding(){return !!held},
    trayX,trayY,slotX,rowY,playX,
  };
  return {draw,down,move,up,update,slotX,trayX,trayY,rowY,playX,
    get holding(){return !!held},
    dispose(){api.party?.dispose?.()},
    detail(x,y){const p=hit(x,y);if(p)return {...p,w:p.type==='play'?98:78,h:p.type==='play'?98:78}},
    cancel(){held=null;},
    hint(){if(!held&&!busy()&&mode!=='won'){demo=0;gesture=9;}},
    debug:()=>({mode,problem,cargo,raised,elapsed,passengers:api.party?.count||1,cart:status(cart),crane:status(hook),switches:{...switches},
      row:row.map(tile=>tile?tiles.indexOf(tile):null),active,target:held?.target?.i??null,
      stock:tiles.map((tile,i)=>({...tile,x:trayX(i),available:!row.includes(tile)})),won:mode==='won'}),
  };
}
