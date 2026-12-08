# Obnova UI šablon a opakovatelné vydávání — 8. 12. 2026

Verze 0.1.22 přidává časově omezené a ověřené načtení UI šablon. Úvodní
neúplný katalog již nesmí pustit hru do menu s chybějícími ovládacími prvky.
Jeden automatický opakovaný přenos řeší krátký výpadek; při trvající chybě
se použije existující obrazové tlačítko opakování. Souběžné požadavky sdílí
jeden přenos, neúspěšný vývojový reload zachová poslední úplnou sadu.
Nedokončený přenos fontu po třech sekundách přestane blokovat start.

Před testy byla zkontrolována absence změn `server/`; migrace není potřeba.
Lokální ověření připravené verze:

- 321 release unit testů: 71 Node a 250 Vitest, včetně osmi nových testů
  šablon nad skutečným HTTP serverem a osmi kontrol veřejné identity vydání.
- `cloudflare:check`: úspěšný pilotní build, 814 souborů v limitu hostingu.
- Šest testů sestavené hry: zdravý start a refresh na desktopu i tabletu,
  trvalý výpadek šablon a zotavení na obou rendererech, automatické zotavení
  po jedné chybě a start při nedokončeném načítání fontu. Celkem 25,3 s.
- Samostatný skutečný service worker: běžný refresh přejde mezi vydáními
  a zachová kontrolní údaj v localStorage, 2,1 s včetně testovacího běhu.
- Všech šest vybraných tréninkových testů Canvas prošlo za 28,5 s s vypnutou
  GPU emulací. Rozdělení CI nadále obsahuje všech 22 tréninkových scénářů
  a osm scénářů přípravy. Skutečná délka CI se měří při vydání.

## Obrazová kontrola

Nejde o nový výtvarný návrh: používá se nezměněný `SceneLoadingScreen`.
Byly prohlédnuty `artifacts/loading-recovery/desktop-retry.png`,
`tablet-retry.png` a `mcp-tablet-no-words.png`. Poslední vznikl přes
Playwright MCP v izolovaném dotykovém Canvasu 1024 × 768 se skrytým popiskem
a bez zvuku. Kruhová šipka má samostatnou plochu 112 × 112 CSS pixelů,
nemá překryv ani ořez. Jedno kliknutí po obnovení sítě otevřelo MenuScene
a odstranilo chybový panel. Prohlédnuty byly také obnovené stavy a veřejné
menu 0.1.21. Platí [předčtenářské podmínky](UI_PRE_READER_GATES.md).
Izolovaný prohlížeč byl zavřen; kontrola nepoužila skutečné profily dětí.

## Otevřená stabilizace

Tato změna neuzavírá původní audit. Nadále zbývá oddělit start menu od
rodinné synchronizace, doplnit obnovu katalogů a dynamického kódu, prověřit
opakování podvodního preloadu a omezit rezidentní textury. Dlouhodobý test
na fyzickém Android tabletu ještě neproběhl. Úspěšný release není důkazem,
že všechny dříve hlášené pády jsou odstraněné.

## Stav po vydání 0.1.23

Opravy načítání jsou na produkci; celý automatický GitHub release včetně
veřejného ověření prošel. [Doklad vydání](releases/pilot-0.1.23.md).
Nově doložený je také krátký interval propagace hostingu: v 10:15:26 UTC
už nové metadata odpovídalo, ale vstupní JS `/assets/index-B3ValdLz.js`
vrátil 404. Kontrola proto čekala, poté prošly menu a normální refresh.
To je konkrétní vstup pro další zodolnění klienta při výpadku vstupního
kódu, nikoli důkaz vyřešení všech pádů. Timeout původního veřejného
browser testu 0.1.22 zůstává bez přesné zpětně prokázané příčiny; nový
ověřovač při takovém selhání ukládá stav obrazovky, chyby a pending síť.
