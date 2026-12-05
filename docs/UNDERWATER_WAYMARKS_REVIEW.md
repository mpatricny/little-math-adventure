# Vodní značení — implementace a nezávislé review

30. listopadu 2026. Návrh `voda-v1.png` autor schválil k implementaci. Implementoval GPT‑6.1 Sol xhigh; výrobní grafiku, následné code review a samostatnou kontrolu v Playwright MCP provedl root.

**Funkčně zapojeno do hry. Celková vizuální přejímka zůstává otevřená.** Schválení návrhu není zaměněno za schválení implementace. Žádný commit, push ani deployment nebyl proveden.

**Následné připomínky autora, 30. listopadu 2026: v1 vizuálně nevyhovuje.** Autor označil chybné blokády, opačný směr pravých perlových cest, zbytečné značky u truhel a středovou cestu nad vchodem s opakováním přes dveře. Předchozí review tyto problémy podcenilo; nejde jen o níže uvedené rozdíly v nasvícení a vegetaci. Dosažitelnost malého nezakrytého kousku cíle není správný layout. Autor následně schválil [návrh opravy v2](UNDERWATER_WAYMARKS_V2_IMPLEMENTATION.md) a tři ImageGen reference. Integraci, nové testy a zbývající vizuální rozdíly k 1. prosinci 2026 popisuje [review v2](UNDERWATER_WAYMARKS_V2_REVIEW.md). Následující výsledky popisují pouze historickou kontrolu v1.

## Co je zapojené

- Všech 11 místností, 25 východů a dvě neovladatelná příjezdová ústí. Značky jsou vidět již v klidu a vycházejí ze stejného stavu jako skutečné kliknutí.
- Otevřená cesta má šipku a perly, dostupný předmět ruku, skutečné opakování kruhovou šipku, boj meč a odpočinek srdce. Vybraná truhla ani dokončený zvon nenabízí neexistující novou hádanku.
- Zamčené průchody přehrazují řasy. Dotyk ukáže skutečnou podmínku krátkým obrazovým efektem; odstraněno původní slovní vysvětlování hledání pečetí.
- Pozice, velikosti a hloubky značek i překážek mají samostatné hosty v `scenes.json`. Obrázky zachovávají poměr stran. Klikací kořen se při stisku nepohybuje, oba viditelné cíle přední mušle a zadní brány zůstávají dosažitelné.
- Opakování používá původní hádanky a nepřidává podruhé odměnu. Kooperace čte hostův svět, návštěvníkovi nevyrábí postup.

## Nálezy review a opravy

1. Ruka překrývala perlu ve staré poloze mušle. Mušle má nyní vlastní výřez z předlohy, editorovou polohu 645/503 a nepřidává se přes ni druhá perla.
2. Světlo kreslené nad předmětem měnilo barvu perly. Světlo předmětů je pod kresbou; u dvojice hlídačů pod oběma postavami.
3. Při aktivním hráči B mohl blocker použít jiný svět než značka. Obě vrstvy nyní používají společný výsledek `underwaterHotspotState(worldPlayer)`.
4. Zvýraznění zablokovaného předmětu bylo neviditelné. Krátký efekt nyní vzniká přímo u tohoto předmětu, bez falešné dostupné ikony.
5. Prověřeno zrušení stisku při odtažení a otevření knihy, změna dostupnosti, odstranění starých tweenů a zachování staršího uživatele `UnderwaterHotspot` v cechu.
6. Závěrečný Canvas test odhalil příliš brzký testovací dotyk: kniha již hlásila zavření, ale její vstupní vrstva ještě dobíhala 130ms fade. Pointer trace doložila zachycení dotyku touto vrstvou. Test nyní čeká na její skutečné skrytí a klepne právě jednou; herní kniha se neměnila. Tři opakování prošla.

Po opravách nebyl zjištěn další funkční blokátor v kontrolovaném rozsahu. To není tvrzení o celém dosavadním vodním obsahu nebo zbytku hry.

## Výrobní reference a vizuální kontrola

Původní schválený obraz i jeho hash zůstaly zachované v [referenci](design-drafts/playtest-mathoria-padani-voda/voda-v1-vrstvy/reference.json). [Výrobní skript](../scripts/build-underwater-waymarks-v1.mjs) používá přesné výřezy ruky, vstupu, mušle a dvou řas. Dřívější generované extrakce řas byly odmítnuty kvůli odlišnému tvaru. Všechny kulaté účely mají stejný původní rámeček a spodní perlu; ImageGen dodal čistý smalt a nové symboly. Aktivní stavy zachovávají totožnou alfu a geometrii. [Prompty](design-drafts/playtest-mathoria-padani-voda/voda-v1-vrstvy/PROMPTS.json), [výrobní vrstvy](../public/assets/ui/underwater-waymarks-v1/manifest.json).

