# 동심 곡률(concentric corners) 전수 조사 — 둥근 판 안의 둥근 요소 (2026-12-07, 조사만)

근거: `style/hig/adopting-liquid-glass.md` 37행 — "Consider aligning the shape of controls with other rounded elements throughout the interface. … using rounded shapes that are **concentric** to their containers."
규칙: **안쪽 모서리 = 바깥 모서리 − 안쪽 여백**. 알약(rounded-full)은 실효 반지름 = 높이/2 로 보고 같은 식에 넣는다.

판정 기준(이 문서):
- 규칙값 = 바깥 r − 바깥 판 padding(가로·세로가 다르면 작은 쪽, 중간 래퍼 margin 있으면 합산).
- |실제 − 규칙값| ≤ 2px → **맞음**, 3px 이상 → **어긋남**, 높이·여백을 코드로 못 정하면 **판단 보류**.
- 알약 안에 세로 가운데 정렬된 알약(예: 줄 버튼 안 배지)은 여백이 (H−h)/2 로 저절로 맞으므로 항상 맞음 — 표에서 뺐다.
- 손잡이(rounded-[3px]), 1~2px 선·점, 각진 판(rounded 없음) 안의 요소, 각진 자식은 대상 아님.
- 폰 시트(rounded-t-card)는 위 두 모서리만 둥글므로, 시트 **맨 위에 오는 요소**(손잡이·제목·첫 줄)만 따지고 아래쪽 버튼은 대상 아님. 다만 메뉴 항목은 위로 밀리면 첫 줄이 되므로 포함.

## ① 토큰 표

| 이름 | 값 | 어디서 | 비고 |
|---|---|---|---|
| `--r-card` / `rounded-card` / `rounded-(--r-card)` / `--radius-card` / `--radius-dialog` | **36px** | index.css:79, 140, 142, 308 | 큰 판·카드·모달·폰 시트 윗모서리 |
| `--r-in` / `rounded-in` / `rounded-(--r-in)` / `rounded-lg` / `--radius` / `--radius-lg` / `--radius-hud` / `rounded-[var(--radius)]` | **20px** | index.css:80, 138, 141, 309, 314 | 입력·작은 판. 36 − 16(p-4) = 20 이라 Card(p-4) 안에서는 저절로 맞음 |
| `--r-pill` / `rounded-pill` / `rounded-(--r-pill)` / `rounded-full` | 999px(알약) | index.css:81, 139, 310 | 실효 r = 높이/2 |
| `rounded-sm` (`--radius-sm`) | 10px | index.css:312 | |
| `rounded-md` (`--radius-md`) | 14px | index.css:313 | |
| `rounded-xl` (`--radius-xl`) | 28px | index.css:315 | |
| `rounded-2xl` | **16px** | Tailwind v4 기본(덮어쓰지 않음) | **xl(28)보다 작다** — lg-plate·검색 결과 판이 이걸 씀 |
| `rounded-3xl` | 24px | Tailwind v4 기본 | |
| `rounded` (접미사 없음) | 4px | Tailwind v4 기본 `--radius: .25rem` | 슬래시 메뉴·멘션 목록·말풍선 호버 메뉴 항목이 이걸 씀 |
| `rounded-[Npx]` | N | 각 파일 | 18·22·24·26 등 |
| 아일랜드 `.isl-*` | CSS 직접 | index.css:688~802 | 판 .isl-line r20(h40)·.isl-card r30·.isl-box r22 등 |

ui 컴포넌트 기본값(바깥 판 또는 안쪽 요소로 자주 쓰임):

| 컴포넌트 | r | 높이/여백 | 실효 r(알약) |
|---|---|---|---|
| Button default / sm / lg / icon (ui/button.tsx:12~27) | 알약 | h-10 / h-8 / h-12 / size-10 | 20 / 16 / 24 / 20 |
| Input (ui/input.tsx:11) | 알약 | h-11, 폰 h-12 | 22 / 24 |
| Textarea (ui/textarea.tsx:10) | 20 | px-4 py-3 | — |
| Chip (ui/chip.tsx:13) | 알약 | min-h-10 | 20 |
| Badge (ui/badge.tsx:8) | 알약 | h-6 | 12 |
| Card (ui/card.tsx:6) | 36 | p-4(16) | 안쪽 규칙값 20 = `--r-in` ✓ |
| FilterPill (ui/filter-pill.tsx:10) | 알약 | min-h-10, 폰 min-h-12 | 20 / 24 |
| Segmented 홈 / 칸 (ui/segmented.tsx:42~44) | 알약 / 알약 | p-[3px] / h-10 | 홈 23 − 3 = 20 = 칸 20 ✓ |
| Select (ui/select.tsx:12) | 알약 | h-11, 폰 h-12 | 22 / 24 |
| Switch 홈 / 손잡이 (ui/switch.tsx:8~12) | 알약 / 알약 | h-6 p-[3px] / 18 | 12 − 3 = 9 = 9 ✓ |
| DialogContent (ui/dialog.tsx:36~40) | 36 (폰: 위만 36) | px 24 pt 24 pb 24, 폰 px 16 pt 25 | 안쪽 규칙값 **12** (폰 20) |
| PopMenu 판 / 항목 (components/pop-menu.tsx:67, 79) | 28 / 20 | p-1.5(6) / min-h-9 | 규칙값 22, 항목 20 (차 2, 맞음) |
| SlashMenu 판 / 항목 (components/slash-menu.tsx:119, 138) | 28 / **4** | p-1(4) | 규칙값 24, 항목 4 → 어긋남 |

