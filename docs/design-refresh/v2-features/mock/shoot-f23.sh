#!/bin/zsh
# f2·f3 시안 찍기: ./shoot-f23.sh f2a1 "view=manuals" mock/f2/a1.js  → shots/f2a_scene1_{pc,ph}_{light,dark}.png
# 공용(f23-common.js) + 장면 파일(여럿이면 "f3/b-common.js f3/b1.js"처럼 따옴표로)을 이어 붙여 base.mjs inject로 넣는다
cd "$(dirname "$0")"
id=$1; q=$2; src=$3
feat=${id[1,3]}; sc=${id[4]}
tmp=$(mktemp /tmp/f23-inject.XXXXXX)
cat f23-common.js ${=src} > "$tmp"
for size in pc ph; do for mode in light dark; do
  node base.mjs "$q" $size $mode "../shots/${feat}_scene${sc}_${size}_${mode}.png" "$tmp" &
done; done
wait
rm -f "$tmp"
