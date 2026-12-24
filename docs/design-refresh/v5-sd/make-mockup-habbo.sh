#!/bin/sh
# 시안 A 한 장 합치기 (render-mockup.mjs 다음에 실행). 결과: mockup-habbo.png
set -e
cd "$(dirname "$0")"
F=/System/Library/Fonts/AppleSDGothicNeo.ttc
BG='#EEEEEE'
PANEL='#DCDFE4'
T=mockup-a/tmp
mkdir -p $T

# 칸 하나: 그림 + 아래 설명 글씨, 둘레 여백
panel() { # 입력 출력 "설명"
  w=$(magick identify -format '%w' "$1"); h=$(magick identify -format '%h' "$1")
  [ "$w" -lt 260 ] && cw=260 || cw=$w
  magick "$1" -background "$PANEL" -gravity center -extent "$((cw + 40))x$((h + 30))" $T/_img.png
  magick -size "$((cw + 40))x" -background "$PANEL" -fill '#333' -font $F -pointsize 20 -gravity center caption:"$3" $T/_cap.png
  magick $T/_img.png $T/_cap.png -background "$PANEL" -gravity center -append -bordercolor "$PANEL" -border 12 "$2"
}
magick ref/bob-std-d2-s.png -background "$PANEL" -alpha remove -scale 400% $T/ref.png
panel $T/ref.png $T/p1.png "하보 공식 참고 (4배)"
panel mockup-a/se-4x.png $T/p2.png "SE 서기 (4배)"
panel mockup-a/dirs-4x.png $T/p3.png "4방향 서기 (4배)  SE · SW · NE · NW
SW·NW = SE·NE 좌우 반전 (하보 방식)"
panel mockup-a/walk-4x.png $T/p4.png "SE 걷기 4프레임 (4배)  0 내딛기 · 1 지나가기 · 2 반대 발 · 3 지나가기"
magick mockup-a/floor-1x.png -scale 300% $T/floor3.png
panel mockup-a/floor-1x.png $T/p5.png "1배 실제 크기
32×16 바닥 칸"
panel $T/floor3.png $T/p6.png "같은 장면 3배 (보기용) — 왼쪽 앞: 지금 앱 직원 · 가운데: 하보식 새 직원 · 오른쪽: 지금 앱 책상·의자
메모: 키 43px 기준 책상 높이(허리)는 맞음. 의자는 등받이가 어깨까지라 조금 작아 보임. 가구는 외곽선이 연해서 검정 외곽선 직원과 따로 놂"

magick -size 20x20 xc:"$BG" $T/gap.png
magick $T/p1.png $T/gap.png $T/p2.png $T/gap.png $T/p3.png -background "$BG" -gravity south +append +repage $T/r1.png
magick $T/p5.png $T/gap.png $T/p6.png -background "$BG" -gravity south +append +repage $T/r3.png
magick -background "$BG" -fill '#222' -font $F -pointsize 40 label:"시안 A — 하보 호텔식" $T/title.png
magick $T/title.png $T/gap.png $T/r1.png $T/gap.png $T/p4.png $T/gap.png $T/r3.png -background "$BG" -gravity northwest -append +repage -bordercolor "$BG" -border 30 -depth 8 mockup-habbo.png
rm -rf $T
magick identify mockup-habbo.png
