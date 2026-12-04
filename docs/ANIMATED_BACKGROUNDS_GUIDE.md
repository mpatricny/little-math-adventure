# Živé pozadí ze statického obrázku

Návod, jak z jednoho namalovaného obrázku udělat pozadí, které se hýbe: kývají se rostliny,
přelévá se světlo, stoupají bublinky, padá listí nebo se kouří z komína.

Vychází ze čtyř implementovaných scén v Little Math Adventure: podvodního Srdce jezera (`sp_lake_heart`),
místa havárie na kraji lesa (`CrashSiteScene`), zatopené zvonice (`sp_bell_hub`) a městečka Silverpond
(`SilverpondTownMockScene`). Postup je napsaný pro jakoukoli scénu – les, město, jeskyni i interiér.
Poznatky ze zvonice a Silverpondu doplněny 3. prosince 2026; podrobnosti a omezení v kapitole 15.

V textu je vždy řečeno, co je **hotové a ověřené** a co je **návrh**, který zatím nikdo nepostavil.
Hodnoty u návrhů jsou odhady k ladění, ne změřená čísla.

## 1. Shrnutí

- Do hry jdou statické podklady, případně malé masky a oddělené objekty. Pohyb se počítá za běhu:
  jeden shader přes celé pozadí, částice a podle scény samostatný pohyblivý objekt, například kolo.
- Srdce jezera takhle nestojí žádné stahování navíc. Obraz (194 kB WebP) ve hře už byl, přibylo
  asi 13 kB kódu a dat (zdrojové soubory po gzipu).
- Předrenderovaná smyčka (GIF, animované WebP, video) má smysl jen mimo hru: web, náhled, prezentace.
  Stejné pozadí jako GIF má 9,2 MB a 256 barev.
- Obraz má být čistý podklad. Než začneš cokoli měřit, nech z něj odstranit všechny drobné věci,
  které se mají hýbat (bublinky, jiskry, třpyt, svatozáře). Doplní je program. Podrobně v kapitole 5.
- U další scény nezačínej GIFem ani měřením rostlin. Začni tím, co nepotřebuje skoro žádné měření
  (částice, záře, světlo), a pohyb rostlin přidej až nakonec. Podrobně v kapitole 8.
- Pohyb má být klidný, ale při běžné velikosti obrazu zřetelný. Příliš slabý shader je technicky
  aktivní, ale scéna stále působí nehybně. V souboji sílu sniž, aby nerušila příklad.
- Druhá scéna (místo havárie, kapitola 7) postup ověřila na souši a tři věci v návodu opravila:
  koruna proti obloze je snadný případ, namalované světlo jde ztlumit a namalovaný kouř jde rozhýbat na místě.
- Zvonice ověřila přesné masky proudů a nutnost odstranit pevné světelné pruhy. Silverpond přidal
  maskovanou hladinu, vodopády a oheň, kolo v perspektivě a kontrolu pauzy bez skoku.

## 2. Dvě cesty a kdy kterou

| | Efekty za běhu | Předrenderovaná smyčka |
|---|---|---|
| Co se stahuje | statické podklady; podle scény i maska nebo sprite | 1,4–9 MB na scénu |
| Kvalita | plné barvy, 60 fps | GIF 256 barev, 12,5 fps |
| Opakování | není vidět (nesoudělné periody) | smyčka 5,76 s pořád dokola |
| Úprava vzhledu | změna čísla v JSON, hned vidět | nový render (asi 40 s) a nový soubor |
| Phaser | nativně | GIF ani animované WebP nepřehraje, jen video |
| Slabé zařízení | shader se vypne, zůstane obraz | dekódování videa běží pořád |
| Kde to běží | jen ve hře | kdekoli (web, e-mail, prezentace) |

**Doporučení:** ve hře vždy efekty za běhu. Smyčku renderuj jen tehdy, když ji potřebuješ ukázat
mimo hru. Postup pro GIF je v příloze A.

## 3. Hlavní princip: pohyb je funkce fáze

Nic se nesimuluje krok za krokem. Každý pohyb je přímo funkce času, takže se dá spočítat pro
libovolný okamžik, nezávisí na snímkové frekvenci a nikdy se „nerozjede".

Stačí tři konstrukce:

1. **Rotující dvojice šumových polí** – `pole(t) = A·cos φ + B·sin φ`, kde `A` a `B` jsou dvě nezávislá
   hladká šumová pole a `φ` je fáze. Vzor se plynule přelévá a po jedné otáčce je přesně tam, kde začal.
   Použito pro světelné skvrny a paprsky.
2. **Životní cyklus částice** – `u = (t / perioda + náhodná_fáze) mod 1`. Částice má na začátku
   i na konci života průhlednost 0, takže skok z konce na začátek není vidět.
   Použito pro bublinky a částečky; stejně se udělá listí, kouř nebo jiskry.
3. **Posun o celý počet vlnových délek** – `sin(2π·(y/λ − k·t/T))` s celým `k`.
   Použito pro světlo stékající štěrbinou; stejně se udělá déšť nebo tekoucí voda.

Rozdíl mezi smyčkou a hrou:

- **Smyčka (GIF):** všechno musí mít celočíselný počet otáček za smyčku, jinak je vidět šev.
- **Hra:** žádný šev není, takže každý efekt dostane vlastní, navzájem nesoudělnou periodu
  (5,76 s, 3,1 s, 6,7 s, 3,7 s, 7,9 s, 4,3 s, 6,4 s). Scéna se pak viditelně neopakuje.

Fáze se zabaluje v JavaScriptu: `φ = 2π · ((t / perioda) mod 1)`. Shader dostává jen úhly 0–2π,
takže přesnost neklesá, ani když scéna zůstane otevřená hodinu.

`t` musí být **aktivní čas scény**, nikoli čas od otevření stránky. V `UPDATE` přičítej omezené
`delta` (zde nejvýš 250 ms), při pauze a skryté záložce nepřičítej nic. Shader, částice a kolo
tak po návratu navážou na stejnou fázi. Absolutní čas herní smyčky používej pro měření výkonu.

## 4. Stavebnice efektů

Každá scéna se skládá ze stejných bloků. Liší se jen tím, které použiješ a s jakými čísly.

| Blok | Co dělá | Co musíš o scéně vědět | Cena na GPU | Stav |
|---|---|---|---|---|
| Částice | bublinky, prach, listí, kouř, světlušky | odkud vycházejí | žádná (obyčejné obrázky) | hotovo: bublinky, částečky |
| Záře | pulzující světlo lampy, okna, krystalu | střed, poloměr, barva | zanedbatelná | hotovo, nejvýš 2 |
| Světelné skvrny | pomalé přelévání světla a stínu | nic | 2 čtení textury | hotovo |
| Paprsky | svazky světla od slunce | bod, odkud světlo jde | 2 čtení textury | hotovo |
| Pohyb rostlin | ohýbá obraz v místech rostlin | obdélník kolem každé rostliny | 2 čtení textury | hotovo |
| Tekoucí světlo | vlny jasu v úzkém pruhu | osa a šířka pruhu | pár sinů | hotovo (štěrbina) |
| Světlo na povrchu | kaustiky na dně | horizont a okraj plochy | nejdražší blok | hotovo (jen dno) |
| Pás | kouř, lano nebo liána se vlní podél namalované čáry | lomená čára a šířka | nic navíc (jde do mapy pohybu) | hotovo (kouř) |
| Vítr v trávě | vlny jasu a jemné chvění běží přes louku | obdélník louky, směr větru | pár sinů | hotovo |
| Dýchání světla | ztlumí a zesílí světlo, které je už namalované | střed a poloměr | zanedbatelná | hotovo (lampa lodi) |
| Plující mraky | namalované mraky jedou pomalu do strany za stromy | kde je obloha a barva mraků | 4 čtení textury, jen na obloze | hotovo |
| Hladina, vodopády, oheň | maskovaný lom obrazu a postupující jas | přesné hranice ploch, horizont vody | 1 čtení RGB masky a sinusovky | hotovo: Silverpond |
| Otáčející se objekt | kruhový sprite rotuje v perspektivní rovině | podklad bez objektu, rovina a překrytí | další sprite a maska | hotovo: vodní kolo |

Podvodní paprsky, kaustiky, proudy a bubliny běží v podvodním modulu. Pásy, vítr v trávě, dýchání
světla, mraky a nově povrchy Silverpondu běží v obecném modulu (kapitoly 7 a 15).
Částice mají v obecném modulu čtyři druhy: kouř, záblesky, listí a pyl.

Původní shader Srdce jezera čte texturu šestkrát na pixel; nové varianty s maskami a čistými podklady
mají další čtení. Pořadí skládání: pohyb rostlin (nahrazení) → skvrny
a tekoucí světlo (násobení) → kaustiky (násobení, jen na dně) → paprsky (screen) → záře (přičtení).
Částice se kreslí nad tím jako samostatné objekty.

### Co se hodí kam

Pod vodou, kraj lesa a městečko u jezera jsou implementované (kapitoly 6, 7 a 15).
Jeskyně, interiér a neuvedené varianty efektů jsou návrh, odkud začít.

| Prostředí | Částice | Záře | Světlo | Pohyb | Povrch |
|---|---|---|---|---|---|
| Pod vodou | bublinky, sediment | oltář, průchod | paprsky shora, skvrny 7 %, modrá | řasy 1,2–3,2 px | kaustiky na dně |
| Les | padající listí, pyl, kouř; v noci světlušky | lampy, houby, krystaly | skvrny 3–4 % jen na zeleni a zemi; paprsky korunami v teplé barvě (návrh) | celé stromy, keře, kapradí, tráva 1–2,2 px; vítr v trávě | hladina tůně (návrh) |
| Město | kouř z komínů, prach, ptáci | okna a lucerny, mihotání | stíny mraků: pomalý posun jedním směrem | vlajky, prádlo, koruny stromů, vývěsní štíty | voda v kašně |
| Jeskyně, interiér | prach ve světle, kapky, jiskry | pochodně a oheň: rychlejší nepravidelný pulz | úzký svazek z okna nebo průduchu | pavučiny, závěsy | lesk krystalů |

