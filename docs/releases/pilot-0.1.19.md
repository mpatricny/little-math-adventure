# pilot-0.1.19 — osobní postup, odměny a aktualizace

Nasazeno a ověřeno 6. prosince 2026 přibližně ve 13:12 CET na
https://cislokraj.cz/hra/. Základ: `pilot-0.1.18`, commit
`a96ee199ca16b42baf5d7ead725854303f3c38ea`.

**Následná oprava autora, 6. 12. 2026:** přímé lokální nasazení tohoto vydání
neodpovídá požadovanému procesu a není vzorem pro další releasy. Další vydání
musí projít přes GitHub s ověřeným commitem a neměnným tagem. Autor výslovně
nařídil současnou produkci teď neměnit; náprava historie a vydávacího postupu
patří až k příštímu autorizovanému pushi/vydání.

## Obsah

- Jednotná stálá barva, číslo a jméno profilu na hlavních herních obrazovkách;
  osobní výsledky a skutečně připsané měďáky, krystaly a mana včetně hlasu.
- Schválená výhra V3 a minimální doplnění původních katakomb o terč přesnosti.
  Vstup ověřuje pouze rychlost a přesnost v rámci navazujícího učebního stupně.
  Žádný počet příkladů, různé formy, dny nebo podíl rychlých odpovědí navíc.
- Přesnost: plynulost a mistrovství 85 %, velmistr 88 %, legenda 90 %.
  Základní časy mistrovství / velmistr / legenda: 5 / 3,8 / 2,8 s;
  složitější příklady zachovávají odpovídající časové váhy.
- Katakomby potvrzují výsledek až po ověřeném uložení správnému hráči.
  Dokončené stupně se neopakují pro další odměnu, dostupná lekce lišky
  navazuje přímo. Ošetřený selhaný zápis i samostatné co-op kopie průběhu.
- Správná světelná trasa pod vodou automaticky dokončí perlu, názorně
  ukáže požehnání a zavře se jednou šipkou. Obnova po reloadu a opakování
  částečného zápisu v co-opu nepřidají druhou odměnu.
- Nová aktualizace se stáhne a ověří před přepnutím, otevřené záložky si
  ponechají své prostředky. Přechod z 0.1.18 vyžaduje běžné obnovení po
  stažení; další verze se aktivují v nečinném hlavním menu. Bez mazání savů,
  přihlášení nebo dat prohlížeče. Manifest a worker mají `Cache-Control: no-store`.
- Zachovaný kompletní obsah předchozího vydání včetně Stříbrojezera,
  podvodních postav, řas, vchodů, MathBoardu a animovaných scén.

## Ověření a omezení

Viz [podrobné review](../TRAINING_RELEASE_REVIEW_2026_12_05.md).
Schválené reference a přiložené autorovy snímky zůstávají v design-drafts.
Kontroly používají izolované profily bez zápisů do produkčního API.

- 127 cílených jednotkových testů, 8 následných prohlížečových scénářů pro
  schválené limity a 28 kontrol scén/pilotního obsahu prošlo.
- Předchozí společný průchod 11 scénářů zahrnoval i finální světelnou perlu,
  selhání zápisu, reload a oba renderery. Změna limitů její logiku nemění.
- Aktualizační protokol ověřen v Chromium včetně přesného klienta/workeru
  0.1.18, částečné cache, restartu workeru a více současných verzí.
- Prohlédnuté skutečné snímky desktop/WebGL a tablet/Canvas, se slovy i bez
  slov a s vypnutým zvukem; zachované bitmapové proporce.
- Nejsou změny `server/src` ani `server/migrations`; DB migrace není potřeba.
  API ani produkční data se při tomto klientském vydání nemění.
- Globální TypeScript kontrola má dřívější chyby; upravené komponenty
  připravenosti, výhry, katakomb a perly nemají ve finálním výpisu vlastní
  nové chyby. Samostatný starší cold-load problém v příběhovém cechu
  Stříbrojezera je popsaný v review a nebyl touto prací vyřešen.

## Nasazení a návrat

Předchozí Cloudflare verze: `db4c18fc-0310-455c-941e-777ca36366d8`
(produkce před vydáním, zjištěno přes Wrangler). Rollback nemění hráčská
uložení. Přístup ke GitHubu přes GitHub Access Pilot při ověření vzdáleného
stavu selhal HTTP 403; žádný nejistý push se neopakuje ani neobchází jiným
credentialem. Zdrojový commit a tag jsou zachované lokálně i s vydaným buildem.

Následná diagnostika Pilota 6. 12. 2026 určila příčinu 403 v jeho lokální
proxy: odmítala gzip kompresi čtecího požadavku `git-upload-pack`. Po opravě
byl v tomto checkoutu ověřen úspěšný fetch, job
`c5ea01a073374a7cba28cb210555f56c`, `completed`, exit code 0. Push neproběhl.
Odeslání zdrojů a další vydání čekají na příští autorizovaný push podle
pokynu autora. Git transport Pilota nadále nepovoluje přímý push na `main`
ani publikaci tagů; úspěšný fetch toto omezení nemění.

## Potvrzení nasazení

- Zdrojový commit: `13090f261740f55067125c2fc16542491125bd91`.
- Lokální anotovaný tag: `pilot-0.1.19`; GitHub synchronizace zůstává
  neprovedená. Původní fetch 403 je opravený, odeslání je odložené na příští
  autorizovaný push; samotná produkce je nasazená a nemění se.
- Cloudflare verze: `edd976d6-c8cd-4c73-a3a5-c8ac98e641da`, nasazení přes
  `wrangler deploy --strict`, značka `pilot-0.1.19` a commit ve zprávě.
- Veřejné HTML potvrzuje `X-Cislokraj-Release: pilot-0.1.19`; manifest
  a service worker potvrzují `Cache-Control: no-store`.
- Manifest: `687624ceb6087d816bc44013`, 801 herních prostředků;
  vstupní soubor `/assets/index-Bnk53mc4.js`.
- SHA-256 veřejného HTML, workeru, manifestu, obou hlavních JS souborů,
  katalogů, čtyř nových hlasů a související arénové grafiky odpovídají
  přesně buildu: **17/17**.
- V izolovaném Chromium byl před vydáním spuštěn skutečný produkční klient
  0.1.18. Po vydání se update stáhl, další obyčejný reload otevřel 0.1.19
  bez odregistrace workeru, hard refresh nebo mazání dat. Kontrolní hodnota
  v localStorage zůstala zachovaná; další reload v offline režimu fungoval.
- Čistý desktop/WebGL i aktualizovaný tablet/Canvas otevřely MenuScene
  bez chyb JavaScriptu. Oba snímky byly prohlédnuté, bez nových překryvů
  nebo deformovaných rámů. Kontroly neměnily skutečné hráčské profily.
- Podklady jsou v `artifacts/releases/pilot-0.1.19/`: build/deploy log,
  `production-hashes.json`, oba snímky a celý nasazený build
  `pilot-0.1.19-dist.tgz` (lokální ignorovaný adresář).
- SHA-256 archivovaného buildu:
  `3ace08e942d7d8eebbd7171270a27cacf9cf5a8f77635cae11e23c8798cc26fe`.

Při přechodu z 0.1.18 může první obnovení ještě otevřít původní uloženou
verzi a zahájit stažení nové. Po stažení stačí znovu běžně obnovit stránku;
není potřeba hard refresh ani vymazat data prohlížeče.
