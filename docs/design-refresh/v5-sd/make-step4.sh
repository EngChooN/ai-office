#!/bin/sh
# 4단계 연출 자세 비교 한 장(sheet4.mjs 다음 실행): step4-act-compare.png — 윗줄 SE · 아랫줄 NE, 열 7~25, 4배, 정장+단발 미리보기 색
cd "$(dirname "$0")"
export PATH=$HOME/.nvm/versions/node/v24.19.0/bin:$PATH
F=/System/Library/Fonts/AppleSDGothicNeo.ttc
T=step4/tmp-act; mkdir -p $T
node -e "const L=[];for(const d of ['SE','NE'])for(let k=7;k<26;k++)L.push({d,k,top:4,hair:2});console.log(JSON.stringify(L))" > $T/list.json
node cells4.mjs $T "$(cat $T/list.json)" 2>/dev/null
set -- carry carryWalk1 carryWalk2 carryWalk3 carryWalk4 handOver peek highFive1 highFive2 clap1 clap2 cup cupWalk1 cupWalk2 cupWalk3 cupWalk4 cupPut wave1 wave2
i=0; for lab in "$@"; do
  for r in 0 1; do n=$(printf %02d $((r*19+i)))
    magick $T/$n.png -background '#EEEEEE' -gravity south -splice 0x22 -font $F -pointsize 15 -fill '#222' -annotate +0+2 "$lab" -bordercolor '#EEEEEE' -border 3 $T/L$n.png
  done; i=$((i+1)); done
magick $T/L0[0-9].png $T/L1[0-8].png +append $T/r0.png
magick $T/L19.png $T/L2[0-9].png $T/L3[0-7].png +append $T/r1.png
W=$(magick identify -format %w $T/r0.png)
magick -size ${W}x34 xc:'#EEEEEE' -fill '#222' -font $F -pointsize 19 -gravity west -annotate +8+0 '4단계 연출 자세 15종 (걷기류 4장, 시트 열 7~25) · 윗줄 SE · 아랫줄 NE · 4배 · 정장+단발 미리보기 색' $T/t.png
magick $T/t.png $T/r0.png $T/r1.png -append step4-act-compare.png
mkdir -p step4/old && mv $T step4/old/act-$(date +%s)
