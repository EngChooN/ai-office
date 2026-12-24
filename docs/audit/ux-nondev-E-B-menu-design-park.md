# E·B 메뉴 구조 정리 — 설계안 (박패턴, 유지보수성 관점)

코드는 고치지 않음. 구현은 정리드. 최가독 안은 받지 않아 비교하지 않음.

## 1. 요구사항 해석 / 사실 확인
- 메뉴 목록의 단일 출처는 `renderer/features/navGroups.ts`의 `NAV_GROUP_DEFS`. 사이드바(`Sidebar.tsx`)·폰 더보기(`PhoneShell.tsx` `moreGroups`)가 모두 이걸 읽음 → 메뉴 항목 가감은 여기 한 곳에서 시작.
- 실제 단축키 코드는 2개뿐: ⌘K(`App.tsx:84`), ⌘F(`ChatExtras.tsx:748`). **⌘1~3 PC 전환은 코드에 없음**(app 전체 검색). 지시의 "실제 코드의 단축키만"에 따라 C7 목록은 2줄. ⌘1~3은 대표 확인 필요.
- 직원 추가 입구는 현재 코드에 9곳: Sidebar(연습 단계 전용), App.tsx:191(머리), Dashboard 95·104, PhoneShell 195·200, TodayPage 563, OfficeMap 503, Tutorial·Onboarding.
- `showsTabRow`, `OWN_TAB_VIEWS`(settings 포함)가 탭 줄 규칙을 갖고 있음 → E5는 여기 + UpdatesPage 탭 부분.

## 2. 변경할 부분 (책임별)
| 항목 | 위치 | 방법 |
|---|---|---|
| E1 보드 사이드바에서 제거 | `navGroups.ts` | `work` 묶음의 `isMain` 제거가 아니라 **묶음 자체를 정의에서 빼되 `board` View는 남김**. `groupOfView('board')`가 undefined가 되면 현재 메뉴 강조가 깨지므로 `board` 탭을 `today` 묶음 `tabs`에 합치는 안을 추천(탭 2개가 되면 NavTabs가 뜨므로 `OWN_TAB_VIEWS`에 `today`·`board` 추가) |
| E1 목록\|보드 전환 | `TodayPage.tsx` 머리 | 기존 `BoardPage`는 그대로 두고 TodayPage가 `viewMode`('list'\|'board')로 `BoardPage`를 렌더. 보드 구현은 건드리지 않음. 폰 `PHONE_TABS`에서 `board` 제거(탭 5칸 → 4칸 + 더보기 확인 필요) |
| E2 | `navGroups.ts` | `meeting` 묶음 제거. 단 `setView('meeting')` 바로가기·`groupOfView`가 쓰이므로 `meeting` 탭을 `talk` 묶음에 편입(이미 `showsTabRow`가 PC talk 탭 줄을 숨김) |
| E3 | `Sidebar.tsx` `SideFoot`의 `FeedbackDonateLinks` 삭제 | `HelpMenu`에는 이미 '지원' 섹션(feedback·donate 줄, HelpMenu.tsx:199~)이 있음 → 새로 만들 것 없이 사이드바 쪽만 삭제 |
| E5 | `OWN_TAB_VIEWS`/`NavTabs`, `UpdatesPage` | updates 화면에서 탭 줄 대신 '← 설정' 버튼(`setView('settings')`) |
| B4 | `Dashboard.tsx` 머리를 정식 입구로. `SideFoot`의 연습 단계 `hire` 버튼 삭제 | 투어는 `data-tour="hire"`를 쓰므로 **Dashboard 머리 버튼에 `data-tour="hire"`를 옮기고**, 연습 p1 단계에서 `setView('dashboard')`가 먼저 되게 함 (Tutorial.tsx:73, 269). 빈 사무실 띠(OfficeMap)·Today 빈 안내 끝 버튼은 `setView('dashboard')` 이동으로 교체. App.tsx:191(공통 머리 버튼)은 확인 필요 — 중복이면 제거 |
| B5 | `navGroups.ts` `secretary` 묶음을 배열 앞쪽(주 메뉴 끝 또는 더보기 맨 위)으로, 라벨 '비서' | 라벨은 `nav.secretary`·`v2sec.topbar`·`shell.secretary` 3개 키가 따로 있음 → 같은 말('비서')로 4개 언어 통일. 사이드바 SearchButton의 ⌘K 표시는 그대로 |
| C7 | `HelpMenu.tsx` | '더 보기' 섹션에 `단축키` 줄 → 눌러서 펼치는 목록. 데이터는 `SHORTCUTS` 상수 배열(키·i18n 키) 한 개로 두고, 이후 단축키가 늘면 이 배열만 고침 |

## 3. 구조 선택과 이유
- **데이터는 `navGroups.ts` 한 곳**: 사이드바·폰 모두 이 목록을 읽으므로 PC·폰 불일치가 안 생김. 이득: 항목 가감이 한 파일. 비용: `board`/`meeting` View를 묶음에 편입하는 방식이라 탭 규칙 예외(`OWN_TAB_VIEWS`)가 늘어남.
- **보드 화면은 재사용만**(재작성 금지): 변경 영향이 TodayPage 머리의 토글 한 개로 한정. `viewMode`는 로컬 상태(`useState`)로 충분, 기억하려면 기존 `rememberTab` 방식과 별개로 localStorage 한 줄(필요하면).
- **공통 컴포넌트는 새로 만들지 않음**: 단축키 목록은 1곳에서만 쓰므로 일반화하지 않음. HelpMenu 안 작은 상수 + 줄 하나.
- 직원 추가는 "입구 한 곳"이지 모든 호출을 지우는 게 아님: `setHireOpen(true)` 자체는 Dashboard 머리에만, 다른 곳은 이동만. 이득: 입구 위치 변경 때 한 군데.

## 4. 오류·상태 처리
- 보드 View 직접 호출(`setView('board')`, 알림·딥링크)이 남아 있어도 `today` 묶음 안에서 보드 보기로 열리게 `TodayPage`가 초기 `viewMode`를 `view === 'board'`로 결정.
- 연습·둘러보기가 `nav-work`, `nav-meeting`, `hire`를 가리키는지 `tourTarget`·Tutorial 목록에서 확인 필요(없어진 대상은 투어가 멈춤).

## 5. 검증 방법
- `navGroups` 순수 로직 시험: ① `board`·`meeting` View가 어느 묶음에 속하는지 ② `visibleGroups`·`moreGroups`에 '회의'·'업무 보드' 메뉴 없음 ③ `secretary`가 더보기 끝이 아님.
- 사이드바 시험: 의견·후원 버튼 없음, HelpDrawer에 있음, '단축키'에 ⌘K·⌘F 2줄.
- 직원 추가: `setHireOpen(true)` 호출처가 Dashboard·튜토리얼·온보딩 외에 없는지 grep 검사.
- i18n 4개 언어 키 동시 추가 시험은 기존 사전 시험이 막아 줌.
- 캡처: PC 사이드바(넓은 창 / 좁은 창), 폰 하단·더보기, 오늘의 업무 목록|보드 전환, 도움말 단축키.

## 6. 정리드가 정할 것
1. ⌘1~3은 코드에 없음 → 목록은 ⌘K·⌘F만 두는 것을 추천(대표 미확인).
2. 보드를 `today` 묶음에 편입(추천) vs 묶음은 두고 메뉴에서만 숨김(`hidden` 플래그 추가). 편입이 구조가 단순함.
3. App.tsx:191 머리의 '직원 추가'가 어느 화면에서 보이는지 확인 후 유지/제거.