## ② 화면별 중첩 곡률 표

(파일 경로는 `app/src/renderer/` 기준. "r"은 px. 알약은 `알약(실효 r)`로 적음.)

### ②-A 메뉴·팝오버·시트 (⋯ 메뉴, glass-menu, 알약 호버가 있는 메뉴는 전부 따로)

| 화면 | 바깥 판(파일:행, 클래스) | 바깥 r | 안 여백 | 안쪽 요소(파일:행, 클래스) | 안쪽 r | 규칙값 | 판정 |
|---|---|---|---|---|---|---|---|
| 공용 PopMenu(방 정보·직원 패널·보고서·작업 공간·결과·사용량·사무실 보기·사무실 설정) | components/pop-menu.tsx:67 `glass-menu rounded-xl p-1.5` | 28 | 6 | pop-menu.tsx:79 PopMenuItem `rounded-lg min-h-9` | 20 | 22 | 맞음(차 2) |
| 공용 PopMenu — 작업 공간 전환 항목 | pop-menu.tsx:67 | 28 | 6 | workspace/WorkspaceSwitcher.tsx PopMenuItem `min-h-12 rounded-(--r-pill)` ×2 | 알약(24) | 22 | 맞음(차 2) |
| 공용 SlashMenu(대화방 입력줄 ChatPage.tsx:1174, 직원 패널 입력줄 StaffPanel.tsx:1168) | components/slash-menu.tsx:119 `glass-menu rounded-xl p-1` | 28 | 4 | slash-menu.tsx:138 항목 `rounded px-2 py-1.5` (호버 bg-accent) | 4 | 24 | **어긋남(−20)** |
| 대화방 ＋/⋯ 메뉴 (PC) | features/ChatPage.tsx:1391 `glass-menu rounded-card p-1.5` | 36 | 6 | ChatPage.tsx:1409 AttachButton·:1421 '명령' 줄 `rounded-full min-h-12` (호버 bg-fill) | 알약(24) | 30 | **어긋남(−6)** |
| 대화방 ＋/⋯ 메뉴 (폰 시트) | ChatPage.tsx:1394 `max-md:rounded-b-none max-md:px-2` (위 36) | 36(위) | 8 | 같은 항목 알약(24) | 24 | 28 | **어긋남(−4)** |
| 대화방 ＋/⋯ 메뉴 → 명령 묶음 | ChatPage.tsx:1391 (36, p-1.5) | 36 | 6 + mx-0.5(2) = 8 | ChatPage.tsx:1427 `bg-surface-2 rounded-in` 묶음 | 20 | 28 | **어긋남(−8)** |
| 대화방 멘션(@) 목록 | ChatPage.tsx:1185 `glass-menu rounded-xl p-1` | 28 | 4 | ChatPage.tsx:1202 항목 `rounded px-2 py-1` (활성 bg-accent) | 4 | 24 | **어긋남(−20)** |
| 대화방 말풍선 호버 메뉴(답장·복사) | features/ChatExtras.tsx:168 `glass-menu rounded-xl p-1` | 28 | 4 | ChatExtras.tsx:170, 175 `rounded px-1.5 py-0.5` (호버 bg-accent) | 4 | 24 | **어긋남(−20)** |
| 대화방 예약 메뉴 (PC) | ChatExtras.tsx:505 `glass-menu rounded-xl p-1.5` | 28 | 6 | ChatExtras.tsx:506 '지금 보내기' `rounded px-2 py-1` | 4 | 22 | **어긋남(−18)** |
| 대화방 예약 메뉴 — 시각 알약 | ChatExtras.tsx:505 (28, p-1.5) → 줄 `px-2` | 28 | 6 + 8 = 14 | ChatExtras.tsx:490 `pill` = `rounded-full border px-2 py-0.5 text-[11px]` (PC 높이 ≈ 21) | 알약(≈10) | 14 | 판단 보류(높이가 글자에 따름, PC ≈ −4) / 폰 min-h-11 → 22 vs 규칙 36−12−8 = 16 → 어긋남(+6) |
| 대화방 예약 메뉴 — 직접 고르기 | ChatExtras.tsx:505 → `border-t px-2` | 28 | 14 | ChatExtras.tsx:546 `input rounded-md`, :556 요일 `size-7 rounded-full` | 14 / 알약(14) | 14 | 맞음 |
| 대화방 예약 메뉴 (폰 시트) | ChatExtras.tsx:505 `max-md:rounded-t-card max-md:px-3` | 36(위) | 12 | :506 `rounded` 항목 | 4 | 24 | **어긋남(−20)** |
| 대화방 검색 결과 | ChatExtras.tsx:692 `glass-menu rounded-2xl p-1` | 16 | 4 | ChatExtras.tsx:695 `rounded-md px-2 py-1` (호버 bg-accent) | 14 | 12 | 맞음(차 2) |
| 대화방 길게 눌러 시트 (폰) | features/talkKit.tsx:285 `mo-hold-sheet glass-menu rounded-t-card px-3` | 36(위) | 12 | talkKit.tsx:298 항목 `rounded-xl min-h-12` (호버 bg-accent) | 28 | 24 | **어긋남(+4)** |
| 대화방 길게 눌러 시트 — 닫기 | talkKit.tsx:285 | 36(위) | 12 | talkKit.tsx:305 `bg-fill rounded-xl min-h-12` | 28 | 24 | 어긋남(+4) (아래쪽이라 체감 낮음) |
| 직원 패널 ⋯ 메뉴 (PC) | features/staffPanel/PanelMenu.tsx:132 `glass-menu rounded-(--r-in) p-1.5` | 20 | 6 | PanelMenu.tsx:160 항목 `rounded-(--r-pill) min-h-12` (호버 bg-fill) | 알약(24) | 14 | **어긋남(+10)** |
| 직원 패널 ⋯ 메뉴 (폰 시트) | PanelMenu.tsx:132 `phone:rounded-t-(--r-card) phone:px-2` | 36(위) | 8 | 같은 항목 알약(24) | 24 | 28 | **어긋남(−4)** |
| 직원 패널 ⋯ 메뉴 — 안내 상자 | PanelMenu.tsx:132 (20, p-1.5) | 20 | 6 + mx-0.5(2) = 8 | PanelMenu.tsx:102 `role=note rounded-(--r-in)` | 20 | 12 (폰 26) | **어긋남(+8 / 폰 −6)** |
| 직원 패널 고급 탭 메뉴 | features/StaffPanel.tsx:567 `glass-menu rounded-(--r-in) p-1.5` | 20 | 6 | StaffPanel.tsx:575 항목 `rounded-(--r-pill) min-h-10` (호버 bg-fill) | 알약(20) | 14 | **어긋남(+6)** |
| 업무 보드 카드 ⋯ 메뉴 (PC) | features/work/BoardCard.tsx:492 `glass-menu rounded-(--r-card) p-1.5` | 36 | 6 | BoardCard.tsx:420 itemClass `rounded-full min-h-10` (호버 bg-fill) | 알약(20) | 30 | **어긋남(−10)** |
| 업무 보드 카드 ⋯ → 옮기기 하위 메뉴 | BoardCard.tsx:499 `rounded-(--r-card) glass-menu p-1.5` | 36 | 6 | 같은 itemClass 알약(20) | 20 | 30 | **어긋남(−10)** |
| 업무 보드 카드 ⋯ (폰 시트) | BoardCard.tsx:515 `mo-sheet rounded-t-(--r-card) px-4` | 36(위) | 16 | itemClass 알약(20) / :525 Button secondary(20) | 20 | 20 | 맞음 |
| 데스크펫 대상 고르기 메뉴 | deskPet/PetPanel.tsx:573 `glass-menu rounded-xl p-1.5` | 28 | 6 | PetPanel.tsx:533 item `rounded-md px-2 py-1.5` (호버 bg-accent) | 14 | 22 | **어긋남(−8)** |
| 데스크펫 작은 메뉴 | PetPanel.tsx:936 `glass-menu rounded-xl p-1.5` | 28 | 6 | PetPanel.tsx:944 `rounded px-2 py-1.5` (호버 bg-accent) | 4 | 22 | **어긋남(−18)** |
| 장면 내보내기 설정 팝오버 | features/sceneExport/SceneExport.tsx:78 `glass-menu lg-dark rounded-xl p-3` | 28 | 12 | SceneExport.tsx:80 radiogroup `rounded-md border p-0.5` / :108, :111 버튼 `rounded-md` | 14 | 16 | 맞음(차 2) |
| 장면 내보내기 — 형식 radiogroup 안 | SceneExport.tsx:80 `rounded-md p-0.5` | 14 | 2 | SceneExport.tsx:88 `rounded px-2 py-1.5` (선택 bg-primary) | 4 | 12 | **어긋남(−8)** |
| 장면 내보내기 — 녹화 토스트 | SceneExport.tsx:135 `rounded-(--r-card) bg-(--surface) p-3` | 36 | 12 | SceneExport.tsx:148 진행 막대 `h-1.5 rounded-full`(3) / :157, :160 Button sm | 3 / 알약(16) | 24 | 막대 제외 / **어긋남(−8)** |
| 도움말 서랍 (PC) | features/HelpMenu.tsx:110 `mo-drawer glass-panel p-4` — PC는 모서리 없음(오른쪽 전체 높이) | 각짐 | — | — | — | — | 대상 아님 |
| 도움말 서랍 (폰 시트) | HelpMenu.tsx:110 `phone:rounded-t-(--r-card) phone:px-4` | 36(위) | 16 | HelpMenu.tsx:93 row `rounded-(--r-in) min-h-11` / :120 '여기는' 상자 `rounded-(--r-in) p-3.5` | 20 | 20 | 맞음 |
| 도움말 서랍 — 줄 안 아이콘 원 | HelpMenu.tsx:93 row `rounded-(--r-in) px-2.5 min-h-11` | 20 | 10(가로) | HelpMenu.tsx:96 icon `size-8 rounded-full` | 알약(16) | 10 | 어긋남(+6) (작은 아이콘 원, 체감 낮음) |
| 도움말 서랍 — 줄 안 배지·단추 | HelpMenu.tsx:93 row | 20 | 10 | :137 Badge `phone:h-7`(12~14) / :141 `buttonVariants sm`(16) | 12~16 | 10 | 맞음(차 2)/ 어긋남(+6, 단추) |