### Pohyb rostlin

Rostliny jsou „zapečené" v obraze. Nevyřezávají se; posouvá se místo, odkud se obraz čte.

- Původní maska je superelipsa s exponentem 3 a přesahem 12–14 px. U vysoké úzké rostliny však
  samotný přesah nestačí: maska může pořád silně tlumit špičku. Zvonice a Silverpond používají
  plnou sílu uvnitř obdélníku a měkký okraj až **vně** hranic rostliny. V obecném profilu ji zapíná
  `sway.feather`; starší profil bez této volby zachovává původní vzhled.
- Výchylka roste s výškou nad kořenem: `síla · maska · výška^1,25`. Kořen stojí.
- Pohyb = `0,55·sin(φ + fáze − zpoždění) + 0,45·sin(φ₂ + …)`. Zpoždění roste ke špičce (`1,4·výška`),
  takže rostlinou běží vlna. K tomu malý svislý pohyb (18 % vodorovného).
- Fáze závisí na vodorovné poloze (`2π·0,9·x/šířka`) plus malá náhoda. Scénou tak prochází jeden společný proud.
- Síla 1,2–3,2 px podle velikosti rostliny (popředí víc), celkový násobič 1,25, strop 3,6 px.

**Kdy to funguje a kdy ne.** Posouvá se všechno uvnitř masky, i to, co je za rostlinou.
Vadí to jen tehdy, když je za ní něco s vlastní kresbou, co má stát:

- **Jednolité pozadí je snadný případ.** Koruna stromu proti čisté obloze se hýbe bez jakékoli vady,
  protože posunutá obloha vypadá stejně jako neposunutá. Ověřeno na snímcích z místa havárie. (Dřívější verze
  návodu tu tvrdila opak.)
- **Problém je cizí detail uvnitř masky:** okraj mraku, kmen jiného stromu, loď, architektura.
  Ten se pak vlní s rostlinou. Obdélník proto veď tak, aby takové věci ležely mimo něj nebo jen
  v jeho měkkém okraji, kde je výchylka pod čtvrt pixelu.
- Do 3–4 px při rozlišení 720p stačí ohýbat obraz. Větší pohyb (strom v bouři, prapor přes půl
  obrazovky) chce samostatnou vrstvu s průhledným pozadím.
- Cokoli, co odkrývá to, co je za tím (jdoucí postava, otevírané dveře), jedním obrazem nejde.
  Výjimkou jsou mraky na jednolité obloze, viz Plující mraky níže.

Celý strom s tenkým kmenem jde dát do jednoho obdélníku od paty po vrchol: výchylka roste s výškou,
takže se kmen ohýbá od země a keře u paty se skoro nepohnou.

### Pás: kouř, lano, liána

Obdélník se nehodí na nic šikmého a dlouhého. Sloupec kouře se proto popisuje lomenou čarou od zdroje
ke konci a šířkou na začátku a na konci. Výchylka je u zdroje nulová a v první třetině naroste; fáze
se podél čáry zpožďuje (5–7 radiánů na celou délku), takže po kouři běží vlna směrem vzhůru.
Po stejné čáře pak putují i částice kouře.

### Vítr v trávě

Přes louku běží tři sinusovky s nesoudělnou vlnovou délkou a periodou. Mění jas (asi ±5 %) a ohýbají
obraz o zhruba pixel; kde vlna právě prochází, přidá se jemné chvění. Vlnoplochy jsou šikmé, aby to
nevypadalo jako pruhy. Stačí zadat obdélník louky s měkkou horní hranou a směr větru.

**Směr větru musí být v celé scéně jeden.** Na místě havárie se kouř naklání doleva, takže doleva
běží i vlny v trávě, doleva letí listí a pyl a doleva plují mraky.

### Plující mraky

Mraky jdou rozhýbat z jednoho obrazu, bez oddělené vrstvy oblohy. Shader oblohu pozná podle barvy:

1. Při startu se z obrazu spočítá **obloha bez mraků**: z každého řádku se vezme nejmodřejší část
   a pod mraky i za stromy se dopočítá z okolí. Uloží se jako malá textura 320×180.
2. Pixel patří k obloze, když jeho barva leží mezi čistou oblohou svého řádku a nejsvětlejší barvou
   mraku. Kde přesně na té úsečce leží, říká, kolik je v něm mraku. Listí, kmeny ani kouř na ní neleží,
   takže zůstanou vpředu, s obrysem přesným na pixel.
3. Na každém pixelu oblohy se **odečte mrak, který tam byl namalovaný, a přičte ten, který tam
   mezitím doplul**: čte se stejný obraz o kus vedle. Při nulovém posunu vyjde přesně původní obraz.
4. Posun se zabaluje na šířku obrazu, takže mrak, který zmizí vlevo, se vrátí zprava.

Mrak, který byl napůl schovaný za stromem, má na té straně jen obrys stromu. Druhá malá textura
proto říká, jak daleko je od každého místa oblohy něco v popředí, a mrak se tam plynule vytratí.
Když pak doplave na volnou oblohu, má měkký okraj místo výkusu ve tvaru koruny.

Kdy to stačí a kdy ne:

- **Stačí,** když je obloha barevně jednolitá a mraky se od všeho v popředí liší barvou. Na místě
  havárie jsou obrysy smazaných mraků vidět až při silně zvýšeném kontrastu snímku.
- **Nestačí** pro mraky před barevně podobným pozadím (bílý mrak za bílou zdí), pro západ slunce
  s výrazným přechodem do stran a tam, kde má obloha jet nekonečně nebo s paralaxou několika vrstev.
  Pak je potřeba oblohu a popředí vygenerovat jako dvě vrstvy: oblohu širší než obrazovku
  a navazující na sebe, popředí s průhledností. Výsledek je čistší, ale stojí dva nové obrázky
  místo jednoho.
- Rychlost drž do několika pixelů za sekundu (místo havárie 4 px/s). Mraky mají plout, ne letět.
- Posun se počítá od otevření scény, takže scéna vždy začíná kompozicí, kterou namaloval autor.

### Světelné skvrny

Šumová textura se čte ve dvou měřítkách (jemné a hrubé) a každé měřítko má vlastní rotující dvojici
polí (periody 7,9 s a 4,3 s). Výsledek násobí jas: `barva · (1 + 0,07 · pole)`. Je to energeticky
neutrální – něco zesvětlá, něco ztmavne. Nepotřebuje o scéně vědět nic, proto je to nejlevnější
způsob, jak obraz oživit.

Ve světlé denní scéně nastav sílu zhruba poloviční (místo havárie má 3,5 %). Stejné procento je
na světlých pixelech vidět víc a jas se u bílé ořezává.

Na souši skvrny nesmějí padat na oblohu. Stačí k tomu obdélník oblasti a **barevná brána** přímo
v shaderu: `smoothstep(od, do, dot(barva, osa))`. Pro modrou oblohu a zelenou krajinu funguje osa
„zelená minus modrá". Je přesná na pixel a nestojí žádnou texturu ani měření.

Pro stíny mraků ve městě nebo pro stíny listí se hodí spíš posun jedním směrem než přelévání na místě.
To je konstrukce 3: posouvat souřadnice šumu. Šumová pole se už teď generují tak, že na sebe na okrajích
navazují. Textura ale musí mít rozměr v mocninách dvou (například 128×64), jinak ji WebGL 1 nedovolí opakovat.

### Paprsky

Pro každý pixel se spočítá úhel `θ` od virtuálního světla. Jas paprsku je 1D šum v `θ`
(směs širokých pruhů ~0,034 rad a tenkých ~0,011 rad), jeden pás stojí a dvě dvojice rotují
(6,7 s a 3,7 s), takže se paprsky rozsvěcují a hasnou. Pak zostření (`smoothstep(0,15; 1,9)` a mocnina 1,3)
a obálka `exp(−(θ/rozptyl)²)`, která drží paprsky u středu; směrem dolů slábnou.

Světlo může ležet mimo obraz. V Srdci jezera je v bodě `(609, −376)`, tedy nad horním okrajem.
Najdeš ho tak, že namalované paprsky nebo hrany stínů prodloužíš, až se protnou.

**Změna jasu není pohyb paprsku.** Ostrý namalovaný pruh zůstane na místě, i když přes něj běží
šum nebo se mění jeho jas. U zvonice bylo potřeba pruhy odstranit z čisté vrstvy vody a nahradit
samostatnými svazky, kterým se mění poloha, sklon i šířka. Maska chrání střechy a zdivo.
Výsledná revize byla přijata s výhradou k přirozenosti paprsků; není to univerzální hotový recept.

### Světlo na povrchu (kaustiky)

Známý vzorec „tileable water caustic" (5 iterací) se dvěma úpravami:

- souřadnice jdou přes perspektivu plochy: `hloubka = 248/(y − horizont)`, vzor se k horizontu zhušťuje,
- jedna iterace udělá za periodu celou otáčku, ostatní se jen kývají. Původní nastavení měnilo vzor
  moc rychle.

Síla se násobí maskou plochy a jasem podkladu, takže ve stínu kaustiky skoro nejsou. Blok se počítá
jen pod horní hranou dna, zbytek obrazu za něj neplatí.

### Tekoucí světlo

Tři sinusovky s různou vlnovou délkou (95, 47 a 160 px) tečou dolů úzkým pruhem. Pruh je popsaný osou
(horní a dolní bod) a šířkou nahoře a dole. Pro širší vodopád samotná změna jasu nestačí:
Silverpond přidává lom kresby, různou fázi napříč proudem a přesnou masku. Pravidelné vodorovné
pruhy jinak vypadají jako světelný žebřík, ne jako tekoucí voda (kapitola 15).

