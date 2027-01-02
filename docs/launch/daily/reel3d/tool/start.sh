#!/bin/sh
# v2.1.0 작업본 앱을 새 빈 데이터로 띄운다 (CDP 9334, 화면 포트 5273). 대표 데이터·개발 창(9333·5173)과 따로다.
R=${REEL_DIR:-/tmp/reel-3d}
# REEL_NOW='2027-01-04 08:50'이면 앱의 날짜를 그때로 옮긴다 (작업본의 src/main/reelNow.ts, 화면은 clock.mjs)
O=0; [ -n "$REEL_NOW" ] && O=$((($(date -j -f '%Y-%m-%d %H:%M' "$REEL_NOW" +%s) - $(date +%s)) * 1000)); echo $O > $R/offset
cd $R/wt/app
exec env -i HOME=$R/home USER=$USER LANG=ko_KR.UTF-8 TMPDIR=$TMPDIR SHELL=/bin/zsh PATH=$(ls -d /Users/*/.nvm/versions/node/v24*/bin | tail -1):/usr/bin:/bin:/usr/sbin:/sbin AI_OFFICE_USER_DATA=$R/data AI_OFFICE_VITE_PORT=5273 REEL_OFFSET=$O npm start -- -- --remote-debugging-port=9334 --use-mock-keychain --force-device-scale-factor=3 --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling
