# 도트 게임 테마 — 설계안 A (최가독: 가독성·단순함·기존 부품 재활용)

> 2026-12-08 · 입력: `handoff.md`, `game-theme-3.html`, 현재 `app/src/renderer` 구조. 박패턴 안과 합의하지 않은 독립안. 코드는 고치지 않음.

## 0. 한 줄 원칙
**"색·모서리·글꼴은 토큰 한 곳에서 갈아끼우고, 틀 그림은 CSS 클래스 7개로 정의해, 이미 있는 공용 부품(Button·Card·Dialog 등)의 클래스 문자열만 바꾼다."** 화면(features) 파일 수백 개를 하나씩 고치지 않는다.

## 현재 구조 (확인한 것)
- 색: `index.css` 47줄 `:root`(밝게), 251줄 `[data-mode='dark']`(어둡게) 토큰. 전환은 `<html data-mode>` (`index.html` 부팅 스크립트 + `lib/uiTheme.ts`) — **이미 있으니 그대로 쓴다**.
- 모서리: `--r-card: 36px`, `--r-pill: 999px` 토큰 → Button·Card가 `rounded-(--r-pill)`/`--r-card`로 참조. 토큰만 0으로 바꾸면 둥글림이 한 번에 사라진다.
- 공용 부품 13개: `components/ui/{button,card,dialog,input,segmented,badge,chip,…}.tsx`.
- 글꼴: `--font-sans`(애플 계열) 한 줄(index.css 324), body 에서만 지정. Galmuri는 저장소에 없음.
- 화면 틀: `App.tsx` `DesktopShell`(위 44px 줄 + `Sidebar` + 본문 + `StaffPanel`), 폰은 `PhoneShell`. 메뉴 묶음 데이터는 `features/navGroups.ts`(14묶음, 주요 5개).
- 좁은 화면 변형: `compact`(<1000px), `phone:`(모바일 빌드). 820px 기준은 아직 없음.

## ① 색 토큰 — 위치와 방식
- **위치: `index.css` 두 블록(`:root`, `[data-mode='dark']`)만.** 새 파일·새 전환 장치를 만들지 않는다.
- **방식: 기존 토큰 이름은 그대로 두고 값만 시안 색으로 교체.** 그러면 이미 `bg-(--surface)`, `text-(--text-2)` 등을 쓰는 모든 화면이 따라온다.

| 시안 이름 | 기존 토큰에 넣기 | 비고 |
|---|---|---|
| 글자 ink | `--text` | |
| 보조 글자 | `--text-2`, `--text-3` | 밝게 #8a5a32는 대비 확인 필요(⑦) |
| 구분선 | `--line` | |
| 속지 | `--surface` (`--surface-2`는 속지보다 한 단계 어두운 값으로 파생) | |
| 바깥 바탕 | `--page` (`--page-glow`는 `none`) | 도트 반복 그림은 ②의 `--px-void` |
| 강조(주 버튼) | `--primary-fill` (+ hover/press는 ±8% 명도) | 주 버튼 글자는 흰색 아닌 ink → `--primary-foreground` 값 변경 |
| 진행/대기/오류 | `--ok/--ok-bg`, `--wait/--wait-bg`, `--err/--err-bg` | 이미 같은 이름 |
| 고른 칸 테두리 | **새 토큰 `--pick`** | 기존에 없는 개념이라 1개만 추가 |
| 진척 막대 / 사용량 막대 | **새 토큰 `--bar`, `--bar-hi`, `--bar-lo`, `--bar-usage`** | 시안 3색 그라데이션용 |

- 같이 바꿀 것(전부 같은 두 블록 안):
  - `--r-card`·`--r-pill`·dialog 반경 → `0` (둥글림 제거, 한 줄씩).
  - `--shadow-card` 등 → 흐림 없는 계단 그림자 `3px 3px 0 var(--line)` 형태.
  - `--glass-*`, `--backdrop-blur`, `--head-blur-bg` → 불투명 단색, 블러 `none` (도트와 유리는 어울리지 않음).
- **`shared/uiTheme.ts`의 `WINDOW_BG`**(창 깜빡임 방지 바탕)도 새 `--page` 값으로 같이 고친다(index.css 주석이 이미 요구).
- 밝게/어둡게 설정 UI·저장은 그대로. 시안의 해/달 아이콘 버튼은 기존 `uiMode` 설정을 누르는 것으로 연결(새 상태 없음).
- 이유: 토큰 이름을 지키면 "화면 몇 개가 새 색을 놓친다"는 위험이 구조적으로 사라지고, 되돌리기도 두 블록 복원 한 번이다.
- 한계: 기존 화면이 `rounded-full` 같은 **하드코딩 클래스**를 쓴 곳은 토큰만으로 안 바뀐다 → ⑥ 3단계에서 `rounded-` 사용처를 한 번 훑는다.

