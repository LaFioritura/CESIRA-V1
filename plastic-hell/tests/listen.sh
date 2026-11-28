#!/usr/bin/env bash
# Listening pack: render <seconds> of the brain+engine and encode an MP3 for A/B comparison.
# usage: plastic-hell/tests/listen.sh <label> [seconds=180] [seed=23] [personality=destroyer]
set -e
LABEL=${1:-current}; SECS=${2:-180}; SEED=${3:-23}; PERS=${4:-destroyer}
ROOT=$(cd "$(dirname "$0")/../.." && pwd); OUT="$ROOT/plastic-hell/reports"; mkdir -p "$OUT"
TMP=$(mktemp -d)
node "$ROOT/plastic-hell/tests/render-offline.mjs" "$SECS" "$SEED" "$PERS" "$TMP" | head -3
ffmpeg -v error -y -i "$TMP/plastic-hell-$PERS-$SEED.wav" -codec:a libmp3lame -b:a 192k "$OUT/$LABEL.mp3"
rm -rf "$TMP"; echo "→ $OUT/$LABEL.mp3"
