#!/bin/sh
# 9334·5273을 잡은 프로세스 중 이 작업 폴더 것만 PID로 끈다 (TERM으로 안 꺼지면 KILL)
R=${REEL_DIR:-/tmp/reel-3d}
for P in $(lsof -nP -tiTCP:9334 -tiTCP:5273 -sTCP:LISTEN | sort -u); do
  ps -o command= -p $P; lsof -a -p $P -d cwd -Fn | grep -q "$R" || { echo "다른 앱이라 두었음 $P"; continue; }
  kill $P; sleep 1; kill -0 $P 2>/dev/null && kill -9 $P
done
# 앱을 끊으면 일하던 직원(claude)이 남아 계속 돈다. 이 작업 폴더에서 돌던 것만 끈다
for P in $(lsof -nP -d cwd -Fpn 2>/dev/null | awk -v r="$R" '/^p/{p=substr($0,2)} /^n/{if(index($0,r"/game")||index($0,r"/shop")) print p}'); do case "$(ps -o command= -p $P)" in *claude-agent-sdk*) kill $P; echo "남은 직원 끔 $P";; esac; done
for i in $(seq 12); do lsof -nP -tiTCP:9334 -tiTCP:5273 -sTCP:LISTEN >/dev/null || exit 0; sleep .25; done; echo "안 꺼짐"; exit 1
