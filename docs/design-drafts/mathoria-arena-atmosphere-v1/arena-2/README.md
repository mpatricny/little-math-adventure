# Aréna 2 — vitráž a soukolí

Pohyblivý náhled: `/docs/design-drafts/mathoria-arena-atmosphere-v1/?arena=2`, video skutečného WebGL běhu: `preview.webm`. Zapojeno do BattleScene pro `arena-2-bg`.

Pět závěsů, čtyři kola, 60 oranžových světel, šest barevných krystalů a maska vitráže, 30 částic. Detailní inspekce upřesnila návrh se třemi koly: viditelná jsou čtyři. Velká kola mají 56 s/otáčku a společný směr, dvě menší protilehlý směr a rychlost podle poloměru. Výřezy, pivoty, hloubky i masky jsou odvozené z původní malby; rámy a město stojí. Z textových destiček jsou odstraněny nápisy.

Opravu dodal vestavěný ImageGen, přesný prompt a zdroj jsou v `source/`. Přes masku se přenáší jen retuš, mimo masku je nulový rozdíl vůči originálu. Zdrojová textura zůstává zachovaná.

Ověření 3. 12. 2026: Playwright MCP, WebGL ANGLE Metal Apple M2, při 9 s nahrávce 60,6 fps a aktivní shader. Vizuálně prohlédnutý souboj `artifacts/arena-atmosphere/arena-2/arena-2-battle.png`, extrém soukolí ve 14 s a matematická tabule na desktopu/tabletu. Pauza drží oba časy, po návratu posun o 0,350 s za 0,350 s, dvojí restart stále 9 vrstev bez hit area. Příklad ztiší světlo na 0,305. Bez nových hráčských textů, bez změny matematiky nebo odměn; tabule a její velké symboly zůstávají čitelné. Testováno bez živých save/API; databázová migrace není potřeba. Canvas používá pevné světlo a pohyblivé vrstvy, reduced-motion stojí.
