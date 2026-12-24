# 도트 게임 테마 적용 — 설계안 B (박패턴: 유지보수성·변경 영향 최소화·검증 가능성)

> 2026-12-08 · 최가독 안과 맞추지 않고 작성. 코드는 고치지 않음.
> 확인한 것: `handoff.md` 전체, `index.css` 머리·토큰(:root 줄 ~60, `[data-mode='dark']` 줄 185)·`@custom-variant`들, `lib/uiTheme.ts`(`<html data-mode>` 반영), `components/ui/button.tsx`(모서리 `--r-pill` 토큰 사용), `layout/pages.ts`(첫 화면 = `today`/`dashboard`, 채팅 = `ChatPage`), `--font-sans`(index.css:324).
> 확인 못 한 것: `TodayPage`·`ChatPage` 본문, 실행, 폰트 파일 원본 위치(아래 위험 1).

## 0. 핵심 방침
1. **기존 토큰 이름을 그대로 덮어쓴다.** 새 색 체계를 따로 만들지 않고, 기존 `--page·--surface·--text·--line·--ok·--err…`를 `data-skin='game'`일 때만 도트 값으로 바꾼다. 이미 이 토큰을 쓰는 부품이 코드 수정 없이 따라온다.
2. **켜는 범위는 두 겹으로 막는다.** ① 마스터 스위치 `<html data-skin="game">`(상수 `GAME_THEME`, 꺼지면 속성 자체가 없어 현재 화면과 100% 같음) ② 첫 화면·채팅 화면 뿌리 요소에 `.gt` 클래스(도트 틀·글꼴·모서리 0은 `.gt` 안에서만). 다른 화면은 스위치가 켜져도 색 토큰만 바뀌고 모양은 그대로다.
3. **도트 모양은 CSS 클래스 + 작은 공용 부품 하나로.** 화면마다 border-image 값을 복사하지 않는다.

## 1. 색 토큰 구조
- 새 파일 `renderer/game-theme.css`(index.css 끝에서 `@import`). index.css 본문은 건드리지 않아 충돌·되돌리기가 쉽다.
- 구조: `[data-skin='game'][data-mode='light']`(원목) / `[data-skin='game'][data-mode='dark']`(밤). 라이트·다크 판정은 기존 `uiTheme.ts`(`data-mode`)를 그대로 쓰므로 **전환 코드 0줄 추가**.
- 매핑(handoff §3 → 기존 토큰):
  - ink→`--text`, 보조 글자→`--text-2`·`--text-3`, 구분선→`--line`, 속지→`--surface`·`--surface-2`, 바깥 바탕→`--page`(+`--page-glow: none`).
  - 강조(주 버튼)→`--primary-fill`(+`-hover/-press`는 명도만 ±), 고른 칸 테두리→`--focus`·`--sel`.
  - 진행/대기/오류 글자·바탕→`--ok/--ok-bg`, `--wait/--wait-bg`, `--err/--err-bg`.
- **새로 필요한 토큰만 `--gt-*`로 추가:** `--gt-bar`(진척 막대 3색 → `--gt-bar`, `--gt-bar-hi`, `--gt-bar-lo`), `--gt-usage`(사용량 막대), `--gt-void`(바깥 바탕 그림 url), `--gt-frame-*`(틀 그림 url, 아래 2절). 이름 접두어로 기존과 섞이지 않는다.
- 대비 확인: 표의 글자·바탕 쌍을 시험으로 계산(검증 8절). 대비 4.5 미달이면 토큰 값만 고친다.
- `shared/uiTheme.ts`의 `WINDOW_BG`(창 바탕)는 주석대로 같이 고쳐야 한다 → 스위치 켤 때 `game` 값 별도 항목으로 추가(깜박임 방지). 원목 `#3a2418`, 밤 `#10121f`(바깥 바탕색 기준, 추정).

