# 유리 규칙 점검 (2026-12-06, 오큐에이, 읽기·캡처만 — 코드 수정 없음)

기준: dev-reference.md 25절 + 시안 glass-rules.html + "같은 역할은 같은 부품·모양", "선택 묶음은 내용 폭만큼만".
방법: 미리보기(5299, lang=ko·tips=0, 빌드 12-06 04:50본) 1400·390 × 밝음·어둠으로 17개 화면 캡처(`<화면>-<pc|ph>-<light|dark>.png`) + 코드 grep.

## 뿌리 원인 (한 줄)
"기간·분류 고르기" 부품이 둘로 갈라져 있음.
- `Segmented`(ui/segmented.tsx): 한 줄 유리 묶음 `glass-field` + 고른 칸이 떠오름. 내용 폭(`w-max`).
- `Chip`(ui/chip.tsx): 낱개 회색 알약(`bg-(--fill)`), 고르면 검정. 유리 아님. 줄 바꿈 감쌈.
- `ChipSelect`(BoardPage)·`chipButton`/`chipCls`(ResultsPage·UsagePane의 PopMenu 버튼): Chip 모양을 따로 복제.
Chip 사용처 약 45곳 중 "머리 밑 분류·기간 고르기" 역할이 Segmented와 다른 모양으로 쓰임.

## 대표가 짚은 3곳 (모두 재현됨)
| 화면 | 위치 | 문제 | 규칙 근거 | 고칠 방향 | 파일 |
|---|---|---|---|---|---|
| 보고·결과물(Gallery 뷰) | 머리 밑 찾기 줄: '최근 7일·최근 30일·전체' | 낱개 회색 알약 3개(고른 칸 검정). 회의 '지금·지난 회의' 유리 묶음과 모양 다름 | 25절 "머리 밑 분류·기간 알약=유리", 같은 역할 같은 부품 | `Segmented` 하나로 교체 | features/results/ResultsPage.tsx:283-287 |
| 보고·결과물 | '종류: 전체'·'프로젝트: 전체' | `PopMenu`에 Chip 모양을 복제한 회색 알약(`chipButton`). 유리 펼침 메뉴는 맞지만 단추가 회색 | 같은 역할 같은 모양 (업무 보드 `ChipSelect`와도 또 다름) | 머리 밑 거르기 단추는 `glass-field` 알약 하나로 공용화(보드 ChipSelect·결과물·사용비용 정렬 통일) | ResultsPage.tsx:265-270, BoardPage.tsx:239 |
| AI 사용 비용 | 머리 밑 '오늘·이번 주·이번 달' | 낱개 회색 알약 3개 | 위와 같음 | `Segmented` 교체 | features/PayrollPage.tsx:108-114 |
| AI 사용 비용 | 머리 '지금 확인'(유리, 흰 떠 있는 알약) vs 같은 높이 아래 '달 고르기'(회색 Chip) | 같은 줄 높이에 두 모양. 머리 밖 둘째 줄은 규칙상 알약이지만 '지금 확인'만 유리 | 같은 역할 같은 모양 | '달 고르기'를 기간 묶음 옆 유리 알약으로(Segmented 오른쪽에 붙이거나 같은 glass-field) | PayrollPage.tsx:116 |
| AI 사용 비용 | 직원별 사용량 카드 안 '정렬: 많이 쓴 순'(파란 아닌 검정 알약), '팀' | 직원 6명 초과 때만 보임(TOOLS_FROM=6, 미리보기엔 6명이라 캡처 못 함 → 코드 판독). 카드 안 알약이 검정 채움으로 눈에 띔 | 카드 안=유리 X는 맞지만, '정렬은 늘 켜짐'을 검정 채움으로 표현해 '선택됨'과 혼동. 대표가 '파란 알약'이라 한 것과 일치하는지는 앱 창에서 확인 필요 | 정렬은 선택 상태가 아니라 메뉴 단추이므로 중립 회색 알약, 팀 거르기와 동일 모양 | features/payroll/UsagePane.tsx:72-76,90 |
| 회의 > 새 회의 | '발언 바퀴' 1바퀴·2바퀴·3바퀴 | 트랙 폭 484(부모 폭 꽉참), 오른쪽 텅 빔. 폰 390은 326 꽉참(폰은 자연스러움) | "선택 묶음은 내용 폭만" | `className="w-full max-w-none p-0"` 삭제(코드 주석에 시안 '.meeting-seg'라 의도했지만 규칙과 충돌). 폭이 필요하면 `block` 말고 기본 `w-max` | features/meeting/MeetingForm.tsx:155-163 |
| 회의 > 새 회의 | 고른 칸 파란 테두리 | **재현 못 함.** 마우스 클릭 직후엔 안 보임(코드상 `focus-visible` outline-(--focus)=키보드 포커스·programmatic focus 때만). 대표 화면은 키보드 이동/탭 포커스 또는 폼이 열리며 자동 포커스된 상태로 추정 | "불필요한 포커스 링 X" | 앱 창에서 재현해 보고, Segmented 칸은 링 대신 고른 알약 강조로 대체(`outline-offset`·inset) 검토 | ui/segmented.tsx itemClass |

