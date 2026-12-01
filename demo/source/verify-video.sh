#!/usr/bin/env bash
set -euo pipefail

video="${1:-$(cd "$(dirname "$0")/.." && pwd)/vendorpay-guard-demo.mp4}"
qa_dir="$(dirname "$video")/qa"
mkdir -p "$qa_dir"

ffprobe \
  -v error \
  -show_entries format=duration,size,bit_rate,format_name \
  -show_entries stream=index,codec_name,codec_type,width,height,r_frame_rate,sample_rate,channels,pix_fmt \
  -of json \
  "$video" > "$qa_dir/ffprobe.json"

duration="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$video")"
awk -v d="$duration" 'BEGIN { if (d < 120 || d > 300) { exit 1 } }'

for timestamp in 8 24 48 70 94 118 142 166 190; do
  ffmpeg -v error -ss "$timestamp" -i "$video" -frames:v 1 -y "$qa_dir/frame-${timestamp}.png"
done

sha256sum "$video" > "$qa_dir/video.sha256"
ffmpeg -v error -i "$video" -f null -
printf 'Verified duration=%ss\n' "$duration"