## 2. 도트 틀 공용 부품
- **CSS 우선, 컴포넌트는 하나만.** 틀 그림 9종(panel·sub·slot·slot-on·btn·btn-down·btn2·plate, 라이트 t1/다크 t3)을 `--gt-frame-panel` 등 변수(url)로 두고, 클래스 `.gt-panel .gt-sub .gt-slot .gt-btn .gt-plate`가 `border-image`(9칸 자르기)·`image-rendering: pixelated`·두께(18/9px)·계단 그림자를 한 곳에서 정의한다. 라이트/다크는 변수 값만 바뀌므로 클래스는 하나.
- 이유: `border-image` 속성 한 줄 쌍을 부품마다 복사하면 두께·자르기 칸이 어긋난다. 한 곳이면 handoff §1 표가 그대로 코드 표가 된다.
- **컴포넌트 `components/ui/pixel.tsx`** (신규, 얇게): `<PixelFrame kind="panel|sub|plate" as=… />`, `<PixelButton variant="main|sub" />`. `cn()`으로 클래스만 붙이는 래퍼(로직 없음). 기존 `ui/button.tsx`는 **고치지 않는다**(전 화면 영향). 대신 `.gt` 범위 안에서만 `[data-slot='button']`의 모서리 토큰(`--r-pill`)을 0으로 덮어 기존 버튼이 각진 모양이 되게 하고, 틀 그림을 입히는 건 `PixelButton`을 쓰는 두 화면에서만.
- 추가 복잡도: 파일 2개(css, tsx). 얻는 것: 틀 정의가 한 곳, 기존 부품 무수정.
- 그림 파일은 `app/src/renderer/assets/game/`로 복사(`t1-*`, `t3-*`, ic-*, void). `t2-*`는 대표가 고르지 않은 시안이라 복사하지 않는다. url은 Vite가 묶는 정적 import(`new URL(..., import.meta.url)`) — 파일 수는 이디자 `make_assets.py` 결과와 일치하는지 시험(7절).
- 도구 칸·이름판·아이콘 12종: 이름 → 그림 매핑 표 한 곳(`gameIcons.ts`)으로 두고, 칸 크기 66(폰 54)은 CSS 변수 `--gt-slot`.

## 3. 글꼴
- Galmuri14(제목)·Galmuri11(본문·버튼)을 `game-theme.css`의 `@font-face`로 선언하고 `--font-game` 변수를 `.gt` 안에서만 `font-family`로 쓴다. `--font-sans`는 안 바꾼다 → 다른 화면 글꼴 불변.
- 크기: 본문 13, 대화창 15, 작은 글 11(handoff). `.gt` 안에서만 `font-size` 변수 `--gt-fs-*`.
- 긴 문서 화면(핸드오프 미정): **이번엔 도트 글꼴을 채팅 목록·말풍선까지만**, 긴 문서(매뉴얼·보고서)는 `.gt` 밖이라 기존 글꼴 유지가 기본값. 확장은 대표 결정 후.
- 폰트 파일: `dist-mobile-preview/assets/`에 Galmuri woff2가 있으나 `src`에는 원본이 안 보임 → **원본 위치와 라이선스(SIL OFL로 추정) 확인 필요**. 파일은 woff2 3종(11·11-Bold·14)만, `font-display: swap`. 글꼴이 늦게 와도 레이아웃이 안 튀게 폭을 `ch` 고정이 아닌 `min-width`로 둔다.