## 화면별 (17+1개, 사무실 지도 포함. 나머지 'Secretary·QuickChat·Updates'는 아래)
유리 점검 범위: 머리 버튼·검색칸(자동 유리)·탭바·왼쪽 메뉴는 17개 화면 PC·폰 모두 유리로 보임(썸네일 대조).
| 화면 | 위치 | 문제 | 규칙 근거 | 고칠 방향 | 파일 |
|---|---|---|---|---|---|
| Today | '오늘 할 일·완료·보관' Segmented(206) + 아래 Chip(필터) | 같은 화면에 유리 묶음과 회색 낱개 Chip 혼재 | 같은 역할 같은 부품 | 거르기 Chip을 Segmented/공용 알약으로 | features/today/TodayPage.tsx:185 |
| Secretary | '카드 모음' Segmented / 아래 제안 Chip 4개('지금 다들 뭐 해?' 등) | 제안 Chip은 입력줄 위 '떠 있는' 요소인데 회색 평면. 폰은 카드 모음 묶음 폭 0(숨김 상태, 의도 여부 확인 못 함) | 떠 있는 입력줄·버튼=유리 | 제안 Chip에 glass-field | features/secretary/SecretaryChat.tsx:69 |
| Org | '팀 구성' Segmented / 필터 Chip(전체·대기·리더 없음) / 층 Chip(1층·2층) | Segmented와 Chip 혼재, 층 선택은 별개 모양 | 같은 역할 같은 부품 | 필터는 Segmented | features/OrgPage.tsx:257-263, 839 |
| Board | '업무 거르기' Segmented(180) + ChipSelect 3개(프로젝트·담당·기간) | 같은 줄에서 유리 묶음 + 회색 알약(ChipSelect) 혼재. 폰은 Segmented가 358 중 190 | 같은 모양 | ChipSelect를 공용 유리 알약으로 | features/BoardPage.tsx:157-200, 239 |
| Inbox(결재함) | '결재함' Segmented / '그룹' Chip 줄 / 기록 Chip | 혼재 | 같은 모양 | Chip→공용 | features/InboxPage.tsx:183,341 / ApprovalTab.tsx:117,300 |
| Chat | 방 머리(PC)는 25절로 유리. 찾기줄 '이 방/모든 방' 버튼 | 테두리+파란 채움 작은 알약(text 11px), 어디에도 없는 모양 | 같은 역할 같은 모양 | Segmented 소형으로 | features/ChatExtras.tsx:668 |
| Meeting | '지금·지난 회의' Segmented(기준), 새 회의 폼의 팀·직원 Chip | 폼 안 Chip은 내용층이라 OK. 발언 바퀴만 위 표 참조 | — | — | MeetingForm.tsx |
| Manuals | '매뉴얼·지식' Segmented / 분류 Chip 4개 | 혼재 | 같은 모양 | Chip→공용 | features/ManualsPage.tsx:273-284 |
| Knowledge | 종류 Chip | 머리 밑 분류가 Chip(회색) | 머리 밑 분류=유리 | 공용 | features/KnowledgePage.tsx:206-211 |
| Gallery(보고·결과물) | 위 표 | — | — | — | — |
| Schedule | '일정' Segmented / 상태 Chip | 혼재 | 같은 모양 | Chip→공용 | features/SchedulePage.tsx:178 |
| Report(하루 기록) | '업무별 결과·하루 기록' Segmented + '업무별/시간순' Segmented + 필터 Chip | 한 화면에 Segmented 둘 + Chip 줄 | 같은 모양 | Chip 줄→공용 | features/ReportPage.tsx:454,488 |
| Payroll | 위 표 | — | — | — | — |
| Settings | '화면 모드'·'화면 테마' Segmented(폭=부모, flex-wrap) / 위 탭 Chip(일반·AI·사무실…) | 설정 칸 안 선택 묶음은 내용층이라 OK. 위 섹션 탭 Chip은 회색 낱개 | 머리 밑 분류=유리 | 섹션 탭은 Segmented(tablist) | features/SettingsPage.tsx:634, 161, 426 |
| Shop | PC '상점 분류' glass-field 묶음 / 폰 Chip 2개(가구·소품, 모두 10개) | PC는 규칙 준수(좋은 예). 폰은 Chip으로 모양 다름 | 같은 모양 | 폰도 같은 유리 | features/ShopPage.tsx:163,202 |
| Updates | 탭(설정·업데이트 소식) Segmented | 이상 없음(썸네일 기준) | — | — | — |
| QuickChat | 방 머리 '업무로 만들기'·✕ | 25절에서 처리됨. 별도 캡처는 못 함(미리보기 view 없음) | — | — | — |
| Secretary(Dashboard 요약 줄) | 상태별 요약 글자 버튼 | 글자 버튼 묶음(밑줄 선택) — 같은 역할(상태 거르기)인데 또 다른 모양 | 같은 모양 | Segmented | features/Dashboard.tsx:140 |
| 사무실 지도 | 층 Chip(OfficeMap), 직원 목록 층 Chip, 꾸미기 탭 Chip(DecorDrawer) | 지도 위 떠 있는 층 선택 Chip은 회색 평면 (지도 위=유리여야) | 떠 있는 조작=유리 | 층 Chip→glass-field | map/OfficeMap.tsx:360-364, DecorDrawer.tsx:91 |
| 직원 패널 | WorkStyle Segmented 2개, 탭 Segmented 3개 | 이상 없음(코드 판독), 패널 탭은 pills 변형이라 일부러 다름 | — | — | staffPanel/WorkStyle.tsx |

