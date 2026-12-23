#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
. "$(dirname -- "$0")/entorno-node.sh"
command -v node >/dev/null || { echo "Instala Node.js 24 o posterior."; exit 1; }
command -v npm >/dev/null || { echo "Instala npm."; exit 1; }
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' || { echo "Se requiere Node.js 24 o posterior."; exit 1; }
npm ci
mkdir -p tools
if command -v curl >/dev/null; then curl -fL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o tools/yt-dlp
elif command -v wget >/dev/null; then wget -O tools/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp
else echo "Instala curl o wget."; exit 1; fi
chmod +x tools/yt-dlp
test -f config.js || { echo "Falta config.js."; exit 1; }
echo "Instalación completa. Configura config.js y ejecuta ./iniciar.sh."
