# Audit načítání a stability na tabletu — 6. 12. 2026

Navazující implementace po vydání 0.1.20 je evidovaná v
[záznamu stabilizace z 7. 12.](TABLET_STABILITY_PROGRESS_2026_12_07.md).
Níže zůstávají původní výsledky auditu, nikoli stav po těchto opravách.

**Výsledek: současnou verzi nelze označit za ověřeně robustní pro tablet.**
Podařilo se reprodukovat zablokovaný start, neobnovené načítání po přechodné
chybě a spuštění menu s chybějící grafikou. Při průchodu regiony navíc zůstává
v paměti přibližně 654 MiB nekomprimovaných textur. To je významné riziko pro
tablet; konkrétní ukončení procesu Chromu na zařízení hráček zatím doložené není.

Tento výstup je **audit a návrh stabilizace**, nikoli její implementace nebo vydání.
Samotné měření neměnilo herní zdroje. Navazující lokální opravy vstupu do
katakomb a zobrazení přípravy výbavy jsou popsané odděleně v
[záznamu oprav](TABLET_FOLLOWUP_FIXES_2026_12_06.md); neřeší ještě níže uvedené
problémy načítání a paměti. Produkce, databáze a skutečné uložené hry zůstaly
beze změny.

## Rozsah a podmínky měření

- Hlášené zařízení: Android / Chrome. Model tabletu a jeho paměť nejsou známé.
- Kontrolovaný produkční build: `pilot-0.1.19`, zdrojový commit
  `13090f261740f55067125c2fc16542491125bd91`, manifest
  `687624ceb6087d816bc44013`, vstupní soubor `index-Bnk53mc4.js`.
- Lokální HEAD `bff676b981aeca4acbf2a7a4ce7d70c2e11fa443` proti tomuto commitu
  nemá další změny herních zdrojů, dat ani serveru; navazují dokumentační změny.
- Testy běžely v izolovaném Chromium s produkčním `dist/pilot`, převážně
  1024 × 768, DPR 2, dotyková emulace. Jde o desktopový proces, nikoli fyzický Android.
- Síťové poruchy se vkládaly na lokálním serveru. Rodinné API bylo nahrazené
  testovací odpovědí; nepoužíval se účet ani uložené hry hráček.
- Před testy byla zkontrolovaná závislost na databázových migracích. Tyto
  klientské testy žádnou novou databázovou migraci nepotřebují.
- Poruchové testy startu běžely bez service workeru a s Canvas rendererem:
  pokrývají první návštěvu / nekontrolovanou stránku. Paměťový průchod používal
  WebGL a diagnostický odkaz na Phaser pouze v HTTP odpovědi testovacího serveru;
  service worker byl vypnutý kvůli změně hashe této odpovědi.
- Samostatná kontrola skutečného webu dosáhla menu za 1,28 s bez JS chyby
  na zdravém připojení. Rodinné API bylo také izolované a service worker vypnutý.
  Tento výsledek nevyvrací výpadky na zařízení ani problémy při hraní.

## Doložené poruchy startu

| Situace | Pozorovaný výsledek | Příčina / místo opravy |
|---|---|---|
| Rodinné API nepošle hlavičky | Menu až po 10,50 s; běžný kontrolní start 1,61 s | `main.ts` čeká na `startFamilySaves()` před vytvořením hry |
| API pošle 200 a hlavičky, tělo odpovědi nedokončí | Po 13,10 s stále žádný canvas, menu ani obnova | `FamilySaves.call()` zruší timeout po hlavičkách; následující `response.json()` nemá deadline |
| Jednorázová 503 na dynamický `pilotScenes` JS | Po 8,11 s technická chyba přes celou obrazovku, bez obnovy | Nezachycený neúspěšný import v `main.ts`, globální overlay v `index.html` |
| Katalog `textures.json` vyčerpá opakování 503 | Testovací značka hlásí `MenuScene`, ale obrazovka je plná zelených chybových bloků | `BootScene` pokračuje bez validace katalogů; chybějící katalog znamená pro kontrolu závislostí prázdnou množinu |
| Nedokončené tělo `ui-element-templates.json` | Po 8,09 s canvas existuje, menu a možnost obnovy chybí | `UiTemplateLoader.load()` nemá timeout |
| Jednorázová 503 obrázku pozadí menu | Po 8,12 s ruční tlačítko „Znovu“, bez automatického dokončení | Současná obnova obrázků nepřeklene tuto přechodnou chybu |
| Obrázek pošle hlavičky, ale ne celé tělo | Po 8,10 s bez menu; tlačítko obnovy není viditelné | Používaný Phaser loader má výchozí `timeout = 0` |

