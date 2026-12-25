# 9334 사본 앱만 PID로 끈다
E=$(lsof -t -iTCP:9334 -sTCP:LISTEN); [ -z "$E" ] && exit 0
F=$(ps -o ppid= -p $E | tr -d ' '); kill $E $F 2>/dev/null; sleep 6
for p in $E $F; do kill -0 $p 2>/dev/null && kill -9 $p; done; echo stopped $E $F
