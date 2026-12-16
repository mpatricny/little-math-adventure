import layout from '../patro/scenes.json' with {type:'json'};
import {background,snapshot,canWalk} from '../patro/pruchod.js';
import {speechAt} from '../pribeh/repliky.js';
import {dubbing} from '../pribeh/dabing.js';
import {cast,scenes} from './story.js';

// The selected still is also the visual cue for each spoken line. Cuts are
// independent of dialogue lengths. The audio source itself triggers each cut.
const frames={
 S00:'stroj-na-konci lod-zpet departure departure',L00:'lake landing',R01:'landing molo-hak',
 T01:'door',F03:'gorge-stopa gorge-zeton token rail',T02:'switchbacks switchbacks relief relief',
 F01:'gate chain rozvoz ruka gate gate','F01-ruda':'chain gate kos-zapojeny',
 'F03-zpet':'gorge-finish','F03-zaval':'fork','F03-domu':'gorge-finish','T01-domu':'pine',
 T03:'ledge bridge bridge',F02:'vein vein gate',
 K00:'K00 K00 kovarna-pred',K01:'K01 K01 kovarna-pred brum','K00-sachta':'K00',K05:'brum vrchol-dolu brum vrchol-dolu','K05-naklad':'hlasitka',
 'K00-poukaz':'token','K00-cech':'K00','K00-naklad':'terasa-vyhen','K01-spojky':'kolej-praskla kolo-prazdne sablona spojky',
 'K00-spojky':'K00','K05-spojky':'hlasitka','P00-spojky':'ochoz-volny','P01-zpet':'dul-volny','P01-naklad':'dul-volny','P02-spojky':'most-sestaven','P02-naklad':'most-sestaven',
 K02:'zbrojnice token rozvoz zlom zbrojnice',P00:'zvon-uvizly zvon-uvizly','P04-obhlidka':'kolo-prazdne kolo-prazdne brzda-pred zlom zlom spojky','P00-zadani':'zvon-uvizly',P01:'dul-zasypan lanko-pruchod ruda-stena',P02:'most-pojezd most-sestaven most-sestaven','P03-obhlidka':'zlom sablona','P00-naklad':'ochoz-volny',
 P03:'kolej-praskla kolej-spojena haul-scene haul-scene',P04:'kolo-prazdne kolo-celisti kolo-cep kolo-drzi',P05:'zaval-modry brouk-ven uvolneno-modre',
 P06:'matka matka relief matka',PX:'skvirka',BX:'kralovna-pred kralovna-pred kralovna-pred lastGem kralovna-po','PX-zpet':'pruvod-ven',
 'P05-zpet':'pruvod-strop','P04-zapojeni':'kolo-drzi',
 'P00-zvon':'zvonice zvonice medenec-zima',M00:'medenec-zima',M01:'med-zaval med-nalez',M02:'pumpa-sucha pumpa-sucha pumpa-proud',
 M03:'mech-trhlina mech-pas odstavene odstavene',MX:'sklad-slitiny sklad-slitiny','M03-zpet':'mech-pas',
 M04:'dlane-stop dlane-forma',M05:'M05 dlane-pomoc dlane-zvrat M05',MA:'ventil para-domu',M06:'struska struska topime',
 'M00-teplo':'M00-voda','K05-slitina':'vrchol-dolu','K00-slitina':'terasa-tepla','K01-slitina':'dilna-kolo',
 'K01-zpatky':'dilna-kolo','K00-zpatky':'terasa-tepla','K05-niz':'vrchol-dolu','K05-domu':'vrchol-dolu',
 N00:'spodni-prasklina spodni-prasklina',N01:'relief-zasut relief-volny',N02:'schody-dira schody-cele',N03:'hlidka-skrin','N03-zpet':'hlidka-vchod',NX:'sklad-mericu',N04:'lavice-prazdna lavice-cocka',N05:'hra-N05 pad-lodi skryte-zasilky archiv-sklo',N06:'lod uzel-tma uzel-svit','N00-svetlo':'stanice-ziva',G00:'brana-pasy brana-chodba',D00:'prah-vyhlidka',D01:'remesla-dole remesla-nahore',D02:'schody-pasovec',D03:'most-zrcadlo',D04:'konec-koleji',D05:'splaz-zaval splaz-volny',D06:'jezero-hub hra-D06-mapa',DX:'ulita-poklad',D07:'plosina-volna',D08:'pod-pancirem kamen-na-dlani prazdna-dlan',
 'K00-domu':'terasa-svetla rozvoz','F01-domu':'rozvoz','R01-domu':'hra-R01-domu-dopis',
 'S00-domu':'departure',Z00:'stroj-na-konci'
};
const names={
 lastGem:'Ozvěna krystalu pod doly','kralovna-pred':'Královna v hnízdě','kralovna-po':'Probuzené dělnice',
 'brana-osy':'Tři pásy', 'schody-kotvy':'Kotvy', 'most-zrcadlo':'Zrcadlo', 'kolej-stanice':'Stanice', 'brana-pruchod':'Po otevření','uzel-svit':'Domy svítí','archiv-sklo':'Skleněný záznam',
 'haul-scene':'Překladiště pod Brumovou dílnou','bedna-vozu':'Bedna ve slepé koleji','molo-hak':'Prázdný jeřáb','kolej-praskla':'Mezera v koleji','kolej-spojena':'Upevněné spojky',
 'med-zaval':'Zasypaná chodba','med-nalez':'Těsnění a pás','pumpa-sucha':'Chybí těsnění','pumpa-proud':'Voda a lampa','terasa-vyhen':'Kovářka přiložila','ventil':'Rozvod páry','terasa-voda':'Voda na terase','terasa-proud':'První voda na terase','terasa-kabina':'Opravená kabina','terasa-zavada':'Přetržený závěs','kotel-vyzvednuto':'Kladivo je u nás',
 'mech-trhlina':'Protržené měchy','mech-pas':'Opravené měchy',odstavene:'Vozy bez cíle','sklad-slitiny':'Zámek skladu','dlane-stop':'Zablokovaná pec','dlane-forma':'Nabídnutá forma',
 'dlane-pomoc':'Zachráněná střecha','dlane-zvrat':'Záblesk','para-unik':'Unikající pára','para-domu':'První kamna',struska:'Ucpané topení',topime:'Rozvody hřejí','terasa-tepla':'Voda a teplo','stanice-hotova':'Spravená kabina','dilna-kolo':'Brus spuštěn',
 'ruda-stena':'Tři kusy rudy','brouk-mezera':'První mezera','brouk-ven':'Uvolněná nožka','lanko-pruchod':'Uvolněné lanko',
 'lavka-cela':'Opravená lávka','lavka-usi':'Čelisti a ouška','M00-voda':'Vodní kolo',
 'dul-zasypan':'Zavalený tunel','archiv-mezera':'Šest kostek','lavka-mezera':'Rozpadlá lávka',
 'kos-detail':'Brumův koš','pruvod-strop':'Cesta po stropě','pruvod-netopyr':'Spící rodina','pruvod-ven':'Zpátky ke koši','ochoz-otevreny':'Otevřená kabina',
 zlom:'Zlomená kolejnice',spraveno:'Spojky na místě',hlasitka:'Mluvící trubka','zvon-uvizly':'Přiskřípnuté lanko',
 'kolo-prazdne':'Prázdné držáky','kolo-celisti':'Nasazené čelisti','kolo-cep':'Zlatá pojistka','kolo-drzi':'Brzda drží',
 'lavka-netopyr':'Mládě','kos-prazdny':'Prázdný koš','kos-zapojeny':'Dělnice v koši','ochoz-volny':'Volné lanko','vytah-jede':'První jízda',
 'zaval-modry':'Uvízlá dělnice','uvolneno-modre':'Zprůchodněná štola',hnizdo:'Matka a mládě',ozvena:'První ozvěna',skvirka:'Roháč',
 'kridla-kralovny':'Rituál','znameni-kralovny':'Znamení královny', 'dul-volny':'Volná trať','most-sestaven':'Lávka drží',
 stroj:'Lůžka krystalů',lod:'Zyxova loď',sign:'Značka na molu',landing:'Přístaviště',lake:'Plavba',departure:'Odplutí',
 door:'Vrata',relief:'Horní deska',depth:'Spodní deska',pine:'Výstup',gorge:'Ohniště',fork:'Odbočka',rail:'Zával',chain:'Přetržený řetěz',switchbacks:'Stožáry',
 'gorge-stopa':'Liščí stopa','gorge-hrabe':'V popelu','gorge-zeton':'Nález','gorge-finish':'U schodů',
 box:'Nářadí pro vozku',token:'Žeton vozky',brum:'Brum u výtahu',sablona:'Brumův plánek',spojky:'Hotové díly',lom:'Kolej a ruda',
 rozvoz:'Plné vozy',vyhybka:'Slepá kolej',ruka:'Úder strážce',gate:'Před branou',ledge:'Římsa',bridge:'Most',vein:'Žíla',
 'P01-zpet':'Po těžbě','P06-echo':'První ozvěna','K00-domu':'Po obnově','R01-domu':'Nová objednávka'
};
const more={S00:['departure'],T01:['pine'],F03:['gorge-hrabe','token','rail'],'F03-zpet':['rail','fork'],F01:['gate'],'F01-ruda':['K00'],
 K00:['brum'],N00:['runeHammer'],P02:['boxOpen','pad','bat'],K02:['vyhybka'],K05:['P00'],P00:['dul-zasypan'],P01:['dul-volny'],'P03-obhlidka':['most-sestaven'],K01:['K01'],
 'K01-spojky':['zlom','K01'],'K00-spojky':['K00','brum'],'K05-spojky':['ochoz-volny'],'P00-spojky':['dul-volny'],
 'P01-zpet':['most-sestaven'],'P01-naklad':['sablona'],'P02-naklad':['sablona'],'P02-spojky':['spojky'],'P00-naklad':['ochoz-volny','brum'],'K05-naklad':['sablona'],'K00-naklad':['sablona'],
 P03:['zlom','spojky','haul-scene'],M02:['terasa-proud'],M03:['bedna-vozu','molo-hak'],M06:['M00-voda','terasa-tepla'],P04:['spojky','kos-prazdny','zaval-modry'],P05:['brouk-mezera','hnizdo'],P06:['skvirka'],'P04-zapojeni':['vytah-jede'],'P00-zvon':['ochoz-volny','vytah-jede','M00'],N05:['ulomeny-krystal','vyhybka','zablesk-brouku','ruka'],D00:['depth','relief'],D06:['depth'],D08:['stroj'],
 'K00-domu':['K00'],Z00:['hra-S00-luzko','lod-zpet']};
