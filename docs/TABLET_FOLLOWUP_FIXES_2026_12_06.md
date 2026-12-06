# Katakomby a příprava výbavy — 6. 12. 2026

Lokální opravy dvou navazujících hlášení. **Nejsou nasazené.** Produkce,
databáze ani skutečné profily hráček se neměnily. Budoucí vydání musí projít
GitHubem podle release pravidel. Širší problémy načítání a paměti mají vlastní
[audit a návrh stabilizace](TABLET_STABILITY_AUDIT_2026_12_06.md).

## Otevřené dveře vracely hráče do cechu

Připravenost ke zkoušce byla splněná, ale generátor rozděloval požadovaný počet
otázek také mezi povolené formy s prázdným nebo příliš malým zásobníkem.
Nevyčerpané zásobníky ostatních forem chybějící otázky nedoplnily.
`CatacombTrialScene` následně dostala neúplnou sadu a ihned zavolala návrat.
Například otevřená zkouška mohla místo deseti otázek dostat osm.

`MasterySystem.generateBalancedProblemKeys()` nyní vybírá rovnoměrně z reálných
zásobníků a pokračuje v těch, které ještě obsahují otázky. Nemění cílový počet,
obtížnost, požadavky na rychlost/přesnost ani povolení porovnávání; otázky jsou
unikátní a patří zvolenému modulu.

Před opravou selhalo 24 ze 136 kombinací modulu, stupně a dostupnosti
porovnávání. Prohlížečový test reprodukoval otevřené dveře A2 a okamžitý návrat.
Po opravě prošla celá matice a skutečný vstup i dokončení A2, A3 a B2 za
druhého hráče v co-op. Autor následně upřesnil obrázek „11 + 3 − 2“:
`ExamPresentation` jej přiřazuje modulu **D3 — Tři čísla do 20 bez přechodu**.
Samostatně byl ověřený skutečný vstup do D3 a dokončení mistrovství za hráče A
i B v co-op, tentokrát s již získanou liškou. Každý průchod připsal právě
danému hráči +1 k útoku lišky; druhý profil zůstal nezměněný a mistrovství
i odměna přetrvaly po reloadu. Skutečný uložený profil Lili se při tom nepoužil.

Test `e2e/catacombs/door-entry.spec.ts` je přidaný do povinné sady
`npm run test:e2e:release-training`.

## Meč a štít používají současný MathBoard

Obě přípravy již používaly společný MathBoard, ale režimy `prep-sword` a
`prep-shield` zůstaly ve větvi se starým velkým počítadlem a přírůstkem nahoře.
Nyní používají existující kompaktní zobrazení: stejný pergamen, malé obrázkové
kroky s aktuální pozicí, správnými a chybnými odpověďmi a současnou odezvu
odpovědí. Nový výtvarný návrh ani nové assety nevznikly; jde o požadované
převzetí současné sdílené prezentace.

Ukazatel respektuje i přidanou otázku po chybě, nejvýše pět kroků. Skutečně
nabité runy a závěrečné předání odměny stále řídí `PreparationTrainingOverlay`
a `PreparationSystem`. Test dokončil meč po jedné chybě i štít po dvou chybách
a v obou případech ověřil uložení tří run odpovídajícího vybavení.

## Ověření

- Před testy byla zkontrolovaná závislost na migracích. Změny jsou pouze
  klientské a nevyžadují novou databázovou migraci.
- 205 testů: `CatacombEntryGeneration`, `CatacombProgress`, `CatacombBatch`,
  `CoopCasualMode` — prošlo. Z toho 136 tvoří nová matice vstupů.
- `PreparationSystem` a `MasteryThresholds`: 19 testů prošlo.
- Katakomby: sedm prohlížečových scénářů vstupu a odměn prošlo, včetně
  přetrvání po reloadu, vlastnictví druhého hráče a odmítnutého zápisu odměny.
  A2 byla navíc znovu ověřená s korektně zamčenými pozdějšími moduly.
