# 2.0 사용 영상 다시 만들기

결과: `v2-teaser-reel.mp4`(1080×1920, 34.9초) · 표지 `cover.jpg` · 장면·자막·소리 시각 `timeline.json`

1. 미리보기 만들기: `cd app && npx vite build -c vite.mobile.config.mts --mode preview --outDir /tmp/teaser/v2-live`
2. 그 폴더를 `localhost`로 띄운다 (`127.0.0.1` 말고).
3. `node record.mjs --url http://localhost:<포트>/…/mobile-preview.html` → `/tmp/teaser/rec`에 장면 3개
4. `node make-sound.mjs` → `audio/` (모두 계산으로 만든 소리. 남의 음원 없음)
5. `node edit.mjs` → 영상·표지

- 화면은 예시 회사(`demo=ko`)와 `story=live`(시키기를 누르면 착수→단계→완료 보고가 올라오는 예시)만 쓴다.
- 메모에서 업무 대화까지 가는 길(뒤로 → 대화 탭 → 운영팀 방)은 잘라 냈고, 보고가 올라오는 구간에는 "빨리 감기"를 적었다.
- 브라우저 배율(`--force-device-scale-factor=3`)을 빼면 녹화가 흐려지고 엑셀 표가 잘려 찍힌다.
