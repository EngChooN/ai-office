#!/bin/sh
# 5단계 머리 비교 한 장(sheet4.mjs 다음): step5-hair-compare.png — 윗줄 하보 공식(s 크기, 우리 칸 위치에 맞춤) · 아랫줄 우리 8종, 각 SE·NE, 머리·어깨(0~30줄), 4배
cd "$(dirname "$0")"
export PATH=$HOME/.nvm/versions/node/v24.19.0/bin:$PATH
F=/System/Library/Fonts/AppleSDGothicNeo.ttc
node look5.mjs step5/tmp-look/full.png 0 2>/dev/null
set -- "0 짧은 머리" "1 긴 머리" "2 단발 앞머리" "3 포니테일" "4 삐죽 머리" "5 풍성한 머리" "6 옆 가르마" "7 짧게 민 머리"
HR="105 891 890 834 165 575 145 125"
T=step5/tmp-look; i=0
for hr in $HR; do
  for r in 0 1; do for d in 0 1; do  # r 0 하보 · 1 우리, d 0 SE · 1 NE
    x=$(( (d*8+i) * 136 )); y=$(( r*200 + 4 ))
    magick $T/full.png -crop 136x124+$x+$y +repage $T/c$r$d.png
  done; magick $T/c${r}0.png $T/c${r}1.png +append $T/p$r.png; done
  lab=$(eval echo \${$((i+1))})
  W1=$(magick identify -format %w $T/p0.png)
  magick -size ${W1}x40 xc:'#EEEEEE' -font $F -gravity north -pointsize 15 -fill '#222' -annotate +0+2 "$lab" -pointsize 12 -fill '#666' -annotate +0+22 "하보 hr-$hr" $T/lab.png
  magick $T/p0.png $T/p1.png $T/lab.png -append -bordercolor '#EEEEEE' -border 4 $T/h$i.png
  i=$((i+1))
done
magick $T/h[0-7].png +append $T/row.png
W=$(magick identify -format %w $T/row.png)
magick -size ${W}x56 xc:'#EEEEEE' -fill '#222' -font $F -pointsize 19 -gravity northwest -annotate +10+6 '5단계 머리모양 8종 · 윗줄 하보 공식(축소 s 크기, 우리 칸 위치에 맞춤) · 아랫줄 우리(자체 제작, 정장 + 미리보기 색) · 칸마다 왼쪽 SE 앞 · 오른쪽 NE 뒤 · 4배' -pointsize 14 -fill '#555' -annotate +10+32 '하보 남자 머리(105·165·145·125)는 남자 몸이라 옷이 없습니다. 머리만 비교하세요.' $T/t.png
magick $T/t.png $T/row.png -append step5-hair-compare.png
