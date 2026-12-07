#!/bin/sh
# 1c단계 비교 한 장 (render-step1c.mjs 다음에 실행). 결과: step1c-habbo-se-compare.png
set -e
cd "$(dirname "$0")"
F=/System/Library/Fonts/AppleSDGothicNeo.ttc
PANEL='#DCDFE4'
T=step1c/tmp
mkdir -p $T
panel() { # 입력 출력 "설명"
  h=$(magick identify -format '%h' "$1")
  magick "$1" -background "$PANEL" -gravity center -extent "200x$((h + 30))" $T/_img.png
  magick -size 200x -background "$PANEL" -fill '#333' -font $F -pointsize 17 -gravity center caption:"$3" $T/_cap.png
  magick $T/_img.png $T/_cap.png -background "$PANEL" -gravity center -append -gravity north -extent 200x$((h + 100)) -bordercolor "$PANEL" -border 10 "$2"
}
magick step1c/new-1x.png -background "$PANEL" -gravity center -extent 96x192 $T/new1.png
panel step1c/ref-4x.png $T/p1.png "하보 공식 참고 (4배)"
panel step1c/overlay-4x.png $T/p2.png "실루엣 겹침
회색 같음 · 빨강 참고만 · 파랑 새 그림만"
panel step1c/new-4x.png $T/p3.png "새 SE 서기 (4배)"
panel $T/new1.png $T/p4.png "1배 실제 크기"
magick $T/p1.png $T/p2.png $T/p3.png $T/p4.png -background '#EEEEEE' -gravity north +append -bordercolor '#EEEEEE' -border 8 step1c-habbo-se-compare.png
rm -rf $T
