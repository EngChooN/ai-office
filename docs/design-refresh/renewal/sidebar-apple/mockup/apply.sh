#!/bin/zsh
# 사용: apply.sh 1|2|3|0 — 원래 index.css 끝에 안별 CSS를 붙이고 미리보기를 다시 빌드 (0 = 원래대로)
set -e
T=$(cd "$(dirname "$0")" && pwd)
APP=$(cd $T/../../../../../app && pwd)
CSS=$APP/src/renderer/index.css
[ -f $T/index.orig.css ] || git -C $APP show HEAD:app/src/renderer/index.css > $T/index.orig.css
cp $T/index.orig.css $CSS
case $1 in
  1) cat $T/rows.css $T/v1.css >> $CSS ;;
  2) cat $T/rows.css $T/v2.css >> $CSS ;;
  3) cat $T/rows.css $T/v1.css $T/v3.css >> $CSS ;;
esac
export PATH="$HOME/.nvm/versions/node/$(ls $HOME/.nvm/versions/node | grep '^v24' | tail -1)/bin:$PATH"
cd $APP && PC_SHELL=1 npx vite build -c vite.mobile.config.mts --mode preview 2>&1 | tail -1
