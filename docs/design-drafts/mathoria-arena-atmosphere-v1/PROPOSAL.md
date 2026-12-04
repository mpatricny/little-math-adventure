# Procedurální atmosféra tří arén Mathorie

Návrh z 3. prosince 2026. Rozsah: tři bojová pozadí prvního města, `arena-1-bg`, `arena-2-bg` a `arena-3-bg`. Společný motiv je teplá mechanická síň matematiky: světlo z horního otvoru, zavěšená tělesa, pomalý chod mechanismů a řídký prach. Vyšší varianta přidává složitost, nikoli větší rychlost nebo více blikání.

**Doplnění autora:** všechna oranžová světla ve všech třech arénách mají jemně pulzovat; ve druhé také barevná světla. Tyrkysové podlahové ornamenty třetí arény mají pulzovat, místně reagovat na mouseover a výrazně krátce zazářit oranžově při zásahu a bíle při obraně. Tato změna nahrazuje původní omezení na slabé pasivní dýchání obvodu podlahy.

Návrh byl následně autorem schválen k realizaci. Všechny tři varianty jsou nyní zapojené do BattleScene; konečné parametry, nahrávky a ověření jsou v README.md a ve složkách arena-1 až arena-3. Tabulky níže uchovávají výchozí návrh, konečná konfigurace je v src/data/arena-atmospheres.json a arena-atmosphere-regions.json.

## Prohlédnuté podklady

| Varianta | Produkční textura | Charakter |
|---|---|---|
| 1 | `public/assets/library/originals/249e0cf5-d9f4b4d5.webp` | Uzavřená pískovcová síň, jasný horní otvor, několik závěsů, ozubené dveře. |
| 2 | `public/assets/library/originals/6866618e-71f5e5db.webp` | Vitráž, boční oblouky, barevné závěsy a tři ozubená kola nad zadní stěnou. |
| 3 | `public/assets/library/originals/ebc13edb-23e15c24.webp` | Hustší skupina závěsů, mechanická ramena, astroláb ve dveřích, duhové odlesky a tyrkysové intarzie. |

Všechny malby mají 1280 × 720. Vazbu na první město ověřuje `encounters.json`: úrovně 1–3 mají `cityId: "mathoria"`. `BattleScene` vybírá `arena-${arenaLevel}-bg`. Vstupní obrazovka `ArenaScene` je jiná kompozice a není jednou z těchto tří variant.

Ve skutečné hře byly nově pořízeny a prohlédnuty [aréna 1](references/arena-1-battle.png), [aréna 2](references/arena-2-battle.png), [aréna 3](references/arena-3-battle.png), [otevřený příklad](references/arena-3-math.png) a [tabletový viewport 1024 × 768](references/arena-3-math-tablet.png). MathBoard zakrývá téměř celou centrální část; při řešení jsou vidět hlavně okraje. Horní mechanismy jsou dobře vidět mezi tahy, podlaha už soupeří s postavami a bojovým rozhraním.

## Společná obrazová reference

[ImageGen světelná studie](light-study.png) ukazuje varianty 1–3 pod sebou. Vznikla vestavěným ImageGen ze všech tří skutečných maleb a snímku souboje; [přesný prompt](imagegen-prompt.txt). Je to statická studie směru světla a společné atmosféry, nikoli záznam animace.

Model změnil drobnosti podlahových znaků, proporce a některé dekorace. Studie proto není podklad k přímé výměně textur. Při realizaci zachovat produkční geometrii a převzít pouze schválený záměr světla. Studie zatím nemá schválení autora. Její nejjasnější odlesky jsou horní hranicí, ne povinnou intenzitou během boje.

Autor následně označil směr za „docela fajn“ a doplnil pulzování a reaktivní podlahu popsané níže. Původní statická studie tyto nové stavy ještě neukazuje; nepovažovat ji za důkaz vzhledu hoveru nebo bojového záblesku.

## Společná pravidla

