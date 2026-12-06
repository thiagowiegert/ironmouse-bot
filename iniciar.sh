#!/bin/sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
if ! command -v node >/dev/null 2>&1; then
  echo 'Instala Node.js 24 o posterior. Consulta MULTIPLATAFORMA.md.' >&2
  exit 1
fi
exec node bot.js "$@"
