# 2.0 소개 사진 촬영 도구

1. 미리보기 빌드 (Node 24, `app/`에서)
   - PC: `PC_SHELL=1 npx vite build -c vite.mobile.config.mts --mode preview --outDir /tmp/site2-shots/pc --emptyOutDir`
   - 폰: `npx vite build -c vite.mobile.config.mts --mode preview --outDir /tmp/site2-shots/phone --emptyOutDir`
2. 촬영: `node shoot.mjs [ko,en,ja,zh] [장면,...] [light,dark]` → `/tmp/site2-shots/raw/`. 장면 정의는 `scenes.mjs`. 다른 언어에 한글·실제 경로·개발 용어가 보이면 끝에 적어 줌.
3. 변환: `python3 encode.py [장면,...]` → `site/assets/screens/<언어>/`. WebP 품질 82, 330KB 넘으면 5씩 낮춤.
4. 링크 미리보기: `node og.mjs` → `site/assets/og.png` (today.ko 라이트 원본 사용).

- 시각은 2026-12-21(월) 14:30으로 고정(`lib.mjs`), 처음 안내·폰 확인 창·말풍선 안내는 끄고 찍습니다.
- `office`는 캔버스의 이름표·말풍선을 숨기고 ko로 한 번 찍어 4개 언어에 복사합니다.
- `probe2.mjs`는 자리 보기용(배율 1) 시험 촬영입니다.