Časy u zaseknutých případů jsou délky pozorování, nikoli konečné timeouty hry.
Absenci časového limitu potvrzuje také kontrola implementace. Jednorázová 503
JSON katalogu se naopak zotavila; není pravda, že selže každé opakování.
Jednorázová chyba šablon byla zalogovaná a spolknutá, menu v tomto konkrétním
případě vypadalo správně — dopad na další obrazovky tím ověřený není.

Relevantní zdroje:
[main.ts](../src/main.ts), [FamilySaves](../src/systems/FamilySaves.ts),
[BootScene](../src/scenes/BootScene.ts),
[UiTemplateLoader](../src/systems/UiTemplateLoader.ts),
[SceneAssetPlugin](../src/systems/SceneAssetPlugin.ts), [index.html](../index.html).

## Paměť grafiky

Součet `width × height × 4` unikátních Phaser TextureSource v jednom průchodu:

| Stav | Odhad RGBA dat textur |
|---|---:|
| Menu | 16 MiB |
| Menu po 10 sekundách přípravy | 22 MiB |
| První město | 463 MiB |
| Obchod → zpět do města → aréna | 463 MiB |
| Boj | 507 MiB |
| Silverpond | 569 MiB |
| Podvodní mělčina → zvonice | 654 MiB |
| Návrat do prvního města | **654 MiB** |

Samostatný studený vstup z menu přímo do Silverpondu dosáhl 372 MiB.
Při těchto přechodech se v desktopovém testu nevyskytla nezachycená JS výjimka.
Nejde o měření celkové RAM procesu, skutečně alokované GPU paměti ani o důkaz
konkrétního Android OOM. Další kopie obrázků, framebuffer, zvuk a JS se do odhadu
nepočítají. Nelze také tvrdit neomezený únik: doložené je hromadění při vstupu
do dalších regionů a nevrácení této paměti při návratu.

Příčina je přímo v současné politice:

1. `SceneAssetPlugin.queueSceneTextures()` při vstupu do města přidá závislosti
   **všech jeho budov**. V Mathorii šest dalších scén, v Silverpondu pět.
2. `AssetPreparation` omezuje jen **spekulativní** přípravu. `ready()` položky
   odstraní z rozpočtu, ale jejich textury ponechá ve společné cache Phaseru.
   Globální rozpočet rezidentních textur a uvolňování nepoužívaných regionů chybí.
3. Generátor závislostí prochází i pomocné komponenty a varianty animací;
   podvodní scéna staticky zahrnuje data všech podvodních místností. Některé
   filtry už existují, ale výsledný pracovní soubor zůstává příliš velký.
4. Jediné starší spritesheety mají přibližně 49 MiB (`rune-fox-sheet`), 42 MiB
   (`spritesheet--40--sheet`), 36 MiB (`spritesheet--38--sheet`) a 30 MiB
   (`spritesheet-zyx-sheet`). Zůstávají načtené také pod vodou.

Menší WebP soubor sám o sobě tento problém nevyřeší: dekódované rozměry zůstanou
stejné. Je potřeba snížit počet současně držených textur a u největších listů
posoudit rozlišení, prázdnou plochu a rozdělení podle skutečně používaného pohybu.

Zdroje: [AssetPreparation](../src/loading/AssetPreparation.ts),
[town-scenes](../src/loading/town-scenes.ts),
[generátor závislostí](../scripts/scene-assets.mjs).

## Další rizika potvrzená v kódu

Tato část rozlišuje implementační rizika od výše skutečně vložených poruch.

