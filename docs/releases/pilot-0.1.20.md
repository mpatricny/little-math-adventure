# pilot-0.1.20 — vstup do katakomb a příprava výbavy

Stav: nasazeno přes GitHub a ověřeno na produkci 7. 12. 2026 ve 22:50 SEČ.
Přesné identifikátory a omezení ověření jsou v
[záznamu nasazení](pilot-0.1.20-deployment.md).

- Otevřené dveře katakomb již nevracejí hráče do cechu kvůli neúplné sadě
  otázek. Generátor doplní celou sadu z povolených forem daného modulu.
- Ověřen modul D3 s obrázkem `11 + 3 − 2` za oba hráče v co-op, připsání
  útoku lišce pouze vítězi a zachování výsledku po obnovení stránky.
- Ostření meče a nabíjení štítu přebírají současný kompaktní MathBoard,
  včetně kroků, chybných odpovědí a skutečně uložených run.
- Vydávací workflow testuje kritické průchody, vytváří neměnný tag a archiv
  s commitem a SHA-256. Cloudflare smí převzít pouze tento ověřený archiv.
- Zachovaná historie a všechny změny 0.1.19. Tato verze nemění API,
  databázové schéma ani skutečné profily během ověřování.

Podrobné funkční a vizuální ověření:
[TABLET_FOLLOWUP_FIXES_2026_12_06.md](../TABLET_FOLLOWUP_FIXES_2026_12_06.md).
Načítání a spotřeba paměti mají samostatný
[audit stabilizace](../TABLET_STABILITY_AUDIT_2026_12_06.md); toto vydání
zatím není potvrzením dlouhodobé stability fyzického Android tabletu.

Zdroje vydání a kontrolní součet jsou v přiloženém `release-receipt.json`.
Nasazený balíček publikuje `/release-source.json` pro kontrolu shody.

Před odesláním 6. 12. 2026 prošlo 293 cílených kontrol logiky, balení,
aktualizací a směrování a 24 prohlížečových scénářů: 18 tréninkových,
4 přípravy výbavy a 2 spuštění hotového balíčku s běžným refreshem.
Pilotní balíček obsahuje 814 souborů a prošel kontrolou limitů hostingu.
Po doplnění veřejného záznamu zdroje znovu prošlo všech 9 testů Workeru.
GitHub stejná release ověření zopakuje před zveřejněním archivu.

Kontroly přesnosti katakomb jsou pro CI rozdělené do šesti samostatných
scénářů: mistrovství, vyšší stupně a prázdné výsledky / zobrazení bez slov,
vždy v Canvas i WebGL. Zachovávají všechny původní kontroly a časový limit;
6 z 6 lokálně prošlo. Tréninková sada tak obsahuje 22 testů. CI ukládá také
strojově čitelný report a vypisuje časování kroků pro diagnostiku selhání.

Přípravy výbavy ověřují desktop a tablet samostatně, vždy celý průchod od
první otázky přes chybu a správné odpovědi až k uložení run. Obsahují osm
scénářů. Testy běží na oddělených CI runnerech; zveřejnění čeká na všechny
kontroly. Až po zveřejnění archivu GitHub posune větev `production`, kterou
sleduje Cloudflare. Hosting tak nevyčerpá svůj limit čekáním na běžící testy.

CI odhalilo ještě překryv katalogových forem tříčlenných příkladů: stejný
klíč byl v zásobníku dvakrát, takže náhodný výběr mohl obsahovat méně různých
otázek, než zkouška požaduje. Registrace katalogu nyní drží každý klíč jen
jednou ve všech indexech; přidaná deterministická regrese ověřuje celý katalog.
Existující klíče a uložený postup se nemění.

Canvas kontrola snímá pevný obdélník herního plátna přímo ze stránky. Linux
runner trávil přibližně 70 sekund na jednom elementovém screenshotu. Skutečné
stavy tlačítka, screenshoty, zrušení odpovědi a celý následný průchod zůstávají
ověřené. Samostatný Canvas runner používá CPU vykreslování bez vnucené WebGL
emulace SwiftShader; test ověřuje skutečný typ rendereru. Kontroly novějšího
commitu mohou běžet souběžně se staršími; zápis
vydání zůstává sériový a starší commit po posunu `main` nic nepublikuje.
Lokálně prošlo osm průchodů výbavou a další čtyři s čistě softwarovým
Canvasem; regresní test publikačního skriptu ověřil, že nahrazený commit
nevytvoří tag, release ani produkční větev. Na GitHubu se celý balíček kontrol
opakuje před zveřejněním.