## ② 도트 틀 공용 부품 (border-image 9칸 · 3배 · pixelated)
**React 컴포넌트를 새로 만들지 않고 CSS 클래스 7개로 정의**한다. 틀은 요소 하나에 클래스를 붙이면 끝이고, 이미 있는 부품이 그 클래스를 품는다.

```
index.css (새 절 "도트 틀")
.px { image-rendering: pixelated; border-style: solid; border-radius: 0;
      border-image-source: var(--px-src); border-image-slice: var(--px-slice);
      border-image-width: var(--px-w); border-image-repeat: stretch; /* 9칸 중 가운데·변 늘리기 */ }
.px-panel { --px-src: var(--px-panel); --px-slice: 6;  --px-w: 18px; border-width: 18px; }
.px-sub   { --px-src: var(--px-sub);   --px-slice: 3;  --px-w: 9px;  border-width: 9px; }
.px-slot, .px-slot-on, .px-btn, .px-btn2, .px-plate  /* 모두 slice 3, 9px */
.px-btn:active { border-image-source: var(--px-btn-down); } /* + 안쪽 글자 3px 내림 */
```
- 그림 선택은 **변수 한 줄로 밝게/어둡게 전환**: `:root{ --px-panel:url(…t1-panel.png) … }`, `[data-mode='dark']{ --px-panel:url(…t3-panel.png) … }`. 클래스 정의는 한 벌.
- 3배·정수 배율: 시안 그림 두께(18/12/…)를 `border-image-slice` 값으로, 화면 두께(18/9)를 `border-width`로 두면 정확히 3배라 번짐이 없다. 흐려지면 `image-rendering: pixelated`가 막는다.
- 그림 파일: 시안 `assets/t1-*`, `t3-*`(밝게·어둡게)와 아이콘 12종을 `renderer/assets/pixel/`로 복사. Vite가 import 해시로 묶으므로 폰 빌드도 같은 경로.
- **기존 부품에 입히는 방법(핵심)**
  - `Button` default → `px-btn`, secondary/outline → `px-btn2`, ghost는 틀 없음(글자만). `rounded-*`·`bg-*` 제거.
  - `Card` → `px-sub`, 큰 창 `Dialog` → `px-panel`, `Input`/`Textarea` → `px-sub`(안쪽 `--surface`).
  - 도구 칸·이름판은 새 부품이 아닌 **그 자리를 그리는 컴포넌트(Sidebar 항목, 이름판)에 `px-slot`/`px-plate`** 클래스.
- 새로 만드는 것: CSS 클래스 7개 + 변수 세트뿐. 컴포넌트 신설 없음(한 번씩만 쓰는 곳에 래퍼를 만들지 않음).
- 한계: border-image는 **테두리 안쪽 여백이 고정**(9/18px)이라 작은 칩(`Badge`, `Chip`)에는 너무 두껍다 → 칩·배지·스위치는 틀 없이 **색 칸 + 1칸(3px) 단색 테두리**로 가고 틀은 큰 면에만 쓴다(시안과 같은 구분).

## ③ Galmuri 글꼴
- 글꼴 파일: Galmuri11, Galmuri14(woff2)를 `renderer/assets/fonts/`에 둔다. SIL OFL이라 앱에 포함 가능 — **라이선스 문구 파일을 같은 폴더에 함께 둔다**.
- `index.css` 맨 앞에 `@font-face` 2개(`font-display: swap`) → 토큰:
  - `--font-sans`: `'Galmuri11', <기존 목록>` (기존 목록을 뒤에 남겨 **글자가 비면 이전 글꼴로 대체**).
  - `--font-title`: `'Galmuri14', var(--font-sans)` → `Page` 제목·창 머리에만.
- body `letter-spacing: -0.2px` → `0`(도트 글꼴은 자간을 줄이면 깨짐). `word-break: keep-all`은 유지.
- 글자 크기: 본문 13, 대화창 15, 작은 글 11 — 기존 `text-sm/xs/base` 토큰을 `@theme`에서 이 값으로 재지정(클래스 이름은 그대로).
- 오프라인 Electron이라 외부 요청이 없고, 폰 빌드도 같은 CSS를 쓴다. 용량 증가(2개 합 수백 KB로 추정 — 실제 파일 크기 확인 필요).
- **열린 질문(정리드·대표):** 긴 문서 화면(매뉴얼·보고서·지식)도 도트 글꼴로 할지. 추천: 문서 본문 영역에만 `.font-doc`(기존 `--font-sans-ui` 유지) 선택지를 열어 두되, **이번 단계에서는 모두 Galmuri**(시안 확인 범위가 채팅까지).

