# Lesní tábor ve hře

Schválená [verze V2](design-drafts/forest-camp-v2/PLAN.md) a její [průchod](design-drafts/forest-camp-v2/index.html) zůstávají uložené odděleně. Následující snímky pocházejí z běžící hry v Playwrightu.

| Stav | Návrh | WebGL, 1280 × 720 | Canvas, 1024 × 768 |
| --- | --- | --- | --- |
| Studené ohniště | [V2](design-drafts/forest-camp-v2/nahledy/01-prichod.webp) | [sólo](forest-camp/desktop-wake.webp) | [dvojice](forest-camp/tablet-wake.webp) |
| Po zapálení | [V2](design-drafts/forest-camp-v2/nahledy/02-ohen.webp) | [sólo](forest-camp/desktop-warm.webp) | [dvojice](forest-camp/tablet-warm.webp) |
| Stan | [V2](design-drafts/forest-camp-v2/nahledy/04-stan.webp) | [najetí](forest-camp/desktop-tent.webp), [stisk](forest-camp/desktop-press.webp), [opuštění](forest-camp/desktop-out.webp) | [najetí](forest-camp/tablet-tent.webp), [stisk](forest-camp/tablet-press.webp), [opuštění](forest-camp/tablet-out.webp) |
| Léčení | [sólo](design-drafts/forest-camp-v2/nahledy/05-leceni.webp), [dvojice](design-drafts/forest-camp-v2/nahledy/15-dva.webp) | [sólo](forest-camp/desktop-hearts.webp) | [dvojice](forest-camp/tablet-hearts.webp) |
| Plné životy | [V2](design-drafts/forest-camp-v2/nahledy/06-plno.webp) | [sólo](forest-camp/desktop-full.webp) | [dvojice](forest-camp/tablet-full.webp) |
| Měšec | [V2](design-drafts/forest-camp-v2/nahledy/07-truhla.webp) | [sólo](forest-camp/desktop-chest.webp) | [dvojice](forest-camp/tablet-chest.webp) |
| Návratová šipka | [V2](design-drafts/forest-camp-v2/nahledy/08-mesto.webp) | [sólo](forest-camp/desktop-town.webp) | [dvojice](forest-camp/tablet-town.webp) |
| Návrat z města | [V2](design-drafts/forest-camp-v2/nahledy/09-zpet.webp) | [sólo](forest-camp/desktop-back.webp) | [dvojice](forest-camp/tablet-back.webp) |
| Klid | [V2](design-drafts/forest-camp-v2/nahledy/03-tabor.webp) | [sólo](forest-camp/desktop-calm.webp) | [dvojice](forest-camp/tablet-calm.webp) |
| Pauza | [V2](design-drafts/forest-camp-v2/nahledy/22-pauza.webp) | [zvuk](forest-camp/desktop-pause.webp), [ztlumení](forest-camp/desktop-quiet.webp), [návrat](forest-camp/desktop-resume.webp) | [pauza](forest-camp/tablet-pause.webp), [ztlumení](forest-camp/tablet-quiet.webp), [návrat](forest-camp/tablet-resume.webp) |
| Zavřená truhla po porážce | [V2](design-drafts/forest-camp-v2/nahledy/18-nevybrana.webp) | [sólo](forest-camp/closed.webp) | [dvojice](forest-camp/closed-pair.webp) |
| Otevřená truhla po porážce | [V2](design-drafts/forest-camp-v2/nahledy/10-smrt.webp) | [sólo](forest-camp/defeat.webp) | [dvojice](forest-camp/defeat-pair.webp) |

V [první](forest-camp/comparison-a.webp), [druhé](forest-camp/comparison-b.webp) a [třetí](forest-camp/comparison-c.webp) části porovnání je vedle sebe zleva schválený obrázek, zachycená hra a průhledný překryv obou. U tabletu je pro překryv vynechaný pruh nad a pod herní plochou. Samostatné obrázky zachovávají celé okno.

Hra používá [zvolený vzhled postav a lišky](forest-camp/costume.webp), barevné označení hráčů, živé hodnoty peněženky, ukazatele zdraví a skutečné objekty Mathorie podle postupu dané postavy. Proto se tyto detaily, odznaky ve městě i okamžik animace plamene mohou lišit od ukázkového profilu ve V2. Horní portréty v ukazatelích zdraví zůstávají. Nad plamenem jsou jen kotlík, jiskry a pára.

