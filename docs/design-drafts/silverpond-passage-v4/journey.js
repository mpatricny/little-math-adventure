import {miner} from './stezka/stridani.js';
import {impact as miningImpact,shiftTime} from './stezka/dolovani.js';
import {mineWalk} from './stezka/zila.js';
import {homecoming} from './stezka/brana.js';
import {battle,contact} from './battle.js';
import {tablet} from './web.js';
import {seam,parapet,landscape,border,climb,signal,lantern,clamp,base,mix,ease,shadow,cue,star,label,PI} from './scenery.js';
import {player,friend,skiff,gatehouse,beast} from './actors.js';
import {question,board as drawMathBoard,choices,choiceY} from './arithmetic.js';
export const notes=[
 'Klepni na loď. Hrdinka s liškou přeběhnou po mole a nastoupí. Převozník je odveze na jezero. Na souši jde také chodit dotykem nebo šipkami.',
 '',
 'Nech posádku vystoupit. Bublinový krab blokuje cestu od vody. Po 12 příkladech otevře pěšinu mezi borovicemi.',
 'Mechový skřítek hlídá závoru na stezce k dolu. Po střetu doplň číslo do jejího soukolí. Když obě větve dojdou ke stejnému výsledku, závora se zvedne.',
 'Na římse čeká muflon. Klepnutím na něj přejdeš na bojiště. Po vítězství pokračuj po schodech vpravo. K odbočce vlevo se vrátíš s krumpáčem.',
 'Klepni kamkoli na schody. Hrdinka i liška mohou kdykoli změnit směr. V zatáčce rozsvítí lampu. Nahoře klepni na šipku k bráně, nebo se vrať dolů.',
 'Předák potřebuje šest kusů železa. Ukaž na předáka, vezmi krumpáč a vrať se po levé cestě do soutěsky.',
 'Vracíš se shora. Značka krumpáče ukazuje ke starému zářezu pod levou stěnou. Berana už nemusíš porážet znovu.',
 'Dvě horské vosy hlídají průchod k mostu. Po souboji se vrať na římsu a projdi klenbou. Početní úloha s těžbou tě čeká až za strážcem žíly.',
 '',
 'Pancéřník chrání železnou žílu. Čeká tě 28 příkladů, v polovině znovu zaútočí. Až zhasne fialové světlo, můžeš k rudě.',
 'Klepni na žílu. Každá čtveřice výpočtů uvolní kus železa. Plný vozík otevře nákladní zkratku k bráně.',
 'Předej vozík předákovi. Po otevření obou křídel projdi s liškou do světla za prahem.',
 'Po překročení prahu dojde dvojice na první ochoz. Tady ukázka cesty končí. Další návrhy můžeš zkoušet v horních záložkách.'
];
// Creature, number of examples, target in scene, short preview.
const trials={landing:['crab',12,929,586,99,3],ascent:['leaf',10,647,587,91,3],
 gorge:['ram',16,836,590,121,4],ledge:['bee',12,765,570,88,3],
 guardian:['bug',28,791,593,145,6],mine:['ore',24,994,535,117,6]};
