# ElevenLabs — stav přípravy

## Dvě cesty, 22. prosince 2026

[Poslech Zyxových replik](dve-cesty.html) obsahuje všech 51 nahrávek ve znění ze hry. Hlas Will, čeština, model Eleven Multilingual v2. Celkem 136,6 sekundy a 857 kreditů z předplatného. Všechny repliky prošly místním poslechem, u dvou vět o cechu jsme ještě zkrátili vnitřní ticho. Podrobnosti jsou v [záznamu o zapojení](DVE_CESTY.md).

## Krystal lesa, 22. prosince 2026

Zyx má pět českých replik pro hlavního strážce. Tři pojmenují fáze boje, další dvě upozorní na silnější úder a na poslední srdce zachráněné štítem. Po potvrzení odměn přehraje hra [film Cesta za Zyxem](../design-drafts/les-v3/index.html) se dvěma replikami strážce.

Druhý záběr má novou českou nahrávku [„U lodi tě čeká Zyx. Vrať mu prosím krystal.“](../../public/assets/audio/voice/cs/vo.verdant.return.wav) Jméno se čte „Ziks“. Hra používá stejnou nahrávku ve zvukové stopě i u obrázků v režimu omezeného pohybu. Zůstává hlas George a model ElevenLabs Multilingual v2. Původních sedm nahrávek stálo 98 zahrnutých kreditů, nová replika dalších 18. [Scénář](../design-drafts/les-v3/SCENAR.md) a [technická měření](verdant-voice-checks.json) zachycují aktuální verzi. Výslovnost druhé repliky po místním poslechu čeká na autorskou kontrolu.

## Trénink, 5. prosince 2026

Will namluvil čtyři české repliky pro chybějící rychlost, správnost, obojí a přístupnou zkoušku. Hra je vybírá podle potvrzeného výsledku právě zobrazeného hráče. Dvě upravené repliky mluví o menším počtu chyb. Všechny verze využily 98 zahrnutých kreditů. Čtyři používané repliky mají 9,89 s a byly dekódovány na místní PCM WAV. Poslechové schválení české výslovnosti zůstává otevřené. [Technické měření](practice-voice-checks.json)

## Mathoria, 27. listopadu 2026

Will namluvil 29 českých replik pro čísla kol, soupeře, odměny a osobní pokrok. ElevenLabs vykázal 302 kreditů ze schváleného limitu 1 508. Hra přehrává soubory WAV přímo ze svého balíku.

Celkem 55,08 s řeči. Kontrola všech souborů ověřila formát PCM mono 44,1 kHz, skutečnou délku, hlasitost a přiřazení textů k herním identifikátorům. Poslechové schválení české výslovnosti zůstává otevřené. [Hlášky a technické měření](mathoria-voice-checks.json) · [Návrh a ověření ve hře](../MATHORIA_ARENA_PLAYTEST_IMPLEMENTATION.md)

Doplnění 7. 11. 2026: na žádost uživatele je v dávce `story` osm nových skutečných nahrávek, 152 vykázaných kreditů a 25,73 s řeči. Zyx má pět replik hlasem Will; jezerní víla tři hlasem Lily (zvolený stávající ženský hlas). Všech osm je dekódováno a zapojeno jako místní WAV; poslech nového obsazení a výslovnosti čeká na lidské schválení. Žádné automatické placené opakování; `in_flight` je prázdné. Podrobnosti a omezení v INTEGRATION.md, story-voice-checks.json a LISTEN.md.

## Historický stav 8. 9. 2026

Obsazení potvrzené uživatelem: Zyx = Will, Pythia = Lily. Hlasová ID a model jsou v elevenlabs-batch.json.

Celkem 90 souborů: 45 efektů, 5 ambientů, tři pilotní hlasy a 37 dalších replik. Celková vykázaná spotřeba 2954 kreditů, bez zakoupení tarifu nebo navýšení.

Platný klíč remoteexam/prd byl použit s výslovným souhlasem uživatele; nebyl vypsán ani uložen. Vývojový klíč byl neplatný. Dočasný rate limit nezpůsobil duplikaci již uložených generací.

Všech 90 souborů technicky dekódováno. WAV poslechové kopie mají rezervu hlasitosti. Zdroje s výraznými špičkami: combat.swing, combat.spell, combat.retreat, pet.bind. Podrobnosti: technical-checks.json. Poslech schválil uživatel. Hudební smyčky používají prolínání; technické výsledky a omezení jsou v INTEGRATION.md.

Původní MP3: public/assets/audio/incoming/elevenlabs/. Poslechové WAV: public/assets/audio/previews/. Seznam: LISTEN.md. Prompty, modely, náklady a SHA-256: elevenlabs-generated.json.

Všechny finální nahrávky jsou zapojené. Spouštěče odpovídají dialogovým stránkám, vstupu do úkolu nebo výsledku akce. Historický nahrávací plán zůstává v dávce; aktuální integraci popisuje INTEGRATION.md. Zyxova výslovnost se zapisuje pro TTS jako Ziks, viditelně nadále Zyx. Jezerní víla nově používá Lily; poslechové schválení je uvedené výše.

Hra používá místní soubory a samostatné nastavení hudby, řeči a efektů. Při hraní se nevolá API. Důležité dialogy se při odchodu zastaví a během řeči hudba zeslábne. Generátor bez --generate pouze zkontroluje dávku, nevolá API. Neopakovat nejistý požadavek bez kontroly historie.
