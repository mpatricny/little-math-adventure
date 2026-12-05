# Bojová tabule

30. listopadu 2026. Autor schválil vystředěný ukazatel hrdiny bez meče, útok mazlíčka, obranu a způsob zobrazení bonusů a výsledku. Následující přehledy ukazují také [schválenou variantu s mečem v řadě](../mec-v4/README.md). [Schválená cechovní zkouška](../zkouska-v1.png) má vlastní podobu s políčky.

## Co dítě vidí při počítání

![Jeden, dva a tři příklady hrdiny bez meče a s dodatečnou otázkou meče](../mec-v4/pocty.png)

Každý zářez patří jednomu skutečnému příkladu. Trojúhelník ukazuje ten právě zadaný. Vyplněný jantar znamená správnou první odpověď, světlý křížek v tmavém zářezu chybu. Blesk zůstane přímo v zářezu úlohy, za kterou hráč získal rychlostní bonus. Ikona meče má samostatné místo v řadě za všemi zářezy hrdiny. Hned napravo od meče je zářez pro jeho úlohu. Oba jsou vidět už před prvním příkladem.

V předchozím nákresu měla levá pozice uvolnit prostor nad příkladem. Malý ukazatel se ale vejde na společnou osu tabule i při třech úlohách a meči. Hrdina tak sleduje příklad a stav tahu jediným pohledem nahoru. Na ploše 1280 × 720 leží střed **celé viditelné skupiny** na x = 640 a její vodorovná osa na y = 123. Celá skupina se centruje i při jednom zářezu. Na tabletu 1024 × 768 je střed x = 512. Zářezy jsou pasivní. Odpovědi dítě vybírá na známých dřevěných tlačítkách.

[První jediná úloha](stavy/utok-1.webp) · [Druhá ze dvou](stavy/utok-2.webp) · [Třetí ze tří](stavy/utok-3.webp) · [První úloha s vybaveným mečem](../mec-v4/stavy/mec-zacatek.webp) · [Blesk, chyba a další úloha](../mec-v4/stavy/tah-s-chybou.webp)

## Jak vypadá konec tahu

![Stejné tahy bez rychlostního bonusu a s ním, včetně meče, tlapky a bloku](../mec-v4/vysledky.png)

Po vyhodnocení poslední úlohy se na pravém konci objeví osmihranná pečeť s jediným celkovým číslem. Během počítání je místo nad příkladem věnované pouze skutečným úlohám. Při odhalení výsledku se řada rozšíří kolem stejného středu. Výsledek i všechny zářezy zůstanou viditelné, dokud dítě nestiskne tlačítko pro pokračování. Při vypnutých animacích se okamžitě zobrazí stejný konečný stav.

| Situace v návrhu | Běžná odpověď | Rychlá odpověď |
|---|---|---|
| Tři základní úlohy o síle 1 | [Celkem 3](stavy/utok-bezny.webp) | Jeden blesk dá [celkem 4](stavy/utok-bonus.webp). Tři blesky dají [celkem 6](stavy/utok-tri-blesky.webp). |
| Tři základní úlohy a železný meč o síle 2 | [Celkem 5](../mec-v4/stavy/mec-bezny.webp) | Blesk na poslední úloze meče dá [celkem 6](../mec-v4/stavy/mec-bonus.webp). |
| Démonek o síle 2, jedna jeho vlastní úloha | [Tlapka a výsledek 2](stavy/mazlicek-bezny.webp) | [Tlapka, blesk a výsledek 3](stavy/mazlicek-bonus.webp) |
| Železný štít o síle 2 proti úderu za 3 | [Zablokováno 2](stavy/obrana-bezna.webp) | [Zablokováno 3](stavy/obrana-bonus.webp). Výsledek dosáhl celé síly příchozího úderu. |

U obrany červená čepel směřuje dolů a nese sílu příchozího úderu. Číslo uvnitř modrého štítu ukazuje základní sílu bloku. Na výsledkové pečeti je počet bodů, které zastavila právě odpověď hráče. U štítu síly 2 proti úderu za 1 už běžná odpověď zastaví vše. I rychlá odpověď v tom případě končí pečetí **1** a obyčejným vyplněným zářezem. [Obrana před odpovědí](stavy/obrana-zadani.webp) · [Plný blok bez dalšího přínosu rychlosti](stavy/obrana-strop.webp) · [Chybný blok za 0](stavy/obrana-nula.webp)

Po chybě zůstanou dříve získané body v celkovém součtu. Hrdina se silou 12 může mít tři úlohy po čtyřech bodech. Číslo tak může být vyšší než počet vyplněných zářezů. [Jedna správná a jedna chyba](stavy/utok-2-chyba.webp) · [Celý útok za 0](stavy/utok-nula.webp) · [Dvouciferný výsledek 12](stavy/utok-dvouciferny.webp)

