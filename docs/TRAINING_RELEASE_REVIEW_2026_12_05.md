# Review oprav postupu a odměn — 5. prosince 2026

Základ: `pilot-0.1.18` (`a96ee199ca16b42baf5d7ead725854303f3c38ea`).
Implementace proběhla po zadání autora v agentech Sol 6.2 xhigh; následující
kontrola zahrnuje nezávislé čtení změn a prohlížení skutečných snímků hlavním
agentem. Následné nasazení na web bylo ověřeno 6. prosince 2026;
viz [pilot-0.1.19](releases/pilot-0.1.19.md) s commitem, Cloudflare verzí
a skutečným průchodem aktualizace z produkční 0.1.18.

## Schválení vzhledu

- Výhra V3 je schválená: `design-drafts/training-feedback-v3/victory-reference.png`.
  Runtime zachovává její rozložení, identity, měďák, samostatné ukazatele
  rychlosti/přesnosti a akci Dál. Původní herní bitmapy jsou ostřejší než
  ImageGen reference; původní spodní rám má při zachování proporcí přibližně
  o 14 px menší výšku. Autor následně výslovně schválil přiložený skutečný
  vzhled bez slov (`training-feedback-v3/author-approved-victory-runtime.png`).
  Tím je tento dříve zaznamenaný rozdíl přijatý.
- Katakomby V3 autor odmítl. Nová minimální V4 vychází ze skutečné původní
  obrazovky a mění pouze obecnou poznámku na malý terčík přesnosti.
  `design-drafts/training-feedback-catacomb-minimal-v4/catacomb-reference.png`
  autor následně schválil slovy „s tímhle souhlasím“, s novými limity přesnosti
  85 / 88 / 90 %. Nová grafika přesnosti je zapojená do původního místa poznámky.
  Původní rozložení, časová osa, dveře a tlačítka se nepřestavují. Ukazatel čte
  stejné hodnoty jako skutečné odemykání; již splněný čas nevyzývá ke zrychlení.

## Podstatné opravy a nálezy review

1. Připravenost má pouze rychlost a přesnost: plynulost a mistrovství 85 %,
   velmistr 88 %, legenda 90 %, podle posledního výslovného schválení autora.
   Žádný minimální počet příkladů, různé formy, dny nebo podíl rychlých odpovědí.
   Předchozí učební stupeň zůstává součástí postupné výuky. Poslední odpovědi
   tvoří měřicí okno, nikoli požadovaný počet před vstupem.
2. Normalizovaný čas používá stejné váhy jako zkouška. Aktuální i cílový čas
   se převádějí podle stejného zobrazeného příkladu. Velmistr/legenda mají
   poměry 0,76 / 0,56, tedy 3,8 / 2,8 s pro základní limit mistrovství 5 s.
   Zobrazení 94,7 % nesmí vypadat jako splněný limit 95 %; pomalejší čas se
   nesmí zaokrouhlit na shodný splněný limit.
3. Katakomby původně mohly oslavit výsledek před jeho uložením. Odměna se nyní
   zapíše a ověří při poslední odpovědi. Opakovaně dokončená zkouška se
   neotevře. První oprava při review ještě dovolovala přímý vstup bez rychlosti
   a přesnosti; finální vstup používá skutečnou připravenost. Již přijatý běh
   si zachová oprávnění i po změně průběžného měřicího okna.
4. Odměna patří zachycenému vlastníkovi včetně slotu. Co-op B nezmění A.
   Při selhání zápisu se obnoví i oddělená co-op kopie průběhu. Dostupná
   navazující lekce lišky má přímou akci a její schopnost se uloží před animací.
5. Světelná hádanka se dokončí posledním správným otočením. Získané požehnání
   ukazuje perla ve štítu, vlna a fajfka; jedna šipka zavře výsledek. Požehnání
   ruší zesílení jedné bossovy vlny, nikoli celé základní poškození útoku.
   Při review byl doplněn návrat účtenky správnému B, větší obrázková odměna
   a ověření zápisu. Zamítnutý zápis neukáže úspěch; opakování dokončí také
   částečný co-op zápis bez druhé odměny pro už uloženého spoluhráče.
6. Stálá barva/číslo/jméno se odvozují z profilu, ne z role A/B. Ověřené jsou
   stejné portréty v obrácených rolích, výsledky, HUD, mapa učení, kniha,
   obchod, mana, aréna, boj, MathBoard a podvodní řešitel/truhla. Nový příběhový
   portrét byl navíc ověřen v čistém Canvas kontextu.
7. Aktualizace se stáhne a ověří před přepnutím. Otevřené dokumenty si drží
   svou verzi prostředků. Moderní klient obnoví nečinné hlavní menu, ne boj
   nebo rozehranou hádanku. Již vydaný klient 0.1.18 se přepne při další
   navigaci/obnovení stránky. Uložené hry a přihlášení se nemažou.

## Prohlédnuté skutečné obrazy

- `artifacts/practice-victory-parent-review.png`: hlavní agent spustil přes
  Playwright MCP čistý profil, aktuální herní výhru 3,1 / 5 s, 88 / 92 %,
  Kitten/Lili, +28 měďáků. Žádné pageerror ani chyby layout auditu.
- Desktop i tablet výhry z `/tmp/lma-v3-runtime2/`: shodná data, přepnutí
  příjemce, skutečná kladná mana, bez slov; oba renderery prohlédnuty.
