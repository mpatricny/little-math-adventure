# Kamenohrad na jednom tabletu

Rodinná Výprava vede od Zyxovy lodi přes Velkou terasu do Kamenohradu. Po osvobození brouků a vyvážení kabiny se dá sjet do první stanice Opuštěných dolů a vrátit se nahoru. Brusírna a pokračování za stanicí zůstávají v návrhu. Vydání používá samostatný místní balíček. K načtení rodinných profilů a odeslání jejich pokroku potřebuje Mac připojení k internetu. Tablet zůstává na stejné domácí Wi-Fi. Veřejná verze hry se tímto postupem nemění.

## Hraní

1. Na připraveném Macu otevři [Spustit.command](Spustit.command). Když výprava už běží, další kopie se nespustí. Nech Mac vzhůru.
2. Na spárovaném tabletu obnov stejnou kartu mezi úkoly. Jen pro nové zařízení nebo po vypršení párování otevři na Macu [párování](http://127.0.0.1:8791/tablet). Tablet načte QR kód, případně na něm zadej adresu z obrazovky Macu a osmimístné číslo. Každý kód je jednorázový a platí 15 minut. Obnovení obrazovky s QR kódem vystaví nový kód. Spárované zařízení může hrát sedm dní.
3. Na tabletu potvrď jména, vyber barvy a vzhled a potvrď šipkou. Vpravo nahoře otevři pauzu a zvol **Celá obrazovka**. Funguje v prohlížečích s podporou celé obrazovky. Vedle je ztišení.
4. Výprava se vrací k poslednímu uloženému místu v tomtéž prohlížeči. Uprostřed boje může po obnovení začít střet znovu. Přijaté odpovědi se při odeslání nebo opakování přenosu započítají jen jednou. Při výpadku spojení nech aplikaci otevřenou, dokud nezmizí upozornění na neuložené údaje.

Na stejné adrese lze hrát ve dvou, s `?solo=1` nebo `?solo=2` samostatně. Každá sestava má vlastní cestu. Volba `?vzhled` znovu otevře šatnu. Volba `?nova` po potvrzení vzhledu zahájí novou cestu dané sestavy od lodi, zachová dosavadní učení i komentáře. Při změně adresy Macu nebo prohlížeče je potřeba tablet znovu spárovat. Poloha v kapitole se mezi adresami nepřenáší.

Hudbu a hlasy lze ztišit v nabídce výpravy. Hudba se při pauze a otočení na výšku zastaví. Čas ve skladbě se ukládá na zařízení k sestavě hráčů, odděleně od výsledků počítání. Po úplném zavření prohlížeče může být k přehrání potřeba dotyk.

## Co se kam ukládá

- Do připojeného rodinného profilu se při hraní ukládají vzhled, první odpovědi hráče z plavby, bojů, obrany, lišky a těžby, dovednosti, denní postup a případný postup na vyšší úroveň. Rozhoduje první odpověď včetně chybné. Přenos má oddělené fronty pro obě místa a potvrzení pořadí v profilu. Při konfliktu se znovu načte novější stav.
- Připojená Výprava používá peníze a manu každého hráče. Odměny za vítězství a zkoušky, nákupy, výměny i odpovědi z přípravy výstroje se ukládají do profilu. Při dalším odeslání stejné události se změna neprovede podruhé. V domácí verzi na tabletu zůstává stav cesty včetně polohy, pečetí, rudy, životů, nabitých run a rozdělaných hlavolamů. Přesun kamene, změna kroužku ani kliknutí na cestu se nevydává za vyřešený početní příklad.
- Čas hledání na vodní mapě se do rychlosti početních odpovědí nezahrnuje. Osobní tempo se na začátku každého souboje vyhodnocuje zvlášť podle hráče, dovednosti a tvaru příkladu. Při méně než pěti platných časech se nedosazuje žádný náhradní čas. Při rychlé správné samostatné odpovědi se do útoku přidává bod. Obtížnější příklad se třemi čísly má vlastní násobek.
- Soukromé soubory a zálohy jsou v ignorované složce `.local-saves/vyprava`. Na tabletu jsou dostupné jen vybrané herní údaje. Přístup do rodinné služby zůstává na Macu. Spojení mezi Macem a tabletem používá místní HTTP, proto hra patří na důvěryhodnou domácí síť. Nespouštěj dvě rozehrané karty pro tutéž dvojici současně.
- [Autorský deník](http://127.0.0.1:8784/Revize.html) běží na samostatném místním serveru `serve.mjs` ve složce návrhu. **Hotovo** uloží komentář k vybranému pohledu. **Exportovat vše** je dobrovolná kopie. [Autorský průchod](http://127.0.0.1:8784/Pruchod.html?boj=hra&dva) má vlastní postup a možnost přeskakovat. Zapsané poznámky zůstávají i při restartu hraní.

## Aktualizace domácího balíčku

Z kořene projektu spusť `node scripts/vyprava/balicek.mjs` po sestavení upravených scén. Každý balíček je samostatný a obsahuje i hudbu z alba. Výpis uvádí šestnáctimístné číslo vydání. Živý server dál používá předchozí verzi.

1. Před nasazením ověř soubory příkazem `node scripts/vyprava/vydani.mjs overit VERZE`. Na izolované kopii spusť `node scripts/vyprava/server.mjs --hora --verze=VERZE`. Číslo místo `VERZE` opiš z výpisu. Postup zkontroluj podle části o zkoušce níže.
2. Po úspěchu zvol připravenou verzi příkazem `node scripts/vyprava/vydani.mjs zvolit VERZE`. Při příštím spuštění se načte automaticky. Otevřený server s podporou změny vydání umí načíst volbu signálem `SIGUSR2`. Před použitím ověř přesný proces a jeho verzi. Server ověří každý soubor a při chybě ponechá předchozí vydání.
3. Na Macu ověř číslo v hlavičce `X-Kamenohrad` na `http://127.0.0.1:8791/`. Stejným postupem lze zvolit jiné ověřené vydání. Změna balíčku nikdy nevyžaduje smazání uložených pozic nebo vytváření nové dvojice.

## Otočení tabletu a soukromý rozbor

V režimu celé obrazovky Výprava zkusí zamknout orientaci na šířku. Pokud to prohlížeč neumí, při otočení na výšku se zobrazí stejná výzva jako v hlavní hře. Čas na odpověď se v boji a při těžbě zastaví. Po návratu na šířku se vrátí stejný příklad. Pokud byla otevřená pauza, pokračování stále čeká na hráče.

Pro rozbor jedné výpravy slouží dvojice místních snímků před hraním a po něm. Oba musí mít stejný formát jako soubor `pro-zkousku.json`. Spusť z kořene projektu `node scripts/vyprava/rozbor.mjs pred.json po.json rozbor.html`. Volitelný poslední parametr je čas spárování v ISO, pokud odpovídá začátku daného hraní. Vstupy i výstup patří do `.local-saves/vyprava`. Rozbor nenačítá cloud, nemění profily a odmítne neúplnou historii. Rozlišuje časy zápisu na server, odezvy a odstupy mezi zápisy. Polohu v hoře ani skutečnou délku přestávek z nich určit nelze.

## [Deník úloh](http://127.0.0.1:8791/rozbor)

Otevři ho na Macu, kde běží domácí výprava. Po obnovení uvidíš nové záznamy. Nahoře lze vybrat jednu výpravu nebo všechny. Rozbalením seznamů dole najdeš jednotlivá řešení a přiřazení příkladů k místnostem a střetům.

- Čas začíná zpřístupněním úlohy. Do celkového času patří i opravy. První čas pavučiny končí prvním úplným vyplněním sítě. Kliknutí na prázdné pole, přesun nebo vymazání jednotlivého čísla se samostatně nepočítá jako řešení. Při střídání v obou směrech se měří vždy jen tah daného hráče. Společný most a světla na molu jsou jen jeden záznam pro družinu.
- Skrytá karta, pauza, překrytí při otočení na výšku a stroj po spuštění plánu čas zastavují. Čekání s otevřenou aktivní úlohou se započítá. Otevřený hlavolam má průběžný místní záznam po osmi sekundách, také při změně tahu a při opuštění stránky. Náhlý pád aplikace může ztratit poslední nezapsaný interval. Nové otevření stejného tahu naváže na záznam. Částečně změřené a nedokončené úlohy nevstupují do průměrů.
- U jednotlivých sítí se zobrazí číselný obor, stupeň, počet doplňovaných míst, výsledek prvního řešení, čas včetně oprav a nápověda. Změna času porovnává nejbližší předchozí dokončenou síť téhož hráče se stejnou předlohou, oborem, stupněm, počtem míst a stejným použitím nápovědy. Pomlčka znamená, že takový vzorek chybí. Pás pod jménem zachovává pořadí změn úrovně včetně případného návratu.
- Pro nové pavučiny se bere přirozený číselný obor počítání z profilu. Stupeň 1 patří k 0–5, stupeň 2 k 0–8 a 0–10, stupeň 3 k 0–20 bez přechodu i s přechodem. Rozehrané zadání se při návratu nemění. Deník nijak nezasahuje do obtížnosti nebo herních odměn.
- Čas boje a těžby v souhrnu odpovídá součtu časů do prvních odpovědí. Kroky na jezeře mají i vlastní hodiny s opravami. Jejich odpovědi se proto v celkovém čase nesčítají podruhé.
- Zařízení odesílá měření do místního deníku na spárovaném Macu. Údaje zůstávají v souboru `.local-saves/vyprava/denik.json` mimo herní profily. Náhodné číslo výpravy a místo v dvojici propojí průběžné zápisy. Čas a nápovědy u hlavolamů se neodesílají do rodinné služby. V autorském průchodu, kde lze úlohy přeskočit, se tento rodinný deník nevede. Záznamy vznikají až po načtení verze s měřením. Předchozí pokus lze rozebrat jen ze snímků uvedených výš.

## Zkoušky bez zápisu do účtů

Na připraveném Macu lze z kořene projektu spustit `node scripts/vyprava/server.mjs --hora` bez přepínače `--family`. Zkouška používá pouze místní kopie v paměti na adrese 127.0.0.1 na portu 18889. Tento režim nepotřebuje přístup k rodinné službě. Prohlížeč pro zkoušku musí používat prázdný profil. Nespouštěj průchody souběžně nad stejnými kopiemi, protože test ověřuje přesné přírůstky.

```sh
./node_modules/.bin/vitest run --maxWorkers=1 --exclude 'artifacts/**' scripts/__tests__/vyprava.test.mjs src/systems/__tests__/PersonalBattleBonuses.test.ts
cd docs/design-drafts/silverpond-passage-v4
node vyprava/hlas-rohace.mjs
node vyprava/overeni-mesta.mjs vse
node vyprava/overeni-mesta.mjs vse solo desktop
node --test revize/boj/kontrola-{protiutoku,tempa,vypravy,stretu,portalu}.mjs
PASSAGE_PORT=18889 node vyprava/pruchod.mjs copies continuous counter clocks refresh
PASSAGE_PORT=18889 node vyprava/pruchod.mjs copies continuous counter clocks repair refresh flight hudba
PASSAGE_PORT=18889 node vyprava/pruchod.mjs copies solo continuous refresh counter clocks repair
node vyprava/otoceni.mjs
node vyprava/otoceni.mjs mine window
node vyprava/otoceni.mjs gl
node vyprava/chuze.mjs cpu
node vyprava/chuze.mjs gl
```

Pro porovnání soubojů před výměnou souboru nastav při sestavení `node revize/boj/balicek.mjs` i při zkoušce stejnou cestu v `VYPRAVA_ZKOUSKA`. Hra pak zůstane beze změny a připravenou verzi použije pouze izolovaný test. Po ověření lze balíček sestavit běžným způsobem bez této proměnné. V produkčním režimu tabletu není dostupná ladicí proměnná s přístupem do scény.

V testech jsou nezbytné i snímky a ruční kontrola vysvětlení bez zvuku a textu podle [kontroly rozhraní](../../docs/UI_PRE_READER_GATES.md). Výsledek na simulovaném tabletu sám o sobě nepotvrzuje ani plynulost na konkrétním zařízení, ani autorské schválení grafiky.
