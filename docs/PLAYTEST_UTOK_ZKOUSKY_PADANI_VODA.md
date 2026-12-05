# Druhý playtest — útok, zkoušky, Padání a vodní svět

Implementace schváleného bojového UI, zkoušky a Padání je připravená; [nezávislé review](PLAYTEST_IMPLEMENTACE_REVIEW.md) eviduje testy a dosud otevřenou celkovou vizuální přejímku.

Vodní návrh autor následně schválil 30. listopadu 2026. Značení je nyní zapojené ve všech 11 místnostech; [vodní implementace a review](UNDERWATER_WAYMARKS_REVIEW.md) uvádí ověření i zbývající vizuální rozdíly. Celková vizuální přejímka se zatím neuzavírá.

Návrh z 27. listopadu 2026, bojové varianty doplněné 30. listopadu. Autor schválil celou bojovou tabuli včetně meče v řadě ve čtvrté revizi, cechovní zkoušku a pravidlo Padání. Implementaci předáváme GPT‑6.1 Sol xhigh podle [podrobného zadání](PLAYTEST_IMPLEMENTACE_PREDANI.md). Výtvarná přejímka Rákosové zahrady je otevřená.

| Obrazový návrh | Zobrazený stav a schválení |
|---|---|
| [Bojová tabule](design-drafts/playtest-mathoria-padani-voda/boj-v3/README.md) | Schválené varianty bez meče, rychlostní bonusy a konečné číslo. |
| [Meč v řadě, revize 4](design-drafts/playtest-mathoria-padani-voda/mec-v4/README.md) | **Schváleno autorem k implementaci.** Za posledním zářezem hrdiny je samostatná ikona meče a za ní zářez pro otázku meče. |
| [Zkouška, revize 1](design-drafts/playtest-mathoria-padani-voda/zkouska-v1.png) | **Schváleno autorem 30. listopadu 2026.** Celá osmipoložková zkouška. První otázka správně, druhá chybně, třetí právě na řadě. |
| [Rákosová zahrada, revize 1](design-drafts/playtest-mathoria-padani-voda/voda-v1.png) | **Schváleno autorem k implementaci 30. listopadu 2026.** Přístupná levá brána a mušle, dva průchody s řasami. Obě dostupné akce jsou rozeznatelné už v klidu. |

První návrh útoku zachoval velký ozdobný rám, druhý přesunul rukavici vlevo. Třetí revize staví celý ukazatel nad střed příkladu. Obraz zkoušky je uložený jako reference pro přejímku budoucí implementace. [Původní zadání pro ImageGen a kontrolní součet zkoušky](design-drafts/playtest-mathoria-padani-voda/PROMPTY.md)

## 1. Útok v aréně

Na skutečném prvním tahu se nad příkladem objevila pěst, velká nula a vedle ní stejně uspořádané „+1“. Na ploše 1280 × 720 zabírá tmavá zlatě orámovaná deska přibližně 600 × 170 px. Dítě tak vidí dvě místa, která vypadají jako sčítání. Horní rám je součástí bitmapy pergamenu. Samotné zmenšení písma by jeho výraznost nevyřešilo. [Dnešní obrazovka](design-drafts/playtest-mathoria-padani-voda/utok-pred.png)

**Podoba ukazatele.** Rukavice, zářezy a pečeť na konci tvoří jeden celek vystředěný nad příkladem. Hráč postupně získá jeden, dva a tři základní příklady. S vybavenou zbraní po jejich zářezech následuje v téže vodorovné řadě meč a hned za ním samostatný zářez pro otázku meče. Oba jsou vidět od začátku tahu. [Počty příkladů](design-drafts/playtest-mathoria-padani-voda/mec-v4/pocty.png) · [Začátek tahu s mečem](design-drafts/playtest-mathoria-padani-voda/mec-v4/stavy/mec-zacatek.webp)

