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
