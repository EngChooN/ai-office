# 비개발자 UX 조사 원문 (2026-12-09)

조사원 4명의 보고 원문입니다. 줄 번호는 조사 당시 기준이라 고치기 전에 다시 확인하세요. 정정: 온보딩 로그인은 Claude·ChatGPT 중 하나만 돼도 통과합니다(1번 보고의 "둘 다 필요"는 틀림).


---

# 1. 메뉴 구조·첫 화면

## 조사 보고: claude-office 첫 화면과 메뉴 구조 (읽기 전용)

기준 경로는 `/Users/pc-2311001/flitto/poc/claude-office/app/src`입니다. 아래 경로는 모두 이 아래의 `renderer/` 기준입니다. 화면을 직접 띄워 본 것이 아니라 코드와 한국어 문구를 읽고 분석했습니다. 개수는 코드에서 센 값이고, 근거가 약한 부분은 '추정'으로 표시했습니다.

## 1. 메뉴·라우팅 트리

- **라우팅 방식:** React 라우터가 아니라 `store.view` 값 하나로 화면을 바꿉니다.
  - 화면 목록은 `layout/pages.ts:LOADERS`에 있고 총 18개입니다.
  - 화면 이동은 `setView()`로 하고, 앱을 처음 켜면 `view: 'today'`(`store.ts`)로 시작합니다.
  - 묶음 구성은 `features/navGroups.ts:NAV_GROUP_DEFS`에 있습니다.
- **구조:** 메뉴 14개 묶음 아래에 하위 탭이 최대 2개 있어, 깊이는 두 단계입니다. 화면 안에는 필터, 패널 탭, 접이식 줄이 더 있습니다.
- **주 메뉴(`isMain`):** 사이드바 윗줄에 두는 메뉴 5개입니다. 나머지 9개는 '더보기'를 눌러 펼쳐야 보입니다.

| 구분 | 메뉴(묶음) | 하위 탭 | 화면 컴포넌트 |
|---|---|---|---|
| 주 | 오늘의 업무 | - | `features/today/TodayPage.tsx:TodayPage` |
| 주 | 대화 | - (PC는 왼쪽 방 목록 안에 회의실 줄) | `features/ChatPage.tsx:ChatPage` |
| 주 | 업무 보드 | - | `features/BoardPage.tsx:BoardPage` |
| 주 | 결재함 | - | `features/InboxPage.tsx:InboxPage` |
| 주 | 보고·결과물 | 결과물 / 하루 기록 | `GalleryPage` · `ReportPage` |
| 더보기 | 사무실 보기 | - | `map/OfficeMap.tsx:OfficeMap` |
| 더보기 | 회의 | - | `features/MeetingPage.tsx:MeetingPage` |
| 더보기 | 직원·조직 | 직원 목록 / 팀 구성 | `features/Dashboard.tsx:Dashboard` · `features/OrgPage.tsx:OrgPage` |
| 더보기 | 일정 | - | `features/SchedulePage.tsx:SchedulePage` |
| 더보기 | 매뉴얼·지식 | 매뉴얼 / 지식 창고 | `ManualsPage` · `KnowledgePage` |
| 더보기 | 꾸미기 상점 | - | `features/ShopPage.tsx:ShopPage` |
| 더보기 | AI 사용 비용 | - | `features/PayrollPage.tsx:PayrollPage` |
| 더보기 | 설정 | 설정 / 업데이트 소식 | `features/SettingsPage.tsx:SettingsPage` · `features/UpdatesPage.tsx:UpdatesPage` |
| 더보기 | 비서 | - | `features/secretary/SecretaryPage.tsx:SecretaryPage` |

- **업무 모드:** `navGroups.ts:GAME_VIEWS`에 따라 '사무실 보기'와 '상점'을 메뉴에서 뺍니다. 이 모드는 `Sidebar.tsx`의 하단 토글로 켭니다.
- **폰 화면(`layout/PhoneShell.tsx:PHONE_TABS`):**
  - 아래 탭은 오늘, 대화, 업무 보드, 결재함 4개입니다.
  - 나머지는 '더보기'에 들어 있고, 비서는 위 막대의 찾기 버튼으로 엽니다.
- **화면 밖에서 항상 떠 있는 요소:**
  - 맨 위 줄: `features/PcIsland.tsx:PcIsland`(알림 알약), `features/HelpMenu.tsx:HelpButton`(? 도움말)
  - 오른쪽: `features/StaffPanel.tsx:StaffPanel`(직원 패널, 탭 3개: 업무 / 결재 / 정보)
  - 단축키: ⌘K로 `features/secretary/QuickSecretary.tsx:QuickSecretary`(비서 빠른 창)를 엽니다. `App.tsx`에서 처리합니다.

## 2. 첫 실행 흐름과 문제점

**흐름:** `features/Onboarding.tsx:Onboarding`이 4단계 창으로 진행됩니다.
1. 환영: 안내 문구와 [시작하기 · 약 N분] 버튼
2. AI 계정 로그인 확인 (`LoginStep`)
3. 연습 고르기 (`PickStep`): 업무 연습 또는 회의 연습
4. 완료 (`finish`): [첫 직원 데려오고 일 맡기기]

그 뒤에는 `FirstHint.tsx:FirstHint`(화면마다 한 번 뜨는 힌트, 종류 5개: `hire`, `board`, `meeting`, `chat`, `inbox`), `CoachTour.tsx:CoachTour`(6개 장), `Tutorial.tsx`(연습), `HelpMenu.tsx:HelpMenu`가 이어집니다.

**문제점**
- **안내가 많은데 흩어져 있습니다.** 첫 실행 창, 연습, 둘러보기, 힌트 5종, 도움말, 빈 사무실 띠(`App.tsx:EmptyOfficeHint`)까지 안내 장치가 6종입니다. 서로 겹치지 않게 `isBusy`와 `activeHint`로 순서를 조정하지만, 사용자 눈에는 팝업이 연달아 뜨는 것으로 보일 것입니다(추정).
- **로그인 단계에서 막힐 수 있습니다.**
  - 완료 조건은 `isBothReady`(Claude와 ChatGPT 둘 다 준비됨)입니다.
  - 안 되면 4초마다 다시 확인하며 기다립니다(`Onboarding.tsx` 120~128행 부근).
  - 비개발자에게 CLI식 로그인은 가장 큰 이탈 지점일 가능성이 높습니다(추정).
- **'나중에 하기'를 누르면 첫 화면이 바뀝니다.**
  - `handleLater`가 `map`(사무실)으로 이동시키고 토스트로 "다시 보는 곳"을 알려 줍니다.
  - 첫 화면은 '오늘의 업무'인데 사무실로 가 버려서 흐름이 끊깁니다.
  - 업무 모드에서는 `shownView`가 사무실 요청을 직원 목록으로 바꿉니다(`store.ts`).
- **연습이 사무실 중심입니다.** `startPractice`도 `setView('map')`으로 이동합니다. 업무 모드를 켠 사용자나 일반 업무 사용자에게는 사무실이 핵심이 아닌데 안내는 거기서 시작합니다(추정).
- **첫 화면에서 눌러야 할 곳이 불분명합니다.** 처음 켜면 `TodayPage`가 보이는데 문제가 둘 있습니다.
  - 빈 상태 문구가 "지금 처리할 일이 없어요"(`today.noPending`)입니다. 다음에 무엇을 하라는 안내가 아닙니다.
  - 핵심 행동인 [새 업무] 버튼(`shell.newTask`)은 헤더 오른쪽 위에 있고, 폰에서는 `phone:hidden`이라 숨겨집니다.
- **'직원 추가'가 여러 곳에 있고 위치가 다릅니다.** `Sidebar.tsx`의 `SideFoot`, `App.tsx:EmptyOfficeHint`, `Dashboard.tsx`의 헤더와 빈 카드, 온보딩 완료 화면에 각각 있습니다. 한 번에 무엇을 눌러야 하는지 판단하기 어렵습니다.
- **비서가 가장 눈에 안 띕니다.**
  - `nav.ts` 주석은 "무엇이든 시키는 입구라 맨 위"라고 하지만, `NAV_GROUP_DEFS`에서는 '더보기' 안 맨 끝에 있습니다.
  - 대신 찾기 버튼 `Sidebar.tsx:SearchButton`("찾기·비서에게 묻기")이 있어 이름이 두 개로 갈립니다.
- **용어 어려움 (추정):** '결재함', '업무 보드', '오늘의 업무', '하루 기록', '매뉴얼실', '지식 창고', '노하우'는 뜻이 서로 비슷해 보입니다.

## 3. 한 화면에 요소가 많은 곳

숫자는 코드에서 센 `<Button|button>` 개수(조건부 렌더링 포함)입니다.

