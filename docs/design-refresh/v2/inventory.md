# AI Office 2.0 · 페이지·컴포넌트 인벤토리와 개선 포인트

- 작성: 김기획 (PM) · 2026-12-03 · 앱 1.10.1 기준 · 2.0 디자인 개편 시안 1/5단계
- 확인 방법: **코드(`app/src/renderer`)·사전·기존 캡처로 확인했다. 이번에 앱을 새로 띄워 화면을 찍지는 못했다(확인 못 함).** 화면 모습은 기존 캡처(`../impl-shots`, `../mobile-390`, `../connect-workspace`, `../secretary-resume`, `../themes`)를 재사용한다.
- 코드는 바꾸지 않았다. 중복을 피하려고 이미 정리된 문서는 **링크만** 걸고 새 내용만 적는다.

## 0. 한 화면 요약

**현재 상태**: 화면 17개(메뉴 16 + 업데이트 소식) + 보조 창 5종(온보딩·비서 창·데스크펫·소식 팝업·코치 투어)을 한 벌의 부품(shadcn 10종 + 직접 만든 공통 부품 17종)으로 그린다. 구조는 사이드바 10묶음(PC) ↔ 아래 탭·더보기(폰)로 이미 한 틀을 공유한다.

**2.0에서 가장 크게 바뀔 곳 5개**
1. **부품 통일**: 모달 33곳·빈 화면·칩·상태 배지가 화면마다 제각각 → 한 세트로 묶는다(가장 큰 효과).
2. **업무 보드·결재함·대화방**: "AI가 일하는 흐름"이 한눈에 보이게(진행·결과 쌓임). 지금은 버튼 10종 이상, 상태 용어가 기획자 말투.
3. **설정·매뉴얼실**: 한 화면에 항목이 몰림(설정 4분류 안에 섹션 다수, 매뉴얼 창 항목 7개+). 접기·단계화.
4. **이모지 → 아이콘**: 화면 노출 380곳(125종). 라이트·다크·테마 5종에서 색이 안 맞는 주범. [emoji-inventory](../emoji-inventory.md)·`../icons` 재사용.
5. **폰 3배치(세로·가로·접이식 분할)와 PC가 같은 부품을 쓰게**: 지금은 `isSlim`/`isSplit` 분기가 화면 안에 흩어져 있다.

**지키는 제약**: 사무실 그림은 실제 캡처 그대로(색 변경 금지) · 4개 언어(ko·en·ja·zh) 글자 길이 · 테마 5종(라벤더·블루·테라코타·세이지·로즈)×라이트·다크 · 특수 테마(레트로 `theme-retro.css`, 크리스마스 `theme-christmas.css`) 충돌.

---

## 1. 화면(페이지) 인벤토리

폰 배치: **세로**(폭 600 미만) · **가로**(높이 500 미만, 헤더 접음) · **접이식 분할**(폭 600~840, 좌우 2칸) · PC(폭 840 초과). 기준값은 `layout/layoutState.ts`.
규모는 파일 줄 수(대략의 복잡도). 기존 진단은 [usability-audit/audit.md](../usability-audit/audit.md) 2·3부를 따른다.