- **Aktualizace čeká na celý obsah.** Manifest má 801 souborů / 188,04 MiB.
  Při aktualizaci `offline-worker.mjs` vyžaduje úplnou novou cache před aktivací;
  nezměněné soubory může převzít ze staré. Neznamená to pokaždé stáhnout
  188 MiB ze sítě, ale chybějící soubor z dosud nenavštívené části hry může
  zadržet celou aktualizaci. První instalace na celý obsah nečeká.
- **Pozadí nemá společnou prioritu s přechodem.** Vstup do scény zastaví
  náhradní `DownloadQueue`, nikoli běžící dvě stahovací větve service workeru.
  Již běžící spekulativní požadavek se znovupoužije bez skutečného povýšení
  priority. Míru zpomalení na konkrétní Wi-Fi je ještě potřeba změřit.
- **Některé cesty assetů jsou přepisované mezi vydáními.** Rozpracovaná stará
  stránka s neúplnou cache může potřebovat starý soubor, který na původní URL
  už není. Kontrola hashe správně odmítne cizí verzi, ale nevytvoří chybějící
  starý obsah. Samotné zachování staré místní cache nestačí.
- **Podvodní obnova má další příznak chyby.** `UnderwaterRoomScene` nastaví
  `loadFailed` při libovolném `loaderror`; úspěšné opakování ve společném loaderu
  příznak nevymaže. `create()` tak může znovu ukázat chybu i po zotavení.
  Tento konkrétní dvojitý průchod obnovou zatím nebyl reprodukovaný v prohlížeči.
- **Synchronizace účtu může obnovit stránku i mimo menu.** Některé větve
  `FamilySaves.refresh()` volají `location.reload()` bez `atMenu()` (například
  pozdější navázání rodiny nebo ztráta členství). Je to možný zdroj dojmu pádu;
  není doložené, že právě nastal hráčkám. Při opravě nesmí zůstat dostupná data
  cizího/odhlášeného účtu ani pokračovat zápisy do jeho úložiště.
- **Produkční diagnostika nerozliší příčinu.** Obecné `runtime_error` má
  fingerprint `window`; chybí typ a místo výjimky. `asset_error` neuvádí
  neúspěšný asset, HTTP stav a pokus. Podrobnější diagnostika zařízení je jen
  ve vývojovém buildu. Z auditu nebyly získané skutečné crash logy tabletu.
- `AudioDirector` také uchovává dekódované zvuky po dobu života hry bez
  celkového rozpočtu; velikost této složky se zde neměřila.

Stávající obnova ztraceného WebGL kontextu již existuje v
[rendererRecovery](../src/utils/rendererRecovery.ts). Nenavrhovat druhou
paralelní implementaci; doplnit měření a ověřit zachování stavu při její obnově.

## Navržené pořadí oprav

### 1. Odstranit zaseknutí a falešně úspěšný start — blokuje další vydání

- Oddělit vykreslení a lokálně dostupné menu od síťové synchronizace účtu.
  Zachovat ověřený rodinný namespace a lokální kopii; při nejisté identitě
  bezpečně pozdržet změny profilů, nikoli celou vizuální odezvu hry.
- Přidat celkový deadline přes hlavičky **i tělo**, bounded retry s backoffem,
  zrušení po opuštění scény a opakování po návratu sítě. Týká se API, šablon,
  katalogů, obrázků a načítání kódu; konkrétní limity odvodit i od velikosti souboru.
- Před vytvořením scény validovat povinné katalogy, schémata a šablony. Prázdná
  množina závislostí po selhání katalogu nesmí znamenat „připraveno“.
- Sjednotit obnovu chyb ve společném loaderu a odstranit staré příznaky selhání.
  Dočasná chyba se má nejprve zotavit automaticky. Trvalý problém musí skončit
  v použitelném stavu s obrazovou akcí, ne v nekonečném čekání či zelených blocích.
- Zachytit selhání dynamického importu; používat kontrolovaný postup obnovy
  správné verze. Neopakovat nekonečně tutéž neúspěšnou module URL ani reload.
- Rozlišit chybu vedlejší služby od fatální chyby hry. Globální technický text
  nesmí překrýt fungující hru při každé nezachycené vedlejší promise.

### 2. Zavést skutečný rozpočet paměti — blokuje další vydání

