#!/usr/bin/env bash
# Copies the shared modules into both packages, because a .popclipext folder has to be
# self-contained, and builds the archives. Edit shared/*.ts, never the copies.
set -euo pipefail
cd "$(dirname "$0")"

copy() { # package, file...
  local pkg="$1"; shift
  for f in "$@"; do
    { printf '// Generated copy of shared/%s. Edit the original and run build.sh.\n' "$f"; cat "shared/$f"; } > "$pkg/$f"
  done
}
copy ReMargin.popclipext analyze.ts i18n.ts
copy SentenceMap.popclipext analyze.ts i18n.ts select.ts

if [ "${1:-}" = "zip" ]; then
  rm -f ReMargin.popclipextz SentenceMap.popclipextz ReMargin-source.zip
  zip -qr ReMargin.popclipextz ReMargin.popclipext -x '*.DS_Store'
  zip -qr SentenceMap.popclipextz SentenceMap.popclipext -x '*.DS_Store'
  zip -qr ReMargin-source.zip README.md ReMargin.popclipext SentenceMap.popclipext shared tests build.sh package.json tsconfig.json -x '*.DS_Store'
fi
