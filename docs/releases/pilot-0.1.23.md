# pilot-0.1.23 — vyvážené kontroly vydání

Rozdělení CI je doladěné podle skutečného běhu 0.1.22. Dlouhý WebGL test
automatického požehnání a návratu přes reloady běží samostatně. Ostatní
WebGL scénáře jsou rozdělené do pěti kratších sad, příprava meče a štítu
do dvou. Canvas zůstává v rychlých samostatných sadách bez GPU emulace.

Všech 22 tréninkových a osm přípravných scénářů je zachováno; jednotlivé
testy, jejich podmínky, timeouty a herní kód se nemění. Porovnání skutečných
seznamů Playwright ověřuje, že každý scénář je v matici právě jednou.
Vydání nadále čeká na všechny kontroly a na ověření skutečného veřejného
webu. Nemění se API ani databáze; migrace není potřeba.

Ověřovací checkout vynechává pouze binární podklady dokumentace: zachováno
všech 353,2 MiB herních souborů a textové dokumentace, vynecháno 1 561
nepotřebných dokumentačních assetů (přes 1 GB). Publikační checkout drží
jen potřebné skripty a release poznámky, při zachování celé historie commitů.

Veřejná kontrola uchovává stav stránky, nedokončené požadavky a snímek při
selhání. Po timeoutu bez JS chyby provede nejvýše jeden nový izolovaný
pokus; vyžaduje celý úspěšný start i běžný refresh. Neshoda zdroje, JS chyba
či opakovaný timeout skončí chybou. Tři regresní scénáře ověřují zotavení,
limit počtu pokusů a okamžité odmítnutí skutečných chyb. Původní timeout
0.1.22 nelze zpětně přesně diagnostikovat z tehdejšího textového logu;
nová diagnostika z GitHubu na stejné veřejné verzi prošla bez JS chyby.

## Potvrzené vydání — 8. 12. 2026

- Commit/tag/produkční větev: `00e0808c3a13eaf698c0676edd31a80e6e28002c`,
  `pilot-0.1.23`; vzdálené reference ověřené přes GitHub Access Pilot.
- [GitHub run 48036570679](https://github.com/mpatricny/little-math-adventure/actions/runs/48036570679)
  je celý úspěšný včetně veřejného browser testu. Začátek 10:08:20 UTC,
  konec 10:15:49 UTC: **7 min 29 s**, oproti 19 min 9 s u 0.1.21.
- Kontroly: 324 unit testů, všech 30 kritických herních scénářů, šest
  scénářů sestaveného klienta a test přechodu service workeru. Předpublikační
  kontroly skončily přibližně za 3 min 38 s; žádná nebyla vynechána.
- Archiv SHA-256: `345558e63141dcb54abc36dbc73558a84c65b94ac8337d0a2477b84caad44970`.
- Deployment `37dcb0b8-5353-4794-a644-9d6ec3bb7007`, 10:15:16 UTC,
  Worker version `2bcd2db6-3757-4993-80b3-045e90ded8dc`, 100 %.
- Veřejná kontrola v CI skončila 10:15:43 UTC; důkaz je artifact
  `public-release-verification` (ID `16156942796`). Nevyžadovala druhý
  browser pokus. Při propagaci nejprve správně odmítla staré hlavičky
  a následnou krátkou 404 vstupního JS; teprve úplná dostupnost prošla.
- Nezávislá kontrola z tohoto počítače skončila 10:15:45 UTC: manifest
  `c8f76c963f47d2e5b617545c`, správný hash vstupního JS, první menu za
  5 672 ms a obyčejný refresh za 1 766 ms. Kontrolní údaj v localStorage
  zachovaný, žádná JS chyba, úspěch při prvním pokusu. JSON a prohlédnutý
  snímek: `artifacts/releases/pilot-0.1.23/`.

Od push do dokončení nebylo potřeba měnit hosting, otevřít administraci,
použít deploy hook ani přihlašovat prohlížeč. Čas zahrnuje automatické
testy, vytvoření neměnného vydání, převzetí hostingem i veřejné ověření.
Fyzický dlouhodobý test Androidu tímto není nahrazen.
