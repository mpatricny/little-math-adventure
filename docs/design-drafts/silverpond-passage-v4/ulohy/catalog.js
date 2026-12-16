// Autorská kniha načítá popisy bez Phaseru i bez profilu skutečného dítěte.
// Kód návštěvy určuje práci a důsledek. Čísla, šablony i řešení vybírá příslušný systém.
export const systems = {
  stamp: {name: 'Kování', file: 'kovani.js', reuse: 'Rozšířit kování', origin: 'Obě zakázky pracují s půdorysem. První otáčí krátkou raznici, druhá překlápí tři díly podle plánku.', skill: 'Otočení a zrcadlení půdorysu, doplnění do počtu.'},
  rubble: {name: 'Těžba', file: 'tezba.js', reuse: 'Použít MathBoard', origin: 'Čtveřice zůstávají na společném pergamenu. Po čtveřici udeří krumpáč do nánosu. Kniha vybírá ukázky ze stejného katalogu příkladů.', skill: 'Sčítání a odčítání podle odemčených příkladů.'},
  blocks: {name: 'Krychlové stavby', file: 'kostky.js', reuse: 'Rozšířit stavby', origin: 'Jeřáb z mostu dostane nové pravidlo. Při každé šipce ubude nahoře právě jedna kostka a přibude v jiném sloupci.', skill: 'Pohled shora, stálý počet kostek a změna mezi sousedními plány.'},
  cart: {name: 'Krokování', file: 'vozik.js', reuse: 'Vozík a jeřáb', origin: 'Naložený vůz přivezeme přes výhybku na horní kolej. Potom řídíme jeřáb a s každou liškou vyjedeme zvlášť.', skill: 'Čísla na kolejích označují polohu. Čísla na kamenech označují změnu polohy. Hledáme pořadí posunů v obou směrech.'},
  brake: {name: 'Doplnění do počtu', file: 'brzda.js', reuse: 'Nový mechanismus', origin: 'Dvě ozubené tyče se zastaví až u ráfku. Zkouška kolíkem porovná obě vzdálenosti.', skill: 'Dva různé chybějící sčítance se společnou kontrolou.'},
  number_web: {name: 'Pavučiny', file: 'ritual.js', reuse: 'Použít pavučiny', origin: 'Stejný výběr, důkaz jednoznačnosti a kontrola všech šipek jako u dosavadních rituálů. V kooperaci řeší každé dítě vlastní síť.', skill: 'Stejná značka, stejná změna. Ověření různými cestami.'},
  balance: {name: 'Protizávaží', file: 'vaha.js', reuse: 'Nový mechanismus', origin: 'Změní se zatížení jediné strany. Někteří brouci mohou zůstat na stěně.', skill: 'Rozklad čísla na jedničky a dvojky. Různé skladby téže váhy.'}
};

