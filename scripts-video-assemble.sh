#!/usr/bin/env bash
# Assemble the Fiber PayLink demo video from screencast frame segments +
# title/closing cards. Run after scripts-video-demo.mjs and
# scripts-video-cards.mjs.
set -euo pipefail
cd "$(dirname "$0")"
FRAMES=/tmp/paylink-video-frames
CARDS=/tmp/paylink-cards
OUTDIR=demo
mkdir -p "$OUTDIR" "$FRAMES/encoded"

encode_segment() {
  local name="$1"
  ffmpeg -y -loglevel error -f concat -safe 0 -i "$FRAMES/$name/concat.txt" \
    -vf "scale=1280:800:flags=lanczos,fps=30" \
    -c:v libx264 -pix_fmt yuv420p -crf 20 -preset medium \
    "$FRAMES/encoded/$name.mp4"
  echo "encoded $name"
}

encode_card() {
  local png="$1" dur="$2" name="$3"
  ffmpeg -y -loglevel error -loop 1 -t "$dur" -i "$png" \
    -vf "scale=1280:800:flags=lanczos,fps=30" \
    -c:v libx264 -pix_fmt yuv420p -crf 20 -preset medium \
    "$FRAMES/encoded/$name.mp4"
  echo "encoded card $name"
}

for seg in 01-merchant-create 02-buyer-pay 03-merchant-sale 04a-platform-fee-link 04b-merchant-fee-paid; do
  encode_segment "$seg"
done
encode_card "$CARDS/title-card.png" 6 00-title
encode_card "$CARDS/closing-card.png" 10 05-closing

cat > "$FRAMES/encoded/final-concat.txt" <<'EOF'
file '00-title.mp4'
file '01-merchant-create.mp4'
file '02-buyer-pay.mp4'
file '03-merchant-sale.mp4'
file '04a-platform-fee-link.mp4'
file '04b-merchant-fee-paid.mp4'
file '05-closing.mp4'
EOF

ffmpeg -y -loglevel error -f concat -safe 0 -i "$FRAMES/encoded/final-concat.txt" \
  -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100 \
  -c:v copy -c:a aac -b:a 64k -shortest \
  "$OUTDIR/fiber-paylink-demo.mp4"

echo "=== final ==="
ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 "$OUTDIR/fiber-paylink-demo.mp4"
ls -lh "$OUTDIR/fiber-paylink-demo.mp4"
