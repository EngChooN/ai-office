# 5번 지금 모습 찍기(가상 휴대폰). 사용: i05cap.sh 480 360  /  i05cap.sh 540 320
# 결과: 05-connect-by-place/before-*-<폭>.png, 칸 위치는 /tmp/phone-mock/u-<이름>-<폭>.xml
source ~/devtools/env.sh >/dev/null 2>&1
DEN=$1; W=$2
D=/Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/phone/05-connect-by-place
U=$(dirname "$0")/ui.sh
PKG=com.claudeoffice.remote.debug
t(){ xy=$(bash $U "$1"); [ -n "$xy" ] && adb shell input tap $xy; sleep 1.2; }
cap(){ adb exec-out screencap -p > $D/$1-$W.png; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml > /tmp/phone-mock/u-$1-$W.xml; echo "saved $1-$W"; }
fail(){ # $1 주소, $2 이름
  adb shell am force-stop $PKG; adb shell am start -n $PKG/com.claudeoffice.remote.MainActivity >/dev/null; sleep 5
  t "코드로 연결하기"; [ "$2" = before-fail ] && cap before-manual
  t "PC 주소"; adb shell input text "$1"; t "코드 (12자)"; adb shell input text ABCDEFGHJKLM; adb shell input keyevent 111; sleep 1
  t "연결하기"; sleep 28; cap $2
}
adb shell wm density $DEN; sleep 2
adb shell am force-stop $PKG; adb shell am start -n $PKG/com.claudeoffice.remote.MainActivity >/dev/null; sleep 5
cap before-start
fail 100.64.0.9 before-fail
fail 192.168.0.12 before-fail-wifi
