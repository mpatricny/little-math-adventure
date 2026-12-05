# Vodní značení v2 — integrace a review

1. prosince 2026. **V2 je zapojená do hry a funkční kontroly prošly. Úplná vizuální přejímka zůstává otevřená kvůli níže doloženým rozdílům proti ImageGen.** Žádný commit, push nebo deploy.

**Připomínky autora, 2. prosince 2026:** sedm detailů blokád vizuálně nevyhovuje. Předchozí kontrola podcenila tvar výplně, nedosednutí na práh, mezery pod obloukem a překrytí předními předměty. Nejde pouze o rozdílnou kresbu listů. Nové návrhy a postup oddělení zvonu/pozadí jsou v [návrhu v3](UNDERWATER_WAYMARKS_V3_DESIGN.md); v3 zatím není schválená ani implementovaná.

Autor schválil tři konkrétní obrázky slovy „dobře, takhle by to šlo, můžeš to zapojit“. Původní soubory a SHA-256 zůstaly v [manifestu schválení](design-drafts/playtest-mathoria-padani-voda/voda-v2/reference.json). Implementaci a regresní testy provedl Sol 6.1 xhigh. Root připravil grafické vrstvy, samostatně prošel kód a vykreslení v Playwright MCP, našel a dotáhl níže uvedené opravy.

## Výsledná změna

- Všech 25 cest má editorové hosty pro samostatné perly a oválnou šipku. Vlevo perly zatáčejí doleva, vpravo doprava, uprostřed vedou rovně. Dvě příjezdová ústí nadále nenabízejí neexistující zpáteční cestu.
- Všech 12 zamykatelných bran má husté řasy a samostatný kříž, zarovnané podle konkrétního otvoru. Hustá vrstva používá dvě překrývající se, nezdeformované kopie původního kelpu. Obě vrstvy mizí při odemčení společně, dokončovací callback a zápis průchodu nastanou jednou.
- Ruka/opakování v zahradě jsou vpravo vedle mušle. Šipka zadní brány je u prahu a její perly uvnitř otvoru. Tělo mušle a značka mají oddělené stabilní klikací cíle, bez klikacího pásu přes prázdno mezi nimi a bez překryvu se zadní bránou.
- Truhly nemají interakční ikonu v žádném stavu ani neviditelný marker cíl. Jejich skutečné zámky, hádanky, jednorázové odměny a kooperace zůstaly zachované.
- Kulaté značky sdílejí rámeček z v2. Opakování používá skutečný vystínovaný symbol z potvrzené předlohy. Normální/aktivní dvojice mají totožnou geometrii a alfu; mění se světlo.

Výroba je reprodukovatelná přes [build-underwater-waymarks-v2.mjs](../scripts/build-underwater-waymarks-v2.mjs). Skript ověřuje schválení a hashe referencí, rozděluje schválenou kresbu a zachovává poměr stran. [Výrobní manifest](../public/assets/ui/underwater-waymarks-v2/manifest.json) obsahuje 17 vrstev včetně společného rámu a zdrojových ikon. Celá generovaná obrazovka nenahrazuje herní pozadí.

## Nálezy nezávislého review

1. **Neviditelná kolize v kanálu.** Klikací plocha truhly zasahovala do vedlejší značky jeskyně o 10 × 9,1 herního pixelu. Samostatný `chestHitHost` 445/575, 112 × 84 odpovídá kresbě a kolizi odstranil. Vizuální poloha truhly se nezměnila.
2. **Odlišný symbol opakování a příliš úzké řasy.** První integrace stále používala ploché C z v1 a jediný úzký keř. Root doplnil v2 rámeček/glyph a hustší výplň z původního assetu bez protažení. Potom se zopakovalo načtení assetů, browser průchody a build.
3. **Body a marker nelze testovat jako jednu unii.** Audit měří jednotlivé skutečně interaktivní cíle. V 11 místnostech, otevřených i zavřených, na obou rendererech nezůstala kolize dvou nezávislých dostupných akcí. Fyzické překrytí hlídky s blokovanou věcí je zvláštní stav: blokovaná věc pouze ukazuje na tutéž hlídku. Regresní test skutečně klepne na meč každé hlídky a ověří vstup do boje.
4. **První desktopový test spojil přesun myši a začátek stisku do stejného herního snímku.** Draggable karta mohla přesun vyhodnotit jako drag. Test nyní odděluje move/down/up skutečným `postupdate` a po každém jediném kliku kontroluje konkrétní vybrané sloty. Produkční puzzle se kvůli testu neměnilo; opakované pokusy o klik nejsou použitým řešením.

Root zkontroloval také změnu stavu během stisku, pointer-out, společný callback obou cílů, vypnutí markeru bez ikony, lifecycle perlových vrstev a tweenů, souběžné rozpouštění obou vrstev, hostův svět při aktivním hráči B, kompatibilitu staršího použití hotspotu a registraci assetů pro studený vstup. Nebyl nalezen další funkční blokátor v tomto rozsahu. Nesouvisející formátování katakombových assetů bylo vráceno; data zůstala shodná.

## Ověření

Před testy byla zkontrolována závislost na DB: změna je čistě klientská a nevyžaduje migraci. Žádná migrace se neaplikovala. Browser fixture před bootem zachytává celé `/v1/`, dev-save API i diagnostiku; použité profily jsou syntetické, skutečné savy nebyly čtené ani měněné.

