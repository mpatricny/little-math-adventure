# Silverpond ve hře

Brusírna a Pythie v Silverpondu používají stejné ovládání a stejný výpočet jako v první vesnici. Názvy tříd s příponou `MockScene` zůstaly kvůli uloženým pozicím, editoru a návaznostem scén. Všechny přechody obsluhuje běžící hra v Phaseru.

## Jak projít kapitolu

1. Po prvním vítězství nad druhem se v jeho knize objeví tvor, jeho krystal a domov. Z knihy se dá jít na správný brus i přímo k mapě.
2. V brusírně dítě rozdělí nebo sloučí kameny, doplní číselnou pyramidu a vybrousí krystal pro konkrétního tvora. Hotový brus dodá čtyři many. Rituál je odečte po poslední správné odpovědi. Chybějící manu lze doplnit tréninkem u Pythie.
3. Na mapě dítě vybere tvora a projde portálem. Sám hráč řeší tři pavučiny. Ve dvou se střídají A, B, A, B, A, B. Každý dostává vlastní zadání podle svého učiva. Chybná odpověď nepřidá kolo.
4. Pět proudů na hladině a šupina od víly zpřístupní ponor. Šupinu dostanou oba účastníci vítězství v poslední vodní aréně. Voda promění hrdiny v plavce a jejich aktivní lišky v oranžové rybky s barvou run podle vlastníka.
5. Oprava podvodního mechanismu a rituál příslušného tvora společně rozsvítí pečeť u zvonu. Obě pečeti zpřístupní cestu ke strážci.
6. Vítězství nad Hloubkem dá dětem perlu. Šipka i usazená perla vedou jedním stiskem na hladinu. Po vybroušení jeho krystalu je Pythie pošle zpět do Tiché hlubiny. Poslední pavučiny probudí nové srdce jezera. Tlačítko **K srdci** vrátí děti do místnosti k Hloubkovi. Pokud mezitím odejdou na mapu, stejná cesta zůstane dostupná i po načtení hry.
7. Teprve teď lze vzít modrý krystal. **K lodi** vede k raketě. **Zůstat** umožní dál plavat, šipka k hladině pak vede rovnou k raketě. Cestu do Kamenohradu otevře vložení krystalu do druhé objímky a dokončení kalibrace.

| Tvor | Domov | Účinek |
| --- | --- | --- |
| Krunýřek | Mlýnská zátoka | Mlýnské kolo a proud k molu |
| Mloček | Zatopené lázně | Proud od lázní |
| Ploutvička | Stříbrné mělčiny | Proud z mělčin |
| Bublinka | Račí stavidlo | Proud od stavidla |
| Perlička | Perlové ostrovy | Proud od ostrovů |
| Pancéřový koník | Korálová stáj | Pečeť proudu po opravě rozvodů |
| Runová loděnka | Spirálový útes | Pečeť ozvěny po vyřešení svatyně |
| Hloubek | Tichá hlubina | Nové srdce a uvolnění Zyxova krystalu |

## Ověření vydání

`npm run cloudflare:check` připraví místní sestavení. Potom `npm run test:e2e:release-build` spustí mimo jiné `e2e/release-training/silverpond-entry.spec.ts`. Na izolovaných uložených pozicích ověří cestu z nabídky hráčů od rakety k Pythii a první rituál po záchraně Krunýřka. V obou případech se znovu načte stránka a hráč pokračuje z nabídky. Test nepoužívá vývojové zkratky ani skutečné rodinné účty.

## Místní ověření

Po spuštění `npm run dev` lze na místní adrese otevřít některou z následujících pozic. Platí jen ve vývojovém sestavení. Po prvním otevření se pokračuje z posledního uložení. Jiná číselná hodnota `&take=2` založí další oddělenou pozici. Přepínač `&coop=1` vytvoří dvojici. Vývojové pozice mají pro snadnější test perlové vybavení, vlastní klíče úložiště a vypnutou synchronizaci i analytiku.

| Parametr | Výchozí stav |
| --- | --- |
| `?silverpond=arena` | Město před první místní arénou |
| `?silverpond=turtle` | Právě zachráněný Krunýřek |
| `?silverpond=town` | Všech pět druhů z hladiny a šupina, žádný rituál |
| `?silverpond=swim` | První volné plavání v mělčinách |
| `?silverpond=seals` | Oba mechanismy opravené, oba podvodní rituály zbývají |
| `?silverpond=guardian` | Před soubojem s Hloubkem |
| `?silverpond=pearl` | Po uklidnění Hloubka a před vynořením |

