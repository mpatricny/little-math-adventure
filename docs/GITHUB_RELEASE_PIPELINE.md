# Vydání z GitHubu

Běžný postup je uložený ve [skillu cislokraj-release](../skills/cislokraj-release/SKILL.md).
Na začátku stačí `npm run release:status`. Pro aktuální vydání je hotovo až
po úspěšném závěrečném kroku **Verify the deployed release on the public
website**. Administrace Cloudflare ani Railway se při běžném vydání hry
neotevírá; nejsou potřeba nové tokeny ani deploy hooky.

Produkční zdroj je `mpatricny/little-math-adventure`, aplikace `cislokraj-web`.
Lokální `cloudflare:deploy` je zablokovaný; nasazuje pouze GitHubem připojený
Cloudflare Build. Přístupy ke GitHubu z vývoje zprostředkuje GitHub Access Pilot.
Autor 8. 12. 2026 potvrdil přímý push do `main` v repozitářích `mpatricny/*`.
Běžné odeslání již zadané práce nevyžaduje další otázku v chatu ani povinné
PR. Pilot uplatní aktuální politiku přístupu; historický zákaz `main` se
nesmí znovu používat. Testy, neměnné tagy a ověření skutečného nasazení platí
beze změny.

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
   a nasadí jej bez nového sestavení. Pokud veřejné REST API GitHubu
   dočasně nevrátí metadata, připojený build ověří stejný tag přímo
   proti GitHubu přes Git. Obě cesty čtou výhradně veřejný receipt a archiv
   ze stejné verze GitHub Release. Přechodné chyby stahování mají omezený
   počet pokusů. Při neshodě identity či obsahu se nasazení ihned zastaví.
6. Publikační job počká na veřejný web a sám ověří `X-Cislokraj-Release`,
   `/release-source.json`, přesný commit/manifest proti receiptu, SHA-256
   skutečného vstupního JS a hlavičky `X-Cislokraj-Worker-Version` a
   `X-Cislokraj-Worker-Tag`. V izolovaném headless Chromu otevře menu a provede
   běžný refresh se zachovaným testovacím údajem v localStorage. Kontrolní
   profil nemá účet ani skutečné savy, herní telemetrie je vypnutá.
   JSON a snímek uloží do artifactu `public-release-verification`. Chyba
   zbarví celý run červeně, i když byl archiv již publikován.
   Jednorázový timeout startu lze ověřit ještě jednou v novém izolovaném
   prohlížeči; první neúspěch, stav obrazovky a síť se zachovají v důkazech.
   Neshoda zdroje, JS chyba ani druhý timeout se neopakují a run selže.
7. Agent ověří vzdálený tag → commit přes Pilot a konečný výsledek runu.
   Teprve potom hlásí nasazení. Nezávislou read-only kontrolu bez administrace
   lze spustit příkazem `npm run release:verify -- --version pilot-X.Y.Z
   --commit FULL_SHA`. Na propagaci čeká nejvýše osm minut; časový limit není
   důvodem k novému pushi, novému hooku nebo přepsání vydání.

Worker version ID pochází z nativního [version metadata bindingu](https://developers.cloudflare.com/workers/runtime-apis/bindings/version-metadata/).
Je to identita skutečně odpovídající verze hostingu, nikoli deployment ID.
Samotné API deployment ID lze při incidentu doplnit read-only CLI; běžné
veřejné ověření kvůli tomu nepotřebuje přístup k účtu Cloudflare.

## Rychlost a rozsah kontrol

Původní běh 0.1.21 trval od startu CI do veřejného potvrzení přibližně
19 minut. Dvě tréninkové sady zabraly 9,4 a 12,2 minuty; Canvas používal
zbytečně vynucený SwiftShader. Verze 0.1.22 zkrátila Canvas na 37,7 s;
nejpomalejší WebGL sada stále trvala 5,3 min. Nezávislé veřejné potvrzení
nastalo za 10 min 35 s, ale CI probe vypršel (podrobnosti v release záznamu).

Verze 0.1.23 proto vyčleňuje nejdelší WebGL scénář perly, zbytek rozděluje
do pěti sad a WebGL přípravu do dvou. Canvas používá samostatné sady bez
GPU emulace. Porovnání skutečných seznamů testů doložilo všech 22 tréninkových
a osm přípravných scénářů právě jednou (`artifacts/release-browser-matrix.json`).
Ověřovací checkout přes [sparse checkout](https://github.com/actions/checkout#fetch-only-a-single-file)
vynechává 1 561 binárních podkladů v `docs/`, přes 1 GB dat; zachovává všechny
herní soubory a Markdown. Ověřeno v izolovaném lokálním checkoutu (353,2 MiB).
Publikační job potřebuje jen skripty, kořenové soubory a release poznámky;
historii commitů nadále načítá kvůli ověření návaznosti tagů. Měření dalšího
runu rozhoduje o výsledku optimalizace, ne teoretický odhad.

Ověřený výsledek 0.1.23: celý [run 48036570679](https://github.com/mpatricny/little-math-adventure/actions/runs/48036570679)
úspěšně dokončen za **7 min 29 s**, včetně veřejného startu a refreshe.
Checkouty herních testů typicky 10–18 s. Přesné identity, časy a evidence
jsou v [záznamu 0.1.23](releases/pilot-0.1.23.md). Jde o naměřený běh,
nikoli záruku stejného času při frontě runnerů nebo výpadku služby.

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