const paths={
 landing:[[783,566],[819,555],[858,512],[968,472],[1036,427]],
 ascent:[[743,579],[844,535],[900,478],[1026,427],[1098,381]],
 gorge:[[809,578],[990,535],[1067,486]],
 ledge:[[812,581],[944,563],[1067,527]],
 guardian:[[783,592],[923,552]],
 mine:[[375,592],[169,595],[-46,600]],
 gate:[[196,597],[-65,606]],fork:[[302,566],[153,532],[18,512],[-40,511]],
 return:[[646,607],[756,613],[829,574],[830,449]]
};
const guide={
 pier:[847,420],landing:[891,445],ascent:[948,341],gorge:[1029,417],ledge:[1065,441],guardian:[1020,358],
 mine:[122,504],gate:[112,515],fork:[176,407],return:[830,350]
};
function route(points,speed=250){
 let durations=[0],s=0;
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i],a=points[i-1];
  durations.push(s+=Math.hypot(x-a[0],(y-a[1])*1.46)/speed);
 }
 return {s,at(time){
  let j=1;while(j<durations.length-1&&durations[j]<time)j++;
  const a=points[j-1],b=points[j],u=clamp((time-durations[j-1])/Math.max(.0001,durations[j]-durations[j-1]));
  return [mix(a[0],b[0],u),mix(a[1],b[1],u)-(b[2]||0)*Math.sin(PI*u),b[0]-a[0]<-1?-1:1];
 }};
}
export function journey(api){
 const id=api.id,enc=trials[id],mine=id==='mine',boss=id==='guardian',dock=id==='pier',land=id==='landing';
 const gate=id==='gate'||id==='return',back=id==='return',city=id==='city',pass=id==='pass';
 const team=api.party;
 if(back&&team&&api.art.Ftown)return homecoming(api);
 const fresh=team&&(api.art.Afly||api.art.Bseam)?mineWalk(api):null;
 if(fresh)api.trail=fresh;
 const [enemy,normal,ex,ey,eh,short]=enc||[];
 const total=api.quick?short:normal;
 const batch=mine?total/6:api.quick?1:2;
 const seed=api.saved?.seed??Math.floor(Math.random()*2**31);
 const web=id==='ascent'?tablet(api,seed):null;
 if(web)api.talk?.music(15);
 let sealed=api.saved?.sealed||false;
 let done=api.saved?.done||0,stop=api.saved?.stop||0;
 // Legacy saves contain just the numbered landing. A tap can now stop between two.
 let position=api.saved?.position??climb.times[stop]??0,destination=position;
 let heading=api.saved?.heading??1,lit=api.saved?.lit??position>=climb.times[6];
 let t=0,time=0,state='free',since=0,way=null,onEnd=null,face=1,keys=new Set();
 let bad=-1,badAt=-99,help=-1,last=null,impact=false;
 const height=y=>clamp(67+(y-585)*.156,34,78);
 let hero=[194,591,1],fox=[126,600,1];
 let boat=dock?867:124,stepCart=false,delivered=false;
 const seats=x=>[[x-9,552,1],[x-56,555,1]];
 // Preview skips apply to this visit only. Keep the actual answer count for a replay.
 const isFight=!!enc&&!mine;
 let board=null,boardState=null,receipt=api.saved?.receipt,practiceVictory=!!api.saved?.practiceVictory;
 let skipped=isFight&&!practiceVictory&&done<total&&(api.noFights||!!api.backtrack);
 const actualMine=!!(mine&&fresh&&api.openMining);
 const paceId=actualMine?(api.saved?.paceId||crypto.randomUUID()):undefined;
 let turns=api.saved?.turns??0;
 const rotationFrom=api.saved?.rotationFrom??turns;
 const nextOwner=()=>miner(turns,team?.count||1,rotationFrom);
 let acknowledged=false;
 // The pick and ore follow the same animation time, including the impact sound.
 const age=()=>(t-since)*(actualMine&&state==='answer'?1.18:1);
 const cleared=()=>skipped||done>=total||practiceVictory;
 const afterFight=()=>web&&!sealed?'web':'won';
 function offerSkip(){
  const puzzle=!!web&&!sealed&&cleared();
  api.offerSkip?.(!!enc&&!cleared()||puzzle,mine?'Přeskočit těžbu':puzzle?'Přeskočit úlohu':'Přeskočit boj');
 }
 function skipFight(){
  if(board){board.skip();return}
  if(web&&!sealed&&cleared()){
   sealed=true;skipped=true;set('won');offerSkip();return;
  }
  if(!enc||cleared())return;
  if(mine){
   // The loaded cart and the return trip are real. No artificial answers
   // enter the journal, win list or player score.
   skipped=true;way=null;onEnd=null;help=-1;bad=-1;impact=false;
   set('won');offerSkip();api.sound('switch');return
  }
  if(fresh&&boss)api.talk?.stop();
  skipped=true;offerSkip();api.sound('switch');
  if(state==='moor'||state==='leave')return;
  way=null;onEnd=null;help=-1;bad=-1;
  if(fresh&&['math','answer','reply'].includes(state))set('settle');else set(afterFight());
 }
 const save=()=>api.save({seed,done,stop,sealed,practiceVictory,receipt,...(actualMine?{paceId,turns,rotationFrom}:{}),...(pass?{position,heading,lit}:{})});
 const Q=()=>question(api.limit,done,seed);
 const set=s=>{
  if(!mine)api.talk?.music(web?15:['training','math','answer','ready','hit','reply'].includes(s)?5:11);
  state=s;since=t;
 };
 const next=()=>{set('gone');api.next()};
 function startMining(){
  let handled=0;
  set('math');boardState={phase:'boot',answers:0,correct:0};
  // Everything up to the last completed stroke is durable even if the
  // next answer, the preview or the graphics context is interrupted.
  const strike=(stroke,paint)=>{
   if(!stroke||stroke.turn<=handled||stroke.owner!==nextOwner())return;
   handled=stroke.turn;acknowledged=false;
   last=miningImpact({done,batch,total,turns},stroke);
   if(!last){if(paint){api.sound('tap');board.next(nextOwner())}return}
   done=last.done;turns=last.turns;save();
   if(paint){impact=false;set('answer');api.sound('tap')}
  };
  board=api.openMining({nextOwner,paceId,
   onEvent:event=>{
    if(event.type==='sound')api.sound(event.key);
    if(event.type==='state'){
     boardState=event;
     if(event.phase==='boot'){handled=0;acknowledged=false;set('math')}
     if(event.phase==='mine'&&event.stroke?.correct)strike(event.stroke,true);
    }
    if(event.type==='turn-done'){
     if(event.turn>handled)strike(event,true);
     if(event.turn===handled)acknowledged=true;
    }
   },
   onExit:result=>{
    if(result.outcome==='skipped')strike(result.stroke,false);
    board?.dispose();
    board=null;boardState=null;
    receipt={outcome:result.outcome,answers:result.answers,correct:result.correct};
    if(result.outcome==='finished'&&done===total)praise(578,475);
    else if(result.outcome==='skipped'){skipped=true;set('won');api.sound('switch')}
    else set('free');
    save();offerSkip();window.focus();
   }
  });
  save();
 }
 function startBoard(afterLine=false){
  if(boss&&!afterLine&&api.talk?.active&&api.audible?.()){
   set('listen');return;
  }
  set('training');
  boardState={phase:'boot',answers:0,correct:0};
  api.talk?.stop();
  board=api.openBattle({
   onEvent:event=>{
    if(event.type==='state')boardState=event;
    if(event.type==='sound')api.sound(event.key);
   },
   onExit:result=>{
    board=null;boardState=null;
    receipt={outcome:result.outcome,reason:result.reason,answers:result.answers,correct:result.correct};
    if(result.outcome==='skipped'){skipped=true;set('won')}
    else if(result.outcome==='victory'){practiceVictory=true;praise(ex,ey-eh*.61)}
    else set('free');
    save();offerSkip();
    window.focus();
   }
  });
 }
 function praise(x,y){api.win(x,y);set('won')}
 function walk(points,then,speed=270,tail=true,phase='walk'){
  const tr=route([hero,...points],speed);
  const trail=tail?[hero.slice(0,2),...points]:points;
  const end=points.at(-1),dir=end[0]>hero[0]?1:-1;
  const adj=phase==='board'?seats(boat)[1].slice(0,2):phase==='enter'?[810,467]:[end[0]-56*dir,end[1]+6];
  let p=route([fox,...trail.slice(0,-1),adj],speed);
  // The mine party draws its own foxes. The legacy, invisible fox must
  // not keep anyone running after the visible feet reached their target.
  const span=fresh?tr.s:Math.max(tr.s+(team&&phase==='enter'?.53:0),p.s+.132);
  way={tr,p,start:[...hero],span};
  if(fresh&&mine){
   if(cleared()&&phase==='roam')way.span=fresh.regroup(end,t,speed)??span;
   if(phase==='walk'){
    const owner=actualMine?nextOwner()-1:Math.floor(done/batch)%team.count;
    way.span=Math.max(span,fresh.workTime(t,owner,speed));
   }
  }
  set(phase);onEnd=then;
 }
 function init(){
  if(land){
   [hero,fox]=seats(boat);
   set('moor');
  }else if(dock){hero=[223,579,1];fox=[162,588,1]}
  else if(id==='fork'){hero=[1026,569,-1];fox=[1100,575,-1];face=-1}
  else if(pass){[hero,fox]=climb.pairAt(position,heading)}
  else if(fresh){hero=api.backtrack?[818,567,-1]:mine?[489,605,1]:[268,583,1]}
  else if(back){hero=[244,595,1];fox=[166,609,1]}
  else if(city){hero=[75,593,1];fox=[8,604,1];walk([[413,592],[703,569]],()=>{praise(719,404);wave()})}
  if(enc&&cleared()&&!land)set(afterFight());
  offerSkip();
  if(pass&&position===climb.end)set('summit');
 }
 function wave(){api.burst(242,301,'#ffb84c',36);api.burst(1066,296,'#75fbff',36)}
 init();
 function spot(){
  if(fresh)return fresh.spot(state);
  if(pass&&state==='summit')return [1046,67];
  if(state==='won')return guide[id];
  if(state!=='free')return null;
  if(enc)return [ex,ey-eh-(enemy==='bee'?94:48)];
  if(pass){
   const [x,y]=climb.points[nextLanding()];
   return [x,Math.max(34,y-60)];
  }
  if(gate)return back?[327,445]:[503,442];
  return guide[id];
 }
 function nextLanding(){return Math.min(3*(1+Math.floor(stop/3)),climb.points.length-1)}
 function onStairs(x,y){
  if(state==='gone')return;
  const arrow=spot();
  // Only the arrow itself is a shortcut. Nearby flights remain clickable.
  if(arrow&&Math.hypot(x-arrow[0],y-arrow[1])<=Math.max(28,api.snap*2.2)){
   if(state==='summit'){api.sound('tap');next();return}
   destination=climb.times[nextLanding()];
  }else destination=climb.nearest(x,y);
  heading=Math.sign(destination-position)||heading;
  set('passage');
 }
 function stepStairs(dt){
  const left=Math.abs(destination-position);
  position=left<=dt?destination:position+heading*dt;
  [hero,fox]=climb.pairAt(position,heading);
  stop=climb.times.findLastIndex(v=>v<=position);
  if(!lit&&position>=climb.times[6]){
   lit=true;api.burst(...signal,'#ffb929',14);api.sound('bell');
  }
  if(position!==destination)return;
  save();
  if(position===climb.end){set('summit');api.win(hero[0],hero[1])}
  else set('free');
 }
 function roam(x,y){
  if(pass||city||state==='gone'||dock&&x>725||land&&x<365)return;
  const left=land?402:81;
  const right=dock?713:fresh?(mine?833:boss?cleared()?836:641:cleared()?958:634):enc&&state!=='won'?ex-136:back&&state!=='won'?493:1191;
  const deck=dock&&x>348||land&&x<679;
  const tx=clamp(x,fresh?(team.count===2?234:112):left,right),ty=clamp(y,deck?538:fresh&&(boss||mine)?601:559,deck?554:fresh?639:641),s=fresh?(cleared()?'won':'free'):state;
  walk([[tx,ty]],()=>set(s),303,false,'roam');
 }
 function engage(){
  if(state==='won'){
   if(fresh){const age=t-since;if(!boss)set('exit');fresh.leave(next,age);return}
   if(!paths[id])return;
   if(mine){
    walk([[673,592]],()=>{
     stepCart=true;api.sound('switch');walk(paths[id],next,254,true,'exit')
    },258,false)
   }else walk(paths[id],next,314,true,back?'enter':'exit');
   return;
  }
  if(dock){
   const deck=[[395,550],[687,546]].filter(p=>p[0]>hero[0]);
   walk([...deck,[786,551,24],seats(boat)[0].slice(0,2)],()=>{set('sail');api.win(839,493);api.sound('whoosh')},263,true,'board');
  }else if(enc){
   const tx=mine?(fresh?832:855):land?750:fresh?489:484;
   if(fresh&&!mine)api.talk?.effect(id==='ledge'?'kridla':'kamen',.25);
   walk([[tx,fresh?(mine?594:605):mine?584:592]],()=>{face=1;hero[2]=1;if(actualMine)startMining();else if(fresh&&!mine&&api.openBattle)startBoard();else set(fresh&&!mine?'ready':'math');api.sound('switch')},270,false);
  }else if(gate){
   if(back){
    const roll=()=>walk([[590,594]],()=>{delivered=true;set('open');api.sound('switch');api.burst(831,373,'#ffdd9b',41)},191,false,'deliver');
    if(Math.abs(hero[0]-244)>2||Math.abs(hero[1]-595)>2)walk([[244,595]],roll,263,false);else roll();
   }else walk([[430,576]],()=>{set('trade');api.sound('bell')},249,false);
  }else if(id==='fork'){
   walk([[542,591],[309,572]],()=>{api.win(211,485);walk(paths.fork,next,271,true,'exit')},296);
  }
 }
 function down(x,y){
  if(board)return;
  if(pass)return onStairs(x,y);
  if(state==='web'){
   if(web.answer(x,y)){
    sealed=true;offerSkip();save();set('seal');
   }return;
  }
  if(state==='math'){
   const i=choices.findIndex(u=>Math.abs(x-u)<70&&Math.abs(y-choiceY)<42);
   if(i<0){if(y<341)help=t+3;return}
   const q=Q();
   if(q.values[i]!==q.result){bad=i;badAt=t;help=t+3;api.fail(choices[i],choiceY);return}
   bad=-1;help=-1;
   last={q,index:done,hit:(done+1)%batch===0||done+1===total,fox:!mine&&Math.floor(done/batch/(team?.count||1))%2===1};
   done++;save();if(done===total)offerSkip();impact=false;set('answer');api.sound('tap');
   api.burst(choices[i],choiceY,'#fff797',10);return;
  }
  if(fresh&&['free','won','roam','walk','exit'].includes(state)){
   const current=cleared()?'won':'free';
   const backwards=fresh.canBack(x,y);
   const seal=(mine||boss&&cleared())&&fresh.onSeal(x,y);
   const use=fresh.click(current,x,y);
   if(!backwards&&!seal&&!use&&y<510)return;
   if(!fresh.cancelDoor(t))return;
   way=null;onEnd=null;set(current);
   if(seal){fresh.inspectSeal(t);return}
   if(backwards){
    set('exit');fresh.leave(()=>api.travel(id==='ledge'?'fork':'bridge'),0,true);return;
   }
   if(use){api.sound('tap');engage()}else roam(x,y);
   return;
  }
  if(state!=='free'&&state!=='won')return;
  const target=spot();if(!target)return;
  const [tx,ty]=target;
  const hot=Math.abs(x-tx)<93&&Math.abs(y-ty)<133;
  const action=state==='won'?(mine?x<669:back?x>623&&x<1043:id==='gate'?x<291:x>736):
    enc?x>ex-127&&x<ex+178&&y>ey-eh-150&&y<ey+64:
    gate?x>(back?239:378)&&x<1060&&y>291:dock?x>717&&y>321:id==='fork'?x<634:pass;
  if(hot||action){api.sound('tap');engage();return}
  if(y>484)roam(x,y);
 }
 function tick(dt){
  const u=age();
  if(pass){if(state==='passage')stepStairs(dt);return}
  if(state==='listen'){
   // An early tap is the fight request. Do not lose it, start twice, or
   // wait for a silent context when the family turns off sound mid-line.
   if(!api.talk?.active||!api.audible?.()||u>12)startBoard(true);
   return;
  }
  if(way){
   hero=way.tr.at(u);fox=way.p.at(u-.132);face=hero[2];
   if(state==='roam'&&(land||dock))for(const p of [hero,fox]){
    p[0]=clamp(p[0],land?371:22,dock?720:1226);
    if(dock&&p[0]>348||land&&p[0]<679)p[1]=clamp(p[1],538,556);
   }
   if(u>=way.span){way=null;const fn=onEnd;onEnd=null;fn()}
   return;
  }
  if(state==='moor'){
   boat=124+110*ease(u/1.03);[hero,fox]=seats(boat);
   if(u>1.07)walk([[404,549,22],[571,549],[694,574]],()=>set(cleared()?'won':'free'),231,true,'leave');
  }else if(state==='ready'&&u>=.62)set('math');
  else if(state==='settle'&&u>=.62){if(skipped)set('won');else praise(ex,ey-eh*.61)}
  else if(state==='seal'&&u>1.54){if(skipped)set('won');else praise(857,423)}
  else if(state==='sail'){
   boat=867+630*ease(u/2.95);[hero,fox]=seats(boat);
   if(u>2.66)next();
  }else if(state==='trade'){
   if(u>1.47){
    delivered=true;praise(433,510);
   }
  }else if(state==='open'&&u>1.92)praise(826,372);
  else if(state==='answer'){
   const hit=last.hit;
   if(!impact&&u>(hit?.50:.23)){
    impact=true;
    const [px,py]=mine?(fresh?fresh.chip(Math.floor(last.index/batch)):[932,490]):contact(enemy);
    if(actualMine&&last.quick){api.sound('bell');api.burst(px,py,'#f8ffed',32)}
    if(mine&&fresh&&hit)api.talk?.effect('kamen',.29);
    api.burst(px,py,hit?'#ffc348':'#78ffe9',hit?38:9);api.sound(mine?'stone':hit?'hit':'tap');
   }
   const switching=actualMine&&done<total&&last.owner!==nextOwner()-1;
   const finishAt=actualMine?shiftTime(hit,switching):hit?(mine?(fresh&&team.count===2&&done<total?1.92:1.32):1.04):.41;
   if(u>finishAt&&(!actualMine||acknowledged)){
    if(actualMine){
     if(done===total){set('stowing');board.finish()}
     else{set('math');board.next(nextOwner())}
    }else if(done===total){if(web&&!sealed)set('web');else if(fresh&&mine)praise(578,475);else if(fresh)set('settle');else praise(ex,ey-eh*.61)}
    else if(!mine&&hit&&done%4===0)set('reply');
    else set('math');
   }
  }else if(state==='reply'&&u>.68)set('math');
  if((state==='free'||state==='won')&&!pass){
   const dx=Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft'));
   const dy=Number(keys.has('s')||keys.has('ArrowDown'))-Number(keys.has('w')||keys.has('ArrowUp'));
   if(dx||dy){
    if(fresh&&mine&&cleared()){
     const lead=fresh.leader();
     if(lead)roam(lead.x+dx*63,lead.y+dy*34);
     return;
    }
    if(dx)face=dx;
    hero[0]=clamp(hero[0]+238*dt*dx,land?414:fresh&&team.count===2?234:90,dock?716:fresh?(mine?833:boss?cleared()?836:641:cleared()?958:634):enc&&state==='free'?ex-136:1160);
    hero[1]=dock&&hero[0]>348||land&&hero[0]<679?549:clamp(hero[1]+115*dt*dy,fresh&&(boss||mine)?601:557,629);
    hero[2]=face;
    fox=[mix(fox[0],clamp(hero[0]-face*59,land?363:22,dock?720:1230),clamp(dt*5)),mix(fox[1],hero[1]+7,clamp(dt*7)),face];
   }
  }
 }
 function dwarves(c,r,u){
  const given=delivered;
  const swaying=api.reduced?0:Math.sin(r*2);
  {
   const speed=state==='open'?ease(u/1.9):back&&given?1:0;
   api.glow(831,110,93,'#ffc460',Math.sin(PI*speed)*.65);
   for(const s of [-1,1])api.sprite('cog',830+s*228,226,56,56,s*speed*PI*3);
  }
  friend(c,api,'guard',1094,556,82,given?2:[0,1,1,0][Math.floor(r*1.38)%4]);
  const show=state==='free'||state==='walk';
  friend(c,api,'miner',back?983:508,565,85,show?(back?1:0):1,!back);
  if(back){
   const x=given?674+241*(state==='open'?ease(u/1.82):1):state==='deliver'?hero[0]+84:328;
   cart(c,x,604,6);
  }else{
   cart(c,689,591,0);
   if(!given)for(let i=0;i<6;i++){
    c.save();c.globalAlpha=.44;
    base(api,'ore',663+i%3*26,537-(i/3|0)*20,35,i%2,Math.sin(i)*.45);c.restore();
   }
  }
  if(!given){
   api.sprite('plaque',719,414,193,58);
   api.sprite('ore',679,414,45,43);label(c,'× 6',742,414,32);
  }
  if(!back&&state==='trade'){
   const q=ease(u/1.22);const a=mix(495,449,q),b=517-10*Math.sin(PI*q);
   api.glow(a,b,78,'#ffc554',.58);api.sprite('pick',a,b,67,72,q*.44);
  }
  if(!back&&given)api.sprite('pick',hero[0]+face*18,hero[1]-43+swaying,44,55,.24,face<0);
 }
 function cart(c,x,y,count){
  shadow(c,x,y,58);base(api,'cart',x,y+3,87);
  for(const sign of [-1,1])api.sprite('cog',x+sign*29,y-19,28,28,x/14);
  for(let i=0;i<count;i++)base(api,'ore',x-24+i%3*24,y-55-Math.floor(i/3)*18,33,i%2);
 }
 function mathBoard(c,r){
  const a=state==='answer',nextFox=Math.floor(done/batch/(team?.count||1))%2;
  drawMathBoard(c,api,r,{q:a?last.q:Q(),count:done,max:total,bad:t-badAt<.57?bad:-1,good:a,help:t<help,icon:mine?'pick':(a?last.fox:nextFox)?'foxpic':'fist'});
 }
 function trail(c,r,u){
  if(mine){
   const hit=state==='answer'&&last.hit;
   const cx=stepCart?hero[0]-84:589;
   const count=skipped?6:clamp(Math.floor(done/batch)-(hit&&u<1.17?1:0),0,6);
   cart(c,cx,stepCart?hero[1]+10:602,count);
   if(hit&&u>.51&&u<1.17){
    const a=clamp((u-.51)/.66),[sx,sy]=seam[count],x=mix(sx,cx+(count%3-1)*25,a),y=mix(sy,540-18*(count/3|0),a)-157*Math.sin(a*PI);
    api.sprite('ore',x,y,38,38,a*4);api.glow(x,y,45,'#ffd66c',.4);
   }

   if(!cleared()||hit)api.glow(997,473,89,'#ffa77c',.23+.085*Math.sin(3*r));
  }else if(!cleared()){
   if(enemy==='bee'&&done<total/2)beast(c,api,enemy,ex+111,ey-23,eh*.87,r+1.48);
   beast(c,api,enemy,ex,ey,eh,r);
  }else if(boss)beast(c,api,enemy,ex,ey,eh,r,0,true);
  if(web){
   // Each traveller passes under the beam at their own pace.
   const behind=p=>state==='exit'&&p[1]<533;
   people(c,behind);
   web.barrier(c,r,state==='seal'?ease((u-.56)/.89):sealed?1:0);
   people(c,p=>!behind(p));
  }else people(c,p=>!land||p[0]>=336);
  if(mine&&(state==='math'||state==='answer'))mathBoard(c,r);
 }
 function people(c,test=()=>true){
  const u=t-since;
  if(team){
   const active=(Math.floor((state==='answer'?last?.index??done:done)/batch)%team.count);
   const base=hero[0],Y=hero[1],dir=hero[2]||face;
   const inGate=back&&['enter','gone'].includes(state);
   const walking=!!way||!!keys.size&&(state==='free'||state==='won');
   // The party follows the same line into the pass. On flat ground they
   // alternate between two lanes. The miner steps up on her own turn.
   const actors=[];
   for(let p=0;p<team.count;p++)for(const pet of [false,true]){
    let x,y;
    const slot=(p===active?0:2)+Number(pet);
    const working=mine&&['answer','math'].includes(state);
    if(inGate){
     const lag=.125*slot;
     const anchor=way?.tr.at(Math.max(0,u-lag))||hero;
     const lane=ease((anchor[0]-590)/176);
     x=anchor[0]+mix(-(p?129:0)-(pet?61:0),p?39:-39,lane);
     y=anchor[1]+mix((p?34:0)+(pet?5:0),pet?34:0,lane);
    }else if(mine&&state==='exit'&&stepCart){
     x=base+slot*69;y=Y+(p?17:0)+(pet?5:0);
    }else if(working){
     x=(p===active?860:486)-Number(pet)*75;
     y=581+(p===active?0:43)+(pet?6:0);
    }else{
     const mid=clamp(base,244,1074);
     x=mid-(p?129:0)-(pet?61:0);
     y=Y+(p?34:0)+(pet?5:0);
     if(back&&!delivered&&base<457&&x<320)y+=18;
    }
    const h=height(y)*(pet?.61:1);
    const actor={x,y,dir,player:p,fox:pet,h,moving:walking,time:t+p*.14+Number(pet)*.17};
    if(!test([x,y]))continue;
    if(inGate&&y<563&&!pet)actor.pose=4+Math.floor(t*11)%4;
    actors.push(actor)
   }
   for(const a of actors.sort((a,b)=>a.y-b.y)){
    const {x,y,h,player:p}=a,working=mine&&['answer','math'].includes(state)&&!a.fox&&p===active;
    if(working){
     const q=state==='answer'?clamp(u/(last.hit?.84:.40)):0,strike=ease((q-.24)/.35)-ease((q-.59)/.41);
     team.draw(c,{...a,pose:strike>.5?9:8,dir:1});
     c.save();c.translate(x+16,y-(strike>.5?18:32));c.rotate(-.67-.63*Math.sin(PI*clamp(q/.40))+.94*strike);api.sprite('pick',30,-34,86,101);c.restore();
     team.badge(c,p,x-12,y-h-25,17)
    }else if(!a.fox&&isFight&&!cleared()&&!walking)team.armed(c,a);
    else team.draw(c,a);
   }
   return;
  }
  for(const [a,f]of [[hero,false],[fox,true]].sort((a,b)=>a[0][1]-b[0][1])){
   if(!test(a))continue;
   const [x,y,d]=a,h=height(y)*(f?.634:1);
   const walking=way?(f?u>.132&&u<way.p.s+.132:u<way.tr.s):!!keys.size&&(state==='free'||state==='won');
   if(f){player(c,api,x,y,h,d||face,walking,true);continue}
   const riding=dock&&x>796||land&&x<308;
   const climbing=state==='enter'&&y<574||state==='exit'&&y<554&&!mine;
   const working=mine&&['answer','math'].includes(state);
   const victory=!skipped&&state==='won'&&(u<1.38||city);
   let pose=null;
   if(!walking){
    if(dock||land&&state==='moor')pose=12;
    if(gate&&state==='trade')pose=u<.8?8:11;
    if(city)pose=15;
    if(victory)pose=city&&u>1.5?15:14;
   }
   if(climbing)pose=4+(walking?Math.floor(t*11)%4:0);
   if(riding)pose=13;
   if(working){
    const cycle=state==='answer'?clamp(u/(last.hit?.84:.40)):0;
    const strike=ease((cycle-.24)/.35)-ease((cycle-.59)/.41);
    const bend=strike>.5;
    api.hero(x,y,h,1,false,bend?9:8);
    c.save();c.translate(x+(bend?16:15),y-(bend?18:32));
    c.rotate(-.67-.63*Math.sin(PI*clamp(cycle/.40))+.94*strike);
    api.sprite('pick',30,-34,86,101);c.restore();
   }else api.hero(x,y,h,d||face,walking,pose);
  }
 }
 function hikers(c){
  const walking=state==='passage';
  for(const p of [hero,fox]){
   const pet=p===fox,[x,y,d,h]=p;
   c.save();parapet(c,position-(pet?climb.lag:0));
   if(pet)api.fox(x,y,h*.634,d,walking);
   else{
    const pose=heading>0&&y<567?4+(walking?Math.floor(t*11)%4:0):null;
    api.hero(x,y,h,d,walking,pose);
   }
   c.restore();
  }
 }
 function draw(c,now,dt){
  t=now;time=api.reduced?0:t;tick(dt);
  const u=age(),r=time,target=spot();
  if(fresh&&state==='training'){fresh.backdrop(c,r);return}
  if(isFight&&['ready','math','answer','reply','settle'].includes(state)){
   const factor=state==='ready'?ease(u/.62):state==='settle'?1-ease(u/.62):1;
   battle(c,api,r,{enemy,state,u,last,done,total,factor,hero,turn:Math.floor((state==='answer'?last?.index??done:Math.max(0,done-Number(state==='reply')))/batch)%2});
   if(state==='answer'||state==='math')mathBoard(c,r);
   return;
  }
  if(fresh){
   fresh.draw(c,{state,u,t,r,hero,owner:actualMine?miner(done===total&&turns?turns-1:turns,team.count,rotationFrom)-1:null,walking:!!way||keys.size>0,way,done:mine&&skipped?total:done,batch,total,last,cleared:cleared(),help,next});
   if(mine&&!actualMine&&(state==='answer'||state==='math'))mathBoard(c,r);
   return;
  }
  const fragments=mine&&skipped?6:mine?Math.floor(done/batch)-(state==='answer'&&last.hit&&u<.51?1:0):0;
  landscape(c,api,r,id,fragments);
  if(id==='gorge'||id==='fork'){
   base(api,'sign',365,566,147);if(id==='fork')api.sprite('pick',339,499,47,38,-.2);
   if(id==='fork')api.glow(339,499,44,'#ffd885',.44+.14*Math.sin(r*4));
   base(api,'ore',96,478,54);base(api,'ore',129,493,38);
  }
  if(gate){
   const open=state==='open'?ease(u/1.9):back&&delivered?1:0;
   const inner=p=>(state==='enter'||state==='gone'&&back)&&p[1]<535;
   gatehouse(c,api,r,open,()=>people(c,inner));dwarves(c,r,u);people(c,p=>!inner(p));
  }else if(land||dock){
   const riding=p=>dock?p[0]>757:p[0]<336;
   skiff(c,api,r,boat,598,state==='sail'||state==='moor',()=>people(c,riding));
   if(land)trail(c,r,u);else people(c,p=>!riding(p));
  }else if(enc)trail(c,r,u);
  else{
   if(city){
    friend(c,api,'guard',877,573,84,state==='won'?2:0);
    friend(c,api,'miner',991,585,84,Math.floor(r*.6)%2);
    friend(c,api,'guard',254,565,70,2,true);
    if(state==='won')for(let i=0;i<32;i++)star(c,117+(i*215)%1073,186+((u*76+i*47)%403),2+Math.sin(i+4*r)*2);
   }
   if(pass){
    hikers(c);
    if(lit)lantern(c,api,r);
   }else people(c);
  }
  border(c,api,r,id);
  if(state==='web'||state==='seal')web.draw(c,t);
  if(target){
   const [x,y]=target;
   if(boss&&state==='free'){
    api.sprite('plaque',x,y-67,202,59);api.sprite('beetle',x-41,y-70,66,55);label(c,'× '+total,x+35,y-65,26);
   }
   cue(c,api,x,y,r,state==='summit'?-PI/2:0,help>t);
   if(help>t||Math.hypot(api.pointer.x-x,api.pointer.y-y-62)<90)api.glow(x,y+64,64,'#ffd453',.28);
  }
 }
 return {draw,down,detail(x,y){
  if(!board&&state==="math"&&Math.abs(choiceY-y)<51&&choices.some(cx=>Math.abs(cx-x)<74))return {x:640,y:188,w:133,h:78};
 },skipFight,pause:v=>board?.pause(v),dispose(){board?.dispose();team?.dispose()},hint(){help=t+4;web?.hint()},key(k,v){if(v)keys.add(k);else keys.delete(k)},debug(){
  return {state,done,total,skipped,practiceVictory,receipt,board:boardState,turns,quick:last?.quick,workOwner:actualMine?nextOwner():null,training:!!api.openBattle||actualMine,pair:team?.count===2,trail:fresh?.debug(),tablet:state==='web'?web.debug():null,target:spot(),hero,fox,boat,stop,...(pass?{position,destination,lit}:{}),q:state==='math'&&!actualMine?Q():null,choices,choiceY}
 }};
}
