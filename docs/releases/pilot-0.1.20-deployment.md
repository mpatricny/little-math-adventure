# pilot-0.1.20 — ověřené nasazení 7. 12. 2026

Produkce [cislokraj.cz/hra/](https://cislokraj.cz/hra/) odpovídá vydání
`pilot-0.1.20`. Nasazení skončilo ve 22:49 SEČ; veřejné soubory byly ověřené
ve 22:50 SEČ. Cloudflare převzal otestovaný archiv vydaný na GitHubu.
Lokální pracovní adresář se nenasazoval.

## Dohledatelnost vydání

| Položka | Ověřená hodnota |
|---|---|
| Zdrojový commit | `45c57b68f51e2eeef7a9355cbd66f527d425d77c` |
| GitHub tag | `pilot-0.1.20`, cíl shodný s commitem |
| GitHub větve | `main` a `production` ověřené přes Pilot na stejném commitu |
| GitHub workflow | [47915810240 — úspěšný](https://github.com/mpatricny/little-math-adventure/actions/runs/47915810240) |
| GitHub release | [pilot-0.1.20](https://github.com/mpatricny/little-math-adventure/releases/tag/pilot-0.1.20), ID `472891455` |
| Archiv | `cislokraj-pilot.tgz`, 182 676 503 B |
| SHA-256 archivu | `c78dde224be483d12851c6aeaca4e12d4faf5d33c785ce586e5af7406df65697` |
| Cloudflare build | `f6b13f7d-e094-44aa-b704-b12ddafc9bb8` — úspěšný |
| Worker version | `55712697-347f-4a5a-b97b-54391e2308e6` |
| Deployment | `8c7aa24b-f50e-4d9b-bb05-75c0d98654d1`, 100 % provozu |
| Veřejný manifest | `f87d56286887f017cd18942b`, 801 zdrojů |
| Vstupní JavaScript | `/assets/index-89AG4GEk.js` |

Cloudflare deployment nese anotaci s celým commitem a SHA-256 archivu.
Jeho údaj `source: wrangler` označuje Wrangler spuštěný uvnitř
GitHubem propojeného Cloudflare buildu, nikoli lokální deploy.
Tag se nepřesouval; tento zápis dokumentace vydání zpětně nemění.

## Kontroly a přístup

- GitHub: 295 cílených kontrol, 22 tréninkových scénářů, osm průchodů
  přípravou výbavy a dvě kontroly spuštění hotového balíčku; všechny uspěly.
- `/hra/`: HTTP 200, `X-Cislokraj-Release: pilot-0.1.20`, `Cache-Control: no-cache`.
- `/release-source.json`: HTTP 200, `no-store`; commit, verze, manifest
  a workflow odpovídají výše uvedeným hodnotám.
- `/offline-manifest.json`: HTTP 200, `no-store`, odpovídající revize.
- Produkční menu zkontrolováno v izolovaném prohlížeči 1024 × 768.
  API účtu bylo izolované; skutečné profily ani uložené hry se neměnily.
  Nově otevřená stránka i její běžný refresh zobrazily funkční menu bez JS chyby.
- Dočasný deploy hook byl odstraněn. Dočasné oprávnění
  `Workers Builds Configuration: Edit` bylo odebráno a ověřeno čtením.
  Trvalé schválené oprávnění k nasazování zůstává.

První build odhalil, že ruční Cloudflare hook předává místo SHA název
`production`. Opravená konfigurace rozlišuje skutečný Git odkaz a zachovává
kontroly commitu, tagu i archivu; viz [release pipeline](../GITHUB_RELEASE_PIPELINE.md).

## Refresh a rozsah přejímky

Při kontrole dlouho otevřené testovací stránky z 0.1.19 se nová cache
naplnila, ale přechod této stránky na novou verzi se nepodařilo spolehlivě
dokončit. Nové otevření ve stejném profilu načetlo 0.1.20; kontrolní údaj
v localStorage zůstal zachovaný. Data prohlížení se nemazala.
Samotná správná verze na serveru proto nedokládá bezchybný refresh každé
již otevřené stránky. Tento bod zůstává součástí stabilizace.

Snímky a strojové podklady jsou v lokálním adresáři
`artifacts/releases/pilot-0.1.20/`. Výsledek neprokazuje dlouhodobou stabilitu
fyzického Android tabletu. Navazující klientské opravy a jejich ověření
jsou oddělené od tohoto vydání; viz
[první stabilizační oprava](../TABLET_STABILITY_PROGRESS_2026_12_07.md).
