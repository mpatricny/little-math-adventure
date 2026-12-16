import {march} from './dvojice/dilny.js';
// Kamenná váha T03. Independent author demo, sharing the look of the A crane.
export const notes = [
  'Srovnej náklad zdviže podle plánu s tečkami. Každá tečka znamená jednu kostku nad tímto políčkem. Přetáhni vršek sloupu na nové místo nebo na obě místa ťukni. Zelené kolo spustí jeřáb. Modré kolo ukáže pohled shora.',
  'Spočítej i kostky schované za ostatními. Doplněním čísel na místa s přerušovaným okrajem zapiš výšky sloupů. Zeleným kolem zkontroluj plán. Pak jedním přesunem připrav novou stavbu.',
  'Sleduj řadu plánků. Jedna šipka znamená právě jednu přenesenou kostku. Každý přesun potvrď zeleným kolem. Zahnutá šipka vrátí poslední tah.',
  'Prostřední plán chybí. Najdi dva přesuny, které povedou k poslednímu plánku. Mezi nimi se zaznamená tvoje vlastní mezistavba. Správných cest je víc.',
  'Závaží drží lávku nad propastí. Předák potřebuje přemístit stejných čtrnáct kostek tak, aby dosedly přesně pod podpěry. Vymysli mezikrok k předepsanému plánu a pak stavbu dokonči. Jedna šipka přenese jedinou kostku. Při přesunu sleduj, který sloupec o tečku přijde a který ji získá.',
];

// A row is listed back to front. The indeterminate cards are deliberately not
// precomputed. Every physical move consumes one arrow, even at a blank card.
const loads = [
  { plans: [[2,3,1, 0,1,2], [2,2,1, 1,1,2]], model:true },
  { plans: [[3,4,3, 2,0,1], [3,4,2, 2,1,1]], numbers:true, blanks:[1,2,3,5] },
  { plans: [[0,0,0, 1,2,2], [0,0,0, 0,3,2], [0,1,0, 0,3,1], [0,1,0, 1,2,1]] },
  { plans: [[0,2,1, 1,2,1], null, [1,1,1, 2,1,1]] },
  { plans: [[2,3,2,4, 0,2,1,0], null, [1,3,3,3, 1,2,1,0], [1,2,3,3, 1,2,1,1]], numbers:true },
];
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
export function hand(c,x,y,p){
  c.save();c.translate(x,y);c.rotate(-.43);c.scale(1-p*.09,1-p*.09);
  disc(c,0,0,17+p*6,'#ffec8939','#fff1a7',3);
  c.beginPath();c.moveTo(-6,30);c.lineTo(-6,0);c.bezierCurveTo(-6,-9,7,-9,7,0);
  c.lineTo(7,19);c.bezierCurveTo(8,12,18,14,18,21);c.bezierCurveTo(21,15,29,18,29,24);
  c.bezierCurveTo(33,19,40,24,39,32);c.lineTo(35,51);c.lineTo(28,57);
  c.lineTo(1,57);c.lineTo(-20,33);c.bezierCurveTo(-27,23,-16,18,-6,30);
  paint(c,vertical(c,24,60,['#fffef1','#ffdc99','#e28b52']),'#3a1c23',3);
  rect(c,14,59,39,14,4,vertical(c,59,14,gold),ink,2);c.restore();
}

function frame(c,x,y,w,h,edge=gold) {
  rect(c,x,y+5,w,h,16,'#3b2220',ink,5);
  rect(c,x,y,w,h,16,vertical(c,y,h,edge),ink,2.4);
  rect(c,x,y,w-12,h-12,13,vertical(c,y,h,resin),'#633522',2.2);
  rect(c,x,y,w-22,h-22,9,'#04162a73','#71dee440',1.8);
}
function label(c,x,y,n,size,color='#ffefa6') {
  c.save();
  c.font='bold '+size+'px Georgia';
  c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=Math.max(2,size*.12);c.strokeStyle='#11233b';c.fillStyle=color;
  c.strokeText(String(n),x,y+1);c.fillText(String(n),x,y+1);c.restore();
}
function dots(c,x,y,value,unit) {
  const pos=[[],[[0,0]],[[-1,1],[1,-1]],[[-1,1],[0,0],[1,-1]],[[-1,1],[1,1],[-1,-1],[1,-1]]];
  const d=unit*.217,r=unit*.129;
  for (const [a,b] of pos[value]) {
    const u=x+a*d,v=y+b*d;
    disc(c,u,v+.7,r+1.6,'#081729');
    disc(c,u,v,r,vertical(c,v,2*r,['#fffef1','#ffefae','#fca731']));
    disc(c,u-r*.23,v-r*.36,Math.max(1,r*.48),'#fffce7');
  }
}
function numberStone(c,x,y,n,active) {
  c.save();c.translate(x,y);
  rect(c,0,4,77,76,15,'#452d27',ink,4);
  rect(c,0,0,77,76,15,vertical(c,0,76,gold),active?'#fffddb':ink,active?3:2);
  rect(c,0,0,68,67,13,vertical(c,0,67,active?['#fff7ad','#e79227','#a94615']:
    ['#9bdddd','#32818f','#174b61']),'#41261f',2);
  rect(c,0,0,58,57,9,vertical(c,0,57,active?['#b05318','#80331c']:
    ['#1b5369','#123344','#0d2236']),'#eaffff54');
  label(c,0,-1,n,43);c.restore();
}

