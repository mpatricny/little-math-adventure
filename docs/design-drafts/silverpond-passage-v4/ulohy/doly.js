// Authoring preview. Uses the same participant snapshots, problem deck and
// stamp evaluator as the upper floor. No scene dependencies and no save writes.
import { seededRandom, shuffle, pick, pickPuzzle } from '../../../../src/systems/puzzles/PuzzleRandom';
import { allowsStep } from '../../../../src/systems/puzzles/PuzzleDifficulty';
import { systems } from './catalog.js';
import { participants } from './profile.js';
import * as stamp from './kovani.js';
import * as rubble from './tezba.js';

export const mineJobs = {
  M01: {
    kind:'rubble', job:'copper', title:'Měděný zával',
    brief:'Po čtveřicích odkrývej zával. V mědi vězí černý kroužek a dlouhý pás.',
    result:'Těsnění patří do otevřeného hrdla pumpy. Pás spraví protržené měchy.'
  },
  M02: {
    kind:'rubble', job:'sump', title:'Čerpadlová dílna',
    brief:'Usaď kroužek. Dvě čtveřice uvolní usazeniny na dně jímky.',
    result:'Voda se rozběhne až na terasu. Z jímky vyzvedneš lampu pro cestu do skladů.'
  },
  M03: {
    kind:'hooks', job:'crossing', title:'K2 · Proti sobě',
    brief:'Měděný pás drží měchy. Sleduj dva kroky protějšího háku. Dojeď k výhybce, přepni ji a na druhé větvi srovnej oba háky.',
    result:'Spustí se lávka ke stanici. V kuželu světla se objeví nedoručené zásilky. Cesta k peci je otevřená.'
  },
  MX: {
    kind:'cipher', job:'seals', title:'Pečeti na zásilkách',
    brief:'Čtyři zámky mají každý svou dvojici součtů. Zjisti hodnotu zdvojené pečeti a na kotoučích nastav tři čísla podle obrázků.',
    result:'Zásuvka ukrývá slitinu. Až budeš mít také vykovaný hrot, brusírna z obou udělá mistrovský krumpáč.'
  },
  M05: {
    kind:'stamp', job:'point', title:'S3 · Obrácený otisk',
    brief:'Překlop raznici zleva doprava. Na každé ze čtyř stran hrotu doplň do kovu jen chybějící údery. Hladké místo zůstane bez úderu.',
    result:'Krumpáč síly 4 rozruší tvrdý nános v rozvodně za chladicím ochozem.'
  },
  M06: {
    kind:'rubble', job:'slag', title:'Zatvrdlá struska',
    brief:'Hrotem z kovárny rozbij tři vrstvy strusky. Pod nimi je čtyřhran na Brumovo kolo.',
    result:'Kolem seřiď rozvod tepla. S kladivem předků si vezmi zpátky i kolo pro další stroje.'
  }
};
const mineSystems = {
  rubble:systems.rubble,
  stamp:{...systems.stamp,origin:'Stejný výpočet jako u městské kovárny. Postupně zrcadlíš čtyři strany hrotu. U některých už začal kovat strážce.'},
  hooks:{name:'Krokování',file:'doly.js',skill:'Složený pohyb, směr, rozdíl poloh a změna větve.',
    reuse:'Rozšířit vozík',origin:'Jako při opravě koleje udává kámen změnu polohy. Cíl teď určí dva kroky protějšího jezdce.'},
  cipher:{name:'Pečeti',file:'doly.js',skill:'Rozklad na dvě stejné části, chybějící sčítanec a dosazení.',
    reuse:'Nové razicí kotouče',origin:'Hvězda a kapka na zámku i na jeho kotoučích mají stejnou hodnotu. Další zámek má vlastní razidla.'}
};

function makeRubble(ctx) {
  const effects = {
    copper:['copper','copper','copper','copper','gasket','band'],
    sump:['sump','lamp'], slag:['slag','slag','shaft']
  }[ctx.job];
  const deck = rubble.make(ctx);
  const rounds = deck.rounds.slice(0,effects.length).map((r,i)=>({
    ...r, effect:effects[i],profile:ctx.learners[i%ctx.learners.length].profile
  }));
  const samples = rounds.slice(0,ctx.learners.length);
  const lines = samples.map(r=>(samples.length>1?r.ownerId+' · ':'')+rubble.answer(r).join(', ')+'.');
  return {rounds, example:deck.example, solution:lines.join(' ')+' Celkem '+rounds.length+' × 4 příklady.'};
}