### Záře

Gaussovská skvrna přičtená k obrazu, volitelně s jasnějším jádrem. Jas pulzuje jako
`0,5 + 0,32·sin(k₁φ + a₁) + 0,18·sin(k₂φ + a₂)`; dvě frekvence dělají pulz méně mechanický.
Pro oheň a pochodně zvol vyšší `k`, pro krystaly nižší.

### Částice

Každá částice je obyčejný obrázek, kterému se každý snímek nastaví poloha, velikost a průhlednost
podle životního cyklu.

- **Bublinka:** `y = y₀ − dráha·(0,2u² + 0,8u)`, vlnění do stran, které sílí, mírný růst.
  Objeví se během prvních 6 % života, mizí od 72 %. Poloměr 0,8–5,8 px.
- **Částečka:** měkká tečka, pomalý posun, mrkání, přičítací míchání. Je jasnější tam, kam dopadají paprsky.

Textury částic se malují do canvasu při startu (bublinka 64×64 ve dvou variantách, částečka 24×24),
takže se nic nestahuje. Malé bublinky mají vlastní variantu s tlustším okrajem; jinak by při zmenšení
na 1–2 px zmizely.

Stejný životní cyklus už používá listí, kouř, záblesky a pyl v obecném modulu. List padá dolů,
vlní se a otáčí; kouř stoupá, roste a bledne. Další možné varianty jsou stoupající jiskra a světluška.
Liší se textura, dráha a několik parametrů.

## 5. Čistý podklad: z obrazu odstraň, co se má hýbat

Efekty za běhu umějí do obrazu jen přidávat a posouvat. Namalovanou bublinku nesmažou. Když v obraze
zůstane, visí nehybně mezi těmi, které stoupají, a oko si jí všimne právě proto, že se jako jediná nehýbe.

Proto obraz nejdřív zmapuj a pak ho nech přegenerovat (nebo vyretušuj) tak, aby z něj zmizely všechny
drobné věci, které se ve skutečnosti pohybují. Ty pak doplní program.

**Pravidlo:** odstraň samostatné předměty a částice, které se mají přemisťovat. Souvislou kresbu vody,
plamene nebo kouře lze ponechat jako materiál pro maskovanou deformaci, pokud neobsahuje nápadné
pevné okraje, které má animace přesunout. Velký otáčející se objekt potřebuje samostatnou vrstvu.

### Co odstranit a co nechat

| Co je na obraze | Co s tím | Proč |
|---|---|---|
| bublinky, prach, pyl, sníh, kapky, listí ve vzduchu, jiskry, světlušky, hmyz, ptáci na obloze | odstranit úplně | doplní se jako částice |
| třpyt, hvězdičky, odlesky objektivu, záblesky na krystalech | odstranit | doplní se jako mrkající částice nebo záře |
| kouř, pára, cáry mlhy | odstranit; souvislý sloupec kouře smí zůstat | doplní se jako částice; sloupec jde rozhýbat jako pás |
| šplíchance a kruhy na hladině | odstranit | hladinu oživí shader |
| svatozář kolem lampy, okna, krystalu, ohně | odstranit nebo ztlumit; samotný předmět nechat | záře se jen přičítá, viz níže |
| ostré, zřetelné paprsky světla | odstranit z pohyblivé vrstvy; celkové osvětlení nechat | přidané světlo neposune jejich pevné hrany |
| voda a plamen jako souvislá kresba | ponechat v přesné masce, pokud stačí malá deformace | lom kresby a pohyb jasu oživí povrch bez pohybu okolní architektury |
| vodní kolo a jiné rotující objekty | odstranit z podkladu a vytvořit samostatný sprite | při otáčení odkrývají místa za původní siluetou |
| rostliny, vlajky, prádlo | nechat | ohýbají se přímo v obraze |
| mraky na jednolité obloze | nechat | shader je odlepí podle barvy a posouvá |
| celkové světlo, stíny a všechno velké a pevné | nechat | dělá náladu scény |

**Světlo je zvláštní případ.** Namalované světlo program neodstraní, ale umí ho „dýchat": násobí jas
pod ním, takže ho o pětinu ztlumí a zase zesílí (blok Dýchání světla, ověřeno na lampě lodi).
Zhasnout ho tak nejde – ztlumená lampa je pořád vidět. Když svatozář z obrazu sundáš, zvládne program
celý rozsah včetně zhasnutí. Lampa se pak může rozsvítit třeba až po vyřešení hádanky.

### Postup

1. **Zmapuj.** Projdi obraz po kvadrantech ve zvětšení (stejná mřížka jako u měření) a sepiš všechno,
   co má zmizet, i s polohou.
2. **Polohy si nech.** Kde byly namalované bublinky, tam dává smysl zdroj bublinek. Ze seznamu se
   stanou hosty pro částice a středy září.
3. **Přegeneruj nebo vyretušuj.**
   - Nejbezpečnější je místní úprava (inpainting, retušovací štětec) jen v místech ze seznamu.
   - Když se obraz generuje znovu celý, zadej výslovně, co na něm být nemá, a že kompozice, ořez
     a všechno ostatní má zůstat stejné.
4. **Zkontroluj rozdílem.** Rozdíl starého a nového obrazu smí svítit jen tam, kde se něco odstraňovalo:

   ```bash
   magick stary.webp novy.webp -compose difference -composite -auto-level rozdil.png
   ```

   Přegenerování celého obrazu umí nenápadně posunout i zbytek. S ním přestanou sedět naměřené
   rostliny, hosty v layoutu, brány i cesty postav.
5. **Ulož pod stejným klíčem.** Stejné rozlišení, ořez a formát, stejný klíč v `textures.json`.
   Zbytek hry si změny nevšimne.
6. **Teprve potom měř** rostliny, světlo a plochy (kapitola 8).

U nové scény je nejlevnější chtít čistý podklad hned při generování. Do zadání patří: bez bublinek,
bez poletujících částic, bez třpytu a odlesků, bez ptáků, padajícího listí a kouře, světla bez svatozáře,
jen měkké celkové osvětlení.

### Když podklad vyčistit nejde

Někdy není čím obraz přegenerovat nebo se do hotové scény nechce sahat. Pak záleží na tom, co v obraze zůstalo:

| Co zůstalo | Náhradní řešení | Výsledek |
|---|---|---|
| souvislý tvar (sloupec kouře, vodopád, plamen) | rozhýbat ho na místě jako pás a po stejné čáře pustit částice | dobrý; na snímcích z místa havárie namalovaný kouř s částicemi splývá |
| namalované světlo se svatozáří | dýchání světla místo přičítané záře | dobrý, jen nejde zhasnout |
| jednotlivé drobné částice (bublinky, jiskry) | žádné; stojí na místě | vada zůstává vidět |

Souvislý tvar tedy přežít může, drobné částice ne.

### Známá vada Srdce jezera

Obraz `lake-heart-fissure.webp` obsahuje namalované bublinky. Stojí na místě mezi těmi programovými.
Scéna tak zatím zůstává; správně by se měly z obrazu odstranit a nahradit programovými.
U dalších scén podklad vyčisti předem.

## 6. Jak vzniklo Srdce jezera

### Postup

1. **Prototyp mimo hru.** Skript v Pythonu (`numpy` + ImageMagick) renderuje 72 snímků a skládá GIF.
   Na něm se doladil vzhled. Leží v `little-math-adventure/tmp/underwater-bg/make_underwater_gif.py`;
   složka `tmp/` je v `.gitignore`.
2. **Otázka velikosti.** GIF vyšel na 9,2 MB. Všechny efekty byly procedurální, takže šly přenést do hry.
3. **Přenos do hry.** Vzorce zůstaly, změnilo se jen to, kde se počítají: co závisí jen na poloze,
   upeče se při startu do malých textur; co závisí na čase, počítá shader a JavaScript.
4. **Náhradní režimy a pojistka výkonu.**
5. **Testy a ověření v prohlížeči.**

Co stálo nejvíc práce: ruční měření 31 rostlin, převod souřadnic z prototypu do herního obrazu
a zvláštnosti Phaseru a WebGL 1 (kapitola 11). Náhradní režimy, pojistka a testy jsou jednorázové
a další scéna je dostane zadarmo.

### Stavba

```
public/assets/data/scenes.json      layout UnderwaterLakeHeart
  background ..................... kde pozadí je, jak je velké, hloubka
  waterEffectsHost ............... oblast pro volné bublinky a částečky
  bubbleVent0Host–bubbleVent6Host  zdroje bublinek (poloha, dosah, hloubka)

src/data/underwater-backdrops.json  profil scény, klíčem je klíč textury
src/ui/UnderwaterBackdropModel.ts   čistá matematika bez Phaseru (jde testovat)
src/ui/UnderwaterBackdropShader.ts  fragment shader (GLSL ES 1.00)
src/ui/UnderwaterLivingBackdrop.ts  napojení na Phaser, náhradní režimy, pojistka
src/scenes/UnderwaterRoomScene.ts   jedno volání v createWaterEffects()
```

Ve scéně je jen tohle:

```ts
this.livingBackdrop = UnderwaterLivingBackdrop.create(this, this.builder, this.room.background, host) ?? undefined;
if (this.livingBackdrop) return;   // jinak pokračuje původní klidná varianta
```

`create()` vrátí `null`, když obraz nemá profil, v layoutu chybí prvek `background` nebo má hráč
v systému zapnutý omezený pohyb.

**Profil** popisuje, co je na obraze namalované: rostliny, světlo, dno, záře, počty částic.
Souřadnice jsou v pixelech obrazu s počátkem vlevo nahoře; na velikost prvku ve scéně je přepočítá kód.