export const jobs = {
  K01: {
    kind: 'stamp', job: 'head', title: 'Kování · nová hlavice',
    brief: 'Po opravě řetězu zbyly dva kusy železa. Otoč raznici o čtvrt otáčky doprava, aby brouk na formě koukal k peci. Zlaté tečky už v materiálu jsou. Do čtyř důlků naplánuj chybějící údery.',
    result: 'Lis vyrazí drážku na topůrko. Kovářka nasadí hlavici síly 3, která rozštípne zával nad tratí.'
  },
  'K01-spojky': {
    kind: 'stamp', job: 'parts', title: 'Kování · díly podle plánku',
    brief: 'Teprve Brumův plánek od zlomené koleje ukáže, co udělat ze tří kusů rudy ze závalu. Překlop dlouhou raznici jako stránku knihy. Každý sloupec je jeden díl. Dva otisky už jsou hotové, čtyři zbývají.',
    result: 'Dvě krajní spojky připevníš na zlomenou kolej. Prostřední pojistka zůstane pro Brumovu brzdu.'
  },
  P01: {
    kind: 'rubble', job: 'ore', title: 'Těžba · zavalená trať',
    brief: 'Každá čtveřice příkladů odlomí jeden nános. První tři nánosy blokují trať. Balvan pod nimi svírá červené lanko od zvonu. Další tři skrývají rudu. Po odkrytí žíly se změní cíl úderu i zvuk.',
    result: 'Po dvanácti příkladech se uvolní lanko i cesta. Dalších dvanáct vydá tři kusy rudy. V překladišti zjistíš, co z nich bude potřeba vykovat.'
  },
  P02: {
    kind: 'blocks', job: 'bridge', title: 'S2 · Přestavba lávky',
    brief: 'Jeřáb má stále šest kvádrů. Tečky říkají, kolik jich stojí na každém místě. Mezi dvěma plánky smí přenést právě jeden vrchní kvádr. Doplň chybějící kroky a ověř i poslední pohled shora.',
    result: 'Když počet souhlasí po každé šipce, lávka dosedne na podpěry. Platí každá správná řada přesunů.'
  },
  P03: {
    kind: 'cart', job: 'deliver', title: 'K1 · Čelisti pro Bruma',
    brief: 'Spoj obě kolejnice, převez čelisti nahoru a přelož je jeřábem na podstavec u Bruma. Po záblesku v rudě se výhybka sama přehodí. Na nové trase vyjede každá dvojice zvlášť.',
    result: 'Brum dostane čelisti s pojistkou. Po poslední jízdě vystoupíme ve strojovně u brzdy.'
  },
  P04: {
    kind: 'brake', job: 'clamp', title: 'Brzda · dvě čelisti',
    brief: 'Každá čelist má vlastní ozubenou tyč. Na každé dopočítej, o kolik zubů ještě zajet ke kolu. Obě strany současně vyzkoušej zlatým kolíkem. Čtyři nastavení znamenají osm doplnění.',
    result: 'Při mezeře kolo prokluzuje, při přetažení se čelist zarazí. Po čtvrtém sevření pojistka zapadne. Při brzdové zkoušce liška objeví u průlezu modré otisky nožek.'
  },
  P05: {
    kind: 'rubble', job: 'nest', title: 'Těžba · zasypaná chodba',
    brief: 'Po střetu se sutníkem sleduj, co se pod kamením hýbe. Jeden nános vyžaduje tři až čtyři správné odpovědi podle rychlosti úderů. Nejprve odkop tři nánosy u nožky dělnice, potom tři u otvoru s modrými stopami.',
    result: 'Po třech odkopaných nánosech dělnice vysvobodí nožku. Další tři odkryjí cestu do výklenku se známým roháčem.'
  },
  P06: {
    kind: 'number_web', job: 'echo', title: 'R1 · První ozvěna',
    brief: 'V dolech za měchy uklidni netopýří královnu. Pythia přinese krystaly. V síti známé z prvního města sleduj ozvěny. Stejná šipka mění počet stejně i na jiné větvi. Doplň ozvěny tak, aby každá cesta do téhož místa dala totéž číslo.',
    result: 'Na desce se rozezní první čára k Zyxovu krystalu. Odraz od stěny otevře průchod k pecní hlídce.'
  },
  BX: {
    kind: 'number_web', job: 'colony', title: 'RB · Rituál dělnic',
    brief: 'Po střetu s královnou brouků se objeví Pythia. Jako v prvním městě propoj pavučinu. Odvoď změny mezi označenými místy a přenes pravidlo na zbylé větve. Rozsvítit se musí celá síť.',
    result: 'Dělnice se vydají přes výklenek a štolu k Brumovi. Odtud polezou dál ke zvonu. První měření krystalu čeká až v opuštěných dolech.'
  },
  'P00-zvon': {
    kind: 'balance', job: 'first', title: 'Broučí protizávaží',
    brief: 'Prázdná kabina je těžší než prázdný koš. Malý brouk přidá jeden dílek, velký dva. Nech do koše vlézt tolik brouků, aby se číslo nad košem shodovalo s číslem nad kabinou.',
    result: 'Každá přesná sestava vyváží prázdnou kabinu. Brouci si ji pro toto patro zapamatují. Zazvoň. Celá družina nastoupí, vrátka se zavřou a ztěžklá kabina sjede dolů. Lehčí koš s brouky vyjede nahoru.'
  }
};

// Stejný formát jako ve starší části knihy. Hodnoty zvoleného zadání přijíždějí až z taskFor().
export const puzzles = Object.fromEntries(Object.entries(jobs).map(([id, entry]) =>
  [id, [entry.title, entry.brief, entry.result]]
));
