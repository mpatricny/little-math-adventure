// Read-only analysis of a pair of local snapshots, including first-answer history.
// No network or browser access. Keep the report and inputs in .local-saves only.
import {readFile,writeFile,rename,chmod} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {join,basename} from 'node:path';
import assert from 'node:assert/strict';
import {reconstruct} from './useky.mjs';
import {roomDetails,styles} from './casti-rozboru.mjs';

const privateDir=fileURLToPath(new URL('../../.local-saves/vyprava/',import.meta.url));
const tags={lake:'Jezero',battle:'Útok',battle_pet:'Liška',battle_sword:'Meč',battle_block:'Štít',mining:'Těžba'};
const forms={result_unknown:'Výsledek',missing_part:'Doplnění čísla',compare_equation_vs_number:'Porovnání'};
const group=r=>r.context==='lake'?'Jezero':r.context==='mining'?'Těžba':'Souboje';
const pad=n=>String(n).padStart(2,'0');
const time=t=>new Date(t).toLocaleTimeString('cs-CZ',{timeZone:'Europe/Prague',hour12:false});
const date=t=>new Date(t).toLocaleDateString('cs-CZ',{timeZone:'Europe/Prague',day:'numeric',month:'long',year:'numeric'});
const decimal=x=>x.toLocaleString('cs-CZ',{maximumFractionDigits:1});
const sec=x=>decimal(x/1000)+' s';
const dur=ms=>{
 const s=Math.round(ms/1000);
 return Math.floor(s/60)+' min '+pad(s%60)+' s';
};
const timeSum=ms=>Math.floor(ms/60000)+' min '+sec(ms%60000);
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
const mark=r=>r.correct?(r.assisted?'✓ s pomocí':'✓'):'Chyba';
const exercise=row=>row.problemKey.split(':')[1].replaceAll('vs',' ◇ ').replaceAll('-', ' − ').replaceAll('+',' + ').replaceAll('=',' = ');
function stats(a){
 const xs=a.map(x=>x.responseTimeMs).sort((a,b)=>a-b);
 return {n:a.length,ok:a.filter(x=>x.correct).length,help:a.filter(x=>x.assisted).length,
  sum:xs.reduce((a,b)=>a+b,0),median:xs.length?(xs[Math.floor(xs.length/2)]+xs[Math.floor((xs.length-1)/2)])/2:null,
  unique:new Set(a.map(x=>x.problemKey.split(':')[1])).size};
}
export function analyze(before,after,paired){
 assert.equal(before.length,after.length);
 const people=before.map(({save:b},i)=>{
  const found=after.filter(s=>s.save.player.gameplayProfileId===b.player.gameplayProfileId);
  assert(b.player.gameplayProfileId&&found.length===1,'Nelze spárovat snímky.');
  const e=found[0].save,previous=b.mathStats,current=e.mathStats;
  assert.equal(e.player.name,b.player.name);
  const old=previous.masteryData.globalSolveSequence,delta=current.totalAttempts-previous.totalAttempts;
  const rows=current.masteryData.learningHistory.attempts.filter(x=>x.sequenceIndex>old).sort((x,y)=>x.sequenceIndex-y.sequenceIndex)
   .map(({timestamp,problemKey,form,context,correct,responseTimeMs,sequenceIndex,assisted})=>({i,timestamp,problemKey,form,context,correct,responseTimeMs,sequenceIndex,assisted:!!assisted}));
  assert.equal(delta,current.masteryData.globalSolveSequence-old,'Rozdíl v počítadle dovedností.');
  assert.equal(rows.length,delta,'Chybí část historie. Neodhadovat chybějící údaje.');
  assert.equal(stats(rows).ok,current.correctAnswers-previous.correctAnswers,'Nesedí správnost.');
  rows.forEach((r,j)=>{
   assert.equal(r.sequenceIndex,old+j+1);assert(Number.isFinite(r.timestamp)&&Number.isFinite(r.responseTimeMs)&&r.responseTimeMs>=0);
   assert(Object.hasOwn(tags,r.context),'Ve stejném intervalu proběhla i jiná hra.');
  });
  const a=b.player.kamenohradVyprava?.receipts??{},z=e.player.kamenohradVyprava?.receipts??{};
  const pending=Object.entries(z).reduce((n,[k,v])=>n+v-(a[k]??0),0);
  assert(pending>=rows.length,'Některé odpovědi nejsou z této výpravy.');
  const target=previous.masteryData.practice?.targetId;
  const [startScore,endScore]=[previous,current].map(s=>s.masteryData.subAtoms?.[target]?.successfulSolves);
  const items=rows.filter(q=>q.problemKey.split(':')[0]===target);
  const skill=target&&items.length&&[startScore,endScore].every(Number.isFinite)
   ?{target,startScore,endScore,items:items.length,example:exercise(items[0])}:null;
  return {name:b.player.name,initialLevel:b.player.level,skill,from:previous.totalAttempts,to:current.totalAttempts,level:e.player.level,rows,...stats(rows)};
 });
 const all=people.flatMap(p=>p.rows).sort((a,b)=>a.timestamp-b.timestamp),first=all[0]?.timestamp,last=all.at(-1)?.timestamp;
 assert(all.length>0,'Nebyly zaznamenány žádné nové odpovědi.');
 if(paired!=null)assert(Number.isFinite(paired)&&paired<=first&&first-paired<86400000,'Čas párování neodpovídá této hře.');
 const gaps=all.slice(1).map((b,j)=>({a:all[j],b,ms:b.timestamp-all[j].timestamp})).sort((a,b)=>b.ms-a.ms);
 return {people,all,first,last,paired,gap:gaps[0],...stats(all)};
}
function table(labels,rows,cls=''){
 return `<div class="scroll"><table class="${cls}"><thead><tr>${labels.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(xs=>(cls.startsWith('entries')&&xs.at(-2)==='Chyba'?'<tr class="error">':'<tr>')+xs.map((x,i)=>i===0?'<th scope="row">'+esc(x)+'</th>':'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
export function report(data){
 const {people,all,n,ok,help,first,last,paired,gap,sum}=data;
 const span=last-first,start=paired??first;
 const percentage=t=>100*(t-start)/Math.max(1,last-start);
 const lanes=people.map((p,i)=>`<div class="lane"><b>${esc(p.name)}</b><div class="rail">${p.rows.map(r=>`<i title="${esc([time(r.timestamp),r.location,tags[r.context],exercise(r),mark(r)].filter(Boolean).join(' · '))}" style="left:${percentage(r.timestamp)}%" class="${r.context==='lake'?'a':r.context==='mining'?'c':'b'} ${r.correct?'':'bad'}"></i>`).join('')}</div></div>`).join('');
 const names=people.map(p=>p.name);
 const summary=people.map(p=>[p.name,p.from+' → '+p.to,p.ok+' / '+p.n,p.n?decimal(100*p.ok/p.n)+' %':'–',p.help,p.unique,p.n?sec(p.median):'–']);
 const progress=people.filter(p=>p.skill).map(p=>{
  const {target,startScore,endScore,items,example}=p.skill;
  const level=p.initialLevel===p.level?p.level:p.initialLevel+' → '+p.level;
  return [p.name,level,target,example,items,startScore+' → '+endScore];
 });
 const activity=['Jezero','Souboje','Těžba'].map(k=>{
  const byPlayer=people.map(p=>stats(p.rows.filter(r=>group(r)===k)));
  return [k,...byPlayer.map(a=>a.ok+' / '+a.n),...byPlayer.map(a=>a.n?sec(a.median):'–'),byPlayer.reduce((sum,a)=>sum+a.n,0),timeSum(byPlayer.reduce((sum,a)=>sum+a.sum,0))];
 });
 const types=people.flatMap(p=>Object.entries(forms).map(([id,label])=>{
  const a=stats(p.rows.filter(r=>r.form===id&&r.context!=='lake'));
  return a.n?[p.name,label,a.ok+' / '+a.n,a.unique,sec(a.median)]:null;
 }).filter(Boolean));
 const {battle,puzzles}=roomDetails(data,{esc,table,stats,mark,exercise,time,sec,dur,timeSum,tags});
 const where=r=>r.location?' · '+esc(r.location):'';
 const routed=!!data.blocks?.length;
 const mistakes=all.filter(r=>!r.correct).map(x=>{
  const follow=all.find(y=>x.i===y.i&&y.timestamp>x.timestamp&&x.problemKey===y.problemKey&&y.correct);
  return `<p><b>${esc(people[x.i].name)}</b> · ${time(x.timestamp)}${where(x)} · ${esc(exercise(x))} · ${sec(x.responseTimeMs)}. ${follow?'Stejné zadání přišlo znovu v '+time(follow.timestamp)+where(follow)+'. Podruhé správně za '+sec(follow.responseTimeMs)+'.':''}</p>`;
 }).join('');
 const timeline=all.map((r,j)=>[j+1,time(r.timestamp),names[r.i],...(routed?[r.location??'Neurčeno']:[]),tags[r.context],exercise(r),mark(r),sec(r.responseTimeMs)]);
 return `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Výprava · ${esc(date(first))}</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1060px;background:#f6f4ee;color:#192f39;font:16px/1.53 -apple-system,BlinkMacSystemFont,Arial,sans-serif;padding:26px min(4vw,36px) 60px}h1,h2,h3,p{margin:0 0 .65rem}h1,h2{font-family:Georgia,serif;letter-spacing:-.03em}h1{font-size:clamp(2rem,4vw,3rem);margin:.1em 0}h2{font-size:1.55rem}h3{font-size:1.05rem;margin-top:1rem}header,section,details{margin-top:22px;padding:clamp(16px,3vw,30px);border:1px solid #dfe4df;border-radius:20px;background:#fff}header{background:#122f39;color:#faf8ee}header small{color:#ffd48d;letter-spacing:.13em;font-weight:650}header p{color:#d7e5df}header strong{color:#fff7ce}.sub{color:#4a6369;font-size:14px;margin:12px 0 0}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:15px}th,td{text-align:right;padding:10px 9px;border-bottom:1px solid #e1e9e9}th:first-child{text-align:left;padding-left:0}thead{color:#376574;font-size:13px}thead th{background:white;position:sticky;top:0}tr:last-child td,tr:last-child th{border-bottom:none}tbody tr:hover{background:#f1f8f6}.lane{display:grid;grid-template-columns:74px auto;align-items:center;margin-top:10px}.rail{background:#f0f3f1;border-radius:5px;height:40px;position:relative;margin:0 7px}.rail i{display:block;width:4px;position:absolute;top:8px;bottom:8px;transform:translateX(-2px);border-radius:1px}.a{background:#2174be}.b{background:#17665b}.c{background:#c37519}.rail i.bad{background:#b81d3c;top:1px;bottom:1px}.legend{display:flex;flex-wrap:wrap;gap:14px;font-size:14px}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}.axis{margin:5px 0 12px 72px;display:flex;justify-content:space-between;font-size:13px;color:#52747c}.entries td:nth-child(5){text-align:left}summary{cursor:pointer;font-weight:bold}details .scroll{max-height:70vh}@media print{body{padding:0}section,header{break-inside:avoid}*{print-color-adjust:exact}details .scroll{max-height:none;overflow:visible}}
${styles}
</style>
<header><small>KAMENOHRAD　/　${esc(date(first))}</small><h1>${n} příkladů za jednu výpravu</h1>
<p><strong>${ok} správně napoprvé</strong>　·　${help}× s pomocí　·　${dur(span)} mezi první a poslední odpovědí</p>
${paired!=null?'<p>Tablet se připojil v '+time(paired)+'. K poslednímu zapsanému příkladu uplynulo '+dur(last-paired)+'.</p>':''}
${routed?'<nav aria-label="Přejít na">'+(battle?'<a href="#souboje">Souboje</a>':'')+(puzzles?'<a href="#hlavolamy">Hlavolamy</a>':'')+'<a href="#vse">Všechny odpovědi</a></nav>':''}</header>
<section><h2>Postup hráček</h2>${table(['Hráčka','Počítadlo','Správně','Úspěšnost','Pomoc','Různých zadání','Medián'],summary)}
<p class="sub">Do postupu se zapisuje první odpověď na příklad. Započtena je i správná odpověď po zobrazení pomoci. Počet nových záznamů, správnost a pořadí odpovídají změnám obou profilů.</p>
${progress.length?'<h3>Procvičovaná dovednost na začátku hry</h3>'+table(['Hráčka','Úroveň','Dovednost','Ukázka','Zadání','Správně celkem'],progress)+'<p class="sub">Poslední sloupec ukazuje přímo počítadlo správných řešení této dovednosti v profilu před hraním a po něm. Na jezeře se objevují i další dovednosti.</p>':''}</section>
${battle}${puzzles}
<section><h2>Kdy se počítalo</h2>
<div class="legend"><span><i class="a"></i>Jezero</span><span><i class="b"></i>Souboje</span><span><i class="c"></i>Těžba</span><span><i style="background:#b81d3c"></i>Chyba</span></div>
${lanes}<div class="axis"><span>${time(start)}</span><span>${time(last)}</span></div>
${gap?'<p>Nejdelší mezera mezi zápisy trvala <b>'+dur(gap.ms)+'</b> ('+time(gap.a.timestamp)+' až '+time(gap.b.timestamp)+').</p>':''}
<p class="sub">Čárka představuje uloženou odpověď. Časy ukazují, kdy ji zapsal server, a mohou zahrnovat zpoždění synchronizace. V mezerách mohly děti řešit hlavolamy, sledovat příběh nebo odpočívat. Z těchto dat nelze určit přesný čas v místnosti ani dobu pauzy. Všechny časy jsou pražské.</p></section>
<section><h2>Jak se lišily činnosti</h2>${table(['Činnost',...names,...names.map(n=>n+' · medián'),'Celkem','Odezvy'],activity)}
<p class="sub">Součet odezev u obou hráček činí ${timeSum(sum)}. Na jezeře zahrnuje i hledání cesty. Na délku odezvy mohou mít vliv animace, střídání nebo vyrušení. Medián vyjadřuje prostřední čas.</p>
<h3>Co se procvičovalo mimo jezero</h3>${table(['Hráčka','Úkol','Správně','Různých zadání','Medián'],types)}
<h3>Druhy tahů v soubojích</h3>${table(['Při boji',...names],Object.keys(tags).filter(k=>k.startsWith('battle')).map(k=>[tags[k],...people.map(p=>p.rows.filter(r=>r.context===k).length)]))}
</section><section><h2>Co se povedlo při opakování</h2>${mistakes||'<p>Všechny první odpovědi byly správně.</p>'}
<p class="sub">Symbol ◇ označuje místo pro porovnávací znaménko. Uložený záznam obsahuje správnost, zvolené znaménko v něm chybí.</p></section>
<details id="vse"><summary>Všech ${n} odpovědí v pořadí</summary>${table(['#','Čas','Hráčka',...(routed?['Soupeř / místo']:[]),'Činnost','Zadání','První pokus','Odezva'],timeline,routed?'entries routed':'entries')}</details>
<p class="sub">Soukromý rozbor ze dvou uložených stavů. Číselné pavučiny, prostorové úlohy a přesuny v této historii nejsou. Soubor funguje bez připojení.</p></html>`;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [a,b,out,at,routeFile]=process.argv.slice(2);
 assert([a,b,out].every(f=>f&&basename(f)===f)&&a.endsWith('.json')&&b.endsWith('.json')&&out.endsWith('.html'),'Zadej názvy snímků před a po, název výstupu a volitelně čas spárování v ISO.');
 const load=async file=>JSON.parse(await readFile(join(privateDir,file),'utf8'));
 const result=analyze(await load(a),await load(b),at?Date.parse(at):null);
 if(routeFile){
   assert(basename(routeFile)===routeFile&&routeFile.endsWith('.json'),'Neplatný soubor s průběhem.');
   reconstruct(result,await load(routeFile));
 }
 const tmp=join(privateDir,randomUUID()+'.tmp');
 await writeFile(tmp,report(result),{mode:0o600,flag:'wx'});
 await chmod(tmp,0o600);await rename(tmp,join(privateDir,out));
 console.log(result.n,result.ok,result.help,dur(result.last-result.first),dur(result.sum),dur(result.gap?.ms??0));
}