Dlouhý test projde celou kapitolu bez přepínání scén z testu. V soubojích používá rychlejší čas a správné odpovědi na běžící tabuli. V brusírně, při rituálech a v raketě používá skutečné ovládací prvky.

```sh
LAKE_JOURNEY=1 npx playwright test -c e2e/silverpond/playwright.config.ts --project=tablet-canvas
LAKE_JOURNEY=1 LAKE_PARTY=2 npx playwright test -c e2e/silverpond/playwright.config.ts --project=tablet-canvas
npx playwright test -c e2e/silverpond/playwright.config.ts rituals.spec.ts
```

Volitelná proměnná `LAKE_SHOTS=artifacts/silverpond-game` uloží snímky z průchodu. Dlouhé testy oddělují `solo` a `pair`. Běžné testy ukládají snímky do složek podle názvu projektu.

## Hranice systémů

- `public/assets/data/puzzles/silverpond-sites.json` obsahuje pořadí, druhy, souřadnice, dělení kamenů a vazby na odemknutí. Soupisky soubojů nadále určuje `encounters.json`.
- `SilverpondRituals.ts` spravuje oddělený postup jezera. Starším uložením ponechá dříve otevřený ponor, dosažené pečeti i získaný modrý krystal. Rozpracované úlohy v obou krajích se ukládají zvlášť. Perla je jednorázový příběhový stav odvozený z vítězství a dokončení srdce.
- `RuneFishRig` vykresluje páteř, ploutve, ocas, oči a runy. `RuneFishSprite` reaguje na rychlost skutečného plavce, útok a zásah. Vybavení zůstává lišce. Plavecká podoba používá `MermaidSprite` a vzhled profilu.
- `src/ui/pythia/lake` vykresluje proudy za mosty, vodu, kolo a jednotlivé stupně probuzení. Schválené podklady jsou v [adresáři domovů](../public/assets/ui/pythia/lake). Podklady, pohyb hlavních tvorů, světlo, ovládání a úlohy mají samostatné vrstvy. Náhledové HTML se ve hře nespouští.
- `SceneAssetPlugin` připravuje obrázky domů při příchodu do města. Velké prostředí rituálu se načte až pro zvolený domov. Když stahování selže, město nabízí opakování jen chybějících položek.
- Českou řeč spouští `LakeGuide` přes `AudioDirector`. Změna scény, přerušení nebo ztlumení zastaví čekající část rozhovoru. Žádný přechod nečeká na konec zvuku.

## Vizuální kontrola v běžící hře

Zkontrolováno v Chromium ve WebGL 1280 × 720 a s dotykovým ovládáním v Canvas 1024 × 768. Druhé rozlišení simuluje tablet. Při kontrole s vypnutou řečí a skrytými popisky zůstaly k dispozici portréty, obrysy prázdných polí, ukázka tahu a obrázkové cíle. Názvy níže odkazují na místní záznamy z testu, které se nedodávají do hry.

- `current-village`, `current-shelf`, `current-bench`, `current-part`, `current-book`, `current-guide`, `current-portal` ukazují ruční průchod dveřmi, vybroušení prvního kamene, odhaleného Krunýřka a zamčené sousední domovy.
- `current-ritual`, `current-2`, `current-3`, `current-wheel`, `current-activated` sledují výběr uzlů i hodnot šipek, postupné rozsvěcení ornamentu a návrat k prvnímu proudu. V dalších domovech se kontrolovaly i chybná odpověď, oprava a výměna portrétů.
- `jump`, `swimmers`, `pair-left`, `pair-right`, `pearl-hover`, `pearl-out`, `heart-map`, `heart-restored`, `claimed-before-staying`, `stay-at-heart` pokrývají ponor, změnu směru obou plavců, rybky, aktivní i uvolněnou perlu, návrat portálem a volbu po převzetí krystalu.

Fyzický tablet a srozumitelnost pro děti je potřeba hodnotit zvlášť. Automatické souboje s rychlejším časem neměří obtížnost ani délku hraní dítěte.
