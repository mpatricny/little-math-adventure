# Procedurální atmosféra zatopené zvonice

Návrh z 2. prosince 2026 pro `sp_bell_hub` / `UnderwaterBellHub`. Záměr: tichý proud vody, pomalé proměny slunečního světla a drobný pohyb rostlin kolem pevné architektury. Jde o návrh k posouzení; žádná z navržených změn není tímto dokumentem zapojena do hry.

## Obrazové podklady

- [Současná herní kompozice](runtime-reference.png): existující Playwright snímek `artifacts/underwater-waymarks-v4/desktop-bell-closed-neutral.png`.
- [Současná scéna bez UI](art-reference.png): existující Playwright snímek `artifacts/underwater-waymarks-v4/desktop-open-art-sp_bell_hub.png`.
- [Původní malba](background-reference.webp): `public/assets/images/underwater/bell-hub-open.webp`.
- [Světelná studie z ImageGen](light-study.png), [přesný prompt](imagegen-prompt.txt).

Studie je jeden statický okamžik, nikoli ukázka hotové animace. Slouží k posouzení světla a atmosféry. Model místy změnil drobné detaily malby; nelze ji použít jako novou produkční texturu ani jako důkaz přesné shody geometrie. Runtime má animovat původní schválenou malbu. Studie dosud nemá schválení autora. Jemnost pohybu je nutné následně hodnotit v pohyblivém náhledu.

## Co rozpohybovat

Souřadnice jsou orientační v prostoru 1280 × 720; před implementací se zpřesní v ladicím překryvu. Uvedené amplitudy, počty a časy jsou výchozí návrh pro ladění, ne naměřené nebo schválené hodnoty.

| Oblast | Zamýšlený pohyb | Provedení a výchozí síla |
|---|---|---|
| Paprsky z levého horního rohu, přibližně x 100–470 | Pomalé rozšiřování, rozpad do jemnějších pruhů a střídání světla a stínu | Úhlový šum animovaný dvěma harmonickými složkami. Světlo přichází šikmo shora zleva; nepřebírat středový zdroj ze Srdce jezera. Perioda přibližně 7–11 s. Stávající namalované paprsky už jsou výrazné, přidané světlo držet slabé. |
| Světlá dlažba, přibližně x 140–1140, y 530–635 | Pomalé přelévání sítě vodních odlesků | Perspektivní kaustika, násobení jasu v přesné masce dlažby. Začít změnou jasu přibližně ±5–8 %. Vynechat schody, kolmou přední hranu, rostliny a tmavé kouty. |
| Tenké řasy po stranách zvonice, za pravým portálem a na levém sloupu | Společný proud; kořen stojí a špička za ním opožděně vlaje | Lokální posun vzorkování textury, měkké masky a ukotvení podle směru růstu. Zadní rostliny 0,5–1,2 px, bližší 1–2,5 px; rytmus 6–9 s. Každý trs vymezit tak, aby s ním neplavaly kameny. |
| Horní pás vody, přibližně y 0–90 | Jemné přelévaní stávajících odlesků hladiny | Maskovaná změna jasu a nepatrný lokální posun. Ze zásahu vyjmout vrchol zvonice, sloup a listy v popředí. Volitelná druhá etapa. |
| Levý a pravý výtok a pramínek vpravo od zvonu | Pohyb světlých proužků po již namalovaném proudu | Tři samostatné masky s vektorem toku; přibližné oblasti vlevo (54, 490)–(190, 580), vpravo (1105, 493)–(1240, 582), pramen (865, 446)–(930, 535). Masky nesmějí posouvat kamenné okraje. Intenzivnější návratový proud svázat se skutečným stavem příslušného průchodu. |
| Volná voda, především u bočních proudů a v paprscích | Řídké bubliny a pomalu unášené částečky | Přibližně 30–45 bublin, poloměr 0,8–2,5 px, alfa 0,15–0,35; 40–60 slabých částeček. Částice se před restartem života zcela ztratí. Odlišit je od navigačních perel: žádná zlatá barva ani výrazná pravidelná řada. |

Zvon už má samostatnou animaci v `src/ui/UnderwaterBellMotion.ts`: klidové kývání ±0,6° za šest sekund a tlumené zazvonění 5° → −3° → 1° → 0°. `UnderwaterRoomScene` ji spouští při správné odpovědi a při klepnutí na vyřešený zvon. V druhém případě už existují také kruhy `waterRipple`. Nový atmosférický systém tento pohyb ani odezvu nesmí zdvojovat. Případná pozdější dávka několika bublinek při zazvonění patří na stejnou událost.

