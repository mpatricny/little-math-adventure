# Procedurálně animovaná zatopená zvonice

Implementace z 3. prosince 2026 pro `sp_bell_hub` / `UnderwaterBellHub`, **revize 3 s pohyblivými světelnými paprsky**. Je zapojená do místní vývojové hry přes sdílený `UnderwaterLivingBackdrop`. Samostatný náhled používá stejný renderer, textury a rozvržení ze SceneBuilderu; nečte ani neukládá herní pozice. Aktuální výsledky popisuje [kontrola revize 3](REVIEW-V3.md), předchozí zesílení vody a rostlin [revize 2](REVIEW-V2.md).

Autor odsouhlasil [návrh](PROPOSAL.md) s doplněním: odstranit namalované bubliny a částice, včetně sloupce u pravého rákosí, a nahradit je programovanými. [ImageGen světelná studie](light-study.png) zůstává podkladem pro atmosféru; její změněná geometrie se do produkčního obrazu nepřenáší. Jemnost výsledného pohybu lze posoudit v živém náhledu níže.

## Spuštění a kontrola

```sh
npm run dev -- --host 127.0.0.1 --port 8015 --strictPort
```

- [Živý náhled](http://127.0.0.1:8015/docs/design-drafts/underwater-bell-atmosphere-v1/?v=3)
- [Canvas náhled](http://127.0.0.1:8015/docs/design-drafts/underwater-bell-atmosphere-v1/?renderer=canvas)
- [Desetisekundový záznam aktuální animace](../../../artifacts/underwater/bell-rays-v3/bell-rays-v3.webm)
- [Scéna u draka pro přímé porovnání](http://127.0.0.1:8015/docs/design-drafts/underwater-bell-atmosphere-v1/?room=lake)

Tlačítka **Původní malba → Čistý podklad → Animace** umožňují odděleně zkontrolovat retuš a pohyb. Lze pozastavit čas, skrýt nové částice nebo zazvonit. Náhled ukazuje oba návratové proudy v plné síle; ve hře nejdřív teče slabší okolní voda a postup aktivuje silnější návratový proud. Ovládací lišta náhledu se do hráčské scény nevkládá.

## Odstranění pevných částic

Původní soubor `public/assets/images/underwater/bell-hub-open.webp` zůstává zachovaný. Nová textura je `public/assets/images/underwater/bell-atmosphere-v1/bell-hub-clean.webp`.

Prohlédnuté oblasti zahrnují oba horní sloupce řas, prach ve slunečních paprscích, obě skupiny nad střechou, vodu vedle věže, oba velké oblouky, shluk u schodů, prostor pod zvonem a částice v popředí. [Srovnávací výřezy](cleanup/particle-contact.png) ukazují původní a vyčištěná místa. [Růžová kontrolní maska](cleanup/removal-overlay.png) vyznačuje všechny provedené opravy.

ImageGen vytvořil opravené podklady a detailní výřezy. Skript z nich převádí pouze malé opravy do ručně vymezených oblastí. Geometrie mimo masku se nepřebírá z nového generovaného obrázku. Aktuální maska obsahuje 406 drobných jasových komponent a ruční doplnění; nejde o počet samostatných bublin. Zasahuje 12 921 pixelů, tedy 1,402 % obrazu. **Maximální RGB rozdíl mimo masku je 0** a WebP se ukládá bezeztrátově. Květy, poupata na stoncích a odlesky pevně spojené s kamenem či proudící vodou zůstávají součástí malby.

Opravná vrstva pod pohyblivým zvonem se čistí stejnou maskou. Při vstupu do místnosti se jednou složí s podkladem; shader tak neodhaluje obdélníkový šev kolem samostatně odstraněného zvonu.

Reprodukce používá uložené výstupy modelu, další generování není nutné:

```sh
node scripts/build-bell-atmosphere-assets.mjs
```

Vstupy a prompty jsou v `cleanup/`, souřadnice oprav v `cleanup/particle-regions.json`, kontrolní součet a měření v `cleanup/cleanup-report.json`.

## Co se pohybuje

| Vrstva | Výsledné chování |
|---|---|
| Paprsky a hladina | Šest skutečně pohyblivých paprsků mění polohu, sklon, šířku a jas. Pevné pruhy nahradila čistá vrstva vody z ImageGen. Maska vynechává architekturu. |
| Světlo a stín | Podepsané jasové skvrny přecházejí i přes zdivo. Pevná geometrie se přitom neohýbá. |
| Dlažba | Perspektivní vodní odlesky uvnitř masky; končí před kolmou hranou v popředí. |
| Rostliny | 18 pohybujících se trsů, ukotvené kořeny, posun nejvýše 3,8 px. Feather leží mimo hranice rostliny, takže netlumí její špičku. Tři další původní oblasti lián na zdivu zůstávají v ochranné masce architektury. |
| Proudění | Tři harmonické postupují po směru toku v přesných maskách; perioda pramene 1,35 s, kanálů 1,75 s. Pohybují se odlesky i lom obrazu. |
| Bubliny | 62 programovaných bublin: čtyři zdroje, volná sada a dvě větší bubliny. Poloměr 1,4–5,4 px, vyšší průhlednostní alfa 0,9. Před obnovením života zcela zeslábnou. |
| Částečky | 72 částic; velikost a viditelnost 1,65× oproti první revizi, nejlépe viditelné v kuželu světla. |
| Zvon | Stávající `UnderwaterBellMotion`, jedna instance. Klidový pohyb a zazvonění se nezdvojují. |

Canvas používá vyčištěný složený podklad a 25 bublin, bez shaderu a prachu. Při dlouhodobě nízkém FPS společný systém vypne shader. `prefers-reduced-motion` vypne tuto okolní animaci i automatické kývání zvonu; reakce na vědomé zazvonění zůstává. Aktivní čas atmosféry při pauze stojí. Při odchodu se odstraní pracovní textura a posluchače.

Čistá vrstva bez namalovaných paprsků se použije pouze ve shaderu. Statické režimy zachovají původní světlé pruhy. [Podklady a prompt ImageGen](rays/README.md); masku lze znovu připravit příkazem `node scripts/build-bell-rays-assets.mjs`.

## Zapojení a ladění

- `src/data/underwater-backdrops.json`: profil `underwater-bell-bg`, síla, periody, rostliny a počty částic. Profil Srdce jezera je zachovaný.
- `src/data/underwater-bell-regions.json`: masky světla, podlahy a proudů. Po úpravě spustit přípravný skript.
- `public/assets/data/scenes.json`: hosty `bellBubble*Host`, `bell*FlowHost` a `bellRayCleanPlateHost`; polohy, rozměry a hloubky čte SceneBuilder.
- `public/assets/data/textures.json` a `assets.json`: registrace čistého obrazu, opravné vrstvy a regionální masky.
- `src/ui/UnderwaterLivingBackdrop.ts`: společný renderer, složení podkladu, životní cyklus a `setArrivalFlow()`.
- `src/ui/UnderwaterBackdropModel.ts` a `UnderwaterBackdropShader.ts`: deterministické částice, maskované světlo a deformace.
- `src/scenes/UnderwaterRoomScene.ts`: automatické vytvoření podle klíče pozadí a napojení proudů na stav místnosti.
- `preview.ts`: minimální příklad samostatné Phaser scény bez závislosti na herním save systému.

Do hry se nepřehrává video ani sada animačních snímků. Video výše je pouze záznam náhledu. Běhové cykly jsou nezávislé; záznam není export bezešvé smyčky.

## Ověření a omezení

Databázové migrace nejsou pro tyto kontroly potřeba. Browserové testy používají izolované pozice a zachytávají API i sdílené ukládání.

- 35 cílených unit testů rendereru, layoutu a navigačních značek prošlo, včetně nové kontroly volné špičky vysokého rákosí.
- Registrace assetů zůstala zachovaná; jejích 15 testů prošlo při první revizi.
- Vývojový build prošel. Celkový TypeScript check projektu stále hlásí 134 diagnostik, stejně jako při revizi 2; v upravených souborech rendereru žádná není.
- 8 browserových scénářů prošlo, včetně izolovaného pohybu paprsku a skutečných pixelů všech tří vodních proudů. Samostatně prošla i kontrola kompilace shaderu při vytvoření herní scény. [Kontrola revize 3](REVIEW-V3.md), [revize 2](REVIEW-V2.md), [historická kontrola revize 1](REVIEW.md).
- Náhled běžel na Apple M2 přes ANGLE Metal přibližně při 60 fps i během záznamu. Tablet byl kontrolován ve viewportu 1024 × 768; výkon fyzického tabletu tím není změřený.

Nová vrstva nepřidává hráčské texty ani klikací cíle. Význam ikon, bran a hádanky zůstává řízený existující hrou. Kontrola podle `docs/UI_PRE_READER_GATES.md` se vztahuje na změněné pozadí a jeho soužití s těmito prvky, nikoli na přejímku všech starších obrazovek hry.
