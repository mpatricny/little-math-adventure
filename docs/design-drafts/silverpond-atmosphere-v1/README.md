# Živé městečko Silverpond

Implementace z 3. prosince 2026 je zapojená do `SilverpondTownMockScene`. Samostatný náhled používá stejný renderer, profil, textury a hosty ze SceneBuilderu jako hra; nečte ani neukládá herní pozice.

- [Živý náhled](http://127.0.0.1:8001/docs/design-drafts/silverpond-atmosphere-v1/)
- [Canvas](http://127.0.0.1:8001/docs/design-drafts/silverpond-atmosphere-v1/?renderer=canvas)
- [Masky](http://127.0.0.1:8001/docs/design-drafts/silverpond-atmosphere-v1/?backdropDebug=1)
- [Desetisekundový záznam](../../../artifacts/silverpond/atmosphere-v1/silverpond-atmosphere-v1.webm)
- [Doplněný návod](../../ANIMATED_BACKGROUNDS_GUIDE.md)

Spuštění ze složky projektu: `npm run dev -- --host 127.0.0.1 --port 8001 --strictPort`.

## Pohyb ve scéně

| Vrstva | Chování |
|---|---|
| Hladina | Jemný lom obrazu a odlesky v přesné masce vody, včetně zatopených ruin. Molo, suchá dlažba a hrany schodů zůstávají pevné. |
| Vodopády a brána | Nepravidelné pramínky tečou dolů; kombinují pohyb kresby a světla. Fáze se liší napříč proudem, aby nevznikaly vodorovné pásy. |
| Mlýnské kolo | Jedna otáčka za 22 sekund. Kruhový sprite rotuje uvnitř perspektivně zúžené roviny. Původní krystal a zdivo ho překrývají. |
| Kovárna | Plameny se vlní vzhůru a mění jas; 13 kouřových částic stoupá z komína a odnáší je vítr doleva. |
| Rostliny a látky | 12 oblastí s ukotvenou patou či horním okrajem, výchylka do 3,2 px. |
| Obloha a světlo | Mraky plují doleva 3 px/s; pozvolné světelné skvrny přecházejí přes městečko. |
| Drobné efekty | 5 záblesků na krystalech a 18 řídkých částic nad náměstím. Celkem 36 částic v režimu WebGL. |

Pauza zastaví aktivní čas shaderu, částic i kola. Návrat do scény vytvoří jednu novou instanci a uklidí předchozí. Canvas ponechá pohyblivé kolo a menší počet částic; voda a oheň zůstanou v malbě statické. Omezený pohyb v systému ponechá kompletní statickou kompozici včetně kola.

## Podklady a úpravy

Původní `public/assets/images/mock/silverpond-town/silverpond-town-hub.webp` zůstává zachovaný. ImageGen vytvořil podklad bez kola a kouře a samostatné kruhové kolo. Do podkladu se převzaly pouze opravy uvnitř ruční masky: 11 621 pixelů, tedy 1,261 % obrazu. **Maximální rozdíl mimo masku je 0**. Přesné prompty a zdroje jsou v [source/README.md](source/README.md).

Produkční soubory v `public/assets/images/mock/silverpond-town/atmosphere-v1/`:

| Soubor | Velikost | Úloha |
|---|---:|---|
| `town-clean.webp` | 1 176 542 B | Bezeztrátový podklad nahrazující původní texturu o velikosti 318 748 B. |
| `surface-regions.png` | 30 848 B | R: hladina, G: padající voda, B: oheň. |
| `wheel.png` | 105 626 B | Průhledné kruhové kolo 256 × 256. |

Reprodukce bez nového generování: `node scripts/build-silverpond-atmosphere-assets.mjs`.

## Zapojení a ladění

- `src/data/living-backdrops.json`: profil `silverpond-town-hub-mock-bg`, síly, periody a částice. Původní profil místa havárie zůstal shodný s kopií před touto změnou.
- `src/data/silverpond-atmosphere-regions.json`: polygony povrchů, retuše a překrytí kola. Po změně znovu spustit přípravný skript.
- `public/assets/data/scenes.json`: `townAtmosphereHost`, `forgeSmokeHost`, `townSurfaceMaskHost`, `waterWheelHost`. Umístění a hloubky čte SceneBuilder; zdroj kouře lze posouvat jeho hostem.
- `src/ui/SilverpondTownAtmosphere.ts`: scéna kola, překrytí a napojení sdíleného rendereru.
- `src/ui/LivingBackdrop.ts`, `LivingBackdropModel.ts`, `LivingBackdropShader.ts`: aktivní čas, volitelné měkké okraje masek a nový blok vody/ohně. Podvodní renderer zůstává samostatný.

## Ověření

Před testy byla ověřena závislost na migracích: jde o frontendové efekty, browserový harness izoluje účty, API i vývojové ukládání. Databáze ani skutečné pozice hráče nejsou pro tyto kontroly potřeba.

- 48 cílených unit testů prošlo: `LivingBackdrop`, `UnderwaterLivingBackdrop`, `SilverpondContent`.
- 6 browserových testů prošlo: tři pro místo havárie a tři pro Silverpond. Ověřují WebGL, Canvas, omezený pohyb, pauzu bez skoku, opakovaný restart a skutečný vstup do obchodu.
- Pixelový test vypne všechny ostatní efekty a samostatně ověří pohyb hladiny, brány a ohně. Suchá dlažba a molo mají mezi fázemi přesně stejné pixely.
- Vývojový build prošel. Celkový TypeScript check hlásí 134 existujících diagnostik; v upravených souborech této implementace žádná není.
- Živý náhled na Apple M2 / ANGLE Metal běžel kolem 60 fps i při záznamu. Fyzický tablet nebyl výkonnostně měřen.

Vizuálně byly zkontrolovány [detaily tří fází](../../../artifacts/silverpond/atmosphere-v1/motion-details.png), skutečná hra na [desktopu](../../../artifacts/silverpond/atmosphere-v1/game-metal-desktop.png) a v [tabletovém viewportu 1024 × 768](../../../artifacts/silverpond/atmosphere-v1/game-metal-tablet.png). Kolo zůstává za krystalem, brána po úpravě nevytváří pravidelný světelný žebřík, hrany mola a budov jsou pevné a kouř vychází z komína. Herní prvky jsou čitelné a nepřekrývají se s novými ovládacími cíli; atmosféra žádné nepřidává.

Kontrola podle `docs/UI_PRE_READER_GATES.md` se vztahuje na změněné pozadí a jeho soužití s hráčským rozhraním: efekt nepotřebuje text ani zvuk a nemění význam vstupů, ikon nebo postupu. Nejde o novou přejímku ostatních obrazovek hry. Video je záznam procedurálního vykreslování, nikoli soubor přehrávaný za běhu ve hře.
