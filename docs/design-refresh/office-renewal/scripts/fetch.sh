#!/bin/zsh
# 사용: fetch.sh 묶음이름... — pilot2/jobs.json의 타일 묶음을 pilot2/<이름>/tile_N.png 로 받는다 (없는 칸은 건너뜀)
cd "$(dirname $0)/../pilot2"
for n in "$@"; do
  id=$(python3 -c "import json;print(json.load(open('jobs.json'))['$n'])")
  mkdir -p $n
  for i in $(seq 0 15); do curl -sS -f -o $n/tile_$i.png "https://backblaze.pixellab.ai/file/pixellab-tiles/7e1cf05c-aa66-4778-aa02-17498f9e4058/$id/tile_$i.png" 2>/dev/null || rm -f $n/tile_$i.png & done
  wait; echo "$n $(ls $n | wc -l)"
done
