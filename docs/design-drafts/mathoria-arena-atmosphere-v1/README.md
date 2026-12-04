# Živé arény Mathorie

Tři programaticky animované scény, zapojené do hry přes BattleScene. Autor schválil směr a doplnil pulzování oranžových/barevných světel a reaktivní podlahu. Realizace proběhla po jedné: první a druhá aréna měly samostatně předané funkční náhledy před zahájením další.

Spusť `npm run dev -- --host 127.0.0.1 --port 8001` a otevři:

- [Aréna 1](http://127.0.0.1:8001/docs/design-drafts/mathoria-arena-atmosphere-v1/?arena=1): sedm závěsů, horní světlo/stíny, 66 oranžových světel, prach.
- [Aréna 2](http://127.0.0.1:8001/docs/design-drafts/mathoria-arena-atmosphere-v1/?arena=2): pět závěsů, čtyři kola, vitráž, 60 oranžových a šest barevných krystalů.
- [Aréna 3](http://127.0.0.1:8001/docs/design-drafts/mathoria-arena-atmosphere-v1/?arena=3): 22 závěsů, pět ramen, astroláb, 53 oranžových světel, reaktivní tyrkysová podlaha.

Náhled nabízí originál, čistý podklad, pauzu, ztišení při příkladu a přepnutí částic. Všechny varianty nabízejí zkoušku zásahu, bloku a částečného bloku. Tyto textové ovladače jsou pouze vývojový náhled, nikoli nové herní UI. Každá složka `arena-N` obsahuje README, nahrávku WebGL běhu a auditovatelný zdroj retuše s přesným ImageGen promptem.

## Integrace a reprodukce

- `src/ui/ArenaAtmosphere.ts`: editorové vrstvy, klouby, hover, pause/math režim, fallback a životní cyklus.
- `src/ui/ArenaAtmosphereModel.ts`: jediná obálka zásahu/bloku.
- `LivingBackdrop*`: volitelný shaderový blok `arena`; ostatní profily zůstaly beze změny.
- `src/data/arena-atmosphere-regions.json`: výřezy, lokální retuše a masky; `arena-atmospheres.json`: registrace scén.
- `scripts/build-arena-atmosphere-assets.mjs 1 2 3`: deterministicky sestaví produkční assety z uložených podkladů. Nevolá obrazový model.
- `scripts/register-arena-atmosphere-assets.mjs 1 2 3`: zapíše varianty do assets/textures/scenes/profilů. Předává se jen dokončená aréna.
- Produkční bitmapy jsou v `public/assets/images/arenas/atmosphere-v1/` (celkem přibližně 3,5 MB). SceneAssetPlugin načítá vrstvy právě vybrané arény.

Původní bitmapy a existující položky v assets.json, textures.json, scenes.json i profily starších pozadí zůstaly beze změny (ověřeno proti snapshotu ze začátku implementace). Roster, výpočet poškození, matematika a odměny se nemění. Okamžik předání zásahu nyní řídí dokončení obou os přiblížení.

## Doplnění reakcí při kontaktu (3. prosince 2026)

Autor schválil vzhled a požádal o stejnou bojovou reakci také na obvodových světlech arén 1 a 2. Zásah je oranžový, blok bílý, částečný blok přechází z bílé do oranžové v jednom impulsu (60 ms náběh + 420 ms dozvuk). Barevné krystaly arény 2 si zachovávají vlastní ambientní pulzování. Aréna 3 dál používá podlahové ornamenty.

Hrdina A/B předá zásah po dokončení X i sestupného Y pohybu. Nepřítel předá potvrzenou obranu až po dokončení obnovených tweenů. Návrat funguje i tehdy, když animace spritu doběhla dříve než zpomalený pohyb. Záblesky se do scény vracejí přes shader nebo maskovanou CanvasTexture; hosty fallbacku jsou v editoru.

Vizuálně prohlédnuto přes Playwright MCP na skutečné GPU, se ztlumeným zvukem: `artifacts/arena-atmosphere/arena-{1,2}/contact-game-hit.png`, `contact-game-block-tablet.png`; navíc `arena-1/contact-block-preview.png` a `arena-2/contact-canvas-block.png`. Oranžový zásah i bílý blok jsou viditelné, zachovávají malbu, podlahu, číslice a barevné krystaly. Nová hráčská UI ani texty nevznikly. Souřadnice při přijetí události přesně odpovídají cíli přiblížení (vodorovný odstup 50 px, shodná základna Y).

## Ověření

Původní integrace prošla 38 jednotkovými testy rendereru, obálky impulsu, arénové progrese a odměn. Po doplnění reakcí světel znovu prošlo 29 relevantních testů rendereru/obálky a všech 13 browser scénářů (v bězích `contact-browser.log`, `contact-recheck.log`, `contact-combat-final.log` v `artifacts/arena-atmosphere`). Poslední běh ověřuje všechny tři arény v kooperaci, zpomalené přiblížení, pozastavení před kontaktem a selhání uložení; čtyři pixelové scénáře ověřují přesnou masku i návrat do klidu ve WebGL/Canvas. Původní pevné čekání testu na návrat hrdiny bylo nahrazeno skutečným dokončením obou os.

Browser testy jsou v `e2e/backdrops/living-backdrop-arenas.spec.ts` a používají izolované save/API bez databáze. Prohlédnuté snímky a konkrétní měření jsou v jednotlivých README. Na M2 všechny nahrávky držely přibližně 60 fps; na jiných zařízeních platí běžný výkonnostní fallback. Vývojový i produkční pilot build prošly při integraci; po úpravě kontaktu znovu prošel `npm run build` (pilot), viz `contact-build.log`. V pilotu je všech 56 nových bitmap. Celorepozitářový TypeScript nyní hlásí 134 již existujících diagnostik a žádnou novou proti výchozímu stavu (`contact-types.log`).

Omezení: Canvas nepoužívá shaderové paprsky a prach. Omezený pohyb záměrně drží mechaniku i světlo a vypíná prudké impulsy. ImageGen triptych `light-study.png` je schválená studie směru světla; jeho změny architektury se do produkce nekopírují. Detaily původního návrhu jsou v PROPOSAL.md. Nové ověřené poznatky jsou v kapitole 16 `docs/ANIMATED_BACKGROUNDS_GUIDE.md`.