1. **Jeden směr světla.** Hlavní zdroj zůstává u horního otvoru, přibližně `(640, −60)`. Svazky se pomalu posouvají a mění šířku, světlo i stín přecházejí přes horní stěny. Kamenné hrany se neohýbají. Podlaha dostane pouze slabou širokou změnu osvětlení, nikoli vodní kaustiku.
2. **Hlavní pohyb nad soubojem.** Závěsy a mechanismy leží převážně v `y = 25–250`. Prostor postav a jejich statusů od přibližně `y = 310` dolů má malý kontrast a minimum částic. Přesná ochranná oblast musí vycházet i ze tří nepřátel a co-op, ne jen ze současného solo snímku.
3. **Žádná světelná nápověda v dekoraci.** Číslice, znaménka, tabulky a počítadla zůstanou v klidu. Oranžové a barevné světelné kameny jemně pulzují, ale všechny zůstávají viditelné a jejich počet se nemění. Celá početní skupina má společnou fázi; nesekvenovat jednotlivé kameny jako odpočet nebo výběr správné odpovědi. Reakce podlahy sleduje skutečný výsledek boje, nikoli zadání příkladu.
4. **Stejná fyzika.** Závěsy kývají kolem pevného horního závěsu, volný konec ujede asi 3–6 px za cyklus 4–7 s. Rozdílné fáze zabrání unisonu; vazba na délku závěsu zachová uvěřitelný rytmus. Nosné oblouky a široké podpůrné řetězy stojí.
5. **Viditelný, řídký prach.** Přibližně 24–36 částic v horním osvětleném vzduchu, obvykle poloměr 1,2–2,4 px, alfa 0,15–0,4. Větší měkké moty jen ojediněle. Bez hvězdicového blikání a bez výrazných zlatých mincí připomínajících odměnu. Namalované volné tečky nejdřív odstranit.
6. **Klid při příkladu.** Při otevření MathBoardu plynule stáhnout kontrast okolního světla a viditelnost prachu zhruba na 25–35 %, zpomalit mechaniku při zachování fáze. U systémového omezení pohybu vše statické. Herní pauza zastaví aktivní čas všech vrstev.
7. **Světla ve všech arénách.** Všechna pevná oranžová světla dostanou měkké dýchání jasu, výchozí rozsah přibližně ±8–12 %, cyklus 4–7 s. Rozdílné fáze mezi architektonickými skupinami zabrání celoplošnému blikání. Zachovat teplou oranžovou barvu a stálé minimum jasu. Ve druhé aréně stejně pulzují barevná světla, s jejich původními odstíny a pomalejším cyklem 5–9 s.

## Aréna 1 — klidná mechanická síň

| Co | Kde v původním obraze | Pohyb a příprava |
|---|---|---|
| Světlo horního otvoru | zdroj `x 450–830, y 0–85`; zadní stěna přibližně `x 330–970, y 100–325` | 3–4 měkké svazky, posun jejich hran zhruba 6–12 px na stěně, periody 9–14 s; světlo/stín asi ±3–5 %. Ostré namalované pásy v masce nahradit čistou světelnou vrstvou. |
| Závěsy | přibližné středy `(277,143)`, `(323,162)`, `(408,179)`, `(520,207)`, `(845,220)`, `(902,183)`, `(968,157)` | Jemné kyvadlo s různou fází. Každý skutečně posouvaný řetízek a přívěsek oddělit společně; vyčistit jejich původní siluetu. Symbol na přívěsku se jen veze s tělesem, nepřepíná se ani nesvítí. |
| Prach a odlesky kovu | volný vzduch pod otvorem, mimo zdivo a řetězy | Řídký pomalý prach a malá změna odlesku na zavěšeném kovu. Pevné žluté kamínky a jejich číselné skupiny zachovat. |
| Oranžová světla | pevné svítící kameny a lampy po obvodu | Jemně pulzující emise a malá okolní záře, bez pohybu světel a bez zhasínání jednotlivých členů číselné skupiny. |

