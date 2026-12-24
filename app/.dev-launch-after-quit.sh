#!/bin/sh
# 설치본 AI Office(pid $1)가 꺼지는 것을 기다렸다가 개발창(npm start)을 같은 데이터 폴더로 띄운다.
# 대표 지시(2026-12-07). 로그: /tmp/ai-office-dev.log
PID="$1"
export PATH="/Users/pc-2311001/.nvm/versions/node/v24.15.0/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd /Users/pc-2311001/flitto/poc/claude-office/app || exit 1
i=0
while kill -0 "$PID" 2>/dev/null; do
  sleep 1
  i=$((i+1))
  if [ "$i" -gt 1800 ]; then echo "[dev-launch] 30분 동안 설치본이 안 꺼져 그만둡니다" ; exit 2; fi
done
echo "[dev-launch] 설치본(pid $PID)이 꺼졌습니다. 잠금 파일이 풀리길 2초 기다린 뒤 npm start"
sleep 2
exec npm start