## Jak to zapojit do současného rendereru

1. **Rozšířit sdílený systém.** Přidat profil `underwater-bell-bg` do `src/data/underwater-backdrops.json` a využít `UnderwaterLivingBackdrop`, `UnderwaterBackdropModel` a `UnderwaterBackdropShader`. Nové údaje musí být volitelné se zachováním dosavadního chování profilu Srdce jezera. Samotné zkopírování jeho souřadnic nestačí: zvonice má jiný směr světla, podlahu a vrstvení.

2. **Připravit souvislý podklad.** Malba obsahuje původní pevný zvon. `bellCleanPlateHost` jej překrývá opraveným pozadím a `bellArtHost` nese pohyblivý zvon. Nejdřív jednorázově složit pozadí s opravnou vrstvou do pracovní textury a teprve tu animovat shaderem. Pohyblivý zvon zůstává nad výsledkem. Tím kolem opravné vrstvy nevznikne statický obdélník uprostřed animovaného světla. Transformace a hloubky převzít ze SceneBuilderu.

3. **Zpřesnit masky.** Připravit masky rostlin, osvětlené podlahy, volné vody a případně proudů. Paprsky potřebují parametr směru a masku zakrytí architekturou. U zvonice vypnout efekt stékajícího světla štěrbinou (`gap`), který má význam ve Srdci jezera. Kaustiky vymezit i dolním okrajem a tvarem podlahy; samotná podmínka `y > horizon` by zasáhla svislou hranu v popředí. U vrstev bran nesmí vzniknout světelný šev: první verze maskou utlumí efekt u jejich hran; případné pozdější nasvícení výplní musí používat stejné světelné pole a souřadnice.

4. **Zachovat význam interakcí.** Záře průchodů, léčivého pramene, navigační perly a otevírání řas už řídí herní stav a `UnderwaterWorldFX`. Nepřidávat jejich nezávislé kopie do atmosféry. Zablokované průchody nesmějí okolním světlem nebo proudem předstírat otevření. Objekty pozadí nenahrazují klikací plochy a nesmějí zakrýt herní značky.

5. **Konfigurovat ve scéně.** Nové zdroje bublin a oblasti proudů uložit jako samostatné hosty v `scenes.json`; pozice, rozměry a hloubky číst přes SceneBuilder. Maska malby používá lokální souřadnice obrázku a musí sledovat jeho výslednou transformaci. Nevkládat další absolutní pozice do scény.

6. **Počítat průběžně.** Jedna statická malba, malé pomocné masky a znovupoužívané částice. Žádné opakované nahrávání celého obrázku z CPU do GPU. V běžící hře lze použít odlišné pomalé periody. Pro případný export smyčky je nutné všechny složky včetně částic zamknout na jednu periodu a celočíselné harmonické, jak popisuje návod z Downloads.

## Doporučené pořadí a ověření

První pohyblivý návrh: paprsky, dlažba, několik dobře vymezených trsů a řídké částice. Druhý krok podle výsledku: maskované proudy a horní odlesky. Zvon už má vlastní pohyb. To umožní posoudit, zda okolí neruší hlavní interakci, dříve než se přidají všechny detaily.

Před produkčním zapojením schválit konkrétní obrazovou referenci podle `AGENTS.md` a `docs/UI_PRE_READER_GATES.md`. Poté v Playwrightu zachytit desktop 1280 × 720 a tablet 1024 × 768: zamčené a otevřené průchody, klidový a zvonící zvon, krajní fáze pohybu, otevřenou hádanku a Canvas fallback. Ověřit pohyb se ztlumeným zvukem, beze změny významu značek a bez nových slovních instrukcí. Prohlédnout především hrany opravné vrstvy zvonu, bran, rostlin a podlahy.

Cílem je plynulý běh při 60 fps, který je potřeba změřit na skutečném tabletu. Pro Canvas a pomalejší zařízení ponechat původní malbu a menší sadu částic; náročné světelné efekty vypnout. Režim omezeného pohybu musí zastavit automatické okolní pohyby. Při pauze nebo odchodu ze scény zastavit čas a při zániku uvolnit pracovní texturu i posluchače.

Tento návrh mění pouze návrhové podklady. Nebyly spuštěny testy ani provedena nová runtime přejímka; citované herní snímky pocházejí z existujícího v4 review. Návrhová práce ani izolovaný grafický náhled nepotřebují databázové migrace.
