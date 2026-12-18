# Obchody ve třech městech

## Interaktivní zkouška

Příkaz `node docs/design-drafts/shop-touch-v3/preview/build.mjs` sestaví z aktuálních herních scén a grafiky samostatný soubor `artifacts/obchody/Obchody.html`. Lze jej otevřít přímo v prohlížeči. Výběr města podporuje jednoho i dva hráče. Každý začíná s částkou 1 000, v Kamenohradě také s výbavou ze Silverpondu. Uložení funguje výhradně v paměti. Zpět vrací na výběr měst a nová návštěva začíná od začátku.

Lokálně lze spustit `node docs/design-drafts/shop-touch-v3/preview/serve.mjs`. Odkazy `#mathoria`, `#silverpond` a `#kamenohrad` vedou přímo do příslušného obchodu. Přípona `/dva` vybere dva hráče. Volba `--wifi` umožní na čtyři hodiny přístup ke stejnému souboru i ze soukromé domácí sítě přes náhodný odkaz vypsaný při spuštění. Server neposkytuje žádné další soubory.

## Schválené předlohy

- [Mathoria v3 z Nano Banana](mathoria.jpg) určuje podobu pokladny i pro Silverpond. Podle schválené úpravy jsou obě větší tlačítka přípravy pod výbavou a cena je přímo u vybraného předmětu. Silverpond má vlastní dílnu. Ceny a výbava pocházejí z herního katalogu.
- [Kamenohrad v1](../shop-touch-v1/kamenohrad.png) zachovává vlastní zbrojnici, zbrojířku, šikmou tabulku hodnot a červený smalt.

## Snímky ze hry

Snímky výběru prvního meče po odjetí ukazatele z tlačítka Koupit, 1280 × 720.

| Mathoria | Silverpond | Kamenohrad |
| --- | --- | --- |
| [![Mathoria](runtime-mathoria.webp)](runtime-mathoria.webp) | [![Silverpond](runtime-silverpond.webp)](runtime-silverpond.webp) | [![Kamenohrad](runtime-kamenohrad.webp)](runtime-kamenohrad.webp) |

## Dotyk a placení

Každá hodnota má stálé místo. Klepnutí přesouvá jeden kus, klepnutí v misce ho vrací. Přetahování funguje oběma směry. Odložení mimo cílovou oblast přesun zruší. Při prvním výběru ukáže průsvitná mince cestu do misky. Ukázka nic nezaplatí.

Rozměry dotykových ploch v CSS pixelech při zobrazení hry přes celou šířku 640 × 360.

| Město | V peněžence | V misce | Koupit |
| --- | --- | --- | --- |
| Mathoria a Silverpond | 66 × 66 | 44,5 × 44,5 | 191 × 55 |
| Kamenohrad | 63 × 63 | 51 × 51 | 181 × 51 |

Rozpracovaná platba patří pouze k návštěvě obchodu aktivního hráče. Při chybné platbě se krátce zobrazí porovnání částek a mince se vrátí. Teprve správná částka za dostupné vylepšení změní zůstatek. Kamenohrad předává navíc nabídku za příběhový žeton. Kontrola nároku i dokončení nákupu probíhají ve společné scéně.

Zlatý reproduktor vyvolá nápovědu v Mathorii a Silverpondu. V Kamenohradě se klepá na zbrojířku. Zde má vestavěná scéna pouze zvukové efekty, takže rada používá obrázky bez mluveného slova.

## Podklady a světlo

V [projektu ve Flow](https://flow.google.com/project/67875a6b-7986-4e88-8910-a0b90d05ecc7) vznikly návrh, samostatné [části rozhraní](props.jpg), [ikony ve dvou stavech](icons.jpg) i mapy. Příkaz `node docs/design-drafts/shop-touch-v3/layers.mjs` z kořene projektu obnoví průhledné vrstvy v `public/assets/ui/shop/` a souřadnice v `src/data/shop-relief.json`. Pozice a velikosti čte hra ze scén. Texty a čísla vykresluje přímo na příslušné plochy, včetně perspektivy tabulky v Kamenohradě.

| Podklad | Hloubka | Normály |
| --- | --- | --- |
| Mathoria | [mapa](mathoria-depth.jpg) | [mapa](mathoria-normal.jpg) |
| Silverpond | [mapa](silverpond-depth.jpg) | [mapa](silverpond-normal.jpg) |
| Části rozhraní | [mapa](props-depth.jpg) | [mapa](props-normal.jpg) |

Kanály R a G nesou složky X a Y normály, B nese hloubku. Z dopočítá hra. `ShopLighting.ts` skládá místnost a pevné části rozhraní do jedné mapy. Přepočítává jen okolí dotyku či ukazatele, nejvýše zhruba 30krát za sekundu. Po 900 ms od posledního pohybu odlesk zhasne. Při omezení pohybu je vypnutý. Kamenohrad používá své vlastní mapy, plameny a světlo v `revize/varianty/dilny/svetlo.js`.

## Kontrola 18. prosince 2026

- V Playwright MCP byly zkontrolovány původní snímky v `artifacts/shop-touch/mcp/` pro `mathoria`, `silverpond` a `k02`. Zahrnují výchozí stav, výběr, najetí, stisk, opuštění tlačítka, tablet 1024 × 768 a zobrazení bez slov a zvuku.
- V `artifacts/shop-touch/` jsou dotykové průchody při 640 × 360 pro Canvas a WebGL. Kontrola zahrnovala misku se všemi hodnotami, neplatnou i přesnou platbu, dokončení nákupu a vyvolání rady. V `artifacts/shop/` jsou navíc stavy přípravy a střídání hráčů.
- Testy lze spustit příkazem `npm run test:e2e:shop`. Používají zkušební postavy a lokálně sestavenou zbrojnici. Rozměry a dotyk byly ověřeny v emulaci Chromia. Ergonomie na fyzickém telefonu s dětmi zatím ověřena nebyla.