Ozubený motiv centrálních dveří bych v první verzi ponechal stát: nosnou animaci už tvoří světlo a závěsy, dveře nemají vyvolávat dojem nové interakce. Žádné otevírání dveří ani pohyb podlahových desek.

## Aréna 2 — vitráž a hodinový stroj

| Co | Kde v původním obraze | Pohyb a příprava |
|---|---|---|
| Vitrážové světlo | otvor `x 480–820, y 0–80`; světelná plocha na zadní stěně `x 420–850, y 180–320` | Stejný teplý základ jako v jedničce, navíc široké tlumené levandulové a tyrkysové odlesky. Pomalu posouvat světelnou kresbu, nikoli kamennou stěnu. Žádná duhová disco smyčka. |
| Pět závěsných těles | přibližně `(277,148)`, `(332,201)`, `(462,194)`, `(520,204)`, `(846,216)` | Stejné kyvadlo jako v jedničce; na hranolech jemný odlesk svázaný s polohou. Bez falešné 3D rotace protahováním celého obrázku. |
| Horní trojice kol | oblast `x 588–725, y 92–190` | Samostatné kruhové vrstvy, protiběžný chod sousedních kol. Začít hlavním kolem přibližně 50–70 s/otáčku; rychlosti odvodit z počtu zubů, ne z náhodných period. Zachovat pevný držák a osy. |
| Prach | horní prosvětlený vzduch | Stejná textura, velikost a hustota jako v jedničce. Barevnost přidává vitráž, nikoli větší počet částic. |
| Oranžová a barevná světla | stěny a řada barevných krystalů na zadní stěně | Pomalé dýchání jasu podle společných pravidel. Barevné krystaly si drží původní odstín; mění se intenzita, nikoli pořadí barev nebo počet rozsvícených kusů. |

Boční město, oblouky, schodiště, seskupené krystaly a desky s příklady zůstanou pevné. Přes horní arkády zatím nepřidávat mraky ani létající objekty: rozšiřovaly by rozsah bez velkého přínosu pro souboj.

## Aréna 3 — velký astroláb

| Co | Kde v původním obraze | Pohyb a příprava |
|---|---|---|
| Centrální skupina závěsů | `x 490–795, y 35–215`, další boční závěsy stejně jako v jedničce | Každé viditelné volně zavěšené těleso dostane malý pohyb kolem vlastního uchycení; amplituda pod úrovní, při které se sousedé dotýkají. Nosný kruh stojí. Vrstvy a pořadí zakrývání přesně podle malby. |
| Kloubová ramena | levá skupina `x 355–470, y 50–245`, pravá `x 755–1095, y 45–215` | Jeden pomalý pracovní cyklus 16–24 s, malé úhly v kloubech, několik mechanismů s fázovým odstupem. Koncový člen ujede přibližně 4–8 px. Ramena musí být oddělená a složená z pevných segmentů; žádné gumové ohýbání kovu shaderem. |
| Kruhový astroláb ve dveřích | střed přibližně `(647,280)`, poloměr 46 px | Velmi pomalá rotace vnitřního kruhu 70–100 s/otáčku, vnější oblouk a dveře stojí. Pod vrstvou vyčistit původní kresbu, čelní střed a rám ji dál překrývají. |
| Spektrální světlo | po stranách hlavního otvoru, přibližně `x 390–535` a `x 725–895` | Jemně putující zabarvené odlesky z existujících hranolů. Pevné barevné pruhy odstranit z animované světelné vrstvy, jinak zůstanou stát pod novými. |
| Oranžová světla | pevné kameny a světla po obvodu | Stejné jemné pulzování jako v předchozích variantách. |
| Tyrkysové ornamenty na podlaze | obvod kruhu a vnitřní ornamentální spojnice, přibližně `x 50–1250, y 395–620` | Zřetelné pomalé pulzování, místní rozsvícení pod kurzorem a silný krátký impuls při bojové události. Přesná maska kopíruje ornamenty a vynechává číslice. Podrobnosti níže. |
| Tyrkysové sloupky a krystaly | sloupky u lavic a sloupce u dveří | Jemné dýchání; prostorový hover a bojové přebarvení patří podlaze. |

