# Vydání z GitHubu

Produkční zdroj je `mpatricny/little-math-adventure`, aplikace `cislokraj-web`.
Lokální `cloudflare:deploy` je zablokovaný; nasazuje pouze GitHubem připojený
Cloudflare Build. Přístupy ke GitHubu z vývoje zprostředkuje GitHub Access Pilot.
Verze 0.9.1 podle aktuální policy dovoluje přímý push do `main`; schválení
konkrétního zápisu v Pilotu zůstává.

## Každé vydání

1. Zkontrolovat změny serveru/migrací před testy. Tento klientský workflow
   databázi nepřipravuje ani nemigruje; případné serverové vydání se řeší zvlášť.
2. Dokončit funkční a obrazovou přejímku podle `UI_PRE_READER_GATES.md`.
   Automatické testy nenahrazují schválení výtvarného návrhu.
3. Zvýšit `vars.APP_RELEASE` ve `wrangler.jsonc` a přidat poznámky
   `docs/releases/pilot-X.Y.Z.md`. Commitnout celý schválený rozsah a přes
   Pilot odeslat do `main` (nebo použít PR, pokud to policy vyžaduje).
4. Workflow `.github/workflows/release.yml` spustí testy kritických cest
   na samostatných runnerech, sestaví pilot, ověří assety a archivuje výstup.
   Publikování čeká na všechny kontroly. Přidá tag na přesný testovaný commit
   a GitHub Release s archivem a receipt; teprve poté posune větev `production`
   na tento commit, vždy bez force pushe.
   Existující tag nesmí změnit cíl a publikované soubory se nepřepisují.
   Ověření různých commitů může běžet souběžně. Publikační job je sériový,
   nepřerušuje se uprostřed zápisu a před první změnou ověří aktuální `main`;
   nahrazený commit už nové vydání nevytvoří.
5. Cloudflare převezme tento archiv, ověří vzdálený tag, commit a SHA-256
   a nasadí jej bez nového sestavení. Při chybě nebo časovém limitu skončí
   před deployem; dosavadní produkce zůstane funkční.
6. Ověřit GitHub run/tag, Cloudflare commit a deployment ID, veřejnou
   hlavičku `X-Cislokraj-Release`, `/release-source.json`, manifest a běžný
   refresh se zachovaným testovacím savem. Teprve potom hlásit nasazení.

Workflow se na `main` spustí změnou `wrangler.jsonc`, vlastního workflow
nebo release skriptů. Běžný vývoj bez zvýšení verze se nevydává. PR spouští
kontroly bez publikování. Po nejasném výsledku publikace se nejprve čte
existující tag/release; nezakládá se duplicitní zápis.

## Cloudflare Builds — konkrétní nastavení

- Repo: pouze `mpatricny/little-math-adventure`, produkční větev `production`.
  Zdrojová větev zůstává `main`; `production` obsahuje přesně ověřený commit,
  žádný další sestavovací nebo slučovací commit.
- Root: `/`; Node.js 22; preview nasazení vypnuté.
- Build command:
  ```sh
  release_commit=$(git rev-parse --verify --end-of-options "${WORKERS_CI_COMMIT_SHA}^{commit}") && WORKERS_CI_COMMIT_SHA="$release_commit" npm run release:download
  ```
- Deploy command:
  ```sh
  release_commit=$(git rev-parse --verify --end-of-options "${WORKERS_CI_COMMIT_SHA}^{commit}") && WORKERS_CI_COMMIT_SHA="$release_commit" npm run release:deploy
  ```
- Build watch path: `wrangler.jsonc` (vědomé zvýšení verze).
- Instalace závislostí z `package-lock.json`; výstup `dist/pilot`.
- První propojení dokončit až po publikaci release, aby se nespustilo
  sestavení staré větve bez vydávacího skriptu.

Ruční Cloudflare build spuštěný deploy hookem předal 7. 12. 2026
`WORKERS_CI_COMMIT_SHA=production`, nikoli SHA (diagnostický build
`265eeec0-2215-494a-a011-88d0a19ec516`). Prefix výše rozliší skutečný Git
odkaz v checkoutu staženém hostingem. Neexistující odkaz příkaz zastaví.
Release skript stále vyžaduje `WORKERS_CI=1`, větev `production`, shodu
rozlišeného commitu s `HEAD`, vzdáleným tagem a receiptem archivu. Nezadávat
natvrdo SHA ani příznak CI do proměnných hostingu. Stejný prefix je potřeba
v obou příkazech, protože běží v samostatných procesech.

Pro první sestavení již připojené větve lze použít schválený dočasný deploy
hook a po přijetí buildu jej odstranit. Neúspěšný build má přímo v Cloudflare
akci Retry build, která používá aktuálně uloženou konfiguraci; další hook ani
nový přihlašovací token nejsou potřeba.

Stav zapojení infrastruktury a úspěšné produkční vydání se zapisují do
release poznámek; samotná existence tohoto dokumentu není potvrzením deploye.

GitHub job má vlastní krátkodobý `GITHUB_TOKEN` pouze pro publikaci; lokální
token Pilota se nepřenáší. Cloudflare používá schválený uživatelský build token.
Release archiv a receipt se čtou veřejně z tohoto veřejného repozitáře.
Změna repozitáře na soukromý vyžaduje upravit tuto cestu, nikoli nasadit lokálně.

Vydání 0.1.20 také publikuje původní anotovaný tag 0.1.19 na jeho skutečný
zdroj `13090f261740f55067125c2fc16542491125bd91`. Tím doplňuje chybějící
historii; nemění již proběhlé nasazení 0.1.19 ani jeho popis.