// Orthographic projection. Camera tilt changes both the three visible faces
// and their pointer polygons continuously, keeping the near edge at the bottom.
function camera(x,y,yaw,tilt) {
  const u=Math.cos(yaw),v=Math.sin(yaw),a=Math.sin(tilt),b=Math.cos(tilt);
  return (i,j,h=0)=>[x+i*u-j*v,y+(i*v+j*u)*a-h*b];
}
function plane(p,u,v,z,w,d) {
  return [p(u-w/2,v-d/2,z),p(u+w/2,v-d/2,z),p(u+w/2,v+d/2,z),p(u-w/2,v+d/2,z)];
}
// Draw a real material sample on each plane. The masonry is a cropped section
// of the original stone, never a stretched picture of a prepainted cube.
function face(c,art,[a,b,d,e],tint,edge,turn=0) {
  const size=120,ax=(b[0]-a[0])/size,ay=(b[1]-a[1])/size;
  const bx=(e[0]-a[0])/size,by=(e[1]-a[1])/size;
  if (Math.abs(ax*by-ay*bx)<.001) return;
  c.save();c.transform(ax,ay,bx,by,a[0],a[1]);
  c.save();c.translate(60,60);c.rotate(turn*tau/4);
  c.drawImage(art.block,38,44,230,230,-60,-60,size,size);
  c.restore();
  c.fillStyle=vertical(c,60,size,tint);c.fillRect(0,0,size,size);
  rect(c,60,60,114,114,8,null,edge,3.8);
  line(c,9,4,106,4,'#ffecbb9b',2.7);line(c,7,111,113,111,'#12162e98',3.8);
  c.restore();polygon(c,[a,b,d,e,a],null,'#101524',2.4);
}
function box(c,art,p,u,v,z,w,variant=0,highlight) {
  const a=plane(p,u,v,z,w,w),b=plane(p,u,v,z-w,w,w);
  const right=[a[1],a[2],b[2],b[1]],front=[a[3],a[2],b[2],b[3]];
  face(c,art,right,['#31578a47','#101e4caa'],'#6b8193',variant+1);
  face(c,art,front,['#f5bb6138','#68363638'],'#deb47e',variant);
  face(c,art,a,['#ffeaaa9d','#ffc95a6d'],'#fff2ba',variant+2);
  if(highlight){
    const path=[a[0],a[1],b[1],b[2],b[3],a[3],a[0]];
    polygon(c,path,highlight+'37',highlight,4);
    polygon(c,[a[3],a[2],a[1]],null,highlight,3);
  }
  return [a[0],a[1],b[1],b[2],b[3],a[3]];
}
function cubeIcon(c,art,x,y,size) {
  box(c,art,camera(x,y+size*.4,.53,.49),0,0,size,size);
}
function arrow(c,x,y,w,col) {
  const path=[[x-w/2,y-5],[x+w/2-16,y-5],[x+w/2-16,y-14],[x+w/2+1,y],
    [x+w/2-16,y+14],[x+w/2-16,y+5],[x-w/2,y+5]];
  polygon(c,path,vertical(c,y,25,['#fffce6',col,col]),ink,3);
}
export function backArrow(c,x,v,live) {
  c.beginPath();c.arc(x,v+2,15,-Math.PI*.78,Math.PI*.66);
  paint(c,null,'#212139',10);paint(c,null,live?'#ffefab':'#b8c5d5',6);
  polygon(c,[[x-22,v-2],[x-17,v-19],[x-4,v-4]],live?'#ffefab':'#b8c5d5','#212139',1.5);
}
// Distance to an actual projected polygon, including side walls. Frontmost
// faces own interior hits. In a gap, snap to the single nearest legal face.
function distance(poly,x,y) {
  let inside=false,best=Infinity;
  for(let i=0;i<poly.length;i++) {
    const [a,b]=poly[i],[u,v]=poly[(i+1)%poly.length];
    if((b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))inside=!inside;
    const dx=u-a,dy=v-b;
    const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1));
    best=Math.min(best,Math.hypot(x-a-dx*t,y-b-dy*t));
  }
  return inside?0:best;
}

export function bridgeCrane(c,api,{tipX,tipY,lift=0,grip=0,unit=83,carry=false,trial}){
    // Counterbalanced jib on the old upper girder. The carriage wheels follow
    // horizontal travel. The winch follows cable payout and jaw angle.
    spar(c,90,28,1190,28,23);
    spar(c,90,17,1190,17,9,true);
    for(let i=0;i<11;i++){
      const x=104+i*107;
      rect(c,x,27,17,30,3,vertical(c,27,30,gold),ink,2);
      rivet(c,x,27,4);
    }
    for(const x of [105,330,950,1174]){
      spar(c,x,-16,x,29,14,true);rivet(c,x,31,5);
    }
    const ax=mix(tipX,865,lift),px=ax-90,py=50;
    rect(c,px,31,100,45,9,vertical(c,31,47,gold),ink,3);
    for(const s of [-1,1])api.sprite('cog',px+33*s,22,39,39,px/26);
    const ay=39+grip*5,barY=tipY-unit*.46;
    spar(c,px-66,py+6,ax,ay,20);
    spar(c,px-29,py-26,ax-2,ay,9,true);spar(c,px-29,py-26,px-56,py,10,true);
    rect(c,px-54,py+6,31,49,6,vertical(c,py,45,steel),ink,3);
    rivet(c,px-54,py+7,7);
    api.sprite('cog',px,py,78,78,px/61);
    for(const offset of [-10,10]){
      line(c,ax+offset,ay,ax+offset,barY,'#25161e',7);
      line(c,ax+offset,ay,ax+offset,barY,'#f2c674',3);
      for(let k=barY-5;k>=ay;k-=11)line(c,ax+offset-2,k,ax+offset+2,k-3,'#6d391e',1.8);
    }
    api.sprite('cog',ax,ay,42,42,tipY/18);
    if(carry)box(c,api.art,camera(ax,tipY,.37,.718),0,0,0,unit,trial.texture);
    rect(c,ax,barY,unit*.97,17,5,vertical(c,barY,18,gold),ink,3);
    for(const side of [-1,1]){
      const joint=ax+side*unit*.37;
      const elbow=ax+side*(unit*.653+15*(1-grip));
      const reach=tipY+grip*unit*.38;
      const end=elbow-side*4*grip;
      spar(c,joint,barY,elbow,tipY-9,11,true);
      spar(c,elbow,tipY-9,end,reach+5,11,true);
      spar(c,end,reach+5,end-side*12,reach+7,9,true);
      rivet(c,joint,barY,5);rivet(c,elbow,tipY-9,5);
    }
    gemstone(c,ax,barY,10,carry?'#fff16e':'#55e7ff');
  }
