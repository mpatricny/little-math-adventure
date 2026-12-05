# Druhý playtest: implementace a nezávislé review

Datum: 30. listopadu 2026. Implementátor: GPT‑6.1 Sol, xhigh. Hlavní agent provedl nezávislé čtení změn, předal nalezené opravy zpět implementátorovi, připravil výrobní vrstvy a kontroloval skutečnou hru pomocí Playwright MCP.

**Stav: implementace a code review dokončené; celková vizuální přejímka zůstává otevřená.** Funkční kontroly prošly. Zbylé výtvarné rozdíly a nepokryté schválení jsou uvedeny níže; úprava není označená za finálně vizuálně přijatou ani nasazenou.

## Implementovaný rozsah

- Bojová lišta obsahuje skutečnou kompletní sadu, 1–3 zářezy hrdiny, meč ve stejné řadě a jeho vlastní zářez. Skupina se centruje podle skutečně nakreslených hranic. Po poslední odpovědi se přidá celkové číslo. Zářez představuje úlohu, nikoli jeden bod poškození.
- Útok mazlíčka má vlastní tlapku; obrana ukazuje příchozí úder, sílu štítu a skutečný blok. Blesk označuje užitečně přiznaný rychlostní bonus. Nula i dvouciferné poškození zůstávají viditelné.
- Zkouška má jednu celou horní řadu pro skutečných 8/10/12/14 otázek, bez spodních šesti značek a zlomku. Výsledky se skládají z globálního pořadí zkoušky a lokální první odpovědi bez duplicity.
- Padání zůstává na nejnižším dostupném početním modulu do jeho osobního Velmistra nebo Legendy. Potom přejde o modul dále, pokud je dostupný. Nevstupuje do uzamčené mezery. Používá pouze dvě známá čísla, `+` nebo `−` a neznámý výsledek. Náhled i doplnění balíčku používají stejná osobní data.
- Vodní svět zůstává v samostatném návrhu. Tato implementace nemění jeho interakce.

Zadání a schválení: [předání implementátorovi](PLAYTEST_IMPLEMENTACE_PREDANI.md), [celkový plán](PLAYTEST_UTOK_ZKOUSKY_PADANI_VODA.md), [meč v4](design-drafts/playtest-mathoria-padani-voda/mec-v4/README.md), [zkouška v1](design-drafts/playtest-mathoria-padani-voda/zkouska-v1.png).

## Nálezy code review a opravy

| Nález | Oprava a ověření |
| --- | --- |
| Pokročilé umístění hráče mohlo po omezení na binární sčítání/odčítání vrátit prázdnou sadu; původní odběr dereferencoval chybějící úlohu. | Návrat k dosaženému jednoduššímu učivu, konzervativní základní sčítání pro poškozený starý profil a bezpečné ukončení při zcela chybějící sadě. Testována pásma A–H a poslední dostupný modul. |
| Přímý vstup starého profilu do Padání bez inicializovaného mastery mohl použít původní banku podle úrovně. | Solo explicitně inicializuje vlastní mastery. Kooperace používá vlastní data nebo vlastní migraci každého uloženého profilu. Browser ověřuje přímý vstup úrovně 6 bez mastery, A1/A2 pro dva různé hráče, aktuální otázku, náhled i doplnění. |
| Centrovaná lišta s lichou šířkou byla proti referenci o pixel vlevo; pečeť měla o pixel jiné umístění. | Zaokrouhlování sjednocené se schválenými kompozicemi a znovu zachycené všechny dotčené stavy. |
| Systémové písmo pro konečné číslo se lišilo od schválené kresby; změna rodiny sama nestačila. | Malý číselný bitmapový font z téhož lokálního textového rendereru jako reference. Runtime skládá číslo z jednotlivých glyfů, žádná hotová čísla ani AI lettering. Ověřeny původní rozměry, alfa, víceciferné skládání a opakované použití atlasu. |
| Rozteč 67 ve zkoušce dávala krajním políčkům jiné umístění. | Rozteč 66,5 a osa 163,5 podle normalizované předlohy; stejné rozměry i u 14 úloh. |

Po opravách nezůstává v prověřeném funkčním rozsahu otevřený nález závažnosti P1/P2. Kontrola zachovala první odpovědi, bonusy, jedno dokončení sady, obnovení checkpointu a původní společný výpočet poškození po obraně cíle. Starší checkpointy mohou postrádat novou volitelnou hodnotu `speedDamage` a nadále projdou validací.

Review porovnávalo změny se snapshotem před předáním, nikoli s celým dlouhodobě rozpracovaným pracovním stromem. Lokální snapshot je mimo repo v `/private/tmp/lma-playtest-20261130-review/before`, aby Vitest nesbíral kopie testů. Seznam souborů: [implementation-files.json](../artifacts/playtest-implementation-review/implementation-files.json).

## Ověření

Před testy zkontrolována závislost na migracích: řešené cesty jsou klientské, novou databázovou migraci nevyžadují. Migrace mastery starého profilu je klientská. Browser testy izolovaly ukládání a API od skutečných profilů. Nebyla čtena ani upravována Eliina uložená hra.

