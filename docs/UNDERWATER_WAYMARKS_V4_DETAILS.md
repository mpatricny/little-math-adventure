# Vodní průchody — detailní návrhy a zachování geometrie

2. prosince 2026. Navazuje na [v3](UNDERWATER_WAYMARKS_V3_DESIGN.md). Autor přijal vzhled řas, ale výslovně odmítl změny tvaru dveří a požádal navrhovat uzavření konkrétních původních výřezů. Nikdy nezavírané dveře se vynechávají.

Původním výstupem byla sada 12 detailních návrhů. Autor ji následně schválil slovy „j, to by šlo, tak to zkus integrovat“. **Implementace je nyní zapojená lokálně; výsledky a skutečné screenshoty jsou v [review v4](UNDERWATER_WAYMARKS_V4_REVIEW.md).** [Galerie, přehledy a prompty](design-drafts/playtest-mathoria-padani-voda/voda-v4-detail/README.md). Referencí zůstává původní složený PNG v `selected/`, kde architekturu chrání pevný obrys otvoru. Surový modelový výstup není referencí pro zapojení. Stav potvrzení konkrétní sady je v jejím `reference.json`.

## Upřesnění oproti v3

- Rozsah se odvozuje ze skutečných podmínek 12 východů v `underwater-rooms.json`. Pomocné blokády ostatních vchodů ani příjezdových ústí se nezavádějí do hry.
- Nezadávat novou celou scénu. Vstupem modelu je výřez skutečného otevřeného pozadí a společný materiál řas v3. Metadata drží přesné souřadnice v původním 1280 × 720 pozadí.
- Ostění, perspektiva, práh a přední předměty jsou původní pixely. Nová řasová kresba vstupuje jen do vymezeného vnitřku. Obvod oválu se nesmí narovnat a malý vzdálený vchod se nesmí zvětšit.
- U zvonu je zvlášť nový souvislý řasový podklad bez zvonu a přes něj původní zvon se závěsem. To je návrhový podklad pro pozdější animaci, ne hotová animace.
- Původní v3 je záznam přijatého materiálu a rozložení vrstev; jeho změny architektury nejsou přijaté. Nová sada nesmí být označená za autorovu schválenou implementaci bez jejího posouzení.

## Výroba a zapojení po potvrzení detailů

1. Zafixovat konkrétní `selected` PNG a SHA-256. Zachovat jejich původní vstup, modelový zdroj, obrys a parametry rovnoměrného měřítka. Výrobní asset musí pocházet z této kresby, ne z dalšího nezávislého generování téhož otvoru.
2. Připravit samostatné průhledné vrstvy ve stejném souřadném systému jako původní výřez. Některé obrazové obrysy jsou větší než stávající interakční host; jejich výtvarný host se proto nesmí odvodit z klikacího obdélníku. Pozice je střed konkrétního výřezu v herním pozadí, nikoli univerzální posun nebo rozměr převzatý od jiné brány.
3. Do `scenes.json` dát výrobní hosty a depth. `SceneBuilder` zůstává zdrojem jejich pozic a rozměrů. Neuniformně neroztahovat obraz. Původní průchodové hosty, cíle, návratové body, šipky a perly zachovat.
4. Pro běžnou blokádu může být řasová výplň s křížem jedna přesně připravená vrstva; dosavadní koordinátor rozpouštění musí dál dokončit pouze jednou. Pokud efekt vyžaduje dvě samostatné vrstvy, rozdělit tentýž potvrzený zdroj se stejnou alfa/geometrií a ověřit, že složení reprodukuje návrh. Nepřidávat nový kříž v jiném měřítku.
5. Zvon pro animaci musí mít skutečně samostatnou přední vrstvu a čistý podklad i při otevřených dveřích. Současné pozadí obsahuje namalovaný zvon; pouhé přidání pohyblivého zvonu přes něj není hotové řešení. Připravit clean plate bez pevného zvonu, ale s nezměněnými sloupy a prahy. Poté vykreslit přesný původní zvon kolem horního pivotu. Návrh tlumeného kývání z v3 zůstává platný.
6. Dostupnost, reveal receipt, jednorázové odměny a hostův svět v co-op nadále řídí původní systém. Kresba nezavádí nové podmínky otevření.

## Ověření

Návrhový audit potvrdil u všech 12 výřezů nulové změny RGBA mimo vybranou masku. To nenahrazuje vizuální posouzení hran a následnou kontrolu v běžící hře.

Před testy implementace znovu prověřit migrace. Tato návrhová práce mění pouze dokumentaci a review obrázky; žádné herní testy nebo migrace neběžely. Po zapojení zachytit všech 12 skutečných bran v otevřeném, zavřeném a přechodovém stavu v Playwright MCP na desktopu i tabletu. Ověřit i neblokované cesty bez dodatečných řas. U zvonu zkontrolovat klid, obě krajní výchylky a stav po odemčení, bez původní nepohyblivé kopie.

Použít `UI_PRE_READER_GATES.md`: beze slovních pokynů a zvuku musí být zřejmé, že je otvor zavřený. Schválený detail a runtime porovnat při stejné velikosti a fázi animace; každý viditelný rozdíl zůstává otevřený.
