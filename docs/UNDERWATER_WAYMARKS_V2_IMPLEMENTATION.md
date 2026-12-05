# Vodní značení v2 — opravy podle autora

1. prosince 2026. **Autor schválil všechny tři konkrétní ImageGen návrhy v2 slovy „dobře, takhle by to šlo, můžeš to zapojit“. V2 je zapojená, funkční kontroly prošly. Úplná vizuální přejímka zůstává otevřená.** Výsledek, nové logy a přesné odchylky jsou v [review v2](UNDERWATER_WAYMARKS_V2_REVIEW.md); nejde o dřívější výsledky v1.

## Zadání a reference

Autor požaduje vrátit původní husté řasy pod nové kříže, zarovnat obě vrstvy do otvorů, směrovat perlové cesty podle skutečné strany vstupu, odstranit všechny interakční ikony u truhel a opravit kolizi středové brány s opakováním hádanky. Ostatní podobu přijímá slovy „jinak dobré“.

Vybrané ImageGen návrhy v [adresáři v2](design-drafts/playtest-mathoria-padani-voda/voda-v2/):

| Soubor | Co ukazuje |
|---|---|
| [zahrada-zavrena.png](design-drafts/playtest-mathoria-padani-voda/voda-v2/zahrada-zavrena.png) | Husté řasy uvnitř obou zavřených otvorů, kříže před řasami, ruka vpravo vedle mušle |
| [zahrada-otevrena.png](design-drafts/playtest-mathoria-padani-voda/voda-v2/zahrada-otevrena.png) | Středová cesta v otvoru, šipka u prahu, opakování vpravo vedle mušle, pravá cesta zahýbá doprava |
| [kanal-bez-ikon-truhel.png](design-drafts/playtest-mathoria-padani-voda/voda-v2/kanal-bez-ikon-truhel.png) | Truhla bez medailonu, oba pravé vstupy mají cestu doprava, oba levé doleva |

Hash, původ a schválení každého vybraného souboru jsou v `voda-v2/reference.json`; prompty v `voda-v2/PROMPTS.json`. Předloha v1 se nepřepisuje. Nevybrané mezikroky ImageGen nejsou referencí pro implementaci. V2 je nyní schválenou referencí pro implementaci.

Platí `AGENTS.md`, `ASSET_CREATION.md` a `UI_PRE_READER_GATES.md`: konkrétní návrh schválit před implementací vzhledu; následně porovnat s Playwrightem. Žádné slovní vysvětlování pro dítě ani nový tooltip. Generované obrázky jsou návrhy; hráčské pozadí se nenahrazuje celou generovanou obrazovkou. Výrobní prvky musí zůstat samostatné vrstvy.

## Zjištěné příčiny

1. `UnderwaterWaymarks.ts` používá jedinou texturu šipky, která obsahuje i perly zahýbající doleva. Proto je směr chybný na pravé straně i u středových dveří.
2. `UnderwaterRoomScene` nahradila původní `underwater-sealed-kelp` samotným výřezem kříže. Zanikla hustá výplň otvoru; jeden rozměr kříže také neodpovídá všem průchodům.
3. V zahradě má `exitShrineMarkerHost` střed 640/318, nad skutečným otvorem. `mechanismMarkerHost` 641/434 je před otvorem. Nestačí změnit hloubku nebo prokázat kliknutí na malý nezakrytý kousek brány.
4. `underwaterHotspotState` nabízí u dostupné truhly `hand`. `UnderwaterHotspot` zahrnuje oddělený `chestMarkerHost` i do klikacího obdélníku: pouhé skrytí obrázku by zachovalo neviditelný cíl nad truhlou.
5. Současný obdélníkový součet předmětu a značky vyplňuje i prostor mezi nimi. Po přesunu značky vedle mušle může nadále zasahovat k bráně, přestože obrázky už nebudou překryté.

## 1. Řasy a kříže