| # | 화면 | 메뉴 묶음 / 파일 | 규모 | 한 줄 역할 | 지금의 불편·어색한 점 | 2.0 개선 제안 |
|---|---|---|---:|---|---|---|
| 1 | **사무실** | 사무실 / `map/OfficeMap.tsx`, `map/iso/*` | 큼 | 아이소 사무실 그림 위에서 직원 상태·꾸미기·버튼 | 업무 모드에선 숨겨짐. 그림 위 버튼·배지·말풍선이 글자 이모지(✓ 🙋 📋)로 섞여 테마와 안 맞음. 그림이 꽉 차서 폰 세로에서 작게 보임 | **그림은 그대로**, 주변 오버레이(버튼·배지·툴팁)만 공통 부품으로 교체. 직원 상태 칩 통일 |
| 2 | **업무 보드** | 일 › 보드 / `BoardPage.tsx` | 625 | 할 일→진행→검토→완료 칸반 | 카드 만들기→담당 지정→시작이 분리돼 "올리고 안 시작" 실수. 팀장 기획 용어(하위 업무·취합 중)가 날것. 버튼 10종+ · 빈 보드 예시 없음 | 카드 상태를 **진행 흐름 막대**(누가·어디까지·결과)로 표현. 기본 버튼 1개+더보기로 정리. 빈 칸에 예시 카드 |
| 3 | **대화방**(단체·팀·1:1) | 대화 › 대화방 / `ChatPage.tsx`, `ChatRoomRail`, `ChatSide`, `ChatSlimBar`, `RoomListColumn` | 1101 | 보고·결재·위임이 오가는 채팅 | 메뉴 "단체방" vs 화면 "대화방" 불일치. 입력창 placeholder가 길고 기호 위주. 보내면 누가 받는지 불명. "+" 메뉴 4묶음 설명 없음. 방 목록·헤더가 폰·접이식에서 따로 분기 | 말풍선 종류(사람·직원·시스템·결재 카드·결과물 카드) 세트화. **받는 사람 칩**을 입력창 위에 상시 표시. 방 3종(단체·팀·1:1) 헤더 통일([chat-header](../chat-header/) 재사용) |
| 4 | **결재함** | 결재함 / `InboxPage.tsx`, `ApprovalTab`, `ApprovalBand`, `ApprovalSummary`, `secretary/ApprovalCards` | 188+239 | 직원 권한 요청·질문 일괄 처리 | 빈 화면은 모범(복제 대상). "모두 승인" 위험 안내 약함, 명령이 코드로 보임. 종류 3섹션(회의 결정·기획 확인·매뉴얼 단계) 구분 설명 없음. 반려=일상어 아님 | **결재 카드** 1종 부품(무엇을·왜·위험도·승인/거절). 위험도 색 규칙. 종류 탭/칩. [approval-effect-*](../approval-effect-decision.md) 결정 재사용 |
| 5 | **직원 카드·고용** | 직원 › 대시보드·조직 / `Dashboard.tsx`, `OrgPage.tsx`, `StaffCard`, `StaffRow`, `StaffPanel`(1439), `HireDialog`(538), `StaffMarketDialog`, `StaffExportDialog`, `AvatarEditor` | 큼 | 직원 목록·상세·고용·장비 | StaffPanel 1439줄에 탭(정보·장비·검토 등)이 몰려 있음. 고용창은 "자세히 설정"이 접혀 구성은 좋으나 "AI"·"모델"·"결재 방식" 용어 어렵고 "고용 후 AI 변경 불가"가 작은 글씨. 대시보드 카드와 조직 카드 모양이 다름 | **직원 카드 1종**(상태·지금 하는 일·진행·최근 결과)을 대시보드·조직·대화 사이드·폰 패널에서 같이 사용. 고용 = 3단계(직무→이름→확인), 되돌릴 수 없는 선택 강조 |
| 6 | **설정** | 설정 › 설정 / `SettingsPage.tsx`, `ProviderCards`, `ModelCards`, `McpSection`, `RemoteSection`, `AutoApprove`, `TuningControls`, `PlanUsageCard` 등 | 541+ | 일반·AI·사무실·연결 4분류 | 분류 안에 섹션이 길게 이어지고 스위치·선택·카드가 섞임. 용어(토큰·MCP·스킬)는 [settings-simplify](../settings-simplify/) 용어집 적용 중. 폰은 PC 전용 항목 숨김 분기 | **설정 행 부품**(제목·설명·컨트롤 한 줄) + 접는 섹션. 검색. 테마 선택은 [themes/picker](../themes/picker.html) 재사용 |
| 7 | **매뉴얼실** | 지식 › 매뉴얼 / `ManualsPage`, `ManualEditor`, `NewManualDialog`, `RefDocsEditor` | 194+ | 업무 순서 문서(개인·여러 명) 만들기·교육 | [audit 1부](../usability-audit/audit.md): 창 하나에 항목 7개+, 이름이 영문 슬러그, 저장 불가 이유 없음, "교육" 개념 낯섦 | 진입 3갈래(말로 설명·템플릿·직접) 카드, 단계 편집을 **세로 흐름도**로. 이미 [specs/manuals.md](../../specs/manuals.md)에 개편 방향 있음 → 시안만 새로 |
| 8 | **워크스페이스·연결** | 설정 › 연결 / `connect/ConnectSection`, `ConnectParts`, `RemoteSection`, `RemoteUpgradeNotice`, 상단 PC 전환 | 중 | 폰↔PC 연결, 여러 PC 전환 | 연결 상태·다른 PC·초대가 설정 안 깊이 있음. 전환 UI가 **대표 결정: 1안 상단 드롭다운**([connect-workspace](../connect-workspace/)) | 결정된 1안 그대로 시안화. 연결 상태 칩을 헤더에 상시. 연결 끊김 빈 화면 부품 통일 |
| 9 | **업데이트 소식** | 설정 › 소식 / `UpdatesPage.tsx`, `WhatsNew`(팝업), `AppUpdate`, `lib/changelog.ts` | 266+86 | 버전별 새 기능·다운로드 | 4개 언어 글자 길이 편차. 팝업(한 번만)과 페이지(기록)가 따로 | 버전 카드 1종 + "무엇이 달라졌나" 짧은 요약·이전 버전 접기. [updates-news](../updates-news/) 재사용 |
| 10 | **온보딩** | 첫 실행 / `Onboarding.tsx`, `Tutorial`, `CoachTour`, `FirstHint` | 303+311+266 | 로그인→폴더→첫 업무→준비 | 구조는 좋음. 폴더 용어 개발자식, 매뉴얼·회의·지식 소개 없음, 연습 튜토리얼이 부가 버튼 | [onboarding-shorten/final](../onboarding-shorten/final.html) 확정안 위에 새 부품 입히기. 진행 점·카드 세트 |
| 11 | **비서 창** | 비서 / `features/secretary/*`, `QuickSecretary`, `QuickChat`, `QuickManageDialog` | 중 | 무엇이든 시키는 입구(메뉴 맨 위) + 작은 빠른 창 | 대화방과 말풍선·결재 카드·비교 보기가 **비슷하지만 다른 부품**(CompareView 등)으로 따로 있음. 빠른 창과 본 화면의 모습 차이 | 대화방과 **같은 말풍선·결재 카드** 사용. 비서 얼굴(`SecretaryFace`)만 개성 요소로. [secretary-resume](../secretary-resume/) 재사용 |
| 12 | **폰/PC 틀** | `layout/PhoneShell.tsx`, `Sidebar`, `NavTabs`, `useLayout` | 85+54+ | 같은 메뉴 목록을 PC 사이드바·폰 아래 탭에 | 세로·가로·분할마다 헤더·입력창 접힘 규칙이 화면 코드 안에 흩어져 있음. 폰 "더보기"에 화면이 많이 쌓임 | 틀 3종(PC·폰·분할) 정의서와 시안. 폰 아래 탭 5개+더보기 규칙 명시. [mobile-390](../mobile-390/)·[android-pc-layout](../../specs/android-pc-layout.md) 재사용 |