**Zdroje bublinek** jsou prvky v `scenes.json` (`ui.containers.empty`), takže jdou posouvat ve Scene Editoru.
Bublinky vznikají dole uprostřed rámečku a stoupají jeho výškou; šířka rámečku určuje rozptyl
(šířka / 6 = směrodatná odchylka). Hloubku berou z hostu.

**Upečené textury** – vše se generuje při startu ze stejného semínka, takže scéna vypadá na každém
zařízení stejně a testy jsou deterministické:

| Textura | Rozměr | Obsah |
|---|---|---|
| mapa pohybu | 320×180 | R = výchylka (0–4 px), G = fáze, B = výška nad kořenem |
| měkký šum | 128×72 | tři nezávislá šumová pole |
| šum paprsků | 1024×4 | pět 1D pásů přes úhel ±1,25 rad |
| bublinka | 64×64, dvě varianty | prstenec, světlejší horní okraj, odlesk |
| částečka | 24×24 | měkká tečka |

Mapa pohybu je hlavní trik: shader nepočítá 31 rostlin na každý pixel, ale přečte jednu texturu.

**Náhradní režimy:**

| Situace | Co se stane |
|---|---|
| WebGL | shader, 89 bublinek, 95 částeček |
| Canvas (TV režim, `?renderer=canvas`) | statický obraz, 40 % bublinek (asi 36), bez částeček |
| omezený pohyb v systému | původní klidná místnost |
| GPU bez přesných čísel (`highp` pod 23 bitů) | statický obraz a částice |
| shader se nepodaří vytvořit | statický obraz a částice, varování v konzoli |
| 3 sekundy pod 28 fps | shader se vypne do konce relace |

## 7. Druhá scéna: místo havárie

První scéna hry: kraj lesa, havarovaná krystalová loď, ze které se kouří, rozsypané krystaly, louka.
Vznikla podle tohoto návodu a ukázala, kde návod neseděl.

### Co bylo na obraze

| Na obraze | Co se s tím stalo |
|---|---|
| dva sloupce kouře z vraku | zůstaly namalované; hýbou se jako pás a stoupá jimi 18 částic kouře |
| lampa na boku lodi | dýchá (±22 % jasu) a lehce přisvítí |
| pět krystalů a krystalový trup | 14 krátkých záblesků |
| dva listnaté stromy, velký a malý smrk, keře, kapradí, trsy trávy | 15 obdélníků, výchylka 1–2,2 px |
| louka | vítr v trávě, vlny běží doleva |
| les v protisvětle | světelné skvrny 3,5 %, jen na zeleni a zemi |
| vzduch v lese | 34 částeček pylu |
| koruny stromů | 5 padajících listů |
| mraky | plují doleva rychlostí 4 px/s a zacházejí za stromy |
| vzdálené stromy, loď | stojí |

Podklad se nečistil: kouř je souvislý tvar a šel rozhýbat na místě (kapitola 5). Ideální by přesto
bylo obraz přegenerovat bez kouře i bez svatozáře lampy; kouř by pak mohl třeba slábnout.

### Obecný modul

Scéna běží na novém modulu, který je navržený pro libovolný obraz:

```
src/data/living-backdrops.json     profil podle klíče textury (místo havárie a Silverpond)
src/ui/LivingBackdropModel.ts      čistá matematika: mapa pohybu, pásy, druhy částic, textury
src/ui/LivingBackdropShader.ts     shader skládaný z bloků podle profilu
src/ui/LivingBackdrop.ts           napojení na Phaser, náhradní režimy, pojistka
src/scenes/CrashSiteScene.ts       jedno volání v createBackground()
```

```ts
this.livingBackdrop = LivingBackdrop.create(this, bgKey, {
    background: bg,
    art: { x: bg.x, y: bg.y, width: bg.displayWidth, height: bg.displayHeight, depth: bg.depth },
}) ?? undefined;
```

Co je jinak než v podvodním modulu:

- **Shader se skládá z bloků v JavaScriptu.** Profil bez trávy blok větru vůbec neobsahuje.
  Každá kombinace bloků má vlastní klíč a vlastní záznam v pojistce výkonu.
- **Částice mají druhy** (kouř, záblesky, listí, pyl). Každý druh je textura namalovaná při startu
  a funkce, která z času spočítá polohu. Barva je v textuře, takže nic nezávisí na tónování,
  které Canvas neumí.
- **Scéna nemusí mít layout.** Místo havárie v `scenes.json` není; zdroje jsou v profilu
  v souřadnicích obrazu a posouvají se s ním.
- **Ladicí překryv:** `?backdropDebug=1` obarví červeně, kde se obraz ohýbá, modře louku a žlutě
  oblast světelných skvrn.

Podvodní místnosti běží na samostatném modulu (`UnderwaterLivingBackdrop`). Silverpond rozšiřuje
obecný modul o hladinu, vodopády a oheň; nepřevádí podvodní paprsky, kaustiky ani bubliny.
Případné sjednocení je samostatný úkol, ne podmínka animování další scény.

### Co se cestou opravilo

- Pyl a listí nejdřív vznikaly i na volné obloze. Oblast vzniku musí kopírovat to, odkud věc
  opravdu vychází: pyl jen v lese, listí zvlášť z každé koruny.
- Světelné skvrny se silou 6 % měnily světlé protisvětlo mezi kmeny příliš (podle rozdílu snímků);
  skončilo to na 3,5 %.
- Chvění pylu se neškálovalo s velikostí obrazu. Odhalil to test, který stejný profil vykreslí
  do menšího rámu a čeká stejné dráhy.

## 8. Nejefektivnější postup pro další scény

### Jednorázově: jeden obecný modul

Obecný modul už existuje (kapitola 7). Stav jednotlivých kroků:

| Krok | Stav |
|---|---|
| shader skládaný z bloků, nepoužitý blok se nekompiluje | hotovo (skládá se v JavaScriptu, ne přes `#define`) |
| druhy částic místo bublinek natvrdo | hotovo: kouř, záblesky, listí, pyl |
| scéna předá obraz a jeho umístění, layout není potřeba | hotovo |
| ladicí překryv z URL | hotovo: `?backdropDebug=1` |
| profily podle klíče textury v jednom souboru | hotovo pro souš; podvodní profily jsou zatím zvlášť |
| přesunout do obecného modulu vodní bloky (paprsky, kaustiky, tekoucí světlo, bublinky) | zbývá |
| přesně maskovaná hladina, padající voda a oheň | hotovo v obecném modulu pro Silverpond |
| převést podvodní místnosti na obecný modul | případný samostatný refaktor; zachovat oba funkční renderery |
| mapa září pro desítky světel (okna ve městě) | zbývá; shader teď nese dvě záře |
| posun obrazu pro pozadí s paralaxou (město) | zbývá |

Nová scéna na souši obvykle znamená profil v `living-backdrops.json` a jedno volání ve scéně.
Scéna se samostatným objektem navíc potřebuje jeho podklad, sprite, překrytí a malý obalový modul
(Silverpond má `SilverpondTownAtmosphere`). Skutečný podobný profil je nejlepší vzor.

### U každé scény: od nejlevnější vrstvy

Vrstvy jsou seřazené podle toho, kolik práce stojí. Po každé se podívej do hry; často už to stačí.

| Krok | Vrstva | Co je potřeba změřit | Poznámka |
|---|---|---|---|
| 0 | čistý podklad | co z obrazu zmizí a kde to bylo | kapitola 5; vždy první |
| 1 | částice | odkud vycházejí (pár hostů ve Scene Editoru) | funguje i v Canvasu |
| 2 | záře | střed a velikost světel | |
| 3 | světelné skvrny, paprsky | jen bod, odkud jde světlo | první krok, který potřebuje shader |
| 4 | pohyb rostlin | obdélník kolem každé rostliny | nejpracnější |
| 5 | povrchy (voda) | horizont a hranice plochy | nejdražší na GPU |

Kroky 1–3 dají většinu dojmu za zlomek práce. U Srdce jezera padla většina ručního měření na krok 4.

### Měření scény

1. **Měř v obraze, který hra opravdu používá**, a až po jeho vyčištění (kapitola 5) – stejný ořez
   a rozlišení jako textura. Prototyp
   Srdce jezera měřil v jiném ořezu a souřadnice se pak musely přepočítávat (posun asi 3 px a měřítko 0,99).
2. Přes obraz nakresli mřížku po 100 px a prohlédni si čtyři kvadranty ve dvojnásobném zvětšení.
3. Odečti:
   - obdélník kolem každého trsu, koruny nebo vlajky a to, jestli roste zdola (`"b"`), nebo visí shora (`"t"`),
   - odkud přichází světlo,
   - kde je plocha pro povrchové efekty a kde má horizont,
   - svítící objekty,
   - místa, odkud vycházejí částice.
4. Zobraz si masky přes obraz a souřadnice oprav dřív, než začneš ladit vzhled: v obecném modulu
   `?backdropDebug=1` v adrese hry, v prototypu přepínač `--debug`.
5. Zdroje částic dej jen tam, odkud věc opravdu vychází. Jedna velká oblast přes půl obrazu pustí
   listí i z volné oblohy.

**Obdélníky, pásy, nebo malovaná maska?** Obdélníky v JSON nic nestojí na stahování a dobře se upravují
v textu; pro trsy řas, trávu, keře i celé stromy stačí. Šikmé a dlouhé věci (kouř) popiš pásem.
Pro členité břehy a architekturu už zvonice a Silverpond používají RGB masky rasterizované z polygonů.
Jeden kanál řídí jeden typ efektu. Rozlišení zvol podle nejtenčí chráněné hrany: Silverpond má masku
1280×720, aby malé schody a hrany mola netekly s vodou. Ručně malovaná maska pro složité koruny
stromů zůstává další možnou variantou.

