// Read-only adult view. Journal keys & device identifiers never enter the HTML.
import {boardPlace} from './useky.mjs';
import {labels,rooms} from '../../docs/design-drafts/silverpond-passage-v4/vyprava/prostredi.js';
const domains={A:'0–5',B:'0–8',C:'0–10',D:'0–20 bez přechodu',E:'0–20 s přechodem'};
const exercises={...labels,web:'Pavučiny',bridge:'Stavba mostu',smith:'Kovárna',cubes:'Krychle',rail:'Vozíky',lift:'Výtah',battle:'Boj',guild:'Cech',mining:'Těžba'};
const scenes={...rooms,T01:'Borový výstup',BX:'Hnízdo'};
const skill={exam:'Zkouška',band_gate:'Pásmo',fluency:'Plynulost',mastery_challenge:'Mistrovství',shop_prep_sword:'Příprava meče',shop_prep_shield:'Příprava štítu',battle:'Útok',battle_pet:'Liška',battle_sword:'Meč',battle_block:'Štít',lake:'Plavba',mining:'Těžba'};
const when=n=>new Date(n).toLocaleString('cs-CZ',{timeZone:'Europe/Prague',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const avg=ns=>ns.length?ns.reduce((s,n)=>s+n,0)/ns.length:0;
const fmt=ms=>{
 if(ms==null)return '—';
 const n=Math.round(ms/100);
 return (n>=600?Math.floor(n/600)+' min ':'')+(n%600/10).toLocaleString('cs-CZ',{minimumFractionDigits:1})+' s';
};
const diff=r=>[domains[r.band],r.tier?'stupeň '+r.tier:null].filter(Boolean).join(' · ')||'Společný plán';
const names=(r,players)=>r.seat===-1?'Družina':esc(players[r.seat]);
const puzzleLabel=r=>exercises[r.kind]+(['web','stamp'].includes(r.kind)?' · '+(scenes[r.room]??esc(r.room)):'');
const answerLabel=r=>{
 const item=boardPlace(r.kind,r.room,r.stone);
 return item?item.room+' · '+item.label:exercises[r.kind]+' · '+esc(r.room);
};
const table=(cols,rows)=>'<div class="scroll"><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const bar=(t,max)=>'<i><b style="width:'+Math.max(1,Math.round(t/(max||1)*100))+'%"></b></i>';
const grade=r=>r.done?'Hotovo':'Rozehráno';
const quality=r=>[grade(r),r.partial?'část času chybí':null,r.assisted?'s nápovědou':null].filter(Boolean).join(' · ');
const total=rows=>rows.reduce((s,r)=>s+(r.sequenceIndex?r.responseTimeMs:r.activeMs),0);
const formatProblem=r=>{
 const [key,,left,right]=(r.problemKey??'').split(':');
 return key==='comparison'?esc(left+' ◇ '+right):esc((r.problemKey?.split(':')[1]||'—').replaceAll('vs',' ◇ ').replaceAll('+',' + ').replaceAll('-',' − ').replaceAll('=',' = '));
};

export function summaries(items){
 const groups=new Map();
 for(const r of items){
  // A wind step has both a locked math answer and a complete exercise clock.
  // Never sum the same step twice, even if the two HTTP requests arrive apart.
  if(r.kind==='lake')continue;
  const label=r.sequenceIndex?answerLabel(r):puzzleLabel(r);
  const k=[label,r.seat].join('/');
  const g=groups.get(k)??{label,seat:r.seat,timed:!r.sequenceIndex,rows:[]};
  g.rows.push(r);groups.set(k,g);
 }
 return [...groups.values()].map(g=>{
  const done=g.rows.filter(r=>r.sequenceIndex||r.done);
  const whole=done.filter(r=>!r.partial);
  return {...g,completed:done.length,ms:total(g.rows),mean:whole.length?total(whole)/whole.length:null};
 });
}
export function webSeries(items,seat){
 const rows=items.filter(r=>r.kind==='web'&&r.seat===seat);
 const prior=new Map();
 return rows.map(r=>{
  // Only like-for-like comparisons. Never turn observations into unlocks.
  const key=[r.band,r.tier,r.slots,r.layout,r.assisted].join('.');
  const usable=r.done&&!r.partial;
  const last=prior.get(key);
  if(usable)prior.set(key,r.activeMs);
  return {r,change:usable&&last!=null?r.activeMs-last:null};
 });
}

// Preserve the order in which the learner encountered each level. Returning
// to an easier range starts a fresh segment instead of folding it into the past.
export function rangeHistory(rows){
 const stages=[];
 for(const {r} of rows){
  const {band,tier}=r;
  let stage=stages.at(-1);
  if(!stage||stage.band!==band||stage.tier!==tier){
   stage={band,tier,started:r.started,total:0,completed:0,timed:0,ms:0,low:r.slots,high:r.slots};
   stages.push(stage);
  }
  stage.total++;stage.low=Math.min(stage.low,r.slots);stage.high=Math.max(stage.high,r.slots);
  if(r.done)stage.completed++;
  if(r.done&&!r.partial){stage.ms+=r.activeMs;stage.timed++}
 }
 return stages;
}
function stagesView(rows){
 const stages=rangeHistory(rows);
 return '<div class="history">'+stages.map(st=>{
  const slots=st.low===st.high?st.low:st.low+'–'+st.high;
  return '<section><strong>'+diff(st)+'</strong><br>'+st.completed+' / '+st.total+' hotovo · '+slots+' polí<br>'+
    (st.timed?fmt(st.ms/st.timed)+' na síť':'Zatím bez průměru')+'</section>';
 }).join('<em aria-hidden="true">→</em>')+'</div>';
}
function panel(seat,items,players){
 const rows=webSeries(items,seat);
 if(!rows.length)return '';
 const high=rows.reduce((n,q)=>Math.max(n,q.r.activeMs),0);
 const complete=rows.filter(q=>q.r.done&&!q.r.partial).map(q=>q.r.activeMs);
 const title=esc(players[seat]);
 return `<article><h3>${title}<span>${complete.length?fmt(avg(complete))+' v průměru':'Zatím rozehráno'}</span></h3>
 ${stagesView(rows)}
 ${table(['Začátek','Místo','Obtížnost','Políčka','První řešení','Celkem','Změna','Pokusy','Stav'],rows.map(({r,change})=>[
  when(r.started),(scenes[r.room]??esc(r.room))+' · '+(r.index+1),diff(r),r.slots,
  fmt(r.firstMs)+(r.firstCorrect===false?' ×':r.firstCorrect?' ✓':''),bar(r.activeMs,high)+fmt(r.activeMs),
  change==null?'—':(change<0?'−':change>0?'+':'')+fmt(Math.abs(change)),r.attempts,quality(r)
 ]))}</article>`;
}
const css=`:root{color:#1b3341;background:#f4f4ef;font:16px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}body{margin:0 auto;padding:24px clamp(14px,4vw,55px) 60px;max-width:1340px}header{padding:24px 28px;background:#163b43;color:white;border-radius:20px}header p{color:#d8e6e2;max-width:84ch}small{color:#ecd49b;font-weight:650;letter-spacing:.13em}h1{font:650 clamp(30px,5vw,46px) Georgia,serif;letter-spacing:-.03em;margin:9px 0}h2{font:600 26px Georgia,serif;margin:32px 0 8px}h3{margin:0;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;font-size:20px;padding:12px 16px}span{font-size:14px;color:#15695f}article,details{margin-top:14px;background:white;border:1px solid #d6dfdb;border-radius:14px;overflow:hidden}p{margin:6px 0 13px;color:#506067;max-width:94ch}nav{display:flex;gap:9px;overflow:auto;padding:16px 0 0}a{flex-shrink:0;text-decoration:none;color:#15454a;padding:8px 14px;border:1px solid #bbcfcc;border-radius:24px;background:#fff}a:hover,a[aria-current]{background:#196554;color:white}summary{cursor:pointer;padding:15px 19px;font-weight:650}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:12px 15px;text-align:left;white-space:nowrap}th{font-size:12px;background:#dfece7;color:#364f4c}td{border-bottom:1px solid #e8eee8}tr:hover td{background:#fffae8}i{display:inline-block;width:74px;border-radius:9px;background:#e9efea;margin-right:8px}b{display:block;background:#28938a;border-radius:9px;height:9px}.history{display:flex;gap:14px;align-items:center;overflow:auto;padding:0 16px 16px}.history section{flex:none;padding:10px 18px;font-size:14px;border:1px solid #dae7e4;background:#f3f8f6;border-radius:12px}.history strong{color:#145346}.history em{font-size:20px;font-style:normal;color:#52766b}a:focus-visible,summary:focus-visible{outline:3px solid #a25422;outline-offset:-3px}@media(max-width:600px){header{padding:16px}body{font-size:15px;padding-top:12px}td,th{padding:10px}}`;

export function journalPage(all,players,number=0){
 const runs=[...new Set(all.map(r=>r.run))];
 const use=Number.isSafeInteger(number)&&number>0&&number<=runs.length?number:0;
 const items=use?all.filter(r=>r.run===runs[use-1]):all;
 const groups=summaries(items);
 const webs=players.map((_,i)=>panel(i,items,players)).join('');
 const tasks=items.filter(r=>!r.sequenceIndex);
 const answers=items.filter(r=>r.sequenceIndex);
 const nav=runs.map((run,i)=>`<a href="?vyprava=${i+1}" ${use===i+1?'aria-current="page"':''}>Výprava ${i+1} · ${when(all.find(r=>r.run===run).started)}</a>`).reverse().join('');
 return `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Deník úloh · Kamenohrad</title><style>${css}</style><body>
 <header><small>KAMENOHRAD · PRO RODIČE</small><h1>Deník úloh</h1>
 <p>${all.length?'Poslední záznam '+when(all.reduce((t,r)=>Math.max(t,r.updated??r.started),0))+'. Obnovením stránky načteš nový postup.':'Zatím tu nejsou měření. První se objeví po zahájení úlohy v nové verzi výpravy.'}</p></header>
 ${nav?`<nav><a href="/rozbor" ${use?'':'aria-current="page"'}>Všechny výpravy</a>${nav}</nav>`:''}
 <h2>Čas podle prostředí</h2>
 <p>U hlavolamů běží čas během tahu včetně oprav. Pauza, skrytá karta, otočení na výšku a automatický pohyb stroje se vynechávají. U boje a těžby se sčítá čas do prvních odpovědí. Světla na molu i stavbu mostu řeší družina společně.</p>
 ${groups.length?'<article>'+table(['Hráč','Prostředí','Měření','Hotovo','Celkem','Průměr na úlohu'],groups.map(g=>[
  names(g,players),g.label,g.timed?'Aktivní tah':'Odpovědi',g.completed+' / '+g.rows.length,fmt(g.ms),fmt(g.mean)
 ]))+'</article>':''}
 <h2>Pavučiny v čase</h2>
 <p>Pás pod jménem ukazuje postup mezi číselnými obory. Čas prvního řešení končí vyplněním celé sítě. Změnu počítáme proti předchozí dokončené síti stejného tvaru, oboru, stupně, počtu polí a použití nápovědy. Do průměru patří jen úplná měření. Rychlost ani chyby nemění obtížnost.</p>
 ${webs||'<p>Zatím žádná pavučina.</p>'}
 ${tasks.length?`<details><summary>Všechny hlavolamy a plavba · ${tasks.length}</summary>${table(['Začátek','Hráč','Úloha','Obor a stupeň','První řešení','Celkem','Pokusy','Stav'],tasks.map(r=>[when(r.started),names(r,players),puzzleLabel(r)+' · '+(r.index+1),diff(r),fmt(r.firstMs),fmt(r.activeMs),r.attempts,quality(r)]))}</details>`:''}
 ${answers.length?`<details><summary>Příklady podle místností a nepřátel · ${answers.length}</summary>${table(['Čas','Hráč','Místo a střet','Akce','Příklad','Výsledek','Čas odpovědi'],answers.map(r=>[when(r.started),names(r,players),answerLabel(r),skill[r.context],formatProblem(r),r.correct?'Správně':'Chyba',fmt(r.responseTimeMs)]))}</details>`:''}
 <p>Deník je dostupný jen na tomto Macu. Zaznamenává dobu s otevřeným úkolem. Když dítě nechá hru běžet a odejde bez pauzy, čas běží dál.</p></body></html>`;
}
