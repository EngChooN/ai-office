# 인터랙션 애니메이션 넣을 곳 조사 (2026-12-06, 리더)

대표 요청: "앱에 인터랙션 애니메이션이 너무 없다. 미트볼(…) 누르면 뜨는 창처럼 넣을 만한 곳을 전체 분석·정리하고, 상황별 애니메이션을 HTML 시안으로 먼저 보여 준 뒤 컨펌받고 개발."

## 지금 상태
- 애니메이션 라이브러리 없음(`@radix-ui/react-dialog`만). Tailwind v4, `--transition-fast: .15s`(index.css:171).
- 열리고 닫힐 때 움직이는 건 알림 섬(`island-grow`, index.css:677)과 접은 방 목록 겹침(ChatRoomRail, 0.2초)뿐. 나머지는 전부 순간 등장·순간 사라짐.
- 움직임 줄이기: 전역 `* { transition: none }`(index.css:619). 새 keyframes는 따로 막아야 함.
- 레이아웃: `html[data-layout=phone]`이면 대화창·도움말·카드 메뉴가 아래 시트로 바뀜. 키보드 높이 `--ime`로 `bottom`을 쓰므로 `bottom`은 움직이지 말 것.

## 공통 부품 (한 번 고치면 여러 곳이 같이 바뀜)
| 상황 | 부품 | 지금 | 쓰는 곳 |
|---|---|---|---|
| 대화창(설정·고용·이미지 보기 등) | `components/ui/dialog.tsx` DialogContent+Overlay (Radix, `data-state` 있음) | 없음 | 36곳 |
| 미트볼·더보기 메뉴(대표 사진) | `components/pop-menu.tsx` PopMenu (`opens` 위/아래) | 없음, 닫힐 때 바로 사라짐 | 3곳 |
| 선택 버튼 묶음(세그먼트) | `components/ui/segmented.tsx` | 색만 바뀜, 선택 표시가 미끄러지지 않음 | 20곳 |
| 위쪽 탭 | `features/NavTabs.tsx` | 같음 | 1 |
| 버튼 누름 | `components/ui/button.tsx` | 색만 | 761곳 |
| 숫자 배지 변화 | `components/ui/badge.tsx` | 없음 | 64곳 |
| 알림(토스트·섬) | `lib/toast.tsx` | 나타날 때만 있음, 사라질 땐 없음 | 185 |
| 맨 아래로 버튼 | `components/stick-to-bottom.tsx` JumpToBottom | 없음 | 9 |
| 더 보기 접기/펼치기 | `components/more-toggle.tsx`, `<details>` 31곳 | 화살표만 돎, 내용은 순간 | 32 |
| 스위치 | `components/ui/switch.tsx` | 이미 있음(참고용) | 24 |

## 따로 만든 창·시트
- 도움말 서랍 `features/HelpMenu.tsx:78`(PC 오른쪽, 폰 아래) / 길게 눌러 뜨는 말풍선 메뉴 `features/talkKit.tsx:255` / 카드 메뉴(폰) `features/work/BoardCard.tsx:503` → 공통 시트 하나로 묶을 수 있음
- 이미지 보기 `components/image-viewer.tsx:188`: 썸네일에서 커지며 열기·넘길 때 미끄러짐 없음
- 첫 안내 `FirstHint.tsx`, 따라하기 `CoachTour.tsx`·`Tutorial.tsx`(단계 사이만 움직임, 처음 뜰 때 없음)
- `/` 명령 메뉴 `components/slash-menu.tsx`, 방 목록 말풍선(ChatRoomRail RailTip)

## 띠·줄 단위 변화
- 결재 띠 `ApprovalBand`, 질문 상자 `QuestionBox`, 경고 띠 `AlertBar`, `ProviderBanner`·`DemoLiveBand`·`PcWindowBand`·`RemoteUpgradeNotice` → 같은 '띠 펼쳐짐' 하나로
- 대화 말풍선 도착 `ChatPage.tsx:772`, 비서 대화 → 없음
- 입력 중·일하는 중 표시 → 전부 `animate-pulse` 깜빡임(점 세 개 없음)
- 목록에 카드 추가·삭제(업무 보드·결재함·직원·방 목록) → 없음
- 레벨업 `LevelUp.tsx`: 일반 대화창, 색종이 keyframes 있는데 안 씀

## 화면 이동
- PC: `App.tsx:157` 메뉴 바꿀 때 순간 교체
- 폰: `PhoneShell.tsx:87` 같음. 아래 탭 선택 표시(`gsel`) 안 미끄러짐. 방 들어가고 나올 때 옆으로 밀리는 움직임 없음(탭바는 CSS display:none으로 숨김)

## 추천 순서(리더 안, 대표 미확인)
1. 대화창·시트 2. 미트볼 메뉴 3. 공통 시트(도움말·길게 누름·카드 메뉴) 4. 세그먼트·탭 미끄럼 5. 띠 펼쳐짐 6. 말풍선 도착·입력 중 점 7. 화면 이동 8. 버튼 누름·배지·목록 추가삭제·이미지 보기·레벨업
