# pilot-0.1.23 — vyvážené kontroly vydání

Rozdělení CI je doladěné podle skutečného běhu 0.1.22. Dlouhý WebGL test
automatického požehnání a návratu přes reloady běží samostatně. Ostatní
WebGL scénáře jsou rozdělené do pěti kratších sad, příprava meče a štítu
do dvou. Canvas zůstává v rychlých samostatných sadách bez GPU emulace.

Všech 22 tréninkových a osm přípravných scénářů je zachováno; jednotlivé
testy, jejich podmínky, timeouty a herní kód se nemění. Porovnání skutečných
seznamů Playwright ověřuje, že každý scénář je v matici právě jednou.
Vydání nadále čeká na všechny kontroly a na ověření skutečného veřejného
webu. Nemění se API ani databáze; migrace není potřeba.

Ověřovací checkout vynechává pouze binární podklady dokumentace: zachováno
všech 353,2 MiB herních souborů a textové dokumentace, vynecháno 1 561
nepotřebných dokumentačních assetů (přes 1 GB). Publikační checkout drží
jen potřebné skripty a release poznámky, při zachování celé historie commitů.

Veřejná kontrola uchovává stav stránky, nedokončené požadavky a snímek při
selhání. Po timeoutu bez JS chyby provede nejvýše jeden nový izolovaný
pokus; vyžaduje celý úspěšný start i běžný refresh. Neshoda zdroje, JS chyba
či opakovaný timeout skončí chybou. Tři regresní scénáře ověřují zotavení,
limit počtu pokusů a okamžité odmítnutí skutečných chyb. Původní timeout
0.1.22 nelze zpětně přesně diagnostikovat z tehdejšího textového logu;
nová diagnostika z GitHubu na stejné veřejné verzi prošla bez JS chyby.
