# Aréna 3 — mechanika a reaktivní podlaha

Náhled: `/docs/design-drafts/mathoria-arena-atmosphere-v1/?arena=3`. `preview.webm` je 10,5 s nahrávka skutečného běhu s hoverem, zásahem, blokem a částečným blokem. V BattleScene se scéna automaticky používá pro `arena-3-bg`.

22 závěsů včetně dvou drobných bočních znaků, pět dvoudílných ramen, vnitřní astroláb s 84 s/otáčku, 53 oranžových světel, barevné sloupky a řídký prach. Ramena dědí pohyb rodičovského kloubu. Všechny pevné výřezy pocházejí z originálu. Jejich hosty a pivoty jsou v layoutu `ArenaAtmosphere3`, vztahy a časy v `src/data/arena-atmospheres.json`.

Podlaha má samostatnou masku vynechávající číslice. Původní tyrkysová emise je utlumená; runtime dodává jedinou řiditelnou barvu. Klidový cyklus 6,7 s, hover s poloměrem 95 px. Zásah je oranžový, blok bílý, částečný blok přechází z bílé do oranžové během jedné obálky (60 ms náběh, 420 ms dohasnutí). Hover nemá vlastní hit area, respektuje postavy, UI a MathBoard a zhasíná po opuštění canvasu či ztrátě focusu.

Bojové impulsy dostávají potvrzené výsledky, nepřepočítávají poškození. Hráč A/B a mazlíček spouštějí impuls ve stávajícím callbacku kontaktu, liščí schopnost v `onImpact` projektilu. Obrana si potvrzený výsledek odloží do dokončení přiblížení nepřítele. Ochranný efekt i příprava se přičtou ke skutečně zablokované části. Selhání uložení nevytváří impuls, retry zachová i běžný blok; event ID a spotřebování čekající události brání opakování. Restart začíná bez starých událostí.

Při příkladu se atmosféra ztiší a zpomalí, pauza drží oba časy. Canvas zachová pohyblivé díly a barvy podlahy díky vlastní CanvasTexture a původní alpha masce; nepočítá shaderové paprsky. Reduced motion ponechá statickou scénu bez prudkých impulsů. Dočasná textura i window listeners se při shutdown uvolní.

Zdroj retuše je z vestavěného ImageGen, prompt a originální výsledek jsou v `source/`. Generovaný nosný kruh neseděl přesně na původní konstrukci, proto se jeho geometrie nepřebírá do oprav po mechanických vrstvách. Ty používají harmonickou výplň z původních okrajů. Modelový zdroj slouží zbývajícím lokálním retuším. Celkem maska zahrnuje 171 042 pixelů včetně neutralizace emise; mimo součet masek je maximální rozdíl 0. Původní textura je zachovaná.

## Vizuální ověření

Playwright MCP na skutečném WebGL / ANGLE Metal Apple M2, při nahrávce 60,5 fps, shader stále aktivní. Prohlédnuté snímky v `artifacts/arena-atmosphere/arena-3/`:

- `arena-3-battle.png`, `arena-3-math-tablet.png`: integrace v boji, nezměněný MathBoard, dostatečný kontrast úlohy.
- `game-hit.png`, `game-block-tablet.png`: skutečný zásah (3 damage) a blok (3 blocked / 0 damage) v okamžiku kontaktu na desktopu a tabletu.
- `idle.png`, `hit.png`, `block.png`, `hover.png`: odpovídající emisní barvy a pasivní odezva.
- `canvas-block.png`, `canvas-tablet.png`, `reduced-tablet.png`: fallback drží masku a proporce, bez překrývání novým UI.

Pixelový rozdíl izolovaného impulsu: podlaha 13,17 (idle → hit) a 12,04 (hit → block); kontrolní číslice 0, oba boční krystaly 0, stěna 0. Pauza se nehýbe, dvojí restart stále 33 vrstev bez interaktivity. Canvas restart má právě jednu pracovní texturu. Změna nepřidává hráčské texty ani matematické ovládání; vizuální gate se vztahuje na prostředí a jeho vliv na již existující UI, nikoli na plošné přeschválení starších soubojových prvků.
