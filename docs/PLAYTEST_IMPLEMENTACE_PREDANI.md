# Předání druhého playtestu k implementaci

Schváleno k implementaci na základě posledního pokynu autora. Implementátor je GPT‑6.1 Sol s uvažováním xhigh. Implementace a nezávislé code review jsou dokončené. Výsledky kontrol a otevřené vizuální body zachycuje [PLAYTEST_IMPLEMENTACE_REVIEW.md](PLAYTEST_IMPLEMENTACE_REVIEW.md).

## Rozsah a schválené obrazy

- Bojový ukazatel pro 1–3 příklady hrdiny. Rukavice, počet zářezů podle skutečné sady a konečná číselná pečeť. Obrazy v [boj-v3/stavy](design-drafts/playtest-mathoria-padani-voda/boj-v3/README.md).
- Vybavený meč se objeví v téže vodorovné řadě za posledním zářezem hrdiny. Za ikonou následuje jeho samostatný zářez, po dokončení celkové číslo. Platí [schválená čtvrtá revize](design-drafts/playtest-mathoria-padani-voda/mec-v4/README.md) a její soubory `stavy/*.webp`.
- Samostatný útok mazlíčka, obrana, chyba, nula, víceciferné výsledky a rychlostní bonusy podle [podrobného bojového návrhu](design-drafts/playtest-mathoria-padani-voda/boj-v3/README.md).
- Zkouška s jednou horní řadou polí pro skutečný počet úloh, včetně délek 8, 10, 12 a 14. Reference je [zkouska-v1.png](design-drafts/playtest-mathoria-padani-voda/zkouska-v1.png).
- Padání vybírá nejnižší dostupný početní modul. A1 zůstává do získání Velmistra v A1, poté přichází A2 a obdobně další modul. Pouze dvě známá čísla spojená sčítáním nebo odčítáním a neznámý výsledek. Detaily a starší profily popisuje [kapitola Padání](PLAYTEST_UTOK_ZKOUSKY_PADANI_VODA.md#3-padání-v-cechu).

Výtvarný návrh vodních interakcí má samostatnou otevřenou autorskou přejímku.

## Podklady pro výtvarný převod

Původní vrstvy z ImageGen jsou v `docs/design-drafts/playtest-mathoria-padani-voda/boj-v3/zdroje`. Přesné výřezy, velikosti, výplně zářezů, umístění a skládání schválených referencí jsou zachyceny v `artifacts/boj-v3-2026-11-30/slozit.mjs` a `artifacts/boj-v3-2026-11-30/mec-v4.mjs`. Hodnoty a zadání jednotlivých stavů obsahuje `artifacts/boj-v3-2026-11-30/boards-s-tabletem.json`.

Reference pro kontrolu zahrnují herní pergamen s čistou horní plochou, původní úlohu a odpovědi. Odstranění starého velkého ozdobného panelu je součástí úpravy. Kresbu převzít do opakovaně používaných průhledných vrstev, čísla a stavové výsledky vykreslovat za běhu. Použít uniformní měřítko a bezpečné rozestupy. Pozice a hloubky statických hostů patří do `scenes.json` a čtou se přes SceneBuilder.

V referencích se centruje celá skutečně viditelná skupina na x = 640 při herní ploše 1280 × 720, osa zářezů je y = 123. Pokud scéna aplikuje posun MathBoardu, započítat jej pouze jednou. Pečeť se přidává až po poslední odpovědi a skupina se znovu vystředí. Dotyková plocha odpovědí zůstává stabilní.

## Napojení a správnost

Společný MathBoard nadále vlastní jednu kompletní sadu, první odpovědi, časování, vypočtenou sílu a jedno dokončení. Pohled dostává skutečné zdroje, výsledky a přiznané bonusy, včetně obnoveného tahu. Úvodní ukázky, nápovědy, kooperace, obrana a mobilní ovladač sdílejí dosavadní cestu vyhodnocení.

Útok zobrazuje sílu připravenou odpověďmi před obranou cíle a případnou spotřebou přípravné runy. Obrana zobrazuje blok způsobený odpovědí, omezený příchozím úderem. Blesk patří do vyřešeného zářezu pouze při skutečně užitečném bonusu. Zářez označuje příklad, takže počet zářezů neomezuje výsledné poškození.

Zkouška čerpá celkové pořadí z kontextu GuildScene. Na šesté otázce se řada nestránkuje. Křížek, fajfka a aktuální ukazatel vycházejí z uložených prvních výsledků, včetně časového limitu.

Padání dostává celé potřebné osobní údaje každého hráče. Výběr odvodit ze stávajících funkcí pro dostupnost a stupeň modulu. Starší save bez doloženého Velmistra začíná na nejnižším přípustném modulu. Náhled následující otázky i doplňování balíčku musí používat stejný vybraný modul. Při chybějících vhodných úlohách zvolit dosažené jednodušší početní učivo podle plánu.

## Ověření a předání k review

Před testy zkontrolovat závislost na databázových migracích. Lokální tabule a Padání pracují se stavem hráče a jejich kontrola používá izolované profily. Pro browser testy použít existující `isolateDevProfile`, aby se oddělily požadavky na ukládání i API.

Spustit cílené regresní testy pro skutečné rizikové případy, testy postupu a kontroly souvisejícího balení prostředků. Ověřit sestavení pilotu. Doložit zobrazení přes skutečný BattleScene a GuildScene, tabletový Canvas i desktopový WebGL, správně, chybně, pauzu a obnovení, úlohy meče a mazlíčka, rychlý blok, kooperaci a zkoušku přes hranici 6 → 7.

Pořídit srovnávací snímky s referencemi, použít stejné vybavení, otázky, stav výsledků a fázi animace. Prohlédnout samotné obrázky a překryv. Každý viditelný rozdíl drží vizuální přejímku otevřenou. Výchozí reference se řídí uloženými kontrolními součty. Provést také kontrolu se skrytými slovy a vypnutým zvukem.

Po dokončení dodat seznam změněných souborů, použitých příkazů, skutečné výsledky kontrol, cesty ke snímkům a všechny otevřené body. Pracovní strom už obsahuje další rozpracované úpravy, proto review porovnává změny proti kopii v `/private/tmp/lma-playtest-20261130-review/before`.