| Kontrola | Výsledek |
| --- | --- |
| Cílené unit testy postupu, kooperace, porovnávání, osobních bonusů a boje | 124 prošlo, 11 souborů |
| Finální layout a checkpoint po doplnění fontu | 9 prošlo |
| Prostředky scén a číselný atlas | 16 prošlo |
| Browser: porovnávání a cechovní zkouška, WebGL + Canvas | 4 průchody prošly |
| Browser: zdroje útoku, skutečný vstup do boje, obnova odpovědí, zkoušky 8/10/12/14 a přechod 6 → 7 | 4 průchody prošly; boj opakován po změně fontu |
| Browser: Padání bez mastery a osobní kooperace | 2 průchody prošly |
| Finální produkční pilot build | Prošel, 6,62 s |
| TypeScript proti výchozímu stavu | Stejných 134 existujících diagnostik; žádná nová v upraveném kódu |
| Produkční offline manifest | Obsahuje číselný atlas i všechny čtyři stavy políček zkoušky |

Logy a přesné rozdělení běhů jsou v [implementation-verification.json](../artifacts/playtest-implementation-review/implementation-verification.json). Širší kontrola `pilot-content` stále eviduje známý nesouvisející rozdíl v očekávaném seznamu médií Silverpond. Není vydávána za zelenou. Celá testovací sada celého repozitáře nebyla opakována.

## Nezávislé vizuální review

Hlavní agent pořídil v Playwright MCP 26 odpovídajících desktopových bojových stavů. Úlohy a odpovědi prošly skutečným MathBoardem v BattleScene; výsledný obrázek nebyl dodatečně upravován. Další snímky zachycují tabletový Canvas při 1024 × 768 a skutečný GuildScene po dvou odpovědích se stejným zadáním jako návrh.

Prohlédnuté porovnávací listy mají vlevo referenci a vpravo skutečnou hru:

- [Boj, list 1](../artifacts/playtest-implementation-review/header-pairs-1.png): mazlíček, 1/2/3 úlohy s mečem, konečné výsledky, počátek sady a obrana.
- [Boj, list 2](../artifacts/playtest-implementation-review/header-pairs-2.png): rychlý blok, omezení příchozím úderem, nula, chyba, 1/2/3 úlohy hrdiny.
- [Boj, list 3](../artifacts/playtest-implementation-review/header-pairs-3.png): běžný výsledek, jeden a tři rychlostní bonusy, 12 bodů a nulový výsledek.
- [Tabletové bojové hlavičky](../artifacts/playtest-implementation-review/tablet-header-pairs.png).
- [Celá zkouška](../artifacts/playtest-implementation-review/exam-full-pair.png), [detail horní řady](../artifacts/playtest-implementation-review/exam-header-pair.png), [tabletová zkouška](../artifacts/playtest-implementation-review/screenshots/tablet-exam-approved-state.png).

Zkontrolovány i 50% překryvy, zejména [meč a bonus](../artifacts/playtest-implementation-review/overlays/mec-bonus.png), [rychlý blok](../artifacts/playtest-implementation-review/overlays/obrana-bonus.png), [dvouciferný výsledek](../artifacts/playtest-implementation-review/overlays/utok-dvouciferny.png) a [zkouška](../artifacts/playtest-implementation-review/overlays/exam-header.png). Geometrie a kresba schválených bojových variant po opravách odpovídají; samotné automatické pixelové metriky nebyly použity jako schválení vzhledu.

Kontrolní součty 36 uložených referenčních souborů zůstaly nezměněné, včetně archivovaných starších variant. Aktivní reference pro meč je výhradně v4; starší zavěšený meč nebyl použit jako cíl. Náhledy hry nejsou nahrazené za schválené reference.

### Otevřené vizuální body

1. **Zkouška:** při těsném porovnání zůstává odlišná kresba čisté horní plochy pergamenu a drobné rozdíly v odstínu/okrajích opakovaných prázdných polí. Výrobní řada používá jeden společný výřez prázdného pole, zatímco ImageGen předloha má mezi jednotlivými poli malé malířské rozdíly. Polohy, počty, stavové značky a odstranění původního panelu odpovídají. Vzhledem k výslovnému pravidlu autora je tento bod stále otevřený; funkční testy jej neuzavírají.
2. **Tři a více číslic:** ochrana proti přetečení zvětšuje celou pečeť rovnoměrně podle skutečné šířky čísla. Nemění schválené jedno- a dvouciferné stavy. Pro tuto krajní variantu ale není schválená vlastní obrazová reference, a proto není vizuálně přijatá.

K úplnému vizuálnímu uzavření je nutné odstranit rozdíly u zkoušky nebo získat výslovné schválení revidované ImageGen předlohy; stejně tak doložit a schválit krajní větší pečeť. Tento dokument neuděluje takové schválení za autora.

## Pre-reader kontrola

Pro změněné stavy aplikovány [UI_PRE_READER_GATES.md](UI_PRE_READER_GATES.md). Lišty nepřidávají žádný slovní návod; role, výsledky, chyba a postup jsou obrázkové. [Snímek bez slov a se ztlumeným zvukem](../artifacts/playtest-implementation-review/screenshots/bez-slov-a-zvuku.png) zachovává srozumitelnou volbu i stav sady. Neproběhl nový lidský dětský playtest.

Prohlédnuty skutečné stavy odpovědí normal/hover/pressed/pointer-out, chyba, správný výsledek a dokončení v [runtime snímcích](../artifacts/mathboard-runtime/review). Společný MathBoard a dosavadní velké vztahové znaky zůstaly zachované. Texty zadání mají konstruktorové `resolution: 2` a shodné rozlišení zdrojové textury; stavové číslice používají nativní bitmapové glyfy. Pauza zabránila nové odpovědi a obnovení checkpointu nepřiznalo bonus podruhé. Statické hosty jsou v `scenes.json`, jejich pozice i hloubka se čtou přes SceneBuilder.

Nebyly provedeny commit, push ani nasazení.
