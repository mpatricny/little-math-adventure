# pilot-0.1.24 — Zyxova loď a cesta do Kamenohradu

Po návratu s krystalem z Hlubiny pokračuje hra z lodi přes Silverpond,
jezero a horské průsmyky do města. Výprava zahrnuje kovárnu, obchod, cech,
broučí hnízdo a první jízdu opraveného výtahu. Na dolní stanici je možné
vrátit se nahoru. Další patra zůstávají uzavřená.

## Hrdinové a učení

- Po jménu následuje výběr vzhledu a pak obtížnost. Hra rozlišuje hrdiny
  i jejich lišky při cestování, ve městech a v boji.
- Výprava čte vybrané profily, výstroj, měnu a manu. Zapisuje první
  odpovědi včetně zkoušek lišky, odměny a mistrovství. Rozlišuje odklízení
  kamenů u lanka od těžby na stejném místě. Hlavolamy mají vlastní měření.
  Trasa se ukládá u vedoucí postavy zvlášť pro každou sestavu.
- V katakombách a výsledcích je odlišená aktuální přesnost od cíle.
  Přibyla ukázka raznic, změny rituálů a pavučin, hudba a dialogy.
- Nad desítku má každá nová sada karet vozíku tři až pět řešení. Do deseti
  zůstává jediná cesta. Starší dokončené převozy se zachovají.

## Tempo soubojů v hoře

Před prvním tahem se sestaví pevný plán podle dvojice nebo sólisty, vybavení,
obtížnosti úloh a posledních 40 početních odpovědí každého hráče. Při chybějící
historii se počítá s 90% úspěšností. Odhad platí pro nástup s plným zdravím,
běžný útok lišky a běžnou obranu. Lepší vybavení, runy, rychlost a zvláštní
schopnosti mohou skutečnou ztrátu snížit. Během boje se síla podle výsledků
nedotahuje. Rychlost těžby a střídání u kamenů zůstávají stejné.

| Souboj | Cílová kola | Průměrná ztráta zdraví bez bonusů |
| --- | --- | --- |
| Lehký | 2–3 | 10–15 % |
| Střední | 3–4 | 25–35 % |
| Miniboss | 4–5 | 40–60 % |
| Velký boss | 8–10 | 60–80 % |

## Balení a ověření

Veřejný klient sestavuje kapitolu z vybraných zdrojů a grafiky při běžném
sestavení hry. Rodinné API používá existující ukládání hry. Soubory místní
Výpravy, její záznamy, přihlašovací údaje a soukromé komentáře se do vydání
nepřenášejí. Rozložení dat serveru se nemění a migrace není potřeba.

Testy vydání kontrolují mimo jiné obranu obou hráčů, pořadí tahů, obnovu
rozehrané úlohy, počet řešení přepravy a zápis odpovědí. Kontrola celého
projektu přes TypeScript má už v předchozí verzi nevyřešené diagnostiky.
