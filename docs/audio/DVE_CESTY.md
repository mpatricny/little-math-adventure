# Dvě cesty · Zyxův hlas

[Poslechnout 51 českých replik](dve-cesty.html) · [Vidět výsledek ve hře](../design-drafts/zachraneni-v1/ZAPOJENI.md)

Stránka funguje přímo z disku. Vybraná věta se přehraje ze stejného souboru WAV jako ve hře. Obrázky ilustrují příslušnou část hry. Přepínač **Hrát za sebou** spustí po doznění další větu ze zvolené skupiny.

## Jak si ověřit, že replika sedí

| Situace | Co zazní |
| --- | --- |
| Přesnost už stačí. Čas klesl z 9,2 na 8,4 sekundy při cíli 7 sekund. | [„Jde ti to rychleji! Jen tak dál!“](dve-cesty.html#practice.faster-again) |
| Nově stačí čas. Chybí přesnost. | [„Už počítáš dost rychle. Teď zkus udělat o chybičku míň.“](dve-cesty.html#practice.fast) |
| Nově stačí přesnost. Chybí rychlost. | [„Už počítáš dost přesně. Ještě o kousíček rychleji.“](dve-cesty.html#practice.precise) |
| Otevřelo se víc zkoušek pro lišku. | [„Podívej! V katakombách se otevřelo víc zkoušek pro lišku!“](dve-cesty.html#fox.several) |
| Současně se otevřela zkouška v cechu a v katakombách. | [„V cechu na tebe čeká zkouška. A podívej, otevřely se i dveře pro lišku!“](dve-cesty.html#route.both) |
| Hráčka postoupila a má víc zdraví. Útok zůstává stejný. | [„Postupuješ na další úroveň! Máš víc zdraví.“](dve-cesty.html#level.health) |
| Uložení úspěšné zkoušky selhalo. | [„Výsledek se nepodařilo uložit.“](dve-cesty.html#trial.unsaved) |

Při tréninku má přednost otevřená zkouška, potom nová fajfka, viditelné zlepšení a nakonec zbývající krok. Pro pochvalu se porovnávají hodnoty zobrazené na kartě stejného modulu a stupně. Zyx řekne „jen kousek“, když v aktuálním vzorku chybí nejvýš jedna správná odpověď a čas přesahuje cíl nejvýš o desetinu. Vstup do zkoušky dál řídí pravidla katakomb.

Společné vítězství má jednu oslavu. Upozornění na krystaly zazní, pokud je dostaly obě hráčky. Osobní výsledky patří vždy příslušnému portrétu. Volba u Zyxe funguje pro každý modul. Všechny repliky fungují s libovolnými jmény hráčů. Při prvním setkání s liškou zůstává rozhovor hrdiny s liškou.

## Přehrávání a uložení

- Fanfára dohraje před řečí. Pokračovat lze už během věty. Přechod na jinou kartu, pauza, ztlumení nebo odchod řeč přeruší. Opožděné načtení staré věty ji znovu nespustí.
- Při vypnutém hlasu lze projít všechny kroky. Offline příprava může mezitím uložit zvuky na pozadí. Poškozený zvuk neblokuje tlačítka.
- Ve Výpravě přehrává zvuk hlavní okno. Izolovaná herní deska posílá pouze označení věty a pořadové číslo. Hlas při řeči ztiší hudbu. Dílčí kámen může přinést osobní úspěch. Otevřený průchod se slaví až na konci těžby.
- Ve hře je 51 nahrávek o délce 136,6 sekundy, celkem 12 050 314 bajtů. Hlas Zyx namluvil Will v modelu Eleven Multilingual v2. Generování spotřebovalo 857 zahrnutých kreditů. Všechny nahrávky prošly poslechem. Dvě delší pauzy v replikách o cechu jsou zkrácené s krátkým prolnutím v tichu.

## Jak kontrolu zopakovat

```sh
npm run check:game
npm run test:release:unit
npx playwright test --config e2e/practice/choice.playwright.config.ts
npm run test:e2e:release-training
npm run test:e2e:release-preparation
npm run cloudflare:check
npm run test:e2e:release-build
```

[Výběr vět](../../src/ui/paths/PathSpeech.ts) · [Scénář](elevenlabs-batch.json) · [Parametry nahrávek](paths-voice-checks.json) · [Kontrola skutečných zvuků](../../scripts/__tests__/path-voices.test.mjs) · [Test přechodů ve hře](../../e2e/practice/speech.spec.ts)

## Místní kontrola před vydáním 22. prosince 2026

| Oblast | Co prošlo |
| --- | --- |
| Hlas | Všech 51 vět přehrál herní zvukový systém ve správném pořadí. Každá dozněla před začátkem další. Poslechová stránka přehrála stejnou sadu z disku. |
| Hra | TypeScript a 1 532 testů ve 136 souborech. Samostatná kontrola Kamenohradu pokryla 55 případů. |
| Před vydáním | Všech 533 testů prošlo v pracovním adresáři i v dočasné kopii s pravidly výběru souborů z GitHubu. Předvydávací testy teď mají k dispozici scénář, seznam nahrávek, výsledky měření a poslechovou stránku. |
| Vítězství | Všech 22 scénářů pro trénink, postup, volbu režimu a zachráněné tvory. V 89 sestavách test porovnal každý obrázek s prázdným pozadím ve stejné fázi animace. Všech 54 podob bylo vidět, včetně tvorů ve 30 podvodních sestavách. |
| Zkoušky a odměny | Prošlo 15 scénářů katakomb. Zkontrolovali jsme také vítězství ve WebGL a Canvasu, společné odměny za hlavolamy a obnovení hry. Při zamítnutém zápisu Zyx ohlásí chybu ukládání a lišce nepřibude odměna. |
| Příprava | Všech 8 kombinací meče a štítu, počítače a tabletu, WebGL a Canvasu. Zkontrolovali jsme chybné i správné odpovědi a uložení tří získaných run. |
| Výprava | Po prvním kameni Zyx oznámil odemčení osobní zkoušky. Oznámení o volném průchodu patří až k dokončené těžbě. Pauza, ztlumení a odchod během načítání fungovaly i na izolované herní desce. |
| Sestavená hra | Všech 10 průchodů sestavenou hrou a samostatná kontrola offline aktualizace. Na druhém simulovaném tabletu se každá odpověď přenesla právě jednou. |
| Soubory | Všech 3 101 souborů splnilo limity hostingu. Všech 1 515 souborů z offline soupisu včetně 51 nových nahrávek odpovídalo uvedeným velikostem a kontrolním součtům. Obě sestavení měla shodnou revizi `ebf78ef41a2a275c2b0c797b`. |

Na počítači i v emulaci tabletu jsme zkontrolovali také [volbu beze slov](../design-drafts/zachraneni-v1/hra/overeni/volba-bez-slov.png), [oddělené odměny](../design-drafts/zachraneni-v1/hra/overeni/vrak-spolu.png) a [zkoušku s liškou](../design-drafts/zachraneni-v1/hra/overeni/lisci-zkouska.png). Při vypnutém hlasu se dá pokračovat. Při rychlém přechodu na další kartu ani při poškozeném souboru se řeč nepřenáší na dalšího hráče.

Jednotlivé sady se překrývají. Testy proběhly místně s dočasnými profily. Sada 533 předvydávacích testů i sestavení prošly na Node.js 24.20.0 i 22.24.0. Veřejné vydání a zkouška s dětmi na fyzickém iPadu jsou samostatné kroky.
