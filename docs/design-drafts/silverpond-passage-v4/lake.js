import {tripHost,studyClock} from './pribeh/zaznam.js';
import {selectedLooks,COLORS,drawBadge} from './dvojice/crew.js';
import {clamp,mix,ease,base,shade,cue,water,rings,label} from './scenery.js';
import {random,question,expression,clues} from './arithmetic.js';
export const notes=['Zelenomodře svítí všichni sousedé aktivní loďky. Vypočítej příklad a ťukni na správné číslo. Plavba má 15 tahů na loď. V režimu pro dva se střídají dvě posádky. Mapa při novém pokusu mění trasu i čísla.'];
const X=640,Y=409,S=93,cols=9,rows=6,steps=15;
const center=k=>[X+S*(k%cols-4),Y+S*(Math.floor(k/cols)-2.5)];
const near=k=>[k>=9?k-9:-1,k%9<8?k+1:-1,k<45?k+9:-1,k%9?k-1:-1].filter(n=>n>=0);
// No two orthogonal neighbours of any square may bear the same answer.
export function wind(seed,limit,pair,second=limit){
 const rnd=random(seed);
 const common=pair?Math.min(limit,second):limit;
 const values=[];
 for(let k=0;k<54;k++){
  const exclude=new Set(near(k).flatMap(near).map(n=>values[n]));
  const pool=Array.from({length:common},(_,i)=>i+1).filter(n=>!exclude.has(n));
  values.push(pool[rnd(pool.length)]);
 }
 function build(start,goal,avoid){
  const route=[start];
  function grow(k,n){
   if(k===goal||!n)return k===goal&&n===0;
   const opts=near(k).filter(q=>!route.includes(q));
   while(opts.length){
    const j=opts.splice(rnd(opts.length),1)[0];
    if(Math.abs(j%9-goal%9)+Math.abs((j/9|0)-(goal/9|0))>n-1)continue;
    if(avoid&&(j===avoid[route.length]||j===avoid[route.length+1]))continue;
    route.push(j);if(grow(j,n-1))return true;route.pop();
   }
   return false;
  }
  return grow(start,steps)?route:null;
 }
 function together(paths){
  if(limit!==second){
   // The map stays fixed for both boats. Keep every possible choice of the
   // younger crew in range. Lifting a value by 10 preserves local uniqueness.
   const small=limit<second?0:1;
   const shared=new Set(paths[small].flatMap(near));
   for(const k of paths[1-small].slice(1))if(!shared.has(k)&&rnd(2))values[k]+=common;
  }
  return {values,paths};
 }
 for(let tries=0;tries<24;tries++){
  const first=build(45,8);
  if(!pair)return {values,paths:[first]};
  const second=build(0,53,first);
  if(second)return together([first,second]);
 }
 // A pair of tested routes for the unlikely case of repeated blocked crossings.
 return together([[45,46,47,38,37,28,29,30,31,22,23,24,15,6,7,8],[0,1,2,3,12,13,14,15,24,33,42,41,50,51,52,53]]);
}
// The curriculum stores 12 + 3 in D1 and 9 + 6 in E1. On a boat the
// destination stays fixed. Choose an equivalent, teachable fact for the tile.
export function windQuestion(limit,index,seed,result){
 const q=question(limit,index,seed,result);
 if(q.op==='+'&&q.b>=10&&q.a<10)[q.a,q.b]=[q.b,q.a];
 if(q.op==='−'&&q.b>=10&&result<10){
  q.b=1+(q.b-1)%9;
  q.a=result+q.b;
 }
 return q;
}
export function lake(api){
 const seed=api.saved?.seed??Math.floor(Math.random()*2**31);
 let n=api.saved?.n||0;
 const limits=[api.limit,api.secondLimit??api.limit];
 const {values,paths}=wind(seed,api.limit,api.pair,limits[1]);
 const amount=paths.length,total=steps*amount,pass=i=>Math.floor((n+amount-1-i)/amount);
 const study=studyClock(),expedition=tripHost()?.expedition;
 let sailing=false;
 function arrive(){
  if(sailing)return;
  sailing=true;
  const pending=expedition?.afterLake?.();
  if(!pending)return api.next();
  // The pending answer queue survives a connection outage. Do not trap
  // the crew on the lake if the Mac is briefly out of reach.
  Promise.race([pending,new Promise(resolve=>setTimeout(resolve,4500))]).then(()=>api.next());
 }
 let attempted=!!api.saved?.attempted,started=performance.now();
 const keep=()=>api.save({seed,n,attempted});
 keep();
 const outfits=selectedLooks(api.pair),tint=i=>COLORS[outfits?.[i]?.color??0];
 const key=i=>i?'skiffB':'skiff';
 const who=()=>Math.min(n,total-1)%amount;
 const current=()=>paths[who()][pass(who())];
 const options=()=>near(current()).filter(k=>paths.every((r,i)=>i===who()||r[pass(i)]!==k));
 const q=()=>n<total?windQuestion(limits[who()],n,seed,values[paths[who()][pass(who())+1]]):null;
 let t=0,bad=-1,badAt=-99,showUntil=-1,flight=null,finished=n===total;
 api.offerSkip?.(!finished,'Přeskočit plavbu');
 let shortcut=false;
 function skipFight(){
  if(finished)return;
  // Finish this preview visually, leaving the last real move in the journal.
  flight=null;finished=shortcut=true;n=total;bad=-1;
  api.offerSkip?.(false);api.talk?.say('L00','finish');
 }
 if(!finished&&!n)api.talk?.say('L00','start');
 function colours(c,j,x,y,r){
  const {dark:edge,hex:col}=tint(j);
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=edge;c.fill();
  c.lineWidth=7;c.strokeStyle=edge;c.stroke();c.lineWidth=4;c.strokeStyle=col;c.stroke();
 }
 function step(k){
  if(flight)return;
  if(finished){arrive();return}
  if(!options().includes(k)){showUntil=t+2;return}
  const [x,y]=center(k);
  if(showUntil>=0)study?.hint();
  const elapsed=study?.answer(q().result===values[k]);
  if(!attempted){
   const {a,b,op,result}=q();
   tripHost()?.expedition?.wind(who(),{a,b,op:op==='−'?'-':op,correct:result===values[k],
    assisted:showUntil>=0,responseTimeMs:elapsed??performance.now()-started});
   attempted=true;
  }
  if(q().result!==values[k]){
   bad=k;badAt=t;showUntil=t+3;keep();api.fail(x,y);return;
  }
  bad=-1;showUntil=-1;
  // Commit on release. The wake takes half a second and is decorative.
  api.save({seed,n:n+1,attempted:false});
  flight={at:t,to:k};api.sound('whoosh');
 }
 function down(x,y){
  const col=Math.round((x-X)/S+4),row=Math.round((y-Y)/S+2.5);
  if(row>=0&&row<rows&&col>=0&&col<cols)step(row*cols+col);
  else if(finished)arrive();else showUntil=t+3;
 }
 function draw(c,time){
  t=time;
  const r=api.reduced?0:t;
  if(flight&&t-flight.at>(api.reduced?.25:.49)){
   n++;attempted=false;started=performance.now();keep();const [x,y]=center(flight.to);flight=null;
   if(n===total){void expedition?.afterLake?.();api.talk?.say('L00','finish');api.win(x,y);finished=true;api.offerSkip?.(false)}
   else{api.sound('tap');api.burst(x,y,'#b3fffb',9)}
  }
  if(study&&!finished&&!flight){
   const owner=who();
   study.focus({room:'L00',kind:'wind',index:pass(owner),owner,profile:{band:limits[owner]===20?'E':'C'},slots:1,partial:attempted});
   if(showUntil>=0)study.hint();
  }
  water(c,api,r,0,true);
  base(api,'oak',32,172,277,false,.011*Math.sin(r));
  base(api,'oak',1271,751,213,true,Math.PI+.011*Math.sin(r));
  const banks=[[87,697,263],[1183,243,268]];
  if(api.pair)banks.push([108,230,210],[1172,710,202]);
  for(const [x,y,h] of banks){
   rings(c,x,y-h*.47,r,h*.42,true);base(api,'isle',x,y,h,x<500);
  }
  for(const [x,y] of [[211,291],[104,423],[1120,404],[1182,300],[1023,99],[239,528]]){
   c.save();c.translate(x,y);c.rotate(-.53);
   for(let j=0;j<3;j++){
    c.strokeStyle='rgba(185,255,255,'+(.32+.16*Math.cos(j+r))+')';c.lineWidth=1.5;
    c.beginPath();c.moveTo(-44,8*j);c.bezierCurveTo(-16,-11+j*8,26,12+j*8,54,8*j-4);c.stroke();
   }c.restore();
  }
  shade(c,0,180,'#00284965','#00284900');
  const turn=who(),col=outfits?tint(turn).hex:'#ffb775';
  const picks=options();
  c.save();
  c.fillStyle='#0639599c';c.beginPath();c.roundRect(X-4.5*S,Y-3*S,9*S,6*S,12);c.fill();
  for(let i=0;i<54;i++){
   const [x,y]=center(i),neighbor=picks.includes(i)&&!finished;
   const wrong=i===bad&&t-badAt<.68;
   const p=api.pointer,hover=Math.abs(p.x-x)<S/2&&Math.abs(p.y-y)<S/2;
   c.strokeStyle='#d2fffb99';c.lineWidth=1.5;c.strokeRect(x-S/2,y-S/2,S,S);
   if(neighbor){
    api.glow(x,y,65,'#00fae7',hover?.52:.28+.09*Math.sin(r*4));c.lineWidth=4;
    c.fillStyle=wrong?'#e453428e':hover?'#44ffdc55':'#22dcd838';c.strokeStyle=wrong?'#ff8b67':'#67fff1';
    c.beginPath();c.roundRect(x-S/2+5,y-S/2+5,S-10,S-10,9);c.fill();c.stroke();
   }
   const occupied=paths.some((path,j)=>path[pass(j)]===i);
   if(!occupied||flight&&i===current()){
    label(c,values[i],x+(wrong?4*Math.sin(t*60):0),y,44,neighbor?'#fffbd9':'#f3ffff','#063452');
    if(wrong)label(c,'×',x+27,y-27,31,'#ffb697','#7f301d');
   }
  }
  c.restore();
  for(let j=0;j<amount;j++){
   const active=turn===j,m=pass(j),path=paths[j],p=center(path[m]);
   const f=active&&flight?ease((t-flight.at)/(api.reduced?.25:.49)):0;
   const dest=center(active&&flight?flight.to:path[Math.min(steps,m+1)]);
   let x=mix(p[0],dest[0],f),y=mix(p[1],dest[1],f);
   c.save();c.strokeStyle=j?'#97c5ffbc':'#ffcd79bc';c.lineWidth=3.4;c.setLineDash([6,9]);
   c.beginPath();for(let z=Math.max(0,m-3);z<m;z++){
    const [xa,ya]=center(path[z]),[xb,yb]=center(path[z+1]);
    c.moveTo(mix(xa,xb,.30),mix(ya,yb,.30));c.lineTo(mix(xa,xb,.7),mix(ya,yb,.7))
   }c.stroke();c.restore();
   if(outfits)colours(c,j,x,y,active?37:30);
   if(active&&!finished){
    api.glow(x,y,57,col,.66);rings(c,x,y,r,36,true);
   }
   const rot=f?Math.atan2(dest[0]-p[0],p[1]-dest[1]):.12*Math.sin(r*1.3);
   api.sprite(key(j),x,y+Math.sin(r*2.7)*1.6,76,82,rot);
   if(outfits)drawBadge(c,j,outfits[j].color,x+25,y-22,14);
   if(active&&!flight&&t<showUntil&&!finished){
    for(const k of picks){
     const [a,b]=center(k),dx=a-x,dy=b-y;
     c.save();c.translate(x+dx*.5,y+dy*.5);c.rotate(Math.atan2(dy,dx));
     c.lineWidth=4;c.lineCap='round';c.lineJoin='round';c.strokeStyle='#fff9cd';c.beginPath();
     c.moveTo(-3,-8);c.lineTo(5,0);c.lineTo(-3,8);c.stroke();c.restore();
    }
   }
  }
  // The number and the blank share the same parchment as the land encounters.
  if(!finished){
   const scroll=api.art.scroll;
   // A narrow scroll made from clean paper, between the original wood caps.
   c.save();c.beginPath();c.roundRect(330,7,620,102,13);c.clip();
   for(const [sy,srcH,dy,h]of [[4,31,7,21],[306,57,28,61],[458,31,89,20]]){
    c.drawImage(scroll,0,sy,187,srcH,330,dy,126,h);
    c.drawImage(scroll,263,sy,389,srcH,456,dy,368,h);
    c.drawImage(scroll,733,sy,187,srcH,824,dy,126,h);
   }
   c.restore();
   if(outfits)colours(c,turn,404,58,38);
   api.sprite(key(turn),404,58,66,79);
   if(outfits)drawBadge(c,turn,outfits[turn].color,436,37,18);
   expression(c,q(),622,57,flight?q().result:null);
   label(c,pass(turn)+' / 15',861,56,28,'#583112',null);
   if(t<showUntil){
    c.fillStyle='#ffdea4';c.beginPath();c.roundRect(518,87,206,39,12);c.fill();
    clues(c,q(),622,106);
   }
  }else{
   cue(c,api,1100,turn?612:170,t,-Math.PI/2,true);
   api.sprite('plaque',640,58,303,92);label(c,shortcut?'Přeskočeno':'15 / 15',640,56,shortcut?28:38);
  }
 }
 return {draw,down,skipFight,detail(x,y){
  if(flight||finished)return;
  const [cx,cy]=center(current());
  if(Math.abs(x-cx)<S*1.6&&Math.abs(y-cy)<S*1.6)return {x:cx,y:cy,w:S,h:S};
 },hint(){showUntil=t+5},key(k,v){
  if(!v)return;
  const off={ArrowLeft:-1,ArrowRight:1,ArrowUp:-9,ArrowDown:9}[k];
  if(off&&options().includes(current()+off))step(current()+off)
 },debug:()=>({n,total,finished,turn:who(),q:q(),moving:!!flight,cells:options().map(k=>[...center(k),values[k]])})};
}