## ④ 첫 화면·채팅 화면 배치
### 먼저 확인할 것(입력 부족)
- 시안의 "첫 화면"이 현재 어느 `View`인지: 첫 화면은 `today`(오늘의 업무), 사무실 그림은 `map`이다. 시안은 둘을 합친 모습 → **합칠지 `today`에 사무실 그림을 넣을지 결정이 필요.** 추천(정리드가 확정): `today`를 시안 홈으로 만들고 `OfficeMap`을 그대로 끼운다.
### 첫 화면 방법
- 새 파일 `features/home/GameHome.tsx` 하나가 **CSS grid 영역(`grid-template-areas`)만 정의**하고, 안은 기존 부품을 그대로 넣는다:
  - 이름판+층 버튼 → 새로 그림(작음). 시계 창(날짜·시간·Lv·코인) → 새로 그림, 값은 store에 있는 것을 쓰고 없는 값은 "—"(연결 방식은 개발 판단, handoff 4번).
  - 가운데 → 기존 `OfficeMap`. 오른쪽 퀘스트 290px → 기존 `TodayPage` 목록 부품(`today/parts.tsx`). 대화창(결재) → 기존 `ApprovalBand`/`PendingDetail`. 아래 → 도구 칸 줄.
- **도구 칸 줄 = `Sidebar` 대체.** `navGroups.ts`의 `isMain` 5개 + 사무실·회의·직원·설정 등으로 **8칸**을 만들고 나머지는 칸 하나("더보기")에서 연다. 칸의 숫자 키(1~8), 알림 수는 기존 inbox 개수 사용. 시안과 달리 14묶음이라 칸 배정(어느 8개인지)을 확정해야 함 → **정리드가 정할 쟁점**(추천: today·talk·work·inbox·results·map·meeting·config, 나머지는 더보기).
- 화면 전환 틀(`DesktopShell`)은 구조 유지: 위 44px 끌기 줄은 창 버튼 때문에 필요 → 이름판을 그 줄 아래로. `StaffPanel`은 기존대로(오른쪽 겹침 방식 `compact` 유지).
### 820px 이하
- 한 번의 `@media (width < 820px)`로 **grid-template-areas만 바꾼다**: 이름판 → 시계 → 그림 → 대화창 → 퀘스트 → 도구 칸 한 열. 도구 칸 줄은 `overflow-x: auto; scroll-snap`로 가로 넘김, 칸 크기 66→54.
- 새 custom-variant `stack` = `(width < 820px) 또는 phone 배치`를 `index.css` 맨 위 변형 목록에 추가해, 데스크톱 창이 좁아진 경우와 폰을 **같은 규칙**으로 처리(두 군데 중복 안 함). 폰의 `PhoneShell`은 그대로 쓰고 안쪽 부품만 틀을 입는다 — 폰 쪽 구조 개편은 이번 범위 밖.
### 채팅 화면
- 레이아웃은 **바꾸지 않고 껍데기만 입힘**(`ChatPage.tsx` 1513줄을 다시 짜지 않는다):
  - 위 탭(`NavTabs`) → 아이콘 탭, 고른 탭은 `translate-y-[6px]` + 창 틀과 이어지게(탭 아래 틀선 가림).
  - 왼쪽 방 목록(`ChatRoomList`) → `px-slot` 행. 말풍선 → `px-sub`. 내 말풍선 → `px-btn` 그림.
  - 말풍선·방 목록은 한 곳(`talkKit.tsx`, `ChatRoomList`)에 클래스만 얹으면 되는지 구현 때 확인.
- 이유: 가장 큰 화면을 새로 짜면 회귀 위험이 크다. 시안 의도(틀·색·탭)는 클래스로 충분히 맞는다.

## ⑤ 밤 모드 사무실 그림 — 임시 처리
- `[data-mode='dark'] .office-map-stage canvas { filter: brightness(.6); }` **CSS 한 줄**(실제 래퍼 클래스는 구현 때 `OfficeMap.tsx`에서 확인). Phaser·장면 코드는 건드리지 않는다.
- 시안의 "불빛 겹침"은 이번엔 생략(임시 — 밤 그림이 오면 이 규칙을 지우고 그림만 교체). 코드 옆에 `TODO(밤 그림 도착 시 삭제)` 주석 한 줄.
- 한계: 직원·글자도 같이 어두워진다(캔버스 전체 필터). 임시이므로 수용. 안 되면 캔버스 바깥 겹침 `div`(검은 40% 반투명)로 바꾸는 대안이 있다.

