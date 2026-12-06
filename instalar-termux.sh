#!/data/data/com.termux/files/usr/bin/sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
if [ -z "${PREFIX:-}" ] || ! command -v pkg >/dev/null 2>&1; then
  echo 'Este instalador es para Termux. Consulta MULTIPLATAFORMA.md.' >&2
  exit 1
fi
case "$PWD" in
  /sdcard/*|/storage/*) echo 'Copia el proyecto dentro de $HOME de Termux antes de instalar.' >&2; exit 1 ;;
esac
pkg update
pkg upgrade -y
pkg install -y nodejs-lts npm ffmpeg libvips python make clang pkg-config git
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) { console.error("Se necesita Node.js 24 o posterior; actualiza los paquetes de Termux."); process.exit(1); }'
# No ejecutar el instalador del binario de FFmpeg para escritorio.
npm ci --ignore-scripts
npm install --no-save --package-lock=false --ignore-scripts node-gyp@11 node-addon-api@8
export SHARP_FORCE_GLOBAL_LIBVIPS=1
export npm_config_build_from_source=true
export npm_config_nodedir="$PREFIX"
export npm_config_python="$PREFIX/bin/python"
npm rebuild sharp
node iniciar doctor
echo 'Instalación terminada. Inicia con: node iniciar code'
