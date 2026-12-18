# Obchody ve dvou

Autor 18. prosince 2026 přijal [rozložení pro Mathorii](../shop-touch-v4/mathoria.png)
a [návrh pro Silverpond](../shop-touch-v4/reference.png) s úpravou barev podle
okraje tlačítka KOUPIT. Pro Kamenohrad požádal o zachování původního přepínače.
Horní poloha ukazatele many a mincí vychází z předchozího požadavku.
Na přání autora používají všechny tři obchody červenou šablonu ZPĚT z Kamenohradu.

## Podklady

[Barevný návrh](reference.webp) a [samostatné vrstvy](layers.webp) vznikly
v [Nano Banana 3 ve Flow](https://flow.google.com/project/67875a6b-7986-4e88-8910-a0b90d05ecc7).
Skript `layers.mjs` bere zelenou ze spodní části smaltu a zlato z horního lemu
skutečného `public/assets/ui/shop/buy.webp`. Zachovává světla a stíny kresby.
Výsledkem jsou průhledné soubory `switch-frame.webp`, `switch-idle.webp`
a `switch-lit.webp`. Oba stavy šipek mají stejnou siluetu.

Portrét odpovídá oblečení aktivní postavy. Jméno a portrét dodává hra.
Při stisku se plocha pohne se všemi vrstvami, zásahová oblast zůstává na místě.
Rozměry a pozice určuje `shopPlayerSwitch` v datech scény. V Kamenohradě
ovládá původní smalt místní rozložení zbrojnice.

Z kořene projektu lze obnovit vrstvy a poté sestavit lokální interaktivní ukázku.

```sh
node docs/design-drafts/shop-touch-v5/layers.mjs
node docs/design-drafts/shop-touch-v3/preview/build.mjs
```

Soubor `artifacts/obchody/Obchody.html` obsahuje všechny prostředky.
Přípony adres `#mathoria/dva`, `#silverpond/dva` a `#kamenohrad/dva`
otevírají dvojici zkušebních postav. Údaje zůstávají v paměti stránky.

## Kontrola ve hře

Snímky běžící hry zachycují Adu s prvním vybraným mečem a prázdnou miskou.
Slouží také jako náhledy v nabídce ukázky. Původní návrhy jsou uložené zvlášť.

| Obchod | Přepínač | Návrat |
| --- | --- | --- |
| [Mathoria](runtime-mathoria.webp) | Portrét a zlaté šipky | Červené ZPĚT z Kamenohradu |
| [Silverpond](runtime-silverpond.webp) | Portrét a zlaté šipky | Červené ZPĚT z Kamenohradu |
| [Kamenohrad](runtime-kamenohrad.webp) | Fialový smalt se sluncem a měsícem | Červené ZPĚT |

V Chromiu proběhlo vizuální porovnání vedle sebe i v překryvu při 1280 × 720
a 1024 × 768. Hra zachovává vlastní písmo, kresbu postav a dynamické světlo.
Ve zbrojnici je ukazatel nahoře vlevo od šikmé tabulky, všechny hodnoty zůstávají volné.
Při skrytých slovních popiscích a vypnutém zvuku jsou vidět šipky, portrét či
znak hráče, mince, měšec a návratová šipka.

V `artifacts/shop-switch/mcp` jsou místní snímky výchozího stavu, zvýraznění,
stisku, opuštění tlačítka a přepnutí na Borka. V `artifacts/shop-touch` jsou
snímky chybné platby, správné částky i nákupu. Při šířce 640 CSS pixelů měří
celý přepínač 138 × 44 pixelů, ve zbrojnici 144 × 44. V Mathorii a Silverpondu
se dlouhé jméno zkrátí výpustkou před šipkami. Testy pokryly WebGL i Canvas
a přepnutí s nedokončenou platbou. Mobilní a tabletové rozměry jsou emulované.