- Upřesněný D3: další dva prohlížečové scénáře za oba vlastníky v co-op
  prošly. Cílené zopakování jednotkových testů všech čtyř stupňů D3 také prošlo.
  Snímky otevřených dveří s „11 + 3 − 2“ a běžící zkoušky jsou v
  `artifacts/catacomb-d3-entry/`; zkoušky jsou součástí stejné release sady.
- MathBoard: čtyři prohlížečové scénáře (meč/štít × WebGL/Canvas) prošly,
  včetně dotyku, chybných odpovědí, náhradních otázek a výsledných run.
- Pilot build prošel do `/private/tmp/lma-tablet-fixes-build`; nasazený ani
  původně auditovaný artefakt nepřepsal. Potřebné textury kroků a pergamenu
  jsou přítomné také ve výsledném pilotním balíčku.
- `git diff --check` prošlo.

Rozšířený pokus o jednotkové testy zároveň odhalil jeden starší neúspěšný
test v `GuildExamMockScene.test.ts`: stále požaduje přímý import vývojové scény
v `main.ts`, přestože registrace je v `config/developmentScenes.ts`.
Tyto soubory tato oprava nemění. Celou jednotkovou sadu proto neoznačujeme
za čistou; její ostatní čtyři kontroly mocku prošly. Vitest při cíleném běhu
vylučoval ignorované archivní kopie v `artifacts/**`.

## Obrazová kontrola

Playwright MCP ověřil skutečnou přípravu meče na tabletu 1024 × 768 v Canvas
a štítu na desktopu 1280 × 720 ve WebGL. Prohlížečové testy pořídily normální,
chybný, správný a dokončený stav v obou rozměrech a rendererech. Hover,
stisk a opuštění tlačítka byly kontrolované na tabletu testem a na desktopu
také přes MCP; opuštěný stisk neodeslal odpověď a celý povrch se vrátil na místo.

Prohlédnuté obrázky jsou v `artifacts/mathboard-runtime/review/`, pojmenované
`{webgl|canvas}-prep-{sword|shield}-{stav}-{desktop|tablet}.png`.
Přehledy `review-states.png` a `review-interactions.png` zachycují tabletové
stavy. Samostatné MCP snímky v `artifacts/stability-audit-2026-12-06/`:
`prep-after-tablet.png`, `prep-shield-desktop.png`, `prep-shield-without-prose.png`.

Kontrola podle `UI_PRE_READER_GATES.md`: úloha, prázdné místo, výběr odpovědi,
kroky a nabité runy jsou srozumitelné obrazově; žádný nový dlouhý text.
V testu se skrytými slovními popisky zůstává akce zřejmá. Rámy a ikony zachovávají
proporce, obsah nekoliduje a odpovědi zůstávají uvnitř rámu. Rovnost používá
stávající velký sdílený symbol, úměrný číslicím. Ověření je emulace tabletu
v desktopovém Chromium, ne potvrzení dlouhodobé stability fyzického Androidu.

## Opakování před vydáním 0.1.20

Celá cílená release sada znovu prošla: 61 kontrol v Node a 232 ve Vitestu,
18 scénářů tréninku/katakomb/perly, 4 přípravy výbavy a 2 kontroly hotového
pilotního balíčku (WebGL desktop a Canvas tablet, včetně běžného refreshe).
Po doplnění `/release-source.json` bylo znovu ověřeno 9 testů Workeru.
Z nejnovějšího běhu byly vizuálně zkontrolovány
`artifacts/mathboard-runtime/review/webgl-prep-shield-ready-desktop.png`
a `artifacts/mathboard-runtime/review/canvas-prep-sword-complete-tablet.png`.
Zůstává současný kompaktní MathBoard, tři oddělené odpovědi a názorné runy;
bez překryvů, s velkým rovnítkem úměrným číslicím a zachovanými proporcemi.
