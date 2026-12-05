# Meč v řadě

Čtvrtá revize bojového ukazatele, 30. listopadu 2026. Autor schválil meč v řadě k implementaci. Schválené varianty rukavice, mazlíčka a obrany jsou ve [společném návrhu bojové tabule](../boj-v3/README.md).

![Jeden až tři příklady hrdiny a samostatný zářez za mečem](pocty.png)

Vybavená zbraň tvoří vpravo vlastní dvojici. Po jednom až třech zářezech hrdiny následuje **ikona meče a hned za ní jeden zářez pro příklad meče**. Ikona i zářez leží na společné vodorovné ose s rukavicí. Obojí je vidět od zadání prvního příkladu. Trojúhelník přejde nad poslední zářez, když přijde na řadu otázka meče. [Začátek tahu](stavy/mec-zacatek.webp) · [Jeden příklad a meč](stavy/mec-1.webp) · [Dva příklady a meč](stavy/mec-2.webp) · [Tři příklady a meč](stavy/mec-3.webp)

Po poslední odpovědi se napravo od zářezu meče objeví výsledná pečeť. V ukázce dají tři základní úlohy a železný meč sílu **5**. Když odpověď na úlohu meče získá rychlostní bonus, objeví se v jeho zářezu blesk a pečeť ukáže **6**. [Běžný výsledek](stavy/mec-bezny.webp) · [Výsledek s bleskem](stavy/mec-bonus.webp) · [Přehled výsledků](vysledky.png)

Pro všech osm referenčních obrazů jsme použili stejné výtvarné vrstvy a odpovídající herní stavy z předchozího průchodu Playwrightem. Náhledy jsme znovu zkontrolovali v prohlížeči. Při 1280 × 720 prochází střed čepele i zářezů řádkem y = 123. Na tabletu 1024 × 768 se i nejdelší řada vejde nad příklad a její střed leží v rozmezí půl pixelu od středu obrazovky. [Tablet](stavy/tablet-mec-3.webp) · [Tah s chybou beze slov](kontrola-beze-slov.webp) · [Pořadí, polohy a kontrolní součty referencí k potvrzení](reference.json)

Pro vizuální přejímku platí obrazy ve složce `stavy`. Běžící hra se porovná ve stejných stavech na počítači i tabletu podle [pravidel vizuální přejímky](../../../UI_PRE_READER_GATES.md).

<details>
<summary>Výtvarné zadání pro ImageGen</summary>

[Vstupní obraz](../boj-v3/stavy/mec-3.webp) · [Snímek hry](../utok-pred.png) · [Studie nového pořadí z ImageGen](imagegen.png) · [Obrazové vrstvy pro jednotlivé stavy](../boj-v3/zdroje/ZADANI.md)

```text
Precise single localized edit to the first image, a 1280×720 Czech fantasy RPG design. The second image is the actual game for visual context only. In the FIRST image change only the centered combat-status row on the upper parchment. Currently a small sword hangs below the fourth (empty) pill. Move that exact diagonal silver sword UP into the horizontal row, making a distinct icon BETWEEN the third amber pill and the fourth empty pill. Separate the sword from neighbouring pills with visible parchment at both sides. All role and slot centers lie on the same horizontal baseline. The visible order must be exactly: bronze gauntlet, filled amber pill, filled amber pill, filled amber pill, one diagonal sword on the line, ONE empty dark pill with a tiny gold triangle above the pill. The sword is a standalone role icon, not inside a pill. Preserve its silver blade and brass hilt and make its height about three quarters of the gauntlet's height. Recenter the entire slightly wider row as one group over the equation, at x=640 in the 1280 design. This is the unanswered sword question: no total-number seal yet. Everything below the status bar is unchanged: real parchment, the question '5 − 2 = [empty dashed square]', buttons 2, 4, 3, arrow and Hrdina footer. The space directly underneath the new status row is plain parchment. Preserve all other screen pixels as closely as possible, scale, 16:9 crop, light and existing fine gold rail; no annotations, labels, dividers or extra ornaments. Return one complete game screen.
```

</details>