| 화면 | 근거 | 판단 |
|---|---|---|
| 기본 틀 `App.tsx:DesktopShell` | 맨 위 줄의 알림 알약과 도움말 버튼 2개, 사이드바에 `Sidebar.tsx:Sidebar`가 있고 그 안에 로고·워크스페이스 전환 1, 찾기 1, 주 메뉴 5, 더보기 1(펼치면 9), 하단 `SideFoot` 5개(주의 알림·직원 추가·의견·후원·업무 모드), 오른쪽에 `StaffPanel` | 사이드바만 최대 약 22개를 한 번에 봅니다. 위 줄과 오른쪽 패널까지 합치면 늘 보이는 컨트롤이 약 25~30개입니다. |
| `features/StaffPanel.tsx:StaffPanel` | 1725줄에 Button 34개, 'Tab' 27회. 탭 3개 안에 정보 탭 접이식 3종(소개·바뀐 파일·도구)이 있음 | 직원 한 명의 정보를 담는 패널이 가장 무겁습니다. 파일 크기만으로도 분리가 필요해 보입니다(추정). |
| `features/OrgPage.tsx:OrgPage` | 1072줄에 Button 36개 | 팀 구성 한 화면에 버튼이 가장 많습니다. |
| `features/ChatPage.tsx:ChatPage` | 1513줄에 Button 24개. 방 목록(`ChatRoomList`), 레일(`ChatRoomRail`), 정보 패널(`ChatRoomAside`)로 3분할 | 한 화면에 세 영역이 동시에 열립니다. |
| `features/today/TodayPage.tsx:TodayPage` | 상단: 검색칸, [새 업무], 칩 5개(전체·실패·승인·질문·검토), 담당자 필터, 탭 2개(오늘/완료). 본문: 처리 대기 / 완료 / 진행 중 3구역과 오른쪽 상세, 사무실 요약, 최근 결과 | 첫 화면인데 필터 계열 컨트롤만 약 9개이고 구역도 3개라서, 처음 보는 사람이 우선순위를 잡기 어렵습니다. |
| `features/SettingsPage.tsx:SettingsPage` | Button 13개. '간단히 / 모두 보기' 전환과 접는 줄(`FOLD_SECTIONS`)이 중첩됨 | 모드 전환에 접는 줄이 겹쳐 설정 위치를 찾기 어렵습니다. |
| `map/OfficeMap.tsx:OfficeMap` | Button 16개 | 게임 화면인데 컨트롤이 많습니다. |
| `layout/PhoneShell.tsx:PhoneShell` | 아래 탭 4개와 더보기, 위 막대(찾기), 위 탭 줄, 아래 ＋ 등 Button 18개 | 폰 기준으로는 많은 편입니다. |

## 4. 통합·제거 후보 (모두 추정)

1. **업무 보드(`BoardPage`)와 오늘의 업무(`TodayPage`)와 결재함(`InboxPage`):**
   - 모두 업무 목록을 상태별로 보여 줍니다. `TodayPage`는 '처리 대기'에서 '완료'까지를 한 화면에 둡니다.
   - 결재함 개수 배지는 `pendingCounts`라는 같은 함수에서 나옵니다(`nav.ts`).
   - 하나로 합치고 보드는 보기 방식(칸반)으로 전환하는 방안을 검토할 만합니다.
2. **대화(`ChatPage`)와 회의(`MeetingPage`):**
   - PC는 대화 안에 회의실 줄을 이미 두고 탭 줄을 숨깁니다(`showsTabRow`).
   - 그런데 '회의'가 '더보기'에도 따로 있어 같은 기능으로 가는 입구가 둘입니다.
3. **비서(`secretary` 메뉴)와 찾기·비서에게 묻기(`SearchButton`)와 ⌘K(`QuickSecretary`):**
   - 입구가 3개입니다. 이름과 위치를 하나로 정리하는 편이 좋습니다.
4. **보고·결과물(`gallery`, `report`)과 하루 기록:**
   - 코드 주석에 따르면 탭 줄은 '하루 기록' 화면에서만 남고, 갤러리 쪽은 머리 막대와 목록 판 탭으로 바뀌었습니다(`navGroups.ts:OWN_TAB_VIEWS`).
   - 탭 구성이 화면마다 달라 일관성이 부족합니다.
5. **업데이트 소식(`updates`)과 설정:**
   - 설정 안 탭이면서 머리 막대 버튼도 있는 이중 구조입니다.
   - 도움말이나 설정 하단으로 옮기는 안을 검토할 만합니다.
6. **직원 목록(`Dashboard`)과 팀 구성(`OrgPage`):**
   - 둘 다 사람을 다루는 화면이고 상태 필터와 직원 추가 버튼이 비슷합니다. 한 화면의 두 탭으로 합쳐 있는데, 실제로 사용 빈도가 다른지 확인해 볼 만합니다.
7. **게임 요소(사무실 보기, 꾸미기 상점):**
   - 업무 모드에서 이미 숨기는 항목입니다(`GAME_VIEWS`). 기본값이 업무 모드(`isWorkMode: false`가 기본)가 아니라서 비개발자에게는 첫인상이 어수선할 수 있습니다.
   - 기본 노출 여부는 사용자 조사로 확인해야 합니다.
8. **일정, 지식, 매뉴얼, AI 사용 비용:**
   - 사용 빈도 데이터가 없어 제거 후보로는 단정할 수 없습니다. 로그 확인이 필요합니다.
9. **직원 추가 진입점 4곳 이상:**
   - 먼저 줄이기 쉬운 항목입니다. 그중 `Sidebar.tsx:SideFoot`의 하단 버튼은 '의견', '후원'과 같은 줄이라 중요도가 헷갈립니다.

## 권고 (우선순위)

1. **첫 화면 빈 상태:** `TodayPage`에서 큰 [새 업무] 안내와 예시 문장 입력칸을 제공합니다.
2. **온보딩 정리:** '나중에 하기'를 눌러도 '오늘의 업무'에 남도록 `Onboarding.tsx:handleLater`를 정리합니다. 연습 시작도 `map`에서 하는 것이 맞는지 재검토합니다.
3. **사이드바 단순화:** 주 메뉴 5개를 '오늘 / 대화 / 일 / 결과 / 설정'처럼 줄이고 '더보기' 항목을 합칩니다.

---

# 2. 숨은 기능

## 숨은 기능 전수 조사 (읽기 전용)

경로 기준은 `/Users/pc-2311001/flitto/poc/claude-office/app/src/renderer/`입니다. `…`는 이 경로의 생략입니다. 줄 번호는 대략입니다. 증거 없이 확인한 항목과 추정한 항목은 구분해 적었습니다.

## 0. 총평
- 아이콘만 있고 라벨이 없는 버튼은 grep으로는 한 건도 안 잡혔습니다. 한 줄에 `<button><Icon/></button>`으로 쓴 형태만 검사한 결과라서, 여러 줄로 쓴 버튼은 눈으로 확인하지 못했습니다.
- 확인된 것은 `PopMenu`/`ActionSheet` 같은 공용 컴포넌트가 `aria-label`/`title`을 받는다는 점입니다.
- 진짜 위험은 라벨 부재보다 **호버·롱프레스·입력창 안 기능**이 눈에 안 보이는 쪽입니다.

## 1. 호버해야만 나타나는 기능
1. `…/features/ChatExtras.tsx:BubbleMenu:~168`
   - 말풍선의 답장·복사 버튼은 `hidden group-hover:flex`입니다.
   - 폰에서는 `phone:hidden!`입니다.
   - 제안: 마지막 말풍선이나 선택한 말풍선에는 상시 작은 `⋯` 버튼을 보여 주세요.
2. `…/features/ProgressLine.tsx:~85`
   - 대기 중인 지시의 `[지금 보내기]`/`[취소]`가 `opacity-0 group-hover:opacity-100`입니다.
   - 터치 기기(`@media(hover:none)`)는 예외로 항상 보입니다.
   - PC에서는 대기 표시줄에 마우스를 올려야 보입니다.
   - 제안: 대기 줄에 항상 보이는 `[취소]`를 두세요.
3. 시간 표시(호버·포커스 때만 표시, 폰엔 없음)
   - `…/features/StaffPanel.tsx:RunTime:~297`
   - `…/features/ChatPage.tsx:hoverTime:~835`
   - `…/features/secretary/SecretaryChat.tsx:~144`
   - `…/features/MeetingLive.tsx:~156`
   - 제안: 묶음의 첫 말풍선 옆에는 시간을 상시 표시하세요.
4. `…/features/talkKit.tsx:useBubbleActions:~395`
   - 키보드 초점이 올 때만 보이는 투명 `⋯` 트리거입니다.
   - 마우스 사용자에게는 존재하지 않는 것과 같습니다.

