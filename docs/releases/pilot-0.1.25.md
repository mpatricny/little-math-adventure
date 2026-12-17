# pilot-0.1.25 — Oprava výběru příkladů ve zkouškách

U odčítání do 5 a do 8 se po dokončení kapitoly porovnávání do mistrovské
zkoušky znovu dostanou i dvojice výrazů. Při výběru příkladů se kontroluje
nula také na čtvrté pozici. Původní klíče a řešení zůstávají platné pro
uložené hry. Podmínky odemčení a časové limity se nemění.

Testy zkoušek používají skutečný katalog. Kontroly rozmístění nepřátel
vycházejí ze společného měřítka a ověřují také zvlášť zadané posuny.
Kontrola scén rozlišuje vývojovou a veřejnou verzi hry.

Příkaz `npm run check:game` ověří TypeScript a spustí celou sadu v `src`.
Lokálně prošlo 1 342 testů, kontroly před vydáním, sedm scénářů sestavené
hry a pět průchodů katakombami včetně obou hráčů u modulu 11 + 3 − 2.
Na serveru ani v databázovém schématu nejsou změny.
