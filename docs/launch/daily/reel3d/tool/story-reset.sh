#!/bin/sh
# 예시 회사의 대화·업무·결과물을 비우고 게임 팀을 다시 꾸린 뒤 띄운다 (예시 데이터 전용)
cd $(dirname $0); ./stop.sh >/dev/null || exit 1
rm -rf ../game ../check; mkdir ../game
sqlite3 ../data/office.db "delete from chat; delete from task; delete from run; delete from log; delete from gallery; delete from approval_record; update staff set session_id=null, memory=null; update staff set approval_mode='ask' where name='최코드'; update setting set value='{}' where key='unreadReports'; update setting set value='[]' where key='pendingApprovals';"
./up.sh && ../n ready.mjs && ../n crew.mjs
