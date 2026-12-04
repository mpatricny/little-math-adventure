# Historická kontrola revize 1 — 3. prosince 2026

Aktuální revizi po autorově připomínce k intenzitě pohybu popisuje [REVIEW-V2.md](REVIEW-V2.md).

Rozsah: vyčištěný obraz, procedurální atmosféra, napojení na stav průchodů, pozastavení a ukončení scény. Základní malba a původní interakční UI zůstávají zachované. Schválený záměr a autorova oprava pevných částic jsou zaznamenané v README; tento záznam technické a vizuální kontroly nenahrazuje autorovo posouzení výsledného pohybu.

## Prohlédnuté obrázky

Všechny cesty níže vedou do `artifacts/underwater/bell-atmosphere/`:

| Snímky | Co bylo prohlédnuto |
|---|---|
| `preview-desktop-clean.png`, `preview-desktop-light-0.png`, `preview-desktop-light-1.png` | Čistý podklad a dvě fáze světla bez nových částic. Zdivo drží tvar, dlažba má slabé odlesky, kolem opravy zvonu není obdélníkový světelný šev. |
| `preview-tablet-webgl.png`, `preview-tablet-canvas.png` | Náhled 1024 × 768, zachovaný poměr obrazu a oddělené ovládání; Canvas používá stejnou malbu bez světelného shaderu. |
| `game-desktop-closed.png` | Skutečná místnost, uzavřené brány, jeden zvon a čitelná značka interakce. Okolní částice nejsou zaměnitelné se zlatými navigačními perlami. |
| `game-desktop-open.png`, `game-tablet-webgl.png` | Otevřené průchody a obnovené pečeti. Atmosféra nepřekrývá šipky, postavu ani pramen. |
| `game-desktop-puzzle.png` | Existující obrazová hádanka nad ztlumenou místností. Pozadí nevstupuje před panel a neblokuje skutečný klik na zvon. |
| `game-tablet-canvas.png` | Herní Canvas fallback, 1024 × 768, zavřené průchody. Žádné roztažení obrazu ani zbylá druhá kopie zvonu. |
| `video-0.2.png`, `video-4.6.png`, `video-8.5.png` | Různé fáze devítisekundového záznamu. Zachovaná kompozice, drobné změny rostlin, podlahy a světla. Záznam má běžnou kompresi WebM; první snímek je měkčí než přímý screenshot. |

Vyčištění bylo navíc prohlédnuto ve všech čtyřech zvětšených kvadrantech a ve finálním [srovnání částic](cleanup/particle-contact.png). Výrazné pevné shluky nad střechou, u rákosí, v obloucích, u schodů a v popředí jsou odstraněné. Poupě připojené ke stonku na pravém pilíři zůstává rostlinným detailem. Nejde o volnou bublinu. Běžné odlesky na kameni a vodním proudu se rovněž nezaměňují za prach.

Finální bezeztrátový WebP byl znovu dekódován a porovnán s originálem: skutečně změněných 12 770 pixelů, změněných pixelů mimo retušovací masku **0**. Maska zahrnuje i 151 pixelů, jejichž výsledná barva po zaokrouhlení zůstala stejná; proto report masky uvádí 12 921.

## Funkční výsledky

- `unit.log`: 34/34 testů ve třech souborech. Kromě dosavadního rendereru kontrola nulového počtu bublin, šikmého světla a ochrany pevné geometrie.
- `assets.log`: 15/15 testů sběru a načítání assetů.
- Browserové scénáře: **6/6 prošlo v posledním běhu každého scénáře**. Pět výsledků je v `e2e-final.log`, zbývající rozšířený vizuální scénář v `e2e-visual.log`. Jeho dřívější neúspěch vyvolal test změnou postupu těsně před kliknutím: spuštěné představení nových pečetí záměrně blokovalo hádanku. Finální test nejdřív ověřuje klik v klidném stavu a potom vstoupí do již odhaleného otevřeného stavu. Produkční pravidla interakce se kvůli testu neměnila.
- WebGL: 38 bublin, 48 částic, jedna složená textura a jediný pohyblivý zvon. Při pauze se částice ani jejich čas nemění; první obnovený snímek nepřeskočí celou dobu pauzy. Opakované restarty nehromadí pracovní textury; po odchodu zbývá nula.
- Návratové proudy: nejprve `[false, false, true]`, po obnovení obou mechanismů `[true, true, true]`.
- Canvas: 14 pohybujících se bublin, žádný prach ani shader, stejný vyčištěný složený obraz.
- Omezený pohyb: žádné okolní bubliny, shader ani automatické kývání zvonu.
- Srdce jezera: stávající WebGL, Canvas a reduced-motion scénáře prošly po rozšíření společného rendereru.
- `build.log`: `npm run build:dev` prošel; existující upozornění na velikost JS chunků zůstává.
- `typecheck-comparison.json`: 135 diagnostik se soubory před touto změnou, 134 s aktuálními soubory, žádná nově zavedená diagnostika. Kompletní projektový typecheck tedy není zelený.

Playwright MCP byl použit pro skutečný interaktivní náhled, změny režimů, desktop/tablet, Canvas, snímky a záznam živého canvasu. Náhled při měření uváděl přibližně 59–60 fps a žádné konzolové chyby. Herní integrační snímky pocházejí z lokálního Playwright test runneru. Izolované testy nepoužívají databázi ani skutečné uložené pozice.

## Pre-reader a hranice přejímky

Kontrola se řídila `docs/UI_PRE_READER_GATES.md`: okolní animace nepřidává text, úkol, ovládací prvek ani nápovědu správné odpovědi. Šipky, ikona ruky, srdce a samotná obrazová hádanka zůstávají srozumitelné nezávisle na nových efektech. Žádné nové porovnávací znaky nejsou součástí této změny. Snímky byly posuzovány bez spoléhání na zvuk; preview zvuk vůbec nevytváří.

Nejde o nové úplné otestování všech správných/chybných stavů starší hádanky ani celého UI hry. Fyzický tablet nebyl k dispozici; ověřené jsou desktopové renderery a tabletový viewport. Živý náhled je určen k autorovu posouzení intenzity pohybu.
