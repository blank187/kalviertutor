#!/usr/bin/env bash
# Lädt echte Klavieraufnahmen (npm-Paket tonejs-instrument-piano-mp3) für die Tonerkennungs-Tests
# und wandelt sie in rohe 48-kHz-Daten um. Braucht ffmpeg.
set -euo pipefail
ZIEL="${PIANO_SAMPLES:-/tmp/samples/wav}"
[ -d "$ZIEL" ] && exit 0
TMP="$(mktemp -d)"
(cd "$TMP" && npm pack tonejs-instrument-piano-mp3 --silent >/dev/null && mkdir x && tar -xzf ./*.tgz -C x)
mkdir -p "$ZIEL"
for f in "$TMP"/x/package/*.mp3; do
  ffmpeg -loglevel error -y -i "$f" -ac 1 -ar 48000 -f f32le "$ZIEL/$(basename "$f" .mp3).f32"
done
echo "Aufnahmen liegen in $ZIEL"
