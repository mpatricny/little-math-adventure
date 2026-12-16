export const places = {
  lake:     {kind:'lake',   room:'Jezero',          label:'Plavba'},
  landing:  {kind:'battle', room:'Přístaviště',     label:'Bublinoví krabi'},
  ascent:   {kind:'battle', room:'Borový výstup',   label:'Mechoví skřítci'},
  gorge:    {kind:'battle', room:'Suchá soutěska',  label:'Mufloni'},
  fork:     {kind:'mining', room:'Odbočka v soutěsce',label:'Zával'},
  ledge:    {kind:'battle', room:'Hornická římsa',  label:'Horské vosy'},
  guardian: {kind:'battle', room:'Povrchová žíla',  label:'Rudný brouk'},
  mine:     {kind:'mining', room:'Povrchová žíla',  label:'Těžba rudy'}
};
// Display names and the allowlist for a newly reported board must agree.
// A room can have a fight and a mining board. The order is not fixed.
const gallery={
 guild:{K03:{room:'Cech',label:'Zkoušky a liška'}},
 lake:{L00:places.lake},
 battle:{
  K02:{room:'Zbrojnice',label:'Příprava výstroje'},K03:{room:'Cech',label:'Procvičování'},
  R01:places.landing,T01:places.ascent,F03:places.gorge,T03:places.ledge,F02:places.guardian,
  P01:{room:'Zával nad tratí',label:'Dva sutníci'},P02:{room:'Malá kaverna',label:'Skalní netopýr'},
  'P03-obhlidka':{room:'Překladiště',label:'Kamenný hlídač'},
  P05:{room:'Štola modrých stop',label:'Křemenný sutník'},BX:{room:'Hnízdo královny',label:'Královna rudoštítů'}
 },
 mining:{
  'F03-zaval':places.fork,F02:places.mine,
  P01:{room:'Zával nad tratí',label:'Uvolnění lanka'},P05:{room:'Štola modrých stop',label:'Vyproštění nožky'}
 }
};
export function boardPlace(kind,room,stone){
 if(kind==='mining'&&room==='P01'&&stone>=4&&stone<=6)return {room:'Zával nad tratí',label:'Těžba rudy za lankem'};
 if(!Object.hasOwn(gallery,kind)||typeof room!=='string')return;
 if(kind==='battle'&&room==='P03')room='P03-obhlidka'; // early snapshots
 if(Object.hasOwn(gallery[kind],room))return gallery[kind][room];
}
const token=/^[0-9a-f]{32}$/;
const time=t=>Number.isSafeInteger(t)&&t>=946684800000&&t<7258118400000;
// Project only the confirmed first answer, matched to the actual math engine
// sequence. Neither the local room marker nor this report enters mastery data.
export function boardRows(seat,before,after,answers){
 const stats=after.mathStats.masteryData;
 const base=before.mathStats.masteryData.globalSolveSequence;
 const attempts=(stats.learningHistory?.attempts??[]).filter(r=>r.sequenceIndex>base)
  .sort((a,b)=>a.sequenceIndex-b.sequenceIndex);
 const records=[];
 let pos=0;
 for(const a of answers){
  // The comparison chapter stores all its ordinary answers as "battle",
  // including those drawn by the mining board. Match the actual evidence,
  // then keep the activity which presented it. A missing row must not shift
  // a later answer into a different room or consume the remaining batch.
  const meta=a.problem?.comparisonMeta;
  const expected=meta?'comparison:'+meta.stage+':'+meta.leftValue+':'+meta.rightValue:a.problem?.masteryKey;
  if(!expected&&a.context!=='lake')continue;
  const match=attempts.findIndex((r,i)=>i>=pos&&r.correct===a.correct&&
    (expected?r.problemKey===expected:true)&&
    (meta?r.source==='comparison':r.source!=='comparison'&&r.context===a.context));
  if(match<0)continue;
  const solved=attempts[match];pos=match+1;
  const {room,trip:run,at,band,stone}=a.location??{};
  const kind=a.test&&room==='K03'?'guild':a.context.startsWith('battle')||a.context.startsWith('shop_prep_')?'battle':a.context;
  if(!solved||!boardPlace(kind,room)||typeof run!=='string'||!token.test(run))continue;
  const {problemKey,sequenceIndex,correct,timestamp,responseTimeMs,assisted}=solved;
  if(!Number.isSafeInteger(sequenceIndex)||correct!==a.correct)continue;
  const started=time(at)?at:timestamp;
  records.push({key:'answer.'+seat+'.'+sequenceIndex,seat,run,started,kind,room,
   ...(kind==='mining'&&Number.isInteger(stone)&&stone>=1&&stone<=6?{stone}:{}),
   band:typeof band==='string'&&/^[A-E]$/.test(band)?band:'',problemKey,context:a.context,sequenceIndex,correct,
   assisted:!!assisted,responseTimeMs,timestamp});
 }
 return records;
}
