# Vodní průchody v4 — jednotlivé detaily v původní geometrii

2. prosince 2026. **Schválená sada `voda-v4-detail-r1`, nyní zapojená do lokální hry.** Autor přijal výtvarný směr v3, následně i tyto konkrétní detaily. Schválení je v [reference.json](reference.json), implementace a skutečné screenshoty v [review v4](../../../UNDERWATER_WAYMARKS_V4_REVIEW.md). Nikdy nezavírané dveře jsou vynechané.

- [Původní / návrh — průchody 1–6](porovnani-1.jpg).
- [Původní / návrh — průchody 7–12](porovnani-2.jpg).
- [Všechny návrhy](prehled-detailu.jpg), [galerie s podržením pro původní výřez](index.html).
- [Navazující implementační zadání](../../../UNDERWATER_WAYMARKS_V4_DETAILS.md).
- [Prompty pro 12 dveří](PROMPTS.json), [zvláštní podklad za zvonem](bell-clean-prompt.txt).

## Co přesně je návrhem

K posouzení slouží **`selected/*.png` bez přípony `-layer`** a porovnávací přehledy. Jsou to složené návrhové reference: výplň pochází z nového ImageGen detailu, zbytek je původní výřez. Nejde o nový herní screenshot ani o dodatečné přepsání dříve schválené reference.

`raw/*.png` obsahuje původní neupravované modelové výstupy. Ty mohou jemně překreslit ostění a nejsou vybranou referencí. `selected/*-layer.png` jsou pouze pracovní vrstvy pro složení návrhů, nejsou registrované v herních datech.

Každý vstup je přesný výřez skutečného pozadí uvedeného ve `scenes.json` → `assets.json` → `textures.json`. Souřadnice, původ a SHA-256 vstupů jsou v [manifestu](manifest.json). Model dostal jeden konkrétní otvor a společný výřez materiálu schváleného směru v3. Bylo použito vestavěné `image_gen`; žádné CLI ani externí placené image API.

Nová malba je vyříznutá podle místního obrysu otvoru z původního obrázku. Původní zvon se závěsem, ostění a přední předměty zůstávají přes ni. U zvonu vznikl zvlášť souvislý řasový podklad bez zvonu, aby z modelu nezůstávaly zdvojené okraje. Listy za otvory řetězu jsou vidět. Kde model nechal uvnitř výplně kousek vlastního přemalovaného rámu, je zdrojová kresba rovnoměrně přiblížená pouze pod pevnou maskou; původní rám se nehýbe a nestrečují se jeho pixely.

## Rozsah

Přesně 12 východů s produkční podmínkou `requiresBell`, `requiresShortcut`, `requiresMechanism`, `requiresEncounter` nebo `requiresSeals` v `underwater-rooms.json`. Třináct trvale průchozích východů a dvě příjezdová ústí z předchozího pomocného přehledu se neupravují.

| ID | Místnost / východ | Výřez a návrh |
|---|---|---|
| 01 | Vrak / `hold` | [Návrh](selected/01-vrak-podpalubi.png) |
| 02 | Mělčina / `bell` | [Návrh](selected/02-melcina-zvonice.png) |
| 03 | Zvonice / `garden` | [Návrh](selected/03-zvonice-zahrada.png) |
| 04 | Zvonice / `canal` | [Návrh](selected/04-zvonice-kanal.png) |
| 05 | Zvonice / `depths` | [Návrh](selected/05-zvonice-hlubiny.png) |
| 06 | Zahrada / `canal` | [Návrh](selected/06-zahrada-vrak.png) |
| 07 | Zahrada / `shrine` | [Návrh](selected/07-zahrada-svatyne.png) |
| 08 | Kanál / `garden` | [Návrh](selected/08-kanal-vrak.png) |
| 09 | Kanál / `chamber` | [Návrh](selected/09-kanal-komora.png) |
| 10 | Svatyně / `bell-shortcut` | [Návrh](selected/10-svatyne-navrat.png) |
| 11 | Komora / `bell-shortcut` | [Návrh](selected/11-komora-navrat.png) |
| 12 | Hlubiny / `heart` | [Návrh](selected/12-hlubiny-srdce.png) |

## Ověření a omezení

[Audit](geometry-audit.json) porovnává dekódované RGBA všech výřezů. U všech 12 návrhů je mimo masku otvoru **0 změněných pixelů**. To ověřuje zachování podkladu; není to automatické schválení estetiky nebo přesnosti ručně vybraného obrysu. Root prohlédl všech 12 finálních složených výřezů i oba porovnávací přehledy, včetně oválu, zvonu, potrubí, perleťových květin a prahů. U malé brány do svatyně zůstávají původní schůdky před výplní; u velké brány se zachovává hlubší tmavý vnitřní oblouk.

Původní návrhový krok neměnil hru a nevyžadoval databázi ani herní testy. Následná implementace již zahrnuje pohyblivý zvon, produkční vrstvy a kontrolu stejných stavů v Playwrightu na desktopu i tabletu. Rozsah přejímky a omezení globálního typechecku zachycuje [review v4](../../../UNDERWATER_WAYMARKS_V4_REVIEW.md).

Původní ImageGen soubory v [generation-sources.json](generation-sources.json), vstupy i předchozí v2/v3 reference zůstávají zachované. Vybrané PNG a jejich SHA-256 jsou v [reference.json](reference.json). Obrysy a původní postup skládání zůstávají v [apertures.json](apertures.json) a `compose-previews.mjs`; compositor nyní odmítne přepsat schválenou verzi. Produkční balení spouští `node scripts/build-underwater-gates-v4.mjs` z kořene projektu. Doplňkový skrytý podklad za zvonem má [vlastní zdroj a prompt](production-sources/README.md). Neupravuje se žádný schválený obrázek.