Malé glóby po stranách zatím ponechat pevné. Třetí varianta už má dost pohybu v závěsech a ramenech; další nezávislé rotace by ji zbytečně zahltily.

### Reaktivní podlaha arény 3

Podlaha má tři vrstvy chování: klidové pulzování, lokální odezvu na ukazatel a krátkou bojovou odezvu s nejvyšší prioritou. Všechny světelné změny zůstávají uvnitř rytých ornamentů a jejich úzké měkké záře; výrazný impuls nesmí překrýt postavy nebo UI.

| Stav | Vzhled | Výchozí časování |
|---|---|---|
| Klid | Tyrkysové linie pomalu zesilují a slábnou, zůstávají rozeznatelné. | Cyklus 5–8 s, přibližně ±12–18 % světelné emise. |
| Mouseover | V okolí kurzoru se rozsvítí blízké ornamenty jasněji tyrkysově. Světlo plynule sleduje ukazatel a po odjezdu dohasíná. | Poloměr 70–110 px v prostoru malby; náběh asi 100 ms, dohasnutí 250–350 ms. |
| Zásah | Celá ornamentální síť krátce výrazně zazáří oranžově, nejsilněji v okolí skutečně zasažené postavy. Potom se vrátí do tyrkysové. | Náběh 40–70 ms, dohasnutí 280–400 ms; jeden impuls na skutečný zásah. |
| Úspěšný blok | Stejné ornamenty krátce zazáří bíle, s největší silou u bránícího se hráče. | Náběh 50–80 ms, dohasnutí 320–450 ms. |
| Částečný blok | Jeden spojený impuls: bílý náběh za odvrácenou část a oranžový dozvuk za skutečně obdržené poškození. | Jedna souvislá obálka s přechodem barvy; ne dvě opakovaná rozblikání. |

**Význam zásahu:** oranžová reaguje na skutečné kladné poškození po vyhodnocení obrany, při zásahu nepřítele i hráče; stejný princip platí pro hráče A/B, mazlíčka a jeho útočnou schopnost. Minutí a nulové poškození oranžovou nespouštějí. Bílá reaguje na skutečně zablokovanou část útoku štítem, přípravou nebo aktivním ochranným efektem; samotné otevření obranného příkladu bílý impuls nevyvolá. Výchozí barevné významy jsou interpretací zadání k realizaci.

**Hover je dekorace, nikoli další tlačítko.** Číst polohu ukazatele pasivně ze scény a převést ji do souřadnic pozadí. Podlaha nemá vlastní interaktivní GameObject, nemění kurzor na ruku a nezachytává kliknutí. Nad postavou, aktivním UI, MathBoardem nebo pauzou se lokální efekt potlačí. Po opuštění canvasu či ztrátě focusu dohasne. Na dotykovém zařízení lze stejnou krátkou odezvu spustit dotykem volné podlahy; bojové impulsy fungují nezávisle na dostupnosti hoveru.

**Barvu je nutné skutečně měnit.** Pouhé přičtení oranžové k pevně namalované tyrkysové může dát bělavou směs. Připravit masku ornamentů a podklad s utlumenou původní tyrkysovou emisí; kresbu drážek zachovat. V jedné emisní vrstvě pak řídit tyrkysovou, oranžovou i bílou a jejich plynulý přechod. Maska pevně vynechá číslice, herní postavy, kámen mimo drážky a rozhraní.

**Napojení na současný boj:** vycházet z již potvrzeného výsledku, nepřepočítávat poškození v atmosférickém modulu. Výchozí místa v `src/scenes/BattleScene.ts` jsou callbacky zásahu hráče A/B kolem řádků 4150 a 4420, `applyPetDamageToEnemy()`, `endBlockPhase()` a `applyDamageToPlayer()`. U lišky použít potvrzený `onImpact` útočné schopnosti a výsledek ochrany z bojové session. Neúspěšné uložení a následný retry nesmějí vytvořit falešný či dvojitý impuls.

