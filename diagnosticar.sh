#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
. "$(dirname -- "$0")/entorno-node.sh"
exec node bot.js diagnose "$@"
