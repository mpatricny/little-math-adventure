# Číslokraj · Lesní tábor V2

[Spustit návrh](index.html#prichod) · [Přehled obrazovek](plan.html) · [Ukázka se zvukem](Lesni-tabor-v2.mp4) · [Druhý pokus](index.html#smrt) · [Světlo a vrstvy](index.html#svetlo)

**Stav k 22. prosinci 2026** · Samostatný návrh ke schválení. Změny jsou jen v adresáři návrhu. Vlastní hra, profily, server, databáze i nasazení zůstávají beze změny. Aplikace běží z místního souboru `index.html`. Pro přenos na jiné zařízení rozbal celou složku. Hraní a poslech fungují offline.

## Co má dítě zažít

1. **Příchod.** Ohniště je studené. Modré tóny, chladný měsíční svit a světélkující houby ponechají les čitelný. Před zapálením reaguje ve scéně pouze dřevo. Ruka po krátké chvíli ukáže jedno klepnutí. Dítě může ťuknout ihned.
2. **Zapálení.** První úspěšný zápis z dřeva udělá aktivní bod návratu. Křesnutí, oranžová záře, reakce stanu a zpřístupnění cest tvoří jeden sled. V prostoru nad plamenem jsou jen kotlík, jiskry a pára. Přidaný portrét, oblouk i značka ohně z dřívější ukázky jsou pryč. Portréty zůstávají v přehledu zdraví.
3. **Replika.** Celá věta přijde až po prvním zapálení. „Podívej, Liško! Tady se utáboříme. Příště budeme začínat odtud.“ Ovládání se během ní nezamkne. Při odchodu řeč ukončit, při návratu neopakovat. Při ztlumení zůstává stejné obrazové chování. V běžném stavu bez nápisů, titulku nebo potvrzovacího okna.
4. **Stan A.** Po zapálení občas jemně prosvitne šev a lůžko. Při přejetí myší světlo zesílí. Po opuštění se vrátí do klidu. Plátno a otvor tvoří jeden cíl i na dotyku. Jedno klepnutí spustí příchod k lůžku a doplní scházející zdraví. Růst obou ukazatelů v kooperaci počítat samostatně. Při plném zdraví jen krátké srdce s fajfkou. Žádné automatické léčení při zapálení.
5. **Kotlík.** Jemně se zhoupne. Pára a bublání následují až po zahřátí. Nemá vlastní dotykovou plochu, ikonu, příslib odměny ani akci.
6. **Truhla.** Odlesk zámku, příchod k truhle, víko, mince a měšec s +40. Víko zůstane otevřené. Hráč si může nevybranou odměnu vyzvednout i po pozdějším návratu. Peněženka se změní až při vyúčtování výpravy.
7. **Město.** Domek vede přímo do Mathorie. Šipka s ohněm ve městě vede přímo zpět k zapálenému ohni. Zachovat nákupy, vybavení i oba hráče. Během stejné výpravy nezkoušet vstupné, nevyžadovat 50 měďáků, neotvírat bránu ani novou výpravu. Značka nad městskou šipkou rozlišuje cíl.
8. **Smrt za táborem.** Okamžitý návrat k hořícímu ohni a krátký hudební motiv. Hráč znovu porazí strom, doplní dva kameny, projde rituálem a porazí všechny fáze strážce. Odměnu dostane jen tam, kde ji dosud nezískal.

## Co je v návrhu a co zbývá napojit

| Dnešní místo ve hře | Úprava po schválení |
| --- | --- |
| `src/scenes/ForestCampScene.ts` a `public/assets/data/forest-rooms.json` | Oddělit zapálení od návštěvy a léčení. Objekt `tent_rest` dnes nese příznak uložení i odkaz na `campfire`. Dát zapálení vlastní objekt. Zrušit původní modal odpočinku a text po opakovaném dotyku. Nahradit výpočet výpisu z maxima skutečnou změnou ukazatele. Léčení ze 7 na 20 znamená 13 životů. |
| Ovládání tábora | Stavové ovládání cílů. Před zapálením blokovat pohyb, cesty i interakce se stanem a truhlou. Odlišit klepnutí na objekt od chůze. Projít kolem ohniště. Rychlý dvojdotyk nikdy nespustí dvě platby nebo dvě cesty. |
| `JourneySystem.ts` | Rozšířit `createRoomSavePoint` a `resumeFromRoomSavePoint`. Vedle místnosti a životů udržet trvale uložený stav výpravy. Rozlišení návratu ze smrti, obnovení hry a návratu z města je součástí jednoho rozhraní. |
| `TownScene.ts`, `ForestAdventureStartScene.ts` | Sdílet ověření rozehrané výpravy se současným `pauseRoomJourneyAtWaypoint` a `resumeRoomJourneyFromTown`. Dosavadní návrat spotřebuje `suspendedForestJourney`. Aktivní bod musí přežít libovolný počet cest a opětovné spuštění hry. Bez výpravy ponechat dnešní městskou šipku. |
| `BattleScene.ts` | Jen v rámci dotčené lesní výpravy vést skutečnou porážku k táboru. Vynechat starou cestu přes `ForestMapScene`. V sólu i kooperaci zachytit všechna místa vydávající odměnu včetně přímých volání `ProgressionSystem.awardBattleCoin`, odměn za první výhru a bezchybný výkon. Zachovat sestavy přes `EncounterCatalog`. |
| `ForestRiddleScene.ts` a `GuardianLairMockScene.ts` | Obnovit pokus včetně vygenerovaných úloh. Podchytit přímé připsání many a bonusy rituálu. Zachovat pravidla řešení a prohry. Hrací náhled zkracuje souboje i rituál autorskými tlačítky pod scénou. |

## Oddělení uloženého místa, pokusu a odměn

**Výprava** dostane identitu sdílenou po celou dobu cesty. Uloží družinu, stav před táborem, návštěvu, úspěšně zapálený oheň, výchozí životy každého hrdiny, stav pobytu ve městě, měšec a seznam vybraných odměn. Samostatně uchová **aktuální pokus** od tábora dál. Ten se při skutečné smrti obnoví.

| Událost | Výsledek |
| --- | --- |
| Zavření před zapálením | Dosažená místnost zůstane tmavá. Ještě nevyhlašovat aktivní bod návratu. |
| První zapálení | Ověřit, že zápis uspěl. Teprve pak potvrdit návrat, ozářit scénu a pustit hlas. Chybný zápis ponechá dřevo studené a ukáže opakování. |
| Stan | Zapsat aktualizované zdraví obou hráčů do bodu návratu. |
| Přerušení bez porážky | Vrátit se k ohni se stavem téže výpravy. Zachovat hotové úkoly aktuálního pokusu i inventář. Během návštěvy města obnovit město s návratovou šipkou. |
| Porážka před ohněm | Ponechat původní pravidla začátku lesa. |
| Porážka za ohněm | Založit nový pokus stejné výpravy. Obnovit životy z tábora pro každou postavu v mezích jejího aktuálního maxima. Zachovat spotřebu lektvarů a run, odměny, výbavu a učení. Odstranit rozběhnutou bitvu, nepřátele vrátit v původní síle. |
| Dokončení | Vyplatit zbývající měšec právě jednou a uzavřít výpravu v jediném zápisu. V městské šipce odstranit cíl staré výpravy. |

**Při smrti se čistí jen úsek za ohněm.** Zrušit porážku stromu `ancient_grove/treant_1`, dokončení `ancient_bridge/bridge_riddle` i uloženou instanci `ancient_bridge:bridge`. Nový most opět ukáže pět čísel a dvě mezery na indexech 1 a 5. Předchozí most před táborem zůstane vyřešený. V doupěti zrušit `puzzle_offering`, `guardian_lair:offering`, odhaleného bosse, současnou fázi a dočasné účinky. Fáze strážce načíst z `encounters.json`. Aktuálně jde o Probuzení, Zuřivost a Poslední vzdor.

**Každé vydání odměny má samostatný klíč.** Ve hře navrhuji spojit identitu výpravy, stabilní místnost a objekt, druh odměny a příjemce (družina, A nebo B). Číslo pokusu do klíče nepatří. Změnu peněženky či měšce a potvrzení vydání zapsat společně. Znovu vyvolaný stejný výsledek má obnovit průchod a ponechat zůstatky. Nevybraný bonus za první bezchybný boj může hráč získat později, pokud mu na něj podle dnešních pravidel vznikne nárok.

* Truhla dává dle dat 40 měďáků jednou do společného měšce. V ukázce se vyúčtuje hráči A na konci.
* Strom v ukázce dává 30 měďáků jako pevný příklad. Ve hře zůstane dosavadní výpočet. Po smrti bude souboj povinný i bez další platby.
* Most přidá 3 body many pouze při prvním úspěšném řešení. Smrt při druhé mezeře před dokončením ponechá první odměnu dostupnou.
* U oltáře navrhuji při prvním úspěchu jednou přiznat léčení 20 % a doplnění prázdného lektvaru podle `forest-puzzles.json`. Oslabení útoku strážce o 1 náleží jednotlivému souboji. Po novém rituálu ho v novém pokusu lze znovu aktivovat, nesčítá se. Skutečné bojové hodnoty ukázka nepočítá.
* Starší profil s prokazatelně otevřenou truhlou nebo dokončeným úsekem zachová vybrané odměny. Starou odloženou výpravu v táboře převést na zapálenou bez opakované řeči. Nevyvozovat vyzvednutí volitelných odměn jen z návštěvy místnosti. Před změnou ukládání ověřit čtení starých verzí včetně obou hráčů. 

## Grafika a výkon

* Vstupem byla skutečná mýtina ze hry a zpracované návrhy první verze. [Projekt v Google Flow](https://flow.google.com/project/7b277e24-c402-4bbf-8559-8fb0d98de2e1) obsahuje osm výstupů modelu Nano Banana 3. Ve složce `zdroje` jsou původní obrazy v rozlišení 2720 × 1530. [Základ](zdroje/tabor.jpg), [čistá mýtina](zdroje/mytina.jpg), [dálka](zdroje/dalka.jpg), [odražené světlo](zdroje/odrazy.jpg), [plochy](zdroje/masky.jpg), [předměty](zdroje/predmety.jpg), [hloubka](zdroje/hloubka.jpg) a [normály](zdroje/normaly.jpg).
* [Pracovní hloubka](vrstvy/hloubka.png) a [normály](vrstvy/normaly.png) mají 1920 × 1080. Bílá znamená blíž ke kameře. Normály používají konvenci OpenGL, kladné směry míří doprava, nahoru a k divákovi. Obě mapy jsou odhady malby. Před nasazením zkontrolovat především hrany kamenů, látky, řetězu a kotlíku. Hranu truhly, hrdiny a lišku řešit odděleně od hloubky lesa.
* Jedenáct vrstev v `vrstvy.json` odděluje vzdálený les, kmeny, zem, okraj, houby, rytiny, stan, rohož, kameny, stojan a kotlík. [Světelná studie](index.html#svetlo) ve WebGL počítá normály, dosah světla podle hloubky, zastínění, odlesky a pohyb zdroje. Přetažením lze změnit pozici světla. V režimu bez WebGL funguje změna intenzity a prohlížení map.
* V samotném průchodu se používá zrychlené skládání vrstev. Stejný shader předem vykreslí studený podklad a dvě různé polohy a intenzity světla. Výkon ohně se dynamicky mění. Lokální animace o rozměru 188 × 192 obsahuje 80 vzorků plamene a kotlíku. Jiskry, pára, houby, dotyková odezva, třpyt a postavy se kreslí za běhu. Změny na plátně stanu mají samostatnou světelnou vrstvu. Při zátěži ubude jemných částic a pracovní rozlišení může klesnout na 960 × 540. Dotykové plochy jsou stejné. Volba omezeného pohybu je nezávislá na výkonu.
* Start už nečeká na celý les ani na překlad shaderu. Kostra stránky má přibližně 110 kB. Obrázky a zvuky se načítají samostatně. Úplná data prostorové studie se otevřou až na vyžádání. U pomalejšího stroje pomohlo hlavně odstranění rozostření celé postavy v každém snímku. Tvar měkkého stínu se nyní odvozuje ze zmenšené siluety.
* Ve hře zachovat uspořádání přes `scenes.json`, `assets.json`, `textures.json` a `SceneBuilder`. Pozice a hloubky odečíst z vlastních prvků v editoru, nástupy jen z jedné sady zón s vlastními souřadnicemi. Neměnit poměr stran malby, herních postav, šipek ani panelů. Pro šablony použít `bindClick`, samostatným kontejnerům nastavit velikost a standardní interaktivitu. Rozsah dotyku držet při animaci stabilní. Při opuštění místnosti zrušit časovače, zvuky a vstupy. Textury, které výprava potřebuje, připravit ještě před přechodem z hlubokého lesa.

## Zvuk

| Vrstva | Výsledný návrh |
| --- | --- |
| [Rytířka](nahledy/prichod-rytirka.mp3) a [rytíř](nahledy/prichod-rytir.mp3) | ElevenLabs, česká řeč, `eleven_multilingual_v2`, Jessica a Liam. Zvolen pomalejší druhý záznam každého hlasu. Ve dvojici mluví první postava. |
| [Zážeh](zvuk/zapaleni.mp3) a [oheň](zvuk/ohen.mp3) | Křesnutí, vzduch, praskání dřeva. Hlas má před první slabikou přibližně 0,87 s na rozhoření. Nativní přehrávač spustí obě stopy na stejné gesto. |
| [Les](zvuk/les.mp3), [kotlík](zvuk/bublani.mp3) a [hudba](zvuk/hudba.mp3) | Tichá noc, oheň, jemné probublávání a vlastní motiv hry `m07_rest`. Při řeči pozadí ztišit. |
| [Stan](zvuk/spani.mp3), [truhla](zvuk/truhla.mp3), [návrat](zvuk/navrat.mp3) | Látka a jemné struny, zámek s víkem a mincemi, krátký dvoutónový motiv při návratu. |

Původní záznamy ElevenLabs a jejich kontrolní součty jsou ve složce `zdroje/elevenlabs`. [Přehled výroby zvuku](zvuk/stopy.json) eviduje i jednotlivé zdroje mixu. Součet nahlášené spotřeby včetně alternativních generování činí 821 kreditů. Návrh neodesílá žádné požadavky na generování při přehrávání. Obrazová ukázka má 750 snímků při 30 snímcích za sekundu, zvuk AAC stereo a délku 25 sekund. Používá stejnou českou repliku a ruchy, s ručně připraveným stereo mixem.

## Kontrola návrhu a výkonu

Pro místní HTML a izolovaný model se nepoužívá databáze. Kontrola nemá závislost na neprovedených migracích. Soubory `pravidla.mjs` a `pravidla.test.mjs` jsou model návrhu. Vlastní bojový systém a systém ukládání se budou testovat znovu po zapojení do hry.

**Výkon v Chromu.** Tři starty pro každý řádek, okno 1440 × 900, čistý kontext bez sítě. Časy jsou mediány v milisekundách. První obraz se měří od navigace k prvnímu animačnímu kroku s připravenou scénou. Odezva měří úsek od stisku do animačního kroku po prvním překreslení. Frekvence počítá nakreslené snímky v prvních přibližně 2,35 s po zapálení. Jde o místní simulaci zátěže. Z těchto čísel nelze vyvozovat stejnou rychlost na konkrétním tabletu.

| Podmínky | První obraz | Reakce na stisk | Snímků za sekundu | Pracovní rozlišení |
| --- | ---: | ---: | ---: | ---: |
| Výchozí | 97 ms | 48 ms | 60,6 | 1280 × 720 |
| Čtyřikrát zpomalený procesor | 282 ms | 61 ms | 60,4 | 1280 × 720 |
| Stejné zpomalení, vypnutá grafická akcelerace | 342 ms | 123 ms | 23,6 | 960 × 540 |

Před úpravou se při stejném zpomalení se zapnutou akcelerací zobrazil první obraz za 3 653 a 5 039 ms. Po úpravě za 264, 282 a 342 ms. Ve třech nejnáročnějších bězích se frekvence pohybovala mezi 21,5 a 23,8 snímku za sekundu. To je zbývající výkonnostní omezení. [Jednotlivá měření](mereni.json)

**Ověřeno na prototypu.** Všech 21 testů pravidel prošlo. Místní automatizace prošla celý návrat na počítači 1440 × 900 a v dotykových profilech 1024 × 768 a 820 × 1180. U druhého profilu byla vypnutá studie ve WebGL. Kontroly zahrnuly i okamžité přepnutí do kooperace a dotyk ohniště a stanu, ztlumení, plné zdraví, opakovaný dotyk truhly, šipku při méně než 50 mincích, načtení města, chybný kámen, dvě doplněné mezery, opakování soubojů, ztrátu života, uzavření výpravy a opakování chybného zápisu. Ověřeno načtení 14 souborů přehrávače včetně dvou časovaných verzí hlasu. Rozložení na počítači i tabletu a plán v mobilním rozměru jsem navíc zkontroloval z obrázků přes Playwright MCP.

**Vizuální podklady.** [Příchod](nahledy/01-prichod.webp), [zapálení](nahledy/02-ohen.webp), [klid](nahledy/03-tabor.webp), [zvýraznění stanu](nahledy/04-stan.webp), [léčení](nahledy/05-leceni.webp), [plné životy](nahledy/06-plno.webp), [truhla](nahledy/07-truhla.webp), [město](nahledy/08-mesto.webp), [návrat](nahledy/09-zpet.webp), [po smrti](nahledy/10-smrt.webp), [kooperace](nahledy/15-dva.webp), [opakování zápisu](nahledy/16-chyba.webp), [nedotčená truhla](nahledy/18-nevybrana.webp) a [pauza](nahledy/22-pauza.webp). Záběry jsou z návrhu. Produkční snímky budou samostatné.

**Otevřené před převzetím do hry**

1. Potvrdit konkrétní vzhled, načasování hlasu, ukládání životů, opakování rituálu a odměn. Uložený návrh zachovat samostatně.
2. V reálných herních profilech ověřit obnovu po restartu, ztrátu spojení a souběh odměny a uložení. Ověřit profil sólo a oba účastníky kooperace včetně přepnutí profilu. Ověřit, že krátké přerušení nevrátí poražené nepřátele ani návrat spotřebovaných zásob. V ukázce se používá jen `sessionStorage` pro tuto jednu kartu. Pokud úložiště není dostupné, ukázka na to upozorní a funguje v paměti. Při zkoušce [chyby zápisu](index.html#chyba) se první pokus o zapálení záměrně nezdaří.
3. Porovnat skutečnou hru s návrhem při stejných datech, rozměrech a čase animace. Projít Canvas i WebGL, myš a dotyk, běžný stav, přejetí, stisk, opuštění, neaktivní cíle, chybu i dokončení. Vizuální shodu zkontrolovat vedle sebe i překrytím.
4. Aplikovat kontrolu pro děti před čtením podle `docs/UI_PRE_READER_GATES.md`. V herní části žádná dlouhá sdělení. Autorské volby a text pod plátnem do hry nepřenášet. Bez hlasu a čtení sledovat, zda děti objeví dřevo, stan a cestu zpět. Zvlášť prověřit, zda si spojí zapálení s pozdějším návratem. Dosud neproběhlo pozorování dětí ani test na fyzickém slabém tabletu. Tato změna nepřidává porovnávací znaménka ani nemění matematickou tabuli.
5. Ověřit rozdíl mezi odchodem dobrovolně a smrtí po každé místnosti, v půlce druhé mezery a ve všech fázích boje. Zkoušet dvakrát po sobě, s vybranou i zavřenou truhlou, před odpočinkem a po něm. Porovnat stavy peněženky, měšce, many, lektvarů, bonusů, bojů, krystalu a nákupů. Zkontrolovat, že aréna, stará mapa a další oblasti mají původní chování.

## Opakování kontroly v pracovním adresáři návrhu

Běžné prohlížení vyžaduje jen prohlížeč. Následující příkazy jsou pro vývoj v projektu se stávajícími balíčky Node, Playwright a Chrome. Kontrolní záběry se ukládají do samostatné dočasné složky. Pro sestavení HTML není potřeba znovu vytvářet obrázky, používat AI ani generovat hlasy.

```sh
node sestavit.mjs
node --test pravidla.test.mjs
node overit-prohlizec.mjs
node mereni.mjs 1 3
node mereni.mjs 4 3
node mereni.mjs 4 3 soft
```

Obnovu vrstev z původních zdrojů řeší `priprava.mjs` a `ohen-canvas.mjs`. Oba používají projektové závislosti a druhý vyžaduje místní Chrome s WebGL. Volitelná obnova zvuku přes `python3 mix.py zdroje/elevenlabs /cesta/k/ffmpeg` používá NumPy, FFmpeg a původní stopy projektu. Všechny výsledné soubory jsou již připravené. V přenosném balíčku jsou původní výtvarné a zvukové zdroje, potřebné hotové vrstvy, podklady pro vývoj i ukázka. Pro sestavení z herních dat je nutný celý repozitář.