| Kontrola | Výsledek |
|---|---|
| Podvodní unit testy | 140/140, 15 souborů |
| Po posledním grafickém doladění | cílené v2 testy 4/4 |
| Načtení assetů | 15/15, opakováno pro finální grafiku |
| E2E | finální průchod 6/6; WebGL myš, Canvas dotyk, skutečné solve/replay/truhla/boje/kooperace |
| Pilot build | prošel po finálních vrstvách, 10,27 s |
| TypeScript | root znovu ověřil přesně stejných 134 původních chyb; celý výstup je totožný s předv2 baseline |
| Vrstevné obrázky | 17 hashů ověřeno; všech 6 normal/active párů má stejné rozměry a totožnou alfu |
| Samostatný root Playwright MCP | 44 snímků: 11 místností × otevřeno/zavřeno × desktop/tablet; dále interakční stavy zahrady |

[Logy implementátora](../artifacts/underwater-waymarks-v2/implementation-verification.json), [samostatný root průchod](../artifacts/underwater-waymarks-v2/root-verification.json), [asset a TSC důkaz](../artifacts/underwater-waymarks-v2/root-asset-typecheck.json).

Root navíc skutečně stiskl a odtáhl dotyk na tabletu přes CDP touch události a zopakoval průchod myší. Pohybuje se pouze kresba značky o 2 herní pixely, oba klikací cíle jsou stálé. Pointer-out akci zruší bez otevření puzzle nebo pohybu postavy. Klepnutí na tělo mušle otevře hádanku; klepnutí na zadní bránu vede do `sp_shell_shrine`. Tablet má viewport 1024 × 768, canvas 1024 × 576 v letterboxu a nejmenší dotykový cíl 44 CSS px.

## Prohlédnuté obrázky a pre-reader kontrola

Root prohlédl finální kontakty všech místností i detailní obrazy zahrady a kanálu:

- [Desktop zavřeno](../artifacts/underwater-waymarks-v2/desktop-closed-contact-final.jpg), [desktop otevřeno](../artifacts/underwater-waymarks-v2/desktop-open-contact-final.jpg).
- [Tablet zavřeno](../artifacts/underwater-waymarks-v2/tablet-closed-contact-final.jpg), [tablet otevřeno](../artifacts/underwater-waymarks-v2/tablet-open-contact-final.jpg).
- [Myš: normal/hover/pressed/pointer-out/replay](../artifacts/underwater-waymarks-v2/desktop-interaction-contact.jpg), [tabletové stavy](../artifacts/underwater-waymarks-v2/tablet-interaction-contact.jpg).
- [Zahrada zavřená — skutečná hra](../artifacts/underwater-waymarks-v2/desktop-closed-sp_reed_garden.png), [zahrada otevřená](../artifacts/underwater-waymarks-v2/desktop-open-sp_reed_garden.png), [kanál](../artifacts/underwater-waymarks-v2/desktop-open-sp_sunken_canal.png).
- [Reference / desktop / tablet — zavřeno](../artifacts/underwater-waymarks-v2/reference-desktop-tablet-closed-final.jpg), [otevřeno](../artifacts/underwater-waymarks-v2/reference-desktop-tablet-open-final.jpg), [kanál](../artifacts/underwater-waymarks-v2/reference-desktop-tablet-canal-final.jpg).
- [Prohlédnuté překryvy reference a hry, desktop i tablet](../artifacts/underwater-waymarks-v2/reference-overlays-contact-final.jpg).

Celoplošná porovnání a překryvy jsou uložené jako `{desktop,tablet}-reference-{vs-runtime,overlay}-{closed,open,canal}-final.jpg` ve stejném adresáři. Jednotlivé snímky mají názvy `{desktop,tablet}-{closed,open}-sp_*.png` a audit klikacích ploch `{desktop,tablet}-{closed,open}-layout-final.json`.

Zvuk byl vypnutý a slovní názvy místností skryté. V tomto změněném světovém UI je směr, dostupnost, blokáda i skutečný předmět rozlišitelný obrázky. Nepřibyly žádné dlouhé texty. Změna nezasahuje matematická znaménka ani zadání hádanek. Přímý playtest s dítětem v této práci neproběhl.

## Otevřená vizuální přejímka

**Není prohlášena úplná shoda se schváleným ImageGen.** Prostorové chyby z připomínek autora jsou opravené, ale srovnání stále ukazuje:

- ImageGen zvětšil a překreslil původní zadní oblouk zahrady, zejména v otevřené variantě. Hra má původní menší kamenný otvor; nejde o stejnou geometrii pozadí.
- Hustá výplň používá původní herní řasy. Mají jinou kresbu a jemnost listů/kořenů než regenerované listy v předloze, přestože jejich umístění a role odpovídají opravě.
- V okolní architektuře, nasvícení, kresbě mušle a některých obrysech zůstávají viditelné rozdíly původní hry a generované předlohy. Animovaná pumpa a postava mají navíc vlastní herní snímky; jejich návrhovou kresbu nelze označit za totožný runtime snímek.

Tyto rozdíly nejsou automaticky přijaté výjimky ani důvod přepsat předlohu screenshotem. Podle `AGENTS.md` a `UI_PRE_READER_GATES.md` zůstává vizuální přejímka otevřená do jejich opravy nebo výslovného potvrzení revidované reference autorem. Schválení v2 zůstává schválením návrhu a integrace, ne dodatečným schválením těchto rozdílů.