## Co se ukládá

* Při příchodu vznikne rozehraná výprava u zhasnutého ohniště. Do zapálení reaguje pouze dřevo. Hráč po načtení uvidí stejnou mýtinu.
* Až úspěšný zápis při zapálení zpřístupní cesty, stan, truhlu a město. Hra si zapamatuje tehdejší životy každého hrdiny. Po přibližně 870 ms začne česká replika z ElevenLabs vybraná podle vedoucí postavy. Po odchodu se řeč ukončí. Při dalším načtení, návratu z města ani po porážce se neopakuje.
* Při chybě zápisu zůstane ohniště studené. [Kruhová šipka](forest-camp/retry.webp) opakuje uložení. [Režim omezeného pohybu](forest-camp/reduced.webp) ukazuje stejný výsledek bez pobíhání částic.
* Stan doplní scházející životy. Každý ukazatel roste podle skutečného rozdílu. Plně zdravý hrdina dostane jen srdce s fajfkou. Kotlík je kulisa. Truhla uloží otevřené víko a částku z dat do měšce výpravy.
* Klepnutí na dveře po zapálení otevře [obrázkovou pauzu](../src/ui/ForestCampPause.ts). Trojúhelník vrátí hru, reproduktor ztlumí zvuk nebo obnoví jednotlivé hlasitosti. Další klepnutí na dveře otevře úplnou nabídku včetně celé obrazovky, zvukového nastavení a odchodu do hlavního menu. Klávesa Escape mimo pauzu otevírá úplnou nabídku přímo.
* Domek vede do Mathorie. Hráč může nakupovat a využít běžné uzdravení ve městě. Šipka s ohništěm vede rovnou k ohni bez nákupu zásob nebo nového vstupného. Návrat zachová výbavu a uloží aktuální životy po návštěvě města pro příští pokus. Zavření hry ve městě zachová i šipku.
* Při přerušení za táborem se hráč objeví u ohně. Splněné úkoly zůstanou splněné. Porážka v háji, na druhém mostě nebo u strážce naopak obnoví strom, obě mezery druhého mostu, rituál i první fázi strážce. První most, zásoby, spotřeba run a lektvarů, učení a získané odměny zůstanou zachované.
* Ve dvojici vede výpravu hráč A. Při dokončení získá společný měšec právě jednou. Pokračování se načítá podle trvalé identity vedoucího hráče a partnera. Vlastní výprava, hra s jiným partnerem i vlastní odměny hráče B jsou oddělené.

## Technické poznámky

[JourneySystem](../src/systems/JourneySystem.ts) a [ForestCamp](../src/systems/ForestCamp.ts) čtou volitelná pole profilu `forestCamps` a `forestGuestRewards`. Starší `suspendedForestJourney` se při návratu převede jedním zápisem. Záznam o připsání odměny určuje výprava, příjemce, místnost, objekt a druh odměny. Číslo pokusu se do klíče nezapočítává. Bonus za první bezchybné vítězství tak lze získat i později, pokud ho hráč dosud nezískal. Složení soubojů, fáze a parametry rituálu dál pocházejí ze stávajících katalogů. Formát databáze se nemění.

[Scéna](../src/scenes/ForestCampScene.ts) používá pozice, pořadí vrstev a velikosti cílů ze [SceneBuilderu](../public/assets/data/scenes.json). [Definice místnosti](../public/assets/data/forest-rooms.json) určuje akce, hodnotu truhly a účinek stanu. [Postavy](../src/ui/ForestCampParty.ts) používají skutečné animace hry. [Osvětlení](../src/ui/ForestCampLight.ts) mezi dvěma polohami zdroje míchá příspěvky vypočtené z hloubky a normál. Viditelný plamen a kotlík mají vlastní malou animovanou oblast. Záře hub, pára, jiskry, odlesky a stíny postav se mění samostatně.

