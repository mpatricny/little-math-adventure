# Silverpond · Pět proudů pod molem

**Průzkum hry a návrh k rozhodnutí, 16. 12. 2026.** Návrh nemění herní data ani uložené profily.

**Pět tvorů dovede dítě pod hladinu. Dva další mu pomáhají v zatopeném městě. Osmý se vrátí domů po záchraně jezera.** Liška dál cestuje s hráčem. Vodní tvorové oživují místa, kam patří.

## Co funguje dnes

| Záběr z místní hry | Co jsem ověřil |
| --- | --- |
| [Krunýřek po první vlně](design-drafts/silverpond-ritual-audit-v1/first-rescued.jpg) | Vítězná obrazovka ukáže záchranu. Hra si uloží druh. V obou dílnách chybí další krok. |
| [Pythie po výrobě prizmy](design-drafts/silverpond-ritual-audit-v1/lake-back.jpg) | I s osmi známými druhy nabízí jen lektvar za 5 měďáků, nejvýš jeden v batohu. Nákup snížil zůstatek z 37 na 32. Ve dvou funguje výměna hráče. Kniha, lekce, vodní mapa i portál chybějí. |
| [Úspěch v kovárně](design-drafts/silverpond-ritual-audit-v1/lake-cut.jpg) | Na místě brusírny běží šest původních operací. Z hodnot 14 a 18 vznikla po odečtení 20 prizma 12. Zásoba many klesla z 12 na 9. Samotné číslo ji k tvorovi neváže. |
| [Ponor ve dvou](design-drafts/silverpond-ritual-audit-v1/duo-town2.jpg) | Po třetí místní aréně dává víla šupinu. U staršího profilu ji město doplnilo prvnímu hráči, u druhého ještě chyběla. Vstup na Mělčinu byl otevřený bez rituálů. |

