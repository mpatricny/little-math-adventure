# Vodní průchody v4 — implementace a review

2. prosince 2026. **Schválených 12 detailů je zapojeno do lokální hry.** Autorovo „j, to by šlo, tak to zkus integrovat“ je uložené v [referenci v4](design-drafts/playtest-mathoria-padani-voda/voda-v4-detail/reference.json). Schválené PNG a jejich SHA-256 zůstaly nezměněné. Nasazení na produkci nebylo součástí tohoto kroku.

## Výsledek

Každý skutečně zamykatelný průchod používá vlastní výplň z potvrzeného výřezu. Původní tvar otvoru, ostění, práh, potrubí a květiny zůstávají zachované. Třináct trvale průchozích východů a dvě příjezdová ústí nemají novou blokádu. Podmínky odemykání v `underwater-rooms.json`, odměny a save identifikátory se neměnily.

Zvon má původní malbu v samostatné přední vrstvě. Pod ní je podklad bez napevno namalované kopie, takže při kývnutí nevznikají dva zvony. Horní závěs zůstává pevný; tělo zvonu se otáčí kolem spodního uchycení. Klidový pohyb je ±0,6° za šest sekund; zazvonění 5° → −3° → 1° → 0 trvá 900 ms. Při správné odpovědi a při klepnutí na hotový zvon se spouští stejná animace. Klikací plocha se nehýbe. Po dokončení zvon nemá značku ruky; reaguje jeho viditelné tělo.

## Prohlédnuté screenshoty

| Stav | Desktop 1280 × 720 | Tablet 1024 × 768, herní plocha 1024 × 576 |
|---|---|---|
| Skutečně zamknuté průchody, všech 11 místností | [Přehled](../artifacts/underwater-waymarks-v4/desktop-closed-contact.jpg) | [Přehled](../artifacts/underwater-waymarks-v4/tablet-closed-contact.jpg) |
| Otevřené průchody, všech 11 místností | [Přehled](../artifacts/underwater-waymarks-v4/desktop-open-contact.jpg) | [Přehled](../artifacts/underwater-waymarks-v4/tablet-open-contact.jpg) |
| Reference / hra / překryv, detaily 1–6 | [Porovnání](../artifacts/underwater-waymarks-v4/desktop-reference-comparison-1.jpg) | [Porovnání](../artifacts/underwater-waymarks-v4/tablet-reference-comparison-1.jpg) |
| Reference / hra / překryv, detaily 7–12 | [Porovnání](../artifacts/underwater-waymarks-v4/desktop-reference-comparison-2.jpg) | [Porovnání](../artifacts/underwater-waymarks-v4/tablet-reference-comparison-2.jpg) |
| Všech 12 výplní během otevírání | [Přechod](../artifacts/underwater-waymarks-v4/desktop-transitions-contact.jpg) | [Přechod](../artifacts/underwater-waymarks-v4/tablet-transitions-contact.jpg) |

Root vizuálně prohlédl uvedené přehledy a [neutrální i krajní fáze zvonu](../artifacts/underwater-waymarks-v4/bell-motion-contact.jpg). V detailu nejsou viditelné odchylky geometrie, výplně nebo předních předmětů od schválených obrázků.

Pro přesné porovnání byly vedle běžných herních snímků zachyceny zvlášť stejné vrstvy jako v návrhu: pozadí, výplň, případně přední zvon. Postavy, HUD, atmosférické bubliny a interakční záře nejsou součástí detailní reference a v těchto pomocných záběrech jsou skryté. V normálních přehledech zůstávají. Zvon je porovnán v neutrální fázi. Původní návrh nebyl nahrazen herním screenshotem.

Na tabletu se potvrzená malba škáluje stejným prohlížečem a CSS rozměrem jako canvas. [Pixelové porovnání](../artifacts/underwater-waymarks-v4/pixel-comparison.json) všech 24 detailů má nejvýše **1/255 v barevném kanálu**, tedy zaokrouhlení alfa kompozice, bez rozdílu geometrie. Tato kontrola doplňuje prohlédnutí obrázků, nenahrazuje ho.

## Funkční kontrola a pre-reader gates