## 4. 첫 화면·채팅 화면
**원칙:** 각 화면의 기존 컴포넌트·데이터 흐름은 두고, **바깥 배치(레이아웃 껍데기)와 클래스만 바꾼다.** 새 화면을 처음부터 쓰지 않는다.
- 첫 화면(`today`/`dashboard`, 어느 쪽이 대표 첫 화면인지 확인 필요): 뿌리에 `.gt .gt-stage`. 영역을 이름 붙은 격자(`grid-template-areas`)로 정의: `plate`(이름판+층) / `clock`(시계 창) / `scene`(사무실 그림) / `talk`(결재 대화창) / `quest`(퀘스트 290px) / `tools`(도구 칸 8). 기존 위젯은 각 영역에 **자리만 옮겨** 넣는다. 레벨·코인·사용량 값은 기존 스토어에서 읽는 부분만 연결(없으면 표시 칸을 숨김).
- 820px 이하: `@media (width <= 820px)`에서 `grid-template-areas`를 한 줄(plate → clock → scene → talk → quest → tools)로 교체. 도구 칸만 `overflow-x: auto`(가로 넘김). 기존 `phone:`·`compact:` 변형과 따로 두지 않고 **820 기준 하나만 신설**해 판정이 두 곳이 되지 않게 한다(`layoutState.ts`와의 관계: 폰 배치는 `data-layout=phone`이 붙으면 그쪽이 우선하도록 순서 정의 → 확인 필요).
- 결재 대화창: 선택지 앞 손가락 아이콘과 hover 배경은 기존 `ApprovalBand`의 줄 클래스만 `.gt` 안에서 덮어쓴다(컴포넌트 수정 없음).
- 채팅 화면(`ChatPage`): 위 아이콘 탭·왼쪽 방 목록(`ChatRoomList`/`ChatRoomRail`)·말풍선(`.bubble-me` 등 기존 클래스)에 `.gt` 틀 클래스를 입힌다. 고른 탭이 6px 내려와 붙는 효과는 CSS `translate` 하나. 내 말풍선=주 버튼 그림, 상대=sub 틀.
- 이 두 화면 말고는 건드리지 않는다.

## 5. 밤 모드 사무실 그림 임시 처리
- 사무실 그림(Phaser 캔버스)은 `data-mode='dark'` + `.gt`일 때 **캔버스 컨테이너에 CSS `filter: brightness(.6)`** 한 줄. 불빛 겹침(시안의 흉내)은 하지 않는다 — 실제 밤 그림이 제작되면 이 규칙 한 줄만 지우면 된다는 점이 이득.
- 기존 사무실 밤 표현(장면 위 남색 반투명 덮개)과 **겹쳐 너무 어두워지는지** 확인 필요(둘 중 하나만 쓰기). 임시 규칙이라는 표시로 변수 `--gt-scene-dim: .6`을 쓰고 주석에 "실제 밤 그림 오면 삭제"를 남긴다.

## 6. 다른 화면이 깨지지 않게 · 단계별 되돌리기
- **보호 장치:** ① `data-skin` 속성이 없으면 새 CSS는 아무것도 하지 않는다 ② 틀·글꼴·각진 모서리는 `.gt` 안에서만 ③ 기존 파일은 한 줄씩만 수정(아래 7절) ④ `index.css`·`ui/*` 부품은 무수정.
- **단계(각각 따로 올리고, 앞 단계로 되돌릴 수 있음):**
  1. 색 토큰 파일 + 스위치(`GAME_THEME=false`로 올림 — 화면 변화 0). 시험·대비 계산 추가.
  2. 글꼴·틀 CSS·`PixelFrame` 부품 + 갤러리 한 장(미리보기 화면, 앱 화면에는 안 나옴).
  3. 채팅 화면 적용(`.gt` 붙이기). 되돌리기 = 클래스 한 줄 제거.
  4. 첫 화면 적용(배치 격자). 되돌리기 = 클래스 제거.
  5. 스위치 켜기(`GAME_THEME=true`) — 대표 확인 후. 되돌리기 = 상수 false.
  6. 밤 그림 임시 처리 → 실제 밤 그림 오면 제거.
- 스위치를 설정 화면에서 고르게 할지(“기본 테마/도트 테마”)는 대표 결정이 필요(기본값은 이번 요청상 도트가 기본이지만, 문서 화면이 아직 안 바뀌어 섞여 보임).

## 7. 바뀌는 파일 목록 (제안)
신규
- `renderer/game-theme.css` (토큰·글꼴·틀 클래스·820 배치·밤 밝기)
- `renderer/components/ui/pixel.tsx` (얇은 래퍼)
- `renderer/lib/gameTheme.ts` (스위치 `GAME_THEME`, `<html data-skin>` 반영 — `uiTheme.ts`와 같은 모양)
- `renderer/assets/game/*.png`, `gameIcons.ts`, 글꼴 woff2 3종
- 시험 `scripts/gameTheme.test.mts`