Vizuální a logický okamžik nejsou všude totožné: nynější nepřátelský útok může vyhodnotit blok a poškození ještě před dokončením přiblížení. Výsledek proto uložit jako jednu událost a přehrát ji v potvrzeném okamžiku vizuálního zásahu/bloku, po zavření MathBoardu. Neměnit kvůli efektu časování ani výsledek bojové matematiky. Událost musí mít identitu akce; události z téhož zásahu se sloučí a zbytečně nerestartují blikání. Při pause/restart/shutdown zrušit neplatné čekající efekty a zabránit jejich přehrání v další vlně.

## Retuš a vrstvy před animací

1. Inventář namalovaných volných mot, záblesků a plovoucích znaků ve všech třech malbách. Odlišit je od pevně zasazených kamínků, rytin a značek na tělesech. Pohyblivou dekoraci z podkladu odstranit a nahradit runtime částicemi.
2. Samostatné masky pro každý závěs, pohyblivá kola, ramena a vnitřní kruh astrolábu. Doplnit vše, co jejich pohyb odkryje. Řetízek a těleso nemají odděleně cestovat ani se od sebe odtrhávat.
3. Pro světlo odstranit jen konkrétní pevné paprsky a barevné pruhy; celkovou teplou kresbu zachovat. Stejná chyba už byla ověřena u zvonice: změna jasu neodstraní nehybné hrany.
4. Při místní retuši vyčistit anglické „Solve for X“ a pseudotexty na deskách arény 2 a nápisy na schodech a přední desce arény 3. Ponechat ozdobné rámy a kámen. Nepřidávat text do bitmap; prostředí nesmí působit jako další nečitelný úkol.
5. Generované opravy přebírat výhradně přes vymezené masky. Mimo retuš požadovat nulový rozdíl vůči původní malbě. Ochranné masky pro pevnou architekturu i podlahová čísla.
6. Připravit samostatné emisní masky pro oranžová světla všech variant, barevná světla arény 2 a podlahové ornamenty arény 3. Pevná světla se neodstraňují jako prach; utlumí se pouze jejich zapečená záře tam, kde omezuje skutečné pulzování či přebarvení.

## Technické provedení

- Sdílený profil rodiny `mathoria-arena` se třemi variantami podle texturového klíče, jeden renderer světla/prachu a jeden modul pro pevné pohyblivé vrstvy. Základní síly, barvy a přepnutí do režimu příkladu společné; každá varianta má vlastní masky, uchycení a seznam mechanismů.
- Rozšířit `LivingBackdrop` o volitelný maskovaný blok horního světla, barevných odlesků a emisních povrchů. Stávající limit dvou září neřeší celou řadu světel; použít atlas masek, například R = oranžová světla, G = barevná světla/sloupky a B = podlahové ornamenty. Původní barvy barevných krystalů uchovat v emisní textuře. Shader dostává jen fáze, polohu ukazatele, intenzitu a barvu aktuálního bojového impulsu.
- Pohyb závěsů a kol jsou skutečné transformace oddělených vrstev. Pro ramena hierarchie kloubů. Kruhový sprite se otáčí v rodičovské perspektivní rovině; neotáčet již eliptický výřez. Texturové části, které překrývají pohyb, zůstanou ve správném pořadí.
- Nové hosty pro pozadí, světlo, částice a jednotlivé mechanismy uložit do `scenes.json`. Jejich pozici, hloubku a měřítko číst přes SceneBuilder. Současný přídavný obraz v `BattleScene.create()` vzniká natvrdo kolem řádků 466–480; při zapojení efektu se má opřít o host místo dalších natvrdo přidaných souřadnic.
- Napojení pouze pro klíče `arena-1-bg`, `arena-2-bg`, `arena-3-bg`; ostatní arény a pozadí bez profilu zachovají chování. Roster, vlny, odměny a bojovou matematiku nezasahovat.
- Explicitní atmosférický stav `battle / math / paused`: při změně úlohy tlumit amplitudu a kontrast plynule; při pauze zastavit aktivní hodiny i mechaniku. Nespoléhat pouze na `scene.pause()`: bojové menu používá také `PauseMenu.onPauseChange`, který se musí napojit.
- Nové objekty nemají hit areas; hover podlahy čte globální polohu ukazatele a respektuje zakrytí UI/postavami. Atmosféra zůstane za postavami a UI. Při shutdown odstranit posluchače, masky, kontejnery, čekající bojové události a pracovní textury.
- Canvas: méně prachu, jednoduché transformace závěsů/kol; pro barevný impuls podlahy připravit předbarvené průhledné vrstvy místo spoléhání na WebGL tint. Jemný světelný shader ani lokální hover nejsou v této náhradní variantě nutné. Omezený pohyb: statické okolí a bez silného podlahového blikání; stávající lokální herní zpětná vazba zůstává. Pojistka slabého GPU vypne shader a musí mít i rozumný rozpočet mechanických vrstev.

