# Sběr herních dat

Aktualizace 30. 11. 2026: automatické měření i rodičovské přihlášení e-mailem
jsou nasazené ve verzi `pilot-0.1.16`. Veřejné API potvrzuje zapnutý sběr
a oba způsoby přihlášení. Skutečné dvě odpovědi z anonymního prohlížeče byly
ověřené zpětným čtením serveru i v soukromé produkční administraci.

Pilot automaticky sbírá jednotlivé odpovědi, aktuální postup, vybavení,
odměny a denní souhrny. Funguje pro anonymní hráče i přihlášené rodiče. Není potřeba
export souboru z prohlížeče. Načítání/obnova hry z cloudu je samostatná funkce;
tato implementace nikdy nenahrazuje lokální save serverovým stavem.
Měření se spouští bez přihlášení i bez přepínače na zařízení. Starý lokální
opt-out už sběr neblokuje. Jediné vysvětlení pro rodiče je v patičce webu.
Výpadek konfiguračního API nebrání založení místní fronty. Server má sběr
ve výchozím stavu zapnutý; výslovné `ANALYTICS_COLLECTION_ENABLED=false`
slouží pouze k provoznímu pozastavení uploadů a nemaže místní fronty.

## Identita a oddělení hráčů

- IndexedDB `cislokraj-gameplay-v1` obsahuje náhodné ID zařízení a náhodný
  256bitový zápisový klíč. Klíč neopouští vlastní API, není v exportu savu,
  nevypisuje se do logů a server ukládá pouze jeho SHA-256 hash. Nepoužívá se
  fingerprint zařízení ani Google přihlášení jako podmínka sběru.
- `/v1/gameplay/session` registruje/opakovaně vrací tutéž pseudonymní identitu
  prohlížeče. Stejný klíč použitý současně ve více kartách nezaloží dva účty.
- `player.gameplayProfileId` identifikuje jednu hru. Nová hra ve stejném slotu
  získá nové UUID. Co-op se ukládá z obou oddělených profilů a jejich save slotů.
- `gameplay_profiles.account_id` je pseudonymní vlastník sběru v prohlížeči.
  `parent_account_id` je volitelné propojení na ověřený Google nebo e-mailový účet rodiče. Při prvním
  přihlášeném uploadu se propojí i předchozí anonymní odpovědi; data se nekopírují.
  Přihlášení jiného rodiče nepřevezme již propojený profil. Nový herní profil
  se může propojit s novým rodičem.
- Odhlášení ponechává identitu prohlížeče i jeho herní profily. Hraní dál
  pokračuje ve stejném záznamu. Jiný prohlížeč, anonymní okno nebo vymazání dat
  webu vytvoří novou identitu. Přenosná identita účtu a obnova savů na jiném
  zařízení nejsou součástí tohoto sběru.

## Spolehlivost

`SaveSystem` předává kopii uloženého stavu kolektoru. Solo odpovědi se checkpointují
v `MasterySystem`; co-op používá své stávající checkpointy správných profilů.
Aktuální savy se při spuštění načtou i zpětně. Starší hra dostane stabilní UUID
bez změny svého času posledního hraní.

Odpovědi a stav se nejprve uloží do transakční fronty v IndexedDB. Odesílání běží
po pěti sekundách, nejvýše 100 odpovědí v jedné dávce. Výpadek, restart stránky
nebo ztracené potvrzení ponechá dávku ve frontě. Opakování má odstup 5–60 sekund;
návrat připojení nebo aktivace karty zkusí odeslání znovu. Selhání sítě neblokuje
hru. Klíče potvrzených odpovědí se ponechávají proti opětovnému načtení historie.

PostgreSQL ukládá dávku atomicky. Unikátní `(account_id, profile_id, event_key)`
zabrání duplikacím. Novější snapshot nemůže přepsat zpožděná starší revize; dosud
chybějící odpovědi ze starší dávky se přesto zachovají. Historie krokodýlích
odpovědí v databázi zůstává i po oříznutí lokální výukové historie na 400 položek.

Pokud prohlížeč nedovolí lokální úložiště, nedokážeme zaručit jeho trvalou identitu
ani frontu. Výmaz dat webu před odesláním odstraní i neodeslaná data.

## Databázové tabulky a význam dat

Migrace `0003_gameplay_collection.sql` a `0004_anonymous_gameplay.sql` musí být
aplikované před spuštěním nové API verze. Railway je spouští v preDeploy.

| Tabulka | Obsah |
|---|---|
| `gameplay_browsers` | Náhodná identita prohlížeče a hash zápisového klíče |
| `gameplay_profiles` | Identita hry a volitelné propojení s rodičem |
| `gameplay_progress` | Poslední snapshot postupu a odměn, revize, čas přijetí |
| `gameplay_attempts` | Každá odpověď, příklad, čas, správnost, kontext, nápověda |