### ②-B 모달(dialog.tsx) 공통

DialogContent 는 36px 판에 안쪽 여백 24px(폰 16px) → 안쪽 규칙값 **12px(폰 20px)**. 그런데 모달 안에 들어가는 공용 요소(Textarea 20, Input 22, Chip 20, Button 20, `rounded-(--r-in)` 상자 20)는 전부 20 이상이라 **PC 모달은 구조적으로 어긋남, 폰 시트는 대부분 맞음**이 된다. 모달마다 따로 세는 대신 아래 공통 행으로 센다(개별 모달의 특수 요소는 ②-C 이후 화면별 표에).

| 화면 | 바깥 판(파일:행, 클래스) | 바깥 r | 안 여백 | 안쪽 요소(파일:행, 클래스) | 안쪽 r | 규칙값 | 판정 |
|---|---|---|---|---|---|---|---|
| 모달 공통 (PC) | components/ui/dialog.tsx:36 `rounded-(--r-card) px-(--dlg-px)=24 pt-6` | 36 | 24 | 첫 줄에 오는 Textarea(20)·Input(22)·`rounded-(--r-in)` 상자(20)·Chip(20) | 20~22 | 12 | **어긋남(+8~10)** — 공용 |
| 모달 공통 (PC) — 닫기 ✕ | dialog.tsx:36 | 36 | top-4 right-4 = 16 | dialog.tsx:47 `size-8 rounded-full` | 알약(16) | 20 | **어긋남(−4)** |
| 모달 공통 (PC) — 아래 버튼 줄 | dialog.tsx:69 DialogFooter `px-(--dlg-px) pb-(--dlg-pb)` (판 모서리 36, 여백 24) | 36 | 24 | Button default(20)·lg(24) | 20~24 | 12 | **어긋남(+8~12)** |
| 모달 공통 (폰 시트) | dialog.tsx:40 `phone:rounded-t-(--r-card) phone:[--dlg-px:1rem] phone:pt-[25px]` | 36(위) | 16 | 첫 줄 Textarea(20)·Input 폰(24)·상자(20) | 20~24 | 20 | 맞음 |
| 모달 공통 (폰 시트) — 닫기 ✕ | dialog.tsx:40 | 36(위) | top-2 right-2 = 8 | dialog.tsx:47 `phone:size-10` | 알약(20) | 28 | **어긋남(−8)** |

(화면별 표는 조사 결과 합류 후 아래에 이어 적음)