// A switch at the fork costs one physical stone. A duplicate value therefore
// needs two distinct stones. False starts return the actual trajectory for replay.
const hookPools = new Map();
function hookPool(max,tier,subtraction) {
  const key = [max,tier,subtraction].join('/');
  if (hookPools.has(key)) return hookPools.get(key);
  const positions = Array.from({length:max+1},(_,i)=>i);
  const step = tier===1?2:3;
  const paths = [];
  for (const start of positions) for (const fork of positions) for (const finish of positions) {
    if (start===finish || start===fork || fork===finish) continue;
    const a=fork-start,b=finish-fork;
    if (Math.max(Math.abs(a),Math.abs(b))>step) continue;
    if ((!subtraction || tier===1) && (a<0 || b<0)) continue;
    if (subtraction && tier===3 && a>0 && b>0) continue;
    paths.push({start,fork,finish});
  }
  const pool = [];
  for (const route of paths) {
    for (const otherStart of positions) for (const middle of positions) {
      if (otherStart===route.start || otherStart===route.finish) continue;
      const otherMoves=[middle-otherStart,route.finish-middle];
      if (otherMoves.some(n=>!n || Math.abs(n)>step || (n<0 && (!subtraction || tier<3)))) continue;
      pool.push({...route,otherStart,otherMoves});
    }
  }
  hookPools.set(key,pool);
  return pool;
}
const commandName = v => v==='switch'?'výhybka':(v>0?'→':'←')+Math.abs(v);
function makeHooks({profile,learners,rng,seed}) {
  const {tier,subtraction}=profile,max=Math.min(profile.max,10);
  const sample = seed===0 && tier===2 && max>=7;
  const path = sample ? {start:3,fork:5,finish:7,otherStart:2,otherMoves:[2,3]}
    : pickPuzzle(hookPool(max,tier,subtraction),rng);
  const {start,fork,finish,otherStart,otherMoves}=path;
  const moves=[fork-start,finish-fork];
  const spare=shuffle([1,2,3,-1,-2,-3].filter(n=>(subtraction||n>0)&&!moves.includes(n)),rng).slice(0,tier);
  const stock=shuffle([...moves,'switch',...spare],rng);
  const a=learners[0].id,b=learners.at(-1).id;
  const round = {...path,otherMoves:[...otherMoves],min:0,max,stock,slots:3,ownerId:a,owners:[a,b,b],profile};
  return {rounds:[round],
    example:'Protější hák · '+otherStart+', '+otherMoves.map(commandName).join(', ')+'. Start '+start+', výhybka '+fork+'. Kameny · '+stock.map(commandName).join(', ')+'.',
    solution:'Háky se potkají na '+finish+'. Naprogramuj '+[moves[0],'switch',moves[1]].map(commandName).join(', ')+'.'};
}
function hookAnswer(r) {
  const first=r.stock.indexOf(r.fork-r.start);
  return [first,r.stock.indexOf('switch'),r.stock.findIndex((v,i)=>i!==first&&v===r.finish-r.fork)];
}
function inspectHooks(r,program) {
  if (!Array.isArray(program)) return {correct:false,reason:'commands'};
  let position=r.start,branch=false;
  const used=new Set(), frames=[{position,branch}];
  for (const [step,i] of program.entries()) {
    const fail=reason=>({correct:false,reason,step,position,branch,frames});
    if (step>=r.slots) return fail('done');
    if (!Number.isInteger(i) || i<0 || i>=r.stock.length || used.has(i)) return fail('stone');
    used.add(i);
    const command=r.stock[i];
    if (command==='switch') {
      if (step!==1 || position!==r.fork || branch) return fail('switch');
      branch=true;
    } else {
      if (step===1) return fail('switch');
      const next=position+command;
      if (next<r.min || next>r.max) return fail('buffer');
      position=next;
    }
    frames.push({position,branch,command});
    if (step===0 && position!==r.fork) return fail('fork');
    if (step===2 && position!==r.finish) return fail('align');
  }
  return {correct:program.length===r.slots && branch && position===r.finish,position,branch,frames};
}

// The guardian gradually pre-strikes cells. Catalogue only assignments with
// one deliberate blank AND at least one double blow left to do. Otherwise
// "tap every non-empty square once" would solve the harder plates by chance.
const platePools=new Map();
function plates(top,done) {
  const key=top+'/'+done;
  if (platePools.has(key)) return platePools.get(key);
  const pool=[];
  for (let n=0;n<(top+1)**4;n++) {
    const die=Array.from({length:4},(_,j)=>Math.floor(n/(top+1)**j)%(top+1));
    if (die[0]===die[3] || die[1]===die[2] || !die.includes(top)) continue;
    if (die.filter(v=>!v).length!==1) continue;
    const r={rows:1,cols:4,turn:'mirror',stamp:die,active:[0,1,2,3]};
    function fill(stock=[],left=done) {
      if (stock.length===4) {
        if (left) return;
        const answer=stamp.answer({...r,stock});
        if (Math.max(...answer)>=2) pool.push({stamp:die,stock,shape:die.join(),hits:answer.join()});
        return;
      }
      fill([...stock,0],left);
      if (left) for (let v=1;v<die[3-stock.length];v++) fill([...stock,v],left-1);
    }
    fill();
  }
  platePools.set(key,pool);
  return pool;
}

