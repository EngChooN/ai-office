#!/bin/sh
# start.sh before|after  — 빈 홈·빈 데이터 사본 앱 (9334)
V=$1; R=/tmp/aqsc/$V
cd /tmp/aqsc/$V/app
exec env -i HOME=/tmp/aqsc/home-$V USER=$USER LANG=ko_KR.UTF-8 TMPDIR=$TMPDIR SHELL=/bin/zsh PATH=/Users/joonyoung/.nvm/versions/node/v24.22.2/bin:/usr/bin:/bin:/usr/sbin:/sbin AI_OFFICE_USER_DATA=/tmp/aqsc/data-$V ./node_modules/.bin/electron-forge start -- --remote-debugging-port=9334 --use-mock-keychain
