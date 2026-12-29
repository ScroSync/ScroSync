#!/bin/sh
# Renders the tutorial videos into ../public/tutorials: <slug>.mp4, <slug>.jpg and <slug>.vtt.
# Usage: ./render.sh [slug ...]            all four when no slug is given
#        QUALITY=draft ./render.sh mark-watched    quick look
#        CRF=30 ./render.sh mark-watched           smaller file
set -eu
cd "$(dirname "$0")"
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1
out=../public/tutorials
mkdir -p "$out" renders
[ $# -gt 0 ] || set -- connect-a-service mark-watched import-history self-host

for slug in "$@"; do
  poster=$(sed -n 's/.*data-poster="\([0-9.]*\)".*/\1/p' "$slug.html")
  node captions.mjs "$slug.html" > "$out/$slug.vtt"
  # A near lossless master first, then one encode for the web: size can be tuned without a new render.
  npx --yes hyperframes@0.10.80 render "$PWD" -c "$slug.html" -q "${QUALITY:-looks}" --crf 12 --quiet -o "$PWD/renders/$slug.mp4"
  ffmpeg -v error -y -i "renders/$slug.mp4" -an -c:v libx264 -preset slow -tune animation -crf "${CRF:-27}" -g 60 -pix_fmt yuv420p -movflags +faststart "$out/$slug.mp4"
  ffmpeg -v error -y -ss "$poster" -i "renders/$slug.mp4" -frames:v 1 -update 1 -q:v 3 "$out/$slug.jpg"
done
