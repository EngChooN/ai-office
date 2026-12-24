#!/bin/sh
# 3단계 걷기·앉기 비교 한 장 (render-step3.mjs, sheet3.mjs 다음에 실행). 결과: step3-walk-sit-compare.png
# 윗줄 하보 공식 SE 걷기0~3·앉기(4배) / 아랫줄 새 SE 같은 순서 + 타자2(4배) / 오른쪽 새 NE 걷기·앉기(2배) / 맨 아래 1배 시트
set -e
cd "$(dirname "$0")"
F=/System/Library/Fonts/AppleSDGothicNeo.ttc
PANEL='#DCDFE4'
T=step3/tmp
mkdir -p $T
cell() { # 입력 출력 "설명" 폭 높이
  magick "$1" -background "$PANEL" -gravity center -extent ${4:-140}x${5:-200} $T/_i.png
  magick -size ${4:-140}x -background "$PANEL" -fill '#333' -font $F -pointsize 14 -gravity center caption:"$3" $T/_c.png
  magick $T/_i.png $T/_c.png -background "$PANEL" -append -bordercolor "$PANEL" -border 3 "$2"
}
magick -size 140x200 xc:"$PANEL" $T/empty.png
i=0; for f in wlk0 wlk1 wlk2 wlk3; do
  cell step3/ref-SE-$f-4x.png $T/r-$f.png "하보 걷기$i"
  cell step3/new-SE-$f-4x.png $T/n-$f.png "새 걷기$i · 차이0"
  cell step3/new-NE-$f-4x.png $T/e-$f.png "NE 걷기$i" 72 104
  i=$((i+1)); done
cell step3/ref-SE-sit0-4x.png $T/r-sit.png "하보 앉기"
cell $T/empty.png $T/r-sit1.png "(타자는 앉기에서)"
cell step3/new-SE-sit0-4x.png $T/n-sit0.png "새 타자1 · 차이0"
cell step3/new-SE-sit1-4x.png $T/n-sit1.png "새 타자2 · 손 1칸 들기"
for k in 0 1; do magick step3/new-NE-sit$k-4x.png -scale 50% $T/ns$k.png; cell $T/ns$k.png $T/e-sit$k.png "NE 타자$((k+1))" 72 104; done
for k in wlk0 wlk1 wlk2 wlk3; do magick step3/new-NE-$k-4x.png -scale 50% $T/e2-$k.png; cell $T/e2-$k.png $T/e-$k.png "NE 걷기${k#wlk}" 72 104; done
magick $T/r-wlk0.png $T/r-wlk1.png $T/r-wlk2.png $T/r-wlk3.png $T/r-sit.png $T/r-sit1.png +append $T/row1.png
magick $T/n-wlk0.png $T/n-wlk1.png $T/n-wlk2.png $T/n-wlk3.png $T/n-sit0.png $T/n-sit1.png +append $T/row2.png
magick -size 876x30 xc:'#EEEEEE' -fill '#222' -font $F -pointsize 17 -gravity west -annotate +6+0 '윗줄 하보 공식 SE(4배) · 아랫줄 새 SE(4배) · 차이 = 윤곽이 다른 칸 수' $T/title.png
magick $T/title.png $T/row1.png $T/row2.png -background '#EEEEEE' -gravity west -append $T/left.png
magick $T/e-wlk0.png $T/e-wlk1.png $T/e-wlk2.png +append $T/er1.png
magick $T/e-wlk3.png $T/e-sit0.png $T/e-sit1.png +append $T/er2.png
magick -size 234x30 xc:'#EEEEEE' -fill '#222' -font $F -pointsize 16 -gravity west -annotate +6+0 '새 NE(2배) · 모두 차이0' $T/etitle.png
magick $T/etitle.png $T/er1.png $T/er2.png -background '#EEEEEE' -gravity west -append $T/right.png
magick $T/left.png $T/right.png -background '#EEEEEE' -gravity north +append $T/top.png
# 맨 아래: 1배 시트 그대로(행 SE·NE, 열 서기·걷기0~3·타자1~2) + 2배
magick sheet/habbo-sheet.png -background "$PANEL" -alpha remove $T/s1.png
magick sheet/habbo-sheet.png -scale 200% -background "$PANEL" -alpha remove $T/s2.png
magick -size 500x -background '#EEEEEE' -fill '#222' -font $F -pointsize 15 caption:'아래: 스프라이트 시트 1배(왼쪽)·2배(오른쪽)
행 SE·NE / 열 서기·걷기0~3·타자1~2 / 셀 32×48' $T/sc.png
magick $T/s1.png $T/s2.png -background '#EEEEEE' -gravity south +append -bordercolor '#EEEEEE' -border 6 $T/srow.png
magick $T/top.png $T/sc.png $T/srow.png -background '#EEEEEE' -gravity west -append -bordercolor '#EEEEEE' -border 8 step3-walk-sit-compare.png
rm -rf $T