- Každá předložená úloha má jediný zářez. Běžná správná odpověď jej vyplní, rychlá s přiznaným bonusem přidá blesk do téhož zářezu, chybná první odpověď křížek. Pečeť napravo ukáže po poslední odpovědi jediné číslo, včetně nuly. Útok ukáže součet síly vytvořené na tabuli před obranou cíle. Ukázka neposouvá stav. [Běžné a rychlé výsledky](design-drafts/playtest-mathoria-padani-voda/mec-v4/vysledky.png)
- Mazlíček má samostatný tah, tlapku a jeden příklad. Obrana má jednu úlohu, červenou čepel pro velikost příchozího úderu a modrý štít s jeho základní silou. Výsledek udává skutečně zablokovanou část úderu z odpovědi. Blesk získá jen obrana, při které rychlost opravdu pomohla.
- Napojení na společný MathBoard, uložení rozhraných tahů, zdroje čísel, kooperace a reprodukovatelné stavy pro vizuální přejímku jsou v [podrobném bojovém návrhu](design-drafts/playtest-mathoria-padani-voda/boj-v3/README.md).

## 2. Cechovní zkouška

V cechu už existuje jedna autoritativní zkouška a její úplná historie odpovědí. Sdílená tabule dnes vykresluje hvězdu, počet správných odpovědí a přírůstek nahoře. Dole ukazuje nejvýše šest značek najednou a při delší sadě přidává číselný poměr. U zkoušky o osmi otázkách tak dítě vidí rozdělení na šest a dvě. [Dnešní obrazovka](design-drafts/playtest-mathoria-padani-voda/zkouska-pred.png) · [Předání postupu zkoušky](../src/scenes/GuildScene.ts) · [Délky zkoušek](../src/types/index.ts)

**Schválená podoba.** Na horním pergamenu je jediná řada malých políček. Jedno políčko odpovídá jedné skutečné otázce. Prázdné pole čeká, aktuální má zlatý obrys a trojúhelník, hotové má fajfku nebo křížek podle první odpovědi. Tvar rozliší výsledek i bez barev. Při odpovědi se označí právě toto pole. Po klepnutí na šipku přejde ukazatel na další. [Schválený obraz](design-drafts/playtest-mathoria-padani-voda/zkouska-v1.png)

- Osm úloh ukázat současně jako osm polí. Stejná zásada platí pro skutečné délky 10, 12 a 14. Při čtrnácti se na referenční ploše do 700 px vejde řada čtrnácti polí šířky 34 px s desetipixelovými rozestupy. Použitelnost velikosti ověřit na tabletu. Políčka slouží ke čtení postupu a nepřebírají dotyk.
- V režimu `exam` odstranit bojovou desku včetně grafiky, hvězdu, číselné skóre, `+1`, spodní stránkované značky a poměr vpravo. Ponechat hlavní příklad, volby, další šipku a závěrečný výsledek zkoušky. Při chybě či vypršení času vychází značka z téže vyhodnocené odpovědi jako výsledkový list. Při obnově zkoušky znovu vykreslit již uložené výsledky.
- Vzít celkový počet, index a předchozí výsledky z kontextu `GuildScene`. Lokální tabule dostává po jedné otázce. Po přičtení aktuální odpovědi musí stále vyjít přesně jeden záznam na otázku. Ověřit především přechod 6 → 7 a poslední otázku.

## 3. Padání v cechu

**Potvrzené pravidlo.** Hráč začíná na nejnižším dostupném početním modulu, typicky A1. Až když má právě v A1 stupeň **Velmistr** nebo **Legenda**, může Padání přejít na A2. Stejná brána platí pro každý následující modul. Při libovolné obtížnosti mají úlohy výhradně tvar **a + b = □** nebo **a − b = □**.

Příčinu lze zopakovat bez otevření osobního uložení. Současný výběr sleduje hranici nového učiva. Na syntetickém profilu připraveném stávající migrací pro úroveň 6 vrátil skutečný generátor dvacet příkladů z B2, mimo jiné `8 − 6 = 2`, přestože profil nezískal Velmistra v A1. Pokud tato cesta nic nevrátí, používá hra obecnou databázi aktuální úrovně. [Sestavení balíčku](../src/ui/ManaPlayerLane.ts) · [Sólové a kooperativní dráhy](../src/scenes/ManaCollectionScene.ts)