- Počítat **všechny rezidentní textury**, nikoli jen spekulativní. Přidat
  vlastníky/refcounty pro aktivní scény a sdílené UI; neaktivní regiony uvolňovat
  podle stáří použití. Ošetřit také odkazy globálních animací, probíhající
  dekódování, souběžné scény, návraty a opakovanou registraci animací.
- Vstup do města nesmí vyžadovat dekódování všech budov. Nezbytné jsou viditelné
  město, aktuální hráči a UI. Nejpravděpodobnější další scéna se připravuje postupně.
- Zúžit závislosti podle aktuální místnosti, party, viditelné podoby lišky
  a skutečného střetnutí. Změřit největší spritesheety při reálné velikosti
  na tabletu, připravit úspornější verze se zachováním proporcí a animace.
- První navržený rozpočet: **nejvýše 192 MiB RGBA textur celkem** na tabletové
  cestě. Jde o výchozí cíl pro implementaci, nikoli ověřenou bezpečnou hranici
  každého Androidu. Finální rozpočet musí potvrdit měření na cílovém zařízení;
  pokud se pracovní sada nevejde, upravit assety místo zvýšení limitu naslepo.
- Oddělit diskovou cache komprimovaných souborů od RAM/GPU. Přidat rozpočet
  dekódovaného zvuku. Po opakovaných cestách má využití dosáhnout stabilní hladiny.

### 3. Připravovat nejbližší krok během hraní

- Jedna fronta priorit pro popředí, nejbližší navazující scénu a vzdálený obsah.
  V popředí nesmí čekat požadavek za stahováním nepotřebné budoucí kapitoly.
- Stahování bytů a dekódování plánovat odděleně; dekódovat v malých dávkách
  podle času snímku, síťové a paměťové situace. Při skrytí stránky práci pozastavit.
- Předat scénu teprve po připravení jejího nezbytného obsahu. Při nečekaném
  pomalém vstupu zachovat dosavadní obraz a jasnou krátkou obrazovou odezvu;
  zabránit dvojím akcím a zastavit časovače úloh po dobu přechodu.
- Plné offline stažení celé hry může pokračovat nízkou prioritou. Nesmí být
  podmínkou běžného startu, přechodu nebo nového vydání.

### 4. Bezpečné verze a obnova stavu

- Obsahově hashované nebo verzované URL i pro veřejné JSON/grafiku, se
  zachováním předchozích vydání na serveru. Běžící dokument používá jeden manifest.
- Aktivace verze vyžaduje konzistentní startovní sadu; úplná offline připravenost
  je oddělený stav. Při nedokončené aktualizaci zůstává použitelná stará verze.
  Nevyprázdnit všechnu cache jako univerzální opravu.
- Automatické změny verze a bezpečné změny rodinné synchronizace provádět
  v určeném klidovém bodě. Ztrátu přístupu k účtu řešit okamžitým zastavením
  synchronizace a bezpečným odpojením dat, bez jejich přepsání jiným profilem.
- Auditovat checkpointy a idempotentní odměny. Obnova ztraceného kontextu,
  uspání nebo reload nesmí ztratit potvrzenou odměnu ani ji přidat podruhé.

### 5. Diagnostika a povinné ověření

- Zapnout malý omezený produkční záznam přechodů, fáze loaderu, verze,
  renderovacího režimu, asset klíče, HTTP stavu, opakování a ztráty kontextu.
  U JS chyby typ a normalizované místo; ne raw URL s tokeny, jména dětí nebo save.
  Uchovat poslední body i přes nečekané obnovení stránky. Teprve podle nich
  přisoudit konkrétní restart OOM, JS výjimce, ztrátě kontextu nebo řízenému reloadu.
- Stejný produkční artefakt testovat s prázdnou, částečnou a starou cache;
  503, přerušeným i visícím tělem, offline/online, plným úložištěm a návratem
  ze spánku. Přidat opakované přechody oběma regiony, boj, výhru, katakomby
  a perlu včetně ověření uloženého výsledku po obnově.
- Pro nový recovery vzhled platí ImageGen reference a schválení konkrétního
  návrhu podle AGENTS.md. Technické opravy závislostí, retry a paměti na nový
  návrh čekat nemusejí. Nové ovládání musí fungovat beze čtení i bez zvuku.

## Podmínky přijetí opravy

