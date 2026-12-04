# Revize 2 — viditelný pohyb vody, řas a světla

Autor po zhlédnutí první revize upozornil, že pohyb je oproti Srdci jezera příliš slabý. Tato revize z 3. prosince 2026 reaguje na konkrétní připomínky. Zvon, vyčištěný podklad, hráčské ovládání a herní postup zůstaly zachované.

Byl přečten celý aktualizovaný návod `~/Downloads/animovane-podvodni-pozadi-navod.md` (641 řádků, verze změněná 3. prosince v 10:31). Způsob kontroly vychází z jeho požadavků: ladit běžící renderer na GPU, měřit skutečný pohyb mezi snímky, oddělit světlo od deformace, zajistit viditelné částice a nevytvářet video jako herní asset.

## Opravené příčiny

| První revize | Revize 2 |
|---|---|
| Paprsky 0,10; jasové skvrny 0,035 jen ve vodě a na podlaze. Zdivo se světelně vůbec neměnilo. | Paprsky 0,36; skvrny 0,13 a 85% pokrytí i mimo masku vody. Jsou podepsané, tedy zesvětlují i ztmavují. |
| Dlouhá superelipsa zeslabovala masku u špičky vysokých rostlin. | U zvonice plná maska uvnitř naměřeného trsu, měkký okraj až 14 px vně. Kořeny stojí, špička má plnou výchylku do limitu 3,8 px. Srdce jezera si ponechává původní tvar masky. |
| Voda se posouvala nejvýše o 0,33–0,52 px a měla dlouhou periodu. | Tři postupující harmonické, lom až 2,4 px u pramene a 3,1 px u kanálů, kontrast 0,55/0,48, perioda 1,35/1,75 s. |
| Proud v kanálu byl úplně vypnutý před odemčením návratové trasy. | Namalovaná voda teče už v klidu se silou 0,7; obnovení mechanismu zvýší sílu na 1. Navigační značky pořád řídí stav hry. |
| 38 velmi malých bublin s alfou 0,48, pomalejší čas 0,62; 48 drobných částic. | 62 bublin s alfou 0,9, radii 1,4–5,4 px a normálním časem; 72 částic se zvětšením a jasem 1,65×. Canvas má 25 bublin. |

Z 21 původně popsaných oblastí rostlin se nyní viditelně pohybuje 18 samostatných trsů. Tři malé liány na levém pilíři a věži zůstávají uvnitř ochranných polygonů zdiva; jejich vyjmutí do samostatné vrstvy není součástí této revize.

## Skutečné vykreslení

Artefakty jsou v `artifacts/underwater/bell-atmosphere-v2/`:

- `before-0.png`, `before-1.5.png`, `before-3.png` a odpovídající `after-*.png`: stejný canvas 1280 × 720, pevné časy, skryté částice. Barva se mění na vodě, podlaze a světle; řasy se nyní znatelně ohýbají. Světelné změny zdiva jsou záměrné, jeho obrys zůstává pevný.
- `motion-details.png`: prohlédnuté výřezy rákosí, léčivého pramene a obou kanálů v čase 0 / 1,5 / 3 s. Žádné posunuté kamenné okraje ani hrany masky mimo proud.
- `live-desktop.png`, `tablet-webgl.png`: kontrola částic, intenzity světla a rozložení celého náhledu. Bubliny jsou viditelné i ve zmenšeném tabletovém viewportu.
- `game-desktop-closed.png`, `game-desktop-open.png`, `game-desktop-puzzle.png`, `game-tablet-webgl.png`, `game-tablet-canvas.png`: skutečná herní integrace, zamčené/otevřené brány a hádanka. Nová vrstva nenarušuje ovládání ani překryv panelu.
- `bell-atmosphere-v2.webm`: deset sekund skutečné procedurální animace při 30 fps záznamu. Hra dál počítá pohyb za běhu; toto video se do hry nenačítá.
- `lake-reference.png`: nezměněný profil Srdce jezera ve stejném rendereru. Přepnutí je dostupné také odkazem „U draka“ v náhledu.

Průměrná absolutní změna RGB mezi 0 a 3 sekundami, bez částic (rozsah jednoho kanálu 0–255):

| Oblast | V1 | V2 |
|---|---:|---:|
| Paprsky | 3,29 | 11,36 |
| Dlažba | 8,30 | 27,07 |
| Zdivo — světlo a stín | 0,00 | 10,50 |
| Rákosí | 6,93 | 34,28 |
| Levý proud | 2,62 | 12,00 |
| Pravý proud | 2,93 | 23,19 |
| Pramen | 4,09 | 18,31 |

Tato čísla dokládají rozsah změny, nenahrazují posouzení pohybu. Zahrnují světlo i deformaci; nejsou měřením samotné výchylky rostlin.

## Kontroly

- `unit.log`: 35/35 testů.
- `e2e.log`: 6/6 scénářů zvonice a Srdce jezera — WebGL, Canvas, omezený pohyb, pauza, restarty, práce s texturami, otevření hádanky a průchody.
- `e2e-water-pixels.log`: 1/1 nový obrazový test. Vypne všechny ostatní světelné efekty, částice a pohyb rostlin, pozastaví scénu a mění pouze čas proudění. Ve všech třech proudech vyžaduje průměrnou změnu RGB přes 5; na kontrolním zdivu přesně 0. Zkouší i vodu v dosud neaktivovaných návratových trasách.
- `build.log`: vývojový build prošel.
- `typecheck-comparison.json`: 134 existujících diagnostik před i po, žádná nová. Celý projektový typecheck zůstává neúspěšný kvůli starším chybám.
- GPU z prohlížeče: `ANGLE Metal Renderer: Apple M2`. Na konci desetisekundového záznamu shader stále aktivní, údaj herní smyčky přibližně 60 fps. Fyzický tablet netestován.
- Žádná nová bitmapa, změna čisté malby, závislost na DB ani zápis do skutečných uložených pozic. Databázové migrace nejsou pro tyto izolované kontroly potřeba.

Pre-reader kontrola podle `docs/UI_PRE_READER_GATES.md`: revize nepřidává hráčské texty ani nové interakce. Okolní částice mají vlastní vzhled a nesplývají se zlatými navigačními perlami. Pevné hráčské UI leží před atmosférou. Zvon má stejný pohyb jako v předchozí verzi.