### 메뉴에는 있으나 이번 요청 목록에 없는 화면 (2.0 범위에 넣을지 대표 확인 필요)

| 화면 | 파일 | 규모 | 현재 점 | 제안 |
|---|---|---|---:|---|
| 회의 | `MeetingPage`, `MeetingLive`, `MeetingOutcomeDialog` | 516 | "발언 바퀴"·"위임" 용어 어려움, 예상 사용량 표시 약함 | 포함 권장(대화 계열) |
| 일정 | `SchedulePage` | 159 | 단순 | 부품 교체만 |
| 지식 창고 | `KnowledgePage` | 214 | 토큰·태그 용어 | 부품 교체 |
| 갤러리(결과물) | `GalleryPage`, `artifact-card/viewer` | 287 | "결과가 쌓임"을 보여 줄 핵심 화면 | **2.0 컨셉에 중요 → 포함 권장** |
| 보고서 | `ReportPage` | 306 | | 부품 교체 |
| 급여 | `PayrollPage`, `PlanUsageCard` | 126 | 토큰·₩ 혼재 | 부품 교체 |
| 상점 | `ShopPage` | 550 | 게임 개념 한꺼번에, 업무 모드에선 숨김 | 우선순위 낮음 |

### 보조 창·오버레이

| 항목 | 파일 | 비고 |
|---|---|---|
| 데스크펫(바탕화면 캐릭터·패널) | `deskPet/*` (별도 창 2개 `main/petWindow.ts`) | 앱 본체와 부품이 다름. 2.0 범위 밖 권장(확인 필요) |
| 레벨업·데모 무대 | `LevelUp`, `DemoStage` | 게임 연출. 범위 밖 권장 |
| 알림·토스트 | `lib/toast.tsx`, `AlertBar`, `ProviderBanner` | **공통 부품에 포함** |