Jde o navržené release gates, **dosud nejsou splněné**:

1. Každý výše vložený výpadek skončí automatickým zotavením nebo použitelnou
   obnovou v konečném čase. Nula nekonečných loaderů, zelených missing-texture
   bloků a neobsloužených výjimek. Připravenost znamená správně vykreslenou scénu.
2. Nedostupné rodinné API neblokuje první vizuální odezvu hry. Už uložený a
   oprávněně dostupný lokální profil lze použít bez čekání na síťovou synchronizaci.
3. Předem připravené běžné přechody mají na cílovém tabletu navržený p95 pod
   300 ms bez celoplošného loaderu. První studený start a nepředvídaný vstup
   do nestažené oblasti se měří zvlášť, nejsou zahrnuté do této metriky.
4. Celková paměť textur drží schválený rozpočet. Po nejméně 20 kolech
   město → boj → Silverpond → pod vodu → město dál systematicky neroste.
5. Nejméně 90 minut skutečného hraní na fyzickém cílovém Androidu / Chromu,
   včetně uspání a návratu: **nula pádů, nevyžádaných restartů, ztracených
   potvrzených odměn a poškozených uložených her**. Desktopová emulace tento
   bod nenahrazuje. Přetrvávající pád vydání blokuje.
6. Obrazová kontrola desktop/tablet, Canvas/WebGL a poruchových stavů podle
   [UI_PRE_READER_GATES](UI_PRE_READER_GATES.md). Technický odstavec z nynějšího
   `boot-error` je doložené nesplnění této brány.
7. Release vznikne z ověřeného commitu a neměnného tagu na GitHubu, přes
   schválenou GitHub cestu. Současné nasazení se tímto auditem nemění.

## Důkazy a omezení dosavadních testů

Lokální ignorovaný adresář `artifacts/stability-audit-2026-12-06/` obsahuje
`startup-probe.mjs`, `startup-faults.json`, `startup-extra-faults.json`,
`texture-probe.mjs`, `textures.json`, `cold-silverpond.json` a screenshoty.
Sondy slouží k reprodukci tohoto buildu, nejsou ještě obecnou release sadou.

Vizuálně prohlédnuté stavy: `chunk-transient-503.png` (technický text bez
obnovy), `boot-catalog-exhausted-503.png` (zelené bloky),
`templates-transient-503.png` (menu v tomto případě správně),
`production-tablet-menu.png` (zdravé menu). Samotná značka `data-scene` ani
prázdný seznam JS výjimek rozbitou grafiku spolehlivě neodhalí.

Existující `scripts/check-intro-loading.mjs` při auditu nejprve skončil na
zastaralém kliknutí `(640, 330)`; aktuální tlačítko je na `(640, 390)`.
Screenshot ukázal zdravé menu. Tento timeout není započítaný jako chyba hry.
Pro další měření vznikla izolovaná kopie testu s opravenou souřadnicí,
beze změny aplikace. Definitivní výsledek je zaznamenaný v doplnění níže.

Při 2 MiB/s a latenci 60 ms opravený průchod došel přes komiks na místo pádu,
zotavil přerušený přenos obrázku, dokončil cache 801/801 a offline znovu otevřel
město bez JS výjimky. Následující kontrola přesné shody save selhala pouze na
legitimně přibývajícím `player.playTime` a `timestamp`; ostatní pole byla shodná.
Další pokus s normalizací těchto dvou polí uvízl v `BandSelectScene` před
komiksem. Příčina tohoto druhého timeoutu není uzavřená, takže **celý existující
intro/offline smoke není označený za prošlý** a navazující offline WebGL krok
nebyl dokončený. Součástí stabilizace musí být také spolehlivější test skutečného
ovládání, bez zastaralých souřadnic a porovnávání běžících časových metadat.

Produkční databázové záznamy chyb se v auditu nepodařilo získat: dostupné
připojení mířilo na privátní Railway hostname nedostupný z tohoto prostředí.
Žádný databázový dotaz ani změna se neprovedly. Přesná příčina konkrétního
hlášeného pádu tedy zůstává otevřená; prokázané chyby načítání a nepřiměřené
držení textur ale mají vlastní reprodukci a opravu lze zahájit nezávisle.
