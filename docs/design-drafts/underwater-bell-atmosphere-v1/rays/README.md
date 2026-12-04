# Čistý podklad pro pohyblivé paprsky

Vytvořeno vestavěným nástrojem ImageGen, editací původního herního obrázku. Bez CLI/API fallbacku.

- Vstup: `public/assets/images/underwater/bell-atmosphere-v1/bell-hub-clean.webp`.
- Uložený výstup ImageGen: [imagegen-no-rays-source.png](imagegen-no-rays-source.png).
- Produkční soubor s maskou: [bell-ray-clean-plate-v3.png](../../../../public/assets/images/underwater/bell-atmosphere-v1/bell-ray-clean-plate-v3.png).
- Kontrolní složení: [clean-water-composite.png](clean-water-composite.png).
- Maska: [clean-water-mask.png](clean-water-mask.png).
- Reprodukovatelná příprava: `scripts/build-bell-rays-assets.mjs`.

Přesný prompt:

> Edit this supplied underwater game background into a clean lighting plate for procedural animation. SINGLE NARROW EDIT ONLY: remove all the strong pale white / milky cyan diagonal sunbeams / god-ray streaks in the upper-left open water, between x approx 100 and 465 and y 15 to 300 in this 1280x720 source. Replace those baked-in bright shafts and their sharp parallel boundaries with continuous softly lit turquoise underwater haze, matching the surrounding water. Keep pleasant diffuse ambient brightness in this area, but NO visible shafts, NO stripes, NO diagonal bright streaks. Carefully reconstruct and preserve the existing slender underwater plants behind those beams, with same shapes and positions. Keep the top surface's small sparkling water ripples. Keep EVERY building, roof, masonry, arch, central bell, floor, plant, healing spring, water outlet, color, camera framing, and composition identical. DO NOT add bubbles, particles, any creature or any object. Do not remove any structures. No new rays elsewhere. Painted high quality game background, exact original aspect ratio and full frame, not a crop. This is a technical clean plate, not a redesign.
