#!/bin/zsh
# 비교 그림 전부 만들기: zsh tools/make-compare.sh (mockup 폴더에서)
cd "$(dirname $0)/.." && mkdir -p compare
c() { python3 tools/compose.py "compare/$@" | tail -1; }
DLG="@370,180,660,560"; DONE="@330,60,740,800"
H=1000 c cmp-1-welcome.png "처음 설정 1단계 — 환영 (진단 P14)" "전 (지금)=s1-before-pc.png" "후=s1-after-pc.png"
H=1100 c cmp-2-pick.png "연습 고르기 창 — 고를 안 (기획서 §7-1)" "전 (지금)=s2-before-pc.png$DLG" "가 · 추천=s2-opt-a-pc.png$DLG" "나 · 둘 다 나란히=s2-opt-b-pc.png$DLG" "다 · 업무 연습만=s2-opt-c-pc.png$DLG"
H=1000 c cmp-3-done.png "끝 화면 (진단 P13)" "전 (지금)=s3-before-pc.png" "후=s3-after-pc.png"
H=1100 c cmp-3-tour.png "끝 화면 — 둘러보기를 언제 권할지 (§7-3)" "가 · 추천: 작은 글자 권유=s3-after-pc.png$DONE" "나 · 끝나면 한 번 묻기=s3-tour-opt-b-pc.png$DONE" "다 · 첫 직원 뒤 말풍선=s3-tour-opt-c-pc.png"
H=1100 c cmp-3-reward.png "끝 화면 — 보상 표기(§7-7) · 힌트 안내 줄(§7-4)" "가 · 추천: 코인=s3-after-pc.png$DONE" "나 · 회사 자금=s3-reward-opt-b-pc.png$DONE" "다 · 보상 없음=s3-reward-opt-c-pc.png$DONE" "§7-4 나 · 힌트 안내 한 줄=s3-hint-opt-b-pc.png$DONE"
H=1000 c cmp-4-task1.png "업무 연습 1단계" "전 (지금)=s4-before-pc.png" "후=s4-after-pc.png"
H=1000 c cmp-5-watch.png "업무 연습 — 구경 단계, 지도 모드 (진단 P3)" "전 (지금)=s5-before-pc.png" "후=s5-after-pc.png"
H=1000 c cmp-5-watch-work.png "업무 연습 — 구경 단계, 업무 모드" "전 (지금)=s5work-before-pc.png" "후=s5work-after-pc.png"
H=1000 c cmp-6-meeting1.png "회의 연습 1단계 (진단 P1)" "전 (지금)=s6-before-pc.png" "후=s6-after-pc.png"
for k t in a "사무실 (진단 P4)" b "비서 (진단 P5)" c "업무 보드 (진단 P8)"; do
  n=$([ $k = a ] && echo office || ([ $k = b ] && echo secretary || echo board))
  H=1000 c cmp-7$k-$n.png "화면 둘러보기 — $t" "전 PC=s7$k-before-pc.png" "후 PC=s7$k-after-pc.png" "전 폰=s7$k-before-phone.png" "후 폰=s7$k-after-phone.png"
done
SET=${SET:-"@0,400,900,480"}
H=1000 c cmp-9-settings-pc.png "안내 다시 보기 입구 — PC (§7-5)" "전 (지금)=s9-before-pc.png$SET" "가 · 추천: 기본 화면에 한 줄=s9-opt-a-pc.png$SET" "다 · 왼쪽 메뉴 단추=s9-opt-c-pc.png$SET" "나 · 모두 보기 › 앱 정보 안에만=s9-opt-b-pc-all.png@200,400,1000,480"
H=1300 c cmp-9-settings-phone.png "안내 다시 보기 입구 — 폰 (§7-5)" "전 (지금)=s9-before-phone.png" "가 · 추천=s9-opt-a-phone.png" "나 · 모두 보기 안에만=s9-opt-b-phone.png" "다 · 더보기 목록=s9-opt-c-phone.png"
