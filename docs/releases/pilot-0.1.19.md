# pilot-0.1.19 — osobní postup, odměny a aktualizace

Připravené vydání 6. prosince 2026. Potvrzení skutečného nasazení se připojí
až po ověření produkce. Základ: `pilot-0.1.18`, commit
`a96ee199ca16b42baf5d7ead725854303f3c38ea`.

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
credentialem. Zdrojový commit a tag budou zachované lokálně i s vydaným buildem.