## 2. 우클릭·더블클릭·길게 누르기·드래그 전용
5. `…/features/talkKit.tsx:useLongPress:~232`
   - 폰에서 약 450ms 길게 누르면 답장·복사 시트가 열립니다.
   - 안내 문구는 없습니다.
   - 제안: 첫 대화 때 "길게 눌러 답장·복사" 힌트를 한 번 보여 주세요.
6. 같은 파일의 `isMenuKey`(`:225`)
   - `Shift+F10`이나 메뉴 키로 말풍선 메뉴를 엽니다.
   - 키보드 사용자용이라 도움말에 한 줄만 추가하면 됩니다.
7. `…/features/StaffPanel.tsx:ResizeHandle:~447-488`
   - 직원 패널 왼쪽 가장자리를 끌면 폭이 바뀌고, 더블클릭하면 기본 폭으로 돌아갑니다.
   - 폭 조절은 폭 1.5px 막대뿐이고, `title`은 있습니다.
   - 제안: 호버 시 핸들 모양을 키우거나 "폭 조절" 칩을 보여 주세요.
8. `…/map/IsoOfficeScene.ts:setupCameraControls:~2218`
   - 트랙패드 핀치나 ⌘/Ctrl+휠은 확대입니다.
   - 두 손가락 스크롤이나 빈 곳 드래그는 이동입니다.
   - 터치에서는 핀치로 확대합니다.
   - 확대·이동 버튼이나 안내는 확인하지 못했습니다.
   - 제안: 지도 모서리에 `+ − 맞춤` 버튼을 두세요.
9. `…/components/image-viewer.tsx:~175-258`
   - 이미지 뷰어에서 휠·핀치 확대와 드래그 이동이 됩니다.
   - 이전/다음 버튼은 `aria-label`이 있습니다.
