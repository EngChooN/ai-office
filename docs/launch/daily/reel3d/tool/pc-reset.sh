#!/bin/sh
# reset.sh에 더해 한장부와의 1:1 대화를 첫 질문·답만 남긴다. 인자: 남길 마지막 log id (예시 데이터 전용)
cd $(dirname $0); ./stop.sh >/dev/null || exit 1
sqlite3 ../data/office.db "delete from log where id>$1; delete from run; delete from chat where id>5; delete from task; update staff set session_id=null;"
./up.sh && ../n ready.mjs
