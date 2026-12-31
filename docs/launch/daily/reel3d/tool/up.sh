#!/bin/sh
# 앱을 띄우고 창이 열릴 때까지만 기다린다
R=${REEL_DIR:-/tmp/reel-3d}; nohup $R/tool/start.sh > $R/app.log 2>&1 < /dev/zero &
for i in $(seq 50); do curl -s 127.0.0.1:9334/json 2>/dev/null | grep -q '"url": "http' && sleep 2 && exit 0; sleep .5; done; echo 안뜸; tail $R/app.log
