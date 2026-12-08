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
