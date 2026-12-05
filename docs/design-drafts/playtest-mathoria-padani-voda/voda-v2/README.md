# Vodní návrh v2

Stav: **schváleno autorem k implementaci 1. prosince 2026** slovy „dobře, takhle by to šlo, můžeš to zapojit“. Obrázky vznikly 30. listopadu.

Tři vybrané ImageGen návrhy opravují konkrétní připomínky k implementaci v1:

- `zahrada-zavrena.png`: původní husté řasy s křížem, ruka vedle mušle.
- `zahrada-otevrena.png`: cesta uvnitř zadního otvoru, opakování vedle mušle, správný směr perel.
- `kanal-bez-ikon-truhel.png`: truhla bez medailonu a pravé cesty doprava.

Původ a SHA-256 jsou v `reference.json`; generovací prompty v `PROMPTS.json`. Prompty zachovávají i nevybrané mezikroky. Pro budoucí přejímku platí pouze přesně potvrzené obrazové soubory, nikoliv textové souřadnice, které ImageGen nemusel dodržet.

Návrhy vycházejí ze skutečných snímků `artifacts/underwater-waymarks-review/garden-desktop-final.png`, `artifacts/underwater-waymarks/runtime/webgl-garden-restored.png` a `artifacts/underwater-waymarks-review/desktop-sp_sunken_canal.png`; husté řasy z `public/assets/images/underwater/sealed-kelp.webp`. Otevřený vybraný návrh byl následně odvozen ze zavřené verze pro shodný rám ruky/opakování a polohu vedle mušle.

[Implementační zadání](../../../UNDERWATER_WAYMARKS_V2_IMPLEMENTATION.md) obsahuje mapování 25 vstupů, úpravu vrstvení a klikacích ploch i přejímací podmínky. Verze v1 zůstává zachována. V2 je zapojená a funkční kontroly prošly; [review](../../../UNDERWATER_WAYMARKS_V2_REVIEW.md) dokládá skutečné snímky a zbývající rozdíly. Schválení návrhu není prohlášením o dokončené vizuální přejímce hry.