1. Získat dostupné početní moduly v pořadí učiva. Zahrnout příslušné startovní pásmo, dostupnost a odložení podle profilu. Porovnávání nemá vlastní úlohy pro Padání. Jeho skutečnou bránu k A3 dál respektuje mapa učiva. Stupeň modulu přečíst přes `learningStage`, včetně vyšších stupňů uložených na hráči v `catacombFoxJourney`. [Dostupné moduly](../src/systems/PracticeProgress.ts) · [Velmistr a Legenda](../src/systems/CatacombProgress.ts)
2. Postupovat odspodu po pořadě. Zastavit na prvním dostupném početním modulu pod Velmistrem. Přes chybějící dosud uzamčený další krok nepřeskakovat. Pokud další modul dosud přístupný není nebo už jde o poslední modul, dál cvičit poslední dosažený. U starého profilu bez doloženého vyššího stupně začít na nejnižším přípustném modulu. Rozhodnutí lze celé odvodit při vstupu. Nový čítač v uložení ani databázová migrace nejsou potřeba.
3. Vybírat z `ProblemDatabase` úlohy `result_unknown` se dvěma známými operandy, jediným operátorem `+` či `−` a neznámým výsledkem. Zachovat současné omezení nul a záporných výsledků. U A1 tedy půjde o sčítání do 5, u A2 o odčítání do 5. Zachovat přesný klíč předloženého příkladu. Pro modul se složenými výrazy použít skutečné dvoučlenné dílčí příklady v jeho pásmu, stejně jako nyní pro třetí uzel. Pokud modul žádné přípustné položky nemá, vrátit se k dosaženému jednoduššímu učivu. Padání samo neuděluje hodnost Velmistr.
4. Předat celé osobní údaje potřebné pro výběr oběma drahám. Pro každé dítě spočítat vlastní modul i balíček a ze stejného balíčku čerpat náhled následující otázky i jeho další promíchání. Zachovat střídání, skóre, životy, obtížnost padání a společný výpočet odměny.

| Uložený stav při vstupu | Očekávané Padání |
|---|---|
| A1 Mistr, A2 i B2 už otevřené | Žádné odčítání do 10. Pouze úlohy A1 jako `2 + 3 = □`. |
| A1 Velmistr, A2 otevřený | A2, například `5 − 2 = □`. |
| A1 Legenda, A2 Mistr | Stále A2. |
| A1 i A2 Velmistr, A3 dosud uzamčený | Další procvičení A2. Po skutečném otevření A3 teprve další krok. |
| Oba hráči mají různý postup | Každá dráha i její náhled odpovídají vlastnímu profilu, také po obnovení hry. |

## 4. Hádanky a vchody pod vodou

**Stav při playtestu:** v mapě je **11 místností, 25 definovaných východů a dvě samostatná příjezdová ústí**. Vstup dostával silnější světlo při najetí myší. Mechanismus měl slabší světlo podobné vodním odleskům. Některé mechanismy, odpočívadla a bojové vstupy navíc sdílely obecný vzhled. Na dotykové obrazovce před prvním klepnutím chyběl spolehlivý rozdíl mezi cestou, hádankou a dekorací. [Mapa místností](../public/assets/data/underwater-rooms.json) · [Nynější společné značení](../src/ui/UnderwaterWorldFX.ts)

| Co může dítě udělat | Co uvidí už v klidu | Co se stane při dotyku |
|---|---|---|
| Proplout otevřeným průchodem | Krátká světlá šipka u skutečného prahu. Dvě až tři perly vedou dovnitř. Směr odpovídá otvoru. | Zesvětlí stejná šipka, dítě doplave k otvoru a projde. |
| Otevřít připravenou hádanku | Perleťová ruka dotýkající se předmětu v tmavém smaltovaném medailonu. Samotná mušle, pumpa, zvon nebo zrcadlo zůstane vidět. | Ozve se stávající odezva, postava doplave k předmětu a otevře úlohu. |
| Poznat zamčený průchod | Přes ústí vede řasa či skutečná závora, případně s prázdným místem pro příslušnou pečeť. | Je-li dostupná podmínka, krátce se zvýrazní její předmět. |
| Poznat hotovou věc | Otevřená truhla nebo rozběhnutý mechanismus ukáže výsledek. Dostupné opakování dostane malou kruhovou šipku. | Dotyk odpovídá skutečné možnosti opakovat nebo už vybranému stavu. |
| Poznat místo návratu či dekoraci | U příjezdových ústí míří proud ven. Výzdoba si ponechá okolní světlo. | Přes značku pro vstup se odtud nikam neodchází. |

