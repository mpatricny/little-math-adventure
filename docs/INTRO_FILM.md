# U třetí hvězdy ve hře

Po první volbě obtížnosti přehraje `ComicScene` schválenou verzi V3 s usmívajícím se Zyxem. Pohyb myši nebo dotyk na 3,5 sekundy ukáže původní zelené OK. Samotný dotyk film nepřeskočí. Potvrzení nebo Esc vede k původnímu setkání se Zyxem. Po dokoukání hrdina dojde k Zyxovi sám a obrázky doprovodí krátká nahrávka `vo.crash.help`. V uložené hře se úvod znovu nespouští.

Při omezení pohybu se šest obrázků střídá bez posunu a přibližování. Nepodporovaný formát, odmítnuté přehrání, chyba dekódování nebo osm sekund bez dalšího snímku přepnou na odpovídající obrázek. Čas na pozadí se do čekání nepočítá.

Přehrávač [StoryFilm](../src/ui/StoryFilm.ts) obsluhuje také [Cestu za Zyxem po porážce strážce lesa](design-drafts/les-v3/README.md). Úvod má vlastní obraz, zvukové stopy a šest obrázků.

## Podklady

- [Seznam souborů](../src/data/intro-film.json) sdílí přehrávač, pilotní balíček a příprava hry pro offline režim. Video se může stahovat už při výběru hrdiny.
- Obraz pochází z `docs/design-drafts/zyx-uvod-v3/U-treti-hvezdy-v3-web.mp4`. FFmpeg zkopíroval proud H.264 pomocí `-map 0:v:0 -c:v copy -movflags +faststart`. Všech 870 dekódovaných snímků odpovídá předloze.
- V3 zachovává střih zvuku V2. Samostatné soubory `dialog.wav`, `score.wav` a `fx.wav` z `zyx-uvod-v2/work/` se převedly na MP3 pomocí `libmp3lame -q:a 2`. Hlas je mono, hudba a ruchy stereo. Stopy trvají 36,25 s. Hlasitosti při výchozím nastavení zachovávají poměry původního mixu s rezervou 1 dB.
- `vo.crash.help.wav` začíná v čase 3,46 s originálu `vo.crash.hello.wav`, v pauze před poslední větou. Původní nahrávka zůstává pro přeskočený úvod a ukázku v nastavení.

## Vizuální kontrola z 18. 12. 2026

V Chromium jsem podle [pravidel pro malé děti](UI_PRE_READER_GATES.md) zkontroloval WebGL při 1280 × 720 a Canvas při 1024 × 768. Místní snímky jsou v `artifacts/intro-film/`.

| Snímky | Co se ověřilo |
| --- | --- |
| `webgl-compare.jpg`, `canvas-compare.jpg` | Snímek 89 z předlohy, běžící hry a jejich překryv. Stejná mimika a kompozice, na tabletu je zachovaných 16 : 9. |
| `webgl-scramble.jpg`, `canvas-change.jpg`, `webgl-question.jpg` | Čísla nad slizáčkem a poslední záběr zůstávají volné. |
| `webgl-skip.jpg`, `skip-states.jpg` | Normální stav, najetí, stisk a opuštění tlačítka. Poloha dotykové plochy se nemění. |
| `webgl-tutorial.jpg`, `canvas-tutorial.jpg`, `canvas-no-words.jpg` | Návaznost na pomoc slizáčkovi, včetně průchodu bez hlasu a bez slovních popisků. |
| `webgl-slime-guide.jpg`, `canvas-slime-guide.jpg` | Po potvrzení jsou hrdina, Zyx i slizáček vidět samostatně. |

Testy v `e2e/guides/intro-film.spec.ts` používají izolované profily. `scripts/check-intro-loading.mjs` kontroluje celou stopáž z pilotního sestavení a čtení všech čtyř souborů po odpojení sítě. Tabletové ověření proběhlo v emulaci.
