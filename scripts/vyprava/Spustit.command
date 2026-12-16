#!/bin/zsh
# Start this household's paired tablet game after a restart. No credentials in this file.
set -eu
cd "$(dirname "$0")/../.."
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
address=http://127.0.0.1:8791
print 'Kamenohrad · domácí výprava'
if /usr/bin/curl --noproxy '*' -fsS --connect-timeout 2 --max-time 4 "$address/" 2>/dev/null | /usr/bin/grep -q ' data-family>'; then
  print "Výprava už běží. Na Macu otevři $address/tablet"
  exit 0
fi
if [[ ! -s .local-saves/vyprava/pro-zkousku.json ]]; then
  print 'Na tomhle Macu nejsou připravené rodinné profily.'
  exit 1
fi
# Read seat order only. The server verifies both identities and loads current progress.
TRIP_PLAYERS=$(node -e 'const p=require("./.local-saves/vyprava/pro-zkousku.json");process.stdout.write(p.map(x=>x.save.player.name).join(","))')
export TRIP_PLAYERS
print "Až se objeví obě adresy, na Macu otevři $address/tablet"
print 'Během hraní nech tohle okno otevřené. Po hře můžeš server ukončit klávesami Ctrl+C.'
if [[ -s .local-saves/vyprava/aktivni.txt || -s .local-saves/vyprava/hora/manifest.json ]]; then
  exec node scripts/vyprava/server.mjs --family --hora
fi
exec node scripts/vyprava/server.mjs --family
