# Zdrojové podklady Silverpondu

Oba podklady vznikly vestavěným ImageGen 3. prosince 2026. Produkční pozadí se neskládá z celé přegenerované malby: skript přebírá jen maskované opravy kola a kouře, ostatní pixely bere z původní herní textury. Mimo masku je RGB rozdíl přesně nulový; viz `asset-report.json`.

## Podklad bez kola a kouře

- Vstup: `public/assets/images/mock/silverpond-town/silverpond-town-hub.webp`, 1280 × 720.
- Uložený výsledek: `clean-source.png`.
- Původní výstup nástroje: `/Users/datamole/.codex/generated_images/01a23783-9a84-73f3-b7a3-f1b40be7bd65/exec-3ad402cf-b4e3-43b3-aeb6-de33f359780f.png`.

Přesný prompt:

> Technical clean plate edit for this EXACT existing game background. Preserve all composition, camera, scale, every building, roof, bridge, paving stone, water, plant, sky and cloud unchanged. ONLY remove the wooden water wheel on the left wall of the blacksmith house (around x=790..870, y=345..468 in the 1280x720 source), reconstructing the quiet dark wall and distant turquoise water/plants that were behind the wheel. Do not remove the blacksmith wall, existing horizontal axle support at the wall, foreground purple crystal with its pedestal, anvil, roof or furnace. Also remove the small painted white smoke plume above the blacksmith chimney (around x=858..890,y=156..204); retain the stone chimney at exactly the same position. The removed wheel and smoke will be separate animated layers. No other change, do not add any particles or objects or alter any glow. Same full-frame aspect ratio. This is a localized restoration, not a redesigned town.

## Samostatné kolo

- Vstup: `wheel-reference.png`, zvětšený výřez původního kola.
- Uložený výsledek: `wheel-source.png`, průhledné pozadí.
- Původní výstup nástroje: `/Users/datamole/.codex/generated_images/01a23783-9a84-73f3-b7a3-f1b40be7bd65/exec-5892d054-ef92-4905-b0d5-0910e414641c.png`.

Přesný prompt:

> Create one isolated rotating water-wheel asset matching the wood, brass metal braces, chunky painted fantasy-game style, aged dark brown grain and warm ochre rim of the supplied reference. VIEW EXACTLY STRAIGHT ON: a complete perfectly circular wheel, centered, not tilted, not elliptical, with 8 chunky wooden spokes, a dark circular central metal axle cap, dark wooden paddle buckets evenly spaced around its circumference and a thick golden-brown wooden ring with small iron/brass fasteners. The sprite will be projected into the existing angled wheel space by game code. No house, wall, water, purple crystal, background, shadow behind the object, ground, scenery, lettering or glow. Every part of the complete circular wheel visible with 12 percent transparent margin on all four sides. Consistent directional top-left painted lighting, crisp hand-painted game illustration, matching the reference's low-detail broad brushwork. Fully transparent background, one asset only.

Přípravný skript `scripts/build-silverpond-atmosphere-assets.mjs` vytvoří z uložených podkladů produkční WebP, RGB masku a PNG kola. Generování není při reprodukci potřeba. Perspektivu kola řeší runtime: kruhový sprite se otáčí uvnitř zúženého rodičovského kontejneru, jehož rozměry a masku překrytí určuje `waterWheelHost` v `scenes.json`.
