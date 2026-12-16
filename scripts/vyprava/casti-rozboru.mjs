// Static expansions for an offline parent report. No script or external assets.
export function roomDetails(data, ui){
 const {esc,table,stats,mark,exercise,time,sec,dur,timeSum,tags}=ui;
 const {blocks=[],people,source,windows=[],bridge,all}=data;
 const reconstructed=source==='reconstruction';
 const fights=blocks.filter(b=>b.kind==='battle');
 const names=people.map(p=>p.name);
 const ratio=s=>s.ok+' / '+s.n;
 const interval=rows=>time(rows[0].timestamp)+' – '+time(rows.at(-1).timestamp);
 const overview=fights.map(({label,start,end,rows})=>[
   label,start+'–'+end,...people.map((_,i)=>ratio(stats(rows.filter(r=>r.i===i)))),
   rows.length,interval(rows),timeSum(stats(rows).sum)
 ]);
 const details=fights.map(({id,start,room,label,rows})=>{
   const counts=stats(rows);
   const actions=Object.entries(tags).map(([key,title])=>{
     const n=rows.filter(r=>r.context===key).length;
     return n?title+' '+n:'';
   }).filter(Boolean).join('　·　');
   const entries=rows.map((r,j)=>[start+j,time(r.timestamp),names[r.i],tags[r.context],exercise(r),mark(r),sec(r.responseTimeMs)]);
   return `<details id="boj-${esc(id)}-${start}" class="fight"><summary>${esc(label)} <span>${esc(room)} · ${counts.n} příkladů</span></summary>
   <p class="sub">${esc(actions)}</p>${table(['#','Čas','Hráčka','Tah','Zadání','První pokus','Odezva'],entries,'entries compact')}</details>`;
 }).join('');
 const battle=fights.length?`<section id="souboje"><h2>Souboje po místnostech</h2>
 <p class="sub">${reconstructed?'Názvy bojů jsem přiřadil podle pořadí cesty, střídání tahů a návaznosti na těžbu. Při této hře se ukládal typ tahu bez názvu protivníka.':'Místnost určuje záznam z okamžiku odpovědi.'} U každé hráčky je počet správných odpovědí z celkového počtu.</p>
 ${table(['Soupeř','Příklady',...names,'Celkem','První a poslední zápis','Odezvy'],overview,'encounters')}
 <p class="sub">Rozbalením boje zobrazíš jeho zadání. Čísla odpovídají pořadí v celé výpravě. Odezvy jsou součet časů na odpověď, bez chůze a čekání mezi tahy.</p>
 ${details}</section>`:'';
 let puzzles='';
 if(windows.length){
  const wind=stats(all.filter(r=>r.context==='lake'));
  puzzles=`<section id="hlavolamy"><h2>Kolik času zabraly hlavolamy</h2>
  <p>Hra při této výpravě neukládala začátek ani dokončení hlavolamů. Známe čas sousedních příkladů. Část každé mezery připadá na jiné dění ve hře a případné pauzy.</p>
  ${windows.map(({title,description,a,b,after,comment})=>`<div class="puzzle">
   <h3>${esc(title)}</h3>
   <p><b>${dur(b.timestamp-a.timestamp)} mezi zápisy</b> <span>${time(a.timestamp)} – ${time(b.timestamp)} · #${after} → #${after+1}</span></p>
   <p>${esc(description)}</p>
   ${comment?`<p class="sub">V ${time(comment)} jsi k pavučinám poslal poznámku o mazání čísel. Čas komentáře pomáhá určit pořadí, ale neříká, kdy řešení začalo nebo skončilo.</p>`:''}</div>`).join('')}
  ${wind.n?`<p><b>Vodní bludiště</b> má vlastní měření. Součet odezev u ${wind.n} kroků včetně hledání plavební cesty byl <b>${timeSum(wind.sum)}</b>.</p>`:''}
  ${bridge?'<p class="sub">Oprava mostu je až za vosami. Poslední zaznamenaná odpověď patří do jejich boje. Zda už došlo na most, ze zápisů nelze poznat.</p>':''}</section>`;
 }
 return {battle,puzzles};
}

export const styles=`
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
nav a{font-size:14px;color:#ffedc8;text-decoration:none;border:1px solid #547783;border-radius:20px;padding:7px 15px}
nav a:hover,nav a:focus-visible{background:#365862}section,details{scroll-margin:16px}
section .fight{padding:13px 15px;border-radius:12px;margin:9px 0 0;background:#f8faf8}
.fight summary{color:#154b47}.fight summary span,.puzzle span{color:#476069;font-weight:400;font-size:14px;margin-left:10px}
.fight .scroll,.encounters,.puzzle+.puzzle{margin-top:13px}
.fight table{background:#fff}.fight table td,.fight table th{padding:8px}
.puzzle{background:#fcf6e8;border-left:4px solid #c38125;padding:14px 18px;margin:16px 0;border-radius:3px 12px 12px 3px}
.puzzle h3{margin:0 0 .35rem}.puzzle p{font-size:15px;margin-bottom:.3rem}.puzzle p.sub{font-size:14px}
.entries td:nth-child(5){padding-left:12px}.entries.routed td:nth-child(6){text-align:left}
.entries tr.error td{background:#fff1ec;color:#982038;font-weight:600}
.entries.routed td:nth-child(4),.entries.routed th:nth-child(4){text-align:left}
.entries.routed td:nth-child(5),.entries.routed th:nth-child(5){text-align:right}
.encounters td,.encounters th{padding:10px 6px}
@media (max-width:680px){
 .fight summary span,.puzzle span{display:block;margin-left:0;margin-top:2px}
 .fight summary span{margin-left:18px}.entries{font-size:14px}
 .fight .scroll{max-height:58vh}section .fight{padding:12px}nav a{padding:6px 11px}
}
`;
