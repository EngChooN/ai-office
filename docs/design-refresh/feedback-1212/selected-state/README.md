# 선택 표시 시안 (2026-12-12)

요청: "선택이 되었을 때 파란 아이콘으로만 표시되는 거 가시성이 아쉽다, 시안 여러 개".
결정: 대표가 **A안(옅은 파란 판 + 굵은 글자)** 고름. 기록은 `renewal/dev-reference.md` 119절.

## 시안 파일
- `A.css`~`D.css`: A 옅은 파란 판 / B 옆 막대 / C 아래 점 / D 파란 꽉 찬 판
- `compare-A~D.png`: 지금 vs 시안 비교 그림 (PC 1400·태블릿·폰 390, 밝음·어둠)
- `shot.mjs`(태블릿·폰 미리보기 찍기), `pc.mjs`(실제 앱 창 1400 찍기), `compose.py`(비교 그림 합치기)

## '선택 = 색만(또는 거의 색만)'인 곳 목록
코드에서 aria-selected·aria-current·aria-pressed·선택 클래스와 CSS를 따라가 판정. 앱 코드는 안 바꿈.

### 이번 시안 대상 (메뉴 셋)
| 자리 | 파일:줄 | 지금 선택 시 바뀌는 것 |
|---|---|---|
| 태블릿 왼쪽 아이콘 막대 | `features/Sidebar.tsx:128-131`, `index.css:1601·1608` | 아이콘 회색→파랑. 판은 밝은 화면에서 회색 `rgba(120,120,128,.22)`라 거의 색만으로 보임 |
| PC 메뉴판 | `features/Sidebar.tsx:128` | `lg-on` 밝은 판 + 굵게 (판이 옅음) |
| 폰 아래 탭바 | `layout/PhoneShell.tsx:326-329` | 아이콘·글자 파랑 + 아이콘 채움. 판·굵기 변화 없음 |

### 화면 안 — 색만 (따로 손볼 후보, 이번 범위 밖)
| 자리 | 파일:줄 | 선택 시 바뀌는 것 |
|---|---|---|
| 업무 정리 '7일 넘은 일 고르기'·'모두 고르기' | `features/roomWork/tidy.tsx:42,46` | 회색 바탕→연파랑 바탕 + 파란 글자 |
| 직원 고용 '직접 쓰기' 역할 단추 | `features/HireDialog.tsx:408-410` | 회색 바탕→파란 바탕 |
| MCP 추가 프리셋 카드 | `features/McpAddDialog.tsx:203-206` | 테두리·바탕 색만 |
| 원격 연결 방식 카드 | `features/connect/ConnectParts.tsx:55` | 테두리·바탕 색만 |
| 공통 칩 → 예시 모음 역할 탭, 문서 파일 탭 | `components/ui/chip.tsx:17`, `features/examples/ExampleGallery.tsx:48`, `features/doc/DocFiles.tsx:185` | 바탕 반전. 어두운 화면 대비 약함(도우미 판정, 화면 확인 안 함) |
| 일터 탭의 숫자 | `features/roomWork/RoomWorkListView.tsx:144` | 숫자만 파랑 (탭 자체는 알약 있음) |

### 화면 안 — 바탕색만 / 표시 없음
| 자리 | 파일:줄 | 비고 |
|---|---|---|
| 비서 카드함 줄, 사무실 직원 목록 줄, 오늘 화면 줄 | `features/secretary/CardShelf.tsx:109`, `map/OfficeStaffList.tsx:251`, `features/today/parts.tsx:177` | 연파랑 바탕만 |
| 결과물 목록 줄 | `features/results/ResultsPage.tsx:513` | 폰·680px 이하에선 차이 없음 |
| 슬래시(/) 메뉴 항목 | `components/slash-menu.tsx:139` | 마우스 올림과 같은 색 |
| 검토 탭 고친 파일 줄 | `features/ReviewTab.tsx:58-60` | 마우스 올림 색과 차이 작음 |
| 대화방 목록·빠른 대화 목록 (폰) | `features/ChatRoomList.tsx:176,207`, `features/QuickChatPage.tsx:188` | 폰에선 선택 표시 없음 |
| 사무실 '꾸미기' 단추 (479px 이하) | `map/OfficeMap.tsx:383` | 좁은 폭에선 보이는 차이 없음 |

그 밖의 탭(Segmented 알약), 칩, 카드, 색 고르기 등은 테두리·체크·굵기·알약처럼 모양 차이가 있어 문제 없음.
