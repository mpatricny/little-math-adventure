# Mana a mince ve dvou

Autor schválil [kompaktní V2](v2.png) s umístěním u pravého horního okraje všude kromě kamenohradské zbrojnice. [V1](v1.png) zabírala příliš místa. Oba návrhy vytvořil vestavěný ImageGen podle skutečné herní obrazovky. Zde jsou [zadání V2](prompt-v2.txt) a [zadání V1](prompt-v1.txt).

Hra doplňuje do rámečku portréty a čísla z jednotlivých profilů. První hráčka zůstává nahoře, druhá dole. Zlatý kroužek sleduje aktivní hráčku. Při shodném vzhledu pomáhá i barevné číslo. Blesk označuje manu a mince celkovou hodnotu peněženky v měďácích.

V rozlišení 1280 × 720 má panel 246 × 75 bodů. Při chůzi, v aréně a v běžných obchodech má střed (1145, 47), takže od pravého okraje zbývá 12 bodů. Ve zbrojnici K02 má střed (972, 56). Vpravo tak zůstává vidět tabule s hodnotami mincí a tlačítko pauzy. Umístění určuje prvek `coopResourceHost` v [základních scénách](../../../public/assets/data/scenes.json) a [variantě K02](../silverpond-passage-v4/revize/varianty/obchod/scenes.json).

[Export](export.mjs) ze schválené V2 připraví [rámeček](../../../public/assets/ui/town-hud-a/coop-resources.png), [zlatý kroužek](../../../public/assets/ui/town-hud-a/coop-gold.png) a [bronzový kroužek](../../../public/assets/ui/town-hud-a/coop-bronze.png). Spouští se příkazem `node docs/design-drafts/coop-zdroje/export.mjs` z kořene projektu.

## Vizuální kontrola ve hře

Lokální snímky z Playwrightu ukazují obě polohy rámečku, změnu aktivní hráčky a čitelnost ikon bez zvuku a slov. Referencí pro kresbu a rozměry zůstává V2. Při platbě žetonem se na tácku místo mincí objeví žeton.

| Kontrolovaný stav | Počítač | Tablet |
|---|---|---|
| Zbrojnice, platí druhá | [K02](../../../artifacts/coop-v2/desktop-token-2.png) | [K02](../../../artifacts/coop-v2/tablet-token-2.png) |
| Zbrojnice, platí první | [K02](../../../artifacts/coop-v2/desktop-token-1.png) | [K02](../../../artifacts/coop-v2/tablet-token-1.png) |
| Chůze | [WebGL](../../../artifacts/shop/desktop-webgl-town-coop-wallet.png) | [Canvas](../../../artifacts/shop/tablet-canvas-town-coop-wallet.png) |
| Aréna | [WebGL](../../../artifacts/shop/desktop-webgl-arena-coop-wallet.png) | [Canvas](../../../artifacts/shop/tablet-canvas-arena-coop-wallet.png) |
| Obchod po přepnutí | [Mathoria](../../../artifacts/shop/desktop-webgl-ShopScene-coop-b.png) | [Silverpond](../../../artifacts/shop/tablet-canvas-SilverpondShopMockScene-coop-b.png) |
| Bez slov a zvuku | [WebGL](../../../artifacts/shop/desktop-webgl-coop-without-words.png) | [Canvas](../../../artifacts/shop/tablet-canvas-coop-without-words.png) |
| Cech po přepnutí | [K03](../../../artifacts/coop-v2/desktop-guild.png) | [K03](../../../artifacts/coop-v2/tablet-guild.png) |

Testy v [obchodech](../../../e2e/shop/shop-regression.spec.ts) kontrolují i zůstatky po nákupu. [Testy Kamenohradu](../../../e2e/underwater/kamenohrad-city.spec.ts) otevírají město uvnitř výpravy a ověřují také návrat po obnovení hry. Tabletové snímky pocházejí z emulace s dotykovým ovládáním.
