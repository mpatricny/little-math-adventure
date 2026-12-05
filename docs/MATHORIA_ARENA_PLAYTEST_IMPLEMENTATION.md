# Mathoria od Zyxovy lodi po druhé kolo

Návrh implementace podle schváleného playtestu z 27. listopadu 2026. Dítě přichází do obydleného městečka, pozná vstup do arény, na tabuli vidí soupeře a po souboji rozumí odměně i dalšímu kroku. Hru musí jít projít se ztlumeným zvukem a skrytými slovními popisky.

## 1. První návštěva města

Na herní ploše 1280 × 720 má aréna nyní střed na x = 108 a šířku 296. Její levý okraj leží na x = −40. Po běžném průchodu úvodem hráč přichází s jedním měďákem a všechny ostatní budovy jsou v sólo hře skryté.

Výchozí hodnoty pocházejí z prohlédnutého návrhu. Pozice budov, jejich nápisů, upozornění cechu, vzdálených domků i příchodu hráče patří do definice `TownScene` v `scenes.json`. Kliknutí i návrat z budovy použijí pozici skutečného vstupu přes `SceneBuilder`.

| Prvek | Střed x | Měřítko nebo chování |
|---|---:|---|
| Cech | 135 | 0,195 |
| Obchod | 355 | 0,17 |
| Aréna | 640 | 0,60 |
| Pythiina dílna | 894 | 0,18 |
| Krystalová kovárna | 1082 | 0,335 |
| První příchod hrdiny | 411 | Stávající výška cesty, v co-op prostor vlevo pro druhé dítě |
| Východ do lesa | 1220 | Přístupný po splnění současné podmínky |

- Pro zatím skrytý obchod a dílnu použít menší vzdálenou podobu téhož domu, umístěnou za přední trávou. V náhledu mají velikost zdrojového plátna na výšku 132 a 118 px, spodní hranu na y = 651 a 643. Omezit interakci na skutečné otevřené vstupy. Vzdálené podoby mají prázdné okolí bez cedule, průvodce a odznaku.
- Při odhalení budovy stáhnout její vzdálenou podobu v okamžiku, kdy se začne objevovat plná velikost. Při opětovném vstupu vybrat správnou podobu z existujících `revealedBuildings`. Zachovat pořadí odemčení, návrat k navštívenému vchodu a okamžitou dostupnost cechu v co-op. Jedna budova má v ustáleném městě jedinou viditelnou podobu.

[První návštěva](../artifacts/playtest-mathoria-2026-11-27/vesnice-navrh.png) · [Město po odemčení](../artifacts/playtest-mathoria-2026-11-27/vesnice-po-odemceni.png)

## 2. Tabule pěti kol

Obrázkový dialog u lodi rozdělí sdílený obrázek 512 × 204 na devět dílů. Phaser následně vrací levý horní díl 41 × 45 jako výchozí snímek textury. Šablona `ARENA WITH TITLE` pak tento roh ve WebGL roztáhne přes 400 × 420 px. Nativní objekt `NineSlice` v použité verzi Phaseru v Canvasu pozadí vůbec nenakreslí.

1. V `createImageNineSlice` vybírat celý zdroj `__BASE`, určovat souřadnice dílů v něm a po registraci zachovat správný výchozí snímek sdílené textury. Opakované otevření znovu použije pojmenované díly.
2. Pro podklad arénové šablony použít stejných devět běžných obrázků v obou rendererech. Pozici, velikost a okraje číst ze šablony a z `nine-slices.json`. Při případném zásahu do společného vykreslování šablon ověřit dosavadní efekty, původ souřadnic a klikatelné vrstvy ostatních šablon. Zachovat samostatnou spodní ceduli a pět řádků s tvory, dokončením a hvězdou.
3. Reprodukce vede přes skutečný `PictureDialog` ze scény u lodi a přechod do arény ve stejné instanci hry. Zkontrolovat také opětovný vstup po výhře. Přímé otevření arény ze studeného startu slouží jen jako doplňková kontrola.