// Real walkthrough extracts for the editor. Keep the clean plates and the
// existing storyboards selectable, including every earlier painted reference.
const onStage={
 S00:'hra-S00-luzko hra-S00-signal hra-S00-molo hra-S00-plavba',
 T03:'hra-T03-otisk hra-T03-jerab hra-T03-pesky',F02:'hra-F02-hlidac hra-F02-pecet hra-F02-tunel',
 'F01-ruda':'hra-F01-ruda-prijezd hra-F01-ruda-oprava hra-F01-ruda-kos',
 K02:'zbrojnice token rozvoz hra-K02-pult',
 K03:'hra-K03-schody',
 P02:'hra-P02-stroj hra-P02-celisti hra-P02-mlade',
 P06:'hra-P06-stret hra-P06-let hra-P06-mapa hra-P06-mapa',
 'P00-zvon':'hra-P00-zvon-stena hra-P00-zvon-nastup',
 N00:'spodni-prasklina hra-N00-hvezda','N00-svetlo':'hra-N00-svetlo',
 N01:'hra-N01-pocitani hra-N01-po',N02:'hra-N02-vzor hra-N02-schody',N03:'hra-N03-stret',NX:'hra-NX-stit',
 N04:'lavice-prazdna hra-N04-rady',N06:'lod hra-N06-sit-2 hra-N06-vyjev-1',
 G00:'hra-G00-stroj hra-G00-vyjev-2',D00:'hra-D00-vyjev-2',D01:'remesla-dole',
 D02:'hra-D02-vyjev-2',D03:'hra-D03-vysky',D04:'hra-D04-stroj hra-D04-po',
 D05:'hra-D05',D06:'hra-D06-sit-2 hra-D06-mapa',DX:'hra-DX-vyber','D06-zpet':'hra-D06-zpet',D07:'hra-D07-po',
 D08:'hra-D08 hra-D08-faze-1 hra-D08-dlan','D07-zpet':'hra-D07-zpet-jedeme','D04-zpet':'hra-D04-zpet','K05-domu':'hra-K05-domu','K00-domu':'hra-K00-domu-vyjev-2 hra-K00-domu-po',
 'F01-domu':'hra-F01-domu','T02-domu':'hra-T02-domu-viadukt','F03-domu':'hra-F03-domu','T01-domu':'hra-T01-domu',
 'R01-domu':'hra-R01-domu-ozubeni','S00-domu':'hra-S00-domu',Z00:'hra-Z00-luzko hra-Z00-sviti'
};
const sound={S00:'odil',L00:'veslo',T01:'vrata',F03:'kamen',T02:'lano',F01:'retez','F01-ruda':'retez',
 'F03-zaval':'kamen',T03:'kamen',F02:'kridla',K01:'kov','K01-spojky':'kov',K05:'retez',P00:'lano',P01:'kamen',P03:'vuz',P04:'kov',P05:'kamen',P06:'ozvena',BX:'kridla','PX-zpet':'roj','P00-zvon':'zvon','P04-zapojeni':'roj',M03:'vuz',M05:'kov',N05:'odil',N06:'odil',G00:'vrata',D04:'vuz',D06:'odil',D08:'odil','K00-domu':'vuz','R01-domu':'veslo',Z00:'odil'};