## Napojení po schválení

1. Vzít pořadí a zdroj úloh z kompletní sady, kterou obdrží společný MathBoard. Hrdina dostává až tři základní otázky. Vybavená zbraň může přidat svoji otázku i k jedné nebo dvěma. Mazlíček má vlastní tah s jednou úlohou a vlastní součet. To platí i pro druhého hráče a jeho mazlíčka. [Sestavení tahu](../../../../src/scenes/BattleScene.ts) · [Rozdělení síly mezi úlohy](../../../../src/systems/CombatAttackSystem.ts)
2. Po přijetí první odpovědi předat pohledu výsledek a skutečně připsaný bonus. Současná aréna přizná útoku jeden bod za samostatnou správnou odpověď rychlejší než osobní referenční čas. Potřebuje aspoň pět platných dřívějších měření příslušného učiva. U štítu rychlost porovnává hra s prahem zvládnutí dané úlohy a může zdvojnásobit základní blok nejvýše do výše úderu. Hra již vrací příznak pro skutečně zvýšený blok. [Osobní bonus](../../../../src/systems/PersonalBattleBonuses.ts) · [Výpočet bloku](../../../../src/systems/ShieldBlockSystem.ts)
3. Pro útok zobrazit výsledný součet z tabule včetně skutečných vah meče, mazlíčka, složitějších úloh a přiznané rychlosti. Pro obranu převzít množství zablokované odpovědí. Další účinky připravené runy a zbroje cíle se uplatní ve scéně při zásahu. V ukázce s mečem ukáže pečeť sílu 6, i když zbroj tvora následně zadrží dva body. [Společná tabule](../../../../src/ui/MathBoard.ts) · [Vyhodnocení zásahu](../../../../src/systems/CombatDamageSystem.ts)
4. V `MathBoardArtLayout` v `scenes.json` definovat vystředěný host ukazatele. Pozici, hloubku a bezpečný prostor přečíst přes SceneBuilder. Rozložit v něm dynamické zářezy a pečeť podle skutečné délky sady. Při převodu použít schválené obrazové vrstvy, zachovat jejich poměr stran. Čísla vykreslit za běhu. Spodní duplicitní řadu bojových značek nahradí horní zářezy. Zachovat portrét aktivního dítěte, výukové ukázky, klávesnici, dálkové ovládání a stávající potvrzení. [Vykreslování MathBoardu](../../../../src/ui/mathboard/MathBoardView.ts) · [Editor scén](../../../../public/assets/data/scenes.json)
5. Po pauze či načtení obnovit vyřešené zářezy i případnou poslední pečeť z uložené sady, prvních odpovědí a jejich zpětné vazby. Vyhodnocení odměny zůstává jednorázové. Při změně hráče, přechodu na samostatný tah mazlíčka nebo na obranu se použije nová sada. [Kontrolní bod tabule](../../../../src/ui/mathboard/checkpoint.ts)

## Obrazové podklady a přejímka

Pergamen, symboly i stavy zářezů vznikly v ImageGen podle skutečné obrazovky. Pro každý náhled jsme tytéž vrstvy sestavili nad odpovídajícím stavem skutečného MathBoardu. Příklady, odpovědi a hodnoty pocházejí z izolovaného průchodu v Playwrightu se zadanými časy odpovědí. Počty, části štítu a konečná síla tak odpovídají hernímu výpočtu. [Původní obrazové vrstvy a zadání](zdroje/ZADANI.md) · [Kontrolní součty, pořadí úloh a výsledky jednotlivých návrhů](reference.json)

Na tabletu jsme prohlédli nejdelší řadu s mečem a rychlou obranu. V samostatném náhledu se skrytými slovy a vypnutým zvukem jsou současně vidět již získaný blesk, chyba, třetí úloha na řadě a čekající meč. [Náhled beze slov](../mec-v4/kontrola-beze-slov.webp) · [Meč na tabletu](../mec-v4/stavy/tablet-mec-3.webp) · [Rychlá obrana na tabletu](stavy/tablet-obrana-bonus.webp)

Pro převzetí budoucí implementace zachytit stejné stavy na desktopu i tabletu a porovnat je vedle sebe i v překryvu se schválenými obrazy. Každý viditelný rozdíl blokuje přijetí. Při dětském playtestu ověřit, kam dítě sáhne pro odpověď, který zářez přiřadí meči a kde najde sílu dokončeného tahu. [Přejímka pro děti před čtením](../../../UI_PRE_READER_GATES.md)