- 53 cílených unit testů: průchody, stav interakcí, layout, postup, pečetě a dokončení efektu — [PASS](../artifacts/underwater-waymarks-v4/unit.log).
- 15 testů načítání assetů, včetně všech 12 nových výplní a obou vrstev zvonu při studeném vstupu — [PASS](../artifacts/underwater-waymarks-v4/assets.log).
- 6 Playwright E2E testů: skutečné řešení hádanky, odemykání, replay bez opakované odměny, hover/stisk/zrušení, tabletový Canvas, WebGL, všechny místnosti, truhly a hostův svět v co-op — [PASS](../artifacts/underwater-waymarks-v4/e2e.log).
- Playwright MCP navíc ověřil všech 12 otevření na desktopu i tabletu. Během efektu je akce `none`, fragmenty výplně drží původní polohu. Po efektu je průchod `enter`, výplň není vidět a každý reveal receipt existuje právě jednou. Audity: [desktop 1](../artifacts/underwater-waymarks-v4/desktop-transitions-0.json), [desktop 2](../artifacts/underwater-waymarks-v4/desktop-transitions-1.json), [tablet 1](../artifacts/underwater-waymarks-v4/tablet-transitions-0.json), [tablet 2](../artifacts/underwater-waymarks-v4/tablet-transitions-1.json).
- Skutečné kliknutí na dokončený zvon vyvolalo celý pohyb −3° až 5° na [desktopu](../artifacts/underwater-waymarks-v4/desktop-bell-audit.json) i [tabletu](../artifacts/underwater-waymarks-v4/tablet-bell-audit.json). Prohlédnutá je zavřená i otevřená varianta a obě krajní výchylky, bez pevné kopie nebo ořezu.
- Samostatný nový browser profil ověřil zvon také v [Canvas fallbacku](../artifacts/underwater-waymarks-v4/canvas/bell-audit.json), včetně skutečného kliknutí a všech fází. Prohlédnuté: [zavřený neutrální stav](../artifacts/underwater-waymarks-v4/canvas/tablet-bell-closed-neutral.png) a [otevřený zvon ve výchylce](../artifacts/underwater-waymarks-v4/canvas/tablet-bell-open-ring-right.png). Všechny zvukové kanály byly nulové už při bootu.
- Kontrola podle [UI_PRE_READER_GATES.md](UI_PRE_READER_GATES.md): nové prvky neobsahují text. Výplň s křížem jednoznačně blokuje otvor; po rozpuštění se objeví průchozí otvor a šipka. Zvuk není podmínkou pochopení. Dotykové plochy a směry perel zůstaly zachované.
- Po výslovném pokynu autora má testovací profil `music: 0`, `voice: 0`, `effects: 0`; také opakovaný start testovacího prohlížeče je ztlumený před inicializací hry. Headless E2E Chromium používá `--mute-audio`.
- Pilotní build — [PASS](../artifacts/underwater-waymarks-v4/build.log). TypeScript má [134 dřívějších chyb](../artifacts/underwater-waymarks-v4/typecheck.log); normalizované diagnostiky jsou stejné jako při předchozí v2 kontrole, žádná nová zpráva v upraveném kódu. Netvrdíme zelený globální typecheck.

Před testy byla zkontrolována závislost na migracích. Úprava mění klientské obrázky, layout a animaci; použité unit/E2E testy DB nevyžadují. Prohlížeč používá syntetické izolované savy a interceptuje API i dev-save endpointy. Očekávané 503 odpovědi tohoto mocku nejsou chybou hry; neobjevily se chyby chybějících textur ani herní výjimky.

## Code review

Pozice, rozměry, textura a depth každé výplně jsou v `scenes.json` a runtime přebírá skutečný obrázek ze SceneBuilderu. Používá jednotné měřítko. Umělecká vrstva není odvozená od klikacího obdélníku. Staré samostatné hosty křížů byly odstraněné; potvrzený kříž už je součástí konkrétní výplně. Výplně jsou nad pozadím, pod postavami.

Rozpouštění zachovává polohu fragmentů: předchozí posouvání by s nimi posouvalo i výřezy kolem potrubí nebo zvonu a přemalovávalo okolí. Dokončení dál řídí původní koordinátor s jedním callbackem. Animace zvonu ruší předchozí kývání, při shutdownu zastavuje tweens a nemění vstupní cíle. Přezkoumaná změna nemá zbývající blokující nález v tomto rozsahu.

## Výrobní podklady

[Výrobní vrstvy a hashe](../public/assets/ui/underwater-gates-v4/manifest.json) se balí přes [build-underwater-gates-v4.mjs](../scripts/build-underwater-gates-v4.mjs) a [oddělení zvonu](../scripts/build-underwater-bell-v4.mjs). Jeden doplňkový podklad za zvonem vytvořil vestavěný ImageGen; [zdroj a přesný prompt](design-drafts/playtest-mathoria-padani-voda/voda-v4-detail/production-sources/README.md) jsou uložené v projektu. Původní kamenná architektura a zvon se nepřegenerovávají. Návrhový compositor po schválení odmítne přepsat referenci.

## Následná korekce osvětlení Mělčiny

Ještě 2. prosince autor schválil jemnější nasvícení dveří `02-melcina-zvonice`
slovy „j, to je super“. [Samostatná reference v2 a závěrečná kontrola](design-drafts/playtest-mathoria-padani-voda/voda-v4-shallows-light-v2/README.md)
dokládají zapojení do lokální hry. Generátor i manifest používají tuto variantu;
původní schválený detail v4 zůstává archivovaný. Z ostatních produkčních PNG
se nezměnilo žádné. Obrys, umístění a podmínky otevření se nezměnily.

Nová kontrola: 15/15 asset testů, Playwright desktop/tablet ve WebGL/Canvasu,
zavřeno → rozpouštění → otevřeno. Výsledné snímky byly vizuálně porovnány
se schváleným návrhem vedle sebe a v překryvu. Zvuk byl vypnutý od startu;
jediný testovací prohlížeč byl po kontrole zavřen. Pro tuto výměnu bitmapy
nebyly potřebné databázové migrace ani nový globální typecheck.