[Skutečné dveře města](../src/scenes/SilverpondTownMockScene.ts#L41) používají názvy scén s příponou `MockScene` kvůli kompatibilitě. Novou větev pouštějí [brusírna](../src/scenes/CrystalForgeScene.ts#L115) a [Pythie](../src/scenes/PythiaWorkshopScene.ts#L46) jen pro přesný název scény z Mathorie. I po změně této podmínky by [kniha z brusírny](../src/ui/forge/ForgeView.ts#L89) a [cesta zpátky](../src/scenes/PythiaWorkshopScene.ts#L93) vedly do jiného kraje. [Katalog rituálů](../src/systems/puzzles/RitualNetwork.ts#L34) navíc počítá se sedmi domovy před lesem.

## Co má dítě zažít

Po záchraně Krunýřka se v Pythiině knize objeví jeho portrét a obrázek stojícího mlýna. V první vlně dostane dítě na úrovni C1 dílek **2**, ve druhé **3**. U mlýna se rozsvítí symbol brusírny. Dítě složí geodu s cílem **5**. Hotový krystal obrátí knihu přímo na Krunýřkovu stránku. Odraz mlýna v kotlíku se rozvlní a vyplní obraz. Dítě vstoupí do vzdálené zátoky mezi další krunýřníky.

Po první pavučině přiteče do kresby na kamenech voda. Po druhé se světlo vyšplhá po lopatkách. Třetí roztočí celé kolo a ze středu vyroste světelný sloup. Kamera se vrátí k mapě a dítě uvidí, jak od mlýna vyrazí modrý proud. Při další návštěvě přístavu je proud vidět i pod skutečným molem. **Dítě může podle změny ve světě poznat, co právě dokázalo.**

### Kdo rozsvítí kterou část jezera

Kniha reaguje hned na první záchranu. „Brus“ uvádí první okamžik s dostatkem materiálu při navrženém pořadí výroby. I/2 znamená první místní arénu a druhou vlnu. Jména domovů a účinky jsou návrh. Setkání vycházejí z [produkčních soubojů](../public/assets/data/encounters.json), [tvorů](../public/assets/data/pets.json) a [místností](../public/assets/data/underwater-rooms.json).

| Tvor | První záchrana ve hře | Navržený brus | Domov a trvalý výsledek |
| --- | --- | --- | --- |
| Krunýřek | I/1 | I/2 | **Mlýnská zátoka**. Roztočí se kolo a první proud dorazí pod molo. |
| Mloček | I/2 | I/5 | **Zatopené lázně**. Pod oblouky v ruinách se jedno po druhém rozsvítí okna. |
| Ploutvička | I/3 | II/2 | **Stříbrné mělčiny**. Hejno se vrátí do rákosí a pluje po novém proudu. |
| Bublinka | I/5 | II/5 | **Račí stavidlo**. Otevře se hradítko a u nábřeží začnou stoupat bubliny. |
| Perlička | III/1 | III/5 | **Perlové ostrovy**. Medúzky rozsvítí poslední úsek cesty k přístavu. |
| Pancéřový koník | Zatopený kanál | Po záchraně | **Korálová stáj**. V bezpečně dokončené větvi přibude rychlý návrat ke zvonici. |
| Runová loděnka | Komora proudů nebo Světélkující jeskyně | Po záchraně | **Spirálový útes**. U křižovatek ukáže jemným světlem cestu k dostupným nevybraným truhlám. |
| Hloubek | Strážce v Srdci jezera | Po instalaci krystalu u Zyxe | **Tichá hlubina**. U mola se objeví osvobozený strážce a sveze dítě do již navštíveného Srdce jezera. |

První aréna představí čtyři druhy, druhá žádný a třetí jeden. Proto bych rozložil výrobu **2 + 2 + 1**. Po každé aréně může dítě zvládnout připravené návštěvy najednou. Žádné povinné přerušení mezi vlnami. Zdroj materiálu ukáže obrázek příští vlny, chybějící manu pavučina a připravený rituál pohyb hladiny.

**Pro nové profily po ověření tempa** bych spojil šupinu od víly a pět probuzených břehů. Šupina umožní dýchat, proudy se pod schody stočí do bezpečného sestupu na Mělčinu. Poslední proud může přijít od kteréhokoli z pěti tvorů. Poklepání na nedokončený sestup ukáže chybějící místo v knize. Dítě, kterému chybí šupina, uvidí vílu u vodní arény.

**Pod hladinou** bych u Zatopené zvonice nabídl odraz Pythie s přístupem k brusírně a portálu. Po návštěvě se dvojice vrátí ke stejné zvonici. Oba hlubinné rituály jsou dobrovolné. Dvě původní pečetě otevírají Bránu hlubin, požehnání z jeskyně zůstává. Záchrana Strážce a cesta s velkým krystalem k Zyxovi mají přednost před Hloubkovým epilogem. Instalace dál odemyká další město.

## Jak navázat na první akt

- **Pythie.** Zachovat siluetu místnosti, vysoké okno, kotlík a lektvar za 5 měďáků. Na levém pultu otevřená kniha, v ní vodní tvorové a kaligrafické pavučiny za +1 manu. U hladiny mapa a vstup. Z nedostatku many nabídnout přímo cvičení a po něm vrátit stejnou stránku. Cechovní pramen při zkoušce ponechat. O jeho případném nahrazení rozhodnout podle toho, jestli si děti zvyknou doplňovat manu v knize.
- **Brusírna.** Městský nápis změnit na „Brusírna“. Za oknem jezero a vodní kolo, na stole známé Srdce geody. Klepnutí na tvora z knihy vybere jeho brus. Za dokončení jednou +4 many. Krystal nese kraj a druh a po rituálu zůstane. Stejná hodnota u dvou tvorů nestačí k záměně.
- **Mapa.** Přístav na předním břehu, mlýn daleko proti proudu, lázně za skalami, ostrovy na horizontu. Odlesk pod hladinou postupně odkryje spodní část mapy. Tvor se pohne přímo v krajině. Po aktivaci každý proud sleduje koryto a zůstane vidět. Poloha přístavu bude použitelná i na budoucí mapě krajů.
- **Rituál.** Zachovat tři kola na dítě, ve dvojici střídání A–B–A–B–A–B a přesun aktivního portrétu k obrazci. Počítání do 10 klepnutím, nad 10 zápisem. Všech šest tahů přidává světlo do stejného ornamentu. Stejný vrchol v obou režimech. Teprve poslední správná odpověď spustí sloup a jednou strhne 4 many vedoucímu hráči. Spoluhráči se připíše probuzení jen u známého druhu. Pro pět míst je to 15 pavučin na dítě, tedy 30 tahů ve dvou.
- **Výroba scén.** Dvě stavebnice pro břeh a hlubinu. Vlastní dominanta, hejno, trasa proudů a světlo pro každý domov. Samostatné vrstvy prostředí, hloubka, normály, odrazy a křivky v kódu. Použít stávající [ornament a sloup](../src/ui/pythia/RitualRoom.ts), původní podobu tvorů a pohyb hlavního tvora. Před výrobou schválit složený záběr z reálné hry. [Výtvarná pravidla](ASSET_CREATION.md) a [kontrola beze slov](UI_PRE_READER_GATES.md) platí i tady.

## Materiál a staré batohy

Za 15 prvních výher a dokončení tří arén je dnes ve výchozích odměnách hodnota **33–39**, s každou vlnou bez chyby **48–54**. V modelu potřebuje pět domovů na A1 celkem 25, na C1 38, na D2 63 a na H4 128. Čísla porovnávají hodnotu materiálu, nikoli zaměnitelnost dnešních předmětů. Samotný převod původních odměn by dítěti na vyšší úrovni nezaručil dokončení.

1. Patnáct základních odměn nahradit osobními dílky podle [učiva brusírny](../src/data/geodes.json). Například C1 dostane v první aréně 2, 3, 2, 2 a 3. Základ přesně pokryje všech pět brusů. Bonusy za první bezchybnost a za celou arénu zůstanou navíc. Uvnitř břehu lze dílky libovolně slučovat a dělit podle učiva.
2. Pro koníka, loděnku a Hloubka přidělit vždy celou sadu při první záchraně druhu. Uchovat ji zvlášť od pěti břehů. [Dnešní boj](../src/scenes/BattleScene.ts#L5290) eviduje všechny tvory, ale běžné nálezy počítá podle prvního protivníka. Koník i loděnka jsou při prvním setkání druzí. Hlubinná varianta se počítá ke stejnému druhu.
3. Povinné dílky nesmějí vypadnout ze zaplněného batohu. Při změně učiva přepočítat nárok z prvních výher, odečíst hodnoty již hotových receptů na novém stupni a dorovnat jen chybějící rozdíl. Hotovému krystalu ponechat vyryté číslo. Opětovné otevření nepřidá manu ani další odměnu.
4. Původní neoznačené zásoby zachovat. Ve vedlejší zásuvce může hráč dobrovolně rozebrat vlastní volný úlomek nebo prizmu na dílky stejné souhrnné hodnoty. Potvrdit konkrétní kus a výsledek, převod provést jen jednou. Vynechat chráněné předměty, Mathorii i příběhový krystal. Staré přivázání dokládá objev. Samotný předmět neudělí hotový rituál.

### Kolik úprav dílků stojí jeden brus

Pro první brus u každého druhu bych nabídl zadání, které lze se získanými dílky připravit **nejvýš třemi spojeními či rozděleními**. Žádné omezení tahů pro dítě. Pavučina ani samotné dopočítání geody se do tohoto čísla nepočítá.

Při uvedeném pořadí potřebovalo v prvním modelu 381 z 2 452 kombinací zadání, tvora a učiva čtyři až pět úprav. Největší rozdíl je u Ploutvičky na H1–H4. S výhrami 9 a 16 vyhovuje jen jedno z 18 zadání. Když druhá vlna vydá šestnáctku jako **13 a 3**, vyhoví jich 17. Součet výher se nemění. Po této úpravě má všech 160 dvojic druhu a modulu na břehu alespoň dvě vhodná zadání. U A1 jsou to jen dvě zrcadlové geody. Jejich opakování je potřeba při hraní s dětmi sledovat.

Při volném pořadí výroby vybírat ze skutečných dílků v batohu. Kontrolovat i využitelnou část větší zásoby. Pokud žádné krátké řešení nevyjde, nabídnout běžné řešitelné zadání a názornou pomoc s přípravou. Kritérium tří úprav nikdy nesmí bránit vstupu.

## V jakém pořadí bych to stavěl

1. **Jeden hratelný návrat Krunýřka.** Zachovat názvy scén. Předat oběma dílnám kraj, lokální cíle návratu, katalog a výtvarné vrstvy. Přidat samostatný stav Silverpondu vedle [Mathorie](../src/systems/MathoriaProgress.ts), včetně rozpracovaného brusu a série podle účastníků. Oddělit [uložení dílků](../src/systems/forge/GeodeSystem.ts#L74) a [historii rituálů](../src/systems/puzzles/Pythia.ts#L37) podle kraje. Statické prvky obou dílen ukotvit v `scenes.json` přes `SceneBuilder`. Sdílet osobní učivo, [generátor](../src/systems/forge/geodes.js), [tahy](../src/systems/puzzles/NumberWebSession.ts) a [vyhodnocení](../src/systems/puzzles/Pythia.ts). Při pilotu zůstává ponor beze změny.
2. **Pět břehů.** Odvodit seznam z katalogu soubojů, rozšířit [kontrolu odměn](../src/systems/EncounterCatalog.ts#L656) a [přidělování dílků](../src/scenes/BattleScene.ts#L4981) o kraj. [Objevy na starších profilech](../src/systems/PetCatalog.ts) dopočítat z výsledků vln a skutečně dokončených arén i pro Silverpond. Ověřit shodu druhu, domova, receptu, odměn a dostupnosti před vstupem. Zobrazit postup na mapě, v přístavu i u [cechovního úkolu](../src/systems/SilverpondQuestProgress.ts). Zkusit, kolik dětí po první aréně samo najde mlýn a kolik rituálů jim zbude po záchraně víly. Pokud se všech pět hromadí až na konci, nejprve upravit vedení mezi arénami.
3. **Bezpečný vstup.** Před zapnutím nové podmínky sjednotit [město a obnovení hry](../src/systems/SilverpondProgressSystem.ts), [pravidlo ponoru](../src/systems/UnderwaterProgressSystem.ts) a [samotný vstup](../src/scenes/UnderwaterRoomScene.ts#L126). Ve dvou stačí jeden profil splňující vše, včetně hráče B. Nesčítat dva neúplné seznamy ani přenášet odemčení do sóla hosta. U starých profilů před automatickým doplněním šupiny zaznamenat původní přístup podle verze uložení, získané šupiny, již dostupné odměny za arénu 6 či doloženého ponoru. Zachovat přístup i rozehranou pozici bez fiktivních výher.
4. **Dva průvodci a epilog.** Přidat zvonici a návrat Hloubka. Prověřit obě pořadí pečetí, cestu kolem jeskyně, návrat na loď a [instalaci u Zyxe](../src/systems/DepthCrystalProgressSystem.ts). Aktualizovat [staré testy](../e2e/silverpond/silverpond.spec.ts#L348), které stále hledají šest společníků a zrušené přivázání. Ověřit plný batoh, opravu chyby, načtení po pátém tahu, obě pořadí profilů a jedinou platbu při opakovaném potvrzení.

## Co je doložené

V místní hře jsem použil oddělené zkušební profily, desktop 1280 × 720 s WebGL a dotykový tablet 1024 × 768 s Canvas. Nákup, výrobu a vstup do vody jsem prošel v prohlížeči. U první záchrany jsem po vstupu do boje přímo vyvolal vítěznou větev. Profil s osmi druhy měl objevy připravené před testem. Prošlo 141 cílených testů ve 12 souborech. Historickou sadu s přivazováním jsem nespouštěl.

[Reprodukovatelný model](design-drafts/silverpond-ritual-audit-v1/model.mjs) spustíš z kořene projektu příkazem `node --import tsx docs/design-drafts/silverpond-ritual-audit-v1/model.mjs`. Čte skutečné souboje i odměny. V 32 zkušebních profilech ověřil 2 896 zadání geod napříč moduly a hodnotami, rozložitelnost dílků a přesnost rozpočtu. U 192 sérií se třemi stupni zkušenosti, sólo i ve dvojici, zkontroloval 864 správných tahů, odmítnutí prázdného a duplicitního potvrzení a obnovení mezi koly. Jde o výpočet nad současnými pravidly. Délku hraní, čitelnost nových míst a přechody mezi úrovněmi během rozehrané série bude třeba ověřit v hratelné verzi.
