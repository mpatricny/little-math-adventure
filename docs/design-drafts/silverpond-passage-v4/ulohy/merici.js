// The lower gallery and the threshold. Arithmetic questions, all transfers
// and every web use the same solvers and mastery snapshots as the upper floor.
import {seededRandom,shuffle,pick} from '../../../../src/systems/puzzles/PuzzleRandom';
import * as rail from './posledni.js';
import {participants} from './profile.js';
import * as blocks from './kostky.js';
import * as rubble from './tezba.js';
import * as web from './ritual.js';


export const plans={
 D05:['rubble','Mokrý splaz','Pod jedním ze sedmi kamenů prosakuje voda. Odštípej nános po vrstvách.','V místě, kde byla suť, je teď modrá cesta k jezírku.'],
 D06:['optics','R3 · Světelné houby','Přilož čočku a lampu k odrazům. Odpovědi hub tvoří číselnou síť. Barva i značka šipky určují, o kolik se signál zesílí.','Třetí měření poprvé označí přesnou komoru na mapě. K boční jeskyni vystoupí kameny z vody.'],
 DX:['rubble','Fosilní rukojeť','Povol tři krystaly na obvodu ulity a zvol hrdinu, který bude nosit rukojeť.','Jeho meč bude o bod silnější, i když později vymění čepel.'],
 D04:['lastRail','K3 · Poslední kolej','Řiď vozík i jeřáb jedinou řadou kamenů. Po přejezdu polož stejnou kolejnici před vozík. Každý kámen využiješ jen jednou.','Na stanici kolo otočí osou. Dělnice pomohou přivolat kabinu.'],
 N01:['rubble','Puklá stěna','Přilož kladivo předků ke spáře. Vyber úlomek. Čtyři výpočty uvolní jeden kámen.','Po odklizení sedmi kamenů se objeví první pohon. S mistrovským ostřím odpadne poslední kámen současně s šestým.'],
 N02:['blocks','S4 · Schody měřičů','Plánek je vyrytý na protější straně. Začni od hvězdy. Nastav, kolik kostek na každé patce chybí, pak je přesuň po jedné z přední řady.','Pod stupněm s hvězdou jsou dvě svěrky pro optickou lavici a později pro most.'],
 NX:['rubble','Sklad měřičů','Odsuň tři vzpěry. Každou drží čtyři šrouby.','V polici zůstal štít měřičů.'],
 N04:['pulses','Dva tepy','Sevři misku mezi svěrky. Čtyři díly rámu vyžadují po čtyřech příkladech. Na obou křivkách doplň chybějící tep.','Pravidelný tep pohání město. Druhý přichází z hloubky. Vezmi svěrky s sebou.'],
 N05:['rubble','Zasypaný archiv','Lampou najdi sklo. Sedm čtveřic odstraní nánosy ze záznamu.','Záznam ukáže souvislost mezi pádem krystalu, nedoručenými objednávkami a strážci.'],
 N06:['optics','R2 · Světelné můry','Vylešti obě strany čočky. Sestav síť. Stejné barvy šipek znamenají na každé cestě stejnou změnu.','Domy svítí. Na mapě je zatím jen oblast, kde krystal hledat.'],
 G00:['seals','Tři řady pečetí','Každý pás je jedno patro o šesti úlohách. Přilož kolo, kladivo a čočku do odpovídajících otisků.','Nástroje si vezmeme zpět. Teprve tady se objeví druhý díl desky.'],
 D01:['rubble','Čtyři spoje','Odjisti čtyři kameny schodiště. Kolo otáčí, kladivo vyrovná a čočka zkontroluje spoj.','Po čtyřech stupních vystoupíš k sochám předků.'],
 D03:['blocks','S5 · Zrcadlový most','Vlevo je polovina předlohy. Zrcadli ji doprava, odpočítej pevné patky a přesuň zásobu z první řady. Každá šipka přenese právě jednu kostku.','Liška přeběhne spojem. Svěrky se dají vyjmout, kotvy v mostě zůstanou.']
};
export const lowerJobs=Object.fromEntries(Object.entries(plans).map(([id,[kind,title,brief,result]])=>[id,{kind,title,brief,result}]));