- `/tmp/lma-identity-webgl-review.png` a `/tmp/lma-identity-canvas-review.png`:
  prohlédnuté koláže hlavních míst s identitami 1 a 8 v obrácených rolích.
- `artifacts/puzzles/light-blessing-desktop-webgl-verified-retry.png` a
  `artifacts/puzzles/light-blessing-tablet-canvas-reduced-motion.png`:
  prohlédnutá finální odměna bez slov, po animaci i se sníženým pohybem.
  Host výšky 46 px zachovává mezeru nad patičkou.
- Po schválení nových hranic: `artifacts/catacomb-accuracy-v4/parent-webgl-pending.png`
  a `parent-canvas-ready.png`, pořízené přímo přes Playwright MCP, byly
  prohlédnuté proti původní minimální referenci. Původní umístění a proporce
  zůstávají, terčík nahrazuje jen obecný tréninkový popisek. Runtime hodnoty
  80 → 85 % a 85 → 85 % odpovídají výslovně schválené změně limitů.
  Další zachycené stavy ve stejné složce: 88 → 88 %, 90 → 90 %, chybějící
  rychlost, žádná měření a skrytá slova/vypnutý zvuk. Bez přetékání textu,
  bez chybějících textur a se správným rozlišením textu v obou rendererech.
- `artifacts/practice-accuracy-v3/`: prohlédnutá aktualizovaná výhra na
  desktopu i tabletu, 80 → 85 % a chybějících 5 %, druhá hráčka na hranici
  85 → 85 % se dvěma splněnými ukazateli a svou vlastní odměnou, bez slov.
- `artifacts/pearl-parent-tablet-review.png`: nezávislá kontrola hlavního
  agenta přes Playwright MCP, tablet Canvas, snížený pohyb, skrytá slova
  a vypnutý zvuk. Po skončení nástupu scény zůstává perla ve štítu a fajfka
  čitelná; skutečné kliknutí na šipku zavřelo dialog. Uložený hlavolam je
  dokončený, `grotto-light` obnovené a potvrzená účtenka odstraněná.
  Žádné pageerror ani chyby layout auditu.
- `artifacts/catacomb-existing-current-parent.png`: původní katakomby jako
  základ minimální úpravy. Nejde o nové rozložení.

## Opakovatelné ověření

Před testy byla ověřena absence změn serveru a databázových migrací. Testovací
prohlížeče používají nové kontexty, syntetické profily a zablokované reálné
API/save/diagnostické endpointy. Neukládají do skutečných profilů hráček.

```sh
npm run test:e2e:release-training
node scripts/check-offline-update.mjs
node --test scripts/__tests__/offline-worker.test.mjs scripts/__tests__/offline-build.test.mjs infra/cloudflare/worker.test.mjs
node --test scripts/__tests__/scene-assets.test.mjs scripts/__tests__/pilot-content.test.mjs
npm run build:pilot
```

`test:e2e:release-training` sdružuje skutečnou výhru, katakomby od dveří po
odměnu/lekci/reload a perlu včetně selhání zápisu. Přejímka UI není nahrazena
automatickými testy. Nové české nahrávky jsou ověřeny dekódováním a skutečným
WebAudio startem/rušením; samostatné poslechové schválení výslovnosti není
tímto dokumentem potvrzeno.

Finální společný běh: **11/11 prošlo** (7,4 min). Zahrnuje nepřipravený vstup,
změnu přesnosti během přijaté zkoušky, dokončení při poslední odpovědi,
vlastníka B a jeho navazující lekci, zamítnutý zápis, výhru v obou rendererech,
automatickou perlu na desktopu i tabletu, starý zarovnaný hlavolam, opakování
po chybě zápisu a opětovné načtení co-op odměny. Audit scén a pilotního obsahu
prošel **28/28**. Produkční build byl vytvořen odděleně v
`/private/tmp/lma-release-training-build-20261205`.

Po následném schválení V4 a hranic 85 / 88 / 90 % prošlo **127/127 cílených
jednotkových testů**, **8/8 dotčených prohlížečových scénářů** (2,8 min) a
znovu **28/28** kontrol scén/pilotního obsahu. Osm scénářů zahrnuje nové
ukazatele na desktopu i tabletu, přesně splněné i nedosažené hranice,
odděleně chybějící rychlost/přesnost, žádná měření, správného vlastníka
odměny a její obnovu po chybě zápisu. Aktualizovaná výhra používá stejné
limity. Nový produkční build prošel do
`/private/tmp/lma-training-accuracy-build-20261205`. Změny této iterace
nevyžadují databázovou migraci. Samostatný záznam následného nasazení
je v [release protokolu](releases/pilot-0.1.19.md).

Celkový `tsc --noEmit` nad projektem stále hlásí dřívější chyby. Změněné
komponenty připravenosti, výhry, katakomb a perly nemají v konečném výpisu
vlastní nové chyby. Produkční pilot build prošel.

Dodatečná příběhová kontrola cechu Stříbrojezera odhalila starší problém
načítání `arena-entry-crossed-swords-normal-v1`: stejný přesný fixture selže
i na nezměněném HEAD. Nová identita nezvětšila načítací plán; samostatná
čistá Canvas kontrola skutečného portrétu prošla na obou verzích. Tento
starší cold-load problém není opravou identity vyřešen ani označen za zelený
test. Důkaz: `/tmp/lma-silverpond-exact-keys.log` a
`/tmp/lma-silverpond-exact-head-keys.log`.
