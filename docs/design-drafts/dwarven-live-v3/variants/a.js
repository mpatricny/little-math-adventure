import {ledges,bridgeJourney} from '../../silverpond-passage-v4/stezka/most.js';
// Azurová propast. Independent author prototype, using the laboratory's active clock.
export const notes = {
  build: [
    'Doplň tři opěry až k okraji lávky. Ťuknutím nebo tažením přiřaď kameny zleva pod patky a spusť zelené kolo. Každá tečka uvolní jednu kostku.',
    'Rozděl šest kostek pod zvlněnou dráhu. Kde už je podklad dost vysoký, vlož hladký kámen bez teček.',
    'Překlopený otisk raznice tady tvoří obrys mostu nad čtyřmi stejně vysokými patkami. Sleduj otočení kolem zlatého čepu a čti od hvězdy.',
    'Na druhém břehu je vysoký ochoz. Plán schodů se přetočí k tobě, započítej i hotové díly.',
    'Zrcadlením levé poloviny vznikne pravá. Vybuduj souměrnou lávku, i když skalní patky stejné nejsou.',
  ],
  rail: [
    'Každá tečka posune vozík k dalšímu pražci. Ulož cestu ke zlaté bráně, přepni páku přímo na výhybce a spusť kolo. Kameny lze přetahovat i vracet ťuknutím.',
    'Horní jezdec ukáže dvě jízdy a zastaví s hákem nad kolejí. Z dolního nástupiště dojeď přes výhybku přímo pod něj.',
    'Přes dvě výhybky doprav krystal do výtahu. Vozík jej cestou sám zachytí. Vyzkoušet můžeš i část cesty a potom upravit řadu.',
  ],
};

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
function star(c,x,y,s){
  const p=Array.from({length:10},(_,i) => {
    const a=-Math.PI*.5+i*tau/10, d=(i%2?.49:1)*s;
    return [x+Math.cos(a)*d,y+Math.sin(a)*d];
  });
  polygon(c,p,vertical(c,y,s*2,['#fffecc','#ffe977','#ffad25']), '#532404',3);
  polygon(c,p,null,'#fffbb0',1.3);
}
function tick(c,x,y,s=1){
  const p=[[x-10*s,y],[x-3*s,y+7*s],[x+10*s,y-9*s]];
  polygon(c,p,null,'#092826',9*s);
  polygon(c,p,null,'#b3ffb3',5*s);
}
function gemstone(c,x,y,s,col='#4af7e9'){
  const p=[[x,y-s],[x+s*.78,y],[x,y+s],[x-s*.78,y]];
  polygon(c,p,vertical(c,y,s*2,['#e7fffa',col,'#15668c']),'#281919',4);
  polygon(c,p,null,'#ffc460',1.8);
  polygon(c,[[x,y-s*.8],[x-s*.58,y],[x,y+s*.12]],'#eeffffaa');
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
function lever(c,x,y,k=0,size=1,hot=false){
  c.save();c.translate(x,y);c.scale(size,size);
  const a=mix(-.53,.53,k),sx=30*Math.sin(a),sy=-30*Math.cos(a);
  c.beginPath();c.arc(0,0,26,-2.16,-.98);paint(c,null,'#10121c',8);paint(c,null,'#eec78d',3);
  rect(c,0,4,43,12,4,vertical(c,3,14,gold),ink,2);
  line(c,0,0,sx,sy,ink,12);line(c,0,0,sx,sy,'#fcdfa7',7);
  disc(c,sx,sy,11,vertical(c,sy,20,hot?['#fffeae','#78ffb4','#018675']:['#fff2a1','#ff8241','#ae2028']),ink,2);
  disc(c,sx-3,sy-4,3.8,'#fff8de');
  rivet(c,0,0,8); c.restore();
}
function stone(c,x,y,n,active=false,spent=0,unspent=0){
  c.save();c.translate(x,y);
  rect(c,0,4,77,76,15,'#452d27',ink,4);
  rect(c,0,0,77,76,15,vertical(c,0,76,gold),active?'#fffddb':ink,active?3:2);
  rect(c,0,0,68,67,13,vertical(c,0,67,active?['#fff7ad','#e79227','#a94615']:
    n==='switch'?['#ea9e58','#894224','#45202a']:['#9bdddd','#32818f','#174b61']), '#41261f',2);
  rect(c,0,0,58,57,9,vertical(c,0,57,active?['#b05318','#80331c']:
    n==='switch'?['#623325','#331c23']:['#1b5369','#123344','#0d2236']),'#eaffff54');
  if(n==='switch') lever(c,0,12,spent,.99,spent>.5);
  else {
    polygon(c,[[-28,-7],[-28,-18],[-18,-28],[18,-28],[26,-20]],'#dffffd19');
    if(n===0) {
      polygon(c,[[-28,8],[9,-28],[18,-28],[21,-25],[-25,19]],'#dafffe26');
      line(c,-21,23,23,-20,'#bdfaff35',3);
    }
    for(let i=0;i<n;++i){
      const a=(i-(n-1)/2)*(n===3?15:23);
      const b=-a;
      const lit=i<spent;
      disc(c,a,b+1,10.6,lit?'#064a3f':'#06121c','#a0e9fa70',1);
      if(i>=n-unspent){
        disc(c,a,b,8,null,'#ff8157',3);continue;
      }
      disc(c,a,b,8.5,vertical(c,b,16,lit?['#f5fff3','#7cffe1','#0ebb89']:['#fff','#ffefb5','#ffbd5c']));
      disc(c,a-2,b-2,4,lit?'#e7fff3':'#fff');
    }
  }
  c.restore();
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

// A shared tactile strip. The only run state is the actual row of stones.
function consoleStrip(api,positions,choices,bridge,onChange,launch,example){
  const Y=630,runX=1155,rocks=choices.map((_,i)=>212+(i-(choices.length-1)/2)*93);
  const row=positions.map(()=>null);
  const ui={row,busy:false,won:false,active:-1,spent:0,wrong:[],locks:[],missing:[],focus:-1};
  let held=null,show=api.level===0?(api.study?-8:-1.35):9,flight=null;
  const empty=()=>row.findIndex(n=>n===null);
  function ready(){
    return !ui.busy && !ui.won && (bridge?empty()<0:row.some(n=>n!==null));
  }
  function hit(x,y){
    if(Math.hypot(x-runX,y-Y)<60)return {type:'play',x:runX};
    if(Math.abs(y-Y)>44)return null;
    const i=rocks.findIndex(v=>Math.abs(x-v)<43);
    if(i>=0)return {type:'rock',x:rocks[i],i};
    const j=positions.findIndex(v=>Math.abs(x-v)<43);
    return j>=0&&!ui.locks[j]?{type:'slot',x:positions[j],i:j}:null;
  }
  // While carrying a stone the gaps between sockets belong to the nearest
  // socket. Other controls retain their original hit areas. Locked sockets
  // reject drops instead of redirecting a stone to a neighbouring hole.
  function dropping(x,y){
    if(!bridge||Math.abs(y-Y)>84)return hit(x,y);
    let next=0;
    for(let i=1;i<positions.length;i++)
      if(Math.abs(x-positions[i])<Math.abs(x-positions[next]))next=i;
    if(Math.abs(x-positions[next])>78)return hit(x,y);
    if(ui.locks[next])return null;
    return {type:'slot',x:positions[next],i:next};
  }
  function edit(i,n){
    row[i]=n;ui.wrong[i]=false;ui.missing[i]=0;ui.focus=-1;ui.active=-1;
    onChange(i);api.sound('tap');
  }
  function insert(i,n,from){
    edit(i,n);
    if(!api.reduced)flight={i,n,from,age:0};
  }
  const input={
    detail(x,y){
      const p=hit(x,y);
      if(!p||ui.busy||ui.won)return;
      const size=p.type==="play"?116:86;
      return {x:p.x,y:Y,w:size,h:size};
    },
    down(x,y) {
      if(ui.busy || ui.won || held)return false;
      const h=hit(x,y);
      if(!h)return false;
      show=9;flight=null;
      held={...h,startX:x,startY:y,atX:x,atY:y,drag:false,n:h.type==='rock'?choices[h.i]:row[h.i]};
      return true;
    },
    move(x,y) {
      if(!held)return;
      held.atX=x;held.atY=y;
      if(held.n!=null&&held.type!=='play'&&Math.hypot(x-held.startX,y-held.startY)>13)held.drag=true;
    },
    up(x,y) {
      if(!held)return;
      const previous=bridge&&held.drag&&Math.hypot(x-held.atX,y-held.atY)<18&&dropping(held.atX,held.atY);
      input.move(x,y);
      const h=held,to=previous?.type==='slot'?previous:held.drag?dropping(x,y):hit(x,y);
      held=null;
      if(h.drag){
        if(to?.type==='slot'&&!(h.type==='slot'&&h.i===to.i)){
          if(h.type==='slot')edit(h.i,row[to.i]);
          edit(to.i,h.n);
        } else if(h.type==='slot'&&to?.type==='rock') {
          edit(h.i,null);ui.focus=h.i;
        }
        return;
      }
      if(h.x!==to?.x)return;
      if(h.type==='play'){
        if(!ready()){show=0;return;}
        ui.focus=-1;ui.wrong=[];ui.missing=[];ui.active=-1;ui.spent=0;ui.busy=true;
        launch();return;
      }
      if(h.type==='slot'){
        if(h.n!==null)edit(h.i,null);
        ui.focus=h.i;return;
      }
      const i=ui.focus>=0?ui.focus:empty();
      if(i>=0)insert(i,h.n,h.x);
      else {
        const bad=ui.wrong.findIndex(Boolean);
        if(bad>=0)insert(bad,h.n,h.x);
        else show=0;
      }
    },
    cancel(){held=null;},
    hint(){if(!ui.busy&&!ui.won&&!held)show=0},
  };
  function draw(c,t,dt){
    show+=dt;
    if(flight&&(flight.age+=dt)>.22)flight=null;
    const carry=bridge&&held?.drag;
    const hover=!ui.busy&&!ui.won&&(carry?dropping(held.atX,held.atY):hit(api.pointer?.x??-1,api.pointer?.y??-1));
    const lift=x=>hover?.x===x&&!held?-4:held?.x===x&&!held.drag?3:0;
    const pulse=.5+.5*Math.sin(t*5);
    c.save();
    // Inlaid metal console resting on a timber sill.
    rect(c,640,684,1390,132,22,vertical(c,684,132,['#81512b','#251e22','#070f1c']),ink,5);
    spar(c,-10,685,1290,685,18);
    const start=positions[0]-103,end=positions.at(-1)+77;
    for(const m of [-1,1])spar(c,230,Y+20*m,1150,Y+20*m,12,true);
    for(const [a,b] of [[6,415],[start,end],[1070,1240]]){
      const cx=(a+b)*.5,w=b-a;
      rect(c,cx,637,w,134,25,'#4c2820',ink,6);
      rect(c,cx,631,w,134,24,vertical(c,631,134,gold),ink,3);
      rect(c,cx,631,w-12,122,20,vertical(c,631,122,resin),'#27141c',3);
      rect(c,cx,631,w-24,111,18,'#071b29a0','#56c5c249',1.8);
      for(const px of [a+20,b-20])for(const dy of [-48,48])rivet(c,px,631+dy,4.5);
    }
    choices.forEach((n,i)=>{
      const x=rocks[i];
      if(hover?.x===x)api.glow(x,Y,67,'#85fff7',.5);
      stone(c,x,Y+lift(x),n);
    });
    spar(c,positions[0]-59,Y,positions.at(-1)+47,Y,14,true);
    const sx=positions[0]-71;
    disc(c,sx,Y,25,vertical(c,Y,51,gold),ink,3);
    disc(c,sx,Y,21,'#71351d');star(c,sx,Y,18);
    row.forEach((n,i)=>{
      const x=positions[i],active=ui.active===i,bad=ui.wrong[i],locked=ui.locks[i]||ui.won;
      const selected=(carry?hover?.x===x:i===(ui.focus>=0?ui.focus:empty()))&&!ui.busy&&!ui.won;
      if(active||selected||bad)api.glow(x,Y,67,bad?'#ff3e25':active?'#ffe75d':'#49ffec',.5+pulse*.26);
      const b=bad?'#ff7356':active?'#ffed86':locked?'#8cffb8':selected||hover?.x===x?'#8efffb':'#456986';
      rect(c,x,Y,86,87,16,'#071522',b,active||bad?4:2.4);
      if(n===null||(held?.type==='slot'&&held.drag&&held.i===i)){
        c.setLineDash([8,7]);rect(c,x,Y,70,71,13,null,selected?'#9cfff7':'#86abc3',3);c.setLineDash([]);
      }else if(flight?.i!==i){
        stone(c,x,Y+lift(x),n,active,active?ui.spent:0,ui.missing[i]);
        if(locked)tick(c,x+30,Y+30,.9);
      }
      if(bad||active)gemstone(c,x,Y-51,10,b);
    });
    const good=ready(),y=Y+lift(runX);
    if(good)api.glow(runX,y,88,'#9bff61',.45+.23*pulse);
    api.sprite('cog',runX,y,146,146,ui.busy?t:0);
    disc(c,runX,y,53,vertical(c,y,106,gold),ink,3);
    disc(c,runX,y,46,vertical(c,y,92,good||ui.won?['#f5ff9f','#84cf39','#19803e','#084b37']:steel),ink,3);
    disc(c,runX,y,39,null,'#f9ffc883',2);
    if(ui.won)tick(c,runX,y,2.4);
    else polygon(c,[[runX-12,y-23],[runX+24,y],[runX-12,y+23]],good?'#fffcd6':'#bcd0df',good?'#166627':'#2b405b',4);
    if(flight){
      const a=smooth(flight.age/.22);
      stone(c,mix(flight.from,positions[flight.i],a),Y-89*Math.sin(a*Math.PI),flight.n);
    }
    if(held?.drag)stone(c,held.atX,held.atY-22,held.n,true);
    if(show>=0&&show<3.2&&!ui.busy&&!ui.won&&!held){
      const i=ui.focus>=0?ui.focus:empty();
      const p=smooth((show-.42)/1.22);
      c.globalAlpha=clamp(show*5)*clamp((3.2-show)*3)*.95;
      if(i>=0&&show<2.1){
        const source=example?choices.indexOf(example(i)):0;
        const x=mix(rocks[source],positions[i],p),v=Y-118*Math.sin(p*Math.PI);
        if(c.globalAlpha>.02&&show>.4)api.study?.hint();
        if(show>.4&&show<1.82){c.globalAlpha*=.78;stone(c,x,v,choices[source]);c.globalAlpha/=.78;}
        hand(c,x,v,.5+.5*Math.sin(10*show));
      }else if(ready())hand(c,runX,y,.5+.5*Math.sin(10*show));
      else if(i<0)hand(c,positions[0],Y,.5+.5*Math.sin(10*show));
    }
    c.restore();
  }
  return {ui,input,draw};
}


// The edges are real platforms. The gap, rail and characters use their top surfaces.
function shelf(c,api,edge,y,left){
  const sign=left?-1:1, x=edge+sign*289;
  c.save();
  for(let i=0;i<3;i++){
    const sx=edge+sign*(70+i*145);
    spar(c,sx,y,sx,607,31);
    spar(c,sx,y+156,sx+sign*132,y+32,21);
  }
  api.sprite('cliff',x,y+48,600,206,0,!left);
  const sx=edge+sign*40;
  rect(c,sx,y+11,85,23,4,vertical(c,y+11,23,gold),ink,2);
  for(const a of [-1,1])rivet(c,sx+a*27,y+11,5);
  c.restore();
}
function lantern(c,api,x,y,t){
  const a=api.reduced?0:Math.sin(t*1.35+x)*.06;
  c.save();c.translate(x,y);c.rotate(a);
  line(c,0,0,0,49,'#25151b',6);line(c,0,0,0,49,'#daa957',2);
  api.glow(0,89,113,'#ffb129',.55+.05*Math.sin(t*6+x));
  api.sprite('lamp',0,78,58,98);c.restore();
}
function curtains(c,api,t){
  api.sprite('roof',-44,22,524,219);
  api.sprite('roof',1276,18,460,181,0,true);
  api.sprite('crystal',18,538,251,150,0,true);
  api.sprite('mushroom',1227,536,239,125);
  api.glow(61,503,94,'#25e4ff',.23+.07*Math.sin(t*2));
}
function course(c,api,x,y,size,base=false){
  rect(c,x,y,size-3,size-2,7,'#272335',ink,2);
  api.sprite('block',x,y,size+3,size+3);
  const z=size/2-3;
  if(!base){
    rect(c,x,y,size-5,size-4,6,'#ffb84129','#ffc562',2.4);
    gemstone(c,x,y,size*.185);
  } else {
    rect(c,x,y,size-4,size-4,6,'#152b4369','#151f34',2);
    line(c,x-z+5,y-z,x+z-5,y-z,'#c7dded',2);
  }
}
function bridgePlate(c,x,y,w,done,wrong,high){
  const color=wrong?'#ff8b67':done?'#d2ff88':'#abfff3';
  const trim=done?gold:steel;
  rect(c,x,y-9,w-1,18,4,vertical(c,y-9,18,trim),ink,2);
  rect(c,x,y-8,w-12,9,3,done?'#975323':'#144456');
  for(const side of [-1,1])rivet(c,x+(w/2-14)*side,y-8,4);
  line(c,x-w/2+2,y-1,x+w/2-2,y-1,color,3);
  if(!done){
    c.setLineDash([9,7]);
    line(c,x-w*.32,y-9,x+w*.32,y-9,color,2);c.setLineDash([]);
  }
  if(high){
    line(c,x-w*.37,y,x+w*.37,y,'#401924',8);
    line(c,x-w*.37,y,x+w*.37,y,'#ff795e',4);
  }
}
const profiles=[
  {base:[0,1,2],target:[3,3,3]},
  {base:[1,0,1,2],target:[2,3,3,2]},
  {base:[1,1,1,1],target:[1,3,4,2]},
  {base:[1,1,0,1],target:[1,2,3,4]},
  {base:[1,0,2,1],target:[3,2,2,3]},
];
export function build(api) {
  const {base,target}=profiles[api.level],count=base.length;
  const mine=api.party&&api.art.T03walls?bridgeJourney(api):null;
  if(mine&&!api.bridgeRun){api.talk?.say('T03','start');api.talk?.say('T03','bridge')}
  const pitch=(mine?mine.right-mine.left:480)/count,ground=513,unit=68,top=h=>ground-h*unit;
  const xs=base.map((_,i)=>(mine?mine.left:470)+(i+.5)*pitch);
  const total=target.reduce((s,n,i)=>s+n-base[i],0);
  const laid=base.map(()=>0);
  const available=()=>total-laid.reduce((sum,n)=>sum+n,0);
  const rig=consoleStrip(api,xs,api.level===0?[1,2,3]:[0,1,2,3],true,edit,launch,i=>target[i]-base[i]);
  const {ui}=rig;
  let mode='program',age=0,from=709,head=from,index=-1,phase=0,fold=0,bounce=0;
  let winTime=0,shortcut=false,accepted=false;
  // Only permanent blocks and the entered program are persisted. Picking up
  // a moving block again would duplicate it in the rack on a room change.
  function remember(open=false){
    if(!mine)return;
    api.rememberBridge?.({row:[...ui.row],locks:base.map((_,i)=>!!ui.locks[i]),open,shortcut,building:accepted&&!open});
  }
  if(mine&&api.bridgeRun){
    const previous=api.bridgeRun;
    for(let i=0;i<count;i++){
      const n=previous.row?.[i];
      const locked=previous.open||(previous.locks?.[i]&&n===target[i]-base[i]);
      ui.row[i]=locked?target[i]-base[i]:[1,2,3].includes(n)?n:null;
      ui.locks[i]=!!locked; // Sparse arrays skip earlier failed piers in every().
      if(locked)laid[i]=target[i]-base[i];
    }
    shortcut=!!previous.shortcut;
    if(previous.open){
      winTime=3;mode='won';ui.won=true;
      if(api.crossingFromRight)mine.arriveRight();
    }else if(ui.locks.length===count&&ui.locks.every(Boolean)){
      ui.busy=true;stage('join');
    }else if(previous.building&&base.every((h,i)=>h+ui.row[i]===target[i])){
      // Only replay the crane. The answer has already been accepted and
      // timed. Finished columns are not allowed to spend a block twice.
      ui.busy=true;accepted=true;startCrane();
    }
  }
  if(api.study&&mode==='program'){
    api.study.focus({room:'T03',kind:'bridge',index:api.level,slots:count,layout:'piers',
      partial:!!api.bridgeRun?.row?.some(x=>x!=null)});
  }
  function edit(i){
    if(laid[i]){api.burst(xs[i],top(base[i]+laid[i]),'#a4e5ff',9);laid[i]=0;}
    mode='program';remember();
  }
  function stage(next){mode=next;age=0;}
  function launch(){
    accepted=base.every((h,i)=>h+ui.row[i]===target[i]);
    remember();
    if(api.study){
      api.study.answer(accepted);
      api.study.wait(true);
    }
    startCrane();
  }
  function startCrane(){
    mine?.reset();index=-1;ui.locks.forEach((v,i)=>{if(!v)laid[i]=0;});
    fold=3;api.sound('switch');next();
  }
  function next(){
    do ++index;while(index<count&&ui.locks[index]);
    if(index>=count){
      ui.active=-1;
      if(ui.locks.every(Boolean)&&ui.locks.length===count){
        stage('join');api.sound('bell');
      }else {
        stage('error');ui.busy=false;api.study?.wait(false);
        const j=ui.wrong.findIndex(Boolean);
        api.fail(xs[j],top(target[j]));
      }
      return;
    }
    ui.active=index;ui.spent=0;acquire();
  }
  function acquire(){
    from=head;phase=0;
    stage(mine?'fetch':'travel');
  }
  function check(){
    const matches=base[index]+laid[index]===target[index]&&ui.row[index]===laid[index];
    ui.missing[index]=ui.row[index]-laid[index];
    ui.locks[index]=matches;ui.wrong[index]=!matches;
    if(matches)api.burst(xs[index],top(target[index]),'#a5ffc4',11);
    remember();stage('read');
  }
  function update(dt){
    const doorway=mine?.advance(dt,mode==='cross');
    if(doorway){
      remember(ui.won);stage('gone');
      if(doorway==='back')api.toLedge();else api.toVein();
      return;
    }
    age+=dt;fold+=dt;bounce=Math.max(0,bounce-dt);
    switch(mode){
      case 'fetch': {
        if(!available()){check();break}
        const to=mine.x(available()-1),f=clamp(age/mine.distance(from,to));
        head=mix(from,to,smooth(f));phase=f;
        if(f===1){head=to;api.talk?.effect('kov',.11);stage('grip')}
        break;
      }
      case 'grip': if(age>=.49){from=head;phase=0;stage('carry')}break;
      case 'carry': {
        const f=clamp(age/mine.distance(from,xs[index]));
        head=mix(from,xs[index],smooth(f));phase=f;
        if(f===1){stage('drop');api.sound('whoosh')}
        break;
      }
      case 'travel': {
        const f=clamp(age/(.28+Math.abs(xs[index]-from)*.00072));
        head=mix(from,xs[index],smooth(f));phase=f;
        if(f===1)stage('load');
        break;
      }
      case 'load':
        if(!ui.row[index]||!available()){
          if(age>.39)check();
        }else if(age>.27){stage('drop');api.sound('whoosh');}
        break;
      case 'drop':
        if(age>=fallTime()){
          ++laid[index];++ui.spent;bounce=.18;
          api.burst(xs[index],top(base[index]+laid[index]-1),'#ffbd67',15);
          api.sound('stone');stage('impact');
        }
        break;
      case 'impact':
        if(age>.16) {
          if(laid[index]===ui.row[index])check();
          else if(mine)acquire();else stage('load');
        }
        break;
      case 'read': if(age>.24)next();break;
      case 'join':
        if(age>.88){api.sound('whoosh');stage('cross');if(mine){mine.startCross();api.talk?.say('T03','finish')}}
        break;
      case 'cross':
        winTime=age;
        if(age>=3.0){
          stage('won');ui.won=true;ui.busy=false;winTime=3;remember(true);
          if(!shortcut)api.win(1051,top(target.at(-1))-92);
        }
        break;
    }
  }
  function landing(){return top(base[index]+laid[index])-unit/2;}
  function fallTime(){return Math.sqrt(Math.max(8,landing()-126)/1520);}
  function machine(c,t){
    // A counterweighted swinging arm rides the upper girder.
    spar(c,mine?18:109,32,1158,32,21);
    spar(c,mine?24:119,21,1145,21,8,true);
    for(let i=0;i<10;i++){
      const x=126+i*112;
      rect(c,x,32,15,28,2,vertical(c,32,28,gold),ink,2);
      rivet(c,x,31,3);
    }
    for(const x of [126,340,1045,1132]){
      spar(c,x,-16,x,29,13,true);rivet(c,x,32,5);
    }
    const [rackX,rackY,gap]=mine?mine.rack:[201,83,37];
    if(mine)for(const x of [rackX-gap*2.85,rackX+gap*2.85])spar(c,x,40,x,rackY,9,true);
    rect(c,rackX,rackY,total*gap+28,mine?68:58,9,vertical(c,rackY,58,gold),ink,3);
    rect(c,rackX,rackY,total*gap+17,mine?56:47,5,'#182232',ink,3);
    const loading=mode==='load'&&ui.row[index]>0&&available()>0;
    const grabbed=mode==='carry'||mode==='grip'&&age>=.23;
    const flying=mode==='drop'||loading||grabbed;
    const stock=available()-(flying?1:0),slot=mine?mine.x:i=>rackX+(i-(total-1)/2)*gap;
    for(let i=0;i<total;++i){
      if(i<stock)course(c,api,slot(i),rackY,mine?48:34);
      else rect(c,slot(i),rackY,32,32,4,'#0e1222',ui.missing.some(Boolean)?'#ff8157':'#45576f',2);
    }
    const px=head-86,py=56;
    rect(c,px,37,97,46,9,vertical(c,37,47,gold),ink,3);
    for(const s of [-1,1])api.sprite('cog',px+33*s,24,39,39,head/26);
    let angle=-.2;
    if(mode==='travel')angle=-.2-.17*Math.sin(phase*Math.PI);
    if(loading)angle=-.2*(1-smooth(age/.27));
    if(mode==='drop')angle=0;
    if(mode==='impact')angle=-.2*smooth(age/.16);
    if(mine)angle=-.18*(mode==='fetch'?Math.sin(Math.PI*phase):0);
    const ax=px+86*Math.cos(angle),ay=py+86*Math.sin(angle);
    const grab=mode==='grip'?smooth(age/.19)-smooth((age-.29)/.20):0;
    const hookBottom=mine?86+31*grab:86+13*Math.sin(angle);
    c.save();c.translate(px,py);c.rotate(angle);
    spar(c,-56,0,86,0,19);
    spar(c,-29,-29,84,-4,7,true);spar(c,-29,-29,-50,-3,8,true);
    rect(c,-49,0,30,44,5,vertical(c,0,45,steel),ink,3);
    rivet(c,-49,0,7);c.restore();
    api.sprite('cog',px,py,78,78,angle*2.7+head/61);
    for(const a of [-9,9]){
      line(c,ax+a,ay,ax+a,hookBottom,'#251b22',6);
      line(c,ax+a,ay,ax+a,hookBottom,'#f3bf63',2);
    }
    api.sprite('cog',ax,ay,38,38,angle*3+grab);
    rect(c,ax,hookBottom,62,15,4,vertical(c,hookBottom,17,gold),ink,3);
    const grip=mode==='carry'?1:mode==='grip'?smooth((age-.15)/.09):loading?smooth(age/.18):mode==='drop'?1-smooth(age/.09):0;
    for(const side of [-1,1]){
      const x=ax+side*25;
      spar(c,x,hookBottom,x+side*(21-11*grip),hookBottom+11+grip*17,10,true);rivet(c,x,hookBottom,4);
    }
    if(flying){
      const f=loading?smooth(age/.27):1;
      const x=mine?head:mix(slot(stock),head,f);
      const y=grabbed?126+23*grab:loading?mix(rackY,126,f):126+1520*age*age;
      course(c,api,x,y,mine?mix(48,unit,mode==='grip'?0:mode==='carry'?smooth(phase):1):mix(34,unit,f));
    }
  }
  function construction(c,t){
    const joined=mode==='join'||mode==='cross'||ui.won;
    const light=ui.active;
    const flip=api.level>=2?smooth((fold-.34)/1.15):1;
    const reveal=api.reduced?1:flip;
    for(let i=0;i<count;++i){
      const x=xs[i],cap=top(target[i]),height=base[i]+laid[i];
      const bad=ui.wrong[i],ok=ui.locks[i],wrongHigh=bad&&height>target[i];
      if(light===i)api.glow(x,ground-100,182,'#ffd667',.36);
      spar(c,x-26,ground,x-26,589,21);spar(c,x+26,ground,x+26,589,21);
      rect(c,x,ground+12,100,24,6,vertical(c,ground+12,24,gold),ink,3);
      rect(c,x,ground+14,58,17,4,'#282039',ink,2);
      for(const side of [-1,1])rivet(c,x+side*39,ground+12,5);
      if(i===0)star(c,x,ground+14,14);
      else gemstone(c,x,ground+13,11,ok?'#89ff78':light===i?'#fbda47':'#79e5fa');
      if(reveal>=.999||api.level===4&&i<2){
        c.save();
        for(let j=height;j<target[i];j++){
          const y=top(j+.5);
          rect(c,x,y,unit-4,unit-5,8,bad?'#64141795':'#031f36a1');
          c.setLineDash([8,6]);
          rect(c,x,y,unit-4,unit-5,8,null,bad?'#ff9475':'#b0fdf7',bad?4:2.5);
          c.setLineDash([]);
        }
        c.restore();
      }
      for(let j=0;j<height;j++) {
        const y=top(j+.5);
        const recoil=bounce>0&&i===index&&j===height-1?6*Math.sin(bounce/.18*Math.PI):0;
        course(c,api,x,y-recoil,unit,j<base[i]);
        if(bad&&j>=target[i])rect(c,x,y,unit-3,unit-3,6,'#ef462955','#ff805d',4);
      }
      const folded=api.level===4&&i<2?1:reveal;
      const dest=mix(1420-x,x,folded);
      const settle=joined?(mode==='join'?smooth((age-i*.12)/.31):1):0;
      if(ok&&joined&&settle<1)api.glow(x,cap,82,'#e1ff80',Math.sin(settle*Math.PI));
      c.save();
      c.globalAlpha=folded===1?1:.85;
      bridgePlate(c,dest,cap-29*Math.sin(Math.PI*folded),pitch*(.6+.4*Math.abs(folded*2-1)),
        settle>.5,bad,wrongHigh);
      c.restore();
      if(bad&&height!==target[i]){
        const a=top(height),u=x+44;
        const color='#ff9c6a';
        line(c,u,a,u,cap,ink,8);line(c,u,a,u,cap,color,4);
        for(const y of [a,cap])line(c,u-6,y,u+6,y,color,4);
      }
      if(joined&&i>0&&target[i]!==target[i-1]){
        const edge=x-pitch/2;
        spar(c,edge,cap-7,edge,top(target[i-1])-7,11,true);
        rivet(c,edge,cap-7);rivet(c,edge,top(target[i-1])-7);
      }
    }
    if(reveal<1||api.level===4){
      const hinge=710;
      c.save();c.setLineDash([4,8]);
      line(c,hinge,194,hinge,ground-4,'#f9d783',2);c.restore();
      rivet(c,hinge,192,9);
    }
  }
  function actors(c,t){
    const leftY=top(target[0])-18,rightY=top(target.at(-1))-18;
    if(mine){
      if(mode==='won'&&!mine.path)mine.paintDoor(c,age);
      mine.walk(c,t);return;
    }
    if(api.party){
      for(let i=0;i<2*api.party.count;i++){
        const player=i>>1,fox=i%2===0;
        const u=clamp((winTime-i*.17)/(3-i*.17));
        const x=mix(338-i*71,1164-i*75,u);
        let y=leftY;
        for(let j=1;j<count;j++){
          const edge=xs[j]-pitch/2;
          if(x>=edge+49)y=top(target[j])-18;
          else if(x>edge-49){
            const f=(x-edge+49)/98,step=top(target[j])-top(target[j-1]);
            if(step!==0)y+=step*smooth(f)-Math.sin(Math.PI*f)*(Math.abs(step)*.45+22);
          }
        }
        api.party.draw(c,{player,fox,x,y:y+(fox?7:0),h:fox?51:89,dir:1,moving:u>0&&u<1,time:t+i*.11});
      }
      return;
    }
    const x=mix(321,1047,clamp(winTime/3));
    let y=leftY;
    for(let i=1;i<count;i++){
      const edge=xs[i]-pitch/2;
      if(x>=edge+49)y=top(target[i])-18;
      else if(x>edge-49){
        const f=(x-edge+49)/98;
        const step=top(target[i])-top(target[i-1]);
        if(step!==0)y+=step*smooth(f)-Math.sin(Math.PI*f)*(Math.abs(step)*.45+28);
      }
    }
    if(ui.won&&!api.reduced)y-=Math.sin(clamp(age/.49)*Math.PI)*32;
    api.glow(x,y-72,119,'#ffae46',.21);
    api.hero(x,y,145,ui.won?-1:1,mode==='cross');
    api.fox(1161,rightY,96,-1);
  }
  function draw(c,t,dt){
    c.save();c.lineJoin='round';c.lineCap='round';
    update(dt);
    const leftY=top(target[0])-18,rightY=top(target.at(-1))-18;
    if(mine)ledges(c,api,t);else{
    api.sprite('support',92,leftY-89,369,221);
    api.sprite('arch',1227,rightY-96,395,223);
    shelf(c,api,470,leftY,true);shelf(c,api,950,rightY,false);
    api.sprite('mushroom',172,leftY-27,155,73);
    api.sprite('crystal',43,leftY-35,212,105);
    }
    lantern(c,api,987,0,t);
    construction(c,t);
    actors(c,t);
    if(!mine)curtains(c,api,t);machine(c,t);
    rig.draw(c,t,dt);
    c.restore();
  }
  return {...rig.input,skipTask(){
    if(!mine||ui.won||['exit','join','cross'].includes(mode))return;
    mine.reset();shortcut=true;ui.busy=true;ui.active=-1;ui.spent=0;index=-1;fold=3;phase=0;
    for(let i=0;i<count;i++){
     ui.row[i]=laid[i]=target[i]-base[i];ui.wrong[i]=false;ui.missing[i]=0;ui.locks[i]=true;
    }
    stage('join');
   },down(x,y){
    if(mine&&!ui.busy&&mode!=='gone'&&mine.steer(x,y,ui.won)){
      if(mine.path)api.sound('tap');
      return true;
    }
    return rig.input.down(x,y);
   },draw,debug:()=>({mode:mine?.path||mode,foot:mine?.xFoot,head,index,age,row:[...ui.row],laid:[...laid],base:[...base],target:[...target],
    stock:available(),locks:[...ui.locks],active:ui.active,wrong:[...ui.wrong],won:ui.won})};
}


// One node per large sleeper. Both the rail drawing and cart pose sample the same curves.
const routes=[
  {x:228,dx:138,y:[369,369,369,285,229,229,229],fork:{2:[417,455]},goal:5,slots:4},
  {x:327,dx:149,y:[367,367,315,273,273,273],fork:{1:[418,453]},goal:4,slots:5},
  {x:194,dx:111,y:[363,363,363,283,223,223,298,357,357],fork:{2:[409,457],5:[163,127]},goal:8,cargo:4,slots:6},
];
function piece(c,x,y,v){
  c.save();
  c.translate(x,y);
  c.textAlign='center';c.textBaseline='middle';c.font='bold 22px Georgia';
  c.lineWidth=3;c.strokeStyle='#111627';c.strokeText(String(v),0,1);
  c.fillStyle='#ffecb6';c.fillText(String(v),0,1);c.restore();
}
function cargoCrystal(c,api,x,y,s=1){
  api.glow(x,y,78*s,'#ed69ff',.62);
  c.save();c.translate(x,y);c.scale(s,s);
  const pts=[[0,-34],[19,-11],[13,16],[0,30],[-17,14],[-20,-10]];
  polygon(c,pts,vertical(c,0,66,['#fff4fc','#ed93ff','#a32adb','#563fdb']),'#592667',4);
  polygon(c,[[-1,-33],[3,-7],[-2,27],[-14,-9]],'#ffe0ffbb');
  polygon(c,[[19,-10],[3,-7],[0,28]],'#63258bcc');
  polygon(c,pts,null,'#ffe2ff',2);c.restore();
}
function buffer(c,x,y){
  c.save();c.translate(x,y);
  spar(c,-12,1,16,-47,13);
  rect(c,12,-27,22,63,4,vertical(c,-27,63,['#ffeb9e','#ffc644','#ca5520']),ink,3);
  for(const yy of [-7,-26,-45])line(c,5,yy-7,19,yy+1,'#482831',7);
  rivet(c,12,-54,4);c.restore();
}
export function rail(api){
  const level=api.level,route=routes[level];
  const {dx,y,fork,goal,cargo}=route;
  const X=i=>route.x+dx*i;
  const cells=Array.from({length:route.slots},(_,i)=>751+(i-(route.slots-1)/2)*90);
  const rig=consoleStrip(api,cells,[1,2,3,'switch'],false,edit,start);
  const {ui}=rig;
  let mode='program',age=0,clock=0,at=0,branch=null,done=0,orders=[],order=0,loaded=false;
  let problem='',switched={},toggleFrom=0,arrival=0;
  let path=[],spun=0,demo=9;
  const quantity=()=>ui.row[ui.active];
  const top=(j,k)=>k===null||j<=k?y[j]:fork[k][j-k-1];
  function edge(i,k,f) {
    const dy=top(i+1,k)-top(i,k);
    return {x:X(i+f),y:top(i,k)+dy*smooth(f),rot:Math.atan2(dy*6*f*(1-f),dx)};
  }
  function stage(next){mode=next;age=0;}
  function reset(){
    at=0;branch=null;loaded=false;done=0;switched={};problem='';path=[];spun=0;arrival=0;
  }
  function edit(){
    if(mode==='error'){reset();ui.wrong=[];stage('program');}
  }
  function start(){
    reset();api.sound('switch');
    orders=ui.row.map((n,i)=>n===null?-1:i).filter(i=>i>=0);
    order=0;
    stage(level===1&&clock<2.8?'align':'start');
  }
  function fail(why){
    problem=why;const j=ui.active;
    if(j>=0){
      ui.wrong[j]=true;
      if(why!=='short'||!ui.row.includes(null))ui.focus=j;
    }
    ui.busy=false;ui.active=-1;stage('error');
    api.fail(X(at),top(at,branch)-40);
    api.burst(X(at)+30,top(at,branch),'#ff7848',15);
  }
  function advance(){
    if(branch===null&&fork[at]&&!switched[at])branch=at;
    if(top(at+1,branch)==null){fail('buffer');return;}
    stage('move');
  }
  function afterStep(){
    if(branch!==null&&top(at+1,branch)==null){fail('buffer');return;}
    if(done<quantity())advance();else stage('rest');
  }
  function read(){
    if(order===orders.length){
      if(at===goal&&branch===null&&(cargo===undefined||loaded)){
        ui.active=-1;stage('arrive');api.sound('bell');
        api.burst(X(goal),y[goal]-50,'#83fff2',37);
      }else fail(branch!==null?'siding':at<goal?'short':'over');
      return;
    }
    ui.active=orders[order++];done=0;ui.spent=0;
    if(quantity()==='switch'){
      toggleFrom=switched[at]?1:0;stage('turn');
    }else advance();
  }
  function update(dt){
    age+=dt;clock+=dt;
    switch(mode){
      case 'align':if(clock>=2.8)stage('start');break;
      case 'start':if(age>.14)read();break;
      case 'move':
        if(age>=.48){
          path.push([at,branch]);
          ++at;++done;ui.spent=done;
          spun+=dx/15;
          api.sound('stone');api.burst(X(at),top(at,branch),'#ffd563',5);
          if(at===cargo&&branch===null&&!loaded)stage('catch');
          else afterStep();
        }
        break;
      case 'catch':
        if(age>.44){loaded=true;api.sound('bell');afterStep();}
        break;
      case 'turn':
        ui.spent=smooth(age/.47);
        if(age>.53){
          if(!fork[at]||branch!==null){fail('lever');break;}
          switched[at]=!switched[at];api.sound('switch');api.burst(X(at),y[at]+46,'#ffb74d',10);
          stage('rest');
        }
        break;
      case 'rest':if(age>.20)read();break;
      case 'arrive':
        arrival=smooth(age/1.26);
        if(age>1.41){
          ui.busy=false;ui.won=true;
          stage('won');api.win(X(goal),y[goal]-66-(level===2?140:0));
        }
        break;
    }
  }
  function change(j){
    if(mode==='turn'&&at===j&&branch===null)return mix(toggleFrom,1-toggleFrom,smooth(age/.47));
    return switched[j]?1:0;
  }
  function span(c,i,k){
    const from=edge(i,k,0),to=edge(i,k,1);
    const passed=path.some(([j,b])=>j===i&&b===k);
    const segment=(dy,w,color,f=1)=>{
      const p=Array.from({length:17},(_,j)=>{
        const pos=edge(i,k,f*j/16);return [pos.x,pos.y+dy];
      });
      polygon(c,p,null,color,w);
    };
    if(i%2===0&&k===null){
      for(const off of [-12,12])spar(c,from.x+off,from.y+18,from.x+off,620,15);
      spar(c,from.x,from.y+151,to.x,to.y+22,16);
    }
    segment(20,19,'#191327');segment(18,13,'#854b31');segment(13,3,'#e69850');
    segment(4,16,'#111424');segment(4,11,'#62718c');segment(0,4,'#e5f6fd');
    if(fork[i])segment(4,9,'#354159',.68);
    if(passed)segment(1,4,k!==null&&problem?'#ff8b67':'#80ffe3');
    if(mode==='move'&&at===i&&branch===k)segment(0,6,'#fff093',smooth(age/.48));
  }
  function tongue(c,i,t){
    const k=change(i);
    const point=f=>{
      const a=edge(i,i,f),b=edge(i,null,f);
      return [a.x,mix(a.y,b.y,k)+1];
    };
    const p=Array.from({length:19},(_,j)=>point(.79*j/18));
    polygon(c,p,null,'#3f210f',15);
    polygon(c,p,null,'#db7c21',11);
    polygon(c,p,null,'#ffec8b',6);
    const [x,v]=point(api.reduced?.72:.19+.57*((t*1.12)%1));
    api.glow(x,v,32,'#ffbb36',.67);
    disc(c,x,v,4,'#ffffe8');
    rivet(c,...p.at(-1),5);
  }
  function sleeper(c,i,k){
    const x=X(i),v=top(i,k),forkHere=fork[i]&&k===null;
    const current=i===at&&branch===k&&mode!=='move';
    const trail=path.some(([j,b])=>j===i&&(b===k||b===i&&k===null));
    const tint=current&&problem?'#ff8b6a':current?'#fff897':trail?'#75f9e3':'#b8daff';
    rect(c,x,v+13,42,45,7,vertical(c,v+13,45,gold),ink,3);
    rect(c,x,v+14,31,34,5,'#13263c','#65341d',2);
    if(level===1&&k===null)piece(c,x,v+14,i+3);
    else if(i===0)star(c,x,v+14,14);
    else gemstone(c,x,v+14,12,tint);
    if(forkHere){
      spar(c,x,v+35,x,v+98,29,true);
      disc(c,x,v+75,39,vertical(c,v+75,78,gold),ink,3);
      disc(c,x,v+75,33,'#452327',ink,2);
      lever(c,x,v+91,change(i),1.26,!!switched[i]);
    }
    if(current)api.glow(x,v+12,57,tint,.31);
  }
  function corridor(c,t){
    const foot=y[goal],target=X(goal);
    shelf(c,api,route.x+16,y[0],true);
    if(level===0){
      api.sprite('arch',target,foot-105,391,247);
      shelf(c,api,target-85,foot,false);
      api.fox(1209,foot,87,-1);
      lantern(c,api,1116,12,t);
    }else if(level===1){
      shelf(c,api,X(5)-28,foot,false);
      api.fox(1211,foot,85,-1);
    }else{
      const bottom=foot-141*arrival;
      for(const a of [-64,64]){
        line(c,target+a,-2,target+a,bottom-168,ink,9);
        line(c,target+a,-2,target+a,bottom-168,'#bf8751',4);
        api.sprite('cog',target+a,43,69,69,arrival*3);
      }
      api.sprite('cage',target,bottom-86,188,234);
      shelf(c,api,target+84,foot-141,false);
      api.fox(1214,foot-141,77,-1);
      const cx=X(cargo);
      line(c,cx,0,cx,54,'#2c1c23',9);line(c,cx,0,cx,54,'#f3bf80',3);
      api.sprite('cog',cx,49,61,61,loaded?1:0);
      if(!loaded){
        const fall=mode==='catch'?clamp(age/.44)**2:0;
        const cy=mix(105,y[cargo]-77,fall);
        c.save();c.setLineDash([5,6]);
        line(c,cx,cy+31,cx,y[cargo]-3,'#f6b6ff',3);c.restore();
        api.glow(cx,y[cargo],49,'#dd61ff',.4);
        cargoCrystal(c,api,cx,cy);
      }
    }
    lantern(c,api,99,15,t);
    api.hero(level===2?74:109,y[0],level===2?120:138,1,false);
    for(let i=0;i<y.length-1;i++)span(c,i,null);
    for(const id of Object.keys(fork)){
      const j=Number(id);
      for(let d=0;d<fork[j].length;d++)span(c,j+d,j);
      tongue(c,j,t);
      for(let d=1;d<=fork[j].length;d++)sleeper(c,j+d,j);
      if(!(level===2&&j===5&&arrival>.36))buffer(c,X(j+fork[j].length)+39,fork[j].at(-1));
    }
    for(let i=0;i<y.length;i++)sleeper(c,i,null);
    if(level!==2)buffer(c,X(y.length-1)+51,y.at(-1));
    // Bright inset docking brackets stay in the world even after an unsuccessful run.
    const destY=foot-(level===2?141*arrival:0);
    const accent=ui.won?'#92ff7f':'#ffce54';
    api.glow(target,destY-41,130,accent,.25+.07*Math.sin(t*3));
    for(const a of [-1,1]){
      const x=target+a*64;
      polygon(c,[[x-a*15,destY-55],[x,destY-55],[x,destY+7],[x-a*13,destY+7]],null,ink,12);
      polygon(c,[[x-a*15,destY-55],[x,destY-55],[x,destY+7],[x-a*13,destY+7]],null,accent,7);
    }
    if(level===1)counterweight(c);
    if(level===0&&arrival>0){
      for(let i=0;i<5;i++){
        const f=smooth((arrival-i*.13)/.3);
        if(f)api.glow(target-96+i*48,foot-169+Math.abs(i-2)*12,72,'#ffcf55',f*.65);
      }
    }
  }
  function counterweight(c){
    const start=X(-1),end=X(5);
    spar(c,start-40,73,end+40,73,23,true);
    for(let i=-1;i<=5;i++){
      const x=X(i);
      if(i===-1||i===5)spar(c,x,-16,x,73,22);
      disc(c,x,73,18,vertical(c,73,37,gold),ink,2);
      disc(c,x,73,14,'#27354a');piece(c,x,73,i+3);
    }
    const a=clamp((clock-.18)/.77),b=clamp((clock-1.25)/1.2);
    const pos=-1+2*smooth(a)+3*smooth(b),x=X(pos);
    for(const i of [0,1,2,3,4]){
      const xx=X(i-.5);
      disc(c,xx,73,7,i<=pos?'#72ffde':'#192e42',ink,2);
    }
    const hy=163+13*arrival;
    line(c,x,92,x,hy-8,ink,9);line(c,x,92,x,hy-8,'#dda35c',4);
    api.sprite('cog',x,118,48,48,pos*2);
    c.beginPath();c.arc(x,hy,14,-Math.PI/2,Math.PI*.98);paint(c,null,ink,14);paint(c,null,'#ffe6a3',8);
    if(pos===4){
      c.save();c.setLineDash([6,8]);line(c,x,hy+20,x,y[goal]-4,'#ffeb9c',3);c.restore();
    }
  }
  function cart(c,t){
    const f=mode==='move'?smooth(age/.48):0;
    const pos=mode==='move'?edge(at,branch,f):{x:X(at),y:top(at,branch),rot:0};
    let {x,y:v,rot}=pos;
    if(level===2)v-=141*arrival;
    if(mode==='error'&&!api.reduced)x+=Math.sin(age*39)*Math.max(0,8-14*age);
    c.save();c.translate(x,v);c.rotate(rot);
    api.glow(0,-29,95,'#ffd473',.27);
    if(loaded)cargoCrystal(c,api,0,-76,.87);
    if(level===1){
      line(c,0,-61,0,-86,ink,12);line(c,0,-61,0,-86,'#fac264',7);
      disc(c,0,-86,13,null,ink,11);disc(c,0,-86,13,null,'#ffcb71',6);
    }
    api.sprite('cart',0,-38,112,83);
    for(const a of [-1,1]){
      const wheel=a*25.6;
      c.save();c.translate(wheel,-16);c.rotate(spun+f*dx/15);
      disc(c,0,0,10,'#573822','#d9903c',2);
      for(const j of [0,1,2])line(c,0,0,Math.sin(j*tau/3)*8,Math.cos(j*tau/3)*8,'#f4bd6f',2);
      rivet(c,0,0,4);c.restore();
    }
    if(level===0&&arrival>0){
      api.glow(0,-43,123,'#89ffb3',arrival*.5);
      tick(c,0,-46,1.3);
    }
    c.restore();
    if(mode==='turn'||problem==='lever'){
      const h=v-133;
      disc(c,x,h,35,vertical(c,h,70,gold),ink,3);
      disc(c,x,h,30,problem?'#63303b':'#40242e');
      lever(c,x,h+15,ui.spent,1.12,false);
      if(problem){
        line(c,x-23,h-23,x+23,h+23,ink,11);line(c,x-23,h-23,x+23,h+23,'#ff6547',6);
      }
    }
    if(problem){
      const size=21+3*Math.sin(t*5);
      disc(c,x,v+13,size,null,'#ff8065',4);
      if(problem==='buffer'||problem==='siding')api.glow(x+45,v-30,88,'#f26934',.45);
    }
  }
  // Detached practice track. The example never reads, inserts or executes a player stone.
  function practice(c){
    if(demo>=4.5)return;
    c.save();
    c.globalAlpha=clamp(demo*5)*clamp((4.5-demo)*4);
    c.translate(360,level===1?98:22);
    rect(c,274,94,550,182,19,vertical(c,94,182,gold),ink,4);
    rect(c,274,94,536,168,15,vertical(c,94,168,resin),ink,3);
    const f=smooth((demo-.67)/1.07),k=smooth((demo-2.61)/.67);
    const x=70+114*f;
    spar(c,40,95,184,95,12,true);
    for(const dy of [-40,40])spar(c,184,95,303,95+dy,11,true);
    spar(c,184,95,279,mix(127,63,k),12);
    line(c,184,91,279,mix(123,59,k),'#ffed8b',6);
    for(const u of [70,184])rivet(c,u,96,10);
    disc(c,184,138,29,'#673723','#fce098',3);
    lever(c,184,150,k,1.04,k>.5);
    api.sprite('cart',x,65,84,61);
    if(f===1)api.glow(184,95,54,'#ffe783',.55);
    stone(c,378,87,1,demo<2.1,f===1?1:0);
    stone(c,480,87,'switch',demo>=2.1,k);
    if(demo<3.6)hand(c,378+102*smooth((demo-1.95)/.53),105,.5+.5*Math.sin(demo*8));
    c.restore();
  }
  function draw(c,t,dt){
    c.save();c.lineJoin='round';c.lineCap='round';update(dt);demo+=dt;
    corridor(c,t);cart(c,t);curtains(c,api,t);rig.draw(c,t,dt);practice(c);c.restore();
  }
  return {...rig.input,draw,
    down(x,y){demo=9;return rig.input.down(x,y);},
    hint(){if(!ui.busy&&!ui.won)demo=0;},
    debug:()=>({mode,row:[...ui.row],at,branch,loaded,active:ui.active,problem,
    switches:{...switched},won:ui.won})};
}
