#!/bin/sh
# 대화·업무만 처음으로 되돌리고 다시 띄운다 (예시 데이터 전용)
cd $(dirname $0); ./stop.sh >/dev/null || exit 1
sqlite3 ../data/office.db "delete from chat where id>5; delete from task; delete from run; update staff set session_id=null;"
./up.sh && ../n ready.mjs
