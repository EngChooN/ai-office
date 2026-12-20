# 사용: ui.sh "글자" → 그 글자 가진 노드 가운데 좌표 누르기
source ~/devtools/env.sh >/dev/null 2>&1
adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1
adb shell cat /sdcard/u.xml > /tmp/phone-mock/u.xml
python3 - "$1" <<'PY'
import re,sys
x=open('/tmp/phone-mock/u.xml').read(); t=sys.argv[1]
for m in re.finditer(r'<node [^>]*>', x):
    n=m.group(0)
    if f'text="{t}"' in n or f'content-desc="{t}"' in n:
        b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n).groups(); b=list(map(int,b))
        print((b[0]+b[2])//2,(b[1]+b[3])//2); break
PY
