# Opakování nápovědy v2

[Návrh v obchodě](obchod.png) vychází ze snímku `artifacts/playtest-feedback/desktop-webgl-shop-normal.png`. Klepnutí na předmět znovu ukáže dostupnou nápovědu i při vypnutém zvuku.

## Zadání pro vestavěný ImageGen

Create a precise in-game mockup by editing the supplied original screenshot of the Czech children's game shop. Keep the unaltered full 16:9 screenshot at identical framing, preserve all original art, existing headings, prices, shop stock, items and positions. The ONLY change is one standalone GOLD SPEAKER ITEM, a beautiful collectible inventory object, floating in front of the wooden beam immediately right of the ŠTÍTY header centered at x=604 y=60 in the 1280x720 game. Make it 62–68 game pixels across. The silhouette is a VERY CLEAR volume-up loudspeaker icon, a short solid rounded rectangular driver on the left flaring to a wider vertical cone on the right, and two separate curved gold sound wave strokes radiating to its right. Make the loudspeaker and both sound waves a three-dimensional sculpted polished golden treasure in the shop's fantasy game art style, crisp rich warm gold with small bright specular edge highlights and amber dark bronze shaded bevel on the underside, a subtle dark contact shadow for legibility. Fully freestanding gold object, NO button behind it, NO circle, NO disk, no plaque, no frame, no surrounding shape of any kind, NO background glow. Not a musical instrument. Do not cover headings or items. No annotations or callouts, no extra lettering, no other changes. The guide will be invoked by touching this object. This is the scene concept only. Young children who cannot read must understand it visually without speech or written directions. Keep room for large comparison signs when applicable. For the later asset pair use the same size, pose, silhouette and placement, only vary glints, for a stable hit area and a small hover lift inside it. Here keep the actual full shop scene and render a normal idle item only.

## Ovládání a opakování

Pokud je u hráče Zyx, klepnutí na něj nejdřív nabídne novou radu. Po jejím potvrzení ji lze otevřít znovu. Při opakování se nespouštějí dějové kroky, nepřidávají se odměny a neopakuje se potvrzení nové rady.

V obchodě se přednostně ukážou nové ukázky podle vybavení. Když není žádná nová, zlatý reproduktor vybere poslední potvrzenou ukázku, která je stále dostupná. V aréně opakuje vysvobození tvora. Po odchodu Zyxe u vraku připomene cestu do města. V dílně u Pythie se vrací k úvodu nebo k dostupnému rituálu.

## Vizuální kontrola ve hře

Kontrola z 17. 12. 2026 vychází z [pravidel pro malé děti](../../UI_PRE_READER_GATES.md). Referencí je [návrh v2](obchod.png). Obrázky ze spuštěné hry jsou oddělené od reference. Místní snímky z testu jsou v adresáři `artifacts/guide-replay`.

- [Obchod ve hře](../../../artifacts/guide-replay/mcp/shop.png) a [ukázka po klepnutí](../../../artifacts/guide-replay/mcp/shop-help.png) v Playwright MCP. Reproduktor je samostatný zlatý předmět vpravo vedle štítů. Nezakrývá zboží ani jeho cenu.
- [Bez hlasu a popisků](../../../artifacts/guide-replay/mcp/shop-muted.png) zůstávají vidět předměty, směr akce i výsledek.
- [Obchod na tabletu](../../../artifacts/guide-replay/tablet-canvas-ShopScene.png), [stavy předmětu](../../../artifacts/guide-replay/inspection-states.png) a [další scény](../../../artifacts/guide-replay/inspection-guides.png). Kontrola proběhla na ploše 1280 × 720 s WebGL a na dotykovém tabletu 1024 × 768 s Canvas v emulaci. Při najetí, stisku a odjetí zůstává dotyková plocha na místě. Puštění mimo předmět nápovědu neotevře. V dílně je dotyková plocha mimo šipku zpět.
- [Scénáře pro Playwright](../../../e2e/guides/guides.spec.ts) kontrolují i opakované otevření bez změn postavy. Nápověda sama nevyhodnocuje odpověď ani nemění matematickou úlohu.

## Zadání pro dvojici stavů předmětu

[Zdrojová dvojice](pair.png) používá společný ořez a stejná průhledná plátna pro [základní](../../../public/assets/ui/learning-refresh-v1/guide-speaker-idle.png) a [zvýrazněný](../../../public/assets/ui/learning-refresh-v1/guide-speaker-lit.png) stav.

Extract and faithfully redraw just the tiny sculpted gold volume speaker collectible at the top to the immediate RIGHT of the second wooden sign (above the shields) from the supplied game screenshot. Discard all the rest of the shop. The output must be a horizontal 2:1 sprite sheet of TWO visually IDENTICAL FREESTANDING GOLD SPEAKER ITEMS, left cell normal and right cell highlighted. Each is a side view, small rounded square knob driver on far left, solid flared trumpet wedge growing tall towards the right with dark amber rim and thin brilliant gold bevel edge, two slim rounded 3D parallel curved gold sound wave strokes on its right radiating to the right ) ). Keep same proportions as screenshot. Match the silhouette exactly as if an enlarged version of that small original. Polished solid yellow gold and bronze metallic shading with white highlights, very dark umber thin edge outlining. NO button, NO ring or plaque underneath, no shop elements. Two equal square cells without visible separators, centers at x=25% and x=75%, y=50%, each entire object fills 72% of its cell width. One identical clone of the other on the right, with a brighter specular sheen on the horn and wave tips. Absolutely uniform bright flat green screen behind all of this, no cast shadows or ambient glow.
Match the supplied game UI reference and preserve one shared visual system.
The players are small children who cannot read or barely read. Explain through
clear pictures and demonstrated actions, never paragraphs or written directions.
Do not generate lettering, labels or numerals. Keep ample room for large runtime
comparison signs (<, >, =) at least twice their previous visible size.
Create only the requested structural frame or isolated icon pair; do not add text.
For a state pair, generate both states together with identical silhouette, pose,
scale, cell size, and placement. Change only light, glow, or compact particles.
Use a perfectly flat #00ff00 background with no cast shadow or ambient scenery.
Keep generous clear padding around every asset and do not crop any ornament.
The result will be chroma-keyed, split with one shared crop, centered on identical
transparent canvases, and composed with runtime text and code-driven interaction.
