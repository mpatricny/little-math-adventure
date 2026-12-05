# Výrobní vrstvy vodního značení

Schválený zdroj je nezměněný `../voda-v1.png`; jeho hash a přesné schválení obsahuje `reference.json`. UI nevzniklo přemalováním referenčního souboru skutečným screenshotem.

`node scripts/build-underwater-waymarks-v1.mjs` sestaví produkci v `public/assets/ui/underwater-waymarks-v1/`. Skript provádí výřezy, průhledné masky, jednotné změny měřítka a skládání vrstev. Ruka, šipka se třemi perlami, mušle a obě zahradní řasy pocházejí přímo ze schváleného obrazu. Masky neobsahují náhradní procedurální kresbu těchto objektů.

ImageGen dodal prázdný smalt a společně generované páry symbolů opakování a léčení. Všechny kulaté medailony nakonec používají přesný rámeček a spodní perlu původní ruky; čistý generovaný smalt vyplňuje pouze vnitřek pro nové symboly. Meč se opírá o existující herní ikonu. Aktivní stavy používají stejnou geometrii a alfu se změnou světla, aby se při interakci nerozjížděly. Generované různé obrysy ani rozdílné ořezy dvojic se nepoužívají.

`kelp-generated.png` a `kelp-extracted.png` jsou zachovaná historie dvou nevyhovujících extrakcí: změnily tvar předlohy. Produkční `kelp.png` a `kelp-shrine.png` místo nich zachovávají její původní pixely.

Generování proběhlo vestavěným `image_gen`; prompty jsou v `PROMPTS.json` a `KELP_REFINEMENT.json`. Nebyl použit placený CLI fallback ani nový klíč externího projektu. Toto potvrzuje původ vrstev, nikoli uzavřenou vizuální přejímku; její skutečný stav je v `docs/UNDERWATER_WAYMARKS_REVIEW.md`.