Matematické a krokodýlí odpovědi mají samostatný zdroj. U krokodýla jsou v
`details` také reprezentace, hodnoty, správná/zvolená relace a použití nápovědy.
U běžné aritmetiky původní záznam obsahuje klíč úlohy a správnost, nikoli konkrétní
stisknuté číslo. Nevymýšlíme je zpětně. `occurred_at` je čas odpovědi hlášený
klientem; `received_at` je serverový čas přijetí. `release` označuje build,
který data odeslal, včetně zpětně načtených starších odpovědí.

Součty pro analytiku počítat z `gameplay_attempts`, nikoli ze `successfulSolves`:
volba vyššího startovního pásma předvyplňuje stavy nižších kapitol. Nově vzniklé
syntetické migrace historie jsou označené `synthetic` a do analytiky se neposílají.
Diagnostické ukázky se také neposílají. U historických savů z verzí bez této
značky může být původ starých záznamů nerozlišitelný. Data hlásí klient; nejde
o autoritativní ochranu proti podvádění.

## Přístup a reporty

Zápisy vyžadují platný klíč prohlížeče, povolený Origin, validní JSON a správnou
identitu v těle dávky. Limit požadavku je 2 MiB a 100 odpovědí. Chybné potvrzení
nevymaže lokální frontu. Relační cookie slouží k volitelnému přiřazení rodiče.

`GET /v1/gameplay/summary` vrací jen profily propojené s přihlášeným rodičem
(případně vlastní anonymní profily s platným Bearer klíčem). Neexistuje veřejný
endpoint pro čtení všech hráčů. Soukromá webová administrace je na `/admin/`;
ověřuje přihlášenou identitu a oprávnění na serveru. Pro provozní kontrolu
je dostupný také read-only report přímo z databáze:

```bash
# DATABASE_URL získat z bezpečné konfigurace, nevypisovat přístupové údaje.
npm run api:gameplay:report -- --days 7
npm run api:gameplay:report -- --days 7 --email rodic@example.com

# V běžící produkční API službě, s její existující DB konfigurací:
railway ssh --service api --environment production -- node dist/gameplayReport.js --days 7
```

Report běží v read-only transakci a vrací až 200 nedávných profilů, anonymitu,
počty odpovědí, správnost, rychlost, asistenci a aktuální odměny/postup. Filtr
`--email` zahrne i původně anonymní historii již propojenou s daným rodičem.

### Hlavolamy

Administrace zobrazuje hlavolamy v přehledu, u herních sezení i u jednotlivých
hráčů. V detailu společného hraní je vidět také rozpis podle účastníků.
Příkaz `api:gameplay:report` vrací u profilu objekt `puzzles` za vybrané období.
Rodičovské `GET /v1/gameplay/summary` vrací stejná pole za celou dostupnou historii.

- `played` počítá různé rozehrané úlohy v období včetně návratů k dříve zahájené
  úloze. `solved` počítá úlohy dokončené v období. Návrat, nápověda ani oprava
  nevytvářejí další úlohu. Každé odevzdané řešení přidá jeden pokus do `submissions`.
- `activeMs` je čas u řešitelných úloh včetně dosud nevyřešených. Počítá se
  průnik zobrazení úlohy a spolehlivě změřených aktivních úseků hry ve zvoleném
  období. Pauza, skrytá karta, načítání ani ukázky v knize a kovárně se nezapočtou.
  Kratší prodlevy při přemýšlení se počítají. Nelze z nich rozlišit předání zařízení.
  `null` znamená, že čas chybí. `partial` upozorňuje na neúplné měření.
- `categories` rozlišuje matematické a ostatní úlohy. `families` rozepisuje
  například Pythiinu knihu, rituální sítě, broušení geod, most, slovní hádanky
  a zrcadla. Jedna síť nebo geoda je jedna úloha bez ohledu na počet políček.
  U rituálu se každá síť započte profilu na tahu. Čas hlavolamů je součástí
  herního času. Některé vodní úlohy mají i početní odpověď, proto se počty
  hlavolamů a příkladů nesčítají.

Události `puzzle_started`, `puzzle_submitted`, `puzzle_completed` a
`puzzle_closed` sdílejí ID uložené na úloze. Server musí přijímat
`puzzle_closed` před vydáním klienta. Stávající tabulka `analytics_events`
stačí. Starší hra neměřila sítě a geody. Délka návštěvy místnosti ani počet
odměn takové záznamy nenahradí.

## Ověření

