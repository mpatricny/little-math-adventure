# Vodní průchody v3 — výplň otvorů a přední vrstvy

2. prosince 2026. **Návrh k vizuálnímu schválení; v3 zatím není zapojená do hry.** Autor odmítl sedm detailů z přehledu se všemi zavřenými průchody a výslovně povolil opravit i pozadí a vyčlenit předměty do přední vrstvy. Zvon může být animovaný. Původní reference v1/v2 se nepřepisují.

**Následná korekce autora:** výtvarný směr v3 vyhovuje, změněná geometrie dveří není přijatá. Autor požádal o návrhy na jednotlivých původních výřezech a vynechání nikdy nezavíraných dveří. Pokračování a přesný rozsah 12 produkčních zámků jsou ve [v4 — detailních návrzích](UNDERWATER_WAYMARKS_V4_DETAILS.md). Následující text zachovává původní návrh v3; novější omezení mají přednost.

## Co bylo špatně

Předchozí kontrola podcenila základní tvar a perspektivu blokád. Volně stojící keř nesedí do vchodu, i když se vejde do obdélníku editorového hostu. Nad listy zůstával modrý oblouk, dole pruh vody a kořeny vypadaly zavěšené před prahem. Stejná bitmapa navíc nemůže pouhým zachováním poměru stran vyplnit současně široký oblouk, úzkou branku a šikmý ovál. Tyto konkrétní chyby nelze uzavřít jako drobné rozdíly v nasvícení.

U zvonice byl host blokády záměrně zmenšený pod zvon. To řeší překryv nesprávným způsobem: skutečný otvor pokračuje za zvonem. V aktuálním `createBellHub()` vzniká interakční cíl a světla, ale samostatný zvon se nevykresluje. Je součástí pozadí `bell-hub-open.webp`. Soubor `bell-instrument.webp` s průhledností existuje, má však jinou zdobnější kresbu a není zobrazený prvkem scény. Není automaticky schválenou náhradou zvonu v nové referenci.

## Návrh pro sedm označených míst

Čísla odpovídají přehledu 11 místností, nikoli pořadí příloh autora.

| Místnost | Oprava | Přední vrstva |
|---|---|---|
| 03 Mělčina | Vyplnit celý pravý vnitřní oblouk, listy až k prahu, odstranit dojem volného keře | Pravé kameny a kamenný práh překrývají řasy |
| 04 Zvonice | Celá výplň za zvonem; drobný levý zadní vchod má vlastní přesnou siluetu | Zvon se závěsem, sloupy a přední hrany schodů |
| 05 Rákosová zahrada | Pravé dveře dosedají na práh a respektují perspektivu; stejný princip u malého středového otvoru | Kamenné ostění, bílá perleťová vegetace a terasa před výplní |
| 06 Zatopený kanál | Samostatná perspektiva a měřítko malé zadní a velké pravé brány | Koleno potrubí a nízká zídka před zadním otvorem |
| 07 Lasturová svatyně | Výplň kopíruje vnitřní hranici úzkého zdobeného otvoru | Celý zdobený kamenný lem a práh |
| 08 Komora proudů | Vlastní šikmá oválná silueta, žádný obdélníkový keř uvnitř oválu | Nepřerušený mosazný oválný rám |
| 10 Brána hlubin | Listy vyplní i vysokou špičku velkého otvoru; kříž navazuje na boky | Oba plastické kamenné sloupky a hrana prahu |

Společná kresba používá dlouhé listy řas v tlumené zelené, hustou plochu a jeden čitelný plochý propletený kříž. Kříž ani kořeny netrčí jako samostatný objekt. Výplň je zasazená za ostěním. Dítě rozpozná zavřený průchod bez textu i bez zvuku.

Výsledky ImageGen a jejich přesné prompty jsou v [adresáři v3](design-drafts/playtest-mathoria-padani-voda/voda-v3/README.md). Návrhy vznikly úpravou skutečných herních snímků, kanonický materiál pro poslední čtyři návrhy vychází z první opravené Brány hlubin. Barevné řasové pásy jsou nová kandidátní kresba, kterou musí autor potvrdit.

## Výrobní postup po schválení