function makePoint({learners,seed,rng}) {
  const shapes=new Set(),hits=new Set(),rounds=[];
  for (let i=0;i<4;i++) {
    const {id:ownerId,profile}=learners[i%learners.length];
    const top=profile.tier+1,done=Math.min(profile.tier,i);
    const pool=plates(top,done).filter(r=>!shapes.has(r.shape) && !hits.has(r.hits));
    const plate=!i && seed===0 && top===3 ? pool.find(r=>r.shape==='1,3,2,0') : pick(pool,rng);
    shapes.add(plate.shape);
    hits.add(plate.hits);
    rounds.push({rows:1,cols:4,turn:'mirror',stamp:[...plate.stamp],stock:[...plate.stock],active:[0,1,2,3],ownerId,profile});
  }
  return {rounds,
    example:'Čtyři strany hrotu. Raznice · '+rounds.map(r=>r.stamp.join(' ')).join(' / ')+'. Předkováno · '+rounds.map(r=>r.stock.join(' ')).join(' / ')+'.',
    solution:'Další údery po překlopení · '+rounds.map(r=>stamp.answer(r).join(' ')).join(' / ')+'.'};
}

const sealName = key=>key==='star'?'★':'💧';
function cipherAnswer(r) {
  const first=r.sums[0]/2,second=r.sums[1]-first;
  return [first,...r.code.map(k=>k===r.first?first:second)];
}
function inspectCipher(r,value) {
  if (!Array.isArray(value) || value.length>4) return {correct:false,reason:'answers'};
  const target=cipherAnswer(r);
  const mismatches=target.flatMap((n,i)=>i<value.length&&n!==value[i]?[i]:[]);
  return {correct:!mismatches.length && value.length===4,mismatches};
}
function makeCipher({learners,seed,rng}) {
  const codes=shuffle(['101','010','001','110','011','100'],rng);
  const choices=[1,2,3,4,5],used=new Set(),rounds=[];
  for (let i=0;i<4;i++) {
    const {id:ownerId,profile}=learners[i%learners.length];
    const first=i%2?'drop':'star',second=i%2?'star':'drop';
    const sample=!i && seed===0 && profile.max>=7 && profile.tier===2;
    const pool=[];
    for (const a of choices) for (const b of choices) {
      if (a===b || used.has(a+','+b) || !allowsStep(profile,a,a) || !allowsStep(profile,a,b)) continue;
      pool.push([a,b]);
    }
    const level=pool.filter(([a,b])=>profile.tier===1?Math.max(a,b)<=3:profile.tier===3?Math.min(a,b)>=2&&Math.abs(a-b)<=2:a>=2);
    const [a,b]=sample?[3,4]:pick(level.length?level:pool,rng);
    used.add(a+','+b);
    const order=sample?'101':codes[0];
    codes.splice(codes.indexOf(order),1);
    const code=Array.from(order,d=>d==='0'?first:second);
    rounds.push({ownerId,profile,first,second,code,sums:[a+a,a+b],choices:[...choices]});
  }
  const symbols=r=>r.code.map(sealName).join(' ');
  return {rounds,
    example:rounds.map(r=>sealName(r.first)+' + '+sealName(r.first)+' = '+r.sums[0]+', '+sealName(r.first)+' + '+sealName(r.second)+' = '+r.sums[1]+' → '+symbols(r)).join(' / ')+'.',
    solution:rounds.map(r=>{const [key,...code]=cipherAnswer(r);return sealName(r.first)+' je '+key+', kód '+code.join('–')}).join(' / ')+'.'};
}
const handlers = {
  rubble:{make:makeRubble,inspect:rubble.inspect,answer:rubble.answer},
  stamp:{make:makePoint,inspect:stamp.inspect,answer:stamp.answer},
  hooks:{make:makeHooks,inspect:inspectHooks,answer:hookAnswer},
  cipher:{make:makeCipher,inspect:inspectCipher,answer:cipherAnswer}
};
export function mineTask(id,options={}) {
  if (!Object.hasOwn(mineJobs,id)) return null;
  const {kind,title,brief,result,job}=mineJobs[id];
  const {name:system,file,skill,reuse,origin}=mineSystems[kind];
  const seed=options.seed??0;
  if (!Number.isSafeInteger(seed)) throw new RangeError('Neplatné číslo zadání');
  const salt=Array.from(id).reduce((h,ch)=>Math.imul(h^ch.charCodeAt(0),16777619),2166136261);
  const {learners,profile}=participants(kind,options);
  const data=handlers[kind].make({job,seed,profile,learners,rng:seededRandom(seed^salt)});
  return {id,kind,title,brief,result,system,source:'ulohy/'+file,skill,reuse,origin,seed,profile,...data};
}
function roundAt(task,index) {
  if (!task || !Object.hasOwn(mineJobs,task.id) || mineJobs[task.id].kind!==task.kind ||
      !Number.isInteger(index) || !Array.isArray(task.rounds)) return;
  return task.rounds[index];
}
export function mineInspect(task,index,value) {
  const round=roundAt(task,index);
  return round ? handlers[task.kind].inspect(round,value) : {correct:false,reason:'round'};
}
export function mineAnswer(task,index=0) {
  const round=roundAt(task,index);
  return round ? handlers[task.kind].answer(round) : null;
}
