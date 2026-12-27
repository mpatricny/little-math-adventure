import {roomCue} from '../pribeh/tema.js';
import floorPlan from './scenes.json' with {type:'json'};
import {attachWorkshopClock} from './cas.js';
import {rememberWork,recoverWork} from './rozdelano.js';
import {cityKeys} from '../revize/cesta.js';
import {routeLink} from '../stezka/prejezd.js';
import {tripHost,tripMuted,reviewStore,studyClock} from '../pribeh/zaznam.js';
import {activityDesk,useBoards,measures} from './zkouska.js';
import {touchDetail} from '../priblizeni.js';
import {openTablet,projectMeasurement} from './deska.js';
import {changeLooks} from './satna.js';
import {openChamber} from './komora.js';
import {guildInfo} from './cech.js';
import {boardProgress} from './vystroj.js';
import {school} from './cviceni.js';
import {battleBrief,drills,disposeActions} from './pult.js';
import {prepareArmour} from '../dvojice/armour.js';
import {loadLooks} from '../dvojice/crew.js';
import {SceneBuilder,Stage,decode,W,H,clamp,smooth} from './atelier.js';
import {taskFor,jobs,inspectRound,answerFor} from './program.js';
import {attach,drawPart,fitting,materials,tryPart} from './vazby.js';
import {brake,balance} from './stroje.js';
import {canSoothe,completeRoom,enterRoom,openGuildHall,goWorld,independent as direct,worldFrame,worldImages,battleFloor} from './svet.js';
import {station} from './sachta.js';
import {canWalk,reopenTrip,beginTrip,snapshot,checkpoint} from './pruchod.js';
import {stamp} from './dilna.js';
import {cart,cartContext} from './prevoz.js';
import {surveyBlocks as blocks,lastRail} from './rozvaha.js';
import {optics,seals,sealCount} from './sklo.js';
import {hooks,cipher} from './doly.js';
import {web} from './ozvena.js';
import {dubbing} from '../pribeh/dabing.js';
import {speechAt} from '../pribeh/repliky.js';
import {cuts} from '../scenar/strih.js';
import {returns} from '../scenar/returns.js';
import {beats} from '../scenar/rezie.js';
const {events,rooms,dialogue,art}=window.scenario;
const systems={brake,balance,blocks,stamp,cart,number_web:web,rubble:optics,hooks,cipher,pulses:optics,optics,seals,lastRail};
const workshop=typeof location!=='undefined'&&new URLSearchParams(location.search).has('dilna');
const settings=typeof location!=='undefined'?measures():new URLSearchParams();
const level=k=>[1,2,3].includes(+settings.get(k))?+settings.get(k):2;
const bandFrom=n=>({5:'A',8:'B',10:'C',20:'E'})[Number(n)]||'C';
const defaults={tier:level('uroven'),secondTier:level('uroven2'),seed:0,band:bandFrom(settings.get('obor')),secondBand:bandFrom(settings.get('obor2')||settings.get('obor')),pair:false,muted:false};
// Only the author can override a drill. Keep this with the current walkthrough,
// never in a child's save, and never reconstruct a new seed after a reload.
const bands=[['A','Do 5'],['B','Do 8'],['C','Do 10'],['D','Do 20 bez přechodu'],['E','Do 20']];
const previewOptions='patro.nastaveni.v1';
const editorStore=()=>typeof window==='undefined'||tripHost()?null:reviewStore();
function recallSettings(){
 let saved;
 try{saved=JSON.parse(editorStore()?.getItem(previewOptions)??'null')}catch{return}
 if(!saved)return;
 for(const k of ['band','secondBand'])if(bands.some(([b])=>b===saved[k]))defaults[k]=saved[k];
 for(const k of ['tier','secondTier'])if([1,2,3].includes(saved[k]))defaults[k]=saved[k];
 if(Number.isSafeInteger(saved.seed)&&saved.seed>=0)defaults.seed=saved.seed;
 defaults.muted=saved.muted===true;
}
function saveSettings(){
 const {tier,secondTier,seed,band,secondBand,muted}=defaults;
 editorStore()?.setItem(previewOptions,JSON.stringify({tier,secondTier,seed,band,secondBand,muted}));
}
recallSettings();
export const previewable=canWalk;
const label=id=>returns[id]?.[0]||events[id]?.name||'';
const href=id=>previewable(events[id])?(defaults.pair?'#dva/':'#hra/')+id:'#'+id;
const results={N01:'relief-volny',N02:'schody-cele',NX:'sklad-bez-stitu',N04:'lavice-cocka',N05:'archiv-sklo',N06:'uzel-svit',G00:'brana-chodba',D01:'remesla-nahore',D03:'most-cely',D04:'konec-koleji',D05:'splaz-volny',D06:'jezero-hub',DX:'ulita-poklad',M01:'med-nalez',M02:'pumpa-proud',M03:'odstavene',M05:'M05',M06:'topime',MX:'truhla-po',K01:'K01','K01-spojky':'spojky',P01:'chodba-volna',P02:'lavka-hotova',P04:'kolo-drzi',P05:'uvolneno-modre',P06:'ozvena',BX:'znameni-kralovny','P00-zvon':'medenec'};
const rewards={N01:'runeHammer',N02:'clamp',N04:'clamp',N05:'lamp',N06:'handLens',G00:'sealStar',D01:'runeHammer',D03:'clamp',D04:'serviceWheel',D05:'tip',D06:'handLens',DX:'fossilGrip',NX:'shield-star',M02:'lamp',M06:'runeHammer',M05:'tip',MX:'ingot',K01:'newPick',P01:'greenRock',P02:'pad',P03:'loaded',P04:'pin',P05:'worker',P06:'scarab',BX:'scarab'};
const holdEntry=new Set(['P03-obhlidka','N01','N04','NX','DX','D02','D07','S00-domu','R01-domu','T02-domu','Z00']);
const entryCue=id=>id==='N06'?'signal':'start';
const before={N06:['start'],N04:[],K01:['start','forge'],'K01-spojky':['start','pin','forge'],P01:['start','dig'],P02:['start'],P03:['start'],P04:['start','fit'],P05:['start'],P06:['start'],BX:['start','ritual'],'P00-zvon':['beetles','start']};
const intro={
 K01:'Levou raznici otoč doprava. Brouk nad pravou zopakuje ukázku. Každé klepnutí přidá úder. Zlaté tečky už v materiálu jsou. Dokonči kladivem.',
 'K01-spojky':'Dvě spojky pro zlomenou kolej a pojistka do brzdy. Podívej se na obrázky nad lisem. Klepni na raznici nebo ji přetáhni doprava. Přičti k hotovým tečkám jen chybějící údery. Zadání ověř kladivem.',
 P01:'Vyber svítící kámen. Na pergamenu počítej, dokud nepovolí. Rychlý správný úder ubere víc. První tři kameny uvolní trať, další tři vydají rudu.',
 P02:'Sleduj malé plány shora. Mezi dvěma šipkami přesuň jedinou horní kostku. Otazník výšku neurčuje. Vyber odkud a kam, nebo kostku přetáhni. Pohled shora přepneš vlevo modrým kolem. Každý přesun potvrď zeleným kolem vpravo.',
 P03:'Čísla u kolejí jsou polohy, šipky na kamenech určují směr a délku jízdy. Jeď ke zlaté páce a přepni ji. Zacouvej k Brumovi, přelož čelisti jeřábem a svez každou dvojici zvlášť. Některé body je potřeba přejet a vrátit se k nim. Kámen použiješ jednou.',
 P04:'Ke každé výchozí hodnotě přidej chybějící počet zubů. Tlačítka pod oběma čelistmi mění jejich polohu. Vyzkoušej pojistku uprostřed. Po čtyřech dvojicích brzda drží.',
 P05:'Odkopej tři kameny nad nožkou uvízlé dělnice a další tři u úzké štěrbiny. Po každé vrstvě můžeš zvolit, kde budeš pokračovat.',
 P06:'Jedna barva přičítá vždy stejnou hodnotu. Zvol číslo a prázdné místo, nebo číslo přetáhni. Dvě cesty se musí shodnout. Zeleným tlačítkem ověříš ozvěnu.',
 BX:'Podle šipek odvoď i chybějící změny vedle sítě. Jedna barva a tvar znamenají stále stejný přírůstek. Číslo lze použít opakovaně.',
 'P00-zvon':'Vyvaž prázdnou kabinu. Malý brouk přidá jednu jednotku a velký dvě. Klepnutím ho přivoláš nebo vrátíš. Až budou obě čísla stejná, zazvoň.'
};
const layout=id=>{
 const family=tripHost()?.town&&tripHost()?.expedition?.puzzleProfiles;
 if(family?.length){
  const players=family.map(p=>({band:p.band,tier:p.tier}));
  const index=id==='K01-spojky'&&players.length===2?1:0;
  return {...players[index],seed:0,...players.length===2&&{players}};
 }
 return {tier:defaults.tier,seed:defaults.seed,band:defaults.band,...defaults.pair&&{players:[{band:defaults.band,tier:defaults.tier},{band:defaults.secondBand,tier:defaults.secondTier}]}};
};
const voices=dubbing(dialogue,(take)=>{if(onSpeech&&take)onSpeech(take)},{bed:'town'});
let onSpeech;
export function tryLink(e){
 if(!previewable(e))return '';
 const link=location.protocol!=='file:'&&!workshop&&cityKeys.includes(e.id)?'Pruchod.html?start='+e.id:'#hra/'+e.id;
 return '<a class="tryRoom" href="'+link+'"><span>▶</span> '+(jobs[e.id]?'Vstoupit k hlavolamu':'Živý průchod')+'</a>'
}
const note=(id,task)=>task?intro[id]||task.brief:returns[id]?.[1]||beats[events[id].area]?.[1]||rooms[events[id].area].goal||'';
function drawWorld(g,s){
 const {e}=s;
 const clip=s.words[s.word],id=clip.key;
 g.backdrop(id,.02);
 if(id==='shot-medenec-zima'&&e.id==='M00')station(g,'M00',s.directFlags);
 if(id==='shot-K00'&&e.id==='K00'){
  const a=g.host('pythia'),close=s.advice||g.hover==='pythia';
  g.light(a.x,a.y-54,close?94:51,'#a962f5',close?.63:.26);
  g.image('sage',a.x,a.y,135,a.height,{base:true,flip:-1});
  if(e.id==='K00'&&!s.asked)g.words('?',a.x,a.y-a.height-25+Math.sin(g.t*3)*3,close?39:31,'#f1befb');
  if(e.id==='K00')g.button('pythia','Za Pythií',a.x,a.y-a.height/2,125,141);
 }
 if(id==='shot-K02'&&e.area==='K02')g.image('merchant',566,546,177,142,{base:true});
 if(id==='shot-K01')g.image('smithWoman',713,550,180,146,{base:true});
 if(id==='shot-hlasitka'||id==='shot-kos-detail')g.light(331,256,118,'#fab05c',.19+.08*Math.sin(5*g.t));
 if(id==='shot-zvon-uvizly')g.light(615,508,100,'#ffb83d',.25+.13*Math.sin(g.t*3));
 if(id==='shot-kolo-prazdne')g.light(650,270,173,'#fbd461',.14+.09*Math.sin(g.t*3));
 if(id==='shot-zlom')g.light(791,632,84,'#ff9b37',.55+.21*Math.sin(g.t*3));

 const walking=s.path;
 if(walking&&walking.length){
  const first=walking[0][0],last=walking.at(-1)[0],p=s.hero;
  const dir=Math.sign(p.dest-p.x);
  const x=p.x+(dir*Math.min(Math.abs(p.x-p.dest),s.dt*286));
  if(dir){p.dir=dir;p.x=x}
  if(s.canWalk.includes(id)){
   const wide=e.area==='K00',narrow=e.area==='P02';
   const coords=s.pair?(wide?[[-140,-10],[-45,-7],[39,18],[121,24]]:[[-120,0],[-46,7],[37,0],[111,7]]):[[-46,0],[45,8]];
   // On the terrace either pair can be steered independently. The fox stays
   // in its own lane, without swapping places through its partner on turns.
   const separate=wide&&s.pair&&s.positions;
   if(separate){
    for(const [j,lane] of separate.entries()){
     const key=j?Number(s.keys.has('ArrowRight'))-Number(s.keys.has('ArrowLeft')):Number(s.keys.has('KeyD'))-Number(s.keys.has('KeyA'));
     if(key)lane.dest=lane.x+key*346*s.dt;
     const min=first+88,max=last-82;
     lane.dest=clamp(lane.dest,min,max);
     const step=clamp(lane.dest-lane.x,-s.dt*320,s.dt*320);
     lane.x+=step;lane.moving=!!step;if(step)lane.dir=Math.sign(step);
    }
   }
   const shift=separate?clamp((200-Math.abs(separate[0].x-separate[1].x))/151):0;
   const actors=coords.map(([dx,dy],i)=>{
    const player=i>>1,fox=!!(i%2),ind=separate?.[player],pos=ind?ind.x+(fox?42:-42):x+dx;
    const over=ind?(player?Math.min(657,g.builder.y(pos)+24+shift*84-(pos>666?shift*(pos-666)*.45:0)):g.builder.y(pos)-14-shift*18):g.builder.y(pos)+dy;
    const y=ind?Math.min(over,707-Math.max(0,pos-402)*.343):over;
    const h=(narrow?82:wide?109:96)*(fox?.575:1);
    return {fox,x:pos,y,h,player,dir:ind?.dir||p.dir,moving:ind?ind.moving:!!dir,time:g.t+.085*i,pose:s.advice&&!fox?8:undefined}
   });
   g.party(actors)
  }
  if(p.action&&Math.abs(p.x-p.dest)<1){
   p.action=false;s.advice=true;s.ask();
  }
 }
 if(s.word<s.words.length-1){
  const at=g.host('go');
  g.button('tell','Další záběr',at.x,at.y,99,99,'▶','go');
 }else{
  const at=g.host('go');g.button('next','Další návštěva',at.x,at.y,99,99,'→','go');
 }
}
function drawSuccess(s,g){
 const time=s.t-s.began,id=s.id,im=results[id];
 if(id==='P03'){
  cart.draw(s,g);const at=g.host('go');g.button('next','K brzdě',at.x,at.y,106,106,'→','go');return;
 }
 g.backdrop(id==='P02'?time<5.15?'lavka-cela':time<7.6?'lavka-usi':im:im);
 if(id==='P02'){
  const group=[],n=s.pair?4:2;
  for(let i=0;i<n;i++){
   const fox=i%2===0,player=i>>1;
   const move=clamp((time-i*.37)/3.88);
   // All four enter the narrow gangway in single file and stop on the far landing.
   const x=smooth(282-i*77,1114-i*75,move);
   group.push({player,fox,x,y:343+(fox?4:0),h:fox?44:78,moving:move>0&&move<1,dir:1,time:g.t+i*.16});
  }
  g.party(group);
  if(time<5.15)return;
  if(!s.found){s.found=true;s.speak('finish');s.fx('odil')}
  const at=g.host('chest');
  const lift=clamp((time-5.15)/.76);
  for(const k of [-1,1]){
   const x=at.x+k*(22+89*lift),y=at.y-100*lift;
   g.light(x,y,74,'#ffd663',.33+.18*Math.sin(g.t*3));
   g.image('pad',x,y,78,95,{flip:-k,glow:7});
  }
  g.flecks(at.x,at.y,time-5.1);
  if(time<7.6)return;
  if(!s.bat){s.bat=true;s.speak('bat');s.fx('kridla')}
  const fly=clamp((time-7.6)/1.21);
  const x=smooth(at.x,1193,fly),y=smooth(at.y,332,fly)-Math.sin(Math.PI*fly)*93+Math.sin(g.t*6)*4;
  g.image('bat',x,y,102,90,{angle:-.27+Math.sin(g.t*6)*.18,glow:8});
  if(fly<.8)return;
 }
 if(id==='P00-zvon'){
  const group=[];
  for(let i=0;i<(s.pair?4:2);i++){
   const x=smooth(290+i*78,425+i*84,time/1.82);
   group.push({player:i>>1,fox:!!(i%2),x,y:g.builder.y(x)+(i%2)*8,h:i%2?54:98,moving:time<1.82,dir:1,time:g.t+.17*i});
  }
  g.party(group);
 }
 if(id==='P01')for(const [i,x] of [487,640,793].entries()){const y=smooth(266,354,(time-i*.18)/.5);g.light(x,y,157,'#71ead0',.46);g.image('greenRock',x,y,141,136,{angle:(i-1)*.25,glow:10})}
 const item=rewards[id];
 if(item&&!['P01','P02','P03','P04','P05','P06','BX'].includes(id)){
  const a=g.host('reveal');g.light(a.x,a.y,202,'#ffbf3c',.6);
  g.image(item,a.x,a.y,212,190,{glow:23});
 }
 g.flecks(640,350,time,true);
 if(id==='P04'&&time>2.1)g.light(977,415,131,'#6fb9ff',.4);
 const at=g.host('go');g.button('next','Pokračovat',at.x,at.y,106,106,'→','go');
}
function selectors(second,task){
 const player=defaults.pair?(second?'B · ':'A · '):'';
 const level=second?'secondTier':'level',band=second?'secondBand':'band';
 const field=(id,name,values,value)=>'<select aria-label="'+player+name+'" id="'+id+'">'+values.map(([k,label])=>'<option value="'+k+'" '+(value===k?'selected':'')+'>'+player+label+'</option>').join('')+'</select>';
 return (task?field(level,'Obtížnost',[[1,'Zaučení'],[2,'Procvičování'],[3,'Pokročilé']],second?defaults.secondTier:defaults.tier):'')+
  field(band,'Číselný obor',bands,defaults[band]);
}
function buildPreview(id,task){
 const e=events[id],fight=id==='P03-obhlidka'||(!id.includes('-')&&id!=='P03'&&rooms[e.area].battle);
 const nav=(next,n)=>workshop&&next?'<a class="pathNav" href="'+href(next)+'" title="'+label(next)+'">'+n+'</a>':'';
 const landing=!workshop&&!tripHost()&&Object.hasOwn(floorPlan.stations,e.area);
 return '<div class="authorLab" data-visit="'+id+'"'+(landing?' data-landing':'')+'><div class="labToolbar">'+nav(e.prev,'‹')+
  '<button data-help="skip" hidden title="Přeskočit (P)"></button><button data-help="speak">Přehrát hlas</button><button data-help="mute">'+(defaults.muted?'Zapnout zvuk':'Ztišit')+'</button>'+
  '<button data-help="pair" aria-pressed="'+defaults.pair+'">'+(defaults.pair?'Dva hráči':'Jeden hráč')+'</button>'+
  (workshop?'':'<button data-help="tablet">Mapa hory</button>')+
  (location.protocol==='file:'?'<a class="pathNav atelierLink" href="Dvojice.html?'+(defaults.pair?'dva':'solo')+'&kde='+id+'">Vzhled</a>':'<button class="atelierLink" data-help="looks">Vzhled</button>')+
  (task||drills.includes(id)||['K02','K03','K05-niz','M00-teplo'].includes(id)?selectors(false,task)+(defaults.pair?selectors(true,task):''):'')+
  (task?'<button data-help="new">Jiné zadání</button>':'')+
  '<button data-help="reset">Znovu</button><button data-help="comment">Komentovat</button>'+nav(e.next,'›')+'</div>'+
  '<div class="liveWindow"><canvas id="living" role="application" aria-label="'+label(id)+'" width="'+W+'" height="'+H+'" tabindex="0"></canvas><div class="controls" role="group" aria-label="Prvky ve scéně"></div></div>'+
  '<div class="labFooter">'+(fight?'<span class="battleInfo">'+rooms[e.area].enemy+' · <span data-battle-count>'+battleBrief(id,rooms[e.area].battle)+(!workshop&&useBoards()&&['P01','P03-obhlidka','P05','P06','BX'].includes(id)?' · Před úlohou':!workshop&&drills.includes(id)?(id==='P02'?' · Po otevření truhly':id==='P06'?' · Před rituálem':' · Volitelně v ukázce'):' · V náhledu po boji')+'</span></span>':'')+
  (!workshop&&drills.includes(id)?'<button data-help="calm" hidden>Vyzkoušet boj</button>':'')+
  (!workshop&&id==='K03'?'<button data-help="guild" hidden>Katakomby</button><button data-help="leaveGuild" hidden>Zpět do cechu</button><span data-guild-state aria-live="polite" hidden></span>':'')+
  (!workshop&&id==='K02'?'<button data-help="market" hidden>Výstroj</button>':'')+
  (task?'<details><summary>'+task.title+' · Jak na to</summary><p>'+note(id,task)+'</p><p>'+task.skill+' · '+task.source+'</p>'+(!workshop&&useBoards()&&['BX','P06'].includes(id)?'<p>Rituál losuje osobní sítě přímo ve hře.</p>':'<details class="proof"><summary>Ukázat řešení</summary><p>'+task.solution+'</p></details>')+'</details>':'<p class="director">'+note(id)+(defaults.pair&&e.area==='K00'?' Každou dvojici lze vést přetažením nebo zvlášť klávesami A a D či šipkami.':'')+'</p>')+
  (workshop&&e.next?'<a class="pathNav journeyNext" href="'+href(e.next)+'">'+label(e.next)+' →</a>':'')+'</div></div>';
}
export function liveRoom(e,pop,comment,rerender){
 defaults.pair=location.hash.startsWith('#dva/');
 const trip=workshop?null:beginTrip(e,events);
 const id=e.id,task=taskFor(id,{...layout(id),masterPick:trip?.flags.has('K06')}),module=task&&systems[task.kind];
 const words=cuts(e).words.filter(w=>w.cue!=='rada'&&(id!=='K00'||w.cue!=='bat'));
 pop(label(id),buildPreview(id,task),'workbench');
 const root=document.querySelector('.authorLab'),canvas=root.querySelector('canvas'),frame=root.querySelector('.controls');
 // These first-person lines belong to the hero who actually takes the find.
 const gift=trip&&({NX:'shieldOwner',DX:'fossilOwner'})[id];
 const speakButton=gift&&root.querySelector('[data-help=speak]');
 const recipient=()=>{
  const player=gift?trip.kit?.[gift]:undefined;
  return player===1&&!defaults.pair?undefined:player;
 };
 const guild=root.querySelector('[data-help=guild]'),guildState=root.querySelector('[data-guild-state]'),leaveGuild=root.querySelector('[data-help=leaveGuild]');
 let closeGuild,closeWardrobe,closeTablet;
 const openShop=root.querySelector('[data-help=market]'),openCalm=root.querySelector('[data-help=calm]');
 let nextRoom='',g,raf,prev=0,ended=false,signature='',drag=null;
 const controller=new AbortController(),on=(el,name,fn,opts={})=>el?.addEventListener(name,fn,{...opts,signal:controller.signal});
 const detail=touchDetail(root,[canvas,frame],W,H,controller.signal);
 const muted=()=>defaults.muted||tripMuted()||readingReview||document.hidden||!!closeWardrobe||!!closeTablet;
 const refresh=()=>{saveSettings();reopenTrip(state.trip,id);rerender()};
 const state={
  visitSchool(args,done){
   this.keys.clear(); // Let the master finish speaking even on quick entry.
   if(guildState)delete guildState.dataset.error;
   closeGuild=openChamber(canvas,g.host('guildPortal'),args,controller.signal,(name,v)=>this.fx(name,v),result=>{
    closeGuild=undefined;prev=0;done(result);paint();
   });
  },
  projection(){return projectMeasurement(canvas,this,controller.signal)},
  skipActive,
  resumeExcavation(){if(this.boards?.excavation)module.resume(this)},
  startWork(){if(this.boards?.excavation&&(this.round>0||this.boards.excavation.current))return;if(holdEntry.has(id))return;for(const cue of before[id]||['start'])this.speak(cue)},
  e,id,trip,school,task,words,options:layout(id),pair:defaults.pair,word:0,done:false,t:0,dt:0,last:0,round:0,error:false,errorAt:-100,
  positions:null,keys:new Set(),
  reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,canWalk:[],
  ask(){
   if(e.area!=='K00')return;
   const cue=this.trip?.flags.has('P02')?'bat':'rada';
   const heard=this.asked||this.trip?.advice===cue;
   this.asked=true;root.dataset.advice=cue;
   if(id==='K00'&&!tripHost()?.town){
    const family=tripHost();
    if(family&&!family.completed&&!heard)this.celebratedAt=this.t;
    family?.finish();
   }
   if(this.trip)this.trip.advice=cue;
   // A quick click must queue the reply behind the traveller's sentence.
   if(!muted()&&(!heard||!voices.active))voices.say('K00',cue,true);
   if(!heard)this.fx('odil',.08)
  },
  requestBrum(repeat=false,first=false){
   const flags=this.trip.flags;
   const reply=flags.has('K01-spojky')?'pins':flags.has('P03-obhlidka')?'plan':flags.has('P02')?'jaws':this.trip.sawRail?'broken':'basket';
   if(this.reply===reply&&voices.active&&!repeat)return;
   this.reply=reply;root.dataset.advice=reply;
   if(muted())return;
   if(reply==='plan')voices.say('P03-obhlidka','finish',true,'brum-kovarna-navod-v4');
   else{
    if(first)voices.say('P04-obhlidka','show',true);
    voices.say('P04-obhlidka',reply,true);
    if(first&&reply==='broken')voices.say('P04-obhlidka','basket',true);
   }
  },
  fail(){this.error=true;this.errorAt=this.t;this.fx('kamen',.12)},
  fx(name,vol=.22){if(!muted())voices.effect(name,vol)},
  get voice(){return muted()?null:voices.playing},
  get speaking(){return !muted()&&voices.speaking},
  explainStamp(){
   if(id!=='K01'||muted())return;
   // An explicit request can replace the general instructions. Never cut
   // the story at the door, or queue the sample over the child's real plate.
   if(voices.playing==='doly-raznice')voices.stop();
   if(!voices.active)voices.say(id,'rada',true);
  },
  speak(cue){if(!muted()&&(!gift||recipient()!=null))voices.say(id,cue,false,undefined,recipient())},
  nextRound(){
   if(state.done)return;
   if(state.round<task.rounds.length-1){
    state.round++;startRound();
    if(id==='P06'&&state.round===1){state.speak('calm');state.speak('echo')}
   }else if(fitting(id)?.end&&!state.attached){attach(state);state.speak('fit')}
   else {
    if(id==='K01'&&!state.trip?.skipped?.has(id))state.boards?.forged();
    state.finish()
   }
  },
  finish(){
   state.began=state.t;state.done=true;root.dataset.complete='true';
   if(id==='P06'&&task.rounds.length===1){state.speak('calm');state.speak('echo')}
   if(id==='BX')state.speak('signal');
   if(id==='M03'||id==='M05'||id==='N05')state.speak('past');
   state.fx('odil');if(!['P02','D04','D06'].includes(id)){state.speak('finish');state.speak('guide')}
   if(state.world){
    completeRoom(state,g);rememberWork(state);
    if(!state.world.exited)checkpoint(state.trip,id);
    if(state.boards?.excavation)state.boards.forget();
   }
  }
 };
 function startRound(){
  state.r=task.rounds[state.round];state.error=false;state.locked=false;
  root.dataset.round=state.round+1;Object.assign(state,module.initial(state.r));
 }
 function unlock(){if(!muted()){voices.quiet(false);voices.unlock()}}
 function arrival(replay=false){
  if(id==='BX'&&state.trip.flags.has('BX')){
   if(replay){voices.say(id,'signal',true);voices.say(id,'finish',true)}
   return;
  }
  if(id==='K05'&&state.trip.flags.has('K05'))return;
  if(id==='P02'&&state.trip.bridgeBuilt){voices.say(id,'bat',replay);return}
  if(id==='P03-obhlidka'&&(state.trip.incomingPlan||replay&&state.trip.flags.has(id))){voices.say(id,null,true);return}
  if(id==='M00'){
   if(!state.trip.flags.has('M02'))voices.say(id,'start',replay);
   return
  }
  if(holdEntry.has(id)||['K02','K03','P00'].includes(id))return;
  if(id==='P04-obhlidka'&&state.world.history){state.requestBrum(replay);return}
  if(id==='P04'){
   // Save the comment about the fit for the close-up, after both shoes arrive.
   if(replay)voices.say(id,'fit',true);
   return
  }
  if(id==='P05'&&state.boards){if(!state.trip.calmed?.has(id))voices.say(id,'fight',replay);return}
  if(id==='P00-zvon'){voices.say(id,'beetles',replay);return}
  // Only an explicit visit to the sage may tell either of her stories.
  const cue=id==='K00'||state.world.hasWork?entryCue(id):null;
  voices.say(id,cue,replay);
 }
 on(window,'pointerdown',unlock,{capture:true});
 on(window,'keydown',unlock,{capture:true});
 function say(){
  if(gift&&recipient()==null)return;
  voices.stop();unlock();
  if(gift){voices.say(id,'start',true,undefined,recipient());return}
  if(id==='P04-obhlidka'){if(state.world?.history||state.trip?.flags.has(id))state.requestBrum(true);else voices.say(id,'start',true);return}
  if(id==='P03'&&state.engine?.p){
   const {stage,index,transfer}=state.engine.p;
   const beat=index+Number(stage==='transfer'&&transfer>=.55);
   voices.say(id,beat>=3&&state.pair?'again':beat>=2?'flash':'fit',true);
   return
  }
  if(id==='K02'){voices.say(id,state.trip?.redeemedToken?'charge':'trade',true);return}
  if(['K05','P00','K03'].includes(id)){voices.say(id,null,true);return}
  if(id==='K00'&&state.trip?.advice){voices.say('K00',state.trip.advice,true);return}
  if(state.world&&state.world.mode!=='task'){
   arrival(true);
   return
  }
  if(id==='N04'||id==='N01'||id==='NX'){if(state.attached||id==='N01'&&!state.place)voices.say(id,'start',true);return}
  if(!task){if(state.place)voices.say(id,'start',true);else{state.word=state.attached?words.length-1:0;voices.say(id,state.attached?words.at(-1)?.cue:null,true)}return}
  for(const cue of before[id]||['start'])voices.say(id,cue,true);
 }
 onSpeech=take=>{
  if(!words.some(a=>a.id===take.id)&&!(id==='K01'&&take.id==='kovarna-ukazka-v8')&&!(e.area==='P04'&&take.id==='brum-kovarna-navod-v4')&&!(e.area==='K00'&&['rada','bat'].includes(take.cue)))return;
  root.dataset.speech=take.id;root.dataset.cue=take.cue;
  root.dataset.speaker=take.who;
  root.dataset.speakerIndex=String(take.owner??'');
  if(task){state.lastCue=take.cue;return}
  const i=words.findIndex(a=>a.id===take.id);
  if(i>=0)state.word=i;
 };
 function syncTargets(){
  const stamp=g.hits.map(o=>o.id+';'+o.label+';'+[o.x,o.y,o.w,o.h]).join('|');
  if(stamp===signature)return;
  signature=stamp;
  const focus=frame.contains(document.activeElement)?document.activeElement.dataset.control:null;
  frame.replaceChildren();
  for(const p of g.hits){
   const b=document.createElement('button');b.type='button';b.dataset.control=p.id;
   b.setAttribute('aria-label',p.label);
   Object.assign(b.style,{left:(p.x-p.w/2)/W*100+'%',top:(p.y-p.h/2)/H*100+'%',width:p.w/W*100+'%',height:p.h/H*100+'%'});
   frame.append(b);if(focus===p.id)b.focus({preventScroll:true})
  }
 }
 // These controls exist only in the author preview. A skip never submits
 // a fabricated answer, changes a skill or consumes a combat preparation.
 const pass=root.querySelector('[data-help=skip]');
 function passKind(){
  if(!g||closeGuild||closeWardrobe||closeTablet)return '';
  if(state.boards?.open)return state.boards.label;
  const w=state.world,a=w?.exercise;
  if(w?.mode==='counter'&&a?.type==='encounter'&&!a.cancel&&!a.end)return 'boj';
  if(w?.mode==='weigh'&&w.load?.ring==null)return 'vážení';
  if(state.done||w&&w.mode!=='task'||state.ring!=null)return '';
  if(state.place)return 'montáž';
  if(!task)return '';
  return task.kind==='balance'?'vážení':task.kind==='rubble'||state.r?.kind==='rubble'?'těžbu':'úlohu'
 }
 function skipActive(){
  const kind=passKind();
  if(!kind)return;
  state.keys.clear();detail.reset();drag=null;g.down='';g.hover='';
  state.error=false;state.errorAt=-100;state.dt=0;unlock();
  if(state.boards?.open){state.boards.skip();return}
  state.skipDrill?.();
  if(state.trip)(state.trip.skipped??=new Set()).add(id);
  root.dataset.skipped=kind;
  if(kind==='boj'){dispatch('return-hall');return}
  if(kind==='vážení'){
   // The lift must actually carry both parties. Reuse its usual boarding
   // and counterweight animation and remember only the mechanical load.
   const load=state.world?.mode==='weigh'?state.world.load:state;
   load.value=answerFor(load.task,0);load.when={};
   for(const i of load.value)load.when[i]=load.t-2;
   load.waiting=false;load.error=false;balance.press(load,'ring');
  }else if(state.place){
   const f=state.place;
   state.place=null;state.attached=true;state.fittedAt=state.t;
   if(f.end||!task){
    state.finish();
   }else state.speak(['N04','N01'].includes(id)?'start':'fit');
  }else{
   if(id==='P01'&&state.round<3){state.cordAt=state.t;state.fx('zvon',.37);state.speak('mine')}
   if(id==='P06'&&!state.round){state.speak('calm');state.speak('echo')}
   // In hybrid rooms the web or the rhythms remain playable after mining.
   const next=kind==='těžbu'&&task.kind!=='rubble'?task.rounds.findIndex((r,i)=>i>state.round&&r.kind!=='rubble'):-1;
   if(next>=0){state.round=next;startRound()}
   else if(fitting(id)?.end&&!state.attached){attach(state);state.speak('fit')}
   else state.finish()
  }
  paint()
 }
 on(window,'keydown',ev=>{
  if(ev.code!=='KeyP'||ev.repeat||ev.altKey||ev.metaKey||ev.ctrlKey||!passKind()||ev.target.closest?.('input,textarea,select,[contenteditable]'))return;
  ev.preventDefault();ev.stopPropagation();skipActive()
 },{capture:true});
 function syncPass(){
  voices.music(roomCue(state));
  const kind=passKind();
  if(pass.dataset.kind!==kind){
   pass.dataset.kind=kind;pass.hidden=!kind;
   pass.textContent=kind?'Přeskočit '+kind:'';
  }
 }
 if(!workshop&&useBoards())state.boards=activityDesk(root,state,()=>g,()=>{
  prev=0;drag=null;state.dt=0;if(!state.world?.exited)paint();
 },syncPass,kind=>{
  battleFloor(state,g,kind);
  root.dataset.party=g.cast.map(a=>[a.player,a.fox?1:0,Math.round(a.x),Math.round(a.y),Math.round(a.h)].join(',')).join(' ');
 });
 function paint(){
  voices.music(roomCue(state));
  if(state.boards?.open&&!state.boards.mining){syncPass();return}
  g.start();g.t=state.t;
  if(state.world&&state.world.mode!=='task'){
   state.world.dragPoint=drag?.moved&&drag.key==='ship-gem'?{x:drag.x,y:drag.y}:null;
   worldFrame(state,g);
   if(state.world.mode==='task'){g.start();if(state.place)drawPart(state,g,drag);else if(module)module.draw(state,g,drag)}
  }else if(state.place){
   drawPart(state,g,drag);
   if(!state.place&&state.attached&&!task&&state.world){state.finish();g.start();worldFrame(state,g)}
  }else if(state.done)drawSuccess(state,g);else if(module)module.draw(state,g,drag);else drawWorld(g,state);
  if(speakButton)speakButton.disabled=recipient()==null;
  root.dataset.talking=String(!!voices.speaking&&!!voices.playing&&root.dataset.speech===voices.playing);
  root.dataset.mode=state.world?.mode||'task';
  root.dataset.frameIndex=state.world?.mode==='shot'?state.world.picture:'';
  root.dataset.picture=state.world?.mode==='shot'?state.world.frames?.[state.world.picture]||'':'';
  if(state.world){root.dataset.token=state.world.presented?'given':state.world.tokenAt!=null?'moving':'';root.dataset.plate=state.world.plate;root.dataset.seals=String(sealCount(state.trip.flags));root.dataset.phase=state.r?.kind||'';root.dataset.goal=state.trip.goal;root.dataset.from=state.trip.from||'';root.dataset.resolved=String(state.trip.flags.has(id));root.dataset.crystal=String(state.trip.flags.has('D08'));root.dataset.ship=String(state.trip.flags.has('Z00'));root.dataset.grip=state.trip.kit?.fossilOwner??'';root.dataset.guard=state.world.exercise?.layer??''}

  if(!state.reduced){
   const time=state.t;
   for(let i=0;i<24;i++){
    const x=(i*371+50*Math.cos(i+time*.63))%W,y=(i*197+H-(time*(11+i%13))%H)%H;
    g.dot(x,y,1+i%3*.45,'#ffd9a767')
   }
   if(!state.world&&(!module||state.done))for(const [x,y] of g.builder.room.light)g.light(x,y,79,'#ffb648',.12+.05*Math.sin(3*time+y));

  }
  if(drag?.moved&&drag.label&&!module?.ownDrag){
   g.plaque(drag.x,drag.y,94,69);g.words(drag.label,drag.x,drag.y,35);
  }
  state.measure?.();
  if(id==='P03')cartContext(state,root);
  root.dataset.sample=state.sampleTime>=0?state.sampleTime.toFixed(2):'';
  root.dataset.fit=state.place?String(state.place.inserted.length):state.attached?'done':'';
  root.dataset.error=String(state.error);
  if(state.r?.bases)root.dataset.measured=String(state.measured);
  if(task?.kind==='stamp')root.dataset.turn=String(Number(state.turned));
  if(task?.kind==='balance'){
   root.dataset.riders=state.value.join(',');
   root.dataset.counterweight=state.counterweight??'';
  }
  const liftStart=state.world?.mode==='ride'?state.world.since:state.ring;
  if(liftStart!=null)root.dataset.liftTime=(state.t-liftStart).toFixed(2);else delete root.dataset.liftTime;
  if(state.done)root.dataset.after=(state.t-state.began).toFixed(2);
  if(!root.dataset.looks)root.dataset.looks=g.looks.slice(0,state.pair?2:1).map(l=>[l.characterType,l.hair,l.color,l.height].join('/')).join(' ');
  root.dataset.party=(g.cast||[]).map(a=>[a.player,a.fox?1:0,Math.round(a.x),Math.round(a.y),Math.round(a.h)].join(',')).join(' ');
  if(state.world){
   const w=state.world,a=w.exercise;
   root.dataset.batches=String(task?.rounds.length??0);
   root.dataset.shieldOwner=String(state.trip.kit?.shieldOwner??'');
   if(guild){
    if(state.boards)guild.textContent='Cech';
    guild.hidden=w.mode!=='room'||!state.trip.flags.has('K03');
    guildState.hidden=leaveGuild.hidden=w.mode!=='guild';
    if(w.mode==='guild'){
     root.dataset.pupil=String(w.pupil||0);
     const message=guildInfo(state);
     if(!guildState.dataset.error&&guildState.textContent!==message)guildState.textContent=message;
    }
   }
   if(openShop)openShop.hidden=w.mode!=='room'||!state.trip.flags.has('K02');
   if(openCalm)openCalm.hidden=w.mode!=='room'||!canSoothe(state);
   if(w.mode==='counter'){
    root.dataset.practice=a?.type||'market';
    root.dataset.customer=String(a?.index??w.customer);
    root.dataset.completed=String(a?.solved??0);
    root.dataset.waves=a?.type==='encounter'?[boardProgress(a),a.limit].join('/') : '';
    root.dataset.charges=state.trip.kit?.profiles.map(p=>[p.preparation.kind,p.preparation.charges].join('-')).join('/')||'';
    root.dataset.bag=state.trip.kit?.profiles.map(p=>[p.sword,p.shield,p.gold].join('-')).join('/')||'';
    root.dataset.attempts=String(a?.turn??0);
    root.dataset.problem=a?[a.q.a,a.q.op,a.q.b,a.q.missing?'gap':'sum'].join(' '):'';
    root.dataset.wave=a?.last?.rune||'';
    root.dataset.hearts=a?.actors?Object.values(a.actors).map(p=>p.hp).join('/') : '';
    root.dataset.cast=a?.spell?.move||'';
    root.dataset.absorbed=String(a?.last?.protected||0);
   }else if(root.dataset.practice)delete root.dataset.practice;
  }
  syncPass();
  syncTargets()
 }
 let readingReview=false;
 on(document,'revize-pauza',event=>{
  readingReview=!!event.detail;state.boards?.pause(readingReview||document.hidden);
  prev=0;cancelAnimationFrame(raf);voices.quiet(readingReview||muted());
  if(readingReview){state.keys.clear();drag=null}
  else if(!readingReview&&!document.hidden&&g)raf=requestAnimationFrame(animate)
 });
 function animate(now){
  if(ended||document.hidden||readingReview)return;
  state.pauseDrill?.(!!(closeGuild||closeWardrobe||closeTablet));
  if(state.boards?.open&&!state.boards.mining||closeGuild||closeWardrobe||closeTablet){raf=requestAnimationFrame(animate);return}
  if(!prev||now-prev>=1000/(state.reduced?15:30)-2){
   state.dt=prev?Math.min(.1,(now-prev)/1000):0;prev=now;state.t+=state.dt;
   paint()
  }
  raf=requestAnimationFrame(animate)
 }
 // A tap on an example only puts the child's own work on the machine.
 // Consume the whole gesture, including quick presses and screen-reader clicks.
 function dismissSample(){
  if(state.world?.mode!=='task'||!(state.sampleTime>=0))return false;
  if(state.replayAt!=null&&voices.playing==='kovarna-ukazka-v8')voices.stop();
  state.demonstrated=true;
  state.dt=0;g.down='';g.hover='';detail.reset();paint();
  return true;
 }
 function dispatch(key){
  if(!g||!key||state.boards?.open||closeWardrobe||closeGuild||closeTablet)return;
  state.dt=0;unlock();
  if(state.world&&state.world.mode!=='task'){goWorld(state,g,key);paint();return}
  if(dismissSample())return;
  state.demonstrated=true;
  if(state.place){tryPart(state,key);paint();state.remember?.();return}
  if(key==='next'){if(e.next)location.hash=href(e.next);return}
  if(!task){
   if(key==='pythia'&&e.id==='K00'){
    state.positions=null;state.keys.clear();state.hero.dest=g.host('pythia').x-(state.pair?191:115);state.hero.action=true;
   }
   if(key==='tell'&&state.word+1<words.length){
    voices.stop();state.word++;if(!muted())voices.say(id,null,true,words[state.word].id)
   }
  }else if(!state.done){module.press(state,key);state.remember?.()}
  paint()
 }
 function where(ev){
  const r=canvas.getBoundingClientRect();return {x:(ev.clientX-r.left)*W/r.width,y:(ev.clientY-r.top)*H/r.height,tol:10*W/r.width}
 }
 function independent(){
  if(!state.positions)state.positions=[-98,80].map(dx=>({x:state.hero.x+dx,dest:state.hero.x+dx,dir:state.hero.dir,moving:false}));
  state.hero.action=false;state.advice=false;state.hero.dest=state.hero.x;
 }
 function separateKey(ev){
  if(state.boards?.open||closeWardrobe||closeGuild||closeTablet)return;
  if(state.world?!['enter','room','move'].includes(state.world.mode):(e.area!=='K00'||!state.pair||!state.hero))return;
  if(!['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(ev.code)||ev.altKey||ev.metaKey||ev.ctrlKey)return;
  if(ev.target.closest?.('input,textarea,select'))return;
  ev.preventDefault();ev.stopPropagation();
  if(ev.type==='keydown'){if(state.world)direct(state);else independent();state.keys.add(ev.code)}
  else state.keys.delete(ev.code);
 }
 on(window,'keydown',separateKey,{capture:true});
 on(window,'keyup',separateKey,{capture:true});
 on(window,'blur',()=>state.keys.clear());
 const hit=(x,y,tol=0)=>(!state.world||state.world.mode==='task')&&!state.done&&!state.place&&module?.hit?module.hit(state,g,x,y,tol):g.hit(x,y,tol);
 on(canvas,'pointerdown',ev=>{
  if(!g||ev.button!==0||drag||closeWardrobe)return;
  unlock();canvas.setPointerCapture(ev.pointerId);
  const p=where(ev),key=hit(p.x,p.y);
  if(dismissSample())return;
  if(key&&state.world?.mode==='task')state.demonstrated=true;
  if(detail.focus(ev,g.hits.find(o=>o.id===key)))return;
  if(detail.active&&!key){detail.reset();g.hover='';return}
  g.down=key;
  const icon=key.startsWith('num-')?key.slice(4):key.startsWith('stone-')?state.r?.stock?.[+key.slice(6)]:key.startsWith('cell-')?'◆':null;
  const leader=(state.world?['enter','room','move'].includes(state.world.mode):e.area==='K00'&&state.hero)&&state.pair&&!key?g.cast?.find(a=>Math.abs(p.x-a.x)<41&&p.y>a.y-a.h-8&&p.y<a.y+12):null;
  drag={...p,leader,key,start:p,pointer:ev.pointerId,label:icon==='switch'?'⑂':icon==='unload'?'⇩':icon};
 });
 on(canvas,'pointermove',ev=>{
  if(!g)return;const p=where(ev);
  if(drag&&drag.pointer===ev.pointerId){
   drag.x=p.x;drag.y=p.y;
   drag.moved||=Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>11;
  }
  g.hover=hit(p.x,p.y,drag?.moved?p.tol:0);
  canvas.style.cursor=g.hover?'pointer':'default'
 });
 on(canvas,'pointerleave',()=>{if(g)g.hover=''});
 on(canvas,'pointercancel',()=>{detail.reset();drag=null;if(g)g.down=''});
 on(canvas,'pointerup',ev=>{
  if(!g||!drag||ev.pointerId!==drag.pointer)return;
  const a=drag,p=where(ev),b=hit(p.x,p.y,p.tol);g.down='';drag=null;detail.reset();
  if(state.world&&state.world.mode!=='task'){
   if(a.key==='ship-gem'&&b==='seat-stone'){state.world.picked=true;state.world.dragPoint={x:p.x,y:p.y};dispatch(b)}
   else if(a.key&&a.key===b)dispatch(b);
   else if(!a.key){goWorld(state,g,'',p.x,a.moved?a.leader?.player:undefined);paint()}
   return
  }
  if(state.place&&a.moved&&a.key==='part'&&b.startsWith('joint-')){dispatch(b)}
  else if(state.place){if(a.key&&a.key===b)dispatch(b)}
  else if(a.moved&&module?.drop&&!state.done){state.dt=0;module.drop(state,a.key,p);paint();state.remember?.()}
  else if(a.moved&&a.key!==b&&module&&!state.done){
   if(module.drag){state.dt=0;module.drag(state,a.key,b);paint();state.remember?.()}
   else if(a.key.startsWith('num-')&&b.startsWith('web-')){state.active=null;dispatch(a.key);dispatch(b)}
   else if(a.key.startsWith('cell-')&&b.startsWith('cell-')){state.selected=-1;dispatch(a.key);if(state.selected>=0)dispatch(b)}
  }else if(!state.world&&state.hero&&a.leader&&a.moved){independent();state.positions[a.leader.player].dest=p.x}
  else if(a.key&&a.key===b)dispatch(b);
  else if(!module&&!a.key&&state.path?.length){state.positions=null;state.keys.clear();state.hero.action=false;state.advice=false;const m=state.pair?(e.area==='K00'?142:121):48;state.hero.dest=clamp(p.x,state.path[0][0]+m,state.path.at(-1)[0]-m)}
 });
 on(frame,'focusin',ev=>{detail.reset();if(g)g.focus=ev.target.dataset.control});
 on(frame,'focusout',()=>{if(g)g.focus=''});
 on(frame,'click',ev=>dispatch(ev.target.dataset.control));
 on(document,'visibilitychange',()=>{
  state.boards?.pause(readingReview||document.hidden);
  prev=0;cancelAnimationFrame(raf);voices.quiet(muted());
  if(!document.hidden&&g)raf=requestAnimationFrame(animate)
 });
 on(root,'click',ev=>{
  if(state.boards?.open&&['tablet','looks','calm','guild','market','new','pair'].includes(ev.target.closest('button')?.dataset.help))return;
  switch(ev.target.closest('button')?.dataset.help){
   case 'skip':skipActive();return;
   case 'tablet':{
    if(!g||!state.world||closeGuild||closeWardrobe||closeTablet)return;
    state.keys.clear();detail.reset();drag=null;voices.quiet(true);
    closeTablet=openTablet(root,state,controller.signal,()=>{
     closeTablet=undefined;prev=0;voices.quiet(muted());paint();
    });return;
   }
   case 'looks':{
    if(!g||closeGuild||closeWardrobe||closeTablet)return;
    state.keys.clear();detail.reset();drag=null;voices.quiet(true);
    closeWardrobe=changeLooks(root,g,state,controller.signal,()=>{
     closeWardrobe=undefined;voices.cast(g.looks.slice(0,state.pair?2:1));delete root.dataset.looks;prev=0;voices.quiet(muted());paint();
    });return;
   }
   case 'calm':dispatch('calm');return;
   case 'guild':dispatch('guild');return;
   case 'leaveGuild':if(closeGuild)closeGuild();else dispatch('guild-back');return;
   case 'market':dispatch('market');return;
   case 'reset':
    state.restartDrill?.();
    if(state.trip?.workbench?.[id]){delete state.trip.workbench[id];checkpoint(state.trip,id)}
    rerender();return;
   case 'new':defaults.seed++;refresh();return;
   case 'pair':reopenTrip(state.trip,id);defaults.pair=!defaults.pair;location.hash=(defaults.pair?'#dva/':'#hra/')+id;return;
   case 'comment':comment();return;
   case 'speak':defaults.muted=false;saveSettings();root.querySelector('[data-help=mute]').textContent='Ztišit';say();return;
   case 'mute':defaults.muted=!defaults.muted;saveSettings();voices.quiet(muted());if(!defaults.muted)unlock();ev.target.textContent=defaults.muted?'Zapnout zvuk':'Ztišit';break
  }
 });
 on(root.querySelector('#level'),'change',ev=>{defaults.tier=+ev.target.value;refresh()});
 on(root.querySelector('#band'),'change',ev=>{defaults.band=ev.target.value;defaults.tier={A:1,B:2,C:2,D:3,E:3}[defaults.band];refresh()});
 on(root.querySelector('#secondTier'),'change',ev=>{defaults.secondTier=+ev.target.value;refresh()});
 on(root.querySelector('#secondBand'),'change',ev=>{defaults.secondBand=ev.target.value;defaults.secondTier={A:1,B:2,C:2,D:3,E:3}[defaults.secondBand];refresh()});
 const keys=task?[...module.images,'tile','crew',results[id],rewards[id]].filter(Boolean):[...words.map(k=>k.key),'tile','crew','merchant','smithWoman','sage',...workshop&&id==='M00'?['bell','openCar','grille']:[]];
 decode([...keys,...materials(id),'normals',...workshop?[]:worldImages(e)]).then(async ims=>{
  await prepareArmour(loadLooks(),!workshop&&drills.includes(id));
  if(ended)return;
  g=new Stage(canvas,id,ims);voices.cast(g.looks.slice(0,state.pair?2:1));g.quiet=state.reduced;
  if(task){
   const draft=recoverWork(state);
   if(draft)state.round=draft.round;
   const work=state.boards?.excavation;
   if(work)state.round=work.broken.length;
   startRound();
   if(work)state.broken=[...work.broken];
   if(draft){state.recovered=draft.values;state.demonstrated=true}
  }
  if(!workshop){
   if(!tripHost()||tripHost()?.town){
    state.localStudy=studyClock();
    attachWorkshopClock(state,state.localStudy);
   }
   enterRoom(state,g,next=>{
    if(next==='F01-ruda'&&reviewStore()&&!tripHost()){
     // The gate is already fixed. Keep the actual terrace visit, advice,
     // optional errands and the main objective while outside the citadel.
     checkpoint({...state.trip,from:'F01',fromVisit:next},id);
     location.href=routeLink('Cesta.html?'+(state.pair?'dva':'solo')+'#return',id);
     return;
    }
    checkpoint(state.trip,next);
    const town=tripHost()?.town;
    if(town){nextRoom=location.hash;town.go(next);return}
    nextRoom=previewable(events[next])?href(next):'';location.hash=href(next);
   });
   const remember=()=>{if(!state.world?.exited){rememberWork(state);checkpoint(state.trip,id)}};
   state.remember=remember;
   on(window,'pagehide',remember);
   on(document,'visibilitychange',()=>{if(document.hidden)remember()});
   if(id==='M00'&&tripHost()?.town&&state.trip.flags.has('P00-zvon')&&!tripHost().town.finished()){
    tripHost().finish();
   }
   if(openGuildHall(state))root.dataset.mode='hall';
   else remember();
  }
  else if(!task){
   state.path=g.builder.room.path;
   state.directFlags=snapshot(e,events).flags;
   state.canWalk=['shot-medenec-zima','shot-M00','shot-K00','shot-ochoz-volny','shot-zvon-uvizly','shot-dul-volny','shot-lavka-hotova','shot-otisk-volny','shot-K02','shot-K03','shot-P00','shot-P01-zpet','shot-pruvod-strop'];
   const first=state.path[0][0];
   state.hero={x:first+(state.pair?151:66),dest:Math.min(first+302,state.path.at(-1)[0]-(state.pair?142:52)),dir:1}
  }
  if(workshop&&fitting(id)&&!fitting(id).end)attach(state);
  paint();root.dataset.ready='true';raf=requestAnimationFrame(animate);
  // A restored room has no entrance line. Resume its score even when the
  // player is watching the end of a ritual or a moving crane, without speech.
  if(state.world&&!muted())unlock();
  if(id==='K02'&&state.world?.history)state.speak(state.trip.redeemedToken?'charge':'trade');
  if(defaults.muted&&id==='P04-obhlidka'&&state.world?.history)state.requestBrum();
  if(!defaults.muted&&(!state.world?.history||!state.world||id==='P04-obhlidka')){
   if(state.world&&state.world.mode!=='task'){
    // Arriving from a live scene preserves browser audio permission. An
    // unactivated deep link resumes the same pending line on first input.
    arrival();
   }else if(!state.world){if(id==='K00'){unlock();voices.say(id,'start')}else if(navigator.userActivation?.isActive)say()}
  }
 }).catch(err=>{if(!ended){console.error(err);root.dataset.error=err.message;root.querySelector('.labFooter').textContent=err.message}});
 return ()=>{ended=true;state.dropDrill?.();cancelAnimationFrame(raf);controller.abort();state.boards?.dispose();g?.crew?.dispose();disposeActions(g);onSpeech=null;
  if(nextRoom&&location.hash===nextRoom&&!defaults.muted)voices.doorway?.();else voices.stop();
  g=null;canvas.width=1;canvas.height=1};
}
