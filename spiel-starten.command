#!/bin/sh
# Mac/Linux: Doppelklick (Mac) oder ./spiel-starten.command
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js fehlt. Bitte die LTS-Version von https://nodejs.org installieren und erneut starten."
  exit 1
fi
exec node tools/start.mjs
