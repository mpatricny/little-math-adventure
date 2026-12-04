# Revize 3 — pohyblivé světelné paprsky

Autor po schválení výraznější animace V2 označil pevné světlé pruhy v levé horní vodě. Byly součástí malby; přidané animované světlo nemohlo pohnout jejich hranami.

Autor následně přijal V3 pro zapojení do hry s výhradou, že paprsky nejsou zcela ideální. Integrace je aktivní v běžné místnosti `sp_bell_hub` přes `UnderwaterRoomScene`, nejen v samostatném náhledu. Po čerstvém startu hry na portu 8001 bylo ověřeno načtení nové textury, aktivní shader, 62 bublin a 72 částic; po šesti sekundách místnost běžela přibližně při 59 FPS. Prohlédnuté snímky desktopu a tabletového viewportu jsou v `artifacts/underwater/bell-game-integration/`. Kontrola používala oddělený profil a zachycené API; skutečné uložené pozice nebyly měněny. Není tím deklarováno nasazení na veřejný server.

## Změna

- ImageGen odstranil namalované pruhy do pomocného podkladu. Produkce přebírá jen maskovanou otevřenou vodu, 105 029 pixelů (11,40 % obrazu). Původní malba a vyčištění částic jsou zachované. Chráněné zdivo se nepřekresluje.
- Šest samostatných paprsků ve shaderu mění polohu u hladiny, sklon, šířku i jas. Čtyři nezávislé periody 8,7 / 13,1 / 10,3 / 6,1 s zabraňují společnému mechanickému kývání. Světlo slábne s hloubkou.
- Čistá vrstva má host `bellRayCleanPlateHost` v `scenes.json`; shader z něj čte polohu a rozměry. Textura se načítá běžnou cestou SceneAssetPlugin. Srdce jezera nemá nové paprsky zapnuté a jeho profil se nezměnil.
- Canvas, úsporný režim a omezený pohyb používají původní statickou malbu s namalovanými paprsky. Nové očištění se použije pouze při aktivním shaderu.
- [Zdroj, výrobní soubor a přesný ImageGen prompt](rays/README.md). Reprodukce masky: `node scripts/build-bell-rays-assets.mjs`.

Při úvodní kontrole byla část zdrojů ve starším stavu než otevřený schválený náhled V2. Profil a shader V2 byly převzaty přímo z tohoto běžícího náhledu (`tmp/bell-rays-v3-before/runtime-v2.json`); odpovídající vazby rendereru a oprava masek rostlin byly obnoveny. Kontroly nyní pracují s čerstvě načtenými zdroji, nikoli se starým obsahem záložky.

## Ověření

Výsledky v `artifacts/underwater/bell-rays-v3/`:

- `full-0.png`, `full-2.2.png`, `full-4.4.png`: prohlédnuté stejné záběry ve třech okamžicích. Pruhy mění skutečnou polohu i šířku. Zdivo se nedeformuje.
- `desktop-live.png`, `tablet-live.png`: prohlédnutý náhled, čitelné částice, bez překryvu ovládání.
- `game-metal-desktop.png`, `game-metal-tablet.png`: prohlédnutá skutečná herní scéna na hardwarovém WebGL, ověřený aktivní shader a přítomná nová textura. Desktop 1280 × 720, tabletový viewport 1024 × 768; fyzický tablet netestován.
- `bell-rays-v3.webm`: desetisekundový záznam skutečného canvasu. Náhled na Apple M2 / ANGLE Metal zůstal na přibližně 60 FPS s aktivním shaderem. Video je pouze ukázka, hra nepřehrává snímkovou animaci.
- `unit.log`: 35/35 testů.
- `e2e.log`: 8/8 scénářů zvonice a Srdce jezera. Nový test izoluje jediný paprsek, odečte čistý podklad a požaduje posun středu světla přes 12 px. Kontrolní zdivo musí mít shodné pixely; ostatní světla, proudy, rostliny a částice jsou vypnuté.
- `e2e-shader-integration.log`: kontrola kompilace shaderu při vytvoření skutečné scény, pauzy, restartů a úklidu textur. Softwarový SwiftShader může během náročnějšího otevření místnosti přejít do legitimního úsporného režimu; vizuální přejímka aktivních paprsků proto používá výše uvedené hardwarové snímky.
- `build.log`: vývojový build prošel. `typecheck.log`: 134 projektových diagnostik, stejně jako při V2; žádná v upravených souborech rendereru. Celý projektový typecheck není čistý.

Kontroly používají samostatný náhled nebo izolované testovací uložené pozice s blokovaným backendem. Databázové migrace nejsou pro tyto frontendové kontroly potřeba.

Pre-reader přejímka podle `docs/UI_PRE_READER_GATES.md`: žádný nový hráčský text, hit area ani akce. Světlo zůstává za postavami a UI; stávající ikonové ovládání i otevření hádanky nad scénou funguje.