**Zdroj v layoutu, nebo v profilu?** Když má scéna layout v `scenes.json` a zdroj má jít posouvat
ve Scene Editoru, udělej z něj host (tak to má Srdce jezera). Když je zdroj svázaný s namalovaným
místem – kouř z vraku, záblesk na krystalu – patří do profilu v souřadnicích obrazu a hýbe se
s obrazem (tak to má místo havárie, které layout nemá).

### Ladění

- Laď přímo ve hře. Profil je JSON; po uložení se hra ve vývojové verzi sama načte znovu
  (a vrátí se do menu, takže do scény je potřeba znovu vstoupit).
- GIF už nedělej. Prototyp mimo hru má cenu jen pro úplně nový blok (například déšť), kde si chceš
  nejdřív v klidu ověřit vzorec.
- Pohyb posuzuj z videa nebo naživo, ne ze snímku. Kde se scéna hýbe, ukáže rozdíl dvou snímků
  pořízených s odstupem: má svítit přesně na rostlinách, v paprscích a na vodě, nikde jinde.
- V souboji drž síly níž než v průchozí místnosti. Hráč tam čte příklad.

### Kde to má cenu

Nejvíc tam, kde hráč tráví čas: pozadí soubojů a město. Nejméně na obrazovkách, které jsou plné
textu a panelů; tam pohyb za textem zhoršuje čitelnost. Původní vodní efekty proto záměrně
nedělaly žádné celoplošné zkreslení přes text.

## 9. Zvláštnosti téhle hry

- **Scene Editor.** Každý viditelný prvek musí mít záznam v `scenes.json` a poloha i hloubka se čtou
  přes `SceneBuilder`. Proto jsou zdroje částic hosty v layoutu a shader přebírá polohu, velikost
  i hloubku prvku pozadí.
- **Většina scén** má pozadí jako jeden obraz 1280×720 v hloubce −10. Id prvku se liší
  (`background`, `bg`, `interior`…).
- **Město** (`TownScene`) má `bg` jako TileSprite s paralaxou (`tilePositionX = scrollX * 0.3`).
  Shader by musel dostat posun jako uniform a souřadnice obrazu zabalit; částice svázané s místem
  na obraze (kouř z komína) se musí posouvat stejným koeficientem.
- **Les** bere pozadí podle klíče z `forest-rooms.json` (`background` a `battleBackground`).
  Profil podle klíče textury na to sedí bez úprav.
- **Místo havárie** (`CrashSiteScene`) layout v `scenes.json` nemá; pozadí i postavy vkládá kód.
  Živé pozadí proto bere polohu a hloubku přímo z obrázku pozadí a částice kreslí o stupeň nad ním,
  pod postavami.
- **Souboj** (`BattleScene`) vkládá pozadí natvrdo (`this.add.image(640, 360, …)`) a živé pozadí zatím nemá,
  ani v Srdci jezera.
- **TV režim** běží v Canvasu, kde shadery nejsou. Vyzkoušíš ho přes `?renderer=canvas`.
- Test `UnderwaterLayout.test.ts` zakazuje `setDisplaySize(` v souboru scény. Vytváření objektů proto
  patří do modulu v `src/ui`, ne do scény.

## 10. Výkon

Změřeno na Srdci jezera:

| Zařízení | Výsledek |
|---|---|
| Apple M2, grafická karta | 60 fps; jeden průchod shaderu asi 0,6 ms (snímek má 16,7 ms) |
| softwarové vykreslování (SwiftShader) | 16 fps; pojistka shader asi po 5 s vypne |
| místo havárie na Apple M2 | 59–60 fps se shaderem včetně mraků a 71 částicemi (čas průchodu neměřen) |
| Silverpond na Apple M2 | přibližně 60 fps v náhledu včetně záznamu, 36 částic a kolo; čas průchodu neměřen |
| skutečný mobil | netestováno |

Pravidla, která to drží levné:

- Jeden průchod přes celou obrazovku. Žádné řetězení efektů.
- Co závisí jen na poloze, upeč při startu do textury. Shader pak jen čte.
- Každý snímek se mění jen pár uniformů s fázemi.
- Drahý blok schovej za masku (kaustiky se počítají jen na dně).
- Částic do stovky; v Canvasu 40 % a bez přičítacího míchání.
- Pojistka počítá snímky sama, po sekundových oknech. Ignoruje první 2 sekundy, skrytou záložku
  a okna delší než 5 sekund (pauza).

## 11. Na co si dát pozor

Chyby, které už jednou stály čas:

**Podklad**

- Namalované bublinky, jiskry a třpyt v obraze zůstanou stát mezi těmi, které se hýbou. Odstraň je
  z obrazu předem (kapitola 5). V Srdci jezera to tak zůstalo.
- Namalovaná svatozář omezuje pulzování záře jen na „víc"; zhasnout ji program neumí.
- Přegenerovaný obraz kontroluj rozdílem proti původnímu. Posunutá kompozice rozbije měření i layout.

**Phaser a WebGL**

- `Shader.setSampler2D()` nahraje texturu znovu s opakováním. WebGL 1 to u rozměru, který není mocnina
  dvou, odmítne a rozbije se i původní obrázek. Existující texturu předej přímo:
  `shader.uniforms.iChannel0.value = scene.textures.getFrame(key).glTexture`.
- Počátek souřadnic ve fragment shaderu je vlevo dole. Obraz má počátek vlevo nahoře; osu Y je třeba otočit.
- Vzorec kaustik v původní podobě dělí sinem, který může být nula. Přepsaná verze bez dělení dává
  stejný výsledek (rozdíl 1,6·10⁻⁶).
- Vzorec kaustik počítá s čísly kolem 250. Na GPU s 16bitovými čísly by z něj byl šum, proto kontrola `highp`.
- `scene.time.now` je během `create()` zastaralý. Pro výkon ber čas z `scene.game.loop.time`,
  ale fázi animace odvozuj z aktivních `UPDATE` kroků. Absolutní čas by při pauze způsoboval skok.
- `game.loop.actualFps` je vyhlazený a reaguje o několik sekund později. Snímky si počítej sám.
- Okno zakryté jiným oknem prohlížeč zpomalí. Pojistka to nesmí vyhodnotit jako slabé zařízení.

**Souběžná práce**

- Když na stejném modulu pracuje víc agentů nebo lidí zároveň, nic nemaž ani nepřejmenovávej, dokud
  neověříš, že se soubory od tvého posledního čtení nezměnily. Při druhé scéně takhle zmizel profil
  cizí rozdělané práce a musel se obnovovat. Nové věci stav vedle a slučuj až po dohodě.
- Kvůli porovnání typechecku nikdy dočasně nenahrazuj živé zdroje starou kopií. Použij oddělený
  adresář a hlídej kontrolní součty. Otevřený náhled může stále ukazovat starý modul z paměti;
  po ověření výsledné soubory znovu načti v čisté stránce.

**Měření a data**

- Oblast, kde vznikají částice, nesmí zasahovat tam, kde věc být nemůže (listí na volné obloze).
- Síly z tmavé scény nepřenášej do světlé; světelné skvrny tam chtějí zhruba polovinu.
- Všechno, co má částice v pixelech (dráha, vlnění, chvění), se musí násobit měřítkem obrazu.
- Když se obdélníky rostlin překrývají, výchylky se sčítají. Strop výchylky to hlídá; v testech
  ověřuj každou rostlinu zvlášť.
- Za běhu se obraz čte z herní textury 1280×720 s vyhlazením, takže pohybující se místa mohou
  mírně změknout. Na snímcích to vidět nebylo, ale neměřil jsem to. Kdyby to vadilo, pomůže obraz
  ve vyšším rozlišení.

**Testy a prohlížeč**

