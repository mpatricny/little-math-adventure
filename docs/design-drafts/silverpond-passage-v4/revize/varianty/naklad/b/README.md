# B · Čelisti pro Bruma

[Přeprava ve dvou do 20](./index.html?dva&obor=20&obor2=20&odznova) · [Sólo do 10](./index.html?solo&obor=10&odznova) · [Dvojice s různým oborem](./index.html?dva&obor=8&obor2=15&odznova)

Autorský náhled P03 po opravě spojek vychází z komentářů `7118330d`, `3f1b8734` a `3bf54b22`. Používá místní uložení oddělené od dětských profilů. Komentář se přes `reviewVariant` váže k příslušné jízdě a obsahuje její program a polohu. Hlavní průchod i tento náhled používají stejný výpočet trasy a stejný obraz.

## Co se děje na trati

1. Po spodní koleji jede vůz s čelistmi a čepem zleva přes most. Za rozvětvením musí zastavit na zlatém čísle a přehodit výhybku. Pak může couvat po stoupající větvi do strojovny vlevo.
2. Jeřáb přejede nad vůz a zvedne obě čelisti s čepem. Přenese je na stojan u Bruma. Když se vůz prázdný vrací, zableskne se v rudě a páka se sama přestaví.
3. Každý hrdina se svou liškou vyjede zvlášť. Přestaví se zastávky, číslování i zásoba kamenů. Při společném převozu čelistí a práci s jeřábem se použije nižší z obou oborů. Pro každou osobní jízdu pak platí vlastní obor hráče.

Tyrkysová označuje aktuální polohu. Zlatě září nejbližší cíl a pozdější zastávku označuje zlatý okraj. Číslo na kameni udává počet úseků, šipka směr. Přejetí cíle je dovolené v celé délce očíslované trati. U delších tras je potřeba jet za cíl, vrátit se k němu nebo se s vozíkem několikrát přesunout mezi oběma větvemi.

Klepnutí přidá nebo odebere krok, přetažení umožní záměnu. Některé kameny smějí zůstat v zásobníku. Prázdné místo program přeskočí. Zelené kolo spustí celou jízdu, tyrkysové jeden příkaz. Červené kolo zastaví jízdu. Chybný krok a dosažené místo zčervenají. Sestavenou řadu lze opravit.

Obnovení stránky načte rozpracovanou řadu. Při obnovení během návratu prázdného vozu lze pokračovat rovnou od následujícího úkolu. Tlačítko **Znovu tady** vrací pouze právě otevřený úkol, zato **↻** začíná celou přepravu znovu. Volba `odznova` se po prvním načtení odstraní z adresy.

## Obtížnost

| Obor | Co musí dítě vymyslet |
| --- | --- |
| 5 a 8 | Vybrat vzdálenost mezi dvěma čísly a správný směr. K oběma cílům dojede přímo. |
| 10 | Jedna vzdálenost nesedí. Dítě potřebuje přejet a vrátit se. |
| 12 a 15 | Zkombinovat více přesunů a nechat si vhodné kameny pro cestu zpět. |
| 20 | Počítat s velkými skoky v obou směrech a s více změnami směru i po přestavení výhybky. |

### Příklad základního zadání do 20

| Část | Program | Zastávky |
| --- | --- | --- |
| Čelisti | →3 →9 páka ←9 | 7 → 10 → 19 → 10 |
| Jeřáb | →4 →2 zvednout ←6 položit | 11 → 15 → 17 → 11 |
| První dvojice | →6 ←3 →11 páka ←10 | 4 → 10 → 7 → 18 → 8 |
| Druhá dvojice | →12 páka →1 ←11 | 5 → 17 → 18 → 7 |

## Obměny a kontrola

`stages({pair,limits})` z [program.js](./program.js) poskytuje 24 základních zadání. `obmena(job, seed)` z [obmeny.js](./obmeny.js) pro číslo 0 vrací původní úlohu, pro další čísla střídá šest zásobníků každého úkolu. Na stejných stanovištích je tak k dispozici 144 zásobníků. U oborů 5 a 8 se mění nadbytečné kameny, od 10 se mění i správné pořadí příkazů. V sólu vzniká 216 kombinací sad a ve dvou 1 296. Počítají se rozdíly v obsahu, pouhé pořadí tlačítek výsledek neovlivní.

Příkaz `node --test trat.test.mjs` ověřuje všechny úlohy dvěma nezávislými výpočty. Do deseti existuje jediné správné pořadí. Nad deset je přípustných 3 až 5 programů a alespoň tři různé kombinace kamenů. Nejkratší program potřebuje tři nebo čtyři přesuny a obsluhu mechanismu. Kontrola zahrnuje i kratší programy, další odjezd z cíle, návrat před položením nákladu, obě větve trati a jeden platný první krok animované ukázky. `solutions(job)` z [reseni.mjs](./reseni.mjs) vrací pro automatickou zkoušku pole řešení vyjádřených indexy v zásobníku. Hra při vyhodnocování kontroluje každý jednotlivý pohyb a dosah mechanismu.

Další testy kontrolují obě kola na kolejnici, uchycení štítků, výhybku, dotykové plochy, obnovu řady, krokování, pozice po posunutí čísel z 0–10 na 10–20 a kombinace oborů ve dvou. Fyzické kameny, výměny a toleranci dotyku poskytuje původní `rails()`. Obraz používá [malbu B](../hala-B.jpg), atlas Bruma, původní posádky a [model vozíku](../../koleje/model). Geometrii a kotvy lze upravit v [scenes.json](./scenes.json).

Na snímcích z 16. prosince jsem zkontroloval tichý průchod do 20 na tabletu se dvěma hráči v `/tmp/preklad-trasy-b-tablet-20-20` a na počítači s jedním do 10 v `/tmp/preklad-trasy-b-desktop-solo-10-10`. Na obou zůstala čísla čitelná a zdviženou páku bylo vidět i při přejezdu vozíku. Snímky předcházely doplnění zlatého okraje pozdějšího cíle a otáčení cestujících podle směru pohybu. Tyto průchody neověřují ozvučení, odeslání komentáře ani čitelnost po natočení tabletu.
