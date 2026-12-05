# Mělčina — světelnost řas, návrh v2

Datum: 2. prosince 2026. **Schváleno autorem „j, to je super“ a zapojeno do lokální hry.**

Úprava reaguje na příliš tmavé, kontrastní řasy v průchodu z Mělčiny do
Zvonice. Stíny mají modrozelené světlo vody, místní kontrast a ostré žluté
odlesky jsou tlumenější. Kříž zůstává čitelný bez textu i zvuku.
První pokus byl příliš zářivý; je archivován v sousední složce
`voda-v4-shallows-light-v1`, není určený k zapojení.

## Podklady

- [Detail z ImageGen po osazení do původního otvoru](02-melcina-zvonice.png)
- [Připravená průhledná vrstva](02-melcina-zvonice-layer.png)
- [Nezávislá reference celé scény](candidate-scene.png)
- [Původní neupravený výstup ImageGen](imagegen.png)
- [Úplný prompt a vstupy](PROMPT.json)
- [Stav, geometrie a kontrolní součty](reference.json)
- [Kompozice a kontrola nezměněného okolí](compose.mjs)

Metoda: vestavěný nástroj `image_gen`, režim úpravy osvětlení.
Výstup byl stejnoměrně zmenšen na původní výřez 288 × 320 a osazen přes
**naprosto stejnou alfa masku** jako současná produkční vrstva. Všechny pixely
mimo otvor pocházejí z původního pozadí. Počet změněných pixelů mimo otvor: 0;
změněných hodnot masky: 0. Předchozí schválené reference nebyly přepsány.

## Náhled před schválením

V samostatném testovacím profilu se změnila pouze textura jednoho existujícího
objektu v paměti prohlížeče. Produkční soubory, katalog ani layout změněny nebyly.
Host zůstal na (976, 360), 288 × 320, depth −5, uniformní scale 1.
Databáze není pro tento náhled potřebná: místní syntetický profil, zachycené
účtové a ukládací API. Není závislý na neaplikovaných migracích.

Zvuk byl vypnutý před načtením hry: music = voice = effects = 0 v AudioDirector.
Slovní popisky byly skryté, animace zastavené na stejném snímku.
Desktop: viewport i canvas 1280 × 720.
Tablet: viewport 1024 × 768, canvas 1024 × 576.

Reference pochází z ImageGen a původního pozadí; nebyla nahrazena snímkem hry.
Srovnání v identickém browserovém měřítku má na obou zařízeních největší
odchylku 1/255 na kanál (zaokrouhlení alfa kompozice).
Vizuálně prohlédnuto vedle sebe i v 50% překryvu: obrys a kameny se shodují,
uvnitř nejsou prázdné spáry; nový odstín nevytváří zářící portál.
Čitelný kříž vysvětluje zavřený průchod bez dlouhých textů a bez zvuku.
Rozsah této kontroly je pouze světelnost zavřeného průchodu v Mělčině,
nikoli nové schválení všech stavů vodního světa.

Prohlédnuté snímky:

- [Před / návrh v reálné scéně](../../../../artifacts/underwater-shallows-light-v2/before-after.png)
- [Desktop](../../../../artifacts/underwater-shallows-light-v2/desktop-candidate.png)
- [Tablet](../../../../artifacts/underwater-shallows-light-v2/tablet-candidate.png)
- [Desktop: reference / hra / překryv](../../../../artifacts/underwater-shallows-light-v2/desktop-reference-runtime-overlay.png)
- [Tablet: reference / hra / překryv](../../../../artifacts/underwater-shallows-light-v2/tablet-reference-runtime-overlay.png)
- [Číselné porovnání](../../../../artifacts/underwater-shallows-light-v2/pixel-comparison.json)
- [Odečet nastavení ze hry](../../../../artifacts/underwater-shallows-light-v2/runtime-readback.json)

Po zachycení snímků byly zavřeny všechny tři testovací kontexty i prohlížeč
nástrojem `browser_close`. Další testy spouštět postupně, bez zvuku a vždy
po dokončení uzavřít prohlížeč, včetně neúspěšného běhu.

## Zapojení a závěrečná kontrola

Autor 2. prosince potvrdil konkrétní pravou variantu v2 slovy „j, to je super“.
Schválení je uloženo v `reference.json`. Původní v4 reference zůstala zachovaná.
Produkční PNG má SHA-256 `346ff41e735af9f152298dcb5beaf648400a3887cf9bb90a39658110777c71b8`.

Generátor `scripts/build-underwater-gates-v4.mjs` nyní čte schválenou korekci
pro tento jediný průchod, ověřuje reference, kontrolní součty, původní výřez
i totožnou alfa masku. Produkční manifest odkazuje na novou referenci.
V balíku se změnilo pouze PNG Mělčiny a manifest; dalších 13 PNG je bitově
shodných s předchozí verzí. Compositor odmítne přepsat schválený návrh.

Načítání assetů: 15/15 existujících testů prošlo. Playwright MCP načetl běžnou
produkční texturu, bez podstrčení návrhové vrstvy, a ověřil desktop i tablet
ve WebGL i Canvasu. Zavřený průchod je `hint`, během rozpouštění `none`,
po něm `enter`; 12 fragmentů drží původní polohu a reveal receipt vzniká jednou.
AudioDirector měl všechny tři kanály nulové od bootu. Používal se jediný
testovací prohlížeč postupně pro oba renderery; je zavřený.

Prohlédnuté výsledné obrázky:

- [Zavřeno, oba rozměry a renderery](../../../../artifacts/underwater-shallows-light-v2/integrated/closed-contact.png)
- [Otevírání a otevřeno](../../../../artifacts/underwater-shallows-light-v2/integrated/transition-open-contact.png)
- [WebGL desktop: reference / hra / překryv](../../../../artifacts/underwater-shallows-light-v2/integrated/webgl-desktop-comparison.png)
- [WebGL tablet: reference / hra / překryv](../../../../artifacts/underwater-shallows-light-v2/integrated/webgl-tablet-comparison.png)
- [Canvas desktop: reference / hra / překryv](../../../../artifacts/underwater-shallows-light-v2/integrated/canvas-desktop-comparison.png)
- [Canvas tablet: reference / hra / překryv](../../../../artifacts/underwater-shallows-light-v2/integrated/canvas-tablet-comparison.png)
- [WebGL audit](../../../../artifacts/underwater-shallows-light-v2/integrated/webgl-audit.json)
- [Canvas audit](../../../../artifacts/underwater-shallows-light-v2/integrated/canvas-final-audit.json)
- [Kontrola assetů](../../../../artifacts/underwater-shallows-light-v2/integrated/assets.log)
- [Pixelové porovnání](../../../../artifacts/underwater-shallows-light-v2/integrated/pixel-comparison.json)

Schválený výřez vizuálně odpovídá běžící hře. Neprůhledné pixely samotných
řas mají na desktopu v obou rendererech nulový rozdíl. WebGL má v celé
scéně maximum 1/255, Canvas maximum 2/255 v barevném kanálu; drobné
rozdíly v nezměněném pozadí nejsou v prohlédnutém srovnání viditelné.
Kontrola Canvasu výslovně čekala i na dokončení nástupního fade.
Geometrie, osvětlení výplně a přechod při otevření nemají zbývající
viditelnou odchylku v tomto rozsahu.
