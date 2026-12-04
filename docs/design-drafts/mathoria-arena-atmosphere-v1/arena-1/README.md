# Aréna 1 — pohyblivá scéna

Implementace schváleného směru z PROPOSAL.md a následné žádosti o pulzování oranžových světel. Náhled: `/docs/design-drafts/mathoria-arena-atmosphere-v1/?arena=1`. Devítisekundová nahrávka skutečného WebGL běhu: `preview.webm`.

Sedm pevných závěsů s vlastními úchyty, pohyblivé horní světlo/stíny, 66 maskovaných oranžových světel a 30 částic. Umístění a hloubky jsou v `ArenaAtmosphere1` v scenes.json. V BattleScene se zapíná pro `arena-1-bg`; při příkladu světlo klesá na 30 % a pohyb na 35 %, pauza zastaví aktivní hodiny.

Generovaná oprava se přebírá jen maskou. Dotčených 43 849 pixelů (4,76 %); maximální rozdíl mimo masku je 0. Původní textura zůstává samostatně zachovaná. Závěsy pocházejí z originálu. Zdroj opravy, přesný prompt, maska a report jsou v `source/`.

Ověření 3. 12. 2026:

- Playwright MCP, skutečný WebGL/ANGLE Metal Apple M2, při 9 s nahrávce 60,5 fps, shader stále aktivní.
- Skutečný souboj, příklad na desktopu 1280×720 a tabletu 1024×768; pauza drží mechaniku i světelný čas, návrat bez skoku. Dva restarty: stále 7 závěsů, žádný zachytávač vstupu.
- Ztišení při příkladu změřeno na 0,305. Canvas drží kresbu a pohyblivé závěsy, bez shaderového světla; reduced-motion drží původní polohu. Tato omezení Canvas jsou záměrný fallback.
- Rozdíl snímků fáze 0/4 s, průměr absolutního RGB rozdílu: horní světlo 5,13; oranžová světla 3,82; závěs 9,58; kontrolní kus kamenné podlahy 0.
- 34 jednotkových testů rendereru/progrese/odměn prošlo. Typecheck má 134 existujících diagnostik; bez nových chyb v atmosférických modulech.
- Testy jsou frontendové a izolované od API/uživatelských save. Nevyžadují databázovou migraci.

Vizuálně prohlédnuto: `artifacts/arena-atmosphere/arena-1/phase-4.png`, `arena-1-battle.png`, `arena-1-math-tablet.png` a původní malba. Zachované proporce, průchodné ovládání, žádné nové hráčské texty. Horní světlo ponechává klidný střed pro postavy; matematická tabule je stále hlavním vizuálním prvkem při úloze. ImageGen triptych je studie světla, jeho změny architektury se do produkce nepřebírají.
