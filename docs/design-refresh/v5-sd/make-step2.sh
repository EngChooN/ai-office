#!/bin/sh
# 2단계 4방향 비교 한 장 (render-step2.mjs 다음에 실행). 결과: step2-4dir-compare.png
# 윗줄 하보 공식 SE·SW·NE·NW(4배) / 아랫줄 새 그림(4배) / 오른쪽 1배 4방향 + NE 실루엣 겹침
set -e
cd "$(dirname "$0")"
F=/System/Library/Fonts/AppleSDGothicNeo.ttc
PANEL='#DCDFE4'
T=step2/tmp
mkdir -p $T
cell() { # 입력 출력 "설명"
  magick "$1" -background "$PANEL" -gravity center -extent 120x200 $T/_i.png
  magick -size 120x -background "$PANEL" -fill '#333' -font $F -pointsize 15 -gravity center caption:"$3" $T/_c.png
  magick $T/_i.png $T/_c.png -background "$PANEL" -append -bordercolor "$PANEL" -border 4 "$2"
}
for d in SE SW NE NW; do
  cell step2/ref-$d-4x.png $T/r-$d.png "하보 $d"
  cell step2/new-$d-4x.png $T/n-$d.png "새 $d"
done
magick $T/r-SE.png $T/r-SW.png $T/r-NE.png $T/r-NW.png +append $T/row1.png
magick $T/n-SE.png $T/n-SW.png $T/n-NE.png $T/n-NW.png +append $T/row2.png
magick -size 520x30 xc:'#EEEEEE' -fill '#222' -font $F -pointsize 17 -gravity west -annotate +6+0 '윗줄 하보 공식 참고(4배) · 아랫줄 새 그림(4배)' $T/title.png
magick $T/title.png $T/row1.png $T/row2.png -background '#EEEEEE' -gravity west -append $T/left.png
# 오른쪽: 1배 4방향 + NE 겹침(2배)
magick step2/new-SE-1x.png step2/new-SW-1x.png step2/new-NE-1x.png step2/new-NW-1x.png -background "$PANEL" +append -gravity center -extent 110x60 $T/one.png
magick -size 110x -background "$PANEL" -fill '#333' -font $F -pointsize 14 -gravity center caption:"1배 SE·SW·NE·NW" $T/onec.png
magick step2/overlay-NE-2x.png -background "$PANEL" -gravity center -extent 110x100 $T/ov.png
magick -size 110x -background "$PANEL" -fill '#333' -font $F -pointsize 13 -gravity center caption:"NE 실루엣 겹침
회색 같음
빨강 참고만
파랑 새 그림만" $T/ovc.png
magick $T/one.png $T/onec.png $T/ov.png $T/ovc.png -background "$PANEL" -append -bordercolor "$PANEL" -border 6 $T/right.png
magick $T/left.png $T/right.png -background '#EEEEEE' -gravity north +append -bordercolor '#EEEEEE' -border 8 step2-4dir-compare.png
rm -rf $T