---

## 2. 공통 컴포넌트 인벤토리

### 2-1. 기본 부품 (shadcn, `components/ui`)

| 부품 | 변형·특징 | 지금의 점 | 2.0 제안 |
|---|---|---|---|
| Button | default(그라데이션)·destructive·outline·secondary·ghost × 크기(h-8/h-9…) | 레트로 테마가 `data-variant`로 받침을 따로 그림. 위험 버튼 일관성 약함 | 5종 유지, 아이콘 버튼·로딩 상태 추가 |
| Input·Textarea·Select·Label | 기본형 | 일부 화면은 `<select>`를 직접 씀(설정 언어 등) | Select 부품 통일, 오류 표시 형식 |
| Switch | 기본형 | | 설정 행 부품과 묶음 |
| Card | 기본형 | 화면마다 카드 모서리·그림자 다름 | 카드 3등급(평면·강조·결재) |
| Badge | 기본형 | 상태 칩이 화면마다 따로 구현(WorkStatusChips, WaitReasonLine) | **상태 칩 1세트**(대기·진행·검토·완료·오류) |
| Dialog | 33개 파일에서 사용 | 모달 크기·헤더·푸터 규칙 제각각, 폰에서 시트로 바뀌는 규칙 불명 | 모달·바텀시트 1세트 |
| Page | 페이지 틀 | | 제목·설명·액션 슬롯 규격화 |

### 2-2. 직접 만든 공통 부품

| 부품 | 파일 | 용도 | 2.0 제안 |
|---|---|---|---|
| 빈 화면 안내 | `empty-guide.tsx` | 빈 목록 | 결재함 방식(무엇·언제 생김·다음 행동)으로 표준화 |
| 더보기 접기 | `more-toggle.tsx` | "자세히 설정 ⌄" | 설정·매뉴얼·회의에 확대 |
| 팝업 메뉴·슬래시 메뉴 | `pop-menu.tsx`, `slash-menu.tsx` | "+" 메뉴, 명령 | 같은 메뉴 부품으로 통일 |
| 결과물 카드·뷰어 | `artifact-card/viewer.tsx` | 직원이 만든 파일 | "결과가 쌓임" 핵심 부품, 갤러리·대화·보드 공유 |
| 마크다운·멘션 글 | `markdown.tsx`, `mention-text.tsx` | 말풍선 본문 | 표·코드 블록 스타일 |
| 첨부 | `attachments.tsx` | 이미지·파일 | |
| 아이콘 | `duo-icon.tsx`, `duo-icon-data.ts`, lucide | 투톤 아이콘 | 이모지 대체 세트로 확장([icons](../icons/)) |
| 도우미 배지·PC 전용 안내 | `helper-badge`, `pc-only-state`, `not-on-windows` | 상태 안내 | 빈 화면 부품과 통합 |
| 맨 아래 붙이기·오류 경계 | `stick-to-bottom`, `load-error-boundary` | 채팅 스크롤·불러오기 실패 | 오류 화면 시안 추가 |
| 탭 | `NavTabs.tsx`(메뉴), 화면별 자체 탭 | 설정 4분류, 직원 패널, 보드 | **탭 1종 + 세그먼트 1종** |
| 말풍선·결재 카드·질문 상자 | `ChatPage` 내부, `QuestionBox`, `PlanCard`, `RunCard`, `ConfirmCard` | 채팅 안 카드들 | 말풍선 5종 세트(사람·직원·시스템·결재·결과물) |
| 진행 표시 | `ProgressLine`, `WorkStatusChips`, `WaitReasonLine` | 직원이 지금 하는 일 | "AI로 일하는" 느낌의 핵심 → **진행 줄 1종** |
| 토스트·배너 | `lib/toast`, `AlertBar`, `ProviderBanner` | 알림 | 종류별 색·아이콘 규칙 |

