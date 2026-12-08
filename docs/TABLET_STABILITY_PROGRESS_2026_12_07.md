# Stabilizace po vydání 0.1.20 — 7. 12. 2026

První oprava byla 8. 12. 2026 vydána jako **pilot-0.1.21** přes GitHub
a ověřena na veřejném webu. Doklad je v
[poznámkách vydání](releases/pilot-0.1.21.md). Výchozí zjištění zůstávají v
[auditu z 6. 12.](TABLET_STABILITY_AUDIT_2026_12_06.md).

## Odstraněné nekonečné čekání na rodinné API

Původní timeout končil po přijetí HTTP hlaviček. Když server nedokončil
JSON tělo, start hry mohl čekat neomezeně. Nový `fetchJson` drží jeden
časový limit přes hlavičky i tělo, uvolní přerušené odpovědi a respektuje
zrušení volajícím. Stavy 401, 403 a 409 vrací bez čekání na chybové tělo.
Pomocná funkce sama neopakuje zápis, jehož výsledek není známý.

FamilySaves používá pomocnou funkci pro katalog, stahování i potvrzení
uložení. Namespace rodiny, revize, řešení konfliktů a plánování synchronizace
se touto opravou nemění. Žádná databázová migrace není potřeba; bylo ověřeno
před testy.

## Doložené ověření

- `npm run test:stability:network`: devět testů nad skutečným lokálním HTTP
  serverem — nedodané hlavičky, nedokončené tělo, správný přenos, chybný JSON,
  401/403/409, přerušené potvrzení PUT a zrušení volajícím.
- Pilotní build s opravou úspěšně sestaven do dočasného adresáře.
- Sestavená hra, Canvas, dotyková emulace 1024 × 768 / DPR 2, bez service
  workeru a bez skutečných profilů: zdravý start 659 ms; zaseknuté hlavičky
  10 497 ms; zaseknuté tělo 10 494 ms. Všechny tři případy skončily
  v MenuScene bez nezachycené JS chyby a bez chybového overlaye.
- Prohlédnutý snímek `artifacts/stability-fixes-2026-12-07/family-body-stall.png`
  ukazuje standardní použitelné menu. Oprava nezavádí nový vizuální design;
  nevzniká další textová instrukce ani zásah do MathBoardu. Při kontrole
  platí [předčtenářské podmínky](UI_PRE_READER_GATES.md).
- `npm run test:offline:update`: produkční service worker i OfflineClient
  nad dvěma malými vydáními, skutečný HTTP a CacheStorage. Jeden běžný
  refresh přešel na novou verzi a zachoval kontrolní údaj v localStorage;
  následující refresh zůstal na nové verzi. Test trval přibližně 2,2 s.
  Malá testovací sada není důkazem stejného chování celého balíku grafiky.
- Samostatně prošel přechod mezi dvěma skutečnými pilotními buildy s celým
  obsahem: Chrome 158.0.8127.108, 1024 × 768, WebGL, skutečný service worker
  a CacheStorage. Původní cache byla úplná. Po jediném běžném refreshi se
  načetl nový vstupní modul a MenuScene za 4 522 ms, bez JS chyby, bez
  chybového overlaye, se zachovaným kontrolním údajem v localStorage.
  Revize: `8e66bc09af2f0cf334949b14` → `decd2e72aa61685609b71d0b`.
  Jde o lokální sestavení, nikoli vydané archivy 0.1.19/0.1.20 ani reálné
  profily. Prohlédnutý snímek: `artifacts/stability-fixes-2026-12-07/full-update.png`.
  Úvodní neplatná testovací varianta přejmenovala pouze vstupní modul a
  rozbila zpětné importy z dalších chunků; její timeout se nepovažuje za
  produktovou chybu. Úspěšný pokus používá nezměněné kompletní výstupy buildu.
- Nové kontroly jsou připojené k existujícím příkazům release CI. GitHub run
  `48026768166` prošel pro vydaný commit `b0b6b8349c2fcce848099fc24e461e1932020393`.

Podklady poruchových testů jsou v
`artifacts/stability-fixes-2026-12-07/startup-extra-faults.json`.
Výsledek úplné aktualizace je v témže adresáři jako `full-update.json`.

## Co tato oprava ještě neřeší

Start při výpadku pořád čeká přibližně deset sekund; zobrazení menu ještě
není oddělené od synchronizace. Nadále zbývají časové limity a obnova
katalogů, šablon, obrázků a dynamického kódu, kontrola správně dokončeného
preloadu, rozpočet rezidentních textur a vysvětlení zaseknutí dlouho otevřené
produkční testovací stránky při přechodu 0.1.19 → 0.1.20. Úspěšný izolovaný
přechod kompletních buildů poslední bod sám o sobě neuzavírá.
To jsou otevřené části původního zadání, nikoli drobnosti odložené po
prohlášení hry za stabilní. Test na fyzickém Android tabletu zatím neproběhl.