※ '이상 없음'으로 적은 화면도 17개 화면 모두 캡처는 했으나, 썸네일 수준(밝은·어두운)에서 본 것이고 확대 비교는 대표 3곳·보고·결과물·AI 사용 비용·새 회의만 함.

## Segmented 사용처 15곳 판정(폭·모양)
- 내용 폭 OK: 오늘·결재함·회의·매뉴얼·지식·일정·팀 구성·보고 보기방식·화면 모드(설정, 부모 폭이라 부모가 좁음) 등.
- 늘어남: **MeetingForm 발언 바퀴(`w-full`)**, 업무 보드 `block` 여부는 코드 판독 못 함.
- 폭 0: Shop·Secretary 폰은 폰에서 숨김 상태(`hidden`)라 측정 0 — 문제 아님으로 추정(확인 못 함).
- Segmented 안 쓰고 버튼 따로 늘어놓은 선택 묶음: Chip 약 45곳(위), ChipSelect(Board), chipButton(Results), chipCls(Payroll UsagePane), scopeBtn(ChatExtras), Dashboard 요약 글자 버튼, Quick/OrgCreate/Hire 대화창 안 선택(내용층이라 규칙상 OK).

## 확인 못 한 것
- 앱 창(9333) 실제 화면 — 미리보기 빌드만 봄. 정리드가 지금 같은 파일을 고치는 중이라 빌드가 최신 코드와 다를 수 있음(빌드 12-06 04:50).
- 포커스 링 파란 테두리(재현 못 함), '정렬' 알약(직원 7명 이상 데이터 필요).
- 확인 창·사진 창·도움말·꾸미기 패널·직원 패널 팝업은 별도 캡처 안 함(코드 판독 또는 25절 기록 의존).
- 투명도 줄이기·대비 높이기 상태, 흐림 미지원 화면.
- 18개 중 Secretary·QuickChat 폰 일부 상태.

## 정리드 수정 후 (2026-12-06)
방법: 위와 같은 스크립트(미리보기 5299, 새로 빌드)로 17개 화면 × PC 1400·폰 390 × 밝음·어둠 + 대표 3곳 추가 장면을 다시 찍음 → `after/<같은 이름>.png`. 전후 비교 `after/compare-*.png`.
수치(68장 전부): 화면 오류 0, 가로 넘침 0, 머리 밑 회색 낱개 알약(Chip) 0 (전: 비서 4·직원조직 2·보고결과물 3·AI 사용 비용 4·설정 5·상점 2).
원칙: 머리 밑 하나만 고르기 = `Segmented`(내용 폭) · 머리 밑 펼침 거르기 단추 = 공용 유리 알약 `ui/filter-pill`(`filterPillClass`·`FilterSelect`) · 카드·폼·대화창·설정 칸 안 = `Chip` 그대로 · 떠 있는 조작 = 유리 (dev-reference 25절).