V sousední místnosti dostanou přednost obrázky tábora. Prohlížeč s podporou `createImageBitmap` dekóduje data před prvním kreslením. Standardní načítání Phaseru zůstává k dispozici při nepodporovaném formátu. WebGL při běžné rychlosti skládá jednotlivé vrstvy. Canvas a pomalé WebGL si pro stejnou geometrii uloží statické části scény a dva vzorky osvětlení do [mezipaměti](../src/ui/ForestCampCache.ts). Změna rozložení v editoru tyto vzorky zneplatní. Na Canvasu se barevná záře pro všechny skupiny hub přepočítá na společnou výslednou velikost jednou. Rozhoření, příchod šipek a hlas používají skutečnou délku snímku s horní mezí pro dlouhé přerušení. Vyhlazený čas Phaseru při velké zátěži podhodnocoval dobu od klepnutí. Pohyblivé efekty používají omezený počet znovu využívaných objektů.

Zdrojové podklady jsou v adresáři návrhu V2. [Příprava vrstev](../scripts/build-forest-camp.mjs) probíhá mimo herní smyčku. [Mix prostředí](../scripts/audio/build-camp-loop.mjs) spojuje les, oheň a probublávání kotlíku do jedné smyčky. Nahrávky [rytířky](../public/assets/audio/voice/cs/vo.camp.girl.mp3) a [rytíře](../public/assets/audio/voice/cs/vo.camp.boy.mp3) jsou stejné jako samostatné hlasové stopy schváleného návrhu.

## Jak rychle se tábor otevře

Měření z 22. prosince 2026 proběhlo v místním Chromu na Macu s čipem M2. Každý řádek shrnuje tři samostatné průchody od šipky v hlubokém lese, s připravenou cestou po souboji. Ve všech šesti pokusech bylo před koncem chůze připraveno všech 25 herních textur mýtiny. Obrázek šipky ve městě se počítá samostatně.

| Profil | Od odchodu z lesa k prvnímu snímku | Zhasnuto | Rozhoření | Rozsvíceno |
| --- | --- | --- | --- | --- |
| WebGL, jeden hráč, 1280 × 720 | 24–38 ms, medián 36 ms | 60 fps | 60 fps | 60 fps |
| Canvas, dva hráči, 1024 × 768, bez GPU, CPU zpomalený 4× | 103–116 ms, medián 105 ms | 55–59 fps | 60 fps | 60 fps |

Čas přechodu začíná událostí `shutdown` předchozí scény. Končí při prvním `requestAnimationFrame` následujícím po `postrender` tábora. Délka snímku se počítá z událostí `postrender` hry. Průměrná frekvence je zaokrouhlená na celé snímky. Prostřední interval trvá 1,2 s od stisku ohniště. Závěrečný zahrnuje i českou repliku. Zpomalení CPU nastavuje Chrome. Hodnoty nezahrnují start celé hry ani stahování na pomalé síti.

| Profil | 95. percentil délky snímku před zapálením | Při zapálení | Po zapálení | Nejdelší jednotlivý snímek |
| --- | --- | --- | --- | --- |
| WebGL | 19–20 ms | 20–29 ms | 31–34 ms | 51 ms |
| Canvas | 23–30 ms | 20–21 ms | 19 ms | 70 ms |

Pro orientaci, v jednom z prvních měření rozpracované scény ve stejném zpomaleném profilu čekal hráč na první obraz 1,25 s. Během chůze se připravilo pouze 13 z 25 textur. V rozsvíceném táboře se tehdy prohlížeč dostal na 7,7 volání `requestAnimationFrame` za sekundu. Tehdejší počítadlo měřilo volání prohlížeče, takže tento údaj nelze přímo srovnávat s počítadlem vykreslených snímků v tabulce.

Při vynucené softwarové emulaci WebGL přes SwiftShader dosáhl rozsvícený tábor přibližně 31 fps na volném počítači a 9 fps při vysokém souběžném zatížení. Hlas začal v obou případech 0,84–0,85 s po stisku. Chrome na zkoušeném stroji při vypnutém GPU běžně zvolí Canvas. Pokud na některém zařízení zůstává WebGL emulované na procesoru, lze použít existující přepínač `?renderer=canvas`.