```bash
# Nejdříve aplikovat migrace do oddělené testovací DB.
npm run api:db:migrate
npm run api:test
npm test -- --exclude 'artifacts/**' src/telemetry/GameplaySync.test.ts

# Lokální pilot Vite + skutečný HTTP adapter a PostgreSQL; falešné identity
# existují pouze v tomto testovacím procesu. Vyžaduje localhost DATABASE_URL.
npm run dev:pilot -- --port 8027
npm run test:gameplay-sync -- http://127.0.0.1:8027
```

Browser test ověřuje anonymní hraní, pozdější propojení rodiče, oddělení profilů,
jiný prohlížeč, výpadek, ztracené potvrzení a restart stránky. Neupravuje produkci.
Při vydání navíc zkontrolovat skutečný produkční upload a report v Railway DB.

## Připravenost pilotu — 30. 11. 2026

Na produkci je přihlášení přes Google i e-mail s heslem. E-mailový účet
se aktivuje ověřovacím odkazem; obnova hesla je jednorázová, platí hodinu a
odhlásí předchozí relace. Přidání druhého ověřeného způsobu přihlášení zachová
stejný rodičovský účet. Výběr jména dítěte zůstává v jeho herním profilu.

Odesílání je připravené na AhaSend v2. Výběr služby i návrh okna V1 schválil
autor v chatu. Zdrojové informace: Jakub Maléř, e-mail „Fwd: Resend -> Ahasend“
z 21. 10. 2026; [oficiální ceník](https://ahasend.com/pricing) a
[Send API](https://ahasend.com/docs/send-api/send-email). Volný plán uvádí
1 000 zpráv měsíčně a tři domény. Pro zprávy je vypnuté sledování otevření
i kliknutí. HTTP úspěch bez potvrzeného příjemce se nepovažuje za odeslání.

AhaSend při registraci vyžaduje adresu na vlastní doméně. Pro tento účet je
zřízená `martin@cislokraj.cz`: Cloudflare Email Routing ji přeposílá do
`mpatricny@gmail.com`. Pravidlo je aktivní, cílový Gmail ověřený a MX/SPF
záznamy jsou dostupné přes veřejné DNS. Doručovací test 30. 11. 2026 prošel:
zpráva pro `martin@cislokraj.cz` dorazila do Gmailu a hlavičky potvrzují
přeposlání přes Cloudflare. Podklady jsou v
`artifacts/readiness-2026-11-30/email-routing.json`. Jde o příjem pošty;
odesílání ověřovacích zpráv hry přes AhaSend se nastavuje samostatně.

Průvodce AhaSend je dokončený pro účet Číslokraj: pouze transakční zprávy
vlastním uživatelům, tarif Free (1 000 zpráv/měsíc, 0 EUR). Účet má ID
`b5de7b7c-2571-4544-b320-8676a7dcd22c`. Doména `cislokraj.cz` je ověřená
a AhaSend hlásí `Ready to send`: společné SPF s Cloudflare, oba DKIM CNAME
pro automatickou rotaci, návratová doména a DMARC jsou v DNS. Klíč má jen
`messages:send` pro tuto doménu. V Doppler `cislokraj/prd` i Railway
`api/production` jsou uložené `AHASEND_ACCOUNT_ID`, `AHASEND_API_KEY`,
`AUTH_EMAIL_FROM=martin@cislokraj.cz` a `EMAIL_AUTH_ENABLED=true`.
Railway konfigurace je aktivní v nasazené API verzi `pilot-0.1.16`.
Hodnoty klíčů nejsou v repozitáři ani logu.

Skutečný odesílací test prošel: Better Auth v oddělené lokální testovací DB
vytvořil ověřovací a obnovovací zprávu, obě AhaSend přijal a obě dorazily
do doručené pošty vlastního Gmailu. Gmail potvrzuje SPF, DKIM i DMARC `pass`.
Ověření aktivovalo účet; obnova fungovala jednou, zrušila staré relace
a původní heslo. Testovací účet byl smazaný. Tyto dvě zprávy byly označené
`TEST`; šlo o kontrolu adaptéru před nasazením produkčního formuláře.
Podklady: `artifacts/readiness-2026-11-30/ahasend-setup.json` a
`ahasend-live-delivery.json` ve stejné složce. Před testem byly migrace
0001–0010 zkontrolované bez čekajících nebo pozměněných migrací.

Provedená lokální ověření (logy v `artifacts/readiness-2026-11-30/`):

- Typy API, autentizace, analytiky a administrace; pilotní build i API build.
- Testy e-mailového adaptéru, konfigurace a skutečného Better Auth + PostgreSQL:
  13/13. Samostatné testy Google klienta a synchronizace: 9/9.
- Databázová analytika: 7/7, včetně skutečných Google callbacků s externím
  poskytovatelem nahrazeným testovací odpovědí. API unit testy: 20/20.
- Rychlé kontrakty a offline testy: 37/37; následně Worker 8/8 s novým testem,
  že návraty z ověření/obnovy nemají cache ani referrer s tokenem.
- Celý rodičovský průchod v sestaveném webu: registrace, potvrzení, chybné
  i správné heslo, odhlášení a nové heslo. E-maily zachycuje lokální testovací
  funkce, nikoli skutečná schránka; tento test nedokládá doručitelnost AhaSend.
- Skutečná kliknutí do MathBoardu → Worker → API → PostgreSQL → administrace:
  solo i co-op, oddělení hráčů, ochrana administrace, výpadek uploadu, offline
  reload, ztracené potvrzení bez duplikace, starý vypnutý přepínač, karanténa
  vadné položky a zavření offline karty s následným doručením původní odpovědi.
  Konfigurační endpoint je v testu nedostupný a nezablokuje místní sběr.

Před testy byly prověřené migrace; lokální testovací DB má 0001–0010 a žádnou
čekající migraci. Tato změna novou migraci nevyžaduje. Produkční DB se těmito
testy neměnila. Přesné buildy a snímky jsou místní výstupy, nikoli nové vydání.

Prohlédnuty desktopové/tabletové snímky přihlášení, hover/press/pointer-out,
registrace, čekání, chyby a dokončení; mobilní formulář a vstup z herního menu
také v Canvas režimu. Reference zůstává
`docs/design-drafts/parent-account-v1/approved-v1.png`. Pravidla
`docs/UI_PRE_READER_GATES.md` platí pro dětské menu; delší texty patří jen do
rodičovského formuláře. Nejde o novou vizuální přejímku celé kampaně ani test
na fyzickém iPadu/Safari.

**Produkční přihlášení a sběr ověřené:** API i web běží na `pilot-0.1.16`.
Nasazení vychází z uložených zdrojů předchozí produkce. Jejich kontrolní build
přesně reprodukoval manifest `91f1238e77ce6caf57e46769`; po doplnění schválených
změn má hra manifest `f14eef2f96bf84d5bab3176c`. Herní data, obrázky i audio
jsou beze změny. Další rozpracované herní úpravy z hlavního pracovního stromu
nebyly součástí tohoto vydání. Cesty a nasazení jsou zaznamenané v
`artifacts/readiness-2026-11-30/api-release.json` a `web-release.json`.

Na veřejném webu prošla skutečná registrace na vlastní testovací Gmail alias,
ověření, přihlášení, odhlášení a obnova hesla. Původní heslo už nefungovalo,
nové ano. Obě produkční zprávy dorazily do Inboxu a mají SPF/DKIM/DMARC `pass`.
Nový anonymní prohlížeč se starým `allowed:false` zaznamenal dvě skutečná
kliknutí do MathBoardu. Server i administrace ukazují 2 odpovědi, 1 správnou,
včetně zvolené hodnoty a času přijetí. Kontrolní profil je označený jako test,
aby jeho odpovědi nevstupovaly do běžného hraní. Testovací rodičovský účet
zůstává v produkci jako doložená kontrola; neslouží dítěti a nemá propojený save.
Podrobnosti bez hesel a ověřovacích tokenů: `production-acceptance.json` ve stejné
složce. Administrace na `/admin/` je dostupná ověřenému Google účtu
`mpatricny@gmail.com`; nepřihlášený návštěvník dostává HTTP 401.

Stejný finální herní build prošel místním testem výpadku internetu, reloadu,
zavření offline karty, pozdějšího doručení a opakování po ztraceném potvrzení
bez duplikace. Před nasazením ani v Railway preDeploy nebyla čekající migrace;
produkce má 0001–0010. Prohlédnuté produkční snímky rodičovského formuláře jsou
`parent-production-desktop.png`, `parent-production-tablet.png` a
`parent-production-mobile.png`. Sdílený Playwright MCP profil byl obsazený,
proto kontrola použila samostatný Playwright profil a soukromou administraci
ověřila také v uživatelově prohlížeči přes CUA.

Produkční kontrola zachytila ještě administrátorský detail, který po označení
profilu jako testu zůstal ve filtru běžného hraní a zobrazil chybu načtení.
Oprava po uložení zobrazí všechny typy záznamů v daném detailu; označení dál
vyřazuje test z běžných souhrnů. Skutečný průchod dialogem je součástí
`final-admin-browser.log`. Popisky účtů nyní zahrnují Google i e-mail.
Tato oprava změnila jen administraci; ověřený herní manifest zůstal stejný.

Do pozvánky použít: „Rodič se přihlásí vlastním účtem přes Google nebo e-mail.
Jméno či přezdívku dítěte zvolíte až ve hře; každé dítě má svůj profil.
Hrajte prosím na stejném zařízení a ve stejném prohlížeči.“ Obecná obnova savů
na jiném zařízení není součástí registrace; soukromé rodinné sdílení zůstává
samostatnou, provozně povolenou funkcí.
