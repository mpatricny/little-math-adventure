// Directed exchanges. Fox and beetles communicate through actions and sounds.
// Keep the speech distinct from the silent staging and the adult directions.
export const underground={
 K01:[
  ['start','h','Potřebujeme se dostat do nitra hory. Spadl tam krystal ze Zyxovy lodi. Nechovají se tu od té doby zvířata divně?','kovarna-krystal-v3'],
  ['start','k','I důlní brouci zdivočeli. Výtah stojí a chodby zavalilo kamení. Počkej, ten krumpáč má prasklou hlavici! Ještě nám zbyly dva kusy železa. Spravíme ho.','kovarna-stroje-v3'],
  ['forge','k','Uděláme novou hlavici. Klepni na raznici s broukem. Vzor se otočí doprava. Na druhé straně vyťukej chybějící tečky.','doly-raznice'],
  ['rada','k','Ať oba brouci míří stejně. Koukej, vlevo jsou dvě tečky. Vpravo už jedna je. Takže tam stačí jednou ťuknout.','kovarna-ukazka-v8'],
  ['finish','k','Hotovo! Než se vydáte za Brumem k výtahu, rozhlédněte se po městě. Zajděte do obchodu pod štítem. A z cechu můžete nakouknout do katakomb.','kovarna-mesto-v8']
 ],
 'K00-poukaz':[['start','h','Stejný brouk jako na našem žetonu. Tamhle nad štítem!']],
 K02:[
  ['start','r','Ten žeton ztratil poslední vozka. Čekal u ohně, ale náklad nepřijel.'],
  ['past','h','Proto tu na háčcích nevisí žádné objednávky?'],
  ['past','r','Po té ráně na nebi se všechna města odmlčela. Až na jedno. Poslali jsme jim poslední vůz s nářadím. Od té doby ani vzkaz.','obchod-vuz-v4'],
  ['past','r','Náš kamenný obr dřív pomáhal razit štoly. Pak se pomátl a začal je zasypávat. Ani jeden vůz už neprojede.','obchod-obr-v4'],
  ['offer','r','Za žeton ti vylepším výstroj. Nebo si tu můžeš nabít meč či štít.','k02.4']
 ],
 // The doorway and its lit catacomb sign speak for themselves.
 'K00-cech':[],K03:[],
 'K00-sachta':[
  ["start","h","Ten záblesk za kabinou! Takhle svítily krystaly v Zyxově lodi.","dvojice-k00-sachta-0"]
 ],
 K05:[
  ['start','v','Jsem Brum. Hlídám výtah. Ten kamenný obr nás dřív chránil. Teď nám rozbil brzdu! Kabinu drží jen tenhle řetěz.','k05.1-v5'],
  ['ask','h','Potřebujeme se dostat až na dno hory. Svezete nás?','brum-prosba-v4'],
  ['ask','v','Bez brzdy bychom se dole rozplácli jako placky! Ale když mi pomůžete s opravou, odvezu vás.','brum-spolu-v4'],
  ['guide','v','Po schodech. Na horním ochozu zatáhni za zvon. Zaklesnu řetěz a sejdu do strojovny.','brum-sejde']
 ],
 K06:[['start','k','Hrot z pece a slitina ze skladu. Přidrž je u kola.'],['finish','k','Zkus to ostří na puklé stěně!']],
 P00:[
  ["start","h","Zvoním, ale nic neslyším. Liško, kde to lanko končí?","p00.1"],
  ["guide","h","Liško, kam to běžíš? Aha! Nahoře na schodech svítí Brumova lucerna.","ochoz-lucerna-v4"]
 ],
 P01:[
  ["start","h","Pět kamenných prstů. Někdo sem ten balvan přitlačil schválně!","p01.1"],
  ["dig","h","To je lanko od zvonu! Balvan ho přimáčkl. Proto nás Brum neslyšel.","lanko-u-balvanu-v4"],
  ["mine","h","No jo, v té puklině se něco zelená! Jeden kousek, druhý… a ještě jeden.","dvojice-p01-2"]
 ],
 'P04-obhlidka':[
  ["start","h","Páni! Celá kabina visí pod tímhle kolem?","dvojice-p04-obhlidka-0"],
  ["show","v","Vidíš ty prázdné držáky? Do nich patří dvě čelisti brzdy. Ve schránce za lávkou máme náhradní.","brum-drzaky-v4"],
  ["basket","v","Sejděte po těchto schodech zpátky ke zvonu. Pak jděte podél kolejí. Za lávkou otevřete schránku a naložte čelisti na vozík.","brum-schody-v4"],
  ["broken","v","Taky vidíte tu prasklou kolej? Nejdřív potřebujeme čelisti. Od zvonu se k nim dostanete přes lávku.","brum-vidi-v4"],
  ["jaws","v","Výborně! Vozík s čelistmi dotlačte k mosazné trubce za lávkou. Tou mě zavolejte!","prevoz-brum-v6"],
  ["pins","v","Spojky už máte! Teď se vraťte přes lávku k vozíku a opravte kolej. Čekám tu na čelisti.","brum-spojky-v4"]
 ],
 'P00-zadani':[
  ["start","h","Tyhle koleje by nás mohly dovést až ke schránce.","dvojice-p00-zadani-0"]
 ],
 'P03-obhlidka':[
  ["start","h","Stůj, liško! Tady se rozjíždějí koleje. Haló? Brume, slyšíš mě?","prevoz-spoj-v6"],
  ["finish","v","Tady Brum. Na kolej dejte dvě spojky, z každé strany jednu. A v brzdě nám chybí pojistka. Posílám plánek!","p01.4"],
  ["finish","v","Vezměte rudu a plánek ke kovářce na terase. Vyková vám spojky a pojistku. Čelisti počkají ve vozíku.","brum-kovarna-navod-v4"]
 ],
 'P02-naklad':[
  ["start","h","Čelisti počkají ve vozíku. Ke kovářce vezmeme rudu a plánek.","preklad-navrat-v5"]
 ],
 'P01-naklad':[['start','h','Tudy jsme se prokopaly. Po kolejích dojdeme zpátky ke zvonu.','otisk-navrat']],
 'P02-spojky':[
  ["start","h","Prázdná truhla! Jsme skoro u vozíku.","dvojice-p02-spojky-0"]
 ],
 'P00-naklad':[
  ["start","h","Tady je zvon! A hned vedle schody zpátky do města.","dvojice-p00-naklad-0"]
 ],
 'K05-naklad':[['start','v','Kabina je zajištěná. Teď kovářce ukažte plánek.','brum-hlasi']],
 'K00-naklad':[['start','k','Sem s tou rudou! Už jsem roztopila pec.']],
 'K01-spojky':[['start','k','Vozík s čelistmi neprojede přes prasklou kolej. Vykováme dvě spojky. Jednu na každou stranu.','doly-ukol'],['pin','k','A třetí kus rudy? Z něj uděláme pojistku. Bez ní by se Brumova brzda zase rozevřela.','doly-ukol-cep'],['forge','k','Tady je plánek. Překlop raznici s broukem jako stránku v knížce.','doly-ukol-plan'],['finish','k','Dvě spojky na koleje. A tu malou pojistku neztrať. Patří do brzdy.','k01-spojky.2']],
 'K00-spojky':[
  ["start","h","Jé, zase to bliklo. Tam dole někde leží Zyxův krystal.","dvojice-k00-spojky-0"]
 ],
 'K05-spojky':[['start','v','Sejděte ke zvonu a jděte po kolejích. U vozíku přidělejte spojky z obou stran.']],
 'P00-spojky':[
  ["start","h","Pamatuješ? Po kolejích a pak přes naši lávku.","dvojice-p00-spojky-0"]
 ],
 'P01-zpet':[['start','h','Tady jsme vytěžily ty tři zelené kameny. Teď můžeme projít až k lávce.']],
 P02:[
  ["start","h","Za dírou je skříňka. Co když přesunu jen jednu kostku?","dvojice-p02-0"],
  ["finish","h","Dvě čelisti! Ty budou pasovat na Brumovo kolo!","doly-celisti"],
  ["bat","h","Koukej na tu bílou čárku na čele! Copak, hledáš maminku?","dvojice-p02-2"]
 ],
 P03:[
  ["start","h","Na zlomenou kolej patří obě spojky. Pojistku naložím k čelistem pro Bruma.","doly-kolej"],
  ["fit","h","Spojky drží! Dole přehodím výhybku a vyvezu čelisti k Brumovi.","prevoz-paka-v6"],
  ["flash","h","Vidíš to, liško? Ruda se zableskla a výhybka se přehodila sama!","prevoz-ruda-v6"],
  ["again","l","Zase! Ty koleje si dělají, co chtějí!","prevoz-liska-v6"]
 ],
 P04:[
  ["start","h","Sedí tam přesně. Tak schválně, jestli to kolo zastavíme.","dvojice-p04-0"],
  ["fit","v","Obě čelisti musí dosednout na kolo. Podívej, kolik zoubků chybí vlevo. A kolik vpravo?","p04.2-nova"],
  ["pin","v","Teď zasuň zlatou pojistku. Zkusím, jestli brzda drží.","p04.3-nova"],
  ["finish","v","Brzda drží! A teď potřebujeme důlní brouky. Vidíš modré stopy? Vedou do vedlejší štoly.","brum-stopy-v4"]
 ],
 P05:[
  ["start","h","Tady je jedna dělnice! Má pod kamenem nožku. Opatrně ji vyprostíme.","stopa-modra"],
  ["finish","h","Podívej, brouci lezou pořád dokola. Co jim to ta hora našeptává?","p05.2"],
  ["fight","h","Liško, pozor! Ten křemenný sutník nás k dělnici nepustí!","ochrance-v5"]
 ],
 P06:[
  ["start","h","Náš malý kamarád! A ta veliká ho přes to dunění vůbec neslyší.","dvojice-p06-0"],
  ["calm","h","Už se našli. Slyšíš, jak se jim každý hlásek vrátí dvakrát?","dvojice-p06-1"],
  ["echo","h","Liško, ty jsi mi vytáhla mapu? Ona se při každém pípnutí rozzáří!","dvojice-p06-2"],
  ["guide","h","Jedna čára mizí hluboko v hoře. A za touhle skálou to… šustí?","dvojice-p06-3"]
 ],
 PX:[
  ['start','h','Ten roh znám! Náš brouk od žíly nám ukazuje cestu do hnízda.'],
  ['start','h','Trochu se bojím, co nás v tom hnízdě čeká.','hnizdo-prichod-v6']
 ],
 BX:[
  ["start","h","Slyšíš to? Královna ťuká, ale žádný brouk jí neodpovídá. Musíme jí pomoct!","hnizdo-tukani-v6"],
  ["start","l","Ta je ale veliká… Myslíš, že kouše?","hnizdo-liska-v6"],
  ["ritual","y","Slyšíte to dunění? Přehlušilo hlas královny. Propojte světla na pavučině. Dělnice ji pak zase uslyší.","pythia-brouci-v4"],
  ["signal","y","Díky broukům už znám směr! Krystal ze Zyxovy lodi září hluboko pod doly. Cestu k němu ještě nevidím.","pythia-stopakrystalu-v7"],
  ["finish","h","Ťuk, ťuk. Už zase všechny stejně! A to znamení… to má přece Brum na koši.","dvojice-bx-2"]
 ],
 'PX-zpet':[['start','h','Podívej, už lezou za námi. Dovedeme je do strojovny.','brouci-za-nami']],
 'P06-expres':[
  ["start","h","Pššt. Už všichni spí.","dvojice-p06-expres-0"]
 ],
 'P05-zpet':[['start','h','Už se netočí v kruhu. Podívej! Všechny lezou po stropě k Brumovi!','stopy-zpet']],
 'P04-zapojeni':[['start','v','Sláva! Brouci se vracejí! Pojďte za mnou dolů ke zvonu. Něco vám ukážu.','brouci-se-vraci-v4']],
 'P00-zvon':[['beetles','v','Koukejte, jak lezou do koše. My pojedeme v kabině a oni nás budou vyvažovat. Po vystoupení zase vyšplhají po stěně zpátky.','brum-jak-to-jezdi-v4'],['start','v','Každá zastávka potřebuje jinou zátěž. Stačí ji broukům ukázat jednou.','p06-expres.1'],['finish','v','Všichni dovnitř! Vy pojedete dolů a koš s brouky nahoru.','doly-jizda']],
 M00:[['start','h','Všude sucho. A to kolo se ani nehne.','doly-sucho']],
 M01:[['start','h','Nejdřív musíme odstranit ten zával. Támhle mezi kameny něco kouká!','doly-kameny'],['finish','h','Nekousej to, liško! To je kroužek z pumpy. A ten měděný pás patří k měchům.','m01.1']],
 M02:[['start','h','Podívej, ten kulatý otvor v čerpadle. Zkusím tam dát kroužek.','doly-pumpa'],['fit','h','Kroužek těsní. Pustíme vodu?','m02.1'],['finish','h','Teče až na terasu! A v jímce zůstala hornická lampa.','m02.2']],
 M03:[
  ["start","h","Měchy jsou roztržené. Co kdybych je stáhla tím měděným pásem?","doly-pas"],
  ["fit","h","Měchy už dýchají. Teď ručně přehodím výhybku.","m03.1"],
  ["past","h","Posviť za ten vůz. Jedna bedna, druhá, třetí… všechny tu zůstaly!","m03.2"],
  ["past","h","Tak proto se přestalo objednávat. Z města vypravili tolik vozů… a ani jeden nedojel!","dvojice-m03-2"]
 ],
 MX:[['start','h','Pod bednou je zámek. Co v něm asi vozili?'],['finish','h','To je ale tvrdá slitina! Co kdybychom ji ukázaly kovářce?','doly-slitina']],
 'M03-zpet':[['start','h','Teď ještě hrot. U pece už je slyšet kladivo.']],
 M04:[['start','h','Stůj, liško! Vidíš tu dlaň? Úplně stejný otisk byl na kameni u trati!','doly-pazour'],['finish','h','Podívej, zase nám podává odlitek!']],
 M05:[['start','h','Hvězda! Když tu raznici překlopím, kde se otiskne?','doly-hvezda'],['past','h','Podívej! Tou obrovskou rukou držel střechu, aby na nikoho nespadla.','doly-strecha'],['past','h','Pak přišel ten záblesk. A stejná ruka rozbila stroj!','doly-zvrat'],['finish','h','Hrot se povedl! Tímhle už něco rozštípneme.','doly-hrot']],
 MA:[['start','h','Podívej, ta druhá trubka vede až k domům! Co když do ní pustím páru?','doly-para'],['finish','h','Už vidím oheň! Zatím jen v jedněch kamnech.','doly-kamna']],
 M06:[['start','h','Tady je všechno zapečené. Vyzkoušíme náš nový hrot!','doly-nanos'],['fit','h','Ta hranatá osa! Na tu by pasovalo Brumovo kolo.','doly-osa'],['finish','h','Už to hřeje! Kolo si vezmu zpátky. A to kladivo má stejný znak jako naše mapa!','doly-kladivo']],
 'M00-teplo':[['start','h','Liško, podívej! Teče voda, kamna hřejí. A už se sem vracejí horníci!','doly-navrat']],
 'K05-slitina':[['start','v','Kovářka na tebe čeká za kovadlinou.']],
 'K00-slitina':[['start','h','Slyšíš? Kapky vody a praskání uhlíků.']],
 'K01-slitina':[['start','k','Kolo už běží. Máš slitinu i hrot?']],
 'K01-zpatky':[['start','k','Až narazíš na tvrdý kámen, vzpomeň si na mě.']],
 'K00-zpatky':[['start','h','Výtah je tu dřív než my!']],
 'K05-niz':[['start','v','Příští zastávka, spodní ochoz. Vezmi si lampu.']],
 N00:[
  ["start","h","Tady už to pěkně hřeje. Ale v oknech je pořád tma.","dvojice-n00-0"],
  ["guide","h","Počkej, ještě jednou tam posviť ocáskem… Ten černý proužek vede až do zdi!","dvojice-n00-1"]
 ],
 N01:[['start','h','Sem pasuje kladivo předků. Za stěnou je obrázek!'],['finish','h','Kolo, voda a oheň. Město fungovalo dávno předtím, než sem spadl náš krystal.']],
 N02:[['start','h','Liška si sedla k hvězdě. Odtamtud je plánek vzhůru nohama!'],['finish','h','Pod schodem jsou svěrky. Vezmu je s sebou.']],
 N03:[
  ["start","h","Sem by pasovala čočka. A za sloupem jsou schody!","dvojice-n03-0"]
 ],
 NX:[['start','h','Na tom štítu jsou škrábance. A v nich kousíčky kamene! Zkusím, jak mi padne.','doly-stit']],
 'N03-zpet':[['start','h','Svěrky mám. A miska je celá.']],
 N04:[
  ["start","h","Svěrky drží! Hm… to sklo bliká nějak divně.","dvojice-n04-0"],
  ["finish","h","Jsou to dva různé rytmy! Ten rychlejší jde zdola.","n04.2"]
 ],
 N05:[
  ["start","h","Za kamením něco svítí. To sklo si pamatuje, co se stalo!","n05.1"],
  ["past","z","To je moje loď. Při pádu se uvolnil poslední krystal. Jeho záblesky se šíří žílami v hoře.","n05.2"],
  ["past","h","Výhybky, brouci, strážci… všichni se spletli, když to takhle bliklo!","dvojice-n05-2"],
  ["finish","z","Je mi to líto. Pomůžu vám ten signál zastavit.","n05.4"]
 ],
 N06:[
  ["signal","z","Pošlu ti z lodi můj pomalý signál. Podle něj poznáš správný rytmus.","zyx-puls"],
  ["start","h","Už ho vidím. Ten pomalý je od Zyxe. Co se stane, když ten druhý zakryju?","dvojice-n06-1"],
  ["finish","h","Okna svítí! Druhá ozvěna ukazuje až za veliká vrata.","n06.2"]
 ],
 'N00-svetlo':[
  ["start","h","Kolo, kladivo a čočka. Liško, vidíš ty zářící důlky?","dvojice-n00-svetlo-0"]
 ],
 G00:[['start','a','Co nás vozilo? Co nám dávalo teplo? Co nám svítilo?'],['finish','h','Něco leží pod prahem. Liško, zatáhni!']]
};
export const below={
 D00:[['start','h','Ulomená část mapy! Tohle je okraj, který nám chyběl.']],
 D01:[['start','a','Naše schody se uměly hýbat. Tři nástroje, čtyři spoje.']],
 D02:[['start','h','Pásovec vyhrabal kotvy. Vždycky dvě proti sobě.']],
 D03:[['start','h','Svěrky udrží rám. Jenže polovina mostu se odráží ve skle. Které kameny už tu stojí?']],
 D04:[['start','h','Za kolejí je stejná osa jako v dolech. Dovezeme k ní Brumovo kolo?','doly-prevoz'],['finish','h','Kabina přijela! Kolo si vezmu zpátky. Dál už musíme pěšky.','doly-posledni']],
 D05:[['start','h','Koleje skončily. Slyším kapky. Za kamením musí být voda!']],
 D06:[
  ["start","h","Když jedna houba blikne, druhá jí odpoví. Zkusím to chytit do čočky.","dvojice-d06-0"],
  ["finish","h","Tři stopy se potkaly na jednom místě. Teď už víme, kde je!","d06.2"]
 ],
 DX:[['start','h','To je ale zvláštní ulita. Přesně mi padne do ruky.']],
 'D06-zpet':[['start','h','Světlo na mapě nás dovede dál.']],
 D07:[['start','h','Plošina je připravená na cestu zpět. Co to před námi dýchá?']],
 D08:[['start','z','Strážce celou dobu chrání něco v dlani. To je náš krystal!'],['battle','h','Pokaždé, když zablýskne, strážce se ožene. Liško, drž se u mě!'],['finish','z','Už je klid. Vezmi krystal a poslouchej, jestli se město nezastaví.']],
 'D07-zpet':[['start','h','Pořád slyším výtah. Jedeme domů!']],
 'D04-zpet':[['start','h','Kabina už čeká. Naskoč, liško!','doly-naskoc']],
 'K05-domu':[['start','v','Stroje běží i bez krystalu. Zkus zazvonit!']],
 'K00-domu':[['start','y','Podívej na tu bednu se zlatým broukem! Konečně jede k jezeru.'],['finish','h','A okna svítí. Dokázali jste to!']],
 'F01-domu':[['start','p','Vyřiď dole, že Kamenohrad zase dodává nářadí!']],
 'T02-domu':[['start','h','Támhle mezi stromy jede náš vůz! Kdo bude u jezera první?']],
 'F03-domu':[['start','h','Tentokrát rovnou dolů, liško. Na molu nás čekají!']],
 'T01-domu':[['start','h','Od první čárky na mapě až na dno hory. To byla cesta!']],
 'R01-domu':[['start','f','Bedna dorazila. A zpátky vezu první novou objednávku!']],
 'S00-domu':[['start','z','Vidím tě! Už mám na lodi všechno připravené.']],
 Z00:[['start','z','Třetí místo je tvoje. Zasadíš krystal?'],['finish','z','Podívej. Všechny tři svítí. Zase můžu domů. Děkuju.']]
};
