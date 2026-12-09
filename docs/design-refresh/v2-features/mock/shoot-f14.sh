#!/bin/zsh
# f1·f4 시안 찍기. 사용: zsh shoot-f14.sh f1/a1-catalog.js [f1a_scene1]  (이름 생략 시 파일 첫 줄 // name: 값)
# 각 장면 파일 첫 줄 "// query: ..." 를 미리보기 쿼리로 쓴다. _common.js(+f1은 _data.js)를 앞에 붙인다.
HERE=${0:A:h}
SRC=$HERE/$1; NAME=$2
Q=$(head -1 $SRC | sed 's#^// query: *##')
TMP=/tmp/f14mk; mkdir -p $TMP
JS=$TMP/${NAME}.js
cat $HERE/f1/_common.js $HERE/f1/_data.js $HERE/f4/_f4.js $HERE/f4/_viewer-a.js $SRC > $JS
for s in pc ph; do for m in light dark; do
  node $HERE/base.mjs "$Q" $s $m $HERE/../shots/${NAME}_${s}_${m}.png $JS &
done; done; wait
