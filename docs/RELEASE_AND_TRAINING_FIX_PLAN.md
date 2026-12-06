# Aktualizace hry a srozumitelný osobní postup

Zadání autora: 5. prosince 2026. Výchozí stav: `pilot-0.1.18`, commit
`a96ee199ca16b42baf5d7ead725854303f3c38ea`.

## Zjištěné příčiny

- `offline-worker.mjs` záměrně neaktivuje čekající aktualizaci, dokud se nezavřou
  všechny ovládané záložky. `OfflineClient` neposkytuje přechod na novou verzi.
- Starší výhra používala samostatný `practice-victory/coin.webp` se zlatým křížem,
  který odpovídá fotografii. Vydání 0.1.18 už používá skutečný měďák (frame 1
  `shop-coins-sheet`); čerstvý běh to vizuálně potvrdil. Oprava distribuce je
  zásadní, samotné přepnutí již správného framu by bylo chybnou opravou.
- `VictoryScene` podmiňuje řeč o odměně regionem Mathoria.
- Identita v boji již má vlastní barvy, ale výsledky a výběr profilů ji nesdílejí.
  Vybraný profil se jinde zbarvuje jako stav výběru, což zaměňuje identitu za výběr.
- Výsledek tréninku zobrazuje poměr limit/čas jako celkový postup. Odemčení však
  kontroluje také předchozí stupeň, správnost, objem samostatných řešení a formy.
  Ze snímku nelze určit chybějící podmínku uloženého profilu; nevydávat domněnku
  za diagnostiku konkrétních hráček.
- Vyšší stupně nyní používají poměry 0,6 a 0,4. Váhy složitějších forem existují
  v rozpočtu zkoušky, ale nejsou jednotně použité při měření vstupní připravenosti.

## Implementační plán

1. **Aktualizace bez čištění dat.** Připravit celý nový balík, zjistit čekající
   verzi při startu i návratu online a převést hru na novou verzi v bezpečném
   okamžiku. Žádné automatické přerušení boje, zkoušky či hádanky. Staré záložky
   nesmějí přijít o prostředky své verze. Řešit i přechod z již vydaného starého
   klienta, který nový aktualizační protokol nezná; samotná změna OfflineClient
   nestačí. Zachovat localStorage, IndexedDB a přihlášení. Bez mazání uložených dat.
2. **Jedna identita hráče.** Vycházet ze současné palety boje, sdílený resolver
   a trvalé přiřazení profilu. Barva se nesmí změnit po přepnutí aktivního hráče,
   pořadí výsledků ani při návratu do hry. Stejná barva, portrét a číslo/jméno
   v boji, HUD, přepínačích hráčů, výhře, mapě učení a katakombách. Výběr označit
   dodatečným rámečkem/šipkou, nikoli přebarvením identity. Prověřit kolize barev
   a kompatibilitu starých uložených profilů.
3. **Vlastnictví odměn.** Každý osobní výsledek má jméno a identitu majitele;
   přepnutí nesmí zaměnit částky, statistiku či trénink druhého hráče. Společný
   výsledek musí být výslovně společný, ne falešný vítěz co-op souboje.
4. **Měďáky a hlas.** Sdílet správný asset měďáku a stejné již připsané částky
   pro obraz, souhrn i hlas. Namluvení odměny ve všech regionech, podle aktuálně
   vybraného příjemce; nečíst nepotvrzenou odměnu. Zachovat vypnutí hlasu,
   přehrávání až po fanfáře a rušení při odchodu/přepnutí. Použít stávající české
   nahrávky pro skutečně získané druhy odměn.
5. **Srozumitelný cíl.** Společný čistý model připravenosti se všemi podmínkami,
   využitý pro odemčení, neměnnou účtenku výhry a detail katakomb. Zobrazit zvlášť
   osobní zlepšení a skutečnou cestu k nejbližší zkoušce. Splněný čas má fajfku;
   zbývající podmínka má konkrétní obrázek a změřenou hodnotu vedle cíle. Nikdy plný celkový
   pruh plus nevysvětlený zámek. Pokud jsou splněny všechny podmínky, dveře se
   otevřou bez dalšího boje/reloadu; odměna za zkoušku se sama nepřipisuje.