[Rozpad po úvodu](../artifacts/playtest-mathoria-2026-11-27/tabule-webgl-dnes.png) · [Ověřený návrh na tabletu](../artifacts/playtest-mathoria-2026-11-27/tabule-canvas-navrh.png)

## 3. Měďák v odměně

Po slizovi u lodi přibyl 1 měďák. Po první bezchybné vlně přibyly 2 měďáky, 3 jednotky many a dva úlomky hodnoty 1. Částka v poli `goldReward` udává přírůstek hodnoty peněženky v měďácích, včetně případných bonusů. Zlaťák má v obchodě hodnotu 10 měďáků.

- V běžné i tréninkové výhře použít pro tuto částku stejnou měděnou minci s květem jako v obchodě, `shop-coins-sheet`, snímek 1. Přidat ji mezi přímé závislosti obrazovky výsledku, aby fungovala i při prvním vstupu z tutoriálu a v pilotním či offline balíku.
- Zkontrolovat osobní výsledky A/B, starší společný výsledek, trénink a souhrn pro vzdálený ovladač. Na obrazovce používat již připsanou částku, přesnou manu a samostatné hodnoty krystalů. Větší odměna může zůstat vyjádřená v měďácích stejně jako cena v obchodě. Převod mincí v peněžence a výpočet odměn patří dál ekonomickému systému.

[Současný výsledek](../artifacts/playtest-mathoria-2026-11-27/odmena-v-arene.png) · [Měďák z obchodu](../artifacts/playtest-mathoria-2026-11-27/odmena-medak.png)

## 4. Zyxův hlas, odměna a další krok

### Příchod do arény

Oznámit zvolené kolo a nabídnuté soupeře ve chvíli, kdy jsou vidět. První návštěva dokončí obrázkovou ukázku `arena.free.v1` a pak předá slovo ohlášení kola. Při dalších vstupech zazní přímo ohlášení. Používat číslo skutečného kola v aréně a vyřešenou sestavu z `EncounterCatalog` pro sólo nebo co-op. Zvlášť ošetřit procvičování starší vlny, změnu výběru šipkou a dokončenou arénu. Při rychlé změně výběru smí promluvit jen poslední zobrazená volba.

Příklad druhého kola je „Druhé kolo! Čeká tě fialový démon.“ Čísla kol lze nahrát jednou a spojit s krátkou větou o soupeřích. První aréna potřebuje zeleného slize, fialového démona, dvojici každého druhu a jejich smíšenou sestavu. U dalších sestav lze použít větu o skutečném počtu protivníků. Současně zvýraznit příslušný řádek tabule, i při vypnutém hlasu.

### Vítězství

Nechat zaznít existující `reward.victory` přes přechod z boje. „Povedlo se!“ má dnes celostránkový příznak jednorázového přehrání a často zazní už u lodi. V Mathorii místo něj navázat na výsledek po doznění znělky. Při dokončení arény respektovat i `reward.milestone`. Soustředit přehrávání do jedné posloupnosti, aby se oslava, hlas, první nápověda a další scéna nepřekřikovaly.

1. Vyslovit krátkou větu složenou podle druhů skutečně udělených odměn. Například „Máš měďáky, manu i krystaly!“ U opakování může zbýt pouze „Máš měďáky!“ Při přeplněném inventáři rozlišit krystal ponechaný na zemi od přijatého. Použít stejný výsledek jako karta aktuálního dítěte, včetně tréninkové many. Během odměny krátce zvýraznit příslušné ikony v zobrazeném výsledku. Při omezeném pohybu postačí stálé zvýraznění.
2. Připojit nejvýše jednu osobní větu. Čerpat z výsledku tohoto souboje a nabídky stejných dveří, kterou skutečně použije cech. Upřednostnit konkrétní dostupný krok. V sólo hře i co-op porovnávat vždy profil dítěte, jehož odměna je na obrazovce.

