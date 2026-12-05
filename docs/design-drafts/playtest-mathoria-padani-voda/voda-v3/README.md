# Vodní průchody v3 — návrhy k posouzení

2. prosince 2026. **Kandidát `voda-v3-r1`, čeká na schválení autora. Nejde o zapojenou podobu hry ani o schválenou vizuální přejímku.**

Autor následně přijal výtvarný směr, ale vyžádal zachování původní geometrie a vynechání nikdy nezavíraných dveří. Plné scény v3 proto nejsou schválenou architektonickou náhradou. Aktuální pokračování je [v4 — jednotlivé detaily](../voda-v4-detail/README.md); přesný rozsah autorova potvrzení je zaznamenaný v `reference.json`.

- [Přehled sedmi návrhů](prehled-v3.jpg), [současný snímek vlevo / návrh vpravo](pred-a-po-v3.jpg), [galerie plných obrázků](index.html).
- [Podrobný postup implementace a animace zvonu](../../../UNDERWATER_WAYMARKS_V3_DESIGN.md).
- [Přesné prompty](PROMPTS.json), [původ a SHA-256 výstupů](reference.json), [původ vstupů](inputs/manifest.json).

| Číslo | Návrh | Kontrolovaný detail |
|---|---|---|
| 03 | [Mělčina](03-melcina.png) | Pravý oblouk vyplněný od prahu k horní klenbě |
| 04 | [Zvonice](04-zvonice.png) | Výplň za zvonem, sloupy před řasami, malý zadní vchod |
| 05 | [Zahrada](05-rakosova-zahrada.png) | Pravé ostění a bílé květiny v přední vrstvě |
| 06 | [Kanál](06-zatopeny-kanal.png) | Potrubí a nízká zídka před zadními dveřmi |
| 07 | [Svatyně](07-lasturova-svatyne.png) | Úzký zdobený kamenný lem a práh |
| 08 | [Komora proudů](08-komora-proudu.png) | Přesná oválná výplň za mosazným rámem |
| 10 | [Brána hlubin](10-brana-hlubin.png) | Výplň vysokého oblouku a přední sloupky |

Všech sedm plných návrhů vzniklo vestavěným `image_gen` jako editace skutečného herního snímku. První opravená Brána hlubin sloužila pro poslední čtyři editace jako společná reference materiálu. Originální výstupy se nekreslí znovu ani nenahrazují runtime screenshoty. Souhrnné JPG pouze řadí zmenšené obrazy a přidávají popisky mimo herní plochu.

Vstupy používají výslovný testovací stav „všechno zavřeno“. Jen 12 bran se opravdu zamyká v běžné hře; zbylé blokády jsou dočasný náhled z předchozího požadavku autora. Návrh nepřidává herní zámky do dosud volných cest. Samotné plné návrhy mohou oproti vstupům mírně překreslit okolní architekturu či postavy. Tyto změny nejsou automaticky přijaté: výrobní vrstvy, případné schválené pozadí a následný Playwright se musí porovnat se skutečně potvrzenou předlohou.

Samostatná výrobní vrstva zvonu a jeho animace ještě nejsou implementované. Navržený pohyb i podmínky kliku jsou v odkazovaném plánu. Žádné herní TS, scény, pravidla průchodů, skutečné savy nebo databáze se v tomto návrhovém kroku neměnily.

Vizuálně prohlédnuto rootem: všechny plné ImageGen výstupy; následně oba kontakty. Výplně sahají k prahům i horním obloukům, kříže drží jeden materiál, pravý ovál je uzavřený, zvon a potrubí jsou před řasami. Jde o výsledek návrhové kontroly, nikoli o schválení autorem nebo důkaz finální runtime shody.