6. **Limity a složitost.** Standardní příklad: mistrovství 5000 ms, velmistr
   3800 ms, legenda 2800 ms. Poměry 0,76 a 0,56 zachovat pro těžší pásma.
   Sdílet současné váhy: chybějící člen 1,5; tři členy 2; výraz vs číslo 1,5;
   výraz vs výraz 2,5. Připravenost, zobrazení a zkouška musí používat shodné
   jednotky. Nezaměnit vyšší učební stupně s rychlostním bonusem útoku.
   Bez odebrání získaných stupňů a bez duplicitních odměn. **Autor následně výslovně
   zrušil počet řešení a různé formy jako podmínky vstupu. Připravenost má pouze
   rychlost a přesnost:** po finálním schválení 85 % pro plynulost i mistrovství,
   88 % pro velmistra a 90 % pro legendu. Žádné skryté náhradní počty, formy nebo počet dnů. Zkouška
   sama dál ověřuje dovednost; splněný trénink sám neuděluje její odměnu.
7. **Vzhled.** Nová ImageGen reference z aktuální obrazovky, schválení autora
   před implementací vizuálního návrhu. Použít existující rámy a regionální styl;
   runtime jména/čísla, nezapečený text. Statické hosty a bezpečné oblasti v
   `scenes.json`, konstruktorové rozlišení textu 2. Obrázky musejí dávat smysl
   i bez slov a zvuku dle `UI_PRE_READER_GATES.md`.
8. **Review a ověření.** Nejprve ověřit závislost na DB migracích. Jednotkové
   regresní případy: 3,1 s vs 5 s se splněnými i nesplněnými ostatními podmínkami;
   různé formy a obtížnosti; dva stejné avatary s různými jmény; oddělené odměny;
   rušení/mute řeči. Reálný prohlížeč pro aktualizaci stará→nová se zachováním
   save, dvěma záložkami, offline přerušením a žádnou smyčkou reloadů. Playwright
   MCP desktop/tablet, Canvas/WebGL a všechny dotčené stavy; čtení i zvuk vypnuty.

## Delegace

Autor výslovně žádá implementaci modelem `gpt-6.2-sol`, úsilí `xhigh`, následně
review hlavním agentem. Technické opravy mohou běžet během přípravy návrhu;
vizuální integrace čeká na schválení konkrétní reference. Vydání se nesmí označit
za hotové před ověřením skutečného nasazení a průchodu starého klienta na nové.

## Stav návrhu

Autor požádal o úpravu obou návrhů V2 (`training-feedback-v2`) v odpovědi na
schvalovací otázku. Tyto obrázky nejsou schválenou referencí pro implementaci.
Upřesnění: ponechat jednoduchou předchozí obrazovku, odstranit počet řešení i obě
formy, přidat malý terčík přesnosti. Ukázat aktuální čas / cílový čas a aktuální
procento / cílové procento. Hlas má říct, zda chybí rychlost, přesnost nebo obojí.

Autor schválil **výhru V3** (`training-feedback-v3/victory-reference.png`).
Katakomby V3 odmítl jako příliš zásadní přestavbu: zachovat původní obrazovku,
časovou osu, dveře a ovládání; pouze malý ukazatel přesnosti a upravené časy.

Minimální katakomby V4 autor následně schválil spolu s přiloženým skutečným
vzhledem výhry bez slov. Výslovně snížil přesnost na 85 / 88 / 90 % pro
mistrovství / velmistra / legendu. Sdílený zdroj `fox-speed-levels.json` řídí
vstup do zkoušky i hodnoty zobrazené v katakombách a uloženém výsledku tréninku.

## Dodatečné blokující chyby

- **Katakomby:** Lili po domnělé výhře nezískala schopnost a mohla jít znovu na
  stejnou zkoušku. Ověřit a opravit celý tok od vyhodnocení přes atomické připsání
  a uložení skutečné odměny až po navazující schopnost/lekci. Žádná oslava úspěchu
  před potvrzením výsledku. Zahrnout druhého hráče, návrat, reload a opakování.
- **Podvodní perla:** splnění zanechává tlačítko Rozsvítit a až opakované klikání
  vyvolá text požehnání; dialog zůstává. Opravit automatické potvrzení splnění,
  jednoznačnou existující oslavu/odměnu a spolehlivý návrat jednou akcí. Výsledek
  musí být srozumitelný bez čtení, trvalý po reloadu a bez duplicitních odměn.
- E2E musí skutečně odehrát obě kritické cesty. Samotné modelové testy ani přímé
  přepnutí do výsledkové scény nejsou důkaz průchodu.
