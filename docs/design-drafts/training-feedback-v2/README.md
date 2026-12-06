# Osobní výsledek a katakomby V2

**Stav: autor požádal o úpravy 5. prosince 2026. Neschváleno k integraci.**

`victory-imagegen.png` a `catacomb-imagegen.png` jsou původní textuprosté návrhy
z vestavěného ImageGen. `index.html` přidává oddělené runtime popisky a ukázková
data. `victory-reference.png` a `catacomb-reference.png` jsou jejich kompozice
zachycené Playwright MCP, nikoli fotografie implementovaného herního UI.

Ukázka 42/50 úspěšných řešení není zjištěný stav skutečných uložených hráček.
Reálný model rozhoduje podle všech podmínek a hlásí konkrétní nesplněné podmínky.

Vstupní reference byly skutečné herní snímky
`artifacts/practice-victory-review/victory-webgl.png` a
`artifacts/catacomb-tablet-followup/webgl-rychlost-zavreno.png` a kanonický
měďák z `public/assets/town/shop/coins.webp`.

## Zadání generátoru

- Zachovat navy/zlatý rám, kamenné prostředí katakomb a stávající herní styl.
- Dvě stejné hrdinky odlišit stálým tyrkysovým a fialovým obrysem podle boje;
  stav výběru ukázat samostatnou bílou značkou. Nechat místo pro jména a čísla.
- Výhra: skutečný měděný květ, nikoli zlatý kříž; žádná nevydělaná mana/krystaly.
  Osobní zrychlení představit kratším časovým pruhem. Oddělit jej od připravenosti.
- Připravenost: splněné hodiny, správnost a různé formy s fajfkami, vedle jeden
  zbývající požadavek s počitatelnými tokeny a cíl zkoušky s liškou.
- Katakomby: stejné identity a připravenost, čtyři stupně zleva doprava; první
  splněný, druhý aktuální, dva další zamčené. Časy doplnit z kódu 7/5/3,8/2,8 s.
- Text, čísla a rozložení popisků kreslit v kódu. Hra pro děti před čtením:
  bez odstavců, samostatné obrázkové vysvětlení, bezpečné vnitřní okraje.
- Oprava druhé generace odstranila nevydělané odměny a zkrátila časový pruh;
  oprava katakomb zaměnila omylem vzniklou minci za runový kámen plynulosti.

Zbývající vizuální výhrady: malované karty forem v návrhu výhry nesou `+` a `−`,
což není přesný obrázek dvou forem téhož sčítání; následný návrh má mít konkrétní
příklad obou forem. Autor dosud neupřesnil další požadované změny.
