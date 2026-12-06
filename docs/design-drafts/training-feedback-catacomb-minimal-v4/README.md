# Katakomby: pouze přesnost

Stav: **schváleno autorem 5. prosince 2026 a zapojeno**. V3 katakomb autor odmítl;
schválil minimální V4 v přiloženém `author-approved-catacomb-v4.png` slovy
„s tímhle souhlasím“. Tato varianta zachovává skutečné původní rozložení,
časovou osu, pořadí stupňů, dveře, odměnu, seznam i tlačítka. Nahrazuje jen
obecnou poznámku „Ještě trénink“ malým terčem, aktuální/cílovou přesností
a tenkým ukazatelem. Stálá barevná identita hráče platí napříč hrou.

ImageGen reference vznikla úpravou skutečné herní obrazovky
`artifacts/catacomb-existing-current-parent.png`. Ukázka používá syntetický
profil, rychlost 3,1 s a původně přesnost 88 % oproti požadovaným 92 %. Nejde o
data reálné hráčky. Při schválení autor výslovně změnil vstupní přesnost:
**Mistrovství 85 %, Velmistr 88 %, Legenda 90 %**. Plynulost zůstává 85 %.
Limity času jsou 5 / 3,8 / 2,8 s; u těžších forem poměrně vyšší. Obrázek
původní reference zůstává zachovaný; nové hodnoty jsou schválenou úpravou dat.

Produkce používá původní bitmapy a runtime text/grafiku, nikoli text nebo
překreslené pozadí z referenčního obrázku. Proužek zobrazuje aktuální přesnost
vůči limitu vybraného stupně. Splnění je tyrkysové, nesplnění zlaté. Pokyn
„Rychleji“ se ukazuje jen při dosud nesplněném čase. Původní zámek cechovní
zkoušky či předchozího stupně dál zachovává svůj krátký existující popisek.
Desktop/WebGL a tablet/Canvas kontroluje `e2e/catacombs/accuracy-feedback.spec.ts`.
