#!/bin/sh
# v2.1.0 작업본 앱을 새 빈 데이터로 띄운다 (CDP 9334, 화면 포트 5273). 대표 데이터·개발 창(9333·5173)과 따로다.
R=${REEL_DIR:-/tmp/reel-3d}; cd $R/wt/app
exec env -i HOME=$R/home USER=$USER LANG=ko_KR.UTF-8 TMPDIR=$TMPDIR SHELL=/bin/zsh PATH=$(ls -d /Users/*/.nvm/versions/node/v24*/bin | tail -1):/usr/bin:/bin:/usr/sbin:/sbin AI_OFFICE_USER_DATA=$R/data AI_OFFICE_VITE_PORT=5273 npm start -- -- --remote-debugging-port=9334 --use-mock-keychain --force-device-scale-factor=3 --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling
