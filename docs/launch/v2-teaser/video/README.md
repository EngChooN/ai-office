# 2.0 사용 영상 다시 만들기

결과: `v2-teaser-reel.mp4`(1080×1920, 약 35초) · 표지 `cover.jpg` · 장면·자막·소리 시각 `timeline.json`

1. 미리보기 만들기: `cd app && npx vite build -c vite.mobile.config.mts --mode preview --outDir /tmp/teaser/v2-live`
2. 그 폴더를 `localhost`로 띄운다 (`127.0.0.1` 말고).
3. `node record.mjs --url http://localhost:<포트>/…/mobile-preview.html` → `/tmp/teaser/rec`에 장면 3개
4. `node make-sound.mjs` → `audio/` (모두 계산으로 만든 소리. 남의 음원 없음)
5. `node edit.mjs` → 끝 화면(`ending.html` → `ending.png`)·영상·표지

- 화면은 예시 회사(`demo=ko`)와 `story=live`(시키기를 누르면 착수→단계→완료 보고가 올라오는 예시)만 쓴다.
- 메모에서 업무 대화까지 가는 길(뒤로 → 대화 탭 → 운영팀 방)은 잘라 냈고, 보고가 올라오는 구간에는 "예시 · 빨리 감기"를 적었다.
- 브라우저 배율(`--force-device-scale-factor=3`)을 빼면 녹화가 흐려지고 엑셀 표가 잘려 찍힌다.
- 화면 비율은 360×610이다. 안내 딱지(y 274)와 자막(y 348)을 인스타 위쪽 메뉴에 안 가리게 내리면서 폰 화면을 짧게 했다.
- '오늘의 업무' 목록과 엑셀 표는 `zoom`(확대판)으로 폰 앞에 크게 띄운다. 앱 화면의 자리가 바뀌면 `edit.mjs`의 `LIST`·`TABLE`·`THREAD`를 다시 잰다.
- 업무 대화 장면도 보고 카드 자리만 크게 띄운다. 머리 막대 뒤로 지나간 글자가 비쳐 제목과 겹치기 때문이다. 위 끝에 반쯤 걸린 줄은 `THREAD_COVERS`로 가린다. 다시 녹화하면 시각과 자리를 다시 잰다.
- 누름 표시는 누른 뒤 0.22초 안에 다 사라지고, 그다음에 실제로 눌린다(`record.mjs`의 `PRESS`).