- Vrátit původní bitmapu `public/assets/images/underwater/sealed-kelp.webp`. Husté řasy tvoří výplň otvoru; nové kříže jsou až druhá vrstva před nimi.
- Pro každý skutečně zamykatelný vstup použít samostatné editorové hosty řas a kříže. Jejich pozici, hloubku a rozměry číst přes `SceneBuilder`. Kresba musí být zakořeněná na prahu, končit uvnitř otvoru a zachovat poměr stran.
- Nevyrábět univerzální obdélník násobkem šířky dveří. Široký vstup a úzký zadní průchod potřebují vlastní velikost a zarovnání; případná grafická varianta musí vycházet z potvrzené reference.
- Řasy a kříž sdílejí jednu logickou dostupnost z `underwaterHotspotState(worldPlayer, …)`. Žádný nový postup nebo duplikovaná podmínka zámku.
- Změnit jednovrstvé `exits[].blocker` tak, aby řídilo obě kresby. `refreshExits`, `presentUnlocks`, animace rozpuštění a úklid při zániku musejí obsloužit obě. Zápis `revealedPassages`, odměna a dokončovací callback nastanou právě jednou, až po dokončení celé animace.
- V otevřeném stavu nezůstane kříž ani hustá překážka. Během odemykání ještě nevznikne klikatelná volná cesta přes překážku.

## 2. Cesta do každého otvoru

Oddělit oválný medailon se šipkou od perel. Zachovat společnou kresbu medailonu; zrcadlit pouze uspořádání perlové cesty, nikoliv rám, osvětlení ani šipku. Pro středové dveře mají perly stejnou souřadnici X. Všechny perly patří dovnitř skutečného otvoru, žádná nad vrchol oblouku.

Každý medailon a perlová cesta mají vlastní editorový layout. Lze použít jednotlivé pearl hosty nebo samostatný host kompletní směrové varianty; při běhu nepřepočítávat polohu podle jiného prvku. Zvolit variantu, která umožní přesně reprodukovat schválenou kresbu. Počet a rozestupy perel jsou výtvarný layout, nikoli nová herní mechanika.

Směry pro všech 25 existujících východů jsou explicitní:

| Místnost | Doleva | Rovně | Doprava |
|---|---|---|---|
| `sp_post_wreck` | `garden` | `hold` | `canal` |
| `sp_wreck_hold` | `wreck` | — | — |
| `sp_shallows` | `surface` | — | `bell` |
| `sp_bell_hub` | `shallows`, `depths` | `garden` | `canal` |
| `sp_reed_garden` | `bell` | `shrine` | `canal` |
| `sp_sunken_canal` | `bell`, `grotto` | — | `chamber`, `garden` |
| `sp_shell_shrine` | `garden` | — | `bell-shortcut` |
| `sp_current_chamber` | `canal` | — | `bell-shortcut` |
| `sp_glow_grotto` | `canal` | — | — |
| `sp_depth_gate` | `bell` | — | `heart` |
| `sp_lake_heart` | `gate` | — | — |

Dvě jednosměrná příjezdová ústí nadále nemají vstupní značku ani klikací cíl. Nerozhodovat automaticky jen podle `x < 640`; středová zadní brána není levý/pravý vchod podle drobného posunu editoru.

## 3. Středová brána a mušle v zahradě

- Vyjít z potvrzené otevřené reference. Perlová cesta je svisle v otvoru, medailon na spodním prahu. Nenechat nad obloukem duplicitní medailon ani perlu.
- Mušle zůstává samostatný viditelný předmět. Ruka i opakování sdílejí jeden host vpravo vedle ní, stejné rozměry rámu a stejný střed. Změna účelu mění pouze symbol, ne pozici nebo velikost rámu.
- Přesné hodnoty změřit z potvrzeného obrazového souboru po normalizaci do 1280 × 720, ne přebírat jen číselné přání z promptu. Předložení obrázku není důkaz, že model souřadnice dodržel.
- Oddělit vizuální a interakční kolize. Změřit skutečně kreslenou mušli, značku a šipku; potom skutečné aktivní plochy včetně minimálních 44 CSS px na tabletu.
- Pokud jeden velký obdélník mechanismu překrývá bránu, použít samostatné stabilní cíle těla a značky se společným stavem/callbackem. Nevytvářet vyplněný klikací pás přes prázdno mezi nimi. Použít standardní `setSize` + `setInteractive({ useHandCursor: true })`; žádné vlastní posunuté Rectangle hit area.
- Při rozdělení cílů zachovat `waterHotspot` filtrování click-to-move na skutečných interaktivních objektech, zrušení stisku při pointer-out, blokování během knihy/puzzle a nejvýše jednu akci na dotyk. Starší použití v `GuildScene` musí zůstat kompatibilní.

## 4. Truhly bez ikon