Root prohlédl všechny místnosti před odemčením i po něm na WebGL 1280 × 720 a Canvas 1024 × 768. Zahrada navíc prošla kontrolou běžného stavu, hoveru, stisku, pointer-out, skrytých slov a vypnutého zvuku. Prošel i skutečný dotyk hádanky, její vyřešení, opakování a následný průchod zadní branou. Na tabletu mají kořeny cílů nejméně 44 CSS px. V kontrolovaných světových stavech není třeba číst; nadpisy mají 1–3 slova, značky se obejdou bez slov. Přímý playtest s dítětem tento technický průchod nenahrazuje a v této práci neproběhl.

Prohlédnuté důkazy (katalogové kontakty zachycují průběžné kontroly; soubory `*-final.png` poslední doladění vrstev):

- [Zahrada, desktop](../artifacts/underwater-waymarks-review/garden-desktop-final.png) a [tablet](../artifacts/underwater-waymarks-review/garden-tablet-final.png).
- [Předloha vlevo, hra vpravo](../artifacts/underwater-waymarks-review/approved-vs-runtime.png), [překryv](../artifacts/underwater-waymarks-review/approved-runtime-overlay.png); [tablet vedle předlohy](../artifacts/underwater-waymarks-review/approved-vs-tablet.png) a [tabletový překryv](../artifacts/underwater-waymarks-review/approved-tablet-overlay.png).
- [Všechny zamčené místnosti](../artifacts/underwater-waymarks-review/blocked-rooms-desktop-contact.png), [odemčené místnosti](../artifacts/underwater-waymarks-review/all-rooms-desktop-contact.png), tabletové [odemčené](../artifacts/underwater-waymarks-review/all-rooms-tablet-open-contact.png) a [zamčené](../artifacts/underwater-waymarks-review/all-rooms-tablet-blocked-contact.png) stavy.
- [Tabletové interakční stavy](../artifacts/underwater-waymarks-review/tablet-states-contact.png), finální [opakování v zahradě](../artifacts/underwater-waymarks-review/tablet-restored-final.png) a [zvonice s příjezdovými proudy](../artifacts/underwater-waymarks-review/tablet-hub-final.png).

**Zbývající vizuální omezení:** hlavní vrstvy jsou převzaté z předlohy a polohy zarovnané, ale celý obraz ještě není totožný. V porovnání zůstávají rozdíly v okolním nasvícení, drobné vegetaci uvnitř průchodů a kresbě/okamžiku animace postavy. Nejsou prohlášeny za schválené výjimky. Podle autorova pravidla o každé viditelné odlišnosti tím zůstává celková vizuální přejímka otevřená; screenshot hry nenahradil schválený ImageGen. Otevřené body předchozí bojové a zkouškové přejímky se tím také nemění.

## Ověření

Před testováním ověřena závislost na DB: tato změna je klientská a nepotřebuje novou migraci. Stávající rozpracovaná migrace se neaplikovala. Testy používají izolované fiktivní profily, nikoli skutečné hráčské savy.

| Kontrola | Výsledek |
|---|---|
| Podvodní unit a layout testy | 136 testů / 14 souborů prošlo |
| Samostatný root průchod stavů a layoutu | 15 testů / 2 soubory prošlo |
| Načítání assetů včetně obou řas | 15 testů prošlo |
| Browser | Všech 5 scénářů úspěšně ověřeno; opravený Canvas scénář navíc 3/3 opakování |
| TypeScript | Stejných 134 původních chyb; root porovnal celé normalizované seznamy, žádná nová |
| Pilot build | Prošel |

[Příkazy a logy implementátora](../artifacts/underwater-waymarks/verification.json). Root logy jsou v `artifacts/underwater-waymarks-review/`: `review-unit.log`, `review-assets.log`, `review-build.log` a `review-browser.log`. Poslední z nich poctivě uchovává i nalezené selhání načasování knihy; jeho opravu dokládá `artifacts/underwater-waymarks/pointer-fixed-canvas.log` a tři pointer trace. První lokální pokus navíc nedokázal spustit Chromium v sandboxu; stejný příkaz poté běžel mimo sandbox. Není to chyba hry.