| Skutečný stav | Příklad sdělení |
|---|---|
| Dítě může poprvé podstoupit záchranu lišky | „V katakombách čeká liška. Pojď ji zachránit!“ |
| Pro zachráněnou lišku je k dispozici posílení nebo lekce | „Tvoje liška může zesílit. Pojď do katakomb!“ |
| Další dostupný krok je cechovní zkouška | „V cechu na tebe čeká zkouška.“ |
| Měřený pokrok a blízká, dosud zamčená komnata | „Počítání ti jde rychleji! K další komnatě už zbývá kousek.“ |
| Prokázané zrychlení bez blízké komnaty | „Počítání ti jde rychleji!“ |
| Samostatná procvičená úloha bez průkazného zrychlení | „Dnes jsme trénovali počítání.“ |

Pro zrychlení použít porovnatelné správné samostatné odpovědi a existující podmínky osobního zlepšení. Jediná rychlá odpověď, nápověda a úvodní ukázka pochvalu za zrychlení neprokazují. Blízkost musí odpovídat stavu připravenosti dalšího stupně a splněným vstupním podmínkám. V běžném boji bez měření nebo při starším výsledku postačí pravdivá obecná věta, případně samotná odměna. Stav se vyhodnocuje pouze pro prezentaci, při přepnutí karty se nic znovu nepřipisuje. Obrázková informace o dalším kroku má používat již dostupné motivy hodin, cechu, zámku nebo lišky.

### Zvukové soubory a životní cyklus

Použít české nahrávky Zyxova zavedeného hlasu Will, stávající zvukový katalog a místní přehrávání přes `AudioDirector`. Zachovat nastavení hlasu, hudby a efektů. Čekající věty zrušit při odchodu, rychlém spuštění boje, pauze nebo přepnutí vlastníka výsledku. Návrat z pauzy či opakované otevření stejné karty nesmí samovolně opakovat celou oslavu. Přehrávání neblokuje tlačítko Dál. Sestava a cena dávky jsou součástí existujícího postupu přípravy nahrávek.

## 5. Ověření před převzetím

| Průchod | Očekávání |
|---|---|
| Sólo od obrázkového dialogu u lodi až po druhou vlnu | Celá aréna ve vesnici, pravdivé hodnoty v odměně, souvislá tabule, správná posloupnost znělky a hlasu |
| Návrat do města po odhalení obchodu a dílny, rozvinuté město a co-op | Jedna podoba každé budovy, samostatné klikací plochy, správný návrat ke dveřím, dostupný les i cech |
| WebGL na 1280 × 720 a Canvas na 1024 × 768 | Vizuální kontrola skutečných snímků při první návštěvě, po návratu, při interakci a při vypnutí hlasu a skrytí slov podle `UI_PRE_READER_GATES.md` |
| První výhra, opakování, trénink a starší nebo rozdílné co-op výsledky | Ikony, částky, zvýraznění a hlas odpovídají vlastníkovi a selhání nahrávky dovolí pokračovat |
| Rychlá změna kola, přerušení při stahování klipu, přeskočení výsledku, mute a pauza | Jediná relevantní replika, žádný opožděný hlas v příští scéně, znělka jednou |
| Podmínky cechu a katakomb | Ověřit skutečně dostupnou zkoušku, první záchranu, posílení, měřené zrychlení a stav bez dostatečných dat |

Před testy ověřit vazbu na databázové migrace. Tato cesta pracuje s klientskou hrou a lokálními profily. Pro reprodukci použít oddělené testovací profily nebo stav v paměti a izolaci rodinného ukládání. Spustit cílené regresní testy, sestavení pilotního balíku a projít výsledný stav znovu nezávisle na implementátorovi. K přejímce přiložit umístění snímků, výsledky a případná zbývající omezení.

## Výsledek implementace a nezávislého review

Návrh dostal k implementaci GPT‑6.1 Sol s úrovní uvažování xhigh. Hlavní agent po něm prošel změny, reprodukoval skutečnou cestu od prvního obrázkového dialogu a odehrál úvod i první vlnu s odpověďmi na MathBoardu. Testovací prohlížeč měl oddělené ukládání. Tato část hry ani její ověření nevyžadovaly databázovou migraci.

