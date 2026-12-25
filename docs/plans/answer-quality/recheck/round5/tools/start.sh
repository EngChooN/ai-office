#!/bin/sh
# start.sh new|old <port>
V=$1
cd /tmp/aqr5/wt-$V/app
exec env -i HOME=/tmp/aqr5/home-$V USER=$USER LANG=ko_KR.UTF-8 TMPDIR=$TMPDIR SHELL=/bin/zsh PATH=/Users/joonyoung/.nvm/versions/node/v24.22.2/bin:/usr/bin:/bin:/usr/sbin:/sbin AI_OFFICE_USER_DATA=/tmp/aqr5/data-$V ./node_modules/.bin/electron-forge start -- --remote-debugging-port=$2 --use-mock-keychain