10. `…/components/attachments.tsx:bind:~40-52`
    - 입력창에 파일을 드래그앤드롭하거나 이미지를 붙여넣어 첨부할 수 있습니다.
    - 여러 줄 코드를 붙여넣으면 자동으로 ``` 코드블록으로 감쌉니다. 되돌리려면 ⌘Z입니다.
    - 안내 문구는 확인하지 못했습니다.
    - 제안: 입력창 placeholder에 "파일을 끌어다 놓거나 붙여넣기"를 추가하세요.
11. `…/features/island/IslandView.tsx:~389-397`
    - 폰에서 섬(Island) 카드를 위로 쓸어 올리면 닫힙니다(40px 이상).
    - 제안: 닫기 버튼도 병행하세요.
12. `…/deskPet/PetCharacter.tsx:~415-440`
    - 데스크 펫은 짧게 누르면 클릭입니다.
    - 움직이면 드래그로 이동합니다.
    - 제안: 설정 또는 펫 말풍선에 "끌어서 이동"을 알려 주세요.
13. `…/features/knowhow/KnowledgeFields.tsx:~56-59`
    - 태그 입력창에서 Enter나 `,`로 추가하고, 빈 칸에서 Backspace로 마지막 태그를 지웁니다.
14. `onContextMenu`(우클릭 메뉴)는 앱 자체 기능으로는 없습니다.
    - 위 `talkKit`의 롱프레스 보조 처리뿐입니다.

## 3. 단축키·입력 안에 숨은 기능
15. `…/App.tsx:~82-90`
    - ⌘/Ctrl+K는 어느 화면에서나 비서 빠른 창을 엽니다.
    - 폰은 상단 바 버튼으로 엽니다.
    - 제안: 사이드바나 상단 바에 `⌘K 비서` 버튼을 보여 주세요.
16. `…/features/workspace/WorkspaceSwitcher.tsx:useSwitchKeys:~113`
    - ⌘0은 이 PC, ⌘1~3은 연결된 PC로 전환합니다.
    - 제안: 전환 메뉴 항목 옆에 단축키를 표기하세요. 이미 표기했는지는 확인하지 못했습니다.
17. `…/features/ChatExtras.tsx:useFindShortcut:~745`
    - ⌘/Ctrl+F로 대화 안 찾기를 엽니다(`:717`).
    - 찾는 중 Enter는 다음, Shift+Enter는 이전입니다.
    - 제안: 대화 머리에 🔍 버튼을 두세요.
18. `…/lib/composerKeys.ts:~20-31`
    - Enter는 전송, Shift+Enter는 줄바꿈입니다.
    - ⌘+Enter(Windows는 Ctrl+Enter)도 줄바꿈입니다.
    - 폰은 Enter가 그냥 줄바꿈입니다.
    - 제안: 입력창 하단에 "Enter 전송 · Shift+Enter 줄바꿈" 힌트를 한 줄 넣으세요.
19. `…/components/slash-menu.tsx:SlashMenu:~109-150`
    - `/`를 치면 명령 목록이 뜹니다.
    - ↑↓로 이동하고 Tab/Enter로 선택합니다.
    - 개인 매뉴얼(📘), 랩, 팀 프로세스도 같은 곳에 섞여 나옵니다.
    - `/login` 등 일부 명령은 막혀 있고 안내만 나옵니다.
    - 사용처는 `…/features/StaffPanel.tsx:~1150`입니다.
    - 제안: 입력창 옆에 `/` 버튼을 두세요. 이미 `＋` 안에 "명령어 목록"이 있지만 "고급" 아래에 있습니다.
20. `…/components/mention-text.tsx:~7-30`
    - 단체방에서 `@이름`은 강조 표시되고, 강조된 이름만 실제 지시를 받습니다.
    - 자동완성 UI는 확인하지 못했습니다.
    - 제안: `@`를 입력하면 후보 목록이 뜨는지 점검하고, 없다면 추가하세요.
21. `…/map/iso/IsoPrototypeScene.ts:onKey:~571-576`
    - 가구 꾸미기 중 `R`(또는 `ㅂ` 아닌 `ㄱ`)은 회전, Enter는 확정, Delete는 보관, Esc는 취소입니다.
    - 제안: 가구를 든 상태에서 화면 하단에 `회전·확정·보관·취소` 버튼 바를 노출하세요.
22. 설정, 도움말 서랍
    - `…/features/HelpMenu.tsx`에 단축키 목록이 있는지는 확인하지 못했습니다.
    - 제안: 위 단축키를 모은 "단축키" 도움말을 만드세요.

## 4. '＋'·'⋯'·'고급' 안에 접힌 기능
23. `…/features/StaffPanel.tsx:PopMenu:~1153`
    - `＋` 메뉴에는 파일 붙이기, 매뉴얼대로 시키기, 고급(명령어 목록, 일하는 방식)이 들어 있습니다.
    - 자율 진행이 켜져 있으면 점이 찍힙니다.
    - 제안: 매뉴얼 실행은 입력창 위 칩으로 꺼내세요.
24. `…/features/staffPanel/PanelMenu.tsx:~1-30`
    - 직원 패널의 `⋯`에는 매뉴얼로 일 시키기, 지시·보고만 보기, 대화 기록 저장, 생김새 바꾸기, 퇴사가 있습니다.
    - 제안: "대화 기록 저장"은 패널 머리에 노출하세요.
25. `…/features/StaffPanel.tsx:~1301-1380`
    - 직원 정보 탭의 고급 안에 일하는 AI(엔진)와 승인 방식이 있습니다.
    - 제안: 정보 탭 상단에 "승인 방식" 요약 칩을 두세요.
26. `…/features/EquipmentTab.tsx:~19`
    - "앞으로의 승인 규칙(막기·승인·허용)"이 고급 접힘 안에 있습니다.
    - 제안: 도구 카드에 규칙 개수 배지를 붙이세요.
27. `…/features/ReviewTab.tsx:~23, ~219`
    - 코드 비교, 남길 설명(커밋), 검토 받으러 보내기(푸시·PR)가 '고급' 안에 있습니다.
    - 제안: 작업 완료 직후 "검토 보내기" 버튼을 기본 줄에 두세요.
28. `…/features/today/PendingDetail.tsx:~359-370`
    - 결재 상세의 `Adv` 안에 명령 보기와 "이 종류는 앞으로 자동 승인" 규칙이 있습니다.
    - 같은 `Adv`가 `…/features/ChatPage.tsx:942`, `…/features/InboxPage.tsx:500`에도 있습니다.
    - 제안: 자동 승인 규칙 만들기는 승인 버튼 옆의 보조 버튼으로 옮기세요.
29. 그 밖의 `Adv`(고급/자세히) 접힘 위치
    - `…/features/HireDialog.tsx:417,489,528,573`(팀·성능 등급·업무 지침·가져오기)
    - `…/features/OrgPage.tsx:787,1059`(앱 밖에서 일하는 직원)
    - `…/features/ManualEditor.tsx:294`
    - `…/features/NewManualDialog.tsx:197`
    - `…/features/ManualsPage.tsx:344`
    - `…/features/PlanUsageCard.tsx:231`
    - `…/features/RefDocsEditor.tsx:142`
    - `…/features/StaffExportDialog.tsx:152`
    - `…/features/QuickChat.tsx:247`
    - `…/features/ChatGroupDialog.tsx:173`
    - `…/features/knowhow/ToolDialogs.tsx:152`
    - 제안: 고용 때의 성능 등급은 이후 직원 카드에서도 한 번에 바꿀 수 있게 하세요.
30. `…/features/ChatRoomRail.tsx:~15,109`
    - 대화방 목록이 접힌 띠 뒤에 있고, 펼치기를 눌러야 겹쳐서 나옵니다.
    - 회의실과 빠른 대화 바로가기도 같은 곳에 있습니다.
    - 제안: 방 목록은 폭이 넉넉한 PC에서 기본으로 펼치세요.
31. `…/features/OrgPage.tsx:~994`
    - 오른쪽 칸의 무소속, 끝낸 프로젝트, 보관이 넓은 PC에서만 보입니다.
    - 좁은 화면에서는 어디에 있는지 확인하지 못했습니다.

## 5. 3단계 이상 깊은 메뉴 (SettingsPage)
32. `…/features/SettingsPage.tsx:SimpleList:~653-681`, `AllList:~683`
    - 기본은 "간단히" 보기이고, 하단의 `[모두 보기]` 버튼을 눌러야 나머지가 나옵니다(1단계).
    - 보기 선택은 localStorage(`ai-office.settingsView`)에 저장됩니다.
    - 간단히 보기에서 빠지는 항목은 아래와 같습니다.
      - 비서 설정(`SecretaryRows`)
      - 연결 서비스(`ConnectedServicesRow`)
      - 승인 규칙(`ApprovalRulesFold:~326`)
      - 화면 캡처(`CaptureRow`)
      - 절전(`SaverRow`)
      - 빠른 승인(`QuickApprovalRow`)
      - 데모데이(`DemoDayFold:~399`)
      - 사무실 이동(`OfficeMoveRow`)
      - 데스크 펫(`DeskPetFold:~436`)
      - 앱 밖 직원(`OutsideStaffRows:~468`)
      - 사용법·피드백(`GuideFold`, `FeedbackFold`)
    - 제안: 승인 규칙, 빠른 승인, 화면 캡처는 이름만이라도 간단히 보기에 남기세요. 또는 검색창을 추가하세요.
33. 깊이 구조
    - 모두 보기(1) → 그룹(2) → `FoldRow` 접힘(3) → 하위 행/슬라이더(4)
    - 4단계에 해당하는 예
      - `ProvidersFold` → `ProviderAccountRows`(`:223`)
      - `AutoApproveFold` → `AutoApproveSection`(`:250`)
      - `DeskPetFold` → 크기·투명도 슬라이더, "미리보기" 버튼(`:436-466`)
    - 접힘은 `openFolds` 상태로 관리합니다.
    - 상단 상태 칩이 `scrollTo`로 접힘을 열어 주기도 합니다(`StatusLine:~601`).
    - 제안: 상태 칩 연결을 늘리세요. 자주 쓰는 승인 방식은 설정 외에 직원 정보 탭에서도 바로 바꿀 수 있게 하세요.
34. `…/features/McpSection.tsx:~20`
    - 연결 서비스는 줄을 펼쳐야 출처, 이유, 자세히(명령/주소), `[고치기][지우기]`가 보입니다.
    - 제안: 줄 오른쪽에 `⋯` 또는 `[고치기]`를 상시 노출하세요.
35. 폰 `더보기` 시트
    - 사이드바 항목 일부를 아래 탭 대신 `더보기`로 보냅니다.
    - 위치는 `…/layout/PhoneShell.tsx:~329`입니다.
    - 도움말은 12-07에 상단 `?` 버튼으로 일부 꺼냈습니다(`:~79`).
    - 제안: 도움말·피드백·후원 같은 보조 항목은 `더보기` 맨 아래에 모으세요.

## 6. 우선순위 제안 (효과 큰 순)
1. 말풍선 답장·복사의 상시 `⋯` 노출(#1, #5)
2. 입력창 힌트: 파일 드롭·붙여넣기, Enter 규칙, `/` `@`(#10, #18~20)
3. 승인 규칙과 자동 승인의 고급 접힘 해소(#25~28, #32)
4. 지도 확대·이동 버튼, 꾸미기 중 버튼 바(#8, #21)
5. 도움말에 "단축키" 모음 추가(#15~17, #22)

## 7. 확인하지 못한 부분
- 여러 줄로 쓴 아이콘 버튼의 `aria-label` 유무는 전수 확인하지 못했습니다.
- `HelpMenu.tsx`의 단축키 항목 유무는 확인하지 못했습니다.
- `@` 입력 시 자동완성 UI 유무는 확인하지 못했습니다. `mention-text.tsx`는 강조 표시만 확인했습니다.
- 위 줄 번호는 grep과 부분 읽기에서 얻은 값입니다. 수정 전에 해당 줄을 다시 확인하세요.

---

# 3. 어려운 입력칸

비개발자에게 어려운 요소 조사 결과입니다. 경로는 모두 `/Users/pc-2311001/flitto/poc/claude-office/app/src/renderer/` 기준이고, 문구는 `/Users/pc-2311001/flitto/poc/claude-office/app/src/shared/i18n/dict/`에서 확인했습니다. 코드는 수정하지 않았습니다.

**전체 인상**
- 파라미터 중 온도·최대 토큰·컨텍스트 길이를 직접 입력하는 칸은 이 범위에 없습니다. 대부분 이미 한국어 안내로 가려져 있습니다.
- 남은 위험은 크게 세 가지입니다.
  - 시스템 프롬프트 칸이 비어 있음
  - MCP 추가 화면이 개발자용 그대로 노출됨
  - 권한·자율 설정이 용어와 체크박스 위주로 되어 있음
- StaffCard.tsx, SchedulePage.tsx, ProviderBanner.tsx, ProviderPicker.tsx, TokenSaverTop3.tsx에서는 날것 입력을 찾지 못했습니다.
  - StaffCard.tsx는 표시 전용입니다.
  - SchedulePage.tsx는 검색창과 정렬뿐입니다.

---

**A. 우선순위 높음 (날것 입력)**

1. `features/HireDialog.tsx`:HireDialog의 「직원 지침」 Textarea (`hire-prompt`, 고급 접기 안)
   - 현재: 시스템 프롬프트를 직접 쓰는 빈 칸입니다. 안내문은 "이 직원이 항상 지켜야 할 규칙이나 성격을 적어 주세요."(`hire.prompt.placeholder`) 한 줄뿐이고 예시·템플릿이 없습니다.
   - 제안: 칩 형태의 예시 템플릿을 둡니다. 예: "존댓말로 짧게 답하기", "모르면 추측하지 말고 되묻기", "숫자는 표로 정리". 클릭하면 칸에 삽입됩니다. 역할(`form.role`)에 맞춘 기본 지침을 자동으로 채우고, "규칙 / 말투 / 금지사항" 3칸 폼으로 나눠 조립하는 방식도 가능합니다. 비워도 괜찮다는 문구를 넣습니다.

2. `features/HireDialog.tsx`:HireDialog의 「직무 이름」 Input (`isCustomRole`)
   - 현재: 직접 입력 모드에서 placeholder가 "직무 이름"뿐입니다. 예시가 없고 40자 제한만 있습니다.
   - 제안: placeholder를 "예: 고객응대 담당, 번역 검수"로 바꿉니다. 이 직무에 대해 자주 쓰는 역할 칩도 함께 보여줍니다.

3. `features/HireDialog.tsx`:HireDialog의 「템플릿」 칩 (`handleTemplate`)
   - 현재: 칩에 `tpl.name · tpl.source`가 노출됩니다. source는 내부 출처 코드로 보이며 일반 사용자에겐 의미가 없습니다.
   - 제안: source 표기를 숨기거나 "기본 제공 / 내가 만든 것"처럼 풀어 씁니다. 설명(`tpl.description`)은 title 툴팁이 아니라 칩 아래 한 줄로 보여줍니다.

4. `features/McpAddDialog.tsx`:McpAddDialog (JSON / 명령 / URL 탭)
   - 현재: 개발자용 날것이 가장 많은 화면입니다.
     - JSON 탭의 placeholder가 `{ "mcpServers": { "jira": { … } } }`입니다.
     - 명령 탭의 `command` 칸은 `npx`, 인자(args) 칸은 `-y\n@org/mcp-server`, 환경변수 키는 `API_KEY`입니다.
     - URL 탭에는 `transport` 라디오(http/sse)와 헤더 키 `Authorization`이 있습니다.
     - 안내 배너는 "개발자용 고급 화면이에요"(`mcpAdd.advanced`)이고, 이름 칸은 "영문·숫자·_·-로 1~64자"(`mcpAdd.name.hint`)입니다.
   - 제안:
     - 탭 순서를 "추천 서비스 카드(Jira·Notion·Slack 등) → 주소 → 고급(명령·JSON)"으로 바꿉니다. 카드를 고르면 URL·명령을 자동으로 채우고, 사용자는 토큰만 붙여넣게 합니다.
     - transport는 기본 http로 자동 감지하고, 고급에만 노출합니다.
     - 이름은 서비스명에서 자동 생성합니다.
     - "API_KEY / Authorization"은 "접속 키(서비스 설정 화면에서 복사)"처럼 사람 말로 바꿉니다.
     - `showSecrets` 체크는 눈 모양 토글로 바꿉니다.

5. `features/McpSection.tsx`:McpSection
   - 현재: 설정 문구가 "MCP"라는 용어를 그대로 씁니다. 하단 체크박스 `equipment.mcp.autoAllow`는 "추가한 도구를 자동 허용"으로, 보안 영향이 있는데 위험 설명이 약합니다. 비용 설명은 접힌 `<details>` 안에 있습니다.
   - 제안: 제목을 "연결 도구(외부 서비스 연결)"로 바꿉니다. 자동 허용은 기본 꺼짐으로 두고, 켤 때 "읽기만 / 쓰기까지" 선택형으로 바꿉니다.

6. `features/ManualEditor.tsx`:ManualEditor의 「파일 이름」 `manual-name` (placeholder `weekly-report`)
   - 현재: 영문 소문자·숫자·하이픈으로 강제 변환(`replace(/[^a-z0-9-]/g,'-')`)합니다. 한글로 입력하면 `-`로 바뀌어 이유를 알 수 없습니다. 비우면 자동 생성되지만 이 칸이 보이는 것 자체가 부담입니다.
   - 제안: 기본은 숨기고 "고급: 파일 이름"으로 접습니다. 한글을 입력하면 "영문으로 바꿔 저장돼요"라고 실시간 안내합니다.

7. `features/ManualEditor.tsx`:ManualEditor의 본문 Textarea (`manual-body`, placeholder `'1. …\n2. …'`)
   - 현재: 마크다운 번호 목록을 가정하지만 설명이 없습니다. 단계별 지시문(`step.instruction`)은 "앞 단계 결과는 자동으로 같이 넘어가요"라고 안내해 비교적 양호합니다.
   - 제안: 본문에 완성된 예시 한 건을 placeholder로 넣고 "예시로 채우기" 버튼을 둡니다. NewManualDialog의 "내용 설명 → AI 초안" 흐름으로 유도합니다.

8. `features/ManualEditor.tsx`:ManualEditor의 `maxLoops` number Input (1~5)와 `onRevise` 선택
   - 현재: "이 단계에서 되돌아가기 → 최대 N번"이라는 루프 개념을 직접 입력합니다.
   - 제안: "수정 요청이 오면 이전 단계로 돌아감(최대 2번)"을 기본값으로 자동 채웁니다. 숫자 입력은 [1회/2회/3회] 선택형으로 바꿉니다.

**B. 중간 (파라미터·권한·모델)**

9. `features/ModelCards.tsx`:ModelCards (Fable / Opus / Sonnet / Haiku 라디오)
   - 현재: 모델 코드명이 그대로 노출됩니다. 힌트는 "가장 어려운 일 · 가장 느림", "아주 똑똑해요 · 느리고 사용량이 많아요", "가장 빨라요 · 간단한 일에 알맞아요"로 비교적 잘 풀려 있습니다. "기본"은 있고 NEW 배지와 점 5칸 사용량 표시도 있습니다.
   - 제안: 코드명 옆에 "정교함 / 균형 / 빠름" 같은 별칭을 병기합니다. 직무에 맞는 "추천" 표시를 자동으로 붙이고, 기본값을 "자동 추천"으로 둡니다. 점 5칸의 범례(`hire.model.usageLegend`)는 카드 위로 올립니다.

10. `features/HireDialog.tsx`:HireDialog의 Codex 모델 `NativeSelect`
    - 현재: Codex 모델은 `m` 문자열이 그대로 드롭다운에 나옵니다(예: gpt-계열 ID). 설명이 없습니다.
    - 제안: ModelCards와 같은 카드·별칭 체계로 통일하고, 기본값 옆에 "추천" 표시를 붙입니다.

11. `features/QuickChat.tsx`:QuickChat의 모델 `NativeSelect`, 폴더(cwd), 승인 모드(`ask`/`auto`), 질문 Textarea
    - 현재: 모델은 이름만 있는 드롭다운이고 `modelHelp`가 있습니다. "작업 폴더(cwd)"와 "묻기/자동"이 한 화면에 노출됩니다. 질문 칸에는 "예: 이 엑셀 수식이 왜 틀렸는지 봐 줘"라는 예시가 있어 양호합니다. 사용량은 "적음/보통/많음"으로 번역되어 있습니다(`usageLevel`).
    - 제안: 폴더가 없으면 "파일 없이 대화"를 기본으로 합니다. 승인 모드는 "하나씩 물어보기(권장) / 알아서 하기"처럼 쉬운 말로 바꿉니다. 모델은 접어 두고 "자동"을 기본으로 둡니다.

12. `features/EquipmentTab.tsx`:EquipmentTab의 정책 행 (web / shell / capture, `LevelPicker`)
    - 현재:
      - 샌드박스·권한에 해당하는 항목이 날것으로 노출됩니다: `shellNetwork`("명령 실행 중 인터넷"), `browserAuto`, `readOnly`/`risky` 체크.
      - `lightModelOff`(가벼운 AI 자동 전환) 체크박스도 있습니다.
      - 각 항목에 hint 문구는 있으나 레벨이 ask/auto/block 3단계라 의미를 알기 어렵습니다.
    - 제안:
      - "안전 / 균형 / 자유" 3단 프리셋을 맨 위에 둡니다. 선택하면 개별 항목을 자동으로 맞추고, 개별 설정은 "세부 조정"으로 접습니다.
      - ask/auto/block은 "매번 물어봄 / 알아서 함 / 못 하게 막음"으로 바꿉니다.
      - `shellNetwork`는 Codex 직원에게만 보이므로, 보이는 조건과 이유를 한 줄로 덧붙입니다.

13. `features/AutoApprove.tsx`:AutoApprove (「완전 자율」 체크 `isFull`, `AUTO_HOURS` 버튼)
    - 현재: "자동 결재"를 체크박스 하나로 켭니다. 시간(`hours`)은 버튼으로 고르는 선택형이어서 양호합니다. 위험 안내는 한 줄(`autonomy.fullHint`)입니다.
    - 제안: 켜는 순간 "무엇을 알아서 하는지" 예시 3개를 보여 주는 확인 모달을 띄웁니다. 기본은 "N시간만"으로 둡니다.

14. `features/Autonomy.tsx`:TaskAutonomy의 체크박스
    - 현재: 업무 카드에 `size-3`(12px)짜리 "자율" 체크박스가 10px 글씨로 있어 작고, 의미는 title 툴팁에만 있습니다.
    - 제안: 라벨을 "끝까지 알아서 진행"으로 바꾸고 첫 사용 시 툴팁이 아니라 한 줄 설명으로 보여 줍니다.

15. `features/SettingsPage.tsx`:SettingsPage의 토큰 절약 모드(`tokenSaverMode`) 스위치와 `RangeInput`(데스크 펫 크기·투명도)
    - 현재: "토큰"이라는 용어를 쓰지만 설명이 `settingsPage.tokenSaver.desc`에 접혀 있습니다. 슬라이더는 PET 크기·투명도라 AI 파라미터는 아닙니다.
    - 제안: "토큰 절약" 대신 "사용량 아끼기"로 바꿉니다. 켰을 때 어떤 일이 달라지는지 두 줄 예시를 보여 줍니다.

**C. 비교적 양호 / 소소한 제안**

16. `features/RefDocsEditor.tsx`:RefDocsEditor의 경로 Input
    - 현재: OS별 예시 placeholder(`~/문서/팀/서버 운영 규칙.md`)가 있어 양호합니다. 다만 경로를 직접 입력하는 방식입니다.
    - 제안: "파일 고르기" 버튼을 기본 수단으로 두고 경로 입력은 보조로 둡니다.

17. `features/NewManualDialog.tsx`:NewManualDialog
    - 현재: 예시 placeholder가 있고 담당 직원이 "자동"이라 양호합니다.
    - 제안: 예시 칩을 3개 클릭형으로 추가합니다.

18. `features/HireDialog.tsx`:HireDialog의 첫 업무 Textarea (`hire-first`)
    - 현재: 예시 placeholder가 있어 양호합니다("예: 랜딩 페이지 시안 3종의 색과 글자 크기를 맞춰 주세요.").
    - 제안: 선택한 직무에 맞게 예시를 바꿔 보여 줍니다.

19. `features/PlanUsageCard.tsx`:PlanUsageCard
    - 현재: 퍼센트 막대가 `Claude`/`Codex` 엔진 단위로 나오고 "플랜" 개념을 가정합니다.
    - 제안: "이번 주 N% 사용, 월요일 초기화" 한 줄 요약과 "한도가 차면 어떻게 되는지" 안내를 추가합니다.

20. `features/ProviderCards.tsx`, `features/ProviderBanner.tsx`, `features/ProviderPicker.tsx`
    - 현재: 이 범위에는 API 키 입력이 없습니다(로그인 방식). Claude/Codex라는 이름이 그대로 보이고 상태는 설치·로그인 단계로 안내됩니다.
    - 제안: 이름 옆에 "Claude = Anthropic의 AI, Codex = OpenAI의 AI" 한 줄을 병기합니다. 필요한 로그인 단계는 한 단계씩 순서대로 보여 줍니다.

**D. 공통 제안 우선순위**
1. 시스템 프롬프트와 MCP 두 곳에 예시 템플릿과 자동 채우기를 넣습니다.
2. 권한 3단 프리셋(안전/균형/자유)을 도입합니다.
3. 모델은 "자동 추천"을 기본값으로 하고 코드명은 보조 표기로 내립니다.
4. 개발자용 용어(MCP, transport, args, env, token, cwd, source)를 사용자 용어로 치환합니다.
5. 고급 항목은 접기로 숨기고, 켤 때 위험 확인을 받습니다.

---

# 4. 용어·문구

## 사용자 노출 한국어 문구 중 AI·개발 용어 점검 결과

읽기 전용으로 grep만 사용했습니다. 문구는 한국어 값만 봤고, 긴 문구는 일부를 잘라 옮겼습니다.

전체 인상은 다음과 같습니다.
- 이 사전은 이미 사무실 컨셉으로 많이 순화돼 있습니다. 예: 에이전트→직원, 샌드박스→결재, 스킬→매뉴얼, 컨텍스트→대화 기억.
- 남은 문제는 세 가지입니다.
  - 괄호 병기로만 풀어 쓴 용어
  - 영어 원문이 그대로 노출되는 곳
  - 실패 안내가 원인·다음 행동 없이 끝나는 곳
- 시스템 지시문(`autonomy.ts`, `staff.ts`, `helpers.ts`, `tools.ts` 일부)은 AI가 읽는 프롬프트입니다. 이 문구들은 표에서 제외했고, 아래 "제외·확인 필요"에 따로 적었습니다.

## 우선순위 표 (상위 52건)

파일은 `/Users/pc-2311001/flitto/poc/claude-office/app/src/shared/i18n/dict/` 아래입니다. 키가 길어 줄 번호로 표기했고, 큰따옴표는 생략했습니다.

### A. 사용자가 자주 보는 핵심 용어 (토큰·모델·엔진·로그)

| # | 파일:줄(키) | 현재 문구 | 제안 문구 | 이유 |
|---|---|---|---|---|
| 1 | featuresA.ts:244 `dashboardPanels.usedTokens` | 쓴 토큰 | 쓴 사용량 | 토큰은 전체에서 약 46회 나오는 최다 용어입니다. 대시보드·급여·카드에 반복 노출됩니다. |
| 2 | featuresA.ts:216 `dashboardPanels.todayTokens` | 오늘 토큰 | 오늘 사용량 | 같은 이유입니다. |
| 3 | featuresA.ts:64 `board.card.usage` | 🪙 {tokens} 토큰 · {cost} | 🪙 사용량 {tokens} · {cost} | 같은 이유입니다. 카드마다 노출됩니다. |
| 4 | featuresB.ts:1090,1092 `payroll.col.tokensIn/Out` | 입력 토큰 / 출력 토큰 | 읽은 양 / 쓴 양 | "입력·출력 토큰"은 개발자 용어입니다. 급여 컨셉이면 "읽은 글 / 쓴 글"도 좋습니다. |
| 5 | featuresB.ts:1086 `payroll.saved` | 절약된 토큰 약 {n} | 아낀 사용량 약 {n} | 용어 통일 |
| 6 | secretary.ts:271 `secretary.setting.tokenBudget` | 토큰 한도(일·주·월) | 사용량 한도(일·주·월) | 설정 화면 항목명입니다. |
| 7 | secretary.ts:299 / tokenSaving.ts:33,40 | 토큰 절약 모드 | 사용량 아끼기 모드 | 토글 이름이라 눈에 잘 띕니다. |
| 8 | tokenSaving.ts:5 `tokenSaver.title` | 이번 주 토큰 아끼기 Top 3 | 이번 주 사용량 아끼기 추천 3명 | "Top 3"은 영어이고 토큰도 있습니다. |
| 9 | game.ts:60-61 `mission.tokens500k/2m` | 토큰 50만 사용 | 일 시킨 양 50만 달성 | 미션 문구는 게임 톤이면 충분합니다. |
| 10 | chatMessenger.ts:195 | 토큰 예산을 이미 다 써서 단체방 지시를 보내지 않았어요… | 이번 달 사용량 한도를 다 써서 단체방 지시를 보내지 않았어요. 한도를 늘리거나 각 방에서 따로 지시해 주세요. | 원인과 행동은 있습니다. 용어만 바꾸면 됩니다. |
| 11 | logs.ts:30 | 대화가 길어져(한 번에 약 {k}천 토큰) 새 대화로 이어 갑니다. | 대화가 길어져 새 대화로 이어 가요. 직전 보고를 인수인계로 넘겨요. | 수치가 무의미한 개발 정보입니다. 괄호 부분을 삭제하세요. |
| 12 | logs.ts:79 `log.collabReason.overBudget` | 토큰 예산을 이미 다 씀(이번 한 번만 허용) | 사용량 한도를 넘었지만 이번 한 번만 허용했어요 | 용어 통일, 문장화 |
| 13 | staff.ts:298 | [인수인계] 이전 대화가 길어져 토큰과 속도를 아끼려고… | (AI 프롬프트라면 제외) | 사용자에게 보이는지 확인이 필요합니다. |
| 14 | featuresA.ts:896 `hire.model` / secretary.ts:209 | 모델(성능 등급) | 성능 등급 | 모델 용어는 약 23회 나옵니다. 괄호로 풀이하는 방식보다 사용자 언어인 "성능 등급"을 앞세우는 편이 낫습니다. |
| 15 | quickChat.ts:62 `quick.model.label` | 모델 | 성능 등급 | 같은 개념이 "모델"과 "성능 등급"으로 갈립니다(일관성 문제 참고). |
| 16 | tokenSaving.ts:13-14 | Fable 모델을 써요 / Opus 모델을 써요 | 가장 똑똑한(비싼) 등급이에요: Fable | 모델 코드명만으로는 의미가 전달되지 않습니다. |
| 17 | tools.ts:184,190,196,202 | 지금 모델은 {current}예요. 바꾸려면 /model 뒤에… | 지금 성능 등급은 {current}예요. 바꾸려면 /model 뒤에… | 슬래시 명령은 유지하되 설명어는 통일합니다. |
| 18 | pack.ts:183 | 모델 "{model}"은(는) 이 앱에서 고를 수 없어요. | "{model}" 등급은 이 앱에서 고를 수 없어요. 고를 수 있는 값: … | 다음 행동(선택지) 안내가 없습니다. |
| 19 | tools.ts:423 | 이 직원의 모델을 바꿔요 (default·fable·opus·sonnet·haiku) | 이 직원의 성능 등급을 바꿔요 (기본·fable·opus·sonnet·haiku) | `default` 같은 영어 값이 그대로 노출됩니다. |
| 20 | tools.ts:405 | 자동으로 요약하는 기준을 정해요 (auto 또는 토큰 수) | 대화가 길어졌을 때 자동으로 요약하는 기준이에요 ("자동" 또는 글자 분량) | auto·토큰 수는 개발자 용어입니다. |
| 21 | logs.ts:39,41 / chat.engineChanged | AI 엔진을 {from}에서 {to}(으)로 바꿨습니다. 모델은 기본값… | AI 계정을 {from}에서 {to}(으)로 바꿨어요. 성능 등급은 기본으로, 대화는 새로 시작해요 | "엔진"은 약 20회 나옵니다. 사용자 관점에서는 "AI 종류(Claude/GPT)"가 자연스럽습니다. |
| 22 | staff.ts:105-108 `staff.err.*` | 엔진이 중단 요청에 응답하지 않아 세션을 강제로 닫았어요 | 직원이 멈춤 요청에 반응하지 않아 대화를 강제로 닫았어요. 다음 지시 때 새로 열어요 | 엔진·세션·요청은 개발 용어이고, 일부는 `staff.deny.equip`처럼 "세션"이 노출됩니다. |
| 23 | officeMsg.ts:22 `sessionEnded` | {name} 세션을 종료했습니다. | {name} 님과의 대화를 마쳤어요 | 세션은 약 6회 나옵니다. |
| 24 | staff.ts:109 `staff.deny.equip` | 장비 교체로 세션을 다시 시작합니다. | 장비를 바꿔서 대화를 새로 시작해요 | 세션→대화 |
| 25 | quickChat.ts:48 | 앱의 대화 기록과 AI 세션 파일을 함께 지웁니다. 되돌릴 수 없습니다. | 이 대화의 기록과 AI가 기억하던 내용을 함께 지워요. 되돌릴 수 없어요. | "AI 세션 파일"은 의미 전달이 안 됩니다. 또한 경어체가 섞여 있습니다. |

### B. Git·개발 도구 용어

| # | 파일:줄(키) | 현재 문구 | 제안 문구 | 이유 |
|---|---|---|---|---|
| 26 | featuresB.ts:14, 1295 `*.log.commit` | 커밋 | 저장 기록 | 커밋은 약 13회 나옵니다. 이미 일부는 "저장 기록"으로 풀려 있습니다. |
| 27 | logs.ts:93 `log.commit` | 커밋: {text} | 변경 저장: {text} | 용어 통일 |
| 28 | featuresB.ts:1330,1332 `review.commit*` | 변경 설명(커밋 메시지) / 변경 확정(커밋) 결재 | 변경 설명 / 변경 저장 결재 | 괄호 병기는 "커밋"을 외우게 합니다. 괄호를 빼도 문맥이 통합니다. |
| 29 | v3tools.ts:147 | ‘이대로 두기’를 누르면 … 이 PC에 기록돼요(커밋). | …이 PC에 기록돼요. | 같은 이유입니다. |
| 30 | v3tools.ts:135 | 바뀐 파일을 이 PC에 기록(git commit)하지 못했어요. 아래 실행 결과를 보고 원인을 고쳐 주세요… | 바뀐 파일을 저장하지 못했어요. 아래 오류 내용을 보고 고친 뒤 다시 눌러 주세요 | 일반 사용자가 "실행 결과"를 해석하기 어렵습니다. AI에게 맡기는 버튼을 함께 제공하는 쪽이 낫습니다. |
| 31 | featuresB.ts:1308 `review.windowsNote.detail` | 필요한 프로그램: Git for Windows, GitHub CLI. 저장 기록 남기기 = 커밋, 올리기 = 푸시, 검토 요청 = PR이에요. | "필요한 프로그램"을 따로 안내하고 약어 풀이는 도움말로 이동 | 용어 풀이가 한 줄에 몰려 있습니다. |
| 32 | featuresB.ts:1316 `review.revert.staleDetail` | 저장 기록 = 커밋, 작업 줄기 = 브랜치예요. | 이 문구 자체가 용어 해설입니다. 본문을 "작업 줄기"로 풀고 해설은 삭제 | 두 개념을 나란히 외우게 합니다. |
| 33 | featuresB.ts:1333-1335 | 검토 요청 제목(PR) / 올리고 검토 요청(PR) / GitHub 프로그램(gh) | 검토 요청 제목 / 올리고 검토 요청 / GitHub 연결 프로그램 | PR·gh 병기를 도움말로 이동합니다. |
| 34 | officeMsg.ts:28, logs.ts:94 | 🚀 PR을 올렸어요 / PR 생성: {text} | 🚀 검토 요청을 올렸어요 / 검토 요청 생성: {text} | 같은 개념이 "PR"과 "검토 요청"으로 갈립니다. |
| 35 | featuresB.ts:570,609,610 `approval.effect.git*` | {remote}의 {branch} 브랜치에 올려요 / 받아와 지금 브랜치에 합쳐요 | {remote}의 {branch} 작업 줄기에 올려요 / …지금 작업 줄기에 합쳐요 | 브랜치는 약 6회 나옵니다. 이미 "작업 줄기"를 쓰는 곳(tools.ts:249)이 있어 통일하면 됩니다. |
| 36 | featuresA.ts:693,699 | 허용 명령 예: ls·cat·grep·git status/diff/log / 막는 명령 예: rm -rf·sudo·git push --force | 파일 보기·찾기 같은 읽기 명령 / 한꺼번에 지우기·관리자 권한·강제로 올리기 같은 위험 명령 | 예시가 전부 명령어라 비개발자는 이해하기 어렵습니다. |
| 37 | featuresB.ts:926 | 제외하는 설정 파일: 셸 설정(.zshrc 등), .ssh, 깃 훅, CI 설정. 코드 올리기 = git push. | 제외하는 설정 파일: 컴퓨터 설정·보안 열쇠·자동 배포 설정 | 파일명 나열은 숨기고 "고급 정보"로 접는 편이 낫습니다. |
| 38 | featuresB.ts:889 | …~/.claude/settings.json에 알림 연결(hooks) 5개를 더해요. …settings.json.claude-office.bak으로 백업하고… | Claude 설정 파일에 알림 연결 5개를 더해요. 바꾸기 전에 백업을 남겨요 | 경로는 상세 보기로 접습니다. |
| 39 | featuresA.ts:824,830 | 저장 기록 설정(.git) / 저장소에 올리기(git push) | 변경 기록 보관함 / 코드 올리기 | ".git" 같은 리터럴은 제거하는 편이 낫습니다. |

### C. 연결·권한·MCP·스킬

| # | 파일:줄(키) | 현재 문구 | 제안 문구 | 이유 |
|---|---|---|---|---|
| 40 | featuresA.ts:812, secretary.ts:230, featuresB.ts:1382,1404 | 매뉴얼(스킬) | 매뉴얼 | 같은 개념이 "매뉴얼"과 "스킬"로 갈립니다. tools.ts:345,381,393은 "스킬"만 씁니다. |
| 41 | featuresA.ts:777 `mcpAdd.tab.json` | 설정 붙여넣기(JSON) | 설정 붙여넣기(고급) | JSON은 비개발자에게 의미가 없습니다. |
| 42 | featuresA.ts:793 | …연결 도구 설정(mcpServers)을 통째로 붙여도 되고 | …다른 앱의 연결 설정을 통째로 붙여도 되고 | 내부 키 이름 `mcpServers` 노출 |
| 43 | featuresA.ts:755 / :730 | 로그인 필요 / 연결된 서비스 | 연결 도구 | MCP를 "연결 도구"·"연결된 서비스"·"MCP"로 혼용합니다. |
| 44 | tools.ts:333,387 | 여러 에이전트를 순서대로 부리는 작업 흐름(워크플로) / 다른 에이전트(AI 일꾼) | 여러 직원에게 순서대로 일을 맡기는 업무 흐름 / 지금 일하는 다른 직원 | 대부분 "직원"으로 바꿨으나 여기만 에이전트가 남아 있습니다. |
| 45 | tools.ts:261 | 기억 공간(컨텍스트) | 대화 기억 | 다른 곳은 "대화 기억"이라 쓰는데 여기만 컨텍스트를 병기합니다. |
| 46 | tools.ts:327 | Claude API로 앱을 만들거나 고치는 일을 도와요 | AI 기능이 들어간 앱을 만들거나 고치는 일을 도와요 | API |
| 47 | tools.ts:351 | 플러그인(기능 묶음)을 만들고 다듬는 일을 도와요 | 확장 기능(기능 묶음)을 만들고 다듬는 일을 도와요 | 이쪽은 풀이가 있어 양호합니다. |
| 48 | featuresB.ts:938 `policy.*` | 시스템 설정·권한 변경 (`approval.verb.system`, featuresB.ts:649) | 컴퓨터 설정·접근 허용 변경 | "권한"이 7회 나옵니다. |
| 49 | featuresB.ts:35 | GPT(Codex) 프로그램이 없어서… | GPT 프로그램(Codex)이 없어서… | "Codex" 병기는 필요한지 확인이 필요합니다. |
| 50 | featuresB.ts:38,39 / v3tools.ts:64 | 터미널의 {engine}에서 이어서 열어요 / 터미널(명령을 입력하는 검은 창) | 명령 창에서 이어서 열어요 | 터미널은 20회 나옵니다. v3tools.ts:64만 풀이가 있고 다른 곳은 풀이가 없습니다. |
| 51 | featuresA.ts:602, connect.ts 전반 | 브라우저 대신 {window}이 열리면…, Tailscale, 포트, 공유기가 문을 열어 줬어요 | "밖에서 쓰기" 마법사로 순화되어 있고 외부 서비스명은 불가피 | featuresB.ts:141 `remote.step.port`의 "포트"만 "연결 번호(포트)"(connect.ts:94)와 표기가 다릅니다. |
| 52 | settings.ts:59 | …터미널(윈도우는 PowerShell)에서 claude를 실행해 /login … | 앱의 [로그인] 버튼을 우선 안내하고, 명령줄 방법은 "다른 방법"으로 접기 | 비개발자에게 요구하는 행동으로는 어렵습니다. |

## 에러·실패 안내 점검

양호한 편입니다. 대부분 "~하지 못했어요 + 다시 시도"로 되어 있고, 일부는 원인까지 적혀 있습니다. 좋은 예는 connect.ts의 `connect.fail.*`, artifact.ts:89,101, v3org.ts:193입니다. 문제는 다음과 같습니다.

1. **원인 없이 재시도만 안내**
   - artifact.ts:9, featuresA.ts:225, featuresA.ts:394 `dashboardPanels.decideFailed`·`meeting.outcome.failed`: "처리하지 못했어요. 다시 시도해 주세요."
   - chatMessenger.ts:224, v3report.ts:179 `v3pay.plan.failToastDesc`: "잠시 뒤 다시 시도해 주세요"
   - 제안: "인터넷 연결을 확인한 뒤 다시 눌러 주세요. 계속되면 설정 > 문의에서 알려 주세요"처럼 확인할 점과 문의 경로를 추가합니다.
2. **원시 오류 문자열 직접 노출 (`{error}`, `{reason}`)**
   - main.ts:110 `chat.runError`: "오류로 멈췄어요. 다시 보내 주세요. ({error})"
   - featuresA.ts:286 `manuals.editor.draftFailed`, orgCard.ts:113,118, officeMsg.ts:39 `meetingAborted`, tools.ts:208, settings.ts:98 `provider.codex.loginFailed`, v3settings.ts:8, v3meeting.ts:250 `v3sched.fail.detail`: "자세히: {detail}"
   - 제안: 사람이 읽는 원인 문장을 앞에 두고, 원문은 "자세히 보기"로 접습니다.
3. **조각 문구 (`{reason}` 앞뒤 문장이 어색할 수 있음)**
   - featuresB.ts:936,937 `autoApprove.error.on/off`: "켜지 못했어요{reason}."
   - v2today.ts:97 `pending.hist.failed`: "멈춤: {reason}"
   - 제안: `{reason}`이 비는 경우와 영어 원문일 때를 점검합니다.
4. **내부 정보 노출**
   - artifact.ts:89: "옛 버전(1.4.5 미만)일 수 있어요". 버전 번호는 도움이 되지만 "업데이트해 주세요"를 덧붙이세요.
   - staff.ts:105-108: 엔진·세션 용어 (A-22 참고)
5. **오류 표기 혼재**
   - chatMessenger.ts:13 "{name} 오류로 멈춤", featuresA.ts:222 "오류", featuresB.ts:12 "오류"는 단어만 있고 안내가 없습니다. 오류 유형(연결·한도·로그인 등)을 나눠 표시하세요.
   - 이 파일들에서 "에러"는 쓰이지 않고 "오류"로 통일돼 있습니다.

## 용어별 빈도 (ko 값 기준, 대략)

| 용어 | 횟수 | 상태 |
|---|---|---|
| 로그 | 약 148 | 대부분 "로그인"의 일부입니다. 순수한 "로그"는 거의 없습니다. 실제 목록은 "기록"으로 풀려 있습니다. |
| 도구 | 약 77 | "연결 도구"·"사무실 도구"·"결재 없이 허용하는 도구" 등이 섞입니다. |
| 설치 | 약 59 | 정상 일상어입니다. |
| 토큰 | 약 46 | 핵심 개선 대상 (표 #1-12) |
| 모델 | 약 23 | "성능 등급"과 혼용 |
| 터미널 | 약 20 | 풀이가 일부에만 있음 |
| 엔진 | 약 20 | "AI 엔진"과 provider/계정이 혼용 |
| 커밋 | 약 13 | "저장 기록"과 혼용 |
| 권한 | 7 | |
| 스킬 | 7 | "매뉴얼(스킬)" 병기 |
| 브랜치 | 6 | |
| 세션 | 6 | |
| 에이전트 | 4 | 마지막 잔재: tools.ts:333,387 |
| API | 4 | |
| CLI·JSON | 각 4 | |
| MCP | 3 | 사용자 문구에서는 거의 없고, 대부분 내부 도구 이름(`mcp__office__*`)입니다. |
| 프롬프트 | 2 | 대부분 순화 완료 |
| 컨텍스트 | 1 | tools.ts:261 |

파이프라인·샌드박스·워크트리·스트리밍·임베딩·환경변수·타임아웃·스택·디버그·페이로드·캐시는 한국어 문구에서 0건입니다.

## 일관성 문제 (같은 개념 다른 이름)

1. **모델 / 성능 등급 / 엔진 / AI 엔진 / 요금제**: 모델은 "성능 등급"(hire, secretary), "모델"(quickChat, tools)로 갈립니다. 엔진은 "AI 엔진"(Claude·GPT), "GPT(Codex)", `provider`로 갈립니다. 제안은 "AI 종류"와 "성능 등급" 두 단어로 고정하는 것입니다.
2. **토큰 / 사용량 / 비용**: featuresA.ts:501은 "토큰(AI가 읽고 쓴 글의 양)"으로 풀고, v3report.ts:147은 "AI가 읽고 쓴 글의 양(토큰)"으로 순서를 바꿔 씁니다. "예산 / 한도"도 혼용됩니다. `chatMessenger.ts:195`는 "예산", `secretary.ts:271`은 "한도"입니다.
3. **스킬 / 매뉴얼**: 한쪽은 "매뉴얼(스킬)", 다른 쪽(tools.ts)은 "스킬"만 씁니다. 하나로 통일해야 합니다.
4. **MCP**: "연결 도구", "연결된 서비스", 영어 `mcpServers`, 내부 도구명이 섞여 있습니다.
5. **커밋 / 저장 기록 / 변경 확정 / 변경 설명**: 같은 행위를 4가지로 부릅니다.
6. **PR / 검토 요청 / 변경 검토 요청**: 괄호 병기와 단독 표기가 섞여 있습니다.
7. **브랜치 / 작업 줄기**: tools.ts:249는 병기하고 featuresB.ts:570 등은 "브랜치"만 씁니다.
8. **세션 / 대화 / 대화 기억 / 컨텍스트**: 같은 개념이 4가지 이름으로 나옵니다.
9. **에이전트 / 직원 / 일꾼 / 도우미 / 팀원**: 대부분 직원으로 통일돼 있으나 tools.ts에 "에이전트(AI 일꾼)"가 남아 있고, "도우미"(helpers)와 "팀원"의 구분도 불분명합니다.
10. **로그 / 기록 / 활동**: 화면 항목은 "기록"인데 `log.*` 키는 문구에 "커밋:" 같은 개발 접두사를 씁니다.
11. **오류 / 멈춤 / 실패 / 못했어요**: 안내 어조가 일정하지 않습니다.
12. **포트 / 연결 번호 / 문(포트)**: featuresB.ts:141과 connect.ts:94, featuresB.ts:211이 서로 다른 설명을 씁니다.
13. **경어체 혼재**: "~습니다"(quickChat.ts:48, officeMsg.ts, logs.ts)와 "~요"(대부분)가 섞여 있습니다.

## 제외·확인 필요

- 아래 파일의 일부 `ko` 값은 AI에게 가는 시스템 프롬프트입니다. 다른 파일에도 비슷한 문구가 있을 수 있습니다.
  - `autonomy.ts`
  - `staff.ts`: 43, 72, 624, 642
  - `helpers.ts:31`
  - `tools.ts`: 52, 58, 159
  - `featuresA.ts`: 403-404
- 이 문구들의 `mcp__office__*`, `AskUserQuestion`, `Agent 도구`, `report_artifact`는 사용자에게 보이지 않아야 정상입니다. 화면에 노출되는지는 호출 경로를 확인해야 합니다.
- 읽기 전용으로 grep만 사용했습니다. 줄 번호는 현재 파일 기준입니다.