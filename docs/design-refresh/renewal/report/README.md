# 개편 시안 보고서 — 파일 나누기 규칙

보고서 하나(`index.html`)에서 **페이지 / 상황 / 폭(390·820·1400·세 폭 나란히)** 을 골라 봅니다.
B·C안은 2026-12-03 대표 지시로 제외했고(기록은 git f5e588bb), 지금은 A안(`a/`)만 있습니다.
칸 하나 = 페이지 × 상황. 폭은 따로 그리지 않고 **한 칸을 세 폭 창에 띄워 반응형으로** 보여 줍니다.

## 폴더

```
report/
  pages.js        페이지·상황 목록. 칸의 기준. 고치면 a/에 채워야 함
  core.js         칸 그리기 공통 코드(R.page, R.render, R.asset). 안 작성자는 고치지 않음
  frame.html      개발용 칸 보기: frame.html?k=a&p=inbox&s=empty
  index.src.html  보고서 틀(선택기·비교표·칸 현황)
  build.py        한 파일 보고서 만들기 → index.html (그림·코드 모두 안에 넣음, 5MB 이하 확인)
  check.mjs       칸 검사: node check.mjs a [페이지…] [--shots]
  phone-check.mjs 폰(390) 기준 검사: 16px 미만 글자·48px 미만 조작·8px 미만 간격·알림 가림·접기 눌림 (node phone-check.mjs a [페이지…] [--list] [--w=820])
  assets/         지금 앱 그림(직원 얼굴, 사무실 지도). R.asset('face-ryu.png')로만 부름
  a/              A안 폴더
    theme.css     색·부품·폭별 틀 CSS
    kit.js        부품 함수(R.shell, R.row, R.win …)
    <페이지id>.js 페이지 하나 = 파일 하나. 파일 이름은 pages.js 의 id 그대로
```

## 페이지 파일 쓰는 법

```js
(() => {
  R.page('inbox', {
    empty:   () => R.shell({ active: 'inbox', title: '결재함', body: '…' }),
    loading: () => …,
    // pages.js 에 적힌 상황 id를 빠짐없이
  });
})();
```

- 상황 함수는 **HTML 문자열 하나**를 돌려줍니다. 폭마다 다른 파일을 만들지 않습니다. 폭 차이는 `theme.css` 의 미디어 쿼리(768 / 1024 / 1400)로 냅니다.
- 창(다이얼로그)·알림은 `R.shell({ overlay: R.win(…) })` 처럼 틀 위에 겹칩니다.
- 칸 하나는 `core.js + theme.css + kit.js + 페이지 파일 하나`만 불러옵니다. **페이지 파일끼리 함수를 나눠 쓰지 말고**, 같이 쓸 코드는 `kit.js`에 둡니다. 페이지 전용 CSS는 페이지 파일 안 `<style>`에 두고 클래스 이름을 페이지 id로 시작합니다.
- 부품 함수는 `a/kit.js`에 모읍니다(`R.shell, R.row, R.rows, R.sec, R.tabs, R.btn, R.badge, R.chip, R.face, R.map, R.empty, R.skRows, R.loading, R.toast, R.banner, R.win, R.field, R.composer, R.saved`).
- 그림은 `R.asset()` 으로만 부릅니다(빌드 때 한 번만 넣기 위해). 외부 주소·외부 글꼴 금지.
- 공통 파일(`pages.js`, `core.js`, `index.src.html`, `build.py`, `check.mjs`)은 정리드가 고칩니다. 바꿔야 하면 정리드에게 알려 주세요.

- 안 폴더의 `.js`는 `kit.js`와 `<페이지id>.js`만 둡니다. 다른 이름이 있으면 `build.py`가 멈춥니다.
- 폭 규칙: 폰을 기본으로 쓰고 넓어질 때 `@media (min-width:768px)`·`1024px`·`1400px`만 더합니다. 실제 확인 폭은 390(폰) / 820(태블릿 구간) / 1400(넓은 PC 구간 시작)입니다. 숨김 도우미(`.pc-only` 등)만 `max-width` 767·1023·1399를 씁니다.
- 예시 자료(직원 이름·건수·시간)는 `kit.js` 한 곳(`R.sample`)에 두고 페이지 파일은 그것만 씁니다. 페이지마다 같은 직원이 다르게 나오지 않게 하기 위해서입니다.

## 완료 기준

- `node phone-check.mjs a` 마지막 줄 전부 0: 폰 글자는 `font-size:max(var(--fs-min),Npx)` 형태로 써서 폰에서 16px·줄 24px 아래로 안 내려가게, 직접 만든 체크·스위치·슬라이더는 role을 붙이고 라벨째 48×48 이상. 알림(`R.toast`)은 폰·태블릿(1023폭 이하)에서 본문(창이면 창 본문) 맨 위 띠로 바뀌므로 `R.win`보다 먼저 부릅니다.
- `node phone-check.mjs a --w=820` 알림 가림 0칸(태블릿에서도 알림이 설명·버튼을 덮지 않음).
- `node check.mjs a` 문제 0건: 빈칸 없음, 세 폭에서 가로 스크롤·글자 잘림·화면 밖 요소·스크립트 오류·외부 연결 없음.
- 일부러 줄인 글은 `.clamp2`/`.clamp3` + "더 보기" 버튼, 일부러 가로로 미는 곳(코드 비교·표)은 `.hscroll` 안에 둡니다. 검사가 잘림·화면 밖 검사에서 빼는 것은 `.hscroll`, `.clamp2`, `.clamp3`, `svg`, `.map`, `.pv-shot`, `.progress`, `.sk` 안쪽뿐입니다. 이 이름을 다른 뜻으로 쓰지 마세요.
- 검사는 배치만 봅니다. "오류 칸에 오류 문구가 있는지" 같은 상황의 뜻은 QA가 목록표(inventory.md 7번)와 대조해 확인합니다.
- 칸이 많으므로(약 200칸 × 3폭) 작업 중에는 `node check.mjs a today inbox`처럼 페이지를 지정해 돌립니다.
- 예시 자료(이름·건수·시간)는 시연용이라고 화면 어딘가(머리 보조 글)에 밝힙니다.

## 만들기

```
python3 build.py        # index.html 생성(크기 출력, 5MB 넘으면 실패)
node check.mjs a        # A안 칸 검사
```