1. Uložit schválení konkrétních obrázků a jejich SHA-256. Plné ImageGen výstupy ponechat beze změny. Nová iterace má nové jméno; žádné přepsání reference screenshotem.
2. Z potvrzené kresby připravit samostatné vrstvy: čistý otvor bez blokády, výplň řas, kříž a předměty/ostění před nimi. Jeden zdroj pro příbuzné tvary; oválný otvor a vysoký oblouk potřebují skutečně odpovídající siluetu, ne neuniformní roztažení jednoho obrázku. Ve vrstvách nejsou HUD, postavy, nepřátelé, popisky ani hit area.
3. Případné opravy pozadí dělat ve schválených oblastech otvorů a oddělovaných předmětů. Před vyjmutím zvonu doplnit čistý podklad i za jeho původní siluetou. Otevření dveří ani natočení zvonu nesmí odkrýt druhý namalovaný zvon, díru, nový obrys nebo přerušenou architekturu.
4. V `scenes.json` zachovat nezávislé hosty průchodů, markerů a perel. Doplnit samostatné hosty výplně, kříže, předního ostění/předmětů a zvonu. Rozměry odpovídají skutečně kreslenému otvoru, nikoli jen dosavadní klikací oblasti. Číst pozici, hloubku, rozměry a pivot přes `SceneBuilder`.
5. Základní pořadí: pozadí → vnitřek otvoru → výplň → kříž → přední ostění/potrubí/zvon → herní aktéři a příslušné UI. Konkrétní depth je editorové číslo u každé vrstvy; nevynucovat jednu hardcodovanou hodnotu pro celý svět.
6. `UnderwaterRoomScene` musí dál vycházet z `underwaterHotspotState(worldPlayer, …)`. Změna kresby nesmí přidat zámky do dosud volných cest, měnit podmínky, odměny nebo kooperaci. Vrstvy blokády mizí společně přes dosavadní jednorázové dokončení; přední zvon/rám zůstává.
7. Samostatné bitmapy zachovávají poměr stran. Přesná alfa může kopírovat vnitřní architekturu; žádná maska neslouží k zakrytí špatně umístěného ovládání. Statická kresba a hit target jsou oddělené, cíle zůstávají stabilní.

## Zvon: navržený pohyb

- Použít přesný zvon ze schváleného návrhu jako přední obrázek. Pozadí za ním je samostatné. Závěs je pevný pivot; zvon nerotuje kolem středu svého obrázku.
- Klid: velmi pomalé kývání přibližně ±0,6° v periodě 5–6 sekund. Bez změny měřítka, deformace nebo pohybu kamery.
- Úspěšný tón / skutečné zazvonění: krátký tlumený pohyb přibližně +5° → −3° → +1° → 0°, celkem asi 0,9 sekundy. Pokud je srdce vyčleněné, může se pohybovat s mírným zpožděním; žádný nový zvuk není potřeba, navázat na existující `water.bell`.
- Medailon ruky, počítadlo tónů a klikací cíl se nepohybují. Krajní natočení musí zůstat uvnitř prostoru mezi sloupy a nekolidovat s UI. Při pauze či zániku scény se tweens ukončí; opakovaný tón nesmí navrstvit nezávislé animace.
- Pohyb je doplněk. I statický zvon a vypnutý zvuk musí vysvětlovat stejnou dostupnou akci. Animace pevného předmětu je běžná runtime rotace; nejde o videoanimaci tvora.

## Rozsah snímků a co se tím neschvaluje

Vstupy jsou výslovný testovací stav „všechno zavřeno“ z 2. prosince: běžná hra má 12 skutečně zamykatelných bran. Ostatní řasové blokády byly pouze dočasné browser vrstvy vložené na autorovo přání pro celkový přehled. Jejich přítomnost na návrhu nepřidává nový zámek do hry. Při výrobní kontrole musí být navíc běžný herní stav samostatně doložený.

ImageGen v plných návrzích mírně překresluje i okolní detaily. To se nesmí automaticky prohlásit za dosaženou shodu s runtime. Při schválení musí být jasné, zda autor přijímá i lokálně změněnou architekturu; výsledné vrstvy a pozadí se pak porovnají proti potvrzenému obrazu. Návrhový kontakt není finální herní screenshot.

## Přejímka implementace

- Před testy znovu zkontrolovat závislost na DB migracích. Pro tuto návrhovou práci nebyly testy ani migrace spuštěny; návrh mění klientskou kresbu, ne datový model serveru.
- Všech sedm opravených míst posoudit na skutečném desktopovém i tabletovém snímku při shodném záběru a postupu. Vedle sebe i v překryvu se schváleným ImageGen. Ověřit zavřeno, odemykání a otevřeno; u zvonu klid a obě krajní výchylky.
- Zkontrolovat návaznost na hrany, perspektivu, práh a přední předměty. Nestačí nenulové rozměry, správný počet vrstev nebo průchod funkčního testu.
- Projít také zbývající čtyři místnosti a všechny skutečné blokády: sjednocení materiálu nesmí zhoršit dosud vyhovující místo.
- Zachovat pre-reader pravidla, perlové směry, truhly bez ikon a oddělené ovládání předmětu a vchodu. Žádné nové dlouhé texty. Znaménka matematiky tato změna nezasahuje.
- Každý zbývající viditelný rozdíl zůstává otevřený podle `AGENTS.md` a `UI_PRE_READER_GATES.md`; autorovo schválení návrhu nenahrazuje Playwright kontrolu implementace.