## Doporučený pořad realizace a kontrola

1. Schválit společný směr a konkrétní obrazovou referenci; případné výhrady řešit před výrobou vrstev.
2. Připravit čisté podklady pro všechny varianty. Společně spustit světlo, pulzující svítidla, prach a závěsy, aby základ nekolísal mezi arénami. Samostatně porovnat klid, hover, zásah, blok a částečný blok podlahy arény 3.
3. Přidat protiběžná kola arény 2, pak astroláb a ramena arény 3. Jednoduchá aréna 1 zůstává záměrně klidnější.
4. Porovnat všechny varianty v náhledu při stejné velikosti a stejných fázích. Statický snímek neschválí pohyb: potřebný je živý náhled nebo záznam.
5. Po schválení integrovat do skutečného souboje a prověřit solo/co-op, tři nepřátele, příklad, obranu, pauzu, návrat mezi vlnami, Canvas a omezený pohyb na desktopu i tabletu.

Pixelové kontroly musí izolovat každý efekt: vypnout okolní světlo a prach při měření závěsu; vypnout mechaniku při měření pohybu paprsku. Negativní kontrola má ukázat stabilní hrany stěn, kolejí, schodů a podlahových číslic. Mechanicky spojená kola musí dodržet opačný směr a poměr převodu, řetízky držet v pevném závěsu. Přes pohybující se prvky nesmějí vznikat obdélníkové světelné švy.

Doplnit kontrolu oranžového a barevného pulzu při vypnutých ostatních efektech, čitelnosti početních skupin v minimu jasu a odlišnosti tyrkysové/oranžové/bílé podlahy. Ověřit mouseover při škálování, pointer-out, dotyk, zakrytí MathBoardem, nulové poškození, úplný/částečný blok, útok hráče A/B i mazlíčka, ochrannou schopnost lišky a retry bez dvojí odezvy. Klikání na nepřítele a bojová tlačítka se musí chovat stejně jako před přidáním podlahy.

Předčtenářská brána podle `docs/UI_PRE_READER_GATES.md`: prostředí nic nevyžaduje číst nebo poslouchat, pohyb neoznačuje správnou odpověď a nezastíní cíle útoku ani velké číslice skutečného příkladu. Klidový pulz a hover jsou dekorativní; barevný bojový impuls doplňuje existující viditelný zásah či blok a není jediným nositelem informace o výsledku. Přijetí návrhu není tvrzením, že starší celé UI všech arén prošlo novou přejímkou.

Analýza nepotřebuje databázové migrace; nový vizuální průchod běžel v izolovaném browserovém kontextu s testovacím hráčem a zachycenými API/uložením. Nebyla provedena změna skutečného postupu ani spuštěna implementační testovací sada. FPS nové atmosféry se bude měřit až v pohyblivé implementaci.