- Ve všech stavech truhly vracet `icon: null`. Dostupná truhla nadále provede skutečné `claim` nebo `puzzle`; zamčená pouze existující obrazovou nápovědu; vybraná nic.
- U truhly nepředávat externí marker host do klikacího součtu. Odstranit nepoužívané chest marker placeholdery, jestli je nepotřebuje jiný prvek. Nenechat neviditelnou interakci v místě odstraněné ruky.
- Zachovat otevření, případný zámek, správnou odměnu, jednorázový výběr, návrat z hádanky a kooperaci. Nepřidávat náhradní ikonu nebo trvale nový zvýrazňovací kroužek.

## Pořadí práce po schválení

1. Zapsat přesné schválení a hashe. Ponechat v1 i v2 a jejich stavy oddělené.
2. Připravit výrobní vrstvy se společným rámem a oddělenou cestou, zachovat původní husté řasy. Současně upravit manifesty/textury tak, aby fungoval studený vstup a pilot build.
3. Implementovat společné vrstvy a stavy; doladit zahradu podle potvrzené reference a samostatné cíle skutečně proměřit.
4. Nastavit směry všech 25 cest, zarovnat všechny blokády a odstranit značky u všech truhel.
5. Code review životního cyklu, stavu hostova světa, dostupnosti, bezduplicitního odemykání a obsluhy dotyku. Potom funkční testy a Playwright vizuální přejímka.

## Ověření a podmínky dokončení

Závislost na databázi zkontrolována: popsaná změna je klientská a nepotřebuje novou ani rozpracovanou serverovou migraci. Při rozšíření implementačního rozsahu to ověřit znovu před testy. Testovat výhradně izolované syntetické profily přes `isolateDevProfile`; nečíst skutečné savy. Dřívější úspěšné výsledky v1 nejsou výsledky v2.

- Unit: truhla nemá ikonu v dostupném/zamčeném/vybraném stavu a zachovává akci; všechny východy používají platný editorový layout; neaktivní příjezdy nemají značku; klient hosta určuje viditelnost obou blokujících vrstev.
- Asset/build: původní husté řasy i nově oddělené vrstvy se načtou při studeném vstupu; podvodní grafika neprosakuje do manifestu cechu; pilot build.
- Browser: skutečné vyřešení zahrady otevře oba průchody a odstraní obě blokující vrstvy; opakování nepřidá odměnu; klepnutí na bránu vždy vstoupí do brány a na mušli/opakování vždy spustí hádanku; prázdno mezi nimi není neviditelný cíl. Truhla jde otevřít přes její kresbu bez značky. Zrušení stisku, knihovní input shield a návrat z puzzle zůstávají funkční.
- Upravit starý test pojmenovaný „reachable overlapping targets“: nová podmínka je rozlišení obou cílů bez překryvu. Dokázat skutečný dotyk na tabletu i myš na desktopu, ne pouze zavolat callback z `page.evaluate`.
- Playwright MCP: desktop 1280 × 720 a tablet 1024 × 768, WebGL i Canvas. V zahradě normální/hover/stisk/pointer-out/zamčeno/otevřeno/opakování; kanál včetně truhly; všech 11 místností se zavřenými i otevřenými cestami. U layoutů bez blokovatelného vchodu se stav přirozeně nemění.
- Srovnání: stejné hodnoty HUD, světový postup, kamera, měřítko a zmrazený okamžik animace. Reference zahrady mají nulu many i mincí; otevřený srovnávací stav připravit jako již obnovený svět, odděleně od funkčního testu čerstvé odměny. Snímky vedle sebe i překryv, zdokumentovat skutečně prohlédnuté soubory.
- Pre-reader: zvuk vypnutý a slova skrytá; otvor/cíl/řasy/kříž musí samy vysvětlovat směr a dostupnost. Hra musí zachovat srozumitelnost bez textu. Na této světové obrazovce se nemění žádné matematické znaménko.
- Jakákoliv viditelná odlišnost proti potvrzenému návrhu zůstává otevřená do opravy nebo nového výslovného schválení. Ani odchylku způsobenou ImageGen kresbou okolí neprohlásit automaticky za přijatou. Nikdy nenahradit předlohu screenshotem hry.

Při přípravě 30. listopadu byly prohlédnuté všechny tři vybrané návrhy a současné screenshoty zahrady/kanálu; produkční soubory se tehdy neměnily. Implementace začala po schválení 1. prosince. Výsledky nových testů a prohlédnuté snímky budou zaznamenané samostatně. Žádný commit, push nebo deploy.