const sum=a=>a.reduce((n,x)=>n+x,0);
const names=i=>(i<4?'A':'B')+(1+i%4);
// The back row contains real foundations. Only the surplus in the front
// row moves. Partly specified intermediate plans constrain *states*, not
// a secret list of commands. The shared solver accepts any continuation.
function beams(id,ctx){
 const {rng,profile,seed}=ctx,stairs=id==='N02';
 const out=stairs?[1,2,3,4]:[3,2,2,3];
 const base=stairs?[1,1,0,1]:[1,0,2,1];
 const extra=out.map((h,i)=>h-base[i]);
 const moves=sum(extra);
 const stock=shuffle(seed?(stairs?pick([[1,2,3,1],[2,2,1,2],[1,1,1,4],[1,3,3,0]],rng):pick([[2,2,1,1],[1,1,3,1],[1,2,0,3],[2,2,2,0]],rng)):(stairs?[2,3,1,1]:[2,1,2,1]),rng);
 const start=base.concat(stock),target=out.concat([0,0,0,0]);
 const path=[start];
 const order=heights=>shuffle(heights.flatMap((v,i)=>Array(v).fill(i)),rng);
 const supply=order(stock),demand=order(extra);
 for(let i=0;i<moves;i++){
  const state=[...path.at(-1)];
  state[supply[i]+4]--;state[demand[i]]++;
  path.push(state);
 }
 const plans=path.map((frame,i)=>{
  if(!i||i===moves)return frame;
  const changed=[supply[i-1]+4,demand[i-1]];
  const spare=shuffle([...frame.keys()].filter(k=>!changed.includes(k)),rng);
  const known=profile.tier===1?changed.concat(spare.slice(0,4)):profile.tier===2?[pick(changed,rng),...spare.slice(0,2)]:[pick(changed,rng)];
  return frame.map((n,j)=>known.includes(j)?n:null);
 });
 const shown=stairs?out.slice().reverse():out.slice(0,2);
 const r={kind:'blocks',rows:2,cols:4,start,target,plans,moves,bases:base.concat([0,0,0,0]),shown,extra,stairs};
 const proof=blocks.answer(r);
 if(!proof||!blocks.inspect(r,proof).correct)throw Error('Chybí průchozí plán '+id);
 return {rounds:[r],example:'Předloha '+shown.join(' · ')+'. Patky '+base.join(' · ')+'. Zásoba '+stock.join(' · ')+'.',
  solution:'Výška '+out.join(', ')+'. Doplnit '+extra.join(', ')+'. Jedna cesta ze zásoby B na patky A – '+proof.map(({from,to})=>names(from)+' → '+names(to)).join(', ')+'.'};
}
function rhythms(ctx){
 const {profile,seed,rng}=ctx;
 const max=profile.max;
 const steps=max<9?[1,Math.min(2,Math.floor(max/3))]:seed?shuffle(max>=14?[2,3,4]:[1,2,3],rng).slice(0,2):[2,3];
 const series=steps.map((d,i)=>{
  const first=seed||max<10?Math.floor(rng()*(max-3*d+1)):[2,1][i];
  const row=Array.from({length:4},(_,j)=>first+j*d);
  const gap=profile.tier===1?3:pick([1,2],rng);
  // Two visible equidistant differences determine every missing value.
  return {row,gap,options:shuffle([row[gap],...shuffle(Array.from({length:max+1},(_,j)=>j).filter(n=>n!==row[gap]),rng).slice(0,3)],rng)};
 });
 return {kind:'series',series};
}
const batches={D05:7,D06:2,DX:3,N01:7,NX:3,N04:4,N05:7,N06:2,D01:4};
function exercise(id,ctx){
 if(id==='D04')return rail.crossing(ctx);
 if(ctx.kind==='blocks')return beams(id,ctx);
 if(id==='G00')return {rounds:[{kind:'seals',tools:['serviceWheel','runeHammer','handLens']}],
  example:'Šest z ochozu, šest z dolů a šest ze síní měřičů.',solution:'Shora dolů – kolo, kladivo, čočka. Nástroje lze vložit v libovolném pořadí.'};
 const data=rubble.make({...ctx,batches:ctx.masterPick?6:batches[id]});
 for(const r of data.rounds){
  r.profile=ctx.learners.find(p=>p.id===r.ownerId).profile;
  r.kind='rubble';
 }
 if(id==='N04'){
  const r=rhythms(ctx);
  data.rounds.push(r);
  data.example+=' '+r.series.map(({row,gap})=>row.map((n,i)=>i===gap?'□':n).join(' · ')).join(' a ')+'.';
  data.solution+=' Chybějící hodnoty '+r.series.map(v=>v.row[v.gap]).join(' a ')+'.';
 }else if(id==='N06'||id==='D06'){
  const w=web.make({...ctx,job:id==='D06'?'colony':'echo'});
  data.rounds.push(...w.rounds.map(r=>({...r,kind:'number_web'})));
  data.example+=' '+w.example;
  data.solution+=' '+w.solution;
 }
 return data;
}
export function lowerTask(id,options={}){
 const job=lowerJobs[id];if(!job)return null;
 const seed=options.seed??0;
 if(!Number.isSafeInteger(seed))throw new RangeError('Neplatné číslo zadání');
 const {kind}=job;
 const salt=Array.from(id).reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619),2166136261);
 const learnersOf=kind==='optics'?'number_web':kind==='pulses'?'rubble':kind;
 const {learners,profile}=participants(learnersOf,options);
 const data=exercise(id,{seed,kind,id,masterPick:id==='N01'&&options.masterPick===true,learners,profile,rng:seededRandom(seed^salt),avoidIds:options.avoidIds});
 return {id,...job,profile,seed,source:'ulohy/merici.js',skill:kind==='blocks'?'Prostor a zachování počtu':kind==='seals'?'Třídění podle tvaru':kind==='optics'?'Stejné pravidlo na různých cestách':kind==='pulses'?'Pravidelnost a rozdíl':'Sčítání a odčítání',...data};
}
const types={lastRail:rail,blocks,rubble,number_web:web,
 seals:{answer:r=>r.tools},
 series:{answer:r=>r.series.map(({row,gap})=>row[gap])}};
export function lowerAnswer(task,index=0){
 const r=task.rounds[index];return r?types[r.kind].answer(r):null;
}
export function lowerInspect(task,index,value){
 const r=task.rounds[index];
 if(!r)return {correct:false,reason:'round'};
 if(types[r.kind].inspect)return types[r.kind].inspect(r,value);
 const answer=lowerAnswer(task,index);
 return {correct:Array.isArray(value)&&value.length===answer.length&&answer.every((n,i)=>value[i]===n)};
}