- Headless Chromium nemá WebGL a hra v něm tiše běží v Canvasu. Shader pak v testu vůbec není.
  Pomůže `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- Softwarové vykreslování je tak pomalé, že pojistka shader během testu vypne. Stav čti hned,
  jak pozadí vznikne.
- Vývojová verze synchronizuje uložené hry se serverem. Při prohlížení scény použij režim náhledu
  a izolaci z testovacího harnessu, ať si nepřepíšeš skutečný postup.
- Z `page.evaluate()` vracej jen malé výsledky. Výraz `return scene.scene.start(...)` vrací objekt
  Phaser scény a může vyvolat obrovskou serializaci. Použij blok bez návratové hodnoty a stav
  přečti zvlášť jako několik čísel nebo booleanů.
- `canvas.drawImage()` kreslí u animovaného GIFu vždy první snímek. Animaci přes něj nezměříš.

## 12. Testy a ověření

**Jednotkové testy podvodního modulu** běží nad čistou matematikou bez Phaseru:

```bash
npx vitest run src/systems/__tests__/UnderwaterLivingBackdrop.test.ts
```

Hlídají hlavně tohle:

- profil sedí na layout (každý zdroj částic má svůj host a leží uvnitř obrazu),
- shader deklaruje přesně ty uniformy, které mu kód posílá, a naopak,
- hýbou se jen namalované rostliny, kořeny stojí, špičky se hýbou nejvíc,
- částice se neobjeví skokem a jejich život začíná znovu neviditelně.

**Testy v prohlížeči** (WebGL, Canvas, omezený pohyb):

```bash
npx playwright test --config e2e/underwater/playwright.config.ts underwater-living-backdrop
```

**Obecný modul, místo havárie a Silverpond** mají společnou sadu (6 scénářů v prohlížeči):

```bash
npx vitest run src/systems/__tests__/LivingBackdrop.test.ts
npx playwright test --config e2e/backdrops/playwright.config.ts
```

Navíc hlídají, že každá varianta shaderu používá jen to, co deklaruje, že se kouř drží namalovaného
sloupce a že vítr, listí a pyl míří stejným směrem. Silverpond ověřuje také pauzu, návraty do scény,
vstup do obchodu a změnu skutečných pixelů vody a ohně při vypnutých ostatních efektech.

**Vzhled a výkon** posuzuj na skutečné grafické kartě, ne na softwarovém vykreslování:
`--use-gl=angle --use-angle=metal --enable-gpu --ignore-gpu-blocklist` (na Macu).

**Prohlédnutí scény naživo:** použij samostatný náhled bez save systému, například
`/docs/design-drafts/silverpond-atmosphere-v1/` nebo `/docs/design-drafts/underwater-bell-atmosphere-v1/`.
Skutečnou hru otevírej pomocí `openSeededGame` a izolace `e2e/helpers/isolated-dev-profile.ts`.
Neměň `progress()` v běžné konzoli hráčovy otevřené hry; vývojová synchronizace může změnu uložit.

## 13. Ladění vzhledu

Vše je v profilu (`src/data/underwater-backdrops.json`):

| Pole | Srdce jezera | Co dělá |
|---|---|---|
| `sway.gain` | 1,25 | násobí výchylku všech rostlin |
| `sway.limit` | 3,6 | strop výchylky v px |
| `sway.plants[]` | 31 položek | `[x0, y0, x1, y1, síla v px, "b" nebo "t"]` |
| `light.origin` | [609, −376] | odkud jdou paprsky |
| `light.spread` | 0,42 rad | šířka vějíře paprsků |
| `light.depthFade` | 0,55 | o kolik paprsky směrem dolů zeslábnou |
| `light.strength`, `light.color` | 0,30; modrá | jas a barva paprsků |
| `dapple.strength` | 0,07 | síla světelných skvrn |
| `gap.top`, `gap.bottom`, `gap.width`, `gap.strength` | síla 0,16 | osa, šířka a síla tekoucího světla |
| `floor.horizon`, `floor.start`, `floor.full` | 466, 501, 555 | horizont, kde kaustiky začínají a kde mají plnou sílu |
| `floor.cell`, `floor.stretch`, `floor.strength` | 218; 2,27; 0,5 | velikost vzoru, protažení do dálky, kontrast |
| `glows[]` | oltář, průchod | střed, poloměry, barva, síla, jádro, pulz `[k₁, a₁, k₂, a₂]` |
| `bubbles.vents[]` | 7 zdrojů | host, počet, rozsah poloměrů, vlnění |
| `bubbles.loose`, `large`, `motes` | 34, 4, 95 | volné bublinky, velké bublinky, částečky |

Polohu a dosah zdrojů bublinek měň ve Scene Editoru (`bubbleVent0Host`–`bubbleVent6Host`).

Místo havárie (`src/data/living-backdrops.json`, profil `crash-site-background`):

| Pole | Hodnota | Co dělá |
|---|---|---|
| `sway.plants[]` | 15 položek | jako výše; sedmá hodnota volitelně určí zpoždění špičky v radiánech |
| `sway.ribbons[]` | 2 sloupce kouře | `path` od zdroje ke konci, `width` na začátku a na konci, `amplitude` 3–4 px, `wave` 4–7 rad |
| `sway.gain`, `sway.limit` | 1,0; 5 px | násobič a strop výchylky |
| `dapple.strength` | 0,035 | síla světelných skvrn |
| `dapple.region` | `[x0, y0, x1, y1, měkký okraj]` | kde skvrny jsou |
| `dapple.tone` | `[0, 1, −1, −0,02, 0,12]` | barevná brána: osa a dva prahy |
| `gust.region` | louka | kde fouká; měkký okraj 12 px |
| `gust.wavelength`, `gust.skew` | 330 px; 0,9 | vzdálenost vln a jejich sklon |
| `gust.direction` | −1 | −1 doleva, 1 doprava |
| `gust.bend`, `gust.strength` | 1,2 px; 0,05 | ohyb obrazu a změna jasu |
| `gust.seconds` | 7,3; 4,1; 11,9; 2,3 | periody tří vln a chvění |
| `glows[].breathe` | 0,22 | o kolik se namalované světlo ztlumí a zesílí |
| `sky.region` | horní část obrazu po y = 384 | kde obloha je; pod tím se nic nepočítá |
| `sky.speed` | −4 px/s | rychlost a směr mraků (záporná doleva) |
| `sky.cloud` | [192, 238, 250] | nejsvětlejší barva mraku, změřená z obrazu |
| `sky.tolerance` | [0,06; 0,14] | jak daleko od barev oblohy smí pixel být, aby se ještě počítal k obloze |
| `particles[]` `smoke` | 12 + 6 | `ribbon` (po kterém pásu), šířka, poloměr, průhlednost, doba cesty |
| `particles[]` `sparkles` | 7 míst × 2 | `[x, y, rozptyl]`, velikost, perioda |
| `particles[]` `leaves` | 3 + 2 | oblast vzniku, délka pádu, snos, doba pádu |
| `particles[]` `motes` | 34 | oblast, barva, snos, velikost, jas |

## 14. Velikost a kvalita

Změřeno na stejné scéně:

| Varianta | Velikost | Kvalita | Phaser |
|---|---|---|---|
| GIF 1280×720 | 9,2 MB | 256 barev, 37 dB | nepřehraje |
| animované WebP, kvalita 88 | 5,3 MB | plné barvy, 39 dB | nepřehraje |
| animované WebP, kvalita 75 | 2,9 MB | plné barvy, 36 dB | nepřehraje |
| animované WebP 640×360, kvalita 80 | 1,4 MB | zvětšené 2×, měkčí | nepřehraje |
| video WebM/MP4 | odhad 1–2 MB (neměřeno) | plné barvy | `this.add.video()` |
| **statický obraz + efekty za běhu** | **0,19 MB obraz, který už ve hře byl, + asi 13 kB kódu** | plné barvy, 60 fps, bez opakování | nativně |

## 15. Zvonice a Silverpond: další ověřené poznatky

Doplněno 3. prosince 2026. Obě scény jsou zapojené do místní vývojové hry; náhledy používají
stejný kód jako hra. Nejde o videa přehrávaná místo pozadí.

### Zvonice: viditelný pohyb a odstranění pevných pruhů

První verze byla příliš slabá: rostliny skoro stály, částice mizely ve zmenšeném obrazu a prameny
vypadaly nehybně. Pouhé ověření, že shader běží, tuto chybu neodhalí.

- **Špička musí zůstat uvnitř plné masky.** Měkký okraj až vně obdélníku dovolil vysokému rákosí
  využít nastavenou amplitudu. Kořeny stojí. Liány na zdivu zůstaly chráněné, aby se nehýbala stěna.
- **Částice posuzuj při skutečné velikosti hry.** Větší náhled zdrojového obrázku klame.
  Druhá verze zvětšila a zesílila bubliny i částice; odstraněné namalované bublinky se nevracejí.
- **Proud potřebuje posun kresby i světla.** Tři proudy mají vlastní osy, masky, fáze a síly;
  jasové vlny postupují podél proudu a malý lom obrazu hýbe jeho vnitřní strukturou.
- **Pevné paprsky nelze rozpohybovat světlem položeným navrch.** Nová vrstva čisté vody nahradila
  namalované ostré pruhy pouze uvnitř vodní masky. Šest runtime svazků mění polohu, sklon, šířku
  a jas. Statické režimy mohou nadále používat původní světlou malbu.

Autor třetí revizi přijal pro zapojení do hry, ale paprsky označil za ne zcela ideální. Zachovej
tuto výhradu: postup řeší jejich nehybnost, přirozenost další scény se musí znovu posoudit naživo.
Podrobnosti: `docs/design-drafts/underwater-bell-atmosphere-v1/README.md` a `REVIEW-V3.md`.

### Silverpond: co už funguje nad hladinou

| Oblast | Řešení |
|---|---|
| voda v přístavu a mezi budovami | RGB maska, tři nesoudělné prostorové vlny, perspektivní síla lomu a odlesků |
| vodopády v krajině, vodní brána a výtok kovárny | pohyb dolů, fáze různá napříč proudem, kontrast podle jasu namalované vody |
| oheň v kovárně | lokální pohyb vzhůru a změna jasu uvnitř samostatného kanálu masky |
| vodní kolo | kruhový sprite rotující za původním krystalem a zdivem, perioda 22 s |
| kouř z komína | původní malovaný kouř odstraněný; 13 částic stoupá a driftuje doleva |
| rostliny, prapory, markýza | 12 oblastí s ukotvenou patou nebo horním okrajem |
| obloha | mraky doleva 3 px/s; oblast omezená tak, aby nezačala posouvat vzdálené hory |
| světlo a drobné částice | světelné skvrny 5,5 %, 5 záblesků na krystalech a 18 řídkých částic nad náměstím |

**Maska rozhoduje víc než složitost shaderu.** `surface-regions.png` má R pro hladinu, G pro padající
vodu a B pro oheň. Polygony vynechávají molo, schody, suchou dlažbu a budovy. Zatopené ruiny naopak
leží uvnitř vodní plochy: jejich drobný optický lom je součástí efektu. Měkký okraj drž uvnitř vody,
ne přes hranu pevného předmětu. Testuj i negativní kontrolu: suché místo se nemá měnit.

**Vodopád nesmí být žebřík.** Jedna sinusovka přes celou šířku vytvořila pravidelné světlé příčky.
Pomohly tři vlny, nepravidelná fáze podle X a menší kontrast navázaný na světlou kresbu vody.
Pohyb se musí číst směrem dolů, ne jako vodorovné blikání celého průchodu.

**Kolo se otáčí v rovině.** Neotáčej už eliptický výřez z perspektivního obrazu: při rotaci by měnil
směr dlouhé osy. Vytvoř čelně viděné kruhové kolo, otáčej jeho sprite a teprve rodičovský kontejner
zúž podle perspektivy. Tato záměrná projekce se týká kola, ne dekorativních UI rámů. Pod původní
siluetou musí být doplněné pozadí. Maska překrytí ponechá původní krystal a zeď před kolem.

**ImageGen výstup přebírej jen přes masku.** I požadavek na zachování kompozice může změnit okolí.
Silverpond proto používá vygenerovanou opravu pouze v oblasti kola a kouře. Změnilo se 11 621 pixelů
(1,261 % obrazu), maximální rozdíl mimo masku je 0. Podklad je uložený bezeztrátově; původní malba
zůstává v projektu. Přesné prompty a zdroje: `docs/design-drafts/silverpond-atmosphere-v1/source/README.md`.

### Data, integrace a cena

- Profil: `src/data/living-backdrops.json`, klíč `silverpond-town-hub-mock-bg`.
- Hranice povrchů a překrytí: `src/data/silverpond-atmosphere-regions.json`.
- Příprava uložených podkladů: `node scripts/build-silverpond-atmosphere-assets.mjs`.
- Malý obalový modul: `src/ui/SilverpondTownAtmosphere.ts`, volaný ze `SilverpondTownMockScene`.
- Hosty ve `scenes.json`: `townAtmosphereHost`, `forgeSmokeHost`, `townSurfaceMaskHost`, `waterWheelHost`.
  Polohy a hloubky čte SceneBuilder; zdroj kouře se posouvá podle hostu.
- Náhled bez uložených pozic: `/docs/design-drafts/silverpond-atmosphere-v1/`.

| Parametr Silverpondu | Hodnota |
|---|---|
| `sway.feather`, `sway.limit` | 8 px vnější změkčení; 3,2 px strop |
| `water.horizon` | 300 px |
| `water.bend`, `water.contrast` | 2,1 px; 0,16 |
| `water.flowBend`, `water.flowContrast` | 3 px; 0,20 |
| `dapple.strength` | 0,055 |
| částice WebGL | 13 kouř + 5 záblesků + 18 drobných částic = 36 |
| Canvas | statická voda a oheň, pohyblivé kolo a menší sada částic |
| omezený pohyb | statická kompletní kompozice včetně kola |

Původní číslo „žádné stahování navíc“ platí pro Srdce jezera, ne pro každou novou scénu.
Silverpond načítá nový bezeztrátový podklad 1 176 542 B místo původních 318 748 B, masku 30 848 B
a kolo 105 626 B. To je cena přesné retuše a odděleného objektu. Zdrojové výstupy modelu a záznam
animace jsou pro dokumentaci, hra je nenačítá.

### Ověř pohyb, pauzu i skutečnou hru

1. **Nezávislost na ostatních efektech.** Při pixelovém testu vody vypni částice, skvrny, oblohu,
   rostliny i záře. Jinak test projde díky jinému efektu, i když voda stojí. V Silverpondu test
   porovnává fáze 0 a 0,8 s: voda, brána a oheň se mění, suchá dlažba a molo mají rozdíl 0.
2. **Pauza a návrat.** Během pauzy musí stát nejen shader, ale i částice a kolo. Po návratu nesmějí
   přeskočit o dobu strávenou v jiné scéně. Opakované vstupy nesmějí zdvojit objekty či posluchače.
3. **Kompilace a výkon odděleně.** Na SwiftShaderu přečti stav shaderu při `CREATE`, protože ho
   pojistka může později správně vypnout. Finální vzhled a FPS ověř na skutečném GPU, po čerstvém
   načtení scény. Samotné zachycení screenshotu neprokazuje, že shader ještě běží.
4. **Herní integrace.** Zkontroluj skutečný vstup do budovy, postavu, UI a návrat do města.
   Efekty nemají vlastní hit areas a nesmějí blokovat hráčovy cíle. Náhled sám nestačí.
5. **Předčtenářská kontrola.** Efekty nepřidávají text ani nový úkol; ovládání musí zůstat zřetelné
   i bez zvuku. Použij `docs/UI_PRE_READER_GATES.md` i při vizuální kontrole pozadí.

Při implementaci Silverpondu prošlo 48 cílených unit testů, 6 browserových testů (včetně regrese
místa havárie) a vývojový build. Celkový typecheck měl 134 existujících diagnostik, žádnou v upravených
souborech této implementace. Před testy byla ověřena nezávislost na databázových migracích;
browserové kontroly používaly izolované účty, API a vývojové ukládání.

Na Apple M2 / ANGLE Metal běžel náhled kolem 60 fps i při záznamu. Skutečná hra byla vizuálně
zkontrolovaná na desktopu a ve viewportu 1024×768. To není měření fyzického tabletu.
Záznam, snímky a reprodukce: `docs/design-drafts/silverpond-atmosphere-v1/README.md`.

## 16. Arény Mathorie: pevná mechanika a reaktivní světlo

Ověřeno na třech bojových pozadích 3. prosince 2026. `ArenaAtmosphere` používá společný
`LivingBackdrop`, editorové layouty `ArenaAtmosphere1–3` a profily v
`src/data/arena-atmospheres.json`. Náhled všech variant je v
`docs/design-drafts/mathoria-arena-atmosphere-v1/`; na stránce lze porovnat animaci,
vyčištěný podklad a původní malbu.

### Pevný předmět potřebuje skutečný úchyt

Závěs vyřízni i s celým viditelným řetízkem. Jeho origin je bod zavěšení, ne střed
výřezu. Do `scenes.json` patří světová poloha úchytu a origin relativní k výřezu;
asset musí origin znát také pro správný náhled v editoru. Při výrobě ověř skutečné
rozměry výsledného PNG a alpha kanál: řetězení Sharp `joinChannel()` a `extract()`
může aplikovat operace v jiném pořadí, než čekáš. Spolehlivá varianta je sestavit
RGBA rovnou v rozměrech finálního výřezu. Jednokanálové masky po operacích znovu
převeď do grayscale a ověř délku bufferu.

Rameno se skládá z pevných segmentů. Dítě zdědí transformaci rodičova kloubu,
přidá vlastní malý úhel a zachová délku. Nedeformuj kov šumem. Kola musí respektovat
směr záběru a převod: ve druhé aréně jsou čtyři viditelná kola, dvě velká se otáčejí
stejným směrem, horní a spodní menší opačně. Rotaci neaplikuj na perspektivně
zploštěný výřez, pokud by měnila jeho obrys; použij rovinu předmětu.

### Generovaný podklad může obsahovat nesprávnou geometrii

Celou generovanou scénu nelze automaticky převzít. I pěkný čistý výsledek může
posunout nosný kruh nebo lištu o několik pixelů. Pod pohybujícím se předmětem se
pak objeví ostré fragmenty cizí konstrukce. Opravu přenášej přes lokální masku,
porovnej ji s původním obrazem a kontroluj i krajní fázi pohybu.

Gradientové spojení opraví barevný šev, ale neopraví chybnou konstrukci. U drobných
otvorů po řetízcích a ramenech třetí arény se osvědčila harmonická výplň z původního
okraje; generovaný zdroj dodává ostatní retuše světla a nápisů. Mimo součet skutečně
upravovaných masek musí zůstat nulový rozdíl. Původní malbu ponech pod vlastním
klíčem, vyčištěná textura dostane nový klíč, aby šlo výsledek porovnat a vrátit.

### Emisní maska a skutečná změna barvy

Jeden RGB atlas stačí pro celou rodinu: R = oranžová světla, G = barevné krystaly,
B = tyrkysové podlahové ornamenty. Barevné krystaly pulzují násobením jejich vlastní
barvy. Číselné skupiny světel mění jas společně; nesmějí vytvářet posloupnost nebo
nápovědu k příkladu.

Bojová reakce nemusí vždy patřit podlaze. V arénách 1 a 2 stejná obálka přebarví
pouze R kanál obvodových oranžových světel: zásah oranžově, úspěšný blok bíle.
V aréně 3 reaguje B kanál podlahy. Cíl určuje `impactTarget` v profilu; barevné
krystaly a pevná architektura se do bojového záblesku nepřimíchávají.

Před přebarvením tyrkysové podlahy utlum její namalovanou emisi a zachovej kresbu
drážek. Jediná runtime vrstva pak vytváří tyrkysovou, oranžovou i bílou. Přičítání
oranžové k pevné tyrkysové dává nevhodnou bělavou směs. Maska musí výslovně vynechat
číslice, i když mají stejnou barvu jako ornamenty. Pod teplým světlem nemusí mít
modrá drážka B > R; porovnávej barevné poměry s místním kamenem a masku prohlédni.

Hover čti pasivně ze vstupu scény. Nevytvářej interaktivní podlahu. Převáděj světové
souřadnice přes transformaci obrazu; potlač odezvu nad UI, postavami, příkladem a
pauzou. Opuštění canvasu či ztráta focusu musí světlo uvolnit. V aréně 3 je poloměr
95 obrazových pixelů; síla plynule narůstá a zaniká.

### Bojová událost má logický i vizuální okamžik

Atmosféra přijímá hotové kladné poškození nebo skutečně zablokovanou část; nikdy
nepočítá bojovou matematiku znovu. Samotné otevření obrany či zapnutí ochranné
schopnosti není úspěšný blok. Minutí a nulové poškození oranžovou nespouštějí.

Vyhodnocení obrany může proběhnout před dokončením přiblížení nepřítele. Potvrzený
výsledek uchovej a přehraj až při fyzickém kontaktu. Útočná liščí schopnost má vlastní
`onImpact` projektilu. Neúspěšné uložení nesmí vytvořit událost; retry má zachovat i
hodnotu obyčejného bloku. Události mají jedinečné ID, při předání se čekající událost
spotřebuje a restart ji zahodí.

**Kontakt musí řídit dokončení pohybu, nikoli odpočet podle jeho plánované délky.**
V Phaseru může navazující sestupná část skoku skončit o snímek později než posun X;
čekej tedy na `onComplete` obou os. Při obraně použij dokončení skutečně obnovených
tweenů, ne `duration − 100 ms`. Pauza nebo pomalý snímek pak neposune záblesk před
doskok. Pokud mezitím skončí animace spritu, zahaj návrat rovnou při kontaktu;
nečekej na již proběhlou událost `animationcomplete`.

Částečný blok používá jednu obálku: bílý náběh a oranžový dozvuk. Dvě samostatná
bliknutí by vypadala jako dva zásahy. Zde náběh trvá 60 ms a doznívání 420 ms, bez
opakování. Při pauze se aktivní čas zastaví. Při úloze se atmosféra ztiší na 30 %
a mechanika zpomalí na 35 %; režim omezeného pohybu nepouští prudké impulsy.

### Fallback a ověření

Phaser tint není spolehlivou náhradou shaderu v Canvas rendereru. Každá aréna proto
maluje barevnou emisi do jedné vlastní CanvasTexture a omezuje ji stejnou alpha
maskou (`destination-in`). Zachovej původní masku zvlášť, protože přepnutím textury
na objektu bys jinak ztratil zdroj pro další snímek. Texturu při shutdown uvolni.
Pro obvodová světla převeď R kanál emisního atlasu do alpha pouze jednou; mimo
bojový impuls vrstvu skryj. Její host `atmosphereLampImpact` patří do `scenes.json`.
Canvas ponechá mechaniku a reakce světel/podlahy, vynechá shaderové paprsky a prach.

Pixelový test izoluje impuls od ostatního pohybu: podlaha se má změnit, sousední
číslice a kontrolní kus stěny přesně ne. Dále ověř kontakt obou hráčů, mazlíčka,
plný a částečný blok, ochrannou schopnost, přípravu, selhání uložení a opakované
předání téže události. Renderovací a gameplay testy zde používají izolované save
bez živého API; změna nevyžaduje databázovou migraci.

Načasování testuj i se zpomaleným přiblížením a s nepřítelem pozastaveným po
vyřešení obrany. Dokud postava nedoskočí, nesmí přijít světelná událost. Při jejím
příchodu porovnej skutečné souřadnice útočníka s cílem; pouhý počet událostí
neprokazuje správný okamžik. Mezi útoky čekej na skutečný návrat obou os, ne na
pevnou prodlevu testu. U světel porovnej celé snímky v WebGL i Canvas: mimo R masku
musí být rozdíl nulový a po dozvuku se musí vrátit původní ambientní snímek.

Nahrávky všech tří variant běžely na skutečném WebGL / ANGLE Metal Apple M2 kolem
60 fps; to není příslib stejného výkonu na všech tabletech. Headless SwiftShader
může po chvíli správně přepnout do úsporného režimu. Při testu kompilace zaznamenej
existenci shaderu při vytvoření scény a výkon posuzuj zvlášť na skutečné GPU.

## Příloha A: předrenderovaná smyčka (GIF)

Použij jen tehdy, když animaci potřebuješ mimo hru.

- **Skript:** `little-math-adventure/tmp/underwater-bg/make_underwater_gif.py`
  (pokud má přežít, přesuň ho do `scripts/`)
- **Potřebuje:** Python 3, `numpy` a ImageMagick (`magick`). Žádný Pillow, ffmpeg ani GPU.
- **Spuštění:** `python3 make_underwater_gif.py source.png VYSTUPNI_SLOZKA` (asi 40 s)
- **Výsledek:** 1280×720, 72 snímků, 12,5 fps, smyčka 5,76 s bez švu, 9,2 MB, 37 dB PSNR

### Příprava obrázku

Zdroj 2000×1121 je o chlup širší než 16:9, proto přesný ořez a teprve pak zmenšení:

```bash
magick source.png -crop 1993x1121+3+0 +repage -filter Lanczos -resize '1280x720!' base.png
```

Rostliny se vzorkují z plného rozlišení zdroje se supersamplingem 2×2. Kdyby se posouval už zmenšený
obraz, ostrost by pulzovala podle toho, jestli posun vychází na celý, nebo půl pixelu.

### Rozdíly proti hře

- Všechno musí mít celý počet otáček za smyčku.
- Kaustiky: při 12,5 fps blikalo původní nastavení (−2, −1, 0, 1, 1 otáčky); jedna otáčka u první
  iterace a kývání u ostatních je klidné.
- Bublinky a částečky se kreslí procedurálně do snímku s vyhlazením na úrovni subpixelu.

### Export

GIF umí 256 barev, takže kvantizaci je lepší udělat ručně než ji nechat na ImageMagicku:

1. **Jedna společná paleta** pro všechny snímky (255 barev a 1 pro průhlednost).
   - k-means nad vzorkem pixelů ze všech snímků,
   - četnosti barev umocněné na 0,6, aby tmavě modrá nesebrala všechna místa,
   - vzdálenost měřená v prostoru jas/barevnost s váhou barevnosti 1,3; chyba pak padne do jasu
     (ten schová dithering), ne do odstínu. Bez toho vycházely ve světlé štěrbině narůžovělé pixely,
   - posledních 24 míst dostanou nejhůř zastoupené barvy.
2. **Uspořádaný dithering** (interleaved gradient noise), síla asi polovina typické vzdálenosti
   sousedních barev palety. Na rozdíl od Floyd–Steinberga je vzor v čase stabilní.
3. **Časová hystereze:** pixel si nechá index z minulého snímku, pokud se cílová barva liší
   o méně než 6 úrovní. Mezi snímky se pak mění jen asi 8 % pixelů.
4. **Zahřátí:** smyčku projeď dvakrát naprázdno a teprve pak zapisuj. Stav hystereze závisí
   na historii; bez zahřátí se v místě spoje překlopilo 17 % pixelů místo 8 %.
5. Složení: `magick -delay 8 -loop 0 q_*.ppm +dither -layers OptimizeTransparency out.gif`
   (nezměněné pixely se uloží jako průhledné).

| Nastavení | Velikost | PSNR |
|---|---|---|
| plný dithering, bez hystereze | 17,0 MB | 34,4 dB |
| poloviční dithering | 15,8 MB | 37,3 dB |
| + hystereze 6 úrovní (finál) | 9,2 MB | 37,0 dB |

### Kontrola

- **Šev smyčky:** průměrný rozdíl posledního a prvního snímku musí ležet v rozsahu běžných sousedních
  snímků (zde 0,75 vůči 0,65–0,82).
- **Dekódování:** `magick out.gif -coalesce` a porovnat snímek s tím, co se mělo zapsat (0 rozdílných pixelů).
- **Dráhy částic:** maximum přes všechny snímky minus medián ukáže stopy všech částic najednou.

### Konstanty ve skriptu

| Konstanta | Finál | Co dělá |
|---|---|---|
| `N`, `DELAY_CS` | 72, 8 | počet snímků a prodleva, tedy délka smyčky a fps |
| `SWAY_GAIN` | 1,25 | násobí výchylku všech rostlin |
| `RAY_STRENGTH` | 0,30 | jas paprsků |
| `DAPPLE_STRENGTH` | 0,07 | síla světelných skvrn |
| `CAUSTIC_STRENGTH` | 0,50 | kontrast kaustik na dně |
| `BUBBLE_ALPHA` | 0,85 | viditelnost bublinek |
| `DITHER_AMP` | 0,5 | síla ditheringu (víc = méně pruhů, víc šumu) |
| `STICKY_TOL` | 6 | hystereze (víc = menší soubor, od asi 8 hrozí „duchové") |

Přepínače: `--debug` (ladicí překryv), `--frames`, `--reuse`, `--keep-frames`.

Když musí zůstat GIF a má být menší, pomůže nejvíc: poloviční rozlišení (asi 4×), méně snímků,
vyšší `STICKY_TOL` a hlavně **vypnutí celoplošných efektů** (skvrny, paprsky). Když se mění jen
částice, rostliny a dno, většina pixelů zůstane mezi snímky stejná a nic nestojí.

## Příloha B: kontrolní seznam pro novou scénu

1. Má scéna cenu? Tráví v ní hráč čas a není plná textu?
2. Vezmi obraz, který hra používá, a zjisti klíč jeho textury.
3. Zmapuj a odstraň z obrazu všechno drobné, co se má hýbat (bublinky, jiskry, třpyt, svatozáře).
   Polohy si poznamenej, nový obraz zkontroluj rozdílem a ulož pod stejným klíčem.
4. Přidej do layoutu hosty pro zdroje částic (`scenes.json`, `ui.containers.empty`) – nejlíp tam,
   kde byly namalované.
5. Založ profil: nejdřív jen částice a záře, pak světlo, nakonec rostliny a povrchy.
   Urči jeden směr větru nebo proudu a drž ho ve všem.
6. Po každé vrstvě se podívej do hry na skutečné grafické kartě.
7. Ověř rozdílem dvou snímků, že se hýbe jen to, co má.
8. Vyzkoušej Canvas (`?renderer=canvas`) a omezený pohyb.
9. Zkontroluj snímkovou frekvenci; na slabém zařízení se musí shader sám vypnout.
10. Doplň test, že profil sedí na layout.
11. Pokud se stejný obraz používá i v souboji, rozhodni, jestli se má hýbat i tam, a sniž síly.
12. Ověř pauzu, návrat, opakovaný vstup a úklid objektů. Fázi řiď aktivním časem scény.
13. Každý důležitý efekt ověř samostatně; negativní kontrola musí zachovat pevnou architekturu.
14. Po dokončení otevři čerstvou skutečnou herní scénu v izolovaném profilu a zkontroluj UI i vstupy.
