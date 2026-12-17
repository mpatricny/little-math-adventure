# Načítání na tabletu 17. 12. 2026

## Vydaná verze

Na [cislokraj.cz](https://cislokraj.cz/hra/) je [pilot-0.1.25](https://github.com/mpatricny/little-math-adventure/releases/tag/pilot-0.1.25),
commit `bd27151cbdfa6ceaf44b293e7f70fec111fe0de7`, manifest `70f0941ad39d2095f60d9c64`,
verze Workeru `d3cf5a96-ccc2-41a9-b74c-7eaa80d67e3b`. Úpravy výkonu níže vznikly až po vydání.

[Běh na GitHubu](https://github.com/mpatricny/little-math-adventure/actions/runs/50015537051)
zůstal červený. Při přepnutí vydání vrátil server pro modul scén HTTP 404.
Tři následné nezávislé kontroly veřejné hry prošly včetně běžného obnovení
a kontroly zachování dat. Poslední v 09.36 UTC už ověřila také běžnou URL hry
a otisky úvodních modulů před otevřením v prohlížeči. Rozpor se při dalším
vydání zachytí během čekání na přepnutí. Chyby v samotném prohlížeči nadále
zastavují ověření.

## Změny pro tablet

- Menu načte jen potřebné obrázky. Scény, písmo a synchronizace rodinných pozic
  se načítají souběžně. Hra zpřístupní profily až po dokončení synchronizace.
  Při dočasně nedostupném modulu scén dovolí jedinou automatickou obnovu před startem.
- Výběr hráčů nepotřebuje grafiku katakomb. Hra ji připraví během prohlížení mapy.
  Přímý návrat k odměně načte podklady ještě před zobrazením lišky.
- Město vynechá animace porážky lesního bosse. Všechna místní stavení musejí
  mít obrázky připravené už při vstupu do města i při výpadku fronty na pozadí.
- Náhled arény přečte výsledek a vzhled spoluhráče z uložené pozice. K přepnutí
  obou pozic dochází při zápisu společné volby. Na pozadí se připravují pouze vrstvy
  vybrané arény. Všechny soubory zůstávají ve frontě pro offline hraní.
- Canvas při běžném pulzování podlahy mění průhlednost uložené masky. Test
  zaznamenal 0 překreslení masky o rozměru 1 280 × 720 v 90 krocích.
  Při najetí, zásahu a odeznění efektu se maska podle potřeby překreslí.

## Postup měření

Mediány tří běhů dvou lokálních sestavení v režimu pilot. Chromium, dotyková
obrazovka 1 024 × 768, čtyřnásobné zpomalení CPU, Canvas, gzip pro skripty
a data, izolované API a testovací pozice. Každý průchod začíná s čistou
mezipamětí. Service worker je při časování vypnutý. Jeho aktualizaci pokrývá
samostatný test `npm run test:offline:update`.

Pro menu byla síť omezena na 10 Mbit/s a latenci 80 ms. Čas se měří od navigace
do dvou snímků po značce `canvas[data-scene="MenuScene"]`. Přenos je součet
`transferSize` dokončených požadavků Resource Timing v tomto okamžiku.
V kooperaci je limit 25 Mbit/s a latence 60 ms. Čas se měří od dotyku
do připravenosti cílové scény. Oba testovací profily mají stejnou hrdinku.

| Ukazatel | pilot-0.1.25 | Úpravy po vydání |
|---|---:|---:|
| První otevření menu | 3,77 s | 2,92 s |
| Menu po obnovení | 0,73 s | 0,61 s |
| Přenos do prvního menu | 2,79 MB | 1,98 MB |
| Počet požadavků do prvního menu | 49 | 36 |
| Otevření výběru dvojice | 6,38 s | 0,33 s |
| Od tlačítka Hrát do města | 7,13 s | 6,72 s |
| Od dotyku na arénu do náhledu včetně chůze | 1,41 s | 1,43 s |
| Přenos od startu po první vstup do města | 46,5 MB | 30,2 MB |
| Odhad objemu obrázků po rozbalení do vstupu do města | 481 MB | 284 MB |

Odhad vychází z unikátních adres načtených obrázků Phaseru do daného
okamžiku a jejich rozměrů při čtyřech bajtech na pixel. Skutečná spotřeba RAM
a paměti grafického čipu může být jiná. Při prvním spuštění Chromia byly časy
delší v obou verzích. I po úpravách byl nejpomalejší start menu 5,14 s.
Ve třech měřených průchodech přes Canvas si při vstupu do arény ani jedno
sestavení nevyžádalo další obrázek.

Největší prodleva zůstává mezi výběrem postav a městem. Při tomto prvním
vstupu se připravují i interiéry. Krátký vzorek 2,3 sekundy během úvodní
ukázky arény neprokázal růst plynulosti. Medián frekvence animačních
snímků v Canvasu klesl z 25 na 22 za sekundu.

V samotném boji jsem sledoval `requestAnimationFrame` ještě 8,8 s po startu
první vlny. Canvas v obou sestaveních dosáhl přibližně 31 snímků za sekundu.
WebGL přes softwarový SwiftShader vykázal při prvním porovnání 24 snímků
u vydané verze a 14 po úpravách. V opačném pořadí se samostatným procesem
Chromia pro každé sestavení vyšlo 13 po úpravách a 7 u vydané verze.
V obou případech dopadl hůř druhý běh. Z těchto měření nelze vyvodit
zrychlení souboje. Plynulost na fyzickém Androidu a dlouhá hra při nedostatku
paměti zůstávají neověřené.

## Ověření

Změny klienta nevyžadují databázovou migraci. Prošly `npm run check:game`
(TypeScript a 1 346 testů), `npm run test:release:unit` (437 kontrol, část se
překrývá s předchozí sadou), sestavení a osm testů sestavené hry. Playwright
ověřil obnovu na tabletu, profily, stavení v obou městech, efekty arén a zkoušku
11 + 3 − 2 pro obě místa v kooperaci včetně správného připsání odměny po obnovení.
Dva z testů průchodu arénou během souběžného sestavování překročily osm sekund.
Při samostatném běhu se stejným limitem prošly všechny tři vybrané scénáře.

Při [vizuální kontrole](UI_PRE_READER_GATES.md) byly zkontrolovány veřejné menu,
výběr dvojice, průběh načítání se skrytým textem, otevřené dveře zkoušky
a odměna druhého hráče. U snímků menu, výběru hráčů a zvolené dvojice
byly shodné i kontrolní součty PNG před úpravou a po ní.
