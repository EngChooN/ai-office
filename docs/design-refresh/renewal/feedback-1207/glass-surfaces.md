# 유리(리퀴드 글래스) 판 단위 규칙 — 어디가 유리이고 어디가 아닌가 (2026-12-07, 리더 초안)

대표 지적(12-06 밤): "아직도 유리가 된 곳과 안 된 곳이 있고, 되어야 하는 곳/아닌 곳 기준이 미흡. 부품만이 아니라 모달·직원 패널 같은 큰 판도 기준이 없다."
25절(부품 규칙: 머리 버튼·검색칸·탭바·왼쪽 메뉴·메뉴·분류 알약 = 유리, 카드 안 = 아님)은 그대로 두고, 그 위에 **판(surface) 규칙**을 더한다.

근거: 애플 `style/hig/materials.md`(내용층엔 유리 금지, 아껴 쓰기) + `style/hig/adopting-liquid-glass.md`(12-07 받음):
- "standard components like bars, sheets, popovers, and controls automatically adopt this material."
- "Key navigation elements like Tab bars and Sidebars float in this Liquid Glass layer." / "…applies a blur to maintain legibility of the sidebar or inspector."
- "Menus … adopt Liquid Glass." / "Toolbars take on a Liquid Glass appearance."
- "Modal views like sheets and action sheets adopt Liquid Glass. … half sheets are inset … When a half sheet expands to full height, it transitions to a more opaque appearance."
- "avoid overcrowding or layering Liquid Glass elements on top of each other."
- "Don't use Liquid Glass in the content layer."

## 1. 네 층으로 나눈다

| 층 | 무엇 | 재질 | 앱에서 |
|---|---|---|---|
| ① 내용층 | 페이지 본문, 카드, 목록 줄, 말풍선, 표, 폼 칸, 설정 칸 | 유리 X (일반 재질: 불투명 카드·바탕) | 오늘·보드·결재함 본문, 대화 말풍선, 업무 카드, 직원 카드 |
| ① 내용층 (예외, 12-07 대표) | 입력줄 위 대기·예약 카드, 새 글 알약 | 유리 X (평면: 불투명 바탕에 상태색 섞음 + 테두리 / 새 글 알약은 파란 채움 + 그림자) | 떠 있어도 '읽을 내용'이라 내용층 (46절 A). 쓰는 중 정보·예약 안내·연결 끊김 띠·'끝나면 전달' 칩은 입력줄의 일부라 ② 유리 그대로 |
| ② 이동·조작층 | 내용 위에 늘 떠 있어 스크롤하면 내용이 밑으로 지나가는 것 | 유리 O (B안 `--lg-*`) | PC 왼쪽 메뉴, 폰 탭바, 머리 버튼·검색칸, 머리 밑 분류 알약·거르기 단추, 떠 있는 입력줄·전송 묶음, 지도 위 층 선택, 사진 창 도구 막대 |
| ③ 잠깐 뜨는 판 | 눌러서 떴다가 바깥을 누르면 사라지는 것 | 유리 O (글자 많아 조금 더 진한 `glass-menu`) | ⋯ 메뉴, 펼침 목록, 팝오버, 마우스 말풍선, 액션 시트, 폰 반 높이 시트(더보기·⋯ 시트), 알림 토스트(검은 알약은 예외로 검정) |
| ④ 큰 판(옆 패널·모달) | 내용을 담은 큰 판. 사이드바·인스펙터·시트 | **유리 O, 단 진한 유리**(`glass-strong` 수준: 비치되 글자가 또렷) — 판 자체만 유리, 판 안의 내용은 ①로 | 직원 패널, 도움말 서랍, 꾸미기 패널, 바탕화면 비서 창, 방 목록 판, 확인 창·대화창(모달), 업무 카드 상세 창 |