기존(한두 줄씩)
- `renderer/index.css`: 맨 끝 `@import './game-theme.css'` 한 줄
- `renderer/main.tsx`(또는 `uiTheme` 호출부): `data-skin` 반영 호출 한 줄
- `shared/uiTheme.ts`: `WINDOW_BG`에 game 값(스위치 켤 때만)
- 첫 화면 뿌리 컴포넌트(`TodayPage`/`Dashboard` 중 확인 필요): 배치 격자 + 클래스
- `ChatPage.tsx`(+ `ChatRoomList`/`ChatRoomRail`의 클래스 몇 곳): 클래스
- `index.html`: 첫 페인트 깜박임 방지 인라인 스크립트에 `data-skin` 한 줄(스위치 켜는 단계에서)

건드리지 않음: `ui/button.tsx` 등 공용 부품, 사무실 장면 코드, 긴 문서 화면.

## 8. 검증
- **시험(`scripts/gameTheme.test.mts`, electron 없이):**
  1. 토큰 표(라이트·밤 12색)와 handoff 값 일치(표를 데이터로 두고 읽어 비교).
  2. 글자·바탕 쌍 대비 계산(ink/속지, ok·wait·err 글자/바탕) ≥ 4.5(보조 글자는 3 이상으로 기준을 따로 정해 보고).
  3. 틀 그림: 파일 존재·크기(18/12) ↔ CSS가 쓰는 자르기 값(6/3) 일치.
  4. 스위치 끔일 때 `data-skin` 없음.
  5. 기존 `uiTheme.test.mts`·전체 시험 실패 0, 타입 검사 통과.
- **화면 캡처(개발 앱):** 라이트·밤 × (첫 화면 PC 1200px, 820px, 폰 390px, 채팅 PC·폰) = 10장 안팎. 비교 대상 = `shot-t1-pc.png`·`game-theme-3.html`. 확인점: 틀 모서리 선명(흐림 없음, `image-rendering`), 글꼴 로딩, 820 경계에서 겹침 없음, 도구 칸 가로 넘김, 밤 사무실 그림 밝기.
- **회귀 캡처:** 스위치 켠 상태에서 `.gt` 밖 화면(설정·직원·보고서) 3~4장을 현재와 나란히 — 색만 바뀌고 배치·글꼴이 같은지.
- 한리뷰 검토·오큐에이 품질 확인은 정리드 흐름대로.

## 위험·확인 필요
1. 글꼴 원본·라이선스 위치 불명(`src`에 없음).
2. 첫 화면이 `today`인지 `dashboard`인지, 폰 배치(`data-layout=phone`)와 820 기준이 어떻게 겹치는지(우선순위 규칙 필요).
3. 색 토큰을 전역으로 바꾸면 `.gt` 밖 화면이 원목·밤 색이 되어 **글라스(반투명) 요소 대비가 깨질 수 있음** → 스위치 켜기 전 회귀 캡처 필수. 안전하게 가려면 5단계에서 토큰도 `.gt` 안으로만 좁힐 수 있다(대신 바깥 셸이 안 바뀜).
4. 밤 그림 밝기 60%와 기존 밤 덮개의 이중 어둡힘.
5. 실제 직원별 얼굴 그림(현재 pt-jung·pt-lee 2장뿐)은 이 설계 범위 밖 — 없는 직원은 기존 아바타를 그대로 표시.

## 최가독 안과의 비교
받지 않아 추측하지 않는다. 정리드가 비교할 쟁점: ① 토큰을 기존 이름 덮어쓰기(이 안) vs 새 토큰 체계 ② 기존 `ui/button`을 고칠지(이 안은 무수정) ③ 틀을 CSS 클래스 중심으로 할지 컴포넌트 중심으로 할지 ④ 스위치와 `.gt` 범위 이중 보호의 필요성.
