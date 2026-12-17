# Hráč a liška v Číslokraji

Český dabing prvních dvou kapitol · 17. 12. 2026<br>
**1. Mathoria a les** až po první krystal · **2. Silverpond** až po zapojení druhého krystalu do Zyxovy lodi

Do hry je zapojených **10 scének, 13 dalších situačních replik, 7 výukových vět a 3 nově namluvené stránky jezerní víly**. S oběma hlasy hráče je to 55 zvukových souborů (85,83 s). Hvězdička označuje čtyři scénky z krátké poslechové ukázky. Všechny repliky fungují jako volitelný doprovod. Ve hře se nezobrazují žádné nové texty.

[Spouštění a přerušování řeči](../../src/audio/ChapterSpeech.ts) · [Přesné znění a obsazení](elevenlabs-batch.json) · [Měření stop](companions-voice-checks.json)

## 1. Mathoria a les

### H01 · Moje liška

Při první záchraně v katakombách se vpravo vybarví souhvězdí lišky. Dole se objeví tlačítko s liškou. Nejdřív nechat doznít odměnu.

**Hráč** *(nadšeně)* „Moje liška!“<br>
**Liška** *(stejně radostně)* „Můj člověk!“

Tady se poprvé ozve. Obě věty mají stejnou melodii. Liška si hrdinu právě vybrala taky. Jen při nové odměně `rescue`, nikdy při návratu k výsledku.

### H02 · Spíš? ★

V Pythiině dílně je liška stočená na posteli vpravo. Dítě si chvíli prohlíží pokoj. Zatím nekleplo na knihu ani na kotlík.

**Hráč** *(šeptem)* „Spíš?“<br>
**Liška** *(po půlvteřině, se zavřenýma očima)* „Už dávno.“