예외·세부:
- **전체 높이 판은 불투명**: 폰에서 화면을 다 덮는 페이지(직원 패널 폰판, 설정 등)는 내용층(①). 폰 시트도 92% 높이까지 늘어나면 애플처럼 더 불투명하게(`--glass-bg-strong` 이상). 사진 크게 보기(검은 전체 화면)는 내용.
- **판 안 머리 버튼(✕·⋯·일 시키기)은 25절 그대로**(얇은 유리 알약) — 시안에서 그대로 두고 대표가 고름. 애플도 맥 사이드바(유리) 위에 툴바 버튼(유리)을 둔다. 다만 "유리 위에 유리를 겹겹이 쌓지 말라"는 경고가 있으니 판 안 본문의 카드·버튼엔 유리를 더 넣지 않는다.

## 결정 (2026-12-07, 대표, 결재함 답)
- 큰 판(확인 창·작업 창 모달 전부, 도움말 서랍, 직원 패널, 꾸미기 서랍 폰 판, 첫 실행 안내·둘러보기·연습 안내 상자): **진한 유리로**. 옆 칸으로 붙어 있을 땐 차이 없음, 폰 전체 화면 판은 불투명 유지.
- 폰 긴 시트: **애플처럼** — 반 높이는 유리, 화면을 거의 다 덮으면(높이 70% 이상) 더 불투명한 유리.
- 구현 정리드(③ 끝난 뒤 이어서), 끝나면 오큐에이 전 화면 표 검사.
- **모달 뒤는 어둡게**(덮개 36% 유지) — 유리라도 뒤 내용이 흐리게 비칠 뿐 섞여 보이지 않게.
- **검은 알림 알약(아일랜드)**은 애플 다이나믹 아일랜드처럼 검정 유지(25절).
- **투명도 줄이기·대비 높이기·흐림 미지원**: 모든 유리는 `--glass-solid` 불투명(지금 규칙 그대로).

## 2. 판단 질문 (하나라도 '예'면 유리)
1. 스크롤하면 내용이 그 밑으로 지나가나? (떠 있는 막대·버튼) → ②
2. 눌러서 떴다 바깥을 누르면 사라지나? → ③
3. 본문 옆·위에 겹쳐 뜨는 큰 판이고, 그 뒤에 본문이 보이나? → ④ (진한 유리)
4. 전부 '아니오'(본문 안에 있고 같이 스크롤됨) → 내용층, 유리 아님.

## 3. 판별 목록 (12-07 코드 조사, 도우미 Explore — `app/src/renderer` 기준)