const {art,rooms,dialogue}=window.scenario;
const lookup=key=>art['shot-'+key]?'shot-'+key:art[key]?key:scenes[key]?.[0];
export function cuts(e){
 const {id,area}=e;
 const main=(onStage[id]||frames[id]||area).split(' ');
 const live=Object.keys(art).filter(k=>art[k].visit===id);
 const room=layout.rooms[area];
 const plate=canWalk(e)?background(e,snapshot(e,window.scenario.events).flags):null;
 const after=room?.unlock?.split('+').includes(id)?room.repaired:null;
 const start=art['hra-'+id]?.visit===id?'hra-'+id:plate;
 const list=[...new Set([start,plate,after,...main,...live,...(frames[id]||(plate&&e.act>=4?plate:area)).split(' '),...more[id]||[]].filter(Boolean))];
 const stills=list.map(key=>[lookup(key),key===plate?'Místnost · '+rooms[area].name:key===after?'Po opravě':names[key]||art[key]?.title||rooms[key]?.name||e.name]);
 const words=speechAt(id).map((w,i)=>({...w,key:lookup(main[Math.min(main.length-1,i)])}));
 return {stills,words};
}
export function audioPanel(e,icon,image){
 const words=cuts(e).words;
 const row=l=>'<button class="voice" data-voice="'+l.id+'" aria-label="Přehrát · '+l.speaker+'">'+image(cast[l.who][1],l.speaker,'actor')+'<span><b>'+l.speaker+'</b>'+l.text+'</span>'+icon('play')+'</button>';
 return '<div class="directions"><div class="transport"><button id="say" class="listen">'+icon('play')+'Přehrát scénu</button><button id="follow">Přehrát cestu</button></div>'+
 '<div class="voices">'+words.filter(l=>l.cue!=='rada'&&!(e.id==='K00'&&l.cue==='bat')).map(row).join('')+'</div>'+
 (e.id==='K00'?'<details class="advice"><summary>Volitelná návštěva u Pythie</summary><button id="askPythia">Zeptat se</button><div class="voices">'+words.filter(l=>l.cue==='rada'||l.cue==='bat').map(row).join('')+'</div></details>':'')+'</div>';
}
const $=q=>document.querySelector(q);
let e,mode,continuing,timer;
const steps=[];
function cancelSteps(){while(steps.length)clearTimeout(steps.pop())}
// Delays are relative to the start of the actual recording, including when
// the reader plays a single spoken line or skips to a different room.
const inserts={
 'f03.1':[[1200,'gorge-hrabe']],
 'n05.2':[[1630,'ulomeny-krystal'],[4120,'vyhybka']],
 'dvojice-n05-2':[[1260,'zablesk-brouku'],[2710,'ruka']]
};
function show(key,final=false){
 const still=$('#still');if(!still||!art[key])return;
 if(still.dataset.shot!==key){
  still.dataset.shot=key;still.src=art[key].data;
  still.alt=cuts(e).stills.find(a=>a[0]===key)?.[1]||e.name;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)still.animate([{opacity:.42},{opacity:1}],{duration:280});
 }
 const stage=$('.photo');stage.classList.toggle('findOre',key==='shot-dul-volny'&&e.id==='P01'&&!final);stage.classList.toggle('littleBat',key==='shot-lavka-hotova'&&e.id==='P02');stage.classList.toggle('machine',key==='shot-stroj');
 stage.classList.toggle('power',e.id==='Z00'&&final);
 stage.classList.toggle('inspect',['token','rail','sign','chain','box'].includes(key));
 document.querySelectorAll('[data-still]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.still===key)));
}
function state(){
 const b=$('#say'),c=$('#follow');if(!b)return;
 b.innerHTML=mode&&!continuing?'■ &nbsp; Zastavit':'▶ &nbsp; Přehrát scénu';
 c.textContent=continuing?'■ Zastavit cestu':'Přehrát cestu';
 $('.photo').classList.toggle('playing',!!mode);
}
const voice=dubbing(dialogue,(now,end)=>{
 cancelSteps();
 document.querySelectorAll('[data-voice]').forEach(a=>a.classList.toggle('audible',a.dataset.voice===now?.id));
 if(now){
  const key=cuts(e).words.find(k=>k.id===now.id)?.key;
  if(key)show(key,now.cue==='finish');
  for(const [ms,image] of inserts[now.id]||[])steps.push(setTimeout(()=>show('shot-'+image),ms));
 }else if(end)queueMicrotask(()=>{
  if(!mode||voice.active)return;
  if(!continuing||!e.next){mode=null;continuing=false;state();return}
  timer=setTimeout(()=>{if(continuing&&!document.hidden)location.hash=e.next;else stop()},940);
 });
},{fullReading:true});
export function stop(){
 continuing=false;mode=null;clearTimeout(timer);cancelSteps();voice.stop();state();
}
function play(kind,clip){
 stop();continuing=kind==='follow';mode=kind;voice.unlock();state();
 if(!clip&&sound[e.id])voice.effect(sound[e.id],.13);
 voice.say(e.id,kind==='advice'?'rada':null,true,clip);
}
export function mountSpeech(event){
 const resume=continuing&&e?.next===event.id;
 stop();e=event;show(cuts(e).stills[0][0]);
 if(resume)play('follow');
}
export function audioClicks(a){
 if(a.id==='askPythia'){play('advice');return true}
 if(a.id==='say'||a.id==='follow'){if(mode===a.id)stop();else play(a.id);return true}
 if(a.dataset.voice){if(a.classList.contains('audible'))stop();else play('solo',a.dataset.voice);return true}
 if(a.dataset.still){stop();show(a.dataset.still);return true}
 return false;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('pagehide',stop);
