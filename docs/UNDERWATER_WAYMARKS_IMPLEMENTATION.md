# Jasné vodní interakce — předání implementace

Autor schválil návrh `docs/design-drafts/playtest-mathoria-padani-voda/voda-v1.png` slovy „pojďme to tak udělat, ať je to hlavně jasné“. Záměrně ponechat výrazné klidové označení. Stav a hash předlohy jsou v `voda-v1-vrstvy/reference.json`. Navazuje na oddíl 4 v `PLAYTEST_UTOK_ZKOUSKY_PADANI_VODA.md`.

**Následná korekce autora:** pro řasy, směr perlových cest, truhly a střed zahrady platí [zadání v2](UNDERWATER_WAYMARKS_V2_IMPLEMENTATION.md). Autor schválil konkrétní reference a 1. prosince 2026 je v2 zapojená; funkční výsledky a dosud otevřenou vizuální přejímku dokládá [review v2](UNDERWATER_WAYMARKS_V2_REVIEW.md). Tento dokument a schválený obrázek v1 zůstávají záznamem původního zadání.

## Rozsah

Všech 11 podvodních místností, 25 východů, dvě příjezdová ústí, pět mechanismů, zvon, truhly, odpočinek, hlídky a závěrečný krystal. Nadále používat existující pravidla `canUseUnderwaterExit`, `canRestoreUnderwaterMechanism`, `canOpenUnderwaterChest` a skutečný stav uložení, včetně hostova světa v kooperaci.

- Volný východ: malý tmavý perleťový medailon se světlou šipkou do otvoru a tři perly směřující dovnitř. Klidově viditelný; stejné značky zesvětlí při hoveru/dotyku.
- Dostupná hádanka: medailon s rukou nad skutečným předmětem, který nechá předmět viditelný.
- Blokovaný vstup: skutečná zkřížená řasa, žádná aktivní šipka. Kliknutí pouze naznačí skutečný předmět podmínky. Nepřidávat slovní vysvětlení.
- Hotový mechanismus s reálnou možností opakovat: symbol opakování. Hotový zvon, který pouze zvoní, nenaznačuje novou hádanku. Vybraná truhla bez další akce nemá aktivní značku.
- Boj a odpočinek: zavedený symbol meče a srdce v témže výtvarném jazyce; stav podle skutečné dostupnosti.
- Příjezdová ústí: bez šipky, ruky i vstupního hitboxu, proud vychází ven.

## Výrobní rozdělení

Implementaci společné komponenty, stavů, editorových hostů a regresních testů převezme opět Sol 6.1 xhigh; root připravuje výrobní grafiku z ImageGen reference a následně provede samostatné review. Root vlastní `public/assets/ui/underwater-waymarks-v1`, `docs/.../voda-v1-vrstvy` a případné výrobní skripty. Implementátor vlastní TS, data a testy. Názvy a rozměry vrstev budou potvrzené zprávou.

Každá značka má samostatný host v `scenes.json`, x/y/depth i rozměry se čtou přes SceneBuilder. Vyjít z fyzického prahu nebo předmětu, při běhu neodvozovat editorovou pozici od jiného prvku. Klikací zóna obsáhne předmět i značku a její kořen se při hoveru či stisku nepohybuje. Žádné custom Rectangle origin offsets. Dotyk nejméně 44 CSS px při 1024 × 768. Ověřit překryvy sousedních cílů a nechtěný click-to-move.

Stav značky a možnost kliknutí musí vycházet ze stejné rozhodovací funkce. `enabled` dnes některé callbacky neblokuje — zamčené kliknutí smí jen ukázat podmínku, příjezd nikdy nesmí klikat a přetažení ven nikdy nesmí potvrdit akci. Odstranit zastaralé tweeny/timery při změně stavu a zániku. Obnovovat po puzzle, porážce, odměně, návratu a přepnutí kooperace. Skutečné znovuhratelné mechanismy nedávají odměnu znovu.

## Ověření a přejímka

Před testováním byla zkontrolována závislost na DB: změna je klientská, aktuální rozpracovaná serverová migrace není její podmínkou. Neměnit ani neaplikovat DB migrace, nečíst reálné hráčské profily. Používat `isolateDevProfile`; root review server je na 8034, implementátor může použít 8035/8036.

První přesný stav: `sp_reed_garden` po hlídce, `bellNotes` splněné, žádný obnovený garden-current ani canal-pump. Zleva otevřená cesta do zvonice, dostupná perla uprostřed, dvě zavřené cesty. Snímek `voda-skutecny-stav.png` je původní reálná hra, `voda-v1.png` schválená výtvarná reference. Zachytit WebGL 1280 × 720 a Canvas 1024 × 768, srovnat po odstranění letterboxu a ve shodném měřítku.

Ověřit všechny místnosti a pravdivost ikon; zahrada před/po hlídce i obnovení proudu; zvonice se dvěma příchozími proudy; kanál s pumpou, truhlou, jeskyní a zamčenou komorou; hotové a opakovatelné věci; finální krystal. Ověřit normální, hover, pressed, pointer-out, nedostupné a dokončené stavy. Vypnout zvuk a skrýt slova. Žádné dlouhé player-facing texty.

Spustit přiměřené unit/regresní browser testy a pilot build, ne měnit nesouvisející testy kvůli starým goldenům. Celý pracovní strom je rozpracovaný; předchozí vodní zdroje jsou pro review v `/private/tmp/lma-water-waymarks-review/before`. Netvrdit vizuální přijetí, dokud jsou ve srovnání s návrhem viditelné rozdíly. Žádný commit, push ani deploy.