바탕 메모: `bg-popover`·`bg-card`·`bg-surface`·`bg-(--surface)`는 모두 `--surface`(흰/#1C1E24) 불투명. 유리 클래스: `.glass(-strong)`(큰 판용 진한 유리), `.glass-btn/.glass-lg/.glass-field`(B안 얇은 유리), `.glass-menu`(메뉴용 진한 유리), `.lg-pop`(768 이상에서만 `.glass-menu`), `.lg-plate`(입력줄 위 정보 판).

### ② 이동·조작층 — 이미 유리 (바꿀 것 없음)
PC 왼쪽 메뉴(`glass-lg`), 폰 탭바·＋, 머리 버튼·검색칸(index.css 자동 유리), 폰 머리 버튼(`glass-btn`), `NavTabs`·`Segmented`·상점 탭(`glass-field`), 입력줄 부품(`glass-field`·`glass-send`·`lg-plate`), 폰 아래 고정 버튼 줄, 꾸미기 도구 막대, 사진 창 도구 막대(`lg-dark`), 지도 층 선택.

### ③ 잠깐 뜨는 판 — 유리여야 하는데 빠진 곳 (25절 규칙 안이라 바로 고침, 정리드)
| 판 | 파일 | 지금 | 고침 |
|---|---|---|---|
| 말풍선 위 메뉴 `BubbleMenu` | `features/ChatExtras.tsx:168` | `bg-popover` + 테두리 | `glass-menu` |
| 예약 메뉴 `ReserveMenu` (PC 팝오버·폰 시트) | `features/ChatExtras.tsx:503` | `bg-popover` 불투명, 폰 덮개 없음 | `glass-menu`, 폰 덮개 `bg-black/36` |
| 업무 카드 ⋯ 메뉴 + 옮기기 하위 메뉴 | `features/work/BoardCard.tsx:492, 499` | `bg-(--surface)` | `glass-menu` |
| 업무 카드 메뉴 폰 시트 | `features/work/BoardCard.tsx:508` | `bg-(--surface)` | `glass-menu` |
| 폰 길게 누르기 메뉴 `ActionSheet` | `features/talkKit.tsx:273` | `bg-popover`, 덮개 /20 | `glass-menu`, 덮개 /36 |
| ＋·전달 방식 `MenuSheet` 폰 | `features/ChatPage.tsx:1380` | `lg-pop`이 768 미만에서 꺼져 불투명, 덮개 /20 | 폰도 `glass-menu`, 덮개 /36 |
| 비서 창 상대 고르기·결재 ⋯ 메뉴 | `deskPet/PetPanel.tsx:573, 933` | `bg-popover` | `glass-menu` |
| 띠 위에 겹쳐 펼친 방 목록 | `features/ChatRoomRail.tsx:155` | Pane 불투명 | `glass glass-strong`(겹쳐 뜨는 판) |
| 장면 내보내기 설정 팝오버 | `features/sceneExport/SceneExport.tsx:78` | 남색 95% 흐림 없음 | `glass-menu` (어두운 창이면 `lg-dark`) |
| 처음 힌트 `FirstHint` | `features/FirstHint.tsx:157` | 연파랑 불투명 | 그대로(강조 색이 역할) — 예외로 기록 |
| 덮개 진하기 | 여러 곳 /20·/35·/36 | 제각각 | 모두 `--overlay-bg`(/36·어둠 /56) 하나로 |

### ④ 큰 판 — 대표 결정 필요 (시안 `glass-surfaces-compare.html`)
| 판 | 파일 | 지금 | 제안 |
|---|---|---|---|
| 확인 창·작업 창 전부 (`DialogContent`·`WorkDialog`, 약 50곳) | `components/ui/dialog.tsx:23`, `features/work/WorkDialog.tsx:64` | `bg-(--surface)` 불투명 + 덮개 /36 | 진한 유리(`--glass-bg-strong` + 흐림 24) — 부품 한 곳만 바꾸면 전부 적용 |
| 도움말 서랍 `HelpMenu` | `features/HelpMenu.tsx:105` | 불투명 + 덮개 | 진한 유리 |
| 직원 패널 `StaffPanel` | `features/StaffPanel.tsx:939` | `bg-card` 불투명 | 좁은 창에서 겹쳐 뜰 때 진한 유리. 넓은 창은 옆 칸이라 차이 없음(같은 클래스로 두면 됨) |
| 꾸미기 서랍 `DecorDrawer` (폰 아래 판) | `map/DecorDrawer.tsx:38` | 불투명, 덮개 없음 | 폰: 진한 유리 (PC는 옆 칸이라 그대로) |
| 바탕화면 비서 `PetPanel` (별도 창) | `deskPet/PetPanel.tsx:278` | 불투명 | 별도 OS 창이라 뒤가 바탕화면 → 진한 유리 가능(선택) |
| 첫 실행 안내 `Onboarding`, 둘러보기 `CoachTour` 설명 상자, 연습 안내 `Tutorial` | 각 파일 | 불투명 | 진한 유리(덮개 위에 뜨는 판) |
| 방 목록 Pane·띠·업무 칸·사진 칸 (PC 옆 칸) | `ChatRoomList`·`ChatRoomRail`·`ChatRoomAside` | 불투명 | **그대로**(옆 칸, 뒤에 본문 없음 = 내용층) |
| 폰 전체 화면 판(직원 패널 폰·오늘 상세·직원 프로필·새 업무) | 각 파일 | 불투명 | **그대로**(전체 높이 = 내용층) |
| 사진 크게 보기, 데모데이 발표장 | `image-viewer`·`DemoStage` | 검정 | **그대로**(그 자체가 덮개) |
| 아일랜드 알약·알림 | `island` | 검정 | **그대로**(25절) |