### 2-3. 테마·토큰

| 항목 | 현재 | 비고 |
|---|---|---|
| 포인트 색 테마 5종 | 라벤더·블루·테라코타·세이지·로즈 × 라이트·다크 (`../themes/tokens.css`, 글자 대비 AA 통과) | 2.0도 "공통 부품 + 포인트 색만 다름" 원칙 유지 |
| 특수 테마 | 레트로(`theme-retro.css`), 크리스마스(`theme-christmas.css`) | 부품마다 `data-variant`·별도 CSS로 덮어씀 → **새 부품 구조 확정 후 충돌 점검 필요**(구현 검토 단계) |
| 이모지 | 화면 노출 380곳 | 아이콘 교체 대상. 데이터에 이모지가 들어 있는 곳(상점·미션·투어)은 데이터 수정 필요 |
| 글자 | `fonts/`, 로그 글꼴 설정 | 4개 언어 줄바꿈 확인 필요 |

---

## 3. 공통으로 보이는 문제 (화면별 표에서 반복된 것)

1. 같은 역할의 부품이 화면마다 다르다 → 상태 칩·모달·탭·카드·말풍선·빈 화면.
2. 이모지·글자 기호가 아이콘 역할을 해서 테마·다크에서 어긋난다.
3. 한 화면에 선택지가 한꺼번에 나온다(설정·매뉴얼·보드 버튼) → 접기·단계화 규칙이 없다.
4. "지금 AI가 무엇을 하고 있고 결과가 어디 쌓이는지"가 화면마다 다른 방식으로 보인다.
5. 폰 배치 분기가 화면 코드 안에 흩어져 있다.
6. 용어(토큰·MCP·스킬·반려·발언 바퀴)가 화면마다 남아 있다 → 시안 글자에 쉬운 말 적용.

## 4. 다음 단계(2/5~)에 넘기는 것

- 대표에게 확인할 것: ① 레이아웃 구조까지 바꿀지(A 유지 / B 일부 재구성) ② 회의·갤러리·일정·지식·보고서·급여·상점·데스크펫을 2.0 범위에 넣을지(위 표 권장: 회의·갤러리 포함, 데스크펫·상점·레벨업 제외).
- 시안 전 직접 확인할 것: 앱 실제 화면 새 캡처(이번엔 못 함), 4개 언어 최장 글자 위치.
- 재사용 자료: [emoji-inventory](../emoji-inventory.md) · [themes](../themes/) · [usability-audit](../usability-audit/audit.md) · [mockup.html](../mockup.html) · [mobile-390](../mobile-390/) · [connect-workspace](../connect-workspace/) · [onboarding-shorten](../onboarding-shorten/) · [secretary-resume](../secretary-resume/) · [chat-header](../chat-header/) · [approval-effect-decision](../approval-effect-decision.md)