Během pobytu v táboře se v malých dávkách připraví okolní les i město. Při cestě domů zůstane tábor animovaný do dokončení přípravy. Delší načítání po 260 ms ukáže obvyklý ukazatel postupu s možností opakovat chybný přenos. Při samostatné kontrole s novým profilem se město ukázalo 294 ms od stisku včetně 75 ms držení tlačítka. Ze samotné výměny scén připadlo na první snímek města 56 ms. Integrační test zadržuje obrázek pozadí města a ověřuje, že mezitím zůstává aktivní scéna tábora a návratová šipka ukazuje na správnou výpravu. Zvlášť jsem ověřil i jednorázovou chybu HTTP 503 při načítání tohoto obrázku, stisk opakování a úspěšnou cestu v obou směrech.

## Jak scénu ověřit

1. Vstoupit z hlubokého lesa. Vypnout zvuk a zakrýt veškerá slova. Zpočátku je jediný herní cíl dřevo. Po krátké chvíli ukáže ruka na ohniště. Před zapálením ověřit nečinný stan, truhlu, terén i okraje obrazovky. Po zapálení musí být vidět jediný plamen a světlo v okolí, pak obě cesty a domek.
2. Vyzkoušet úchop, opuštění a opakovaný stisk stanu. Na tabletu stačí jeden dotyk. Zkontrolovat, že srdce míří ke správnému ukazateli a při plném zdraví se ukáže fajfka. V pauze vyzkoušet zvuk, přehrání a návrat přes dveře. Rychlé stisknutí a puštění Escape mezi snímky musí být zachyceno jednou.
3. Zajít pro měšec, odejít do města, načíst profil a vrátit se šipkou i bez peněz na další výpravu. Zkontrolovat novou výbavu a stav životů. V hráčově peněžence se částka z měšce objeví až po vítězství na konci výpravy.
4. S otevřenou i zavřenou truhlou prohrát za táborem. Na druhý pokus se musí vrátit překážky a souboje, zapálený oheň zůstává. Zopakovat s partnerem. Ověřit i návrat po pouhém zavření hry bez porážky.
5. [Testy ukládání](../src/systems/__tests__/ForestTownReturn.test.ts) pokrývají staré profily, změnu partnera, chybu zápisu a opakované požadavky. [Průchod hrou](../e2e/coop/forest-camp.spec.ts) používá izolované profily a skutečné scény. Pro opakovatelnost připraví vstupní stav lesa, řídí výsledky bitev na úrovni bojového stavu a po každém úseku porovná záznamy obou hráčů. Pro ověření nápovědy bez čtení platí [kontrolní seznam](UI_PRE_READER_GATES.md). Pozorování dětí a fyzický test na pomalém tabletu zůstávají otevřené.

```sh
npx tsc --noEmit
npx vitest run --dir src --maxWorkers=2
node --test scripts/__tests__/scene-assets.test.mjs scripts/__tests__/pilot-content.test.mjs scripts/__tests__/offline-build.test.mjs scripts/__tests__/offline-worker.test.mjs
npx playwright test --config e2e/coop/playwright.config.ts forest-camp.spec.ts forest-guardian.spec.ts
LMA_CAMP_BENCH=1 LMA_CAMP_BROWSER=chrome npx playwright test --config e2e/coop/playwright.config.ts forest-camp.spec.ts -g "camp timing" --repeat-each=3 --trace off
npm run build:pilot
```

Dne 22. prosince 2026 prošla typová kontrola, 1 492 testů hry, 54 kontrol souborů a offline režimu, devět průchodů lesem v Chromu a šest běhů měření. Ve výsledném pilotním sestavení jsem na místním serveru vyzkoušel i načtení připraveného profilu přes nabídku, zapálení, stan, víko truhly, návštěvu města a nové načtení v obou režimech vykreslování. Testovací profily měly vypnuté síťové ukládání. Po návratu a obnovení zůstalo 20 životů, 45 měďáků v peněžence a 40 v měšci. Původní stav byl 7 životů, 45 měďáků a prázdný měšec.

Pilotní sestavení obsahuje všech 26 obrazových a devět zvukových souborů tábora i v seznamu pro offline hraní. Mají dohromady 2 980 030 bajtů. Dodávané soubory se používají přímo. Pro běžné sestavení není potřeba znovu generovat grafiku ani řeč.