## ⑥ 바뀌는 파일과 단계 순서
| 단계 | 내용 | 파일 |
|---|---|---|
| 1 | 글꼴·색 토큰·둥글림/그림자 0 (화면 구조 그대로, 이것만으로 전체 분위기 변경) | `index.css`, `assets/fonts/*`, `shared/uiTheme.ts`(WINDOW_BG), `index.html`(부팅 색이 있다면) |
| 2 | 도트 틀 클래스 + 그림 복사, 공용 부품에 적용 | `index.css`, `assets/pixel/*`, `components/ui/{button,card,dialog,input,textarea,segmented}.tsx` |
| 3 | 하드코딩 `rounded-`/그림자 잔여 훑기, 칩·배지 단색 칸 | `features/**` 해당 줄(작은 수정 다수) |
| 4 | 도구 칸 줄(Sidebar 대체) + 820 이하 변형(`stack`) | `features/Sidebar.tsx`(→ 도구 줄), `App.tsx`, `layout/PhoneShell.tsx`(스타일만), `index.css` |
| 5 | 첫 화면 홈(GameHome) | `features/home/GameHome.tsx`(신규), `features/today/TodayPage.tsx`, `layout/pages.ts` |
| 6 | 채팅 껍데기 | `ChatPage.tsx`, `ChatRoomList.tsx`, `NavTabs.tsx`, `talkKit.tsx` |
| 7 | 밤 그림 임시 필터 | `index.css`(+`OfficeMap.tsx` 클래스 이름 1곳) |
- 1~2단계만으로도 앱이 깨지지 않고 새 분위기가 되어, 여기서 대표 확인 후 4~6으로 가는 것을 추천.
- 되돌리기: 각 단계가 별도 커밋이면 단계 단위 복귀. 새 스위치/플래그는 만들지 않는다(대표 확정 기본 테마이므로).

## ⑦ 검증 방법
- 정적: `tsc`, 기존 단위 테스트(`uiTheme` 관련, `isoSeats` 등은 영향 없음 확인), `rounded-full|rounded-\(--r` 잔여 검색 0건(또는 의도된 곳만).
- 색 대비: 토큰 짝(글자/바탕 12쌍, 밝게·어둡게)을 4.5:1로 계산하는 작은 스크립트 1회 실행. 위험 후보는 밝게 보조글자 #8a5a32/속지 #f9d9a3, 주 버튼 글자.
- 화면: 밝게·어둡게 × (PC 1280, 창 900(<1000), 820 이하, 폰 390) × (첫 화면, 채팅, 설정·긴 문서 화면 1개) 스크린샷을 시안과 나란히 비교. 도트가 번지지 않는지는 **확대 배율 100%·200% 둘 다** 확인(3배 정수 배율).
- 동작: 도구 칸 숫자 키·알림 수, 탭 전환, 버튼 누름(글자 3px), 결재 줄 마우스 올림, 해/달 전환이 `uiMode`를 바꾸고 새로 열어도 유지되는지.
- 글꼴: Galmuri 로딩 실패 시 기존 글꼴로 대체되는지(파일 이름을 바꿔 확인), 한글 빠진 글자(□) 없는지.
- 빌드: **맥 + 윈도우 모두**(대표 규칙), 모바일 빌드 포함. 윈도우 창 버튼 자리·끌기 줄 겹침 확인.

## 정해야 할 쟁점 요약 (정리드)
1. 첫 화면 = `today`에 사무실 그림 합치기(추천) vs `map`을 홈으로.
2. 도구 칸 8개 배정과 "더보기" 방식(Sidebar 완전 교체 추천).
3. 긴 문서 화면 글꼴(이번엔 모두 Galmuri 추천, `.font-doc` 예외 문은 열어 둠).
4. 시계 창의 Lv·코인·사용량 실제 값 연결(없으면 "—").

## 단순한 안의 한계 (숨기지 않고)
- 토큰·클래스만 갈아끼우는 방식은 하드코딩 스타일이 많은 화면에서 누락이 남을 수 있음(3단계 훑기로 보완, 완전 보증은 아님).
- border-image 틀은 크기가 고정이라 작은 요소에 못 쓴다(칩·배지는 단색으로 분리).
- 밤 그림 60% 필터는 임시라 직원·글자까지 어두워짐.
- 확인 못 한 것: Galmuri 파일 실제 용량, `OfficeMap` 캔버스 래퍼 클래스, 채팅 말풍선이 한 곳에서 그려지는지(구현 때 확인).
