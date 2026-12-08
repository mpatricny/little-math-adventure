# pilot-0.1.22 — automatické potvrzení nasazení a obnova UI

- GitHub vydání končí až po kontrole skutečného veřejného webu: verze,
  commit, testovaný manifest, hash vstupního JS, identita běžícího Workeru,
  otevření hry a běžný refresh se zachováním kontrolního údaje v úložišti.
  Výsledek a snímek jsou artifactem stejného runu. Administrace hostingu
  není součástí běžného vydávání.
- Testy kritických cest jsou rozdělené do menších nezávislých sad. Canvas
  běží bez zbytečné WebGL emulace. Všech 22 tréninkových a osm přípravných
  scénářů zůstává zachováno; počet a rozdělení byly zkontrolovány přes seznam
  testů. Skutečné zrychlení se měří při nasazení, není nahrazené odhadem.
- Neúplný nebo chybný download UI šablon už neotevře rozbitou hru. Načítání
  má limit, jeden automatický opakovaný pokus a stávající obrazové tlačítko
  opakování. Selhaný vývojový reload zachová poslední úplnou sadu šablon.
- Zaseknutý nepovinný font už neblokuje start donekonečna. Zdravý přenos
  nadále používá původní font; při výpadku platí stávající fallback.
- Postup je uložený ve skillu `cislokraj-release`. `release:status` ukazuje
  lokální práci a veřejnou verzi; `release:verify` provede ověření bez účtu
  nebo přístupu do administrace Cloudflare.

Nemění se API ani schéma databáze; migrace není potřeba. Vzhled herních
ovládacích prvků zůstává zachovaný. Nové poruchové testy používají izolované
profily a kontrolují automatické zotavení i ruční opakování na desktopu
a tabletovém Canvasu. Dlouhodobá stabilita na fyzickém Android tabletu
zůstává samostatnou otevřenou částí stabilizace.

## Nasazení a zjištění z prvního běhu

- Vzdálený tag i `production` ověřeny přes Pilot na
  `2ae4ab0f7d69c26e7cb44233c2b0bed4ce492f85`.
- Archiv SHA-256: `707432ea5805d86aac3d47f3775fb9d7dd0768e7e4e93514e1486dcf41b1c706`.
- Deployment `6d136e3d-9342-4d3e-b160-748a4a612d32`, 09:51:36 UTC,
  Worker version `020e282d-def8-4cd5-ba2e-7b2a73eec13d` (100 %).
- Nezávislé veřejné ověření 09:52:19 UTC prošlo: správný commit, manifest
  `b5208a7d9c0ba1a62f6e1b3c`, vstupní JS a runtime hlavičky, menu 4 610 ms,
  běžný refresh 2 163 ms, zachovaný kontrolní údaj a žádná JS chyba.
  Prohlédnutý snímek i JSON jsou v `artifacts/releases/pilot-0.1.22/`.
- [GitHub run 48032028962](https://github.com/mpatricny/little-math-adventure/actions/runs/48032028962)
  úspěšně provedl build a všechny předpublikační testy. Celý run však není
  zelený: jeho veřejný browser test nedošel do menu za 60 sekund. Toto se
  nesmí zaměnit za úspěšné automatické vydání. Samostatná diagnostika
  `public-startup-diagnostic.yml` zaznamenává stav stránky a síť z téhož
  runneru bez jakéhokoli nasazení.

Canvas testy trvaly 37,7 s; nejpomalejší WebGL sada 5,3 min. Celý přechod
od startu CI k nezávislému veřejnému potvrzení trval 10 min 35 s. Verze
0.1.23 dále vyvažuje sady podle těchto časů, bez změny testových podmínek.