| 화면 | 고친 곳 | 판정 |
|---|---|---|
| 보고·결과물 | 기간 '최근 7일·30일·전체' → Segmented(231px, 내용 폭) / '종류·프로젝트' 단추 → 공용 유리 알약 | 고침 (compare-gallery-pc-light) |
| AI 사용 비용 | 기간 '오늘·이번 주·이번 달' → Segmented(204px) / '달 고르기' → 유리 알약, 기간 묶음 바로 옆 / 카드 안 '정렬' → 중립 유리 알약(검정 채움 없앰), '팀' → 같은 알약(거르면 밝은 유리+파란 글자) | 고침 (compare-payroll-pc-light). 정렬·팀 알약은 직원 7명 이상 때만 보여 화면 확인 못 함(코드만) |
| 새 회의 | 발언 바퀴 484px(꽉 참) → 187px(내용 폭). 고른 칸 파란 테두리: Segmented 칸 포커스 테두리를 키보드 이동 때만 은은하게(마우스·창 열릴 때 저절로 잡힌 포커스엔 없음) | 고침 (compare-meeting-new-pc). 팀·직원 Chip은 폼 안이라 그대로 |
| 오늘 | 종류 Chip 5개 → Segmented / 담당 펼침 → 유리 알약 | 고침 |
| 비서 | 입력줄 위 예시 질문 → 유리 알약(빈 화면·빠른 비서도 같은 부품이라 같이 유리) | 고침 |
| 직원·조직 | 전체·대기·리더 없음 → Segmented / 팀 층(1층·2층) → Segmented | 고침 |
| 업무 보드 | 프로젝트·담당·기간 펼침(ChipSelect) → 유리 알약(FilterSelect) | 고침 (compare-board-pc-light). 측정상 '꽉 참'은 감싼 칸이 묶음 크기라 생긴 착시, 화면은 내용 폭 |
| 결재함 | 묶음 Chip 줄·처리한 결재 Chip → Segmented / 직원 펼침 → 유리 알약. 직원 패널 결재 탭 2곳도 Segmented | 고침 |
| 대화 | 찾기 '이 방/모든 방' → 작은 Segmented | 고침 (찾기를 열어야 보여 캡처엔 없음, 코드·타입 검사로 확인) |
| 회의 | '지금·지난 회의' 기준 그대로 | 이상 없음 |
| 매뉴얼 | 분류 Chip 4개 → Segmented / 직원 펼침 → 유리 알약 | 고침 |
| 지식 | 종류 Chip → Segmented(건수 흐린 글자) | 고침 (미리보기 지식 0건이라 묶음이 안 보임, 코드 확인) |
| 일정 | 상태 Chip → Segmented / 담당·정렬 펼침 → 유리 알약(정렬은 중립) | 고침 |
| 하루 기록 | 거르기 Chip 줄 → Segmented / 직원 ▾ → 유리 알약 | 고침 |
| 설정 | 좁은 창·폰 위 분류(일반·AI·사무실…) → Segmented(옆으로 밀어 보기). 설정 칸 안 '화면 모드' Segmented는 내용층이라 그대로 | 고침 |
| 상점 | 폰 앞·지금·뒤 분류 → PC와 같은 유리 묶음, '모두 N개' → 유리 알약, 분류 고르기 칸 회색 → 유리. PC 그대로 | 고침 |
| 업데이트 | — | 이상 없음 |
| 사무실 지도 | 층 Chip → 유리 Segmented, '밖으로' → 유리 알약 / 꾸미기 탭 Chip → Segmented | 고침 (건물 안·꾸미기 패널은 캡처 안 함, 코드 확인) |
| 직원 목록 요약 줄 | 상태 글자 버튼(밑줄) → Segmented('전체 n' 추가). 같은 일을 하던 PC 상태 펼침 목록은 뺌 | 고침 |

달라진 동작: 직원·조직 거르기, 매뉴얼 분류, 직원 목록 요약 줄은 '고른 걸 다시 누르면 전체로'가 없어지고 '전체' 칸을 누름. 지도 층 버튼 화면 읽기 표시가 aria-current → aria-pressed.
확인 못 한 것: 앱 창(9333) 실제 데이터, 정렬·팀 알약(직원 7명 이상), 키보드 포커스 테두리의 실제 맥 화면, 투명도 줄이기·대비 높이기.
