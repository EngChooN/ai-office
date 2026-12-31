# 스크린샷 폴더 규칙

## 사무실 모드 사진 (2026-12-30)

소개 페이지와 리드미는 사무실 모드가 기준이고, 업무 모드는 카드 한 장으로 보여 줍니다. 찍는 도구는 `docs/plans/site-office-mode/shots/`에 있습니다.

1. `app/`에서 소개용 화면 빌드: `PC_SHELL=1 npx vite build -c vite.mobile.config.mts --mode preview --outDir <폴더>/pc --emptyOutDir`
2. `node srv.mjs <폴더>` (5498번 포트)
3. `node shoot.mjs <저장폴더> [언어들] [light,dark] [장면들]` → `python3 encode.py <저장폴더>`
4. 링크 미리보기 그림은 `node og.mjs`

`grow=<회사 레벨>`은 자란 회사를 보여 줍니다(`app/src/renderer/mobile/preview/demoGrow.ts`).

라이트는 낮 2시 30분, 다크는 저녁 8시 30분으로 찍어서 사무실도 낮과 밤으로 보입니다.

| 파일 (`-dark` 짝) | 크기 | 장면 | 쓰는 곳 |
|---|---|---|---|
| `o-main` | 2160×1350 | 3D 사무실 전체 | 사이트 첫 화면(폰 폭에서는 가운데만 잘라 보임), 리드미 맨 위, 구조 데이터 |
| `o-chat` | 1440×900 | 사무실 옆에 연 전체 방 대화 | 사무실 모드 ①, 구조 데이터 |
| `o-ask` | 1200×750 | 대표실에서 기다리는 직원을 눌러 답하기 | 사무실 모드 ②, 구조 데이터 |
| `o-today` | 1200×750 | 상황판을 눌러 연 오늘의 업무 | 사무실 모드 ③ |
| `o-meet` | 1200×750 | 회의실을 눌러 연 회의 | 사무실 모드 ⑦ |
| `o-decor` | 1200×750 | 사무실 꾸미기 | 사무실 모드 ⑧ |
| `o-goal` | 1200×750 | 회사 옆 길가의 프로젝트 건물 (`grow=7`) | 사무실 모드 ④, 리드미 |
| `o-move` | 1200×750 | 새 건물의 천을 걷는 순간 (`grow=10`) | 사무실 모드 ⑤ |
| `o-paper` | 1200×750 | 펼친 회사 신문 (`grow=7&paper=1`) | 사무실 모드 ⑥ |
| `o-fun` | 1200×750 | 쉬는 직원들이 노는 휴게실 (`grow=7&fun=1`) | 사무실 모드, 소소한 재미 |
| `o-guest` | 1200×750 | 견학단·택배·가을 축제 날의 로비 (`grow=7&fun=1`, 날짜 2026-10-17) | 사무실 모드, 손님과 축제 |
| `o-dex` | 1200×750 | 가구 도감 (`grow=7&fun=1`) | 사무실 모드, 모으는 재미 |
| `today` | 1400×885 | 업무 모드의 오늘의 업무 | 업무 모드 카드 |

## 2.0 사진 (2026-12-20)

2.0 소개용 사진입니다. 기준은 `docs/plans/landing-readme-2.0/design.md`의 '촬영표 교체안'입니다. 찍는 도구는 `docs/plans/landing-readme-2.0/shots/tools/`에 있고, 쓰는 법은 그 폴더의 `README.md`에 있습니다. 가상 회사 '작은 온라인 가게'의 '이번 달 지출 정리' 이야기로 찍었습니다(`app/src/renderer/mobile/preview/demoData.ts`·`demoStory.ts`, 주소 `demo=<언어>`). 실제 회사 정보·실명·실제 경로가 나오면 안 됩니다.

| 파일 (`-dark` 짝) | 크기 | 장면 | 쓰는 곳 |
|---|---|---|---|
| `docs` | 1440×900 | 결과물 엑셀 미리보기, [열기]·[내려받기] | 달라진 점 ④, 구조 데이터 |
| `memo` | 1120×700 | 메모: 할 일 4줄, 진행 중·완료, [시키기] | 달라진 점 ③, 구조 데이터 |
| `errands` | 1120×700 | 업무 예시 모음 › 리서처의 심부름 카드 2×2 | 달라진 점 ⑤ |
| `phone-inbox` | 1170×2532 | 폰 결재함 › 기획 확인 (검토할 글 + [다시 요청]·[승인]) | 달라진 점 ⑦ (폭 220으로 통째로) |

### '이런 것도 있어요' 상세 창 사진 `more-*` (2026-12-20)

카드 12장 상세 창에 한 장씩 들어가는 사진입니다. 기준은 `docs/plans/site-intro/card-detail-content.md` §7, 찍는 도구는 `docs/plans/site-intro/shots/`(`shoot-more.mjs` + 장면 `scenes-a.mjs`·`scenes-b.mjs`, 변환 `encode-more.py`)입니다. 모두 1120×700(16:10), 한 장 150KB 이하, 4개 언어 × 밝음·어둠 = 96장.

`more-secretary`(m1) · `more-meeting`(m2) · `more-team`(m3) · `more-schedule`(m4) · `more-manual`(m5) · `more-knowledge`(m6) · `more-service`(m7) · `more-hire`(m8) · `more-quick`(m9) · `more-daily`(m10) · `more-usage`(m11) · `more-shop`(m12)

- 'Codex' 글자·돈 금액·다른 회사 로고 모양은 잘라 내거나 숨겨서 찍었습니다(글자를 바꿔 쓰지 않음). m8은 앱의 직원 추가 창이 GPT를 'Codex'로 적어서 Claude 선택지까지만 담았습니다.

- 폴더는 언어 코드(`ko`·`en`·`ja`·`zh`)이고, 4개 언어 모두 위 파일을 다 둡니다. 
- 라이트는 `이름.webp`, 다크는 `이름-dark.webp`. 페이지가 지금 모드에 맞는 쪽을 골라 보여 주고, 사진을 감싼 원본 링크도 같은 파일로 바꿉니다.
- 그 언어 파일이 없으면 **영어 → 한국어** 순으로 대신 보여 줍니다.
- 구조 데이터(`screenshot`) 목록은 `site/build-langs.mjs`의 `SHOTS`입니다.
- `og:image`(링크 미리보기)는 따로 만든 `assets/og.png`(1200×630, 도구는 위 `og.mjs`)를 씁니다. 바꾸면 주소 끝 `?v=` 번호도 올립니다.
- WebP 한 장은 330KB 이하.
- 파일을 늘리거나 줄이면 `node site/check-i18n.mjs`로 4개 언어 사진이 모두 있는지 확인합니다. 페이지가 쓰는 사진은 `data-shot`/`data-zoom` 이름에서 자동으로 찾습니다.

1.x 사진(`missions`·`shop`·`chat`·`inbox`·`board`·`secretary`·`phone-chat`·`pcs`·`feat-*`)과 건물 7단계 그림(`site/assets/building/`)은 2.0 개편 때 지웠습니다. 옛 찍는 법이 필요하면 git 기록(2026-12-20 이전 이 파일)을 보세요.

`thread`·`island`·`office`·`today-readme`는 사무실 모드 개편(2026-12-30) 때 지웠습니다.