Liška odpoví téměř ze spaní. Potom už je slyšet jen pokoj. Spustit až po záchraně lišky a jen pokud je součástí výpravy. Na první návštěvě má přednost [Pythiina prohlídka dílny](../PYTHIA_ACT_ONE.md#první-návštěva-dílny-a-škola-pavučin). Při otevření knihy nebo odchodu konec.

### H03 · Podobizna ★

V brusírně právě cinkl hotový liščí krystal. Nad číslem je maličký znak se dvěma špičkami. Vlevo stojí skutečná liška.

**Hráč** *(s hrdostí)* „Poznáváš se?“<br>
**Liška** *(po důkladné prohlídce)* „Uši jo.“

Liška to myslí jako pochvalu. Pustit jednou pro tento konkrétní znak. U viditelné lišky má přednost H03. Když není k dispozici, může se ozvat P03. Při přechodu do knihy nic nedoříkávat.

### H04 · Potichu

Po poslední pavučině v Runovém doupěti se rozzáří sochy. Vlevo pod jednou z nich spí malé lišče.

**Liška** *(měkce)* „Pššt…“<br>
**Hráč** *(naprosto vítězoslavně, ale šeptem)* „Hurá!“

Vítězství patří dítěti. Liška jen ztiší oslavu. Stačí dvě slabiky a opravdová radost v hlase. Když už se otevřela mapa, scénku přeskočit.

### H05 · Zuby ★

Na pódiu arény stojí jediná Růžová bestie. Je vidět celá řada zubů. Hráč s liškou ještě čekají mimo pódium.

**Hráč** *(se zájmem)* „Kolik má asi zubů?“<br>
**Liška** *(zkouší je z dálky spočítat)* „Odsud je nespočítám.“<br>
**Liška** *(po malé pauze, klidně)* „A blíž nejdu.“

Navázat na konkrétní náhled protivníka, dnes první kolo druhé arény. Jen při delším prohlížení po hlášení soupeře. Obě věty lišky nahrát jako jednu odpověď. Po stisknutí tlačítka boje ihned skončit. Dítě žádné zuby počítat nemusí.

### H06 · Zkouška mostu

Oba chybějící kameny zapadly na místo a jejich dunění doznělo. Hráč pořád stojí na levém břehu.

**Hráč** *(s úlevou)* „Drží!“<br>
**Liška** *(čistě věcně)* „Zatím na něm nikdo nestojí.“

Lišku tu zastupuje portrét u hráče. Pokud se na protějším břehu objeví houba, počkat i na konec upozornění. Pokaždé před odpovědí ověřit, že hráč ještě nevykročil. Pokud jde rovnou dál, nechat ho přejít v tichu.

## 2. Silverpond

### S01 · Boty ★

Po získání šupiny je v městečku poprvé přístupný ponor. Rytířka má na nohou boty a vedle ní na břehu stojí liška. Počkat, až dohraje uvítání a obě se zastaví.

**Liška** *(ochotně)* „Já ti pohlídám boty.“<br>
**Rytířka** *(překvapeně)* „Vždyť je mám na sobě.“

Dítě se samo rozhodne pro ponor. Zyx ukáže šupinu. Po ponoru už je v bublině místo bot vidět rybí ocas. Počkat půl vteřiny.

**Rytířka** *(tiše, s náhlým pochopením)* „Aha.“

Pouze pro `girl_knight` s viditelnou proměnou. Poslední slovo přijde jen po doznění obou předchozích vět, při navazujícím ponoru stejné postavy. Pokud mezitím hráč odbočí jinam nebo hru znovu načte, poslední slovo vynechat. Vysvětlení šupiny nepřerušovat. Pod vodou se liška promění v runovou rybku. Její hlas se při ponoru už neozve. Po reakci rytířky přichází víla.

### S02 · Nádech

Alternativa pro rytíře na stejném místě. Ploutve teď získají obě postavy a liška plave s nimi. Důležitější než slova je zvuk.

**Liška** *(zhluboka se nadechne a drží dech)*<br>
**Rytíř** *(udiveně)* „Vždyť ještě nejsme ve vodě.“<br>
**Liška** *(s úlevou vydechne)* „Uf.“

Jeden přirozený nádech a výdech, žádné lapání po dechu. Při společné hře vybrat jednu situaci podle vedoucí postavy. Nikdy nepouštět S01 a S02 za sebou.

### S03 · Ještě jednou

V Zatopené zvonici už svítí všechny tři perly. Hádanka je hotová. Dítě z vlastní vůle sáhne na zvon znovu a celá místnost se rozezní.

**Rytířka** *(do doznívající ozvěny)* „Já se ho jenom dotkla.“<br>
**Rytíř** *(ve stejné situaci)* „Já se ho jenom dotkl.“

Přehrát jednu z verzí, tiše a až po nejsilnějším úderu zvonu. Právě rozdíl mezi nepatrným dotykem a velkým zvukem je na tom dobrý. Pouze při prvním ručním zazvonění navíc. Zvon při poslední správné odpovědi se nepočítá.

### S04 · Oči

Osvobozený strážce v Srdci jezera už klidně plave. Hráč pod ním propluje na druhou stranu a drak se za ním skutečně otočí.

**Hráč** *(pro sebe)* „On mě sleduje?“

Pokud se dítě samo vrátí a drak se za ním otočí i podruhé, shora se ozve hluboký, přátelský hlas.

**Strážce** „Jo.“

Druhá věta závisí na pohybu dítěte. Žádný časovač ji nesmí pustit sám. Počítat jen skutečnou změnu směru po příletu draka. Když hráč rovnou vezme krystal nebo odpluje, zůstane u jedné otázky. Kouzlo téhle chvíle je v tom, že dítě až teď zjistí, že drak umí mluvit.

## Jak často a jak hrát

- **Liška mluví jako parťačka.** Věty nechat doznít bez přidaného smíchu a hudebního důrazu na poslední slovo. Ve výměnách mezi dvěma postavami nechat po první větě pauzu 0,3 až 0,6 sekundy. Krátká replika může být i sotva slyšitelné zamumlání, musí jí ale být rozumět při běžné hlasitosti.
- **Každá scénka nejvýš jednou na profil.** Mezi začátky dvou scének je nejméně 90 sekund. Krátký průchod bude mít méně průpovídek. Nic neschovávat do fronty. Na jednu událost připadá nejvýš jedna scénka. S01 i S04 mají po jedné reakci vázané na další dění, která do stejné scénky patří.
- **Příběh, akce dítěte a počítání mají přednost.** Během zadání, chyby, pokusu o opravu, měřeného kola, zkoušky a předávání tahu bez vtípků. Dítě nikdy nečeká na konec věty. Vypnout i naplánovanou odpověď při změně scény, otevření knihy nebo ztrátě podmínky.
- **Vždy jeden mluvčí.** Ve dvou mluví hrdina, který akci provedl. Liščí komentář patří hráči s aktivní liškou. U H01 stačí právě potvrzená záchrana. Pod vodou žádný hlas lišky. Zachovat ovládání hlasů a ztišení hudby přes [AudioDirector](../../src/audio/AudioDirector.ts).
- **Obraz stačí sám.** Repliky zůstanou jen ve zvuku. Každá akce i výsledek musí být srozumitelné se ztlumeným zvukem a bez čtení podle [pravidel pro malé děti](../UI_PRE_READER_GATES.md).

## Krátké repliky pro další postavy a ukázky

Každá věta se váže na konkrétní obraz nebo potvrzenou událost. Při přechodu jinam se další část zruší. Stávající úvodní dialog u lodi, jména soupeřů, zadání mostu a obsah tří vět víly zůstaly zachované.

| ID | Kdy | Postava | Text pro poslech |
|---|---|---|---|
| P01 | První stránka Pythiiny knihy se Slizáčkem a obrázkem pramene | Pythia | „Vidíš tu kapku? Slizáček bydlí u pramene.“ |
| P02 | Ukázka brusu, při spojení dvou horních políček se spodním | Pythia | „Sečti dva sousedy. Výsledek patří pod ně.“ |
| P03 | Hotový brus, když šipka ukáže na knihu a nehraje H03 | Pythia | „Teď otevři knížku s tlapkou.“ |
| P04 | Původní krátkou ukázku v knize nahradil postupný výklad `vo.pythia.school.*` | Pythia | „Stejná šipka, stejný skok.“ |
| P05 | Oba menší dílky po rozdělení přistanou v zásobě | Pythia | „Dva kousky. Dohromady pořád stejně.“ |
| P06 | V lekci štítu se po dotyku opravdu objeví ochranný štít | Liška | „Schovej se za mě!“ |
| P07 | V ukázce léčení liška skutečně doplní život | Liška | „Ukaž, kde to bolí.“ |
| P08 | Na mapě probuzených domovů se poprvé odhalí strážce | Pythia | „Tady je! Strážce lesa.“ |
| P09 | První otevření Cesty světla, paprsek právě dopadl na zrcátko | Hráč | „Co když to zrcátko otočím?“ |
| P10 | Paprsek dorazil do druhé mušle a svítí všechny perly | Hráč | „Svítí i ta poslední!“ |
| P11 | Po rozsvícení druhé pečeti u zvonice, když jsou obě vedle sebe | Hráč | „Obě pečeti! Zpátky k bráně.“ |
| P12 | Po vynoření se na Zyxově lodi prvně rozsvítí průlez s modrým krystalem | Zyx | „Tudy! Místo pro krystal už mám.“ |
| P13 | Po instalaci druhého krystalu, až se rozběhne energie ve stroji | Zyx | „Dva ze tří! Už to tu zase hučí!“ |

Při okamžitém otočení zrcátka se P09 zruší. P10 zazní jen při úspěšném dořešení po více než 4,5 s. P11 přeskočit při okamžitém odchodu k bráně. P13 patří výhradně k první úspěšné instalaci druhého krystalu.

### Matematické ukázky

Zyx už vysvětluje první boj. Stejný hlas provází dítě krokodýlí ukázkou. Mluví **jen během názorného předvedení**. Strana se v nahrávce nikdy nejmenuje. Obě orientace předvést, u obrácené stačí pohyb bez řeči. Při samostatném řešení a ve zkoušce zůstane ticho.

| ID | Okamžik v ukázce | Hlas | Nová replika |
|---|---|---|---|
| U01 | Jedno velké a jedno malé jablko, tlama se otáčí | Will | „Krokodýl chce větší jablko.“ |
| U02 | Dvě stejně velká jablka, právě se objeví rovná se | Will | „Obě jsou stejně velká.“ |
| U03 | Dvě skupiny stejně velkých kusů, tlama se otevře | Will | „Teď chce víc kousků.“ |
| U04 | Párování stejně početných skupin po jednom | Will | „Každý má kamaráda. Je jich stejně.“ |
| U05 | První zobrazení čísla vedle každé skupiny | Will | „Číslo říká, kolik jich je.“ |
| U06 | Samotná čísla, tlama se změní ve znak | Will | „Otevřená strana míří k většímu číslu.“ |
| U07 | Dvě stejná čísla, objeví se znak rovnosti | Will | „Stejná čísla. Rovná se.“ |

Případné čtení jednotlivých příkladů má [vlastní návrh](SPOKEN_PROBLEMS_PLAN_CS.md). Tyto věty se nespouštějí při prodlevě ani jako odpověď na chybu.

## Poslech a obsazení

| Postava | Hlas | Příklad |
|---|---|---|
| Rytířka | Jessica | [Boty](../../public/assets/audio/voice/cs/vo.s01.girl.wav) |
| Rytíř | Liam | [Podobizna](../../public/assets/audio/voice/cs/vo.h03.boy.wav) |
| Runová liška | Laura | [Už dávno](../../public/assets/audio/voice/cs/vo.h02.fox.wav) |
| Zyx | Will | [Druhý krystal](../../public/assets/audio/voice/cs/vo.p13.wav) |
| Pythia | Lily | [Dva sousedé](../../public/assets/audio/voice/cs/vo.p02.wav) |
| Jezerní víla | Katy | [Poděkování](../../public/assets/audio/voice/cs/vo.lake.thanks.wav) |
| Strážce hlubin | George | [Odpověď](../../public/assets/audio/voice/cs/vo.s04.dragon.wav) |

Nádech v S02 je samostatný efekt na kanálu řeči. Výdech je hlas Laury. Katy namluvila poděkování, vysvětlení šupiny a otevření cesty do hlubin. Třetí věta se vybírá podle skutečné dostupnosti ponoru. Původní nahrávky víly zůstávají k dispozici.

### Spotřeba a kontrola

- Zůstatek před zahájením byl 70 501 kreditů. Využité soubory stály 565 kreditů a pět nahrazených pokusů stálo dalších 60. Zůstatek ověřený 17. 12. 2026 ve 13.02 byl **69 876 kreditů**. Spotřeba **625 kreditů** odpovídá údajům [v záznamu generování](elevenlabs-generated.json).
- Všechny použité stopy jsou v [herním katalogu](../../public/assets/data/audio.json) a přehrávají se z lokálních WAV, 44,1 kHz, mono, 16 bitů. Při hraní se ElevenLabs nevolá. Původní MP3 jsou mimo distribuční balíček.
- Pro opakovaný místní převod je určen příkaz `node scripts/audio/integrate_playtest_voice.mjs companions`. Pracuje pouze s dokončenou dávkou. Do názvů souborů a identifikátorů hry se nepromítá číslo opraveného pokusu.
- [Testy](../../src/audio/__tests__/ChapterSpeech.test.ts) kontrolují příslušnost k profilu, aktivní lišku, výběr hlasu, časování, ztišení, přechody, potlačení druhé věty a vazbu všech 55 stop na katalog.

### Které hlasy jsou po ruce

Na účtu je **27 hlasů**. U **11** z nich je pro zvolený model uvedena česká ukázka, u **3** je čeština hlavním jazykem. Vycházím ze [seznamu hlasů účtu](https://elevenlabs.io/docs/api-reference/voices/search) k 17. 12. 2026. Uvádím krátké názvy. Prostřední sloupce rozlišují, zda má hlas českou ukázku v `verified_languages` pro model `eleven_multilingual_v2`. Tučné jméno má češtinu i jako hlavní jazyk.

| Štítek | S českou ukázkou v API | Další hlasy účtu | Celkem |
|---|---|---|---:|
| Mužský | **Petr**, **Jan**, Bill, George, Liam, Mark, Will | Adam, Brian, Callum, Charlie, Chris, Daniel, Eric, Harry, Koz Mraz, Roger | 17 |
| Ženský | **Katy**, Jessica, Lily, Maya | Alice, Bella, Laura, Matilda, Sarah | 9 |
| Neutrální | — | River | 1 |

Chybějící ukázka u daného modelu sama o sobě nevylučuje použitelnou češtinu. U Laury si můžete poslechnout [ospalou odpověď v dílně](../../public/assets/audio/voice/cs/vo.h02.fox.wav).

[Sdílená knihovna](https://elevenlabs.io/docs/api-reference/voices/voice-library/get-shared) při filtru `language=cs` vrátila 8 994 výsledků, z toho 6 547 mužských, 2 407 ženských a 22 neutrálních. Zbývajících 18 je rozdíl proti součtu těchto filtrů. Vyhledávání zahrnuje i vícejazyčné hlasy. Výsledky se překrývají s účtem a počty se časem mění.

## Kontrola v běžící hře

V první kapitole jsem na zkušebních profilech ověřil ospalou odpověď v dílně, otevření knihy během čekání, její ukázku, demonstraci brusu, dokončení liščího krystalu, návaznost na představení Růžové bestie a hlas při ukázce porovnávání. Na mostě jsem ověřil obě situace. Pokud úvodní řeč ještě běží, rozhovor se přeskočí. Po jejím doznění zazní na břehu obě věty, když hráč opraví most a počká.

V Silverpondu jsem vyzkoušel oba hrdiny na břehu, ponor s reakcí rytířky před vílou, opakované zazvonění a otočení draka tam a zpět. Zkouška s dětmi ani kompletní průchod všemi větvemi v kooperaci neproběhly.

- **Mathoria a les** · [záchrana](../../src/scenes/CatacombTrialScene.ts), [Pythiiny rituály](../PYTHIA_ACT_ONE.md), [liščí lekce](../../src/scenes/FoxLessonScene.ts), [náhled arény](../../src/scenes/ArenaScene.ts), [oba kameny](../../src/scenes/ForestRiddleScene.ts) a [ukázky porovnávání](../../src/ui/SequentialMathView.ts).
- **Silverpond** · [liška na břehu](../../src/scenes/SilverpondTownMockScene.ts), [proměna rytířky](../../src/ui/MermaidSprite.ts), [ponor, dobrovolné zazvonění a pohled draka](../../src/scenes/UnderwaterRoomScene.ts), [Cesta světla](../../src/ui/UnderwaterLightPuzzle.ts) a [druhý krystal](../../src/scenes/ZyxCrystalMachineScene.ts).
