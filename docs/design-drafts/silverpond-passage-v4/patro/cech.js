// K03 is a side door, not a mandatory stop on the way to the elevator.
import {clamp,ease,mix} from './atelier.js';
import {COLORS,drawBadge} from '../dvojice/crew.js';
export const guildImages=['guildMaster','guild-medal','guild-shield','guild-heal','guild-strike','guild-star','guild-lock','guild-paw'];
const badge={shield:'Štít',heal:'Léčení',strike:'Zásah'};
const controls={lesson:'guildLesson',trial:'guildTrial'};
import {bandOf,recordKey,pupil as get,firstBonus} from '../cech/zaznam.js';
const active=s=>s.world.pupil||0;
function choices(s){
 const saved=get(s,active(s));
 return saved?saved.next:{lesson:{ability:'shield'},trial:{examType:'fluency_challenge'},completed:[]};
}
export function schoolPress(s,key){
 const w=s.world;
 if(w.stairs)return;
 if(key==='guild-back')return 'closed';
 if(/^pupil-[01]$/.test(key)&&s.pair){
  w.pupil=Number(key.at(-1));w.won=false;s.fx('ozvena',.12);return
 }
 const mode=key==='guild-lesson'?'lesson':key==='guild-trial'?'trial':null;
 if(mode&&(choices(s)[mode]||mode==='trial'&&choices(s).practice)){
  w.stairs={mode,since:s.t};w.won=false;s.fx('retez',.13);s.keys.clear();
 }
}
function master(g,position){
 const a=g.host('guildMentor'),x=a.x+(position===1?-6:position===2?5:0);
 const src=g.getAsset('guildMaster'),side=Math.floor(src.width/2);
 g.c.save();g.c.fillStyle='#24141ab5';g.c.beginPath();g.c.ellipse(x,a.y,47,10,0,0,Math.PI*2);g.c.fill();g.c.restore();
 g.image('guildMaster',x,a.y+9,a.width,a.height,{base:true,cut:[position%2*side,(position>>1)*side,side,side]})
}
function portal(s,g,mode,target){
 const left=mode==='lesson',a=g.host(controls[mode]),b=g.host(left?'guildEmblemL':'guildEmblemR');
 const id='guild-'+mode,hot=[g.focus,g.hover,g.down].includes(id);
 const k=g.down===id?4:hot?-5:0;
 const key=target?left?'guild-'+target.ability:target.training?'guild-paw':'guild-star':'guild-lock';
 if(target){
  const color=left?'#64eeff':'#ffb529';
  g.light(a.x,a.y+52,a.width*.75,color,(hot?.51:.23)+.09*Math.sin(3*s.t+(left?0:3)));
  for(let i=0;i<5;i++){
   const t=(s.t*.5+i*.2)%1;
   g.light(a.x+.25*a.width*Math.sin(t*7+i),a.y+112-t*123,14,color,Math.sin(t*Math.PI)*.68)
  }
  g.button(id,left?'Lekce · '+badge[target.ability]:target.training?'Procvičení':'Cechovní zkouška',a.x,a.y,a.width,a.height);
 }
 g.image('guild-medal',b.x,b.y+k,b.width,b.height,{glow:target?hot?15:6:0});
 g.image(key,b.x,b.y+k,b.width*.75,b.height*.75);
}
function members(s,g,mode,amount){
 const team=[],whose=active(s);
 for(let i=0;i<(s.pair?2:1);i++){
  const h=g.host(i?'guildPartyB':'guildPartyA'),selected=i===whose;
  const col=COLORS[g.looks[i].color].hex;
  const b=mode&&g.host(controls[mode]),dir=b&&selected?Math.sign(b.x-h.x):i?-1:1;
  // The farther staircase is behind the waiting partner. Take one
  // step towards the foreground so the passing fox remains in view.
  const cross=!selected&&(mode==='trial'&&whose===0||mode==='lesson'&&whose===1);
  const aside=cross?ease(amount/.32)*(1-ease((amount-.65)/.35)):0;
  const x=h.x+(i?-24:16)*aside,y=h.y+(i?66:34)*aside;
  if(!mode){
   if(s.pair)g.button('pupil-'+i,'Hráč '+(i+1),x,y-h.height*.4,h.width,h.height);
   if(selected||g.hover==='pupil-'+i)g.light(x,y-34,h.width*.54,col,selected?.56:.26);
   if(s.pair)drawBadge(g.c,i,g.looks[i].color,x+(i?38:-36),y-121,selected?23:16);
  }
  for(const fox of [false,true]){
   const k=selected?ease((amount-(fox?.11:0))/.89):0;
   const dest=b?b.x+(i?1:-1)*10:x;
   const feet=fox?y+6:y;
   const hall=b?b.y+b.height*.5-5:feet;
   // Approach the foot of the stairs, then climb into the same arch.
   const run=ease(k/.61),rise=ease((k-.55)/.45);
   const from=x+(fox?1:-1)*(i?-1:1)*44;
   const px=mix(mix(from,dest+(from-x)*.45,run),dest+dir*27,rise);
   const py=mix(feet,hall,run)-rise*102;
   team.push({player:i,fox,x:px,y:py,h:(fox?60:106)*(1-.36*k),moving:k>0&&k<1||aside>0&&aside<1,
    dir:s.world.stairs?.back&&selected?-dir:dir,opacity:1-ease((k-.80)/.20),time:g.t+.11*team.length})
  }
 }
 g.party(team);
}
export function schoolView(s,g,intro=false){
 const w=s.world,d=w.stairs,now=choices(s);
 g.backdrop('K03');
 const t=s.t-w.since;
 const p=d?clamp((s.t-d.since)/(s.reduced?.32:1.04)):0;
 const k=d?.back?1-p:p;
 let pose=w.won?3:0;
 if(intro)pose=t<.21?0:t<1.17?1:t<2.17?2:3;
 if(d)pose=d.mode==='lesson'?1:2;
 else if(g.hover==='guild-lesson')pose=1;
 else if(g.hover==='guild-trial')pose=2;
 g.light(773,438,95,'#ffb955',.27+.05*Math.sin(g.t*7));
 master(g,pose);
 portal(s,g,'lesson',now.lesson);
 portal(s,g,'trial',now.trial||(now.practice?{training:true}:null));
 members(s,g,d?.mode,k);
 const back=g.host('guildBack');
 if(!d&&!intro){
  g.image('guild-paw',back.x,back.y+(g.down==='guild-back'?3:0),68,68,{glow:g.hover==='guild-back'?15:6});
  g.button('guild-back','Zpět do cechu',back.x,back.y,back.width,back.height);
 }else if(d){
  g.hits.length=0;
  if(k>.78){
   const c=g.c;c.save();c.fillStyle='#080916';c.globalAlpha=ease((k-.78)/.22);c.fillRect(0,0,1280,720);c.restore();
  }
  if(p===1){
   if(d.back){w.stairs=null;w.since=s.t}
   else if(!d.open){
    d.open=true;const i=active(s),prior=get(s,i);
    s.visitSchool({index:i,outfit:g.looks[i],band:bandOf(s,i),previous:prior?.previous,mode:d.mode==='trial'&&!now.trial?'practice':d.mode},result=>{
     if(result){
      (s.trip.schoolhouse??={})[recordKey(s,i)]=result;
      w.won=(result.next.completed.length>(prior?.next.completed.length||0)||result.next.attack>(prior?.next.attack??firstBonus));
      if(w.won)s.fx('odil');
     }
     d.back=true;d.since=s.t;
    });
   }
  }
 }
 if(intro){
  const c=g.c;c.save();c.fillStyle='#07090fc9';c.fillRect(0,0,1280,33);c.fillRect(0,687,1280,33);c.restore()
 }
}
export function guildInfo(s){
 const i=active(s),next=choices(s),lesson=next.lesson?.ability;
 const hint=lesson?'Vlevo · '+badge[lesson]:next.completed.length===3?'Všechny lekce dokončeny':'Další lekci zpřístupní lepší útok';
 const test=next.trial?'Vpravo · '+(next.trial.examType==='mastery_challenge'?'Mistrovská zkouška':'Cechovní zkouška')
  :next.practice?'Vpravo · Procvičení '+next.practice.subAtomId:next.mastery==='mastery'?'Zkoušky dokončeny':'Další zkouška po procvičení';
 return (s.pair?'Hráč '+(i+1)+' · ':'')+hint+' · '+test;
}