| Kontrola | Pozorovaný výsledek |
|---|---|
| První návštěva města | Hrdina na x = 411, aréna od x = 492 do 788. Vlevo obchod a vpravo dílna jako malé neaktivní domy. Po odhalení se vzdálená podoba skryje. [První návštěva](../artifacts/playtest-mathoria-2026-11-27/overeni/02-prvni-navsteva-webgl.png) · [Po odhalení](../artifacts/mathoria-implementation/town-developed.png) |
| Tabule po předchozím dialogu | Devět dílů tvoří souvislý rám na WebGL i v Canvasu. Na ztlumeném tabletu se skrytými slovy zůstávají vidět vybraná vlna, tvor a akce s meči. Po kontrole snímků jsme zesílili kontrast čekajících řádků a značek. [WebGL](../artifacts/mathoria-implementation/webgl-arena-first.png) · [Tablet bez slov](../artifacts/playtest-mathoria-2026-11-27/overeni/14-tabule-beze-slov-tablet.png) |
| Odměna a další kolo | U lodi připsán jeden měďák. První bezchybná arénová vlna v kontrolním průchodu připsala dva měďáky, tři many a dvě jedničkové krystalové odměny. Ikona odpovídá obchodu, částka i v mobilním souhrnu odpovídá přírůstku. [Výhra na tabletu](../artifacts/playtest-mathoria-2026-11-27/overeni/12-vysledek-po-review-tablet.png) |
| Hlas v běžící hře | První návštěva přehrála obrázkový úvod, „První kolo!“ a oznámení zeleného slize. Po výhře skončila znělka, zazněla kombinace skutečných odměn a pochvala za procvičení. Po pokračování zaznělo druhé kolo a fialový démon. Všechny tyto události zaznamenal skutečný místní přehrávač. |
| Osobní výsledek | První čtyři samostatné odpovědi bez staršího měření vedou k pochvale za procvičení. Zrychlení vyžaduje platné měření. V kooperaci může konkrétní výzvu v katakombách doporučit jen karta hráče, kterému právě otevře dveře cech. Přepnutí karty znovu nepřipisuje kořist. [Trénink dítěte A](../artifacts/mathoria-implementation/coop-practice-owner-a.png) · [Odměna dítěte B](../artifacts/mathoria-implementation/coop-normal-owner-b.png) |

Při review jsme také přesunuli doporučení z místa, kde překrývalo procenta zrychlení při tréninku. Dotyk šipky při jediné dostupné vlně nyní nechá její hlášku doznít. Ve skutečném přehrávači jsme ověřili i rychlé vypnutí a zapnutí hlasu během vítězné znělky. Připravená věta zůstala zrušená, vizuální zvýraznění proběhlo a následující návštěva arény už zase mluvila.

**Zvuk.** Bylo vygenerováno a zapojeno 29 českých nahrávek hlasem Will. Celková délka činí 55,08 s a vykázaná spotřeba 302 ze schválených 1 508 kreditů. Každý místní WAV byl dekódován a ověřen podle kontrolního součtu v offline manifestu pilotu. Poslechové schválení české výslovnosti zůstává otevřené. [Technické měření](audio/mathoria-voice-checks.json)

**Testy.** Prošlo 67 cílených jednotkových testů, všech 5 scénářů Playwrightu a sestavení pilotu. Ze 43 testů balení a offline režimu prošlo 42. Zbývající kontrola hlásí tři pozadí arén Silverpondu navíc v pilotu. Stejný výsledek byl reprodukován i nad pracovní kopií před těmito úpravami. Celoprojektový TypeScript nadále hlásí 134 dřívějších chyb. Porovnání konkrétních diagnostik proti výchozí kopii neukázalo žádnou novou.

**Vizuální přejímka zůstává otevřená.** Na snímku po odhalení dílny zasahuje červený odznak do Zyxových brýlí. Nový návrh z ImageGen jej přesouvá nad fialovou střechu a nechává celé brýle viditelné. Čeká na schválení autorem. Po schválení má odznak ve hře dostat odpovídající pozici a na desktopu i tabletu musí následovat srovnání stejného stavu v Playwrightu. Každý viditelný rozdíl vůči schválené verzi drží přejímku otevřenou. [Snímek ze hry](../artifacts/mathoria-implementation/town-developed.png) · [Obrazový návrh opravy](design-drafts/playtest-mathoria-padani-voda/odznak-dilny-v1.png)
