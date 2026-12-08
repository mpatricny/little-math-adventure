# pilot-0.1.21 — obnovení startu po přerušené odpovědi

Rodinná synchronizace již nemůže čekat neomezeně, když server pošle HTTP
hlavičky, ale nedokončí JSON odpověď. Jeden časový limit teď pokrývá celý
přenos, včetně těla, a uvolní přerušené požadavky. Chybové stavy přihlášení
a konfliktu se zpracují bez čekání na nepovinné chybové tělo.

- Devět regresních testů pokrývá přerušené spojení, stavy 401/403/409,
  neplatný JSON, zrušení a ztracené potvrzení uložení bez automatického
  opakování zápisu pomocnou funkcí.
- Sestavená hra při nedodaných hlavičkách i nedokončeném těle dojde do menu
  přibližně po deseti sekundách; nekonečné čekání je odstraněné. Oddělení
  startu hry od synchronizace zůstává další částí stabilizace.
- Release CI navíc ověřuje běžný refresh se skutečným service workerem,
  přechod cache na nové vydání a zachování kontrolního údaje v localStorage.
- Kompletní lokální přechod mezi dvěma pilotními buildy prošel v Chromu
  s celým balíkem grafiky za 4,5 sekundy, bez JS chyby a bez mazání úložiště.
- Nemění se herní UI, rodinné namespace, pravidla konfliktů, API ani
  databázové schéma. Vydání nevyžaduje migraci.

Nasazení probíhá přes GitHub tag, otestovaný archiv a připojený Cloudflare
Build. Produkční potvrzení se zapisuje až po kontrole veřejné verze.
Podrobnosti a zbývající práce:
[záznam stabilizace](../TABLET_STABILITY_PROGRESS_2026_12_07.md).

## Potvrzené nasazení — 8. 12. 2026

- Commit a vzdálený tag: `b0b6b8349c2fcce848099fc24e461e1932020393`,
  `pilot-0.1.21`; oba ověřené přes GitHub Access Pilot.
- [GitHub run 48026768166](https://github.com/mpatricny/little-math-adventure/actions/runs/48026768166)
  uspěl; posun `production` automaticky spustil připojený hosting.
- Archiv SHA-256: `8bcea225d9e6635d6df4dbd6a38e532247db04e7ace529327d38dbc80ca5eb27`.
- Cloudflare deployment: `bb41ed04-970e-443e-a6cf-20835da35766`,
  09:29:44 UTC; Worker version `7a4f2008-93d3-4b62-b62e-b3c8b342313d`, 100 %.
- Veřejné ověření dokončeno 09:30:08 UTC: zdrojový commit, manifest
  `f17dcf132dd25d49b6e7eb99`, vstupní JS a jeho SHA-256 souhlasí.
  Menu za 2 876 ms, běžný refresh za 4 330 ms, zachovaný kontrolní údaj
  v localStorage a žádná nezachycená JS chyba.
- Doklad: `artifacts/releases/pilot-0.1.21/verification.json` a prohlédnutý
  `menu-public.png`. Nasazení nevyžadovalo zásah v administraci hostingu.

Od startu CI do veřejného potvrzení uplynulo 19 min 9 s. Změny 0.1.22
řeší změřené čekání v browser testech a přidávají veřejné ověření přímo do CI.
