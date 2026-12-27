# Kamenohrad po playtestu

Obě hráčky mohou při první návštěvě zbrojnice po kovárně získat meč +7 nebo štít +7 za vlastní žeton. Kdo zvolí štít, platí za meč v mincích. Broučí pečeť je samostatná odměna pro družinu. V následujícím výpočtu ji nikdo nesměnil.

| Výstroj | +7 | +8 | +9 |
|---|---:|---:|---:|
| Meč | 420 | 550 | 680 |
| Štít | 400 | 520 | 640 |

Při placení se odečte celá cena. Po meči +8 je na meč +9 potřeba našetřit dalších 680. Vyšší stupeň lze koupit rovnou. [Ceník](design-drafts/silverpond-passage-v4/patro/sortiment.js) používá zlaťáky po deseti měďácích. Tabulky uvádějí měďáky stejně jako ukazatel ve hře.

## Odměna v T01

| Režim | Běžní soupeři | Silnější soupeři | Průměr navíc za silnější |
|---|---:|---:|---:|
| Sólo | 25–40 | 41–45 | 10,5 |
| Ve dvou, pro každou | 50–80 | 82–90 | 21 |

[Střet T01](design-drafts/silverpond-passage-v4/revize/boj/stret.js) používá u silnějšího soupeře stejné rozpětí losování jako dřív. Dolní hranice se posunula těsně nad maximum běžného soupeře. Proti původním 12–16 v sólu a 24–32 ve dvou tak hráčka za silnější variantu dostane o 29, respektive 58 měďáků víc. Ceny ani odměny v jiných střetech se nezměnily.

## Kolik zbude bez utrácení

V pilot-0.1.36 lze dojít po výtah. Údaje z dolů od opravy topení dál jsou výhled na připravovanou část výpravy.

Výpočet zachycuje jeden úspěšný průchod po jednotlivých zastávkách. Hráčka A začíná se 147 měďáky a hráčka B s 391. V obou případech se počítá s mečem a štítem z hlubin a s liškou. Při této sestavě vybral herní výpočet silnější protivníky v R01, T01 a T03. Při jiném vybavení nebo po zlepšení se může volba změnit.

Každý účastník, který v boji odpovídal, dostane při výhře celou vylosovanou částku. Počítám s účastí obou v každém boji. Nezapočítávám odměny za zvládnutí učiva, opakování, koupi dalších věcí ani směnu pečeti. Částky v tabulce jsou kumulativní průměry.

| Kdy | Výdělek každé od nuly | A | B | Sólo od nuly |
|---|---:|---:|---:|---:|
| První návštěva | 184 | 331 | 575 | 113 |
| Návrat pro spojky | 249 | 396 | 640 | 163 |
| Po královně | 373 | 520 | 764 | 275 |
| Po opravě topení bez odboček | 492 | 639 | 883 | 394 |
| Navíc s hnízdem | 592 | 739 | 983 | 494 |
| S hnízdem i truhlou | 607 | 754 | 998 | 509 |

## Kdy budou mít dost na meč

Hra losuje celočíselnou odměnu zvlášť za každého soupeře. Výpočet sčítá pravděpodobnosti všech možných výsledků losování. U dvojice se stejnou výchozí částkou a plnou účastí vyjde nákup oběma současně, protože odměnu hra losuje společně. Procenta předpokládají stejnou sestavu soupeřů v každém průchodu a žádné dřívější výdaje.

- B má už při první návštěvě 557–593. Na meč +8 má jistě dost. Pokud počká až po královně, má 696–832 a může koupit rovnou meč +9.
- A má po královně 452–588. Šance na meč +8 je v tu chvíli 2,5 %. Po opravě topení má 552–726 a na +8 dosáhne vždy. Pokud šetří rovnou na +9, po přidání hnízda jí nákup vyjde ve více než 99,9 % případů.
- Při startu bez úspor činí výdělek ve dvou i se všemi uvedenými odbočkami 500–714. Šance na nákup +8 je 98,2 % s hnízdem a 99,9 % i s truhlou. Na +9 vyjdou peníze v méně než 0,1 % případů. Sólo je rozsah 420–598 a šance na +8 je 1,7 %.

## Co sledovat příště

Pro okamžité první vylepšení stačí osobní žetony. Rozdíl 244 měďáků z minulé kapitoly se při stejných odměnách zachová. Při dalším playtestu stojí za to zapsat výběr za žeton, směnu pečeti a zůstatek při cestě pro spojky. Pokud hra zvolí ve všech střetech běžné soupeře, je ve dvou s oběma odbočkami průměrný výdělek 576 a šance na +8 bez úspor 88,6 %.

## Jak výpočet zopakovat

[Výpočet](../scripts/vyprava/ekonomika.mjs) v této verzi počítá průchod až po královnu. Načítá pořadí cesty a rozmezí z [herního výpočtu odměn](../scripts/vyprava/odmeny.js). První argument určuje silnější střety, další argumenty výchozí peněženky. Jedna částka znamená sólo, dvě znamenají co-op. Pomlčka zvolí všude běžné soupeře.

```sh
node scripts/vyprava/ekonomika.mjs R01,T01,T03 147 391
node scripts/vyprava/ekonomika.mjs R01,T01,T03 0 0
node scripts/vyprava/ekonomika.mjs R01,T01,T03 0
node scripts/vyprava/ekonomika.mjs - 0 0
```
