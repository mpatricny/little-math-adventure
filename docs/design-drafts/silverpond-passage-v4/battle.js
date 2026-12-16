import {base,clamp,ease,mix,PI,shade,shadow,star} from './scenery.js';
import trail from './stezka/scenes.json' with {type:'json'};
import {beast,player} from './actors.js';

// The trail keeps its actors where the encounter began. This stage owns the
// combat camera, ground, actor sizes and contact points for all five encounters.
const sizes={crab:145,leaf:149,ram:188,bee:152,bug:221};
const target=921,feet=591;
export function contact(enemy){
 return [target,enemy==='bee'?feet-135:feet-sizes[enemy]*.52];
}
function backdrop(c,api,t,enemy){
 if(api.trail){api.trail.backdrop(c,t);return}
 const cave=enemy==='bug',shore=enemy==='crab',woods=enemy==='leaf';
 if(shore||woods){
  api.sprite(shore?'lakeArena':'glade',640,360,1320,745);
  if(shore)for(let i=0;i<16;i++){
   const a=t*1.6+i*4.28;
   star(c,35+i*81,453+Math.cos(i)*20,Math.max(0,Math.sin(a))*6,'#d0fff9');
  }
 }else{
  if(cave){
   api.sprite('grotto',640,360,1300,740);
   base(api,'roof',640,152,239);
   for(const side of [-1,1]){
    base(api,'crag',640+side*685,594,686,side<0);
    base(api,'crystal',640+side*533,539,184,side>0);
   }
  }else{
   const high=enemy==='bee';
   shade(c,0,720,high?'#4657ad':'#1679ce',high?'#ffd88c':'#d0fbff');
   for(let i=0;i<5;i++)base(api,'cloud',((t*(4+i)+330*i)%1770)-238,162+(i%3)*95,180,i%2);
   base(api,high?'alps':'gorge',high?191:695,586,high?495:445,high);
   shade(c,341,242,'#ffc58500',high?'#eea47a94':'#f8e1c468');
   for(const side of [-1,1])base(api,'cliffRock',640+side*789,544,526,side<0);
  }
  api.sprite(cave?'pave':'grit',640,619,1555,218);
  shade(c,511,210,'#4d281d79','#562c240a');
  if(cave)shade(c,0,720,'#23164344','#131a4f67');
  for(const side of [-1,1])base(api,cave?'mushroom':'bank',640+side*626,617,139,side>0);
 }
 shade(c,0,720,'#0c102852','#15093b00');
 for(let i=0;i<35;i++){
  const x=(t*(6+i%3)+i*313)%1280,y=490+Math.sin(t*.84+i)*35-(i*131%412);
  shadow(c,x,y,2,2,cave?'#88faff8a':'#ffe9959f');
 }
 shade(c,607,113,'#0d071800','#0d071851');
}
export function battle(c,api,t,{enemy,state,u,last,done,total,turn=0,factor=1,hero}){
 backdrop(c,api,t,enemy);
 const hit=state==='answer'&&last.hit,fox=hit&&last.fox;
 const charge=state==='reply'?clamp(u/.67):0;
 const recoil=hit?clamp((u-.48)/.54):0;
 const push=Math.sin(PI*charge)**2,away=Math.sin(PI*recoil);
 const x=target+away*28-push*354;
 const size=sizes[enemy];
 const converging=factor!==1;
 if(converging&&api.trail){
  if(enemy==='bee'){
   for(const [i,[a,b,h]] of trail.ledge.enemies.entries()){
    const leaving=state==='settle'&&done>=total/2;
    if(leaving&&i===0)continue;
    beast(c,api,enemy,mix(a,i&&!leaving?1101:target,factor),mix(b,i&&!leaving?feet-69:feet,factor),mix(h,i&&!leaving?size*.84:size,factor),t+i*1.48);
   }
  }else{
   const [a,b,h]=trail.guardian.enemy;
   beast(c,api,enemy,mix(a,target,factor),mix(b,feet,factor),mix(h,size,factor),t);
  }
 }else if(enemy==='bee'){
  // One wasp breaks away while the other flies down from the rear.
  const half=Math.ceil(total/2);
  const swap=done<half?0:done===half&&hit?ease((u-.52)/.49):1;
  if(swap<1){
   beast(c,api,enemy,1101-180*swap,feet-69*(1-swap),size*(.84+.16*swap),t+1.48);
   beast(c,api,enemy,x+498*swap,feet-108*swap,size,t,recoil,false,charge);
  }else beast(c,api,enemy,x,feet,size,t+1.48,recoil,false,charge);
 }else beast(c,api,enemy,x,feet,size,t,recoil,false,charge);
 const w=enemy==='bug'?234:190;
 const barX=enemy==='bee'?997:target-w/2,barY=enemy==='bee'?237:350;
 c.save();c.globalAlpha*=factor;
 c.fillStyle='#281e2c';c.strokeStyle='#edbc67';c.lineWidth=2;
 c.beginPath();c.roundRect(barX,barY,w,16,8);c.fill();c.stroke();
 const length=(w-8)*(1-done/total);
 if(length>0){
  c.beginPath();c.roundRect(barX+4,barY+4,length,8,4);
  c.fillStyle=enemy==='bug'?'#f689ef':'#f18a5a';c.fill();
 }
 c.restore();
 const advance=hit?ease(u/.39)-ease((u-.65)/.36):0;
 if(api.party){
  const cast=api.party;
  // Fixed lanes avoid swapping the party at each hand-off. A fox goes
  // around its partner on the closer lane. Only the back fox needs to vault.
  for(let p=0;p<cast.count;p++){
   const active=cast.count===1||p===turn;
   const pair=cast.count===2;
   const X=pair?(p?184:407):407,Y=pair?(p?657:539):609,H=pair?(p?125:117):137;
   if(active&&!converging)cast.badge(c,p,X-10,Y-H-28,22);
   for(const pet of [false,true]){
    const strike=active&&hit&&pet===fox,step=strike?advance:0;
    const x=mix(X-(pet?116:0),target-(pet?123:152),step);
    const near=pair&&p===1;
    const peak=near?Math.sin(PI*clamp((x-X+116)/236)):0;
    const dodge=pet?near?-peak*155:Math.sin(PI*clamp((x-X+116)/240))*68:0;
    const impact=ease((step-.56)/.44);
    const y=mix(Y+(pet?13:0),feet,impact)-Math.sin(step*PI)*(near?4:18)+dodge-(enemy==='bee'?45:0)*impact;
    const a={player:p,fox:pet,x,y,h:H*(pet?.57:1),moving:strike,dir:strike&&u>.78?-1:1,time:t+.2*p,attack:strike?(u-.29)/.48:-1};
    if(converging){
     a.x=mix(hero[0]-131*p-65*Number(pet),a.x,factor);
     a.y=mix(hero[1]+31*p+6*Number(pet),a.y,factor);
     a.h=mix(pet?47:80,a.h,factor);
     a.dir=state==='ready'?-1:1;
     a.moving=true;
    }
    if(pet||converging)cast.draw(c,a);else cast.armed(c,a);
    if(pet&&strike&&u>.42&&u<.72)api.glow(x+55,y-51,89,cast.color(p).hex,.59);
   }
  }
  return;
 }
 for(const [pet,x,y,h] of [[false,383,feet,157],[true,206,feet+30,98]]){
  const active=hit&&pet===fox;
  if(!active){player(c,api,x,y,h,1,false,pet);continue}
  const px=mix(x,target-(pet?123:152),advance);
  const py=mix(y,feet,advance)-Math.sin(advance*PI)*23-(enemy==='bee'?45:0)*advance;
  player(c,api,px,py,h,u>.78?-1:1,true,pet,u<.29?-1:(u-.29)/.48);
  if(pet&&u>.42&&u<.72)api.glow(px+55,py-51,89,'#3be5ed',.59);
 }
}