export function cubes(api, workshop=null) {
  const {plans,blanks=[],numbers=false,model=false}=workshop??loads[api.level];
  const board=[...plans[0]],cols=board.length/2,peak=workshop?.peak??Math.max(...plans.filter(Boolean).flat(),3);
  const surfacesByStack=board.map((n,i)=>Array.from({length:n},(_,j)=>(i+j+1)%4));
  const unit=peak===4?68:83,step=unit+25;
  const handout=board.map((h,i)=>blanks.includes(i)?null:h);
  const history=[];
  const controls=workshop?.controls??{view:{x:77,y:630,r:48},undo:{x:191,y:630,r:48},play:{x:1185,y:630,r:62}};
  const onward={x:1054,y:344,r:49};
  const tokens=[326,421,516,611];
  const deckY=workshop?.cards.y??630,cardX=876,editPitch=68;
  const cell=(i,n)=>[(i%cols-(cols-1)/2)*n,(Math.floor(i/cols)-.5)*n];
  const slot=i=>{const [u,v]=cell(i,editPitch);return [cardX+u,deckY+v];};
  const stamps=board.map((_,i)=>cell(i,step));
  const order=board.map((_,i)=>i).sort((a,b)=>{
    const [x,y]=stamps[a],[u,v]=stamps[b];return y-v+.37*(x-u);
  });
  const launched=()=>history.length;
  const ready=()=>survey?!handout.includes(null):from!==null&&to!==null;
  const question=()=>plans[launched()+1];
  const canBack=()=>survey?entries.length>0:from!==null||history.length>0;
  let survey=blanks.length>0,entries=[],focus=null,badCells=[];
  let from=null,to=null,held=null,mistake=false,mode='idle',age=0;
  let turn=0,overhead=false,trial=null,lift=0,bridge=0,walk=0,won=false,leaving=false;
  let demo=api.level<2&&!api.reduced?-.55:20,flash=0,alert=-1,viewCue=20;
  let tipX=774,tipY=116,grip=0,carry=false,view;
  let surfaces=[],miss=null;
  function cameraState(){
    const t=smooth(turn),pitch=mix(step,142,t),size=mix(unit,111,t);
    const p=camera(640,mix(412,344,t)-lift*43,mix(.37,0,t),mix(.718,Math.PI/2,t));
    const top=(i,h=board[i])=>p(...cell(i,pitch),h*size);
    return {p,pitch,size,top};
  }
  function stage(next){mode=next;age=0;}
  function explain(){if(mode==='idle'&&!won){held=null;demo=0;viewCue=20;}}
  function reject(i){
    alert=i;flash=.8;api.sound('error');
  }
  function propose(a,b){
    if(!board[a]||board[a]<=(workshop?.bases?.[a]??0)){reject(a);return;}
    if(a===b){from=to=null;api.sound('tap');return;}
    from=a;to=null;
    if(board[b]>=peak){reject(b);return;}
    to=b;demo=api.reduced?20:-.65;api.sound('switch');
  }
  function record(i,n){
    entries.push([i,handout[i]]);
    handout[i]=n;focus=null;badCells=badCells.filter(j=>j!==i);api.sound('tap');
  }
  function back(){
    miss=null;
    if(!canBack())return;
    if(survey){const [i,n]=entries.pop();handout[i]=n;focus=i;badCells=[];api.sound('tap');}
    else if(from!==null){from=to=null;api.sound('tap');}
    else {
      const last=history.at(-1);
      start(last.b,last.a,true);
    }
  }
  function play(){
    if(!ready()){explain();return;}
    if(survey){
      badCells=blanks.filter(i=>handout[i]!==board[i]);
      if(badCells.length){focus=badCells[0];api.fail(...slot(focus));return;}
      api.sound('bell');api.burst(cardX,deckY,'#8effc0',20);
      survey=false;focus=null;demo=api.reduced?20:-.35;return;
    }
    if(workshop){
      miss=workshop.preview(history,from,to);
      if(miss){
        reject(to);api.fail(...view.top(to));demo=0;return;
      }
    }
    start(from,to,false);
  }
  // Each leg starts and ends at physical contact. Since the cube is part of
  // the claw pose between grip and release, there is no separate flight path.
  function start(a,b,undo){
    demo=20;from=to=null;flash=0;
    const floor=cameraStateAtRest();
    const [ax,ay]=floor(...stamps[a],board[a]*unit);
    const [bx,by]=floor(...stamps[b],(board[b]+1)*unit);
    const clearance=(Math.max(...board.map((n,i)=>n-Number(a===i)))+1.10)*unit;
    const highA=floor(...stamps[a],clearance)[1],highB=floor(...stamps[b],clearance)[1];
    trial={a,b,undo,ax,ay,bx,by,highA,highB,home:tipX,homeY:tipY};
    stage(turn>0?'align':'travel');api.sound('switch');
  }
  function cameraStateAtRest(){return camera(640,412,.37,.718);}
  function finish(){
    const {a,b,undo}=trial;
    trial=null;
    if(undo){
      history.pop();mistake=false;stage('idle');return;
    }
    const target=question();
    history.push({a,b,result:[...board]});
    mistake=workshop?false:!!target&&board.some((n,i)=>n!==target[i]);
    if(mistake){
      stage('idle');api.fail(...cameraStateAtRest()(...stamps[b],board[b]*unit));
      demo=.01;return;
    }
    if(history.length<plans.length-1){
      if(!overhead&&!api.reduced)viewCue=-.65;
      stage('idle');api.sound('bell');return;
    }
    overhead=false;stage('dock');api.sound('bell');api.burst(640,437,'#69ffde',28);
  }
  function update(dt){
    age+=dt;demo+=dt;viewCue+=dt;flash=Math.max(0,flash-dt);
    const look=overhead&&mode==='idle';
    turn=api.reduced?Number(look):clamp(turn+(look?1:-1)*dt*2.7);
    if(trial){
      const {a,b,ax,ay,bx,by,highA,highB,home,homeY}=trial;
      const leg=(duration,x0,y0,x,y,next)=>{
        const k=smooth(age/duration);
        tipX=mix(x0,x,k);tipY=mix(y0,y,k);
        if(k<1)return false;
        stage(next);return true;
      };
      switch(mode){
        case 'align':if(turn===0)stage('travel');break;
        case 'travel':leg(.25+.0007*Math.abs(home-ax),home,homeY,ax,Math.min(116,ay),'reach');break;
        case 'reach':leg(.23+.0008*Math.abs(ay-116),ax,Math.min(116,ay),ax,ay,'clamp');break;
        case 'clamp':
          grip=smooth(age/.20);
          if(grip===1){
            trial.texture=surfacesByStack[a].pop();
            board[a]--;carry=true;stage('hoist');api.sound('hit');
          }
          break;
        case 'hoist':leg(.30+(ay-highA)*.0007,ax,ay,ax,highA,'ferry');break;
        case 'ferry':leg(.32+.001*Math.abs(ax-bx),ax,highA,bx,highB,'place');break;
        case 'place':
          if(leg(.31+(by-highB)*.0008,bx,highB,bx,by,'release')){
            surfacesByStack[b].push(trial.texture);
            board[b]++;carry=false;api.sound('stone');api.burst(bx,by+unit*.55,'#ffcb71',11);
          }
          break;
        case 'release':
          grip=1-smooth(age/.17);
          if(grip===0)stage('retract');
          break;
        case 'retract':
          if(leg(.27+.0006*Math.abs(by-116),bx,by,bx,116,'idle'))finish();
          break;
      }
    } else if(mode==='dock'){
      lift=smooth(age/.54);
      if(lift===1){
        stage('extend');api.sound('switch');
        for(const x of [325,955])api.burst(x,482,'#ffde72',9);
      }
    } else if(mode==='extend'){
      bridge=smooth(age/.55);
      if(bridge===1){
        if(workshop){won=true;stage('won');api.win(955,469);}
        else {stage('cross');api.sound('whoosh');}
      }
    } else if(mode==='cross'){
      walk=clamp(age/2.5);
      if(walk===1){
        stage('won');won=true;api.win(1027,393);
      }
    }
    view=cameraState();
  }
  function boardHit(x,y,snap=0,source=null){
    let best=snap+1e-5,chosen=null;
    for(let i=surfaces.length-1;i>=0;i--){
      const {poly,id}=surfaces[i];
      const d=distance(poly,x,y);
      if(!d)return id;
      if(d<best&&id!==source&&(source==null||board[id]<peak)){
        chosen=id;best=d;
      }
    }
    return chosen;
  }
  function slotAt(x,y,extra=0){
    let dist=Infinity,pick=null;
    for(const id of blanks){
      const [u,v]=slot(id),dx=Math.abs(u-x),dy=Math.abs(v-y);
      const d=Math.hypot(dx,dy);
      if(Math.hypot(Math.max(0,dx-34),Math.max(0,dy-34))<=extra&&d<dist){dist=d;pick=id;}
    }
    return pick;
  }
  function hit(x,y){
    if(won){
      if(api.id!=='bridge'||leaving)return null;
      const arrow=Math.hypot(x-onward.x,y-onward.y)<=onward.r;
      const guard=Math.hypot(x-1119,y-419)<=53;
      return arrow||guard?{kind:'onward'}:null;
    }
    for(const [kind,{x:u,y:v,r}] of Object.entries(controls)){
      if(Math.hypot(u-x,v-y)<r)return {kind};
    }
    if(survey){
      const id=tokens.findIndex(u=>Math.abs(u-x)<43&&Math.abs(y-deckY)<43);
      if(id>=0)return {kind:'number',id:id+1};
      const blank=slotAt(x,y);
      if(blank!==null)return {kind:'blank',id:blank};
    }else if(!mistake&&turn===Number(overhead)){
      const id=boardHit(x,y);
      if(id!==null)return {kind:'stack',id};
    }
    return null;
  }
  function down(x,y){
    if((mode!=='idle'&&!won)||held)return false;
    demo=20;viewCue=20;
    const h=hit(x,y);
    if(!h){if(mistake)demo=0;return false;}
    held={...h,x,y,u:x,v:y,drag:false};return true;
  }
  function move(x,y){
    if(!held)return;
    held.u=x;held.v=y;
    if(Math.hypot(x-held.x,y-held.y)>12)held.drag=true;
  }
  function up(x,y){
    if(!held)return;
    move(x,y);const h=held;held=null;
    const dest=hit(x,y);
    if(h.drag&&h.kind==='stack'&&board[h.id]){
      const b=boardHit(x,y,api.snap??10,h.id);
      if(b!==null&&b!==h.id)propose(h.id,b);
      return;
    }
    if(h.drag&&h.kind==='number'){
      const id=slotAt(x,y,api.snap??10);
      if(id!==null)record(id,h.id);
      return;
    }
    if(h.kind!==dest?.kind||h.id!==dest.id)return;
    activate(h);
  }
  function activate(h){
    if(h.kind==='stack')miss=null;
    switch(h.kind){
      case 'onward':leaving=true;api.sound('tap');api.next();break;
      case 'view':overhead=!overhead;api.sound('switch');break;
      case 'undo':back();break;
      case 'play':play();break;
      case 'blank':focus=h.id;api.sound('tap');break;
      case 'number':{
        const id=focus??blanks.find(i=>handout[i]===null);
        if(id!=null)record(id,h.id);else explain();
        break;
      }
      case 'stack':
        if(from===null||to!==null){
          if(!board[h.id]){reject(h.id);return;}
          from=h.id;to=null;api.sound('tap');
        }else propose(from,h.id);
        break;
    }
  }

  function scenery(c,t){
    // Rails, counterweights and two opposing bridge noses share one sill.
    if(!workshop?.quarry){
      api.sprite('roof',30,19,540,213);
      api.sprite('roof',1254,11,490,196,0,true);
    }
    for(const side of [-1,1]){
      const x=640+side*315;
      for(const delta of [-15,15]){
        spar(c,x+delta,607,x+delta,265,14,true);
        line(c,x+delta-3,275,x+delta-3,539,'#dae9e994',2);
      }
      spar(c,x,265,x,535,13);
      api.sprite('cog',x,269,68,68,lift*side*2);
      for(let i=0;i<4;i++)rivet(c,x,314+i*38,4);
      if(!workshop?.quarry){
        const lampX=x+side*23;
        c.save();c.translate(lampX,27);c.rotate(Math.sin(1.4*t+side)*.047);
        line(c,0,0,0,42,ink,7);line(c,0,0,0,42,'#edc167',2.4);
        api.glow(0,83,121,'#ffc460',.52+.08*Math.sin(t*5));
        api.sprite('lamp',0,78,56,94);c.restore();
        const cx=x+side*231;
        api.sprite('support',cx,364,366,234,0,side>0);
        api.sprite('cliff',x+side*264,515,548,184,0,side>0);
      }
      api.sprite('beam',x+side*117,531,226,122);
      rect(c,x+side*35,480,100,23,4,vertical(c,480,23,gold),ink,2);
      for(const dx of [-31,31])rivet(c,x+side*35+dx,480);
      api.sprite('cog',x+side*24,507,72,72,side*bridge*5);
    }
    api.glow(1167,409,126,'#ac792c',.41);
    if(!workshop?.quarry)api.sprite('ore',1253,414,139,135);
    // The guard dozes until the bridge locks, then notices the approach.
    if(workshop)workshop.prize(1119,469,bridge);
    else {
      const pose=bridge<.45?'bug3':walk<.27?'bug2':walk<.88?'bug0':'bug1';
      api.sprite(pose,1119,419,116,112);
    }
    if(workshop)workshop.shelf();
    else api.sprite('mushroom',91,435,146,69);
  }
  // Both sliding jaws are bolted to the two vertical guides. They lift the
  // load until the bottom pins sit at the bridge sockets, then the deck opens.
  function liftSupports(c,w,d){
    const {p}=view;
    const lock=525-43*lift;
    const base=lock-79;
    rect(c,640,base+92,76,184,6,grad(c,602,0,678,0,steel),ink,4);
    for(const dy of [34,88,117]){
      rect(c,640,base+dy,98,19,4,vertical(c,base+dy,19,gold),ink,3);
      for(const x of [606,674])rivet(c,x,base+dy,4);
    }
    for(const side of [-1,1]){
      const x=640+side*315;
      const [u,v]=p(side*w/2,d*.09,-18);
      // The brace length follows the projected bearing during camera tilt.
      rect(c,x,lock-43,39,100,6,vertical(c,lock-43,100,steel),ink,3);
      for(const y of [lock-86,lock]){
        spar(c,x,y,u,v,26,true);
        const m=mix(x,u,.64),n=mix(y,v,.64);
        spar(c,x,y,m,n,33);
        c.save();c.translate(m,n);c.rotate(Math.atan2(v-y,u-x));
        rect(c,0,0,15,37,3,vertical(c,0,37,gold),ink,2);
        rivet(c,0,0,4);c.restore();
        rect(c,x,y,58,39,7,vertical(c,y,39,gold),ink,3);
        disc(c,x,y,13,'#0e2531',ink,2);
        if(lift===1&&y===lock)gemstone(c,x,y,11,'#8cffb8');
        else rivet(c,x,y,9);
      }
      api.sprite('cog',u,v,59,59,lift*side*3);
    }
  }
  function liftTable(c){
    const {p,pitch,size}=view;
    const w=cols*pitch+20,d=2*pitch+20;
    const faceA=plane(p,0,0,0,w,d),faceB=plane(p,0,0,-37,w,d);
    liftSupports(c,w,d);
    const a=faceA,b=faceB;
    for(const [i,j] of [[1,2],[3,2]]){
      polygon(c,[a[i],a[j],b[j],b[i]],vertical(c,a[j][1],128,['#ffc763','#a7612b','#391e22']),ink,4);
      for(const f of [.15,.74,.96]){
        const mid=k=>[mix(a[k][0],b[k][0],f),mix(a[k][1],b[k][1],f)];
        line(c,...mid(i),...mid(j),f<.5?'#ffcd72':f<.8?'#4a2a27':'#c38939',4);
      }
    }
    polygon(c,a,vertical(c,410,154,['#526777','#293449','#0c192c']),ink,3);
    polygon(c,[...a,a[0]],null,'#ffc26a',5);
    for(const id of order){
      const [u,v]=cell(id,pitch);
      const q=plane(p,u,v,1,pitch-5,pitch-5);
      polygon(c,q,vertical(c,q[0][1]+34,92,['#102438','#0a1a2e','#174057']),'#708e9f',2);
      if(!board[id]){
        c.save();c.setLineDash([9,7]);
        polygon(c,[...plane(p,u,v,2,size,size),p(u-size/2,v-size/2,2)],null,'#a8feff',3);
        c.restore();
      }else {
        polygon(c,plane(p,u+3,v+4,2,size+14,size+14),'#05061892');
      }
    }
    for(const corner of a)rivet(c,...corner,6);
    star(c,...p(-w/2,d/2,0),17);
    gemstone(c,...p(w/2,d/2,-14),12,bridge?'#8cffb8':'#73e8ff');
  }
  function stacks(c,t,hover,showArm=true){
    const {p,top,size,pitch}=view;
    const drag=held?.kind==='stack'&&held.drag&&board[held.id]>0;
    const start=drag?held.id:from;
    const dest=drag?boardHit(held.u,held.v,api.snap??10,start):to;
    const marks=[];
    surfaces=[];
    // The suspended cube and pincers pass behind the near row on approach.
    // Only the hoisted load can sweep freely over the whole stack.
    const depth=['reach','clamp','hoist'].includes(mode)?trial.a:
      ['place','release','retract'].includes(mode)?trial.b:null;
    for(const i of order){
      const [u,v]=cell(i,pitch),[x,y]=top(i);
      const source=start===i,target=dest===i&&dest!==start;
      const error=flash>0&&alert===i||miss&&(start===i||dest===i)||mistake&&!trial&&board[i]!==plans[launched()][i];
      const pointer=hover?.kind==='stack'&&hover.id===i;
      const highlight=error?'#ff704f':source?'#6cffff':target?'#ffdf59':pointer?'#edffff':null;
      if(highlight)api.glow(x,y,size*.9,highlight,.33);
      if(!board[i]){
        const poly=plane(p,u,v,2,pitch-3,pitch-3);
        surfaces.push({id:i,poly});
        if(highlight)polygon(c,poly,highlight+'3e',highlight,4);
      }
      for(let j=1;j<=board[i];j++){
        const poly=box(c,api.art,p,u,v,j*size,size,surfacesByStack[i][j-1],j===board[i]?highlight:null);
        if(j<=workshop?.bases?.[i])polygon(c,poly,'#472d20aa','#ffbf55',2.4);
        surfaces.push({id:i,poly});
      }
      if(workshop&&turn===1&&board[i])dots(c,x,y,board[i],size*.88);
      if(highlight&&(!pointer||source||target||error))marks.push({i,highlight});
      if(i===depth)machine(c);
    }
    if(depth===null&&showArm)machine(c);
    // Draw the mark above the foremost occluder. If a column is fully hidden,
    // a child can tilt the platform into a true orthographic top view.
    for(const {i,highlight} of marks){
      const [x,y]=top(i);
      disc(c,x,y,9,highlight,ink,3);disc(c,x-2,y-2,3,'#fff');
    }
    if(start!==null&&(dest!==null&&start!==dest||drag)){
      const [x,y]=top(start);
      const [u,v]=dest!==null?top(dest):[held.u,held.v];
      const length=Math.hypot(u-x,v-y);
      const bend=(u<x?1:-1)*Math.min(.4,70/(length||1));
      const midX=(x+u)/2-(v-y)*bend,midY=(y+v)/2+(u-x)*bend;
      for(const [col,weight] of [[ink,9],[miss?'#ff785f':'#ffde6e',5]]){
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(midX,midY,u,v);paint(c,null,col,weight);
      }
      c.save();c.translate(u,v);c.rotate(Math.atan2(v-midY,u-midX));
      polygon(c,[[1,0],[-24,-13],[-20,0],[-24,13]],'#fff291',ink,2);c.restore();
    }
  }
  function machine(c){
    bridgeCrane(c,api,{tipX,tipY,lift,grip,unit,carry,trial});
  }
  function bridgeDeck(c,t){
    if(workshop?.quarry)return workshop.party(257,469);
    if(bridge){
      const span=315*bridge;
      for(const side of [-1,1]){
        const outer=640+side*315,inner=outer-side*span;
        spar(c,outer,490,inner,490,20,true);
        spar(c,outer,476,inner,476,17);
        for(let i=0;i<span-8;i+=40){
          const x=outer-side*(i+10);
          rect(c,x,483,12,31,3,vertical(c,483,30,gold),ink,2);
          rivet(c,x,483,3);
        }
        api.glow(inner,470,44,'#ffd651',.5);
      }
    }
    const foot=469;
    if(workshop)workshop.party(258,foot);
    else if(api.party?.draw)march(c,api.party,t,mix(257,1105,walk),foot,mode==='cross');
    else {
      api.hero(mix(244,1028,walk),foot,68,1,mode==='cross');
      api.fox(mix(179,961,walk),foot,42,1,mode==='cross');
    }
    api.sprite('crystal',workshop?-5:24,493,216,119,0,true);
    api.sprite('mushroom',1237,504,145,73);
  }
  function planCard(c,x,cellSize,values,index,hover){
    const active=launched()-Number(mistake);
    const y=deckY,now=index===active,next=index===active+1;
    const err=mistake&&now;
    const modelCard=model&&index===0&&!mistake;
    const trim=err||miss&&index===miss.plan?['#ffceb1','#ff674d','#781527']:survey||next||won?gold:steel;
    const w=cols*cellSize+23,h=cellSize*2+21;
    frame(c,x,y,w,h,trim);
    if(now&&!survey){
      const col=err?'#ff8148':'#7bfff5';
      rect(c,x,y,w-12,h-12,9,null,won?'#acff93':col,3);
    }
    if(modelCard){
      const p=camera(x,y+30,.37,.718);
      for(const i of order){
        const [u,v]=cell(i,34);
        polygon(c,plane(p,u,v,0,33,33),'#083547','#7cbbb6',1.8);
        for(let j=1;j<=values[i];j++)box(c,api.art,p,u,v,j*27,27,(i+j)%4);
      }
    }else{
      const dash=values==null;
      board.forEach((_,i)=>{
        const [u,v]=cell(i,cellSize),cx=x+u,cy=y+v;
        const id=values?.[i];
        const editable=survey&&blanks.includes(i);
        const focusHere=editable&&i===(focus??blanks.find(j=>handout[j]===null));
        const active=editable&&(hover?.kind==='blank'&&hover.id===i||
          held?.kind==='number'&&held.drag&&slotAt(held.u,held.v,api.snap??10)===i);
        const wrong=survey?badCells.includes(i):err&&values[i]!==plans[index+1][i]||miss&&index===miss.plan&&miss.cells.includes(i);
        const edge=wrong?'#ff754e':active||focusHere?'#fff1a1':editable?'#7bfff5':id?'#5ea1bd':'#42697e';
        const s=cellSize-3;
        rect(c,cx,cy,s,s,5,id?vertical(c,cy,s,['#2d6c80','#163b54','#092537']):'#071929',edge,wrong||focusHere||active?3:1.5);
        if(id===null){
          c.save();c.setLineDash([6,6]);rect(c,cx,cy,s-12,s-12,4,null,edge,2.4);c.restore();
          if(workshop)label(c,cx,cy,'?',cellSize*.65,'#a8feff');
        }else if(id){
          if(numbers)label(c,cx,cy,id,cellSize*.7,editable?'#9ffff1':'#fff0ab');
          else dots(c,cx,cy,id,cellSize);
        }
      });
      if(dash){
        c.save();c.setLineDash([6,5]);rect(c,x,y,w-19,h-19,4,null,'#ffec9a',2.5);c.restore();
        label(c,x,y,'?',cellSize*1.35);
      }
    }
    star(c,x-w/2+5,y+h/2-6,11);
    if(!survey&&!err&&index>0&&(index<active||index===active&&plans[index])){
      const u=x+w/2-6,v=y-h/2+8;
      disc(c,u,v,14,'#146247','#d8ffd2',2);
      tick(c,u,v,.74);
    }
  }
  function controlsPanel(c,t,hover){
    const pulse=.5+.5*Math.sin(t*5);
    rect(c,640,684,1390,191,22,vertical(c,684,157,['#81512b','#251e22','#070f1c']),ink,5);
    for(const dy of [-34,34])spar(c,0,deckY+dy,1280,deckY+dy,16,true);
    frame(c,133,deckY,241,141);
    frame(c,1185,deckY,153,149);
    for(const x of [33,232,1129,1241])for(const dy of [-51,51])rivet(c,x,deckY+dy,4.7);
    if(survey){
      frame(c,469,deckY,399,129);
      tokens.forEach((x,i)=>{
        const down=held?.kind==='number'&&held.id===i+1,hot=hover?.kind==='number'&&hover.id===i+1;
        numberStone(c,x,deckY+(down?4:hot?-4:0),i+1,down);
      });
      arrow(c,713,deckY,54,'#ffc554');
      planCard(c,cardX,editPitch,handout,0,hover);
      if(held?.kind==='number'&&held.drag)numberStone(c,held.u,held.v-34,held.id,true);
    }else{
      const long=plans.length>5;
      const offset=long?Math.min(launched(),plans.length-4):0;
      const count=long?4:plans.length;
      const size=count===5?36:count===4?(cols===4?36:47):count===3?62:67;
      const dx=count===5?167:count===4?222:count===3?294:373;
      const center=workshop?.cards.x??681;
      if(long)for(let i=0;i<plans.length-1;i++)disc(c,center+(i-(plans.length-2)*.5)*23,deckY-69,7,i<launched()?'#9dffe5':'#3e2d26','#ffce46',1.8);
      plans.forEach((fixed,j)=>{
        if(long&&(j<offset||j>=offset+4))return;
        const x=center+dx*(j-offset-(count-1)/2);
        // Keep the prescribed next picture visible on a miss. The preceding
        // picture then shows the actual load. Undo restores the original pair.
        const failed=mistake&&j===launched()-1;
        const actual=history[j-1]?.result;
        const value=failed?board:mistake&&j===launched()?fixed:actual??fixed;
        planCard(c,x,size,value,j,hover);
        if(j===offset)return;
        const cx=x-dx/2;
        const active=mistake?j===launched():j===launched()+1;
        const used=j<=launched()&&!mistake;
        const col=active?mistake||miss?'#ff6c48':'#ffce46':used?'#8cffb8':'#8ca5b9';
        if(active)api.glow(cx,deckY,54,col,.29+pulse*.26);
        cubeIcon(c,api.art,cx,deckY-16,count===4?25:34);
        arrow(c,cx,deckY+18,Math.min(67,dx-size*cols-34),col);
      });
    }
    for(const [kind,{x,y,r}] of Object.entries(controls)){
      const live=mode==='idle'&&(kind==='view'||(kind==='play'?ready():canBack()));
      const hot=hover?.kind===kind,pressed=held?.kind===kind&&hot;
      const v=y+(live?(pressed?4:hot?-4:0):0);
      const active=kind==='play'&&ready()||kind==='undo'&&mistake;
      const size=r-9;
      if(live&&(active||hot))api.glow(x,v,r*1.6,kind==='play'?'#9bff61':'#ffd064',.45+.23*pulse);
      api.sprite('cog',x,v,r*2.35,r*2.35,trial&&kind==='play'?t*2:0);
      disc(c,x,v,size,vertical(c,v,size*2,gold),ink,3);
      const shade=!live&&!(kind==='play'&&won)?steel:kind==='view'?['#77fcfd','#1199a8','#06406c']:
        kind==='undo'?['#ffa652','#bb532c','#69231e']:['#f5ff9f','#84cf39','#19803e','#084b37'];
      disc(c,x,v,size-7,vertical(c,v,size*2,shade),ink,2.4);
      disc(c,x,v,size-12,null,'#f9ffc883',2);
      if(kind==='play'){
        if(won)tick(c,x,v,2.5);
        else polygon(c,[[x-12,v-23],[x+24,v],[x-12,v+23]],live?'#fffcd6':'#bcd0df',live?'#166627':'#2b405b',4);
      }else if(kind==='undo'){
        backArrow(c,x,v,live);
      }else if(overhead)cubeIcon(c,api.art,x,v,28);
      else {
        for(const u of [-12,0,12])for(const a of [-6,6]){
          rect(c,x+u,v+a+5,11,11,2,'#eeffda','#146083',1.5);
        }
        polygon(c,[[x-7,v-19],[x,v-10],[x+7,v-19]],'#fff291',ink,2);
      }
    }
  }
  // An isolated two-column example teaches what an arrow means, independently
  // of the puzzle. The hand never points at a correct piece on the live table.
  function example(c,t){
    if(viewCue>=0&&viewCue<2.4&&!held&&mode==='idle'&&!overhead){
      const {x,y}=controls.view;
      hand(c,x,y-4,.5+.5*Math.sin(t*7));return;
    }
    if(demo<0||demo>5.6||held||mode!=='idle')return;
    c.save();c.globalAlpha*=clamp(demo*5)*clamp((5.6-demo)*3);
    if(mistake||miss||ready()){
      if(demo>2.3){c.restore();return;}
      const {x,y}=mistake||miss?controls.undo:controls.play;
      hand(c,x,y-3,.5+.5*Math.sin(t*8));c.restore();return;
    }
    const cx=146,cy=168;
    frame(c,cx,cy,254,193);
    const a=demo>=3.3&&!survey;
    const p=camera(cx-55,cy+24,.3,.58);
    for(let i=0;i<2;i++){
      const n=a?1:i?0:2;
      polygon(c,plane(p,i*76,0,0,62,62),'#13455b','#82fff0',2.5);
      for(let j=1;j<=n;j++)box(c,api.art,p,i*76,0,j*46,46,j);
      const x=cx-49+i*69;
      rect(c,x,cy+62,55,43,5,'#12263a','#78b1c8',2);
      if(survey&&i===0){
        if(demo>2.6)label(c,x,cy+62,2,34);
        else{
          c.setLineDash([5,4]);rect(c,x,cy+62,42,33,4,null,'#fff199',2);c.setLineDash([]);
        }
      }else dots(c,x,cy+62,n,44);
    }
    if(survey){
      const f=smooth((demo-.84)/1.44),x=mix(cx+70,cx-49,f),y=mix(cy-44,cy+62,f);
      if(demo<2.6){
        rect(c,x,y,53,51,7,vertical(c,y,51,resin),'#ffd479',4);
        label(c,x,y,2,38);hand(c,x,y+5,.5);
      }
    }else{
      const x=cx+79,y=cy-41;
      api.sprite('cog',x,y,70,70);
      disc(c,x,y,23,vertical(c,y,46,demo>2?['#a8fa66','#04733e']:steel),ink,2);
      if(a)tick(c,x,y,1);
      else{
        polygon(c,[[x-5,y-12],[x+10,y],[x-5,y+12]],'#fffdc3',ink,2);
        const f=smooth((demo-.7)/1.36),k=smooth((demo-2.27)/.54);
        const [u,v]=p(76*f,0,92*(1-f));
        hand(c,mix(u,x,k),mix(v,y,k),.5+.5*Math.sin(8*demo));
      }
    }
    c.restore();
  }
  function continueToGuard(c,t,hover){
    const {x,y}=onward,hot=hover?.kind==='onward';
    const py=y+(hot?(held?3:-4):0);
    api.glow(x,py,84,'#9bff61',.45+.16*Math.cos(t*6));
    api.sprite('cog',x,py,99,99);
    disc(c,x,py,38,vertical(c,py,76,gold),ink,3);
    disc(c,x,py,32,vertical(c,py,64,['#e2ff88','#59bb38','#086236']),ink,2);
    c.save();c.translate(x,py);c.rotate(.74);
    arrow(c,0,0,46,'#fffbab');c.restore();
  }
  function draw(c,t,dt){
    update(dt);
    if(api.reduced)t=0;
    const hover=mode==='idle'||won?workshop?workshop.hover:hit(api.pointer.x,api.pointer.y):null;
    c.save();c.lineJoin='round';c.lineCap='round';
    scenery(c,t);liftTable(c);
    stacks(c,t,hover);
    bridgeDeck(c,t);controlsPanel(c,t,hover);
    example(c,t);
    if(won&&api.id==='bridge'&&!leaving)continueToGuard(c,t,hover);
    c.restore();
  }
  // The author book shares the crane, projections, control surfaces and
  // animations, but owns the exercise, DOM accessibility and chapter flow.
  // At a checkpoint the claw may be holding the moving stone. Rebuild
  // only completed transfers, preserving the texture of each cube, and
  // let the normal grip sequence perform the last accepted operation once.
  if(workshop?.draft){
    const d=workshop.draft;
    for(const {from:a,to:b} of d.moves){
      surfacesByStack[b].push(surfacesByStack[a].pop());
      board[a]--;board[b]++;
      history.push({a,b,result:[...board]});
    }
    demo=20;overhead=d.view;turn=Number(overhead);from=d.from;to=d.to;
    if(d.pending)start(d.pending.a,d.pending.b,d.pending.undo);
    else if(history.length===plans.length-1){overhead=false;stage('dock')}
  }
  if(workshop)return {
    draw, controls,
    checkpoint:()=>({moves:history.map(({a,b})=>({from:a,to:b})),view:overhead,from,to,
      pending:trial?{a:trial.a,b:trial.b,undo:trial.undo}:null}),
    // In the walkable room the very same table is already there. On success
    // the carrier, still holding the six real blocks, descends under the sill.
    dock(c,t,down,scale=1){
      view=cameraState();
      c.save();c.lineJoin='round';c.lineCap='round';
      // Only the walking view is zoomed out. The timber bearings clear
      // the parked ore cart, while the lift still reaches below the pit.
      c.translate(640,482+down*685);c.scale(scale,scale);c.translate(-640,-482);
      const bottom=482+(754-482)/scale;
      spar(c,640,544,640,bottom,58,true);
      for(let y=583;y<=bottom-19;y+=65)rect(c,640,y,78,17,4,vertical(c,y,17,gold),ink,3);
      liftTable(c);stacks(c,t,null,false);
      c.restore();machine(c);
    },
    get ready(){return mode==='idle'&&turn===Number(overhead)},
    get board(){return board},
    get history(){return history},
    get turns(){return turn},
    get selected(){return from},
    get target(){return to},
    top:i=>view.top(i),
    boardHit,
    press(h){if(mode==='idle')activate(h)},
    drag(a,b){if(mode==='idle'){miss=null;propose(a,b)}},
    hold(state){held=state;if(held){demo=20;viewCue=20}}
  };
  return {
    draw,down,move,up,cancel(){held=null;},hint:explain,dispose(){api.party?.dispose?.()},
    debug:()=>({
      mode,survey,handout:[...handout],board:[...board],mistake,from,to,history:history.map(h=>[h.a,h.b]),
      carry,tipX,tipY,grip,turn,won,points:board.map((_,i)=>view?.top(i).map(Math.round)),
    }),
  };
}
