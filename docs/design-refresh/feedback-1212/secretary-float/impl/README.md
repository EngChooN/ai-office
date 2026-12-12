# 비서창 실제 코드 캡처 (impl)

CSS 주입 없이 지금 앱 코드(`?view=panel`)를 그대로 찍습니다. 데이터 주입·테마·창 크기(400×760 @2x)는 `../before-after/lib.mjs`와 같은 방식이고, 데이터는 `../options/out/snap.json`(앱 스냅샷 사본)을 씁니다.

## 1. 렌더러 서버 띄우기 (5191, 5173은 쓰지 않음)

```
cd /private/tmp/ao-sec/app && node_modules/.bin/vite -c ../docs/design-refresh/feedback-1212/secretary-float/impl/vite.5191.config.mts
```

`vite.5191.config.mts`는 `app/vite.renderer.config.mts`를 그대로 가져와 포트 5191과 캐시 폴더(`/tmp/ao-sec-vite-cache`)만 바꿉니다. `app/node_modules`가 메인 저장소로 링크돼 있어서, 캐시를 안 바꾸면 메인 저장소 5173 서버의 `node_modules/.vite`를 덮어씁니다. 서버를 끌 때는 PID로 끕니다(`lsof -ti tcp:5191`으로 찾아 `kill <PID>`).

## 2. 찍기·모으기

```
node capture.mjs            # 맥 유리 창 (hasGlass=true → pet-panel-glass)
GLASS=0 node capture.mjs    # 맥이 아닌 불투명 창 (둥근 모서리·테두리)
node compose.mjs            # dark-sheet.png, light-sheet.png
```

- 환경변수: `BASE_URL`(기본 http://localhost:5191), `GLASS`(0/1, 기본 1), `MODES`(기본 dark,light), `SNAP`(데이터 경로), compose는 `KINDS`(기본 glass,solid)
- 출력: `shots/{glass|solid}-{dark|light}-{1-ask-bottom|2-ask-mid|3-ask-top|4-work|5-approvals}.png`
- 장면: ① 묻기 처음 연 화면(맨 아래) ② 묻기 중간 스크롤 ③ 묻기 맨 위 ④ 맡기기 ⑤ 결재(스냅샷에 결재 1건 + 끝난 일 카드)
- sheet: 모드마다 한 장. 윗줄 유리 창, 아랫줄 불투명 창(찍은 것만 들어감)

## 한계
- 맥 운영체제 유리의 바탕화면 비침은 브라우저로 못 그립니다. 창 뒤에 비슷한 색 그라데이션을 깔고 판 색 58%만 겹쳤습니다.
- 앱 코드를 다른 사람이 수정 중일 때 찍으면 그 순간 상태가 찍힙니다(예: 입력칸이 잠깐 빠진 화면). 이상하면 다시 찍으세요.