**První ověření v Rákosové zahradě.** Po porážce hlídky, před obnovením mechanismu a bez vyřešené pumpy v kanálu je vlevo dostupná cesta ke zvonu, uprostřed je připravená perla a oba další průchody jsou zavřené. Po vyřešení perly se zpřístupní nové cesty. Ve zvonici poté porovnat dva skutečné návratové proudy s otevřeným vchodem. V kanálu současně ověřit pumpu, truhlu, otevřenou jeskyni a zamčenou komnatu. [Výchozí snímek zahrady](design-drafts/playtest-mathoria-padani-voda/voda-pred.png) · [Podmínky průchodu](../src/systems/UnderwaterProgressSystem.ts)

Tento výchozí stav jsme zopakovali v izolované běžící hře. Vlevo jde ihned proplout. Mušli už lze otevřít dotykem, přestože její odlesk připomíná světlé květy po stranách. Prostřední a pravý průchod přehrazují řasy. [Skutečný snímek po porážce hlídky](design-drafts/playtest-mathoria-padani-voda/voda-skutecny-stav.png)

- Doplnit společnou prezentaci `UnderwaterHotspot` o účel a stav. Odvozovat je ze stejných pravidel jako kliknutí. Obnovit stav po porážce, opravě, vyzvednutí odměny i návratu. Zahrnout všech pět mechanismů, zvon, slovní truhly, odpočinek a poslední krystal. Pro boj a léčení využít jejich vlastní zavedený symbol. Příjezdové ústí zůstává neovladatelné.
- Kotvit symbol u prahu či mechanismu v hostu ze Scene Editoru. Klikací zóna pokrývá obrázek i značku, na tabletu má alespoň 44 CSS px a nezasahuje do sousední zóny. Na světlé vodě musí fungovat tmavý podklad i tvar symbolu. Volitelné proudění a světlo doplňuje klidový stav.
- Jeden společný smaltovaný rámeček, jedna schválená kresba pro každou akci. Normální a aktivní variantu každé ikony generovat společně s totožnou siluetou. Text, stisk a zóna dotyku vzniknou v běžícím UI. [Podvodní scéna](../src/scenes/UnderwaterRoomScene.ts) · [Výtvarný postup](ASSET_CREATION.md)

## Převzetí návrhu a implementace

1. Referencí zkoušky je schválený soubor `zkouska-v1.png`, pro bojové stavy bez meče platí schválené obrazy třetí revize, pro meč čtvrtá revize. U delších zkoušek zachovat stejný vzhled a ověřit počty skutečných polí. Vodní referenci `voda-v1.png` autor schválil k implementaci. U každé přijaté reference uložit soubor, kontrolní součet a zobrazený stav. Nové rozložení vyžaduje vlastní schválený obraz.
2. Ze schváleného obrazu připravit skutečné produkční vrstvy. Pergamen, rukavice, políčko a smaltovaný medailon musí zachovat kresbu a proporce reference. Je-li potřeba čistý podklad či průhlednou vrstvu, vytvořit ji v ImageGen s touto referencí a ověřit ji složením zpět. Čísla, příklady, výsledky, hitboxy a výběr modulu ovládá herní logika. Převzít stejné zdroje pro všechny stavy.
3. V Playwrightu opakovat shodný stav s pevným zadáním, odpověďmi, vybavením, stavem mapy a okamžikem animace. Ověřit WebGL 1280 × 720 a tabletový Canvas 1024 × 768. Pro tablet srovnávat herní plochu ve stejném měřítku a umístění. Doložit běžný stav, hover, stisk, návrat mimo cíl, deaktivaci a dokončení. Každý snímek porovnat vedle schválené reference a v překryvu, včetně tvarů, mezer a hierarchie.
4. **Každá viditelná odlišnost blokuje přijetí.** Opravit hru a pořídit nový snímek. Záměrná odchylka vyžaduje nový návrh z ImageGen a výslovné schválení autora. Výchozí snímek z Playwrightu ani úspěšný test se nesmí vydávat za schválenou referenci.
5. S vypnutým zvukem a skrytými slovy požádat dítě, aby v aréně ukázalo, co má spočítat, ve zkoušce ukázalo kolik úloh zbývá a v zahradě našlo jednu hádanku i průchod bez návodu. Zaznamenat první volbu a každé váhání. Funkčně ověřit jednu evidenci odpovědi, zachované poškození a odměny, individuální výběr modulu a shodu značek s kliknutím ve všech místnostech. [Přejímka pro malé děti](UI_PRE_READER_GATES.md)
