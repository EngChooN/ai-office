#!/bin/bash
# 장면마다 가운데·끝 한 장씩 뽑아 한 장으로: sheet.sh <폴더 이름>
cd ${REEL_DIR:-/tmp/reel-3d}/rec/edit-$1; F=/opt/homebrew/bin/ffmpeg; rm -f q-*.png; i=10
for s in $2; do for e in 1.0 0.1; do $F -loglevel error -y -sseof -$e -i $s.mp4 -frames:v 1 -vf scale=432:-1 q-$i.png & i=$((i+1)); done; done; wait
$F -loglevel error -y -start_number 10 -i q-%d.png -vf tile=5x4 -frames:v 1 ../../work/sheet.png
