---
name: cislokraj-release
description: Vydat připravené změny Číslokraje na cislokraj.cz přes GitHub a dokončit veřejné ověření běžící verze. Použij pro pokyny „nasaď“, „releasni“ a kontrolu konkrétního vydání little-math-adventure.
---

# Číslokraj — nasaď a ověř

Pracovní adresář: `/Users/datamole/little-math-adventure`.
Repozitář: `mpatricny/little-math-adventure`; zdroj `main`, vydaná větev
`production`; hra `https://cislokraj.cz/hra/`.

## Běžné vydání

1. `npm run release:status` ukáže pracovní strom, HEAD, verzi a veřejný stav.
   Zahrň celý dokončený rozsah uživatelského zadání, včetně nových souborů.
   Nezahazuj ani neschovávej rozpracované změny. Před testy zkontroluj změny
   `server/` a databázových migrací. Serverové vydání se řeší zvlášť; tento
   proces ověřuje a vydává herního klienta.
2. Dokonči kontroly relevantní změnám a vizuální přejímku vyžadovanou AGENTS.md.
   Již úspěšné kontroly opakuj jen při změně kódu či nové pochybnosti.
   Release CI vždy znovu prověří přesný odeslaný commit.
3. Zvyš `vars.APP_RELEASE` ve `wrangler.jsonc`; přidej
   `docs/releases/pilot-X.Y.Z.md`. Commitni dokončený rozsah. Neměnné vydání
   nikdy nepřepisuj. Pro GitHub použij výhradně GitHub Access Pilot:
   `github_pilot_status`, `github_pilot_repositories`, potom čtení/zápis.
   Ověř vzdálený `main`; jeden `github_pilot_git_start` s `mode: "push"`,
   `branch: "main"`, uvedeným repozitářem a cestou. Běžný push autorizované
   práce je povolen; neptej se znovu kvůli historickému zákazu `main`.
   Respektuj aktuální policy a případné nativní schválení nástroje.
4. Dopolluj Git job; přes Pilot ověř vzdálený plný SHA. Najdi run workflow
   **Verify and publish game release** pro tento SHA, sleduj jej do konce.
   Nestačí úspěšný push ani první zelený job. Workflow testuje, publikuje tag
   a archiv, posune `production`, a nakonec ověří veřejný web.
5. Ověř tag → commit přes Pilot. Úspěšný krok
   **Verify the deployed release on the public website** potvrzuje verzi,
   plný commit, manifest, SHA-256 skutečně staženého vstupního JS, identitu
   běžícího hostingu, otevření menu a běžný refresh se zachovaným kontrolním
   údajem. Důkaz je artifact `public-release-verification` a shrnutí runu.
   Nezávislé opakování bez účtu nebo administrace:
   `npm run release:verify -- --version pilot-X.Y.Z --commit FULL_SHA`.
6. Teprve po průchodu všech kontrol oznam „Nasazeno a ověřeno“, verzi,
   stručný obsah a odkaz na hru/run. Uveď skutečnou dobu, ne odhad vydávaný
   za měření. Otevřený blocker pojmenuj konkrétně; neoznamuj hotové nasazení.

## Co je již nastavené

- GitHub Actions sestaví otestovaný archiv a vytvoří tag; Pilot nemusí pushovat tagy.
- Cloudflare je již připojený k `production` a přebírá přesný archiv z GitHubu.
  Rutinní vydání nevyžaduje dashboard, token, nový hook ani browser login.
- Hru a grafiku podává Cloudflare Worker `cislokraj-web`; Railway provozuje API
  a Postgres. Toto rozdělení existovalo už v září 2026. Kvůli běžné změně hry
  nepřepojuj služby a nenasazuj API.
- `release:verify` spouští vlastní dočasný headless prohlížeč, který po testu
  zavře. Neotevírá karty v uživatelově Chrome ani hostitelskou administraci.
- Tag, commit, testovaný archiv, veřejný manifest a Worker version ID tvoří
  dohledatelný řetězec. Pozor: Worker version ID není deployment ID.

## Jen při konkrétní chybě

- Nespouštěj duplicitní push při nejasném výsledku; nejprve čti remote.
  Nový pokus až po prokázaném odstranění příčiny a v rámci platného zadání.
- Chyba CI: přečti log selhaného jobu přes Pilot. Oprav příčinu; nesnižuj
  testové pokrytí a nepřepisuj tag. Pokud run selhal až při veřejném ověření,
  nejprve opakuj read-only kontrolu veřejné verze; znovu nepublikuj archiv.
- Starší run bez veřejného ověřovacího kroku: spusť `release:verify` lokálně
  proti přesnému vydanému SHA. Samotné `run: success` u staré verze nestačí.
- Jestliže veřejná verze nepřešla ani po limitu, zůstává release nedokončený.
  Použij dostupné read-only API/CLI diagnostiky; rutinní postup nerozšiřuj
  o přihlašování či práva. Nikdy lokální `wrangler deploy`, alternativní
  GitHub credential nebo pracovní strom jako náhradní produkční zdroj.
- Podrobnosti konfigurace čti pouze při její konkrétní poruše:
  `docs/GITHUB_RELEASE_PIPELINE.md`. Nepátrej znovu po hostingu při každém vydání.
