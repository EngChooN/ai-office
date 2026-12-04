# AI Office 2.0 개발 계획 (dev-plan)

> 작성 2026-12-04 · 브랜치 `v2`(1단계 `ccee9302` 뒤). 앱 코드는 읽기만 했습니다.
> 이 문서 하나로 2·3단계 개발을 시작합니다. 결정·요청은 계속 `dev-reference.md`에 적습니다.
> 줄 번호는 2026-12-04에 실제로 열어 본 파일 기준입니다. 모르는 것은 '확인 필요', 추측은 '추정'으로 적었습니다.
> 추천안은 모두 **추천안(대표 미확인)**입니다.

## 0. 한눈에 보기

### 0-1. 시안 30개 페이지 ↔ 단계

| 단계 | 시안 페이지(`report/pages.js` id) | 자세한 곳 |
|---|---|---|
| 1단계(끝남, `ccee9302`) | `shell`의 틀(색·유리·메뉴·탭·머리) | `dev-reference.md` §8 |
| **2단계** | `today` `inbox` `results` `board` `dlg-work` `chat` `quickchat` `dlg-team`(room-new·quick-*) `staff-panel` `secretary` | §2 |
| 3단계 | `office` `staff` `report` `payroll` `org` `meeting` `schedule` `manuals` `knowledge` `staff-tools` `shop` `settings` `updates` `shell`(남은 것) `dlg-hire` `dlg-team`(회의·팀) `dlg-knowhow` `dlg-system` `onboarding` `desktop` `phone-app` | §3 |

- `dlg-team`은 단체방·빠른 대화 창은 2단계, 회의·팀 창은 3단계로 나눴습니다. `shell`은 1단계에서 틀을 끝냈고 남은 것(자동 승인 배지·데모데이 띠·⌘K 칸)은 3단계입니다.
- `v1-diff.md`의 '다음 차례' 77줄: **2단계 60줄 + 3단계 17줄 = 77줄**(빠짐·겹침 없음). 줄 목록은 §2 끝과 §3 표 아래에 있습니다.

### 0-2. 백엔드(앱 안쪽) 변경 핵심

**대표 확정 3건 — 새 저장 칸 없이 됩니다**
- 업무 보드 B안 5단계 막대: 카드에 이미 `Task.work.state`가 내려오고 `workStateOf`(`app/src/shared/workWait.ts:41`)가 있어 화면에서 계산합니다. '단계 바꾸기'는 지금 `updateTask(status)`로 됩니다.
- 새 업무 창 '할 일에 넣기'/'맡기고 시작': 지금 있는 `createTask` + `assignTask`를 이어 부르면 됩니다(지금도 `OrgDialogs.tsx:179-180`에서 같은 방식). 담당을 고른 채 '할 일에 넣기'를 하려면 `createTask` 입력에 `assigneeId`를 더합니다(추천안).
- 카드 지우기 확인 창: 화면만 고치면 됩니다. 다만 하위 업무·진행 중 카드 처리는 §1-8 결정이 필요합니다.

**2단계에 새로 필요한 것**
- IPC: 검토 카드 '다시 요청'(`reworkTask`), 모든 직원 결재 기록 조회(지금은 직원 한 명씩, `db.ts:462`), 대화 기록 파일 저장, 단체방 이전 대화 불러오기, 비서 완료·보관 전체 목록, 매뉴얼 진행 '다시 시도'.
- 저장 칸: 결재의 업무 id·영향 정보(돈·밖으로 보내기·파일), 결과물의 관련 대화·시작 시각, `createTask.parentId`(새 하위 업무), 비서 카드 '바뀌는 것', 빠른 대화의 쓸 AI·사용량, 업무 단계별 시각.
- 공통 알림: 지금은 4초 뒤 사라지는 한 줄 → 제목·설명·버튼이 있고 닫을 때까지 남는 띠.

**3단계에 새로 필요한 것**
- 예약 업무 실행 이력 저장·조회(지금은 마지막 실행 날짜 하나뿐) — 3단계에서 가장 큼.
- 폰 앱(안드로이드) 시작 화면 새로 만들기 + PC에서 새 폰 연결 허락 단계.
- 프로젝트 '끝낸 프로젝트' 보관(지금은 지우기), 바뀐 파일 쉬운 이름·한 줄 요약, 업데이트 받은 크기·취소, 연결 통로 겹침 '자동으로 고치기', 데모데이 열기 전 미리 보기, '전부 맡기기' 확인 창.

### 0-3. 개발 전에 정해야 할 것 (모두 추천안, 대표 미확인)

| # | 내용 | 추천안 |
|---|---|---|
| 1 | 카드 지울 때 하위 업무 | 지우지 않고 남김 → 시안 문구를 "하위 업무 n개는 보드에 남아요"로 고침 |
| 2 | 진행 중 카드 지우기 | 지우면 직원 일도 멈추게(`stopTask` 먼저) 개발 |
| 3 | 퇴사 뒤 멈춘 카드 | '진행 중'에 담당자 없이 남는 것을 '할 일'로 돌려놓게 개발 |
| 4 | '전부 맡기기' | 확인 창 새로 넣기. 문구는 실제 동작(위험한 일은 건너뛰고 보고)대로 |
| 5 | '배치 처음으로' | 지금 사무실엔 효과가 없음 → 설정에서 빼고 '꾸미기 › 전부 치우기' 안내로 |
| 6 | 단체방 리더 | 시안대로 한 팀 + 리더 기본(지금은 둘 이상 묶어야 방 생성, 리더 없음) — 2단계 room-new 크기가 '큼'으로 커짐 |
| 7 | 빠른 대화 7일 뒤 자동 닫힘 | 지금 기능이 없음 → 시안 문구에서 뺌 |
| 8 | 시안에만 있는 내용(마감, 예상 시간·비용, 완료 기준 체크, 원화 비용) | 2단계에서는 뺌 |
| 9 | 설정 '일반'의 특별 테마 카드 | 12-04 테마 삭제 결정에 맞춰 뺌 |
| 10 | 첫 실행 Gemini 줄 | 앱에 없는 공급자라 뺌(claude·codex만) |
| 11 | 레벨 표시 '끝낸 업무 n건' | 지금 레벨은 경험치 기준 → 셀 규칙을 새로 정하거나 문구를 경험치로 |

## 1. 개발 전 확인 8건 (dev-reference §6) — 앱 코드 확인 결과

8건 모두 답을 찾았습니다. 시안과 같은 것 1건(1번, 대체로), 다른 것 7건입니다. 확인 못 한 것: 7번 연결을 지울 때 '로그인 허락'까지 지워지는지.

### 1. 퇴사한 직원의 멈춘 업무가 보드에 남는지, 같은 직원을 다시 들일 수 있는지
- **답:** 남습니다. 하던 일은 멈추지만 카드는 지워지지 않고 '진행 중' 칸에 **담당자 없이** 그대로 있어서, 대표가 그 카드의 `[멈추기]`를 눌러야 '할 일'로 돌아갑니다. 같은 직원을 다시 들이는 기능은 없습니다. 미리 '직원 내보내기' 파일을 저장해 두었다면 그 파일로 이름·역할·지시문이 같은 직원을 **새로** 들일 수 있지만, 기억·경력은 이어지지 않습니다. 퇴사 때 그 직원의 예약 업무도 함께 지워집니다.
- **근거:**
  - `app/src/main/office.ts:1071-1099` — `fire()`: 일 멈춤(`manager.remove`), 결재 카드 '취소' 처리, 카드는 `assigneeId = null`만(1094), 예약 업무 삭제(1095), "{name} 님이 퇴사했습니다." 글(1096)
  - `app/src/main/db.ts:333-338` — DB에서도 `UPDATE task SET assignee_id = NULL`만. 대화(chat)·기록(log)은 지우지 않음(지우는 함수 `deleteStaffTraces` 782줄은 연습 회사 정리에만 씀)
  - `app/src/renderer/features/BoardPage.tsx:479-492` — '진행 중' 카드의 `[멈추기]` → `stopTask` → 담당자가 없으면 `returnToTodo`(`main/office.ts:4370`, `1599-1606`)
  - `app/src/main/staffPack.ts:54` — 직원 파일 가져오기는 `office.hire(...)`로 새 id의 새 직원을 만듦
- **시안과 비교:** 대체로 같지만 두 군데가 다릅니다. ① 시안 끝 알림 "멈춘 일 2건은 업무 보드에 있어요"는 맞지만, 실제로는 '할 일'이 아니라 '진행 중' 칸에 담당자 없이 남아 있어 처음 쓰는 사람이 찾기 어렵습니다. ② 시안에 없는 "예약 업무도 지워져요"가 실제로는 일어납니다. "대화 기록·보고·결과물은 남고 '퇴사자'로 보여요", "결재는 '퇴사로 취소됨'"은 코드와 같습니다(`office.ts:1355`, `renderer/store.ts:299`). "같은 일을 하려면 새 직원을 데려와야 해요"도 맞습니다. 지금 앱 확인 창은 한 줄짜리 OS 창 "{name} 직원을 퇴사 처리할까요? 진행 중인 업무는 중단돼요."입니다(`renderer/features/StaffPanel.tsx:611`).
- **추천안(대표 미확인):** 확인 창의 '멈추는 것'에 "예약해 둔 일 n건도 지워져요"를 넣습니다. 개발할 때 퇴사하면 그 직원의 진행 중 카드를 '할 일'로 돌려놓게 바꾸면(`returnToTodo` 사용) 알림 문구 "멈춘 일 2건은 업무 보드 '할 일'에 있어요"가 실제와 맞습니다. 바꾸지 않을 거라면 문구를 "담당자 없이 '진행 중'에 남아 있어요 · [멈추기]를 누르면 할 일로 돌아가요"로 고칩니다. "되돌릴 수 없음" 줄은 그대로 두고, '직원 내보내기 파일이 있으면 비슷한 직원을 새로 들일 수 있어요(기억은 없음)'를 작은 글로 덧붙일 수 있습니다.

### 2. 자리가 부족할 때 앱이 실제로 어떻게 동작하는지
- **답:** 직원 수 상한은 없어서 고용은 막히지 않습니다. 의자가 모자라면 사무실 빈 칸에 저장하지 않는 '기본 자리'(책상+의자)를 저절로 깔아 앉힙니다. 빈 칸까지 모자라거나 '전부 치우기'로 자동 깔기를 끈 상태면, 남는 직원은 소파 같은 쉬는 자리에서 노트북으로 일하고, 그것도 없으면 출입구 옆에 서서 기다립니다. 이때 지도 오른쪽 위 현황판에 "자리가 n개 모자라요. (Lv.n이 되면 자리가 m개로 늘어요.) 팀을 다른 층으로 옮겨 보세요. 모자란 사람은 소파에서 일해요."가 뜹니다.
- **근거:**
  - `app/src/main/office.ts:1004`, `5835-5841` — 고용 때 책상 번호만 다음 빈 번호로 줌, 상한 검사 없음
  - `app/src/renderer/map/IsoOfficeScene.ts:684-697` — 의자 모자라면 `autoSeats`로 기본 자리 깔기(자동 끔이면 안 깔기), 못 앉은 수·상한을 현황판에 올림
  - `app/src/renderer/map/IsoOfficeScene.ts:1136-1148` — 자리 없는 직원은 쉬는 자리(소파 등)에서 일하고, 없으면 출입구 옆에서 대기
  - `app/src/shared/i18n/dict/shell.ts:92-103` — 현황판 문구 `map.seatShort`·`map.seatShortNext` (표시: `renderer/map/OfficeMap.tsx:436-438`)
- **시안과 비교:** 다릅니다. 시안(`report/a/office.js:257`, fill-spec B4 106줄)은 "책상이 모자라 2명은 **휴게실**에서 일해요 / 회사가 Lv.19가 되면 책상이 늘어요 / [상점에서 책상 보기]" 띠를 직원 목록 위에 그렸습니다. 실제는 ① 띠가 아니라 지도 현황판의 작은 글, ② '휴게실'이 아니라 '소파(쉬는 자리)', 없으면 출입구 옆 대기, ③ 해결 방법이 '상점에서 책상 사기'가 아니라 '팀을 다른 층으로 옮기기', ④ 대부분은 기본 자리가 저절로 깔려 이 안내가 잘 뜨지 않음(빈 칸이 없거나 자동 깔기를 끈 경우에만).
- **추천안(대표 미확인):** 띠 문구를 실제 동작에 맞춰 "자리가 2개 모자라 2명은 소파에서 일해요"로, 작은 글은 "Lv.n이 되면 자리가 m개로 늘어요 · 팀을 다른 층으로 옮겨도 돼요"로 고칩니다. 버튼은 `[상점에서 책상 보기]` 대신 `[꾸미기 열기]`(빈 칸에 책상 놓기) 또는 `[조직도에서 층 옮기기]`. 상점에서 책상을 사도 바닥 칸이 없으면 못 놓으므로 상점 버튼은 빼는 쪽을 권합니다.

### 3. 코인 내역(ledger)과 '먼저 읽을 문서'(refDocs)의 최대 개수
- **답:** 코인 내역은 구매·보상 같은 기록을 **최근 300건**까지, 여기에 '업무 수당'을 **최근 60일** 날짜별 한 줄씩 더해 보여 줍니다(최대 약 360줄). 화면에 "몇 건까지 보여요" 같은 안내는 없습니다. 먼저 읽을 문서는 **한 곳(직원·팀·프로젝트 하나)에 5개**까지 넣을 수 있고, 직원 한 명이 실제로 미리 읽는 것은 개인+팀+프로젝트를 합쳐 **15개**까지입니다(넘으면 "문서가 많아 n개는 미리 읽지 못해요…" 안내).
- **근거:**
  - `app/src/main/office.ts:217-218` — `LEDGER_DAYS = 60`, `LEDGER_MAX = 300`
  - `app/src/main/office.ts:4002-4007` — 내역 = 날짜별 업무 수당(60일) + `db.ledgerEntries(300)` (`main/db.ts:1255-1256`, `LIMIT ?`)
  - `app/src/shared/refDocs.ts:7-9` — `REF_DOCS_PER_TARGET = 5`, `REF_DOCS_TOTAL = 15`
  - `app/src/renderer/features/RefDocsEditor.tsx:39`, `119` — 5개 차면 입력 비활성 + "한 곳에 5개까지 등록할 수 있어요."
- **시안과 비교:** 둘 다 다릅니다. 시안 코인 내역 맨 아래 "최근 200건까지 보여요"(`report/a/shop.js:279`) → 실제 300건(+수당 60일). 시안 먼저 읽을 문서 "3 / 10개", "한 곳에 10개까지 넣을 수 있어요"(`report/a/dlg-knowhow.js:354`, `365`) → 실제 5개.
- **추천안(대표 미확인):** 시안 숫자를 앱에 맞춥니다. 먼저 읽을 문서는 "3 / 5개", "한 곳에 5개까지 넣을 수 있어요"로 고치고, 합계 15개 안내는 지금 앱처럼 넘칠 때만 보여 줍니다. 코인 내역 맨 아래는 "최근 300건과 최근 60일 수당까지 보여요"는 길어서, "오래된 내역은 보이지 않아요" 정도로 숫자 없이 쓰거나 "최근 300건까지 보여요"로 씁니다(수당은 날짜별 묶음이라 따로 안 적음).

### 4. '직원 화면 캡처' 설정의 실제 뜻, '배치 처음으로'가 산 물건을 서랍으로 보내는지
- **답:** '직원 화면 캡처 허용'은 직원이 `capture_screen` 도구로 **대표 PC의 주 모니터 화면 전체**를 찍을 때 결재를 묻지 않게 하는 스위치입니다(기본 켜짐). 끄면 찍기가 막히는 게 아니라 **결재를 받고** 찍습니다(장비에서 '화면 캡처 자율'을 준 직원은 계속 결재 없이). 찍은 사진은 그 직원 대화방·보고에 붙고 결과물 모음에 남으며, AI에게 사진을 보내지는 않습니다. '배치 처음으로'는 예전 사무실(1.x 그림)의 소품 위치 기록만 지우는 버튼이라, 지금 칸 사무실에서는 **아무것도 바뀌지 않고 산 물건도 서랍으로 가지 않습니다**. 산 가구를 서랍에 넣는 건 꾸미기의 '전부 치우기'입니다.
- **근거:**
  - `app/src/main/hired.ts:424-430` — capture_screen은 `isScreenCaptureOn()`이거나 장비 허용일 때만 결재 없이 허용, 아니면 아래 결재 흐름으로
  - `app/src/main/office.ts:3190-3208` + `app/src/main/screenCaptureCore.ts:23-30` — 주 화면 전체를 찍어 대화방에 글+사진으로 올리고, 도구 결과로는 글만 돌려줌
  - `app/src/renderer/features/SettingsPage.tsx:414-416` — '배치 처음으로' = `update({ layout: {} })`
  - `app/src/shared/types.ts:919-920` — `layout` = "꾸미기 모드에서 옮긴 소품 위치"(예전 장면). 지금 장면은 읽지 않음(`main/isoMigrate.ts:2`, `renderer/map/iso/isoArt.ts:2532`에 '예전 settings.layout'으로만 남음)
- **시안과 비교:** 둘 다 다릅니다. ① 시안 "직원이 앱 화면을 찍어 확인하게 하기 / 찍은 사진은 이 PC에만 남아요"(fill-spec 182줄) → 실제는 '앱 화면'이 아니라 **대표 화면 전체**이고, 끄면 '못 찍음'이 아니라 '결재 받고 찍음'. '이 PC에만 남아요'는 대체로 맞지만 휴대폰 연결로도 볼 수 있습니다(추정: 대화방 첨부라서). ② 시안 '배치 처음으로' 확인 창 "산 물건은 서랍에 들어가요 / 처음부터 있던 책상·의자·화분은 처음 자리로"(`report/a/settings.js:204`, `303-312`) → 실제로는 지금 사무실에 아무 효과가 없음.
- **추천안(대표 미확인):** ① 이름 "직원이 내 화면을 찍어 보고에 붙이게 하기", 설명 "직원이 일을 끝낼 때 내 PC 화면 전체를 찍어요. 끄면 찍을 때마다 허락을 물어요." ② '배치 처음으로'는 지금 앱에서 효과가 없으므로 시안에서 빼고, 같은 자리에 "가구를 한꺼번에 치우려면 사무실 '꾸미기 › 전부 치우기'를 쓰세요(서랍으로 들어가요, 팔지 않아요)" 안내 + `[꾸미기 열기]`를 둡니다. 개발 때 이 버튼을 실제 '전부 치우기'로 이어 줄지는 대표 결정이 필요합니다.

### 5. '휴대폰 연결 새 옵션' 창의 실제 내용, 메뉴바에서 휴대폰 연결을 켤 때의 경고 문구
- **답:** '새 옵션' 창은 보안 안내입니다. 제목 "휴대폰 연결에 새 옵션이 생겼어요", 내용 "'같은 네트워크에서만 접속'을 켜면 같은 와이파이나 회사 VPN에서만 휴대폰이 붙고, 공유기 포트를 열지 않아요. 보안을 위해 켜 두기를 권해요. 지금은 밖에서도 접속되는 상태예요.", 작은 글 "연결 방식을 바꿨어요. 휴대폰이 접속되지 않으면 QR을 다시 찍어 주세요.", 버튼 `[지금처럼 두기]` `[바로 켜기]`. (같은 파일에 한 번만 뜨는 다른 창 "휴대폰 연결이 바뀌었어요 / 이제 연결된 휴대폰이 PC를 전부 조작할 수 있어요(직원 추가·설정·결재 포함)… / [QR 다시 만들기] [확인]"도 있습니다.) 메뉴바에서 켤 때는 OS 경고 창: 제목 "휴대폰 연결을 켤까요?", 내용 "QR을 찍은 휴대폰은 이 PC의 AI Office를 모두 조작할 수 있어요(직원 추가·설정·결재 포함). QR을 남에게 보이지 말고, 휴대폰을 잃어버리면 QR을 다시 만드세요.", 버튼 `[휴대폰 연결 켜기]` `[취소]`(기본 선택은 취소).
- **근거:**
  - `app/src/renderer/features/RemoteUpgradeNotice.tsx:64-114` — `RemoteLanNotice`(새 옵션 창), `10-60` — `RemoteUpgradeNotice`
  - `app/src/shared/i18n/dict/featuresB.ts:348-349`, `395-406` — 위 창들의 문구
  - `app/src/main/index.ts:186-200` — 메뉴바 켜기 전 경고 창(`defaultId: 1`, 취소가 기본)
  - `app/src/shared/i18n/dict/main.ts:82-85` — `dialog.remoteOn`·`remoteAsk`·`remoteWarn` 문구
- **시안과 비교:** 둘 다 다릅니다. 시안 새 옵션 창 "휴대폰 연결을 더 쉽게 바꿀 수 있어요 / 켜 두면 앱을 열 때마다 휴대폰이 바로 들어올 수 있어요"(`report/a/dlg-system.js:473-479`, fill-spec 229줄) → 실제는 '편해지는 옵션'이 아니라 '같은 네트워크에서만 접속'을 권하는 **보안** 안내. 시안 메뉴바 창 "같은 와이파이의 휴대폰에서 이 PC의 사무실을 **볼 수** 있어요. QR로 연결한 기기만 들어올 수 있어요. [취소] [켜기]"(`report/a/desktop.js:415-419`) → 실제는 '볼 수'가 아니라 **모두 조작**할 수 있다는 경고이고, 기본 설정에서는 같은 와이파이가 아니라 밖에서도 접속됩니다. 버튼 이름도 `[켜기]`가 아니라 `[휴대폰 연결 켜기]`.
- **추천안(대표 미확인):** 새 옵션 창: 제목 "휴대폰 연결을 더 안전하게 할 수 있어요", 설명 "켜면 같은 와이파이(또는 회사 VPN)에 있는 휴대폰만 들어올 수 있어요. 지금은 밖에서도 들어올 수 있어요.", 작은 글 "바꾼 뒤 휴대폰이 안 붙으면 QR을 다시 찍어 주세요", 버튼 `[지금처럼 두기]` `[같은 와이파이만 허용]`(primary). 메뉴바 창: "휴대폰 연결을 켤까요? / QR을 찍은 휴대폰은 이 PC의 사무실을 모두 조작할 수 있어요(직원 추가·설정·결재). QR은 남에게 보이지 말고, 휴대폰을 잃어버리면 QR을 다시 만드세요." `[취소]` `[켜기]`(danger 또는 일반, 기본 초점은 취소).

### 6. 자동 승인 '전부 맡기기'의 확인 문구, 알림 16번 '보관'의 뜻
- **답:** 지금 앱의 '완전 자율 (묻지 않고 끝까지)'은 **확인 창 없이** 체크하면 바로 켜집니다(메뉴바·설정 모두). 뜻도 '모든 결재 승인'이 아닙니다. 묻지 않고 끝까지 하되 **위험한 일(삭제·코드 올리기·외부 전송 등)은 하지 않고 건너뛰어** 보고의 "대표 확인 필요"에 남깁니다. 켜면 단체방에 "🤖 완전 자율 단계예요 — …위험 작업은 건너뛰고 보고에 남겨요." 글이 올라가고, 휴대폰에서는 켤 수 없습니다. 알림 16번 '보관'은 **회사 레벨이 올라 사무실 모양이 바뀌면서 바닥 밖으로 밀려난 가구를 꾸미기 서랍에 넣었다**는 알림입니다(제목 "📦 가구를 서랍에 넣었어요", 내용 "사무실 모양이 바뀌어 바닥 밖으로 나간 가구 n개를 꾸미기 서랍에 넣었어요"). 레벨업 때만, 업무 모드가 아닐 때만 보냅니다.
- **근거:**
  - `app/src/main/trayMenu.ts:146-147` — 메뉴바 '완전 자율' 체크 = 바로 `setAutoFull`, 그 아래 안내 줄 "삭제·코드 올리기·외부 전송은 대표 결재를 기다려요"(`shared/i18n/dict/main.ts:21`)
  - `app/src/renderer/features/AutoApprove.tsx:79-104` — 설정 화면도 체크박스로 바로 켬, 설명 `autonomy.fullHint`(`shared/i18n/dict/autonomy.ts:102-103`)
  - `app/src/main/office.ts:2254-2265` — 휴대폰에서 켜기 막음, 켜면 `autonomy.fullStart` 글
  - `app/src/main/office.ts:956-964` + `shared/i18n/dict/main.ts:93-95` — '보관' 알림 = `settleShop`(레벨업 때 바닥 밖 가구를 서랍에)
- **시안과 비교:** 둘 다 다릅니다. 시안 "모든 결재 맡기기…" → 확인 창 "모든 결재를 자동으로 승인할까요? 설치·돈·외부 보내기도 묻지 않게 돼요." `[취소]` `[맡기기]`(`report/a/desktop.js:372`, `380-385`) → 실제는 확인 창이 없고, 위험한 일은 승인하지 않고 건너뜁니다(시안 문구가 실제보다 더 위험하게 읽힘). 16번은 시안 "{n}개를 보관했어요 / {무엇}"(fill-spec 4-3 표) → 무엇은 '가구'로 확정.
- **추천안(대표 미확인):** 메뉴 이름 "묻지 않고 끝까지 맡기기…", 확인 창 "직원들이 묻지 않고 끝까지 일하게 할까요? / 질문은 비서가 대신 답하고 기획안은 저절로 승인해요. 지우기·코드 올리기·밖으로 보내기 같은 위험한 일은 하지 않고 보고에 '대표 확인 필요'로 남겨요." `[취소]` `[맡기기]`(처음 쓰는 사람 기준으로 확인 창은 새로 넣기). 16번 알림: 제목 "가구 {n}개를 서랍에 넣었어요", 내용 "사무실이 넓어지며 자리가 바뀌었어요. 꾸미기에서 다시 놓을 수 있어요."

### 7. 연결(MCP/연결한 서비스)을 지울 때 하던 일이 어떻게 되는지
- **답:** 하던 일은 멈추지 않습니다. 앱은 연결 목록에서 그 항목만 지우고, 직원의 열려 있는 대화(세션)는 그대로 두므로 지금 하던 일은 그 연결을 계속 쓸 수 있습니다. 직원 대화가 **새로 열릴 때부터** 그 연결이 조용히 빠집니다(직원 장비 목록에는 이름이 남지만 건너뜀). 지금 앱 확인 창은 OS 창 "'{name}'을 지울까요? 이 도구를 지급받은 직원은 다음 지시부터 못 써요." 한 줄입니다. 단, 이 '지우기'는 앱에서 직접 추가한 연결에만 있고 휴대폰에서는 못 합니다.
- **근거:**
  - `app/src/main/office.ts:3788-3799` — `deleteCustomMcp`: 목록 저장만, 직원 재시작 없음. 주석 "지급받은 직원에게선 다음 세션부터 빠진다"
  - `app/src/main/office.ts:455-460` + `app/src/main/hired.ts:396-400` — 연결은 세션을 열 때(`start()`) 한 번 붙임
  - `app/src/main/hired.ts:186-187` — 지시를 보낼 때 세션이 이미 열려 있으면 다시 열지 않음
  - `app/src/renderer/features/McpSection.tsx:77-81`, `99-100` + `shared/i18n/dict/featuresA.ts:754-755` — 확인 창 문구, 직접 추가한 것·PC에서만 지우기 버튼
- **시안과 비교:** 다릅니다. 시안 "쓰던 직원 3명이 다음 일부터 노션을 읽거나 쓰지 못해요. **지금 하던 일에 노션이 필요하면 멈추고 물어봐요.**"(`report/a/dlg-knowhow.js:401`) → 앱에 '멈추고 묻기' 동작은 없습니다. 실제로는 지금 하던 일은 계속 되고, 새 대화부터 빠집니다. 시안의 "이 앱에 저장한 연결 정보가 지워져요 / 노션 안의 문서는 그대로"는 코드상 맞습니다(앱 목록에서만 지움). '로그인 허락'까지 지워지는지는 확인 못 함(`customMcp` 저장 구조만 보고 토큰 저장 위치는 찾지 않음). 또 지금 앱의 "다음 지시부터"는 정확히는 "다음 세션부터"라 직원이 대화를 이어 가는 중이면 그보다 늦을 수 있습니다(추정: 세션이 닫히는 때는 재시작·설정 변경·앱 재시작 등).
- **추천안(대표 미확인):** '쓰던 직원' 줄을 "류데이터·채컬러·백서버 3명은 다음에 새로 일을 시작할 때부터 노션을 쓰지 못해요. 지금 하던 일은 멈추지 않아요."로 고칩니다. '로그인 허락' 표현은 확인 전까지 빼고 "이 앱에 저장한 노션 연결 방법"으로만 씁니다.

### 8. 업무 카드를 지울 때 결과물과 대화 기록이 남는지
- **답:** 남습니다. 카드를 지우면 업무 보드의 카드 한 줄만 지워지고, 그 업무에서 나온 결과물·결과물 모음·단체방/업무방 대화·직원 기록은 그대로입니다. 다만 지금 앱은 **확인 창 없이 휴지통을 누르는 즉시** 지우고, **하위 업무는 함께 지우지 않으며**(남은 하위 카드는 부모 없이 남음), 진행 중인 카드를 지워도 직원의 일은 멈추지 않습니다(끝나도 검토 카드·완료 코인이 생기지 않음 — 추정).
- **근거:**
  - `app/src/main/office.ts:4480-4485` — `deleteTask`: DB 카드 줄 삭제 + 메모리에서 빼기만. 하위 카드·직원 정지·결과물 처리 없음
  - `app/src/main/db.ts:751-753` — `DELETE FROM task WHERE id = ?` 한 줄(대화 chat·결과물은 건드리지 않음)
  - `app/src/renderer/features/BoardPage.tsx:364` — 휴지통 버튼이 바로 `deleteTask` 호출(확인 창 없음, 상태와 상관없이 보임)
  - `app/src/main/office.ts:1966-1977` — 일이 끝날 때 카드를 못 찾으면(`this.tasks.get` 없음) 검토로 넘기기·완료 코인 지급을 하지 않음(추정 근거)
- **시안과 비교:** 일부 다릅니다. 시안 확인 창(fill-spec 65줄 `dlg-work · delete`) "이 업무에서 나온 결과물·대화 기록은 남아요"는 맞습니다. "하위 업무 2개도 함께 지워져요"는 **틀립니다**(실제는 남음). 진행 중 카드를 지울 때 일이 계속된다는 점은 시안에 없습니다.
- **추천안(대표 미확인):** 확인 창 문구: "‘{주간 매출 요약}’을 지울까요? / 이 업무에서 나온 결과물·대화 기록은 남아요." 하위 업무 줄은 "하위 업무 2개는 지우지 않고 보드에 남아요"로 고칩니다(또는 개발 때 함께 지우도록 바꿀지 대표 결정). 진행 중 카드는 "지우기 전에 [멈추기]를 먼저 눌러 주세요"로 지우기 버튼을 막거나, 지우면 일도 멈추게 개발하는 쪽을 권합니다.

## 2. 2단계 개발 목록 — 오늘의 업무·결재함·대화 4종·업무 보드 (가장 자세히)

> 기준: 브랜치 v2(1단계 ccee9302 이후, HEAD f4fd177f). 시안 `docs/design-refresh/renewal/report/a/<id>.js`, 대조표 `v1-diff.md`, 명세 `fill-spec.md`, `dev-reference.md` §3~§6.
> 줄 번호는 모두 열어 본 파일 기준. 모르는 것은 '확인 필요'. 앱 코드는 고치지 않았음.
> 순서: today → inbox → results → board → dlg-work → chat → quickchat → dlg-team(일부) → staff-panel → secretary

### today — 오늘의 업무(첫 화면)

- **앱 파일:** (화면 자체는 없음 — 새로 만듦. 아래는 손대거나 재사용할 파일)
  - 새 화면: `app/src/renderer/features/TodayPage.tsx`(새 파일 제안) — 지금 첫 화면은 `app/src/renderer/map/OfficeMap.tsx`(`app/src/renderer/layout/pages.ts:10`), 업무 모드면 `app/src/renderer/features/Dashboard.tsx`(직원 목록, `store.ts:122` `shownView`)
  - 화면 등록·첫 화면: `app/src/renderer/store.ts`(14 `View` 타입, 141 `view: 'map'` 초기값, 122 `shownView`, 164 `requestTour`가 `'map'`으로 이동), `app/src/renderer/layout/pages.ts`(9~27 `LOADERS`), `app/src/renderer/main.tsx:34`(`loadPage('map')` 첫 화면 미리 받기), `app/src/renderer/components/markdown.tsx:87`(비서 링크용 `VIEWS` 목록)
  - 메뉴: `app/src/renderer/features/navGroups.ts`(22~33 `NAV_GROUP_DEFS`, 36 `GAME_VIEWS`), `app/src/renderer/features/nav.ts`(18~35 `NAV_ITEMS`, 39~50 `GROUP_ICONS`, 102~117 `useNavBadges`), `app/src/renderer/features/Sidebar.tsx`, `app/src/renderer/layout/PhoneShell.tsx`(29 `PHONE_TABS = ['map','chat','board','inbox']`, 31 `WORK_TABS`, 185 `TAB_GLYPH`, 194~239 더보기), `app/src/renderer/layout/NavGlyph.tsx`
  - 재사용 부품: `useDecide.ts`·`ApprovalSummary.tsx`·`QuestionBox.tsx`·`AutoApprove.tsx`(`AlwaysApproveButton`)·`PlanCard.tsx`·`RunCard.tsx`·`WorkStatusChips.tsx`(`FailedChip` 46~58, `LiveWaitText`)·`status.ts`(`useNow`)·`LiveMiniView.tsx`(작은 지도 후보)·`app/src/renderer/lib/drafts.ts`(작성 중 글 저장)·`app/src/renderer/lib/toast.tsx`(토스트)·`app/src/renderer/components/ui/page.tsx`·`segmented.tsx`·`chip.tsx`
  - 스토어 데이터: `useOffice` 의 `staff[].approvals`, `tasks`(`status`·`plan`·`failure`·`work`·`result`·`artifacts`), `runs`(`status==='checking'`), `meetings`(`pendingMeetingDecisions`), `liveLogs`
  - 메인/공유: `app/src/shared/types.ts`(546~580 `Task`, 589 `WorkState`, 968~1004 `OfficeSnapshot`), `app/src/shared/meetingDecisions.ts`, `app/src/shared/i18n/dict/*`(nav 이름)
- **바뀌는 점:** (시안 `report/a/today.js`)
  - 공통 틀
    - 새 화면 `today`를 앱 첫 화면으로: `store.ts:141` 초기값 `'map'`→`'today'`, `main.tsx:34` 미리 받기도 `'today'`, `requestTour`(164) 목적지 확인 필요(둘러보기가 지도를 가리키면 그대로 둘지).
    - 메뉴: 시안 `kit.js:156` 주 메뉴 = 오늘의 업무·대화·업무 보드·결재함·보고·결과물 + 더보기(사무실 보기·회의·직원·조직·일정·매뉴얼·지식·꾸미기 상점·AI 사용 비용·설정·비서, `kit.js:157`). 지금 `navGroups.ts:22~33`은 비서·사무실·직원·업무·결재함·대화·노하우·기록·상점·설정 10묶음. → `today` 묶음 추가(맨 위), 사무실(`map`)은 '사무실 보기'로 더보기로 내림. dev-reference 120줄 "오늘의 업무·보고·결과물 메뉴는 2단계에서".
    - 폰 아래 탭: `PhoneShell.tsx:29` `['map','chat','board','inbox']` → `['today','chat','board','inbox']`(+더보기, 시안 `kit.js:161`), `WORK_TABS`(31)의 `dashboard`도 `today`로, `TAB_GLYPH`(185)에 `today:'home'`.
    - 메뉴 배지: `nav.ts:102` `useNavBadges`에 `today` = 처리 대기 수 추가(시안 `counts.today`).
    - 머리: 제목 "오늘의 업무", 아래 날짜 "12월 3일 목요일", 오른쪽 "업무·직원 찾기" 검색칸 + "＋ 새 업무"(파란 유리, `dlg-work · new` 창을 엶 — fill-spec 48줄).
    - 배치: PC 목록 320 + 상세 + 넓은 PC 오른쪽 240(사무실 카드·최근 결과), 태블릿 목록 42% + 상세, 폰 목록 1칸(상세는 새 화면, 뒤로 "오늘").
    - 목록 위 탭(세그먼트) "오늘 할 일 n / 완료·보관 n".
    - 목록 순서: ① 처리 대기(소제목 옆 "내가 할 일") ② "작성하던 업무 지시 · 이어서 하기" 카드(이어서 하기/지우기, "류데이터에게 · 저장됨") ③ 진행 중("AI가 하는 일") ④ 오른쪽 칸: 사무실(작은 지도 + "▶ 일하는 중 n · ⏳ 확인 필요 n · 쉬는 중 n" + "사무실 보기 ›"), 최근 결과 3줄 + "보고·결과물 ›".
    - 처리 대기 줄 종류: 실패(! 실패, "다시 시도"), 허락 요청(⏳ 승인 대기, "n시간 n분 기다림"), 결과 검토(◎ 검토 대기, 마감), 질문(? 질문), 기획 확인, 매뉴얼 단계 확인(fill-spec B5-① "오늘 화면 처리 대기에도 같은 줄").
    - 진행 중 줄: "▶ 진행 중", "직원 · 12분째 · 최근 14:05" 또는 "2/3단계".
    - 업무 모드: 사무실 카드(지도)는 숨김(`GAME_VIEWS`, directions §10), 숫자 줄만 남길지 확인 필요.
  - `empty`: 큰 빈 안내 "아직 맡긴 일이 없어요" + 설명 / 카드 "첫 일 맡기기": 예시 칩 3개("이번 주 할 일 정리해 줘"…, 누르면 입력칸에 채움), 입력칸 "무엇을 맡길까요?", 버튼 "{직원}에게 맡기기"(받을 직원 바꿀 수 있음). 직원 0명이면 이 자리에 "첫 직원 데려오기". PC 상세 자리 안내 "업무를 고르면 여기에 내용이 보여요". 오른쪽 사무실 카드는 0/0, 최근 결과 칸 없음.
  - `loading`: 위 띠 "오늘 할 일을 불러오는 중…" + 목록·상세·오른쪽 뼈대(탭 숫자 '–'). 지금 앱은 첫 스냅샷 전 `isLoaded=false`(store) — 이 값으로 그림.
  - `progress`: 진행 중 줄 선택 → 상세: 이동 경로 "오늘의 업무 › 진행 중", 배지 "▶ 진행 중 · 12분째", 버튼 "대화 보기"/"멈추기"(ghost), 칸 "지금 하는 일"(인용), "단계"(진행 막대 + "2/3단계 · 다음: 폰 화면 확인"), "처리 이력"(시각별, 지금 줄 파랑).
  - `waiting`: 허락 요청 선택 → 상세: 배지 "⏳ 승인 대기 · 1시간 12분 기다림", 칸 "무엇을 허락하나요"(어느 기기에 무엇을), "실행하면 바뀌는 것"(점 목록), 아래 결정 칸: 영향 한 줄(`R.impact` — 파일 추가·받기 크기·"돈·외부 전송 없음") + "승인"(파랑)/"반려", 접힌 "자세히 · 실행할 명령"(명령 원문), 접힌 "고급 · 앞으로 자동 승인"(`R.autoRule`). 지금 앱은 이 자리에 해당 화면 없음(결재함 카드의 세로 버튼).
  - `done`: 결과 검토를 끝낸 뒤 상세: 이동 경로 "완료·보관", 배지 "✓ 검토 완료 · 오늘 14:40 완료", 완료 상자 "✓ 검토를 끝냈어요 · 완료·보관으로 옮겼어요. 결과는 보고·결과물에 모여 있어요.", 버튼 "보고·결과물에서 보기"(파랑)/"관련 대화", 칸 업무 원문·최근 보고(시각)·첨부 미리보기(그림 2 + 파일 줄 "열기")·처리 이력. 토스트 "검토 완료했어요 · 홈페이지 검토 · 완료·보관으로 옮김" + "결과 보기". 폰은 아래 고정 "보고·결과물에서 보기". 탭 숫자 완료·보관 12→13. (검토 전 상세는 "검토 완료"(파랑)/"다시 요청")
  - `error`: 본문 맨 위 띠 "! 실패한 일 1건 · …다시 시도하면 이어서 보내요" + "다시 시도". 상세: 배지 "! 실패 · 25분 전 실패", 실패 상자(원인 + 이미 된 것·안 된 것), 진행 상황 막대("300통 중 120통"), 처리 이력(빨간 줄 "! 로그인 만료로 멈춤"), 버튼 "다시 시도"(파랑)/"관련 대화"/"이 일 멈추기". 오류 토스트는 닫을 때까지 남음. 지금 앱은 실패를 보드 카드 칩(`WorkStatusChips.tsx:46` `FailedChip`, 이유는 마우스 올림 title)으로만 보임.
  - `long`: 긴 제목은 목록 두 줄, 상세 "최근 보고" 세 줄 + "더 보기 (전체 8줄)", 첨부 4개 긴 파일 이름 줄바꿈. 폰은 상세 화면 + 아래 고정 "다시 요청"/"검토 완료".
  - `many`: 맨 위 칩 줄 "전체 27 · 실패 2 · 승인 9 · 질문 6 · 검토 10" + "담당: 전체" 필터, 처리 대기 5줄 뒤 "모두 보기 22건 ›", 탭 완료·보관 342.
- **필요한 백엔드 변경:**
  - 네 묶음은 **지금 스냅샷만으로 렌더러에서 계산 가능**(새 IPC 없음): 처리 대기 = `staff[].approvals`(질문 포함) + `tasks.filter(plan?.status==='waiting')` + `runs.filter(status==='checking')` + `pendingMeetingDecisions(meetings)` + `tasks.filter(status==='review')` + `tasks.filter(failure && status==='todo')`(`WorkStatusChips.tsx:48`과 같은 조건) — 결재함(`InboxPage.tsx:29~35`)·배지(`nav.ts:104~116`)와 같은 출처. 진행 중 = `staff.status==='working'` + `statusSince`(types.ts `Staff.statusSince`)로 "n분째", 단계는 `task.plan` 하위 업무 진행(`BoardPage.tsx:520` `board.plan.progress`) 또는 `ProcessRun.stepIndex/steps`. 최근 결과 = `galleryList()`(이미 있는 IPC) 앞 3개. 완료·보관 = `tasks.filter(status==='done')`.
  - 공통 계산은 `app/src/shared/`에 순수 함수(예: `todayQueue.ts`)로 두어 결재함·배지·폰 화면이 같이 쓰게 권장(새 파일, 테스트 가능).
  - "작성하던 업무 지시 · 이어서 하기": 지금 `lib/drafts.ts`가 입력 중 글을 `staff:<id>:draft` 등 키로 localStorage에 저장(1~25줄) → 렌더러에서 읽어 보여 줄 수 있음(백엔드 없음). 단, PC 창과 폰 화면 사이에 공유하려면 main 저장이 필요 — 확인 필요(시안은 기기 간 공유를 말하지 않음).
  - "처리 이력"(업무 시작 → 보고 올림 → 검토 완료 시각): `Task`에는 `createdAt`·`updatedAt`·`work.waitingSince`만 있고 단계별 시각 기록이 없음(types.ts 546~597). 직원 기록 `timeline()`/`liveLogs`에서 그 직원 줄로 추정은 가능하나 업무 id가 `LogEntry`에 없음(types.ts 517~526). → 정확히 그리려면 **새 필드 필요**: `Task`에 단계 시각 목록(예: `history?: {state: WorkState; at: number}[]`)을 `main/workStatus.ts`가 상태 바꿀 때 적기. (보드·업무 카드 상세도 같이 씀)
  - 실패 상세의 "300통 중 120통" 같은 진행 수치는 앱에 구조화된 값이 없음 — `task.failure.reason`(한 줄)만 있음. 진행 막대는 빼거나 확인 필요.
  - 실패 카드 "다시 시도"·검토 "다시 요청": 결재함과 같은 동작이 필요. 지금 보드는 검토 카드에 `updateTask(id,{status:'done'})`만 있음(`BoardPage.tsx:500~502`). 다시 시도/다시 요청을 무슨 IPC로 할지(예: `updateTask(status:'doing')`가 직원에게 다시 일을 시키는지) 확인 필요 — 보드 단계와 같은 결론을 씀.
  - 토스트에 제목·설명·버튼·"닫을 때까지 보임"이 필요 — `lib/toast.tsx`는 글 한 줄·4초 자동 닫힘(4~21줄)이라 렌더러 부품 확장(백엔드 아님).
  - 작은 지도: 지금 지도는 `officeStage` 하나에 보조 카메라(`LiveMiniView.tsx` 1~3줄)로 직원 하나를 비추는 방식. 층 전체를 작은 칸에 그릴 수 있는지 확인 필요(안 되면 숫자 줄만).
  - `View` 타입에 `'today'` 추가 → 비서가 화면 이동 링크로 쓰는 목록(`navGroups.ts` `viewLinkList`, `markdown.tsx:87` `VIEWS`)에도 자동/수동 반영 필요.
- **'다음 차례' 해당 항목:** 없음(v1-diff §D1-1 today 관련 줄 152~154는 모두 '새로').
- **크기:** 큼. 순서: ① `View 'today'`·첫 화면·메뉴·폰 탭·배지(틀) → ② shared 처리 대기 계산 함수 + 목록(처리 대기·진행 중·이어서 하기) → ③ 상세 칸(결재함 상세 부품 공유 — inbox와 같이 만듦) → ④ 오른쪽 칸(사무실 숫자·최근 결과) → ⑤ empty 첫 일 맡기기 → ⑥ 처리 이력(새 필드는 보드 작업과 묶어서) → ⑦ many 칩·모두 보기, 토스트 확장.

### inbox — 결재함

- **앱 파일:**
  - `app/src/renderer/features/InboxPage.tsx`(1~188: `InboxPage`, `InboxApprovalCard`)
  - 하위 부품: `ApprovalSummary.tsx`(48줄), `useDecide.ts`(23줄), `secretary/decideOutcome.ts`, `QuestionBox.tsx`(`QuestionBox`, `StopWorkButton` 10~19 — `window.confirm`), `AutoApprove.tsx`(`ApprovalStatusChips` 210, `AutoHandledList` 241, `AlwaysApproveButton` 283 — `window.confirm` 289, `ApprovalRulesList` 309), `WaitReasonLine.tsx`, `PlanCard.tsx`, `RunCard.tsx`, `MeetingPage.tsx`(`DecisionBox`, `EndMeetingButtons`), `FirstHint.tsx`, `StaffCard.tsx`(`Avatar`), `ApprovalTab.tsx`(결재 기록 목록 95~200 — 완료·보관 탭에 재사용 후보), `components/empty-guide.tsx`, `components/ui/page.tsx`
  - 스토어: `useOffice`(`staff[].approvals`, `meetings`, `runs`, `tasks`, `openStaffApprovals`, `planFocus`/`openPlanInInbox` store.ts 241), `nav.ts:102~117` 결재 배지
  - 메인/공유: `app/src/shared/types.ts`(81~105 `Approval`, 108~129 `ApprovalRecord`, 131 `ApprovalHistoryFilter`, 1006~1021 `AutoHandled`, 1306 `decide`, 1409 `answerQuestion`, 1413~1421 자동결재·규칙 IPC, 1491 `approvalHistory`), `app/src/main/officeHandlers.ts:187~194`, `app/src/main/office.ts:1699~1702`, `app/src/main/db.ts:461~477` `approvalRecordsPage`, `app/src/shared/approvalHistory.ts`, `app/src/shared/approvalEffect.ts`, `app/src/shared/officeApiShape.ts:61`, `app/src/shared/workspace.ts:157`, `app/src/shared/secretaryTools.ts:29`, `app/src/main/remote/v2.ts`(원격 통로 — 새 IPC 추가 시)
- **바뀌는 점:** (시안 `report/a/inbox.js`, 대조 v1-diff 157~210)
  - 공통
    - 머리 설명 "직원이 허락·답변·검토를 기다리는 일", 오른쪽 검색칸 "결재 찾기". 지금 머리 버튼 "모두 승인"/"모두 반려"(`InboxPage.tsx:44~56`)는 없어짐 — "모두 반려"는 시안에 없음(사라짐 b).
    - 배치: 한 줄 카드 세로 목록(max-w-3xl, 오른쪽 세로 버튼 4개, `InboxPage.tsx:137~187`) → **목록 320 + 판단 상세 + 넓은 PC 240**. 폰은 목록 → 상세 화면 + 아래 고정 승인/반려.
    - 목록 위 탭 "처리 대기 n / 완료·보관 n"(새로 — 지금 결재 기록은 직원 패널에만, `ApprovalTab.tsx`).
    - 처리 대기는 종류별 묶음 머리(회색 띠, 오른쪽 "n건"): 허락 요청 · 기획 확인 · 매뉴얼 단계 확인 · 질문·결정 · **결과 검토**(새로 — 검토 칸 업무가 결재함에 들어옴) · 앱 밖에서 일하는 직원. 지금은 기획/매뉴얼/회의 결정/결재 카드/외부 직원 순서 섹션(`InboxPage.tsx:61~133`).
    - 목록 줄: 얼굴·제목·배지(⏳ 승인 대기/⏳ 기획 확인/? 질문/◎ 검토 대기/📘 매뉴얼 단계 확인/? 결정 대기)·"직원 · n분 기다림". 깜박이는 배지 없음.
    - 상세 순서(허락 요청): 이동 경로 "결재함 › 처리 대기 › 허락 요청" → 제목 → 배지·얼굴·이름·기다린 시간 → "무엇을 허락하나요"(인용) → "실행하면 바뀌는 것" 표(대상 기기·바뀌는 것·돈·외부·관련 업무) → 결정 칸(영향 한 줄 + "승인"(파랑)/"반려"/"이 일 멈추기"(ghost)) → 접힌 "자세히 · 실행할 명령"(원문 + "명령 복사") → 접힌 "고급 · 앞으로 자동 승인"(`R.autoRule`, 버튼 "앞으로 묻지 않기"). 지금 "앞으로 자동 승인"은 카드 세로 버튼(`AlwaysApproveButton`), 명령 원문은 "명령 보기/접기"(`ApprovalSummary.tsx:38`).
    - 넓은 PC 오른쪽: 접힌 "자동 승인 규칙 2개"(규칙 줄 + "자동 처리한 일도 완료·보관에 남아요" + "규칙 바꾸기") / 카드 "오늘 처리 ✓ 승인 n · ↩ 반려 n · ✓ 자동 n" + "완료·보관 보기 ›". 지금 위쪽 자동결재 칩(`ApprovalStatusChips`, "자동결재 · 꺼짐 / 켜기")과 맨 아래 접힌 "자동 처리됨 n"(`AutoHandledList`)은 없어지고 자동 처리 건은 완료·보관 '자동' 필터로.
    - 남은 시간 "{time} 남음", 기다리는 이유 줄(`WaitReasonLine`), "↻ 앱을 다시 켜서 이어 가는 결재", 연습 카드 안내, "다른 창 직원 — 원래 창에서" 문구는 시안에 없음(대조 166·170·173·174·193·197, 사라짐 b — '다음 차례' 아님, 유지 여부 확인 필요).
  - `empty`: "결재할 일이 없어요" + "직원이 허락이나 답변을 구하면 여기에 모여요. 끝낸 결재는 완료·보관에 있어요." + 버튼 "완료·보관 보기". 지금 "결재할 건이 없어요. 🎉" + 직원 0명이면 "직원 추가"(`InboxPage.tsx:98~111`) — 시안엔 직원 추가 없음(대조 168, 유지 여부 확인 필요). PC 상세 자리 안내 "결재를 고르면 판단에 필요한 내용이 여기에 보여요". 오른쪽 칸은 그대로.
  - `loading`: 띠 "결재함을 불러오는 중…" + 탭 숫자 '–' + 목록 4줄·상세·오른쪽 뼈대. 지금은 자동결재 칩만 숨김.
  - `progress`: 승인을 누른 직후 — 목록 줄 배지 "▶ 처리 중 · 승인 보내는 중", 상세 위 "처리 상황"(14:21 승인 누름 → ▶ 직원에게 전하는 중… 끝나면 진행 중으로 옮겨요), 버튼 "처리 중…"(폭 유지)·반려 꺼짐, 고급 접힘 숨김. 폰 아래 고정 줄도 같음. 지금은 버튼 끄고 작은 글 "처리 중…"(`InboxPage.tsx:179`).
  - `waiting`: 6건, "매뉴얼 단계 확인" 묶음 줄 추가(fill-spec B5-①: 배지 "📘 매뉴얼 단계 확인", 제목 "신규 기능 출시 · 2/4단계 ‘디자인’ 끝", 보조 줄 "확인하면 3단계 ‘개발’을 백서버가 시작해요 · 돈·외부 전송 없음"). 지금 RunCard(`RunCard.tsx`)는 결재함 섹션 카드 그대로 — 목록 줄 + 상세(또는 `dlg-work · manual-step` 창)로.
  - `done`: 완료·보관 탭: 필터 칩 전체/승인/반려/답변/자동, 날짜 묶음(오늘/어제), 줄 배지 "✓ 승인/↩ 반려/✓ 자동/✓ 답변" + "오늘 14:22 · 내가 결정" / "규칙: …" / 반려·답변 내용 인용. 상세: 완료 상자 "✓ 승인했어요 · …이 결재는 완료·보관에 남아요. 업무가 끝나면 보고·결과물에 모여요.", 처리 이력(승인 요청 → 대표 승인 → 설치 시작), 버튼 "관련 업무 보기"(파랑)/"관련 대화". 토스트 "승인했어요 · … · 완료·보관으로 옮김" + "결과 보기". 지금은 처리하면 카드가 사라지기만 함(`InboxPage.tsx:142` `if (isDone) return null`).
  - `error`: 목록 줄 "! 처리 실패 · 14:22 전하지 못함", 상세 실패 상자 "! 승인을 전하지 못했어요 · 사무실 맥북과 연결이 끊겨… 아직 아무것도 설치되지 않았어요…" + 기기 표시 "사무실 맥북 · 연결 끊김 3분째", 영향 "아직 아무것도 설치되지 않음 · 돈·외부 전송 없음", 버튼 "다시 시도"(파랑)/"반려"/"관련 대화". 오류 토스트(닫을 때까지). 지금 문구 "처리하지 못했어요. 결재함에서 다시 확인해 주세요."(`InboxPage.tsx:180` `secretary.approvals.failed`).
  - `long`: 기획 확인 상세 — 목록 제목 두 줄, "기획 요약" 세 줄 + "더 보기 (전체 8줄)", "단계 5 · 승인하면 1단계부터 시작해요"(번호 목록 전부), "실행하면 바뀌는 것"(대상 기기·예상 시간·AI 사용량·외부), 영향 한 줄 "단계 5개 · 약 2시간 / AI 사용량 보통 / 고객에게 보내는 일 없음", 버튼 승인/반려/이 일 멈추기. 지금 `PlanCard.tsx`(details 접기·line-clamp). 의견 입력·"다시 요청"은 `dlg-work · plan` 창 쪽.
  - `many`: 맨 위 칩 "전체 128 · 허락 요청 61 · 기획 확인 9 · 질문·결정 22 · 결과 검토 36" + "직원: 전체" 필터, 목록 안 검색 "제목·직원 찾기" + "설치 승인 61건 한꺼번에…"(→ 목록·직원·영향을 보여 주는 확인 창), 상세 위 안내 띠 "설치 허락 요청 61건 중 1건 · 하나씩 확인하는 것이 안전해요…", 묶음 "앱 밖에서 일하는 직원 · 그 프로그램에서 확인해 주세요" 2줄(배지 "앱 밖 직원", 보조 줄 끝 "어디서 답하나요?"), 목록 끝 "50건 더 보기 (128건 중 5건 표시) ›". 오른쪽 오늘 처리 숫자 42/6/71.
  - 질문 상세(시안에 안 그림): 지금 `QuestionBox`의 선택지 + "직접 답하기" 입력칸 + "답하기"/"넘기기"를 상세 칸에 그대로 넣고 버튼 이름을 "답변 보내기"/"알아서 판단"으로(대조 190·191·192).
  - 회의 결정: 목록 줄만 시안에 있음 — 상세는 `DecisionBox`를 넣을지, `meeting` 화면으로 보낼지 확인 필요(대조 163).
- **필요한 백엔드 변경:**
  - **완료·보관 탭(모든 직원 결재 기록)**: 지금 `approvalHistory(staffId, …)`는 직원 한 명만(`db.ts:462` `WHERE staff_id = ?`). → 새 IPC 또는 인자 확장 필요: 예 `approvalHistory('', opts)`를 "전체"로 받거나 `approvalHistoryAll(opts)` 추가. 손댈 곳: `main/db.ts:461` 조건, `main/office.ts:1699`, `main/officeHandlers.ts:187`, `shared/types.ts:1491`, `shared/officeApiShape.ts:61`, `shared/workspace.ts:157`(권한 'read'), `main/remote/v2.ts`(폰 원격), `shared/secretaryTools.ts:29`(비서 제외 유지). 새 기록 알림 `onApprovalRecord`(ApprovalTab.tsx 116)는 이미 있음.
  - **오늘 처리 숫자(승인·반려·자동)**: 전체 기록에서 오늘 건수 세는 질의 필요(새 IPC 또는 위 목록을 오늘치로 받아 세기). 자동 건수는 `autoApproveLog()`(types.ts 1415)로도 가능.
  - **"관련 업무 보기"/처리 이력의 "설치 시작"**: `ApprovalRecord`(types.ts 113~129)에 업무 카드 id가 없음 → 새 필드(예: `taskId?`)를 기록 저장 때(main db `approval_record`) 함께 적어야 함. 없으면 버튼을 직원 패널 열기로 대신 — 확인 필요.
  - **영향 표(대상 기기·바뀌는 것·돈·외부)**: 지금 `Approval`에는 `effectI18n`(한 문장)·`effectGuess.verbs`(`read|create|modify|delete|send|fetch|install|run|system`, types.ts 72)·`waitReason`만 있음. 파일 변경·밖으로 보냄(`send`/`fetch`)은 렌더러에서 일부 계산 가능하나 "돈이 드는지"와 받을 크기(약 12MB)는 값이 없음. dev-reference §2(승인 카드에 돈·밖으로·파일 적기) 때문에 **main에서 `Approval.impact`(예: `{ files?: boolean; external?: boolean; money?: boolean | 'unknown' }`) 계산해 싣기**를 권장 — `shared/approvalEffect.ts` 옆에 순수 함수로. 대상 기기 이름은 워크스페이스(PC) 이름에서(`renderer/features/workspace/useWorkspaces.ts`) — 렌더러.
  - **결과 검토 묶음**: 데이터는 스냅샷 `tasks.filter(status==='review')`로 충분(새 IPC 없음). "검토 완료" = `updateTask(id,{status:'done'})`(이미 씀, `BoardPage.tsx:501`). "다시 요청"은 IPC 확인 필요(보드·today와 같은 결론).
  - **실패 원인(연결 끊김) 구분**: `decide()`는 boolean(false = 이미 끝난 결재, `office.ts:1704` 주석), 오류면 throw. `decideOutcome.ts`는 둘 다 'failed'. → 렌더러에서 `false`='이미 처리됐어요' / throw='전하지 못했어요'로 나눌 수 있음(화면만). 어느 기기 연결이 끊겼는지는 워크스페이스 연결 상태로 — 확인 필요.
  - **한꺼번에 승인(종류별)**: 지금처럼 렌더러에서 `decide`를 여러 번(`InboxPage.tsx:37~41`) — 새 IPC 없이 가능. 종류 나누기(설치 등)는 `effectGuess.verbs`/`toolName`으로 렌더러 계산 — 기준 확인 필요.
  - 확인 창 통일: `window.confirm` 3곳(`InboxPage.tsx:38`, `QuestionBox.tsx:12`, `AutoApprove.tsx:289`)을 앱 창(`ui/dialog`)으로 — 화면만.
- **'다음 차례' 해당 항목:**
  - 181 자동결재 켜기·끄기 실패 문구(지금 `AutoApprove.tsx:52` `autoApprove.error.on/off` — 결재함에서 켜기 칩이 없어지므로 설정 '자리 비울 때 자동 승인' 쪽에 붙여 그림)
  - 187 "브라우저 자동 허용"(window.confirm) — `AlwaysApproveButton` browser 종류(`AutoApprove.tsx:283~304`)를 '고급 · 앞으로 묻지 않기' 접힘 안에 두고 확인 창으로
  - 190 질문: 선택지 + "직접 답하기" 입력칸 — 상세 칸에 `QuestionBox` 그대로
  - 참고(직원 패널에 넣은 줄): 226·227·232·233·234(결재 기록 빈 문구·불러오는 중·불러오기 실패+다시 시도·옛 PC 안내·결재 실패)는 결재함 완료·보관 탭도 같은 기록 목록(`ApprovalTab.tsx:163~176` 문구)을 쓰므로 **결재함에도 같이 적용**. 줄 번호는 staff-panel 쪽에서 셈.
- **크기:** 큼. 순서: ① 상세 부품(허락·기획·질문·검토·매뉴얼 단계)을 today와 공유하도록 먼저 → ② 목록+종류별 묶음+탭(처리 대기) → ③ 처리 중/실패/완료 상자·토스트(`useDecide`에 결과 구분) → ④ 백엔드 전체 결재 기록 IPC → 완료·보관 탭(필터·날짜·더 보기, 226~234 문구 포함) → ⑤ 오른쪽 칸(규칙·오늘 처리) → ⑥ many(검색·직원 필터·종류별 한꺼번에 확인 창·앱 밖 직원 묶음) → ⑦ 영향 필드(main)·관련 업무 id.

### results — 보고·결과물

- **앱 파일:**
  - `app/src/renderer/features/GalleryPage.tsx`(287줄: `useGallery` 20~32, `GalleryPage` 35~, `GalleryCard`, 상세 `Dialog`, 바뀐 파일·링크 줄, 데모데이 설정 블록 250~285)
  - 하위/관련: `app/src/renderer/components/artifact-card.tsx`(`ArtifactCards`), `app/src/renderer/components/artifact-viewer.tsx`(보기 창), `app/src/renderer/components/attachments.tsx`(`AttachmentView`), `app/src/renderer/components/markdown.tsx`, `app/src/renderer/features/ReportPage.tsx`(하루 기록 — '하루 기록' 탭/버튼 대상, `timeline` 68줄·`dailyReport` 101줄)
  - 메뉴: `navGroups.ts:26`(지금 `gallery`는 '업무' 묶음의 셋째 탭 `navTab.gallery`), `navGroups.ts:29`('기록' 묶음 = report·payroll), `nav.ts:31`, `store.ts:14`, `layout/pages.ts:22`
  - 메인/공유: `app/src/shared/gallery.ts`(7~30 `GalleryEntry`, `filterGallery`, `isLegacyEntry`, `GalleryPeriod`, `DemoDayConfig`), `app/src/shared/types.ts`(735~764 `ArtifactKind`·`ArtifactRef`·`ArtifactInfo`, 1282~1289 artifact IPC, 1426~1428 `galleryList`·`deleteGalleryEntry`·`runDemoDayNow`, 1489 `timeline`, 1493 `dailyReport`), `app/src/main/office.ts:4673~4720`(`galleryList`, `recordGallery` — 업무가 검토로 넘어갈 때 기록), `app/src/main/db.ts:1182~1190`, `app/src/shared/i18n/dict/artifact.ts`(60~112 보기 창 문구), `app/src/shared/recordDay.ts`
- **바뀌는 점:** (시안 `report/a/results.js`, 대조 v1-diff 365~411)
  - 공통
    - 이름 "결과물 갤러리" → **"보고·결과물"**, 설명 "끝난 업무의 결과·보고·첨부·관련 대화를 한곳에". 메뉴: 주 메뉴 다섯째(시안 `kit.js:156`, 폰은 더보기 시트 맨 위 "보고·결과물" + 새 결과 숫자, `shell.js:180`). 하루 기록(`report`)은 이 메뉴 아래로(시안 `kit.js:159` `OWNER.report='results'`). → `navGroups.ts`에서 `gallery`를 '업무' 묶음에서 빼고 새 묶음(보고·결과물: results/gallery + report), '기록' 묶음은 비용(payroll)만 남거나 더보기로. View 값은 `gallery`를 그대로 두고 이름만 바꿀지, `results`로 바꿀지 결정 필요(바꾸면 `markdown.tsx:87`, 비서 지침 `viewLinkList`, 원격 화면까지 손댐 — 그대로 두기 추천).
    - 머리 버튼: "🎤 데모데이 열기"(보조, 업무 모드 숨김, fill-spec B8-①) + "하루 기록 보기". 폰은 머리 ⋯ 메뉴(아래 시트 "더 할 일": 데모데이 열기·하루 기록 보기·닫기). 지금 갤러리 안의 데모데이 설정 카드(매주 열기·AI 발표·요일·시각·지금 열기, `GalleryPage.tsx:250~285`)는 설정 '사무실'로 옮김(fill-spec B8-③) — 설정 쪽이 먼저 생겨야 뺄 수 있음.
    - 필터 줄: 검색 "제목·담당으로 찾기"(지금 '모든 직원' 선택 대신) + 기간 칩 최근 7일/최근 30일(기본)/전체 + "종류: 전체"(문서/화면/파일/보고 — 새로) + "프로젝트: 전체". 폰 상세 화면에서는 필터 숨김.
    - 목록: 카드 격자(`GalleryPage.tsx:51~57` 300px 격자) → 날짜별 목록(오늘/어제/12월 1일) + 오른쪽 상세. 목록 위 탭 "업무별 결과 n / 하루 기록", 소제목 "완료·보관 n · 최근 30일 · 완료 시각 순".
    - 줄: 얼굴·제목·"✓ 완료" 배지·종류 칩("화면 2","문서 1","보고")·"담당 · 시각" / 둘째 줄 기기 표시("사무실 맥북", 끊기면 "· 연결 끊김")·"첨부 없음". 줄마다 지우기 아이콘(지금 `GalleryPage.tsx:146`)은 시안에 없음(대조 375, 사라짐 b).
    - 상세 칸: 이동 경로 "보고·결과물 › 오늘", 제목, 배지·담당·"완료 시각 · 프로젝트", 버튼 "결과 보기"(파랑)/"관련 업무"/"관련 대화", 칸 보고(시각) → 첨부 n(출처 기기, 실제 화면 미리보기 2 + 파일 줄 "결과 보기") → 연결(관련 업무·관련 대화 두 칸) → 처리 이력. 지금 상세는 `Dialog` 창(캡처 크게·결과·링크·파일).
    - 넓은 PC 오른쪽: "최근 30일" 숫자 4칸(결과·보고·화면·문서·파일), "결과가 있는 기기"(기기별 연결 상태), "하루 기록" 카드 + "오늘 기록 ›".
    - 링크(보고에 나온 주소) 목록, 바뀐 파일 줄 수(+a −r)는 시안에 없음(대조 379·381, 사라짐 b).
  - `empty`: "아직 끝난 업무가 없어요 · 업무가 끝나면 결과·보고·첨부가 업무별로 여기에 모여요. 먼저 직원에게 일을 맡겨 보세요." + "＋ 새 업무"(파랑), 아래 카드 "필터 때문에 안 보일 수도 있어요 · 기간을 ‘전체’로…" + "필터 지우기". 0인 요약 칸(오른쪽)은 뺌. 지금 빈 문구 두 가지(`gallery.empty`/`gallery.noMatch`, 98줄).
  - `loading`: "결과를 불러오는 중…" + 목록·상세·오른쪽 뼈대. 지금은 `entries=[]`로 시작해 빈 상태 문구가 먼저 보임(20~32줄) → 불러오는 중 상태 추가.
  - `done`: 검토를 끝내고 막 모인 결과 — 완료 상자 "✓ 검토를 끝내고 결과에 모았어요 · 오늘의 업무 → 완료·보관으로 옮겼고, 보고·첨부 3개·관련 대화를 이 묶음에 넣었어요." + 토스트 "결과에 모았어요 · 홈페이지 검토 · 첨부 3개" + "관련 업무". 폰 아래 고정 "관련 대화"/"결과 보기".
  - `error`: 상세 실패 상자 "! 결과를 열지 못했어요 · 결과 파일이 있는 집 PC와 연결이 끊겼어요(3시간 전 마지막 연결)… 업무는 완료 상태 그대로예요." + "다시 시도"/"기기 연결 보기", 첨부 줄 버튼이 "다시 시도"로, 오른쪽 기기 칸 "집 PC · 연결 끊김 · 3시간 전", 안내 "첨부 없이 보고만 있는 결과는 ‘첨부 파일이 없어요’와 보고 본문만". 오류 토스트(닫을 때까지). 지금 "열지 못했어요. 잠시 뒤 다시…"/"처리하지 못했어요…".
  - `long`: 제목 두 줄, 보고 세 줄 + "더 보기 (전체 8줄)", 첨부 4개(긴 이름), 버튼에 "보고 복사" 추가.
  - `many`: 검색어·기간 전체·종류 화면·프로젝트 앱 적용 → "342건 중 61건 · 조건: … · 필터 지우기", 날짜 묶음 "오늘 · 4건 / 이번 주 · 18건 / 지난달 · 39건", "50건 더 보기 (남은 55건) ›". 지금의 접힌 "예전 결과물 n개"(`GalleryPage.tsx:105~110`)는 기간 '전체' + 날짜 묶음으로 대체. 폰은 머리 ⋯ 시트 열린 모습.
  - 보기 창(`dlg-work · artifact`/`viewer-*`)은 dlg-work 쪽 목록에서 다룸.
- **필요한 백엔드 변경:**
  - 목록·보고·첨부·종류 칩은 **지금 `galleryList()`로 대부분 가능**: 화면 = `images.length`, 문서 = `artifacts`(`ArtifactKind 'html'|'md'`, types.ts 735), 파일 = `files.length`, 보고 = `body`/`summary`만 있고 첨부 없음. 프로젝트 = `labId`. 관련 업무 = `id`(= 업무 카드 id, gallery.ts 8) — 카드가 지워졌으면 스토어 `tasks`에 없음 → 버튼 숨김.
  - **관련 대화**: `GalleryEntry`에 방·메시지 위치가 없음(gallery.ts 7~30). `Task.fromChat`/`Task.room`(types.ts 573~575)에는 있으나 카드가 지워지면 잃음 → **새 필드** `GalleryEntry.fromChat?`(또는 `room?`)를 `main/office.ts` `recordGallery`(4684~)에서 함께 저장.
  - **처리 이력(업무 시작 → 보고 → 검토 완료)**: `GalleryEntry`에는 `finishedAt`(검토로 넘어간 때)만. 시작 시각은 `recordGallery` 안 `taskStartedAt`(4686)에 있어 **새 필드 `startedAt?`** 로 저장 가능, 검토 완료 시각은 없음 → today의 `Task` 단계 시각 필드와 같이 해결(새 필드).
  - **출처 기기·"결과가 있는 기기"**: 갤러리는 PC(워크스페이스)마다 따로 있음(`galleryList`가 지금 보는 PC 것만). 여러 PC 결과를 한곳에 모으려면 새 집계가 필요 — 확인 필요. 1차는 지금 보는 PC 이름만 표시(렌더러, `useWorkspaces.ts`) 추천.
  - **"완료" 여부**: 갤러리 항목은 검토로 넘어갈 때 생김(`office.ts:4683` 주석) → 검토 대기 항목도 섞임. 스토어 `tasks`의 `status`로 '검토 대기/완료' 배지 구분(렌더러) — 카드가 지워진 항목은 완료로 봄.
  - **하루 기록 탭**: `ReportPage`(`timeline`·`dailyReport` IPC 이미 있음)를 탭 안에 넣거나 `report` 화면으로 이동 — 백엔드 없음.
  - **"최근 30일" 숫자**: `galleryList` 결과로 렌더러에서 셈(백엔드 없음).
  - **데모데이 열기**: `runDemoDayNow()`(types.ts 1428) 이미 있음. 열기 확인 창·빈 창(`dlg-system · demoday-open/empty`)은 다른 단계.
  - 불러오기 실패 상태: `galleryList()` 오류를 잡아 오류 상자 + "다시 시도"(렌더러).
- **'다음 차례' 해당 항목:**
  - 394 "이 버전을 찾지 못했어요…" / "이 결과물은 이미 없어졌어요…"(지금 `shared/i18n/dict/artifact.ts:66` `artifact.missing`, 108 `artifact.gone` — 보기 창·상세 실패 상자에 그대로 살림)
- **크기:** 보통~큼. 순서: ① 메뉴 자리·이름 바꾸기(View `gallery` 유지, '보고·결과물' 묶음에 report 포함) → ② 목록(날짜 묶음·종류 칩·필터·검색)·상세 칸으로 격자/창 교체, loading/empty/error 상태 → ③ 오른쪽 칸(숫자·기기·하루 기록) → ④ 머리 버튼(데모데이 열기·하루 기록)·폰 ⋯ 시트 → ⑤ main `GalleryEntry` 새 필드(fromChat·startedAt)로 관련 대화·처리 이력 → ⑥ 데모데이 설정을 설정 화면으로 옮긴 뒤 갤러리에서 삭제.


---

### board — 업무 보드 (B안 '내 차례 / 직원이 하는 일')

- **앱 파일:**
  - `app/src/renderer/features/BoardPage.tsx` — 페이지 전체(`BoardPage` 54줄, 새 카드 입력 form 136~166줄, 4칸 칸반 181~233줄, `TaskCard` 309~507줄, `planStatusLabel` 512줄, `TaskDetail` 524~582줄, `ActiveRuns` 585줄, `TodoAssign` 601줄, `useReReviews` 242줄, `FromChatChip` 269줄)
  - `app/src/renderer/features/WorkStatusChips.tsx` — `WorkStateChip`·`ReReviewChip`·`FailedChip`·`WaitText`·`WorkStatusRow`(75줄)·`AwaitingBand`(91줄)·`AwaitingList`(127줄, 대기 목록 창)
  - `app/src/renderer/features/PlanCard.tsx`(기획안 카드), `RunCard.tsx`(매뉴얼 진행 카드: `reviewRun`·`stopRun`), `Autonomy.tsx`(`AutonomyCheck`·`TaskAutonomy`), `FirstHint.tsx`, `StaffCard.tsx`(`Avatar`·`PracticeBadge`)
  - `app/src/renderer/components/helper-badge.tsx`(`HelperChip`·`HelpersBar`), `artifact-card.tsx`(`ArtifactCards` → `ArtifactViewer`), `attachments.tsx`, `slash-menu.tsx`(`useManualLabelOf`)
  - `app/src/renderer/lib/toast.tsx`(글 한 줄·4초 뒤 사라짐만 됨), `app/src/renderer/lib/drafts.ts`(`useDraft`), `app/src/renderer/store.ts`(`tasks`·`runs`·`staff`·`teams`·`labs`)
  - 공유 계산: `app/src/shared/workWait.ts`(`workStateOf`·`awaitingTasks`·`waitLabel`), `app/src/shared/planTasks.ts`(`isAbsorbedOpen`), `app/src/shared/i18n/dict/featuresA.ts`(`board.*` 문구 5~57줄)
  - 메인: `app/src/main/office.ts` (`createTask` 4296, `updateTask` 4306, `assignTask` 4316, `stopTask` 4346, `deleteTask` 4480, `deleteTasks` 4488, `startTasks` 5208, `saveTask` 4580(=work 상태 계산), `isAwaitingUser` 4603, `syncAwaiting` 4614, `taskReReviews` 3846), `app/src/main/workStatus.ts`, `app/src/main/officeHandlers.ts`(120~170줄 IPC 표), `app/src/main/remote/v2.ts`(157~170줄 폰 원격 허용표), `app/src/shared/types.ts`(`Task` 546, `WorkState` 589, `TaskPlan` 623, `OfficeApi.createTask` 1385)

- **바뀌는 점** (시안 `a/board.js` 상황별):
  - **공통(모든 상황)**
    - 머리: 제목 "업무 보드" + 설명 "내 차례는 위, 직원이 하는 일은 아래". 오른쪽 검색칸 "업무·담당 찾기"(새로) + 유리 주 버튼 "＋ 새 업무"(→ `dlg-work · new` 창). 폰은 머리에 찾기 아이콘만. → 지금 보드 위 상시 입력 form(136~166줄)은 **없애고 창으로 옮김**.
    - 거르기 줄: 세그먼트 `[전체 N] [⏳ 내 차례 N]` + 칩 `프로젝트: … ▾`·`담당: 전체 ▾`(많음 상황엔 `기간: 이번 주` 칩 추가). 지금은 프로젝트(랩) 칩 줄만(168~177줄).
    - 4칸 칸반(181~233줄, 가로 스크롤·폰 스냅)을 **세로 3묶음**으로 교체:
      1. **내 차례 N건** — 힌트 "대표가 답하거나 확인할 일이에요". 대상: 단계가 `awaitingUser`(대표 답 기다림) 또는 `review`(검토). 카드 왼쪽 4px 노랑(`.mine`, 대표 답 기다림만). 비면 회색 칸 "✓ 지금 대표가 할 일은 없어요".
      2. **직원이 하는 일 N건** — 힌트 "진행 중 n건 · 대기 n건 (실패 n건 포함)". 대상: `working`·`queued`(실패 포함). 비면 "진행 중인 일이 없어요".
      3. **완료 N건 보기**(접힌 `details`, ＋/− 표시) — 펼치면 최근 몇 장 + "완료·보관 모두 보기 N건 ›".
    - 카드 한 장 배치: PC 1200+ `내용 | 5단계 막대 | 버튼` 한 줄(열 200+/380+/300), 768~1199는 막대가 아래 줄, 폰은 `내용 → 버튼 → 막대`(막대 이름 16px 한 줄, 간격 12px).
    - 카드 내용: (꼬리표) → 상태 배지(대기 / 진행 중 / ● 대표 답 기다림 / 검토 / ✓ 완료) → 제목(굵게) → 얼굴 20 + 담당 이름 · 보조 글("12분째 작업", "마감 내일", "10분 전 보고"). 담당 없으면 "담당 없음".
    - **5단계 막대**(새로): `대기 → 진행 중 → 대표 답 기다림 → 검토 → 완료`. 지난 단계 연파랑, 지금 단계 진파랑 + 굵게 + "● ", 남은 단계 회색. `aria-label="현재 단계: …"`, `aria-current="step"`.
    - 모든 카드 오른쪽 위 **⋯ 카드 메뉴 버튼**(PC 32 그림/40 누름, 폰 48). 지금 휴지통 아이콘(364줄, 확인 없이 지움)과 폰 '칸 옮기기' 선택칸(409~424줄)과 끌어 옮기기(`draggable`, 115~120줄)를 대체.
    - 버튼 이름 정리: 대기 카드 `[▶ 시작]`(담당 있음) / `[담당 고르기]`(담당 없음, 지금은 카드 안 선택칸+시작 451~468줄) · 진행 중 `[대화 보기]` `[⏸ 멈추기]`(ghost) · 검토 `[✓ 검토 완료]`(보조, 대표 결정 117행) `[다시 요청]`(새로) · 완료 `[결과 보기]`(ghost).
    - 검토 카드에 **결과 미리보기 상자**(새로): "결과 n개 · 먼저 열어 보세요" + 파일 이름 알약 + `[👁 결과 열어 보기]`. 지금은 `ArtifactCards` + 보고 앞부분 미리보기(392~403줄).
    - 진행 중 카드: 진행 막대 + "하위 업무 2/3 · 최근 14:05"(지금 `planStatusLabel` 칩 '하위 n/m'), 도우미 칩 "👥 도우미 2명"(누르면 하는 일 2줄) / 끝나면 "✓ 도우미 2명이 끝냈어요"(지금 `HelperChip` 473줄, 펼침 없음).
    - 알림은 넓은 PC도 **본문 맨 위 띠**(`.toast-band`)로 — 떠 있는 토스트 금지(dev-reference §4 추천안).
    - 빼는 것: 보드/목록 전환·폰 칸 탭(§4 추천안), 카드의 토큰·비용 줄(405줄 → 카드 상세 '자세히'로), 카드의 팀·랩 색 꼬리표(379~388줄 → 상세 사실 칸), 연습 배지(378줄, v1-diff 290 '사라짐(b)').
  - **empty**: 내 차례 칸 "직원이 답을 묻거나 결과를 보고하면 여기 맨 위에 모여요", 직원이 하는 일 자리에 빈 화면 안내(채컬러 얼굴) "아직 업무가 없어요" / "할 일을 적고 담당 직원을 고르면 대기 → 진행 중 → 검토 → 완료까지 카드 하나로 따라가요." + `[＋ 새 업무]`(primary), "완료 0건 보기". 지금은 칸마다 숫자 0만.
  - **loading**: 공통 불러오는 중 줄 "업무 보드를 불러오는 중…" + 묶음 숫자 "–" + 회색 윤곽 카드(내 차례 2, 직원 3), 힌트 "불러오는 중…". 지금 없음(스토어 `tasks: []`로 시작 → 빈 보드가 먼저 보임). 첫 현황(state) 도착 여부 표시가 스토어에 있는지 **확인 필요**.
  - **progress**: 선택 카드 파란 테두리(`.sel`), 진행 중 카드에 도우미 칩 펼침, 하위 4/7 + "팀원 3명에게 나눔", 완료 12건 접힘.
  - **waiting**: 세그먼트 '내 차례' 켜짐. 내 차례 힌트 "기획 확인 1건 · 결과 검토 2건 · 가장 오래된 일 1시간 12분째"(종류별 건수 + 가장 오래 기다린 시간). **기획 확인 카드**: 꼬리표 "🗂 기획 확인" + "1시간 12분째 기다림" + 설명 + 요약 상자(범위·담당 dl + 영향 줄 "약 3시간 · AI 사용량 보통 · 돈·외부 전송 없음") + `[승인]`(primary) `[반려]` `[👁 기획안 열어 보기]` + 아래 설명 "기획 흐름 · 대표 확인 → 하위 업무 배정 → 취합. 승인하면 하위 업무가 배정되고 진행 중으로 넘어가요." 지금은 기획 배지만 있고 승인은 상세 창 PlanCard 안에서만. → 지금 맨 위 노란 띠 `AwaitingBand`(126줄)는 '내 차례' 묶음이 대신하므로 빼거나 오늘의 업무로 옮김(시안 board엔 띠 없음; `dlg-work · waitlist` 뒤 화면에만 띠).
  - **done**: 내 차례 비었을 때 "✓ 지금 대표가 할 일은 없어요. 방금 검토한 일은 아래 완료에 있어요". 완료 묶음 펼침, 방금 끝낸 카드 초록 테두리(`.fresh`) + 배지 "✓ 검토 완료" + "결과 3개가 보고·결과물에 모였어요." + `[결과 보기]`(primary). 위 띠 알림 "검토 완료했어요 / 홈페이지 검토 · 완료로 옮김 / [결과 보기]". 지금은 완료 칸에 흐리게(opacity-60, 311줄) 쌓임.
  - **error**: 맨 위 빨간 띠 "! 끝내지 못하고 대기로 돌아온 일 1건" + 원인 문장 + `[↻ 다시 시도]`. 실패 카드: 왼쪽 빨강, 배지 "! 실패 · 대기", 본문 빨간 상자에 이유("메일 서비스 로그인이 만료됐어요…") + 설명 + `[↻ 다시 시도]`(primary) `[관련 대화]`. 대표가 되돌린 카드는 배지 "↺ 대기 · 다시 요청함" + "대표가 다시 요청함". 새 업무 보내기 실패 알림 "새 업무를 보내지 못했어요 / 쓴 내용은 입력 칸에 그대로 두었어요 · 닫을 때까지 보여요 / [다시 시도]" — 지금은 4초 토스트 `common.sendFailedKept`(112줄) → **닫을 때까지 남는 띠**로.
  - **long**: 제목 2줄 자르기(`clamp2`), 설명 3줄 + "더 보기 (전체 8줄)", 꼬리표 "💬 고객지원 단체방에서 온 일"(지금 `FromChatChip` 280줄 문구 "board.fromChat") + "첨부 4", "마감 12월 5일(금) 18:00".
  - **many**: 묶음마다 앞 몇 건만 + "내 차례 모두 보기 9건 ›", "직원이 하는 일 모두 보기 46건 ›", "완료·보관 모두 보기 280건 ›", 아래 안내 "묶음마다 앞 몇 건만 보여 드려요. 나머지는 '모두 보기'에서 50건씩 나눠 봐요." 거르기 `전체 335`, `기간: 이번 주` 칩. 지금은 칸 안 세로 스크롤 + 완료 칸 `content-visibility`(51줄).
  - **card-menu**(새 칸): PC는 카드 위 떠 있는 메뉴 `단계 바꾸기 ▸`(옆 펼침: 대기/진행 중/검토/완료, 지금 단계는 "✓ 지금 단계"·비활성) · `상세 열기` · 구분선 · `지우기…`(빨강). 폰은 아래 시트(제목=카드 이름, "단계 바꾸기" 라벨 + 4줄, 상세 열기, 지우기…, `[닫기]`). 메뉴가 열려 있는 동안 뒤 카드 `aria-hidden`. 문구 "칸 옮기기"(`board.moveColumn`) → "단계 바꾸기". '대표 답 기다림'은 고를 수 없음.
  - **plan-control**(새 칸): 직원이 하는 일 묶음 위 띠 "담당이 정해진 대기 3건 [▶ 모두 시작 (3)]"(지금 할 일 칸 머리 `board.startAll` 210줄). 기획 카드 3종: "🗂 기획 쓰는 중"+`[⏸ 기획 멈추기]`(ghost) / "📥 보고 모으는 중 · 2/3명" + "채컬러·표테스트는 보고했고, 류데이터 보고를 기다려요." / "⏸ 멈춤 · 14:05" + "기획을 멈췄어요" + `[▶ 다시 진행]`(primary). 하위 카드에 "↳ 상위 업무: 결제 화면 개편" 링크 버튼(누르면 상위 카드 상세; 지금은 누를 수 없는 회색 글 370줄).
  - **manual-run**(새 칸): 묶음 위 구역 "📘 매뉴얼로 진행 중 3건" + "확인 필요 1 · 실패 1". 줄마다 매뉴얼 이름 / "2단계 ‘디자인’ 끝 · 채컬러 → 다음은 백서버" / 점 "●●○○ 2/4" / 배지 / `[확인하기]`(→ `dlg-work · manual-step`) 또는 `[↻ 다시 시도]`. 폰은 접힌 한 줄(48px). 카드 본문 "📘 ‘신규 기능 출시’ 매뉴얼대로 진행 중 · 2/4단계". 지금은 `ActiveRuns` 격자(585줄)에 `RunCard` 전체를 펼쳐 보여 주고, 확인·고쳐 달라는 입력이 카드 안에 있음 → 확인은 창으로.
  - 카드 안 "🔁 매뉴얼 단계대로 진행…" 선택칸(429~438줄)은 시안 보드 카드에 없음 → 새 업무 창 '자세히 › 매뉴얼대로 진행하기'로 옮김.

- **필요한 백엔드 변경:**
  1. **5단계 값: 새 필드 필요 없음(렌더러 계산 가능).** `Task.work?.state`(types.ts 579·589)가 `saveTask`(office.ts 4586~4588)에서 매번 `followTask`로 채워져 저장되고, 현황의 `tasks: [...this.tasks.values()]`(office.ts 711·1852)로 렌더러 스토어에 그대로 내려옴. 렌더러는 이미 `workStateOf(task)`(shared/workWait.ts 41줄, work 없으면 status로 기본값)를 씀. 결재·질문이 생기거나 닫힐 때도 `syncAwaiting`(4614, 5811에서 호출)으로 다시 맞춰짐. → 내 차례 = `awaitingUser|review`, 직원 = `queued|working`, 완료 = `done`, 실패 = `task.failure`(todo일 때만 남음, 4582줄). 막대 인덱스는 `WORK_STATES` 순서(workStatus.ts 17줄)와 같음.
  2. **'단계 바꾸기'**: 지금 IPC `updateTask(id,{status})`(office.ts 4306)로 됨 — 대기=todo, 진행 중=doing, 검토=review, 완료=done. 다만 `updateTask`는 칸만 바꾸고 일을 시작하지 않음(지금 폰 선택칸과 같은 동작). '진행 중'을 고르면 담당이 있을 때 `assignTask`를 부를지, 칸만 바꿀지 **결정 필요**(추천: 담당 있으면 `assignTask`, 없으면 비활성). 진행 중 카드를 '대기'로 옮길 때 일이 계속 도는 문제는 `stopTask`(4346)를 먼저 부를지 **확인 필요**.
  3. **'다시 요청'(검토 카드)**: 보드용 IPC **없음**. `assignTask(taskId, staffId, context)`는 메인에 `context` 인자가 있지만 IPC는 두 인자만 넘김(officeHandlers.ts 125줄). → 새 IPC 필요: 예 `reworkTask(taskId, feedback)`(카드를 doing으로, 지난 보고를 남긴 채 고칠 점을 지시에 붙여 `assignTask(id, assigneeId, '\n\n'+feedback)`). 'error' 상황의 "↺ 대기 · 다시 요청함" 배지를 그리려면 카드에 '대표가 다시 요청함' 표시 필드(예 `Task.reworkAt`)가 필요 — 없으면 배지 생략(**결정 필요**).
  4. **실패 '다시 시도'**: 기존 `assignTask(id, assigneeId)`로 됨(status→doing이면 `failure`가 지워짐, 4582줄). 시안의 "남은 180통만 보내요"는 AI 쪽 판단이라 화면 문구는 직원 보고에서 와야 함 — 고정 문구로 쓰지 말 것.
  5. **'모두 시작'**: 기존 `startTasks(ids)`(5208).
  6. **기획 카드 승인·반려**: 기존 `reviewPlan(taskId, isApproved, feedback)`. 카드 요약(범위·담당 수)은 `task.plan.subtasks`에서 렌더러가 계산. 영향 줄 "약 3시간 · AI 사용량 보통"은 계산할 데이터 **없음** → 빼거나 새 추정 필요(**확인 필요**, 추천: '돈·외부 전송 없음' 같은 확실한 줄만).
  7. **기획 3종 배지**: '멈춤'=`plan.isPaused`, '보고 모으는 중'=`plan.isAggregating`(지금 '취합 중'). "2/3명 보고"와 "멈춘 시각 14:05"는 필드 **없음**(`TaskPlan` 623~637줄에 pausedAt·보고한 사람 목록 없음) → 시각은 `updatedAt`로 대신하거나 `plan.pausedAt` 추가. '🗂 기획 쓰는 중'(기획안 올리기 전 리더 작업)은 지금 데이터로 일반 진행 중과 구별할 수단이 **확인 필요**(리더 여부 `delegatesOf`는 메인 안에만 있음).
  8. **마감 표시("마감 내일", "마감 오늘 18:00")**: `Task`에 마감 필드 **없음**(types.ts 546~580). 넣으려면 `dueAt` 필드 + DB 열 + 새 업무 창 입력칸이 필요 — 새 업무 시안에 마감 입력칸이 없으므로 **카드에서 마감 줄을 빼는 쪽 추천(결정 필요)**.
  9. **도우미 펼침 내용**: `staff.helpers?: HelperRun[]`(types.ts 229, title·startedAt·endedAt)로 렌더러에서 그릴 수 있음 — 없음(화면만).
  10. **불러오는 중**: 첫 현황 도착 전 표시용 플래그가 스토어에 있는지 **확인 필요**(없으면 스토어에 `isLoaded` 추가, 화면만).
  11. **닫을 때까지 남는 알림 띠(제목·설명·버튼)**: `lib/toast.tsx`는 글 한 줄·4초만 → 공통 알림 부품 확장 필요(렌더러, 여러 페이지 공통).
  12. 새 IPC를 만들면 `shared/types.ts` OfficeApi, `preload.ts`, `main/officeHandlers.ts`, `main/remote/v2.ts` 허용표(157~170줄 형식), `shared/officeApiShape.ts`까지 함께 고쳐야 폰 원격에서도 됨.

- **'다음 차례' 해당 항목:** 없음 — v1-diff §D1-5(276~329줄)에는 '다음 차례' 표시 줄이 없음.

- **크기:** 큼. 추천 순서: ① 묶음·5단계 막대·완료 접기(렌더러만, `workStateOf`) → ② ⋯ 카드 메뉴·단계 바꾸기·지우기 확인(`dlg-work · delete`) → ③ 새 업무 창으로 form 이전(`dlg-work · new`) → ④ 검토 카드 결과 미리보기·다시 요청(새 IPC) → ⑤ 기획 카드 승인·plan-control → ⑥ manual-run 구역 → ⑦ 빈 화면·불러오는 중·오류 띠·많음(모두 보기 50건씩) → ⑧ 폰 배치 점검.

---

### dlg-work — 창: 업무 카드·결과물·되돌리기·새 업무·지우기 확인 (12개 상황)

- **앱 파일:**
  - 카드 상세: `app/src/renderer/features/BoardPage.tsx` `TaskDetail`(524~582줄; `MeetingPage.tsx`에서도 씀), `PlanCard.tsx`, `WorkStatusChips.tsx` `AwaitingList`(127줄)
  - 결과물: `app/src/renderer/components/artifact-viewer.tsx`(`ArtifactViewer`·`ViewerBody`, 실패 상태 `loadFailure` 16줄, 문구 `LOAD_TEXT` 47줄), `app/src/renderer/components/artifact-card.tsx`(`ArtifactCards`), `app/src/renderer/features/GalleryPage.tsx`(결과물 목록 쪽 — results 담당과 겹침), 문구 `app/src/shared/i18n/dict/artifact.ts`
  - 되돌리기: `app/src/renderer/features/ReviewTab.tsx`(되돌리기 줄 105~131, 확인 창 178~200, `workRevertInfo`·`revertWork`)
  - 새 업무: 지금은 창이 없고 `BoardPage.tsx` form(136~166줄) + `components/attachments.tsx`(`AttachButton`·`DraftAttachments`·`useDraftAttachments`) + `Autonomy.tsx` `AutonomyCheck` + `lib/drafts.ts`
  - 지우기: `BoardPage.tsx` 364줄(`deleteTask` 바로 호출)
  - 매뉴얼 단계 확인: `RunCard.tsx`(확인·고쳐 달라기 66~76줄, 기록 81줄, 멈추기 95줄)
  - 메인: `app/src/main/office.ts`(`createTask` 4296·`assignTask` 4316·`deleteTask` 4480·`reviewPlan`·`startRun` 3625·`reviewRun`·`stopRun`·`workRevertInfo` 3933·`revertWork` 3938), `app/src/main/db.ts` `deleteTaskRow`(751), `app/src/main/artifactStore.ts`(결과물 따로 저장, `taskId` 21·31줄), `main/officeHandlers.ts`, `main/remote/v2.ts`

- **바뀌는 점** (시안 `a/dlg-work.js` 상황별; 넓은 창 800·확인 창 560, 폰은 아래 시트 + 아래 고정 행동 줄 + "↓ 아래로 더 있어요" 단서):
  - **card — 업무 카드 상세**: 제목 옆 닫기 ×. 설명 줄(업무 한 줄 요약). 메타 줄 "얼굴 · 백서버 · ◎ 검토 대기 · 보고 도착 14:32 · 마감 오늘 18:00". **탭 4개** `설명 / 하위 업무 3 / 보고 2 / 기획안`(폰에서도 보이게 가로 스크롤 줄) — 지금은 한 화면에 섹션을 세로로 나열(551~578줄). 설명 탭 2단: 왼쪽 "업무 원문"(인용 상자), "완료 기준"(✓/○ 목록), "첨부 3"(파일 줄 + `[열기]`); 오른쪽 사실 칸 dl `담당 / 칸 / 프로젝트 / 하위 업무 "6개 중 2개 완료" / AI 사용 비용 "₩1,240 · 사용량 보통" / 관련 대화 "개발팀 단체방 ›"` + '자세히'에 "AI 사용 단위 토큰 31k". 아래 행동 줄: 왼쪽 `[⏸ 멈추기]`(ghost), 오른쪽 `[다시 요청]` `[✓ 검토 완료]`(primary). 지금 상세 창엔 버튼이 없음.
  - **plan — 기획 확인 대기**: 제목 "출시 준비 기획", 설명 "표테스트가 기획안을 올렸어요. 승인하면 하위 업무 4개를 직원에게 나눠 맡겨요." 메타 "⏳ 기획 확인 대기 · 35분째 기다림", 탭 '기획안' 선택. 섹션 "목표"(인용), "나눌 일 4개"(번호·얼굴·제목·"이름 · 마감 12월 5일"), "승인하면 생기는 일"(영향: "업무 보드에 카드 4장 · 바로 시작", "예상 비용 약 ₩18,000", "외부로 보내는 일 없음"), "의견 (선택)" 입력칸("다시 요청할 때 고칠 점을 적어 주세요"). 버튼: 왼쪽 `[이 일 그만두기]`(ghost), `[다시 요청]` `[승인하고 배정]`(primary). 지금은 `PlanCard isCompact`(559줄).
  - **subtasks — 하위 업무 많음**: 제목 "홈페이지 검토 · 하위 업무", 설명 "24개 중 9개 완료 · 1개 실패", 진행 막대 + "하위 9/24 완료 · ▶ 진행 중 5 · ! 실패 1", 상태 칩 `전체 24 / ! 실패 1 / ▶ 진행 중 5 / ○ 할 일 9 / ✓ 완료 9`, 검색 "하위 업무 찾기", 줄(번호·제목·"담당 · 시각"·배지, 실패 줄엔 `[↻ 다시 시도]`), 실패가 맨 위 정렬, "모두 보기 24건 (18건 더)", 아래 `[＋ 새 하위 업무]`(primary). 지금은 상세 창 안 단순 목록(560~572줄, 상태·제목·담당).
  - **waitlist — 대표 응답을 기다리는 일**: 제목·설명 "7건 · 오래 기다린 순. 허락 요청은 무슨 일이 생기는지 보고 처리해요." 줄마다 얼굴 32 · 제목 · "종류 · n분째"(종류: 허락 요청 / 질문: … / 기획 확인 / 결과 검토 · 배너 3장) · 영향 줄(외부 전송은 노랑 강조) · 줄 버튼(`승인`/`답하기`/`기획 보기`/`결과 보기`/외부 전송이면 `열어서 확인`, 첫 줄만 primary). 아래 `[결재함에서 모두 보기]`. 뒤 화면 띠 "⏳ 대표 응답 대기 7건 · … · +5건 [모두 보기]". 지금 `AwaitingList`는 제목·담당·대기 시간만 있고 누르면 카드 상세로.
  - **artifact — 결과물 상세**(보고·결과물 화면에서 열림): 제목·"홈페이지 검토의 결과물이에요.", 메타 "✓ 완료 · 오늘 14:32 · 화면", 2단: 왼쪽 실제 미리보기 + "PC 화면 · 실제 결과의 첫 화면" + "요약"; 오른쪽 사실 칸 `종류 / 판 "2번째 판" / 있는 곳 "사무실 맥북 · home 폴더" / 관련 업무 ›/ 관련 대화 ›` + '자세히'에 파일 경로. 버튼 `[파일 위치 열기]` `[👁 결과 보기]`(primary). 지금은 이 '상세' 단계가 없고 `ArtifactViewer`가 바로 열림(카드 → 보기 창).
  - **viewer-loading**: 보기 창 제목 "홈페이지 시안 (PC)", 설명 "백서버 · 홈페이지 검토 · 오늘 14:32", 탭 `실제 화면 / 원본 파일`(지금 `live/source` 탭 90줄), 판 고르기 알약 "2번째 판 · 오늘 14:32 ▾"(지금 `NativeSelect` "v{n} · 날짜" 98줄), 회색 윤곽 + "결과물을 불러오는 중… 사무실 맥북에서 받는 중이에요"(지금 `artifact.loading` 글 한 줄). 버튼 `[브라우저로 열기]` `[파일 위치 열기]`(불러오는 동안 비활성).
  - **viewer-error**: 빨간 상자 "! 결과를 열지 못했어요" + "사무실 맥북과 연결이 끊겨서 불러오지 못했어요. 업무는 완료 그대로이고, 파일도 그 기기에 남아 있어요. 맥북이 켜져 있는지 확인한 뒤 다시 시도해 주세요." + `[↻ 다시 시도]`(primary) `[연결 상태 보기]`, "기기 연결" 상자(사무실 맥북 · ! 끊김 · 마지막 14:35 / 이 PC · 연결됨), "보고 본문" 인용. 뒤 화면 띠 "결과를 열지 못했어요 / 사무실 맥북 연결 끊김 · 닫을 때까지 보여요 / [다시 시도]". 지금은 `artifact.offline`/`error` 글 한 줄, 다시 시도 버튼 없음(버전 바꾸면 다시 받음). '이미 없어짐'(`missing`)·'너무 큼'(`tooBig`) 상태 문구는 시안에 없음 → v1-diff 394줄(다음 차례).
  - **revert — 작업 전으로 되돌리기**(직원 도구 › 바뀐 파일에서 열림): 제목 "작업 전으로 되돌릴까요?", 설명 "백서버가 ‘홈페이지 검토’에서 바꾼 파일 5개를 일을 시작하기 전 상태로 돌려요." 빨간 상자 "! 되돌리면 이 변경은 사라져요 / 고친 파일 4개는 원래 내용으로, 새로 만든 파일 1개는 지워져요. 이미 ‘이대로 두기’로 남긴 변경과 결과물에 올린 캡처는 남아요." 영향 줄 3개, 파일 목록(쉬운 이름 + "고친 파일 → 원래대로"/"새 파일 → 지움"), 기기·폴더, '자세히'에 경로. 버튼 `[취소]` `[↻ 되돌리기]`(danger). 지금 확인 창은 제목·"파일 n개" 문장·경로 목록·되돌리기(ReviewTab 178~200줄).
  - **new — 새 업무**(대표 확정): 제목 "새 업무" + 오른쪽 "임시 저장됨 14:20". 칸 순서: ① "무엇을 할까요?"(필수, 한 줄, 예시 "예: 이번 주 매출을 표로 정리해 줘") ② "누구에게 맡길까요?" 기본 "아직 정하지 않음 (할 일 칸에 둬요)", 목록 직원(얼굴) → 팀 ③ "어느 프로젝트의 일인가요? (선택)" 기본 "프로젝트 없음" ④ "자세한 설명·완료 기준 (선택)" 여러 줄, 예시 "어떻게 되면 끝난 건지 적어 주면 결과가 더 정확해요" ⑤ "첨부 (선택)" `[📎 파일 붙이기]` + "사진은 복사해서 여기에 붙여 넣어도 돼요" ⑥ '자세히' "매뉴얼대로 진행하기" 고르기(기본 "쓰지 않음") ⑦ '고급' 스위치 "중간 확인 없이 끝까지 하게 하기" / "기획 확인·결과 검토를 건너뛰어요. 설치·돈·외부 보내기는 그래도 물어봐요."(지금 `AutonomyCheck`). 버튼 `[취소]` `[할 일에 넣기]` `[▶ 맡기고 시작]`(primary); 담당 안 골랐으면 맡기고 시작 비활성 + "누구에게 맡길지 고르면 바로 시작할 수 있어요"(PC는 버튼 줄 왼쪽, 폰은 버튼 위). 폰은 전체 화면 시트, 버튼 세로(취소 → 할 일에 넣기 → 맡기고 시작). 지금: 보드 위 상시 form, 칸 '팀 없음'·'프로젝트 없음' 선택 + `[＋ 추가]` 하나(156줄), 담당 고르기 없음. 여는 곳: 보드 머리 "＋ 새 업무", 오늘의 업무 "새 업무", 폰 ＋.
  - **new-detail**: 같은 창에 담당 "류데이터 · 데이터 분석", 프로젝트 "경영", 10줄 설명(창 안 스크롤), 첨부 칩 2개(사진·파일, 칩마다 × "빼기"), '자세히'·'고급' 펼침, 매뉴얼 "주간 매출 보고 · 류데이터 혼자 · 절차 5줄".
  - **delete — 업무 지우기 확인**(대표 확정): 제목 "‘주간 매출 요약’을 지울까요?", 설명 "업무 보드에서 이 카드가 없어져요.", 점 목록 `[지워져요] 하위 업무 2개도 함께 지워져요` / `[남아요] 이 업무에서 나온 결과물·대화 기록은 남아요`. 버튼 `[취소]` `[🗑 지우기]`(danger). 여는 곳: 카드 ⋯ 메뉴 "지우기…". 지금은 확인 없이 `deleteTask`(364줄).
  - **manual-step — 매뉴얼 단계 확인**(결재함에서 열림): 제목 "신규 기능 출시 · 2/4단계 ‘디자인’ 끝"(폰은 '·' 뒤 줄바꿈), 설명 "채컬러가 2단계를 끝냈어요. 확인하면 다음 단계가 시작돼요.", 메타 "📘 매뉴얼 단계 확인 · 6분째 기다림", "단계" 줄 `① 기획 ✓ → ② 디자인 (지금) → ③ 개발 → ④ 검수`(폰은 세로), "이번 단계 결과물"(3줄 + "전체 보기", 파일 칩), "확인하면 생기는 일"(영향 "확인하면 3단계 ‘개발’을 백서버가 시작해요 · 돈·외부 전송 없음"), '단계 기록'(시각별). 버튼 `[⏸ 멈추기]`(ghost) `[다시 하게 하기]` `[✓ 확인하고 다음 단계로]`(primary); '다시 하게 하기'는 입력칸 "무엇을 고치면 될까요?"를 엶(fill-spec 138줄). 지금은 `RunCard` 안 인라인(66~76줄).

- **필요한 백엔드 변경:**
  1. **새 업무 '맡기고 시작': 새 IPC 없이 가능.** 지금 `createTask(input)`가 만든 `Task`를 돌려주고(office.ts 4296~4304, types.ts 1385) `assignTask(taskId, staffId)`가 바로 지시를 보냄(4316~4343, 다른 일 중이면 대기열). 같은 두 번 호출 방식이 이미 `OrgDialogs.tsx` 179~180줄(팀 리더에게)·비서 안내(secretary.ts 98줄)에 있음. 팀을 고르면 그 팀 리더에게 `assignTask`(OrgDialogs와 같게), 리더 없으면 비활성(**확인 필요**: 리더 없는 팀 문구). 추천(선택): 두 호출 사이 실패로 담당 없는 카드가 남지 않게 `createTask`에 `assigneeId?`·`start?: boolean`을 더해 한 번에 처리.
  2. **'할 일에 넣기' + 담당 고름**: `createTask`엔 `assigneeId` 입력이 **없음**(4296줄 input 타입) → `createTask` 후 `updateTask(id,{assigneeId})` 두 번 호출하거나 `createTask` 입력에 `assigneeId` 추가(작은 변경, 추천).
  3. **'매뉴얼대로 진행하기'**: 기존 `startRun({manualName, scope, input, attachments, taskId})`(office.ts 3625) — 카드 만든 뒤 `taskId`로 연결. 목록은 지금 카드 안 선택칸과 같은 `labs/teams.manuals`(BoardPage 324~341줄). 시안의 "류데이터 혼자 · 절차 5줄"(한 명 절차)은 `scope`가 lab/team뿐이라 **확인 필요**.
  4. **지우기 확인 창: 화면만으로 창은 됨. 단 문구 두 줄은 지금 동작과 다름.**
     - "결과물·대화 기록은 남아요": **맞음.** `deleteTask`(office.ts 4480~4485)는 `db.deleteTaskRow`(db.ts 751, `DELETE FROM task WHERE id=?`)·메모리 지우기·`leadAssigned` 지우기만 함. 결과물은 `artifactStore`에 따로 있고 `taskId`만 들고 있음(artifactStore.ts 21·125줄), 단체방 글·직원 대화 기록도 건드리지 않음. → §6-8 확인 완료(단, 결과물의 '관련 업무' 링크는 끊김).
     - "하위 업무 n개도 함께 지워져요": **지금은 틀림.** `deleteTask`는 하위 카드(`parentId`)를 지우지 않아 상위 없는 하위 카드가 남음. → 백엔드에서 하위까지 지우게 바꾸거나(새 동작), 문구를 "하위 업무 n개는 남아요"로 바꿀지 **결정 필요**.
     - 진행 중 카드 지우기: `deleteTask`는 일을 멈추지 않음(직원은 계속 일하고, 끝나면 없는 카드에 보고). → 진행 중이면 `stopTask` 먼저 부르기(렌더러에서 가능) 또는 `deleteTask` 안에서 멈추기 **추천**, 창에 "하던 일을 멈추고 지워요" 줄 추가 여부 결정.
  5. **카드 상세 버튼**: 멈추기=`stopTask`, 검토 완료=`updateTask(status:'done')`, 다시 요청=새 IPC(board 3번과 같은 `reworkTask`). 사실 칸 "AI 사용 비용 ₩"은 `task.usage.costUsd`(달러, `formatCost`가 `$` 표시 status.ts 31줄) → 원화 환산 규칙 **확인 필요**(급여 화면과 같게). "완료 기준" ✓/○ 목록은 데이터 **없음**(`detail` 글 하나뿐) → 설명 글 그대로 보여 주기 추천. "관련 대화"는 `task.fromChat`/`task.room`으로 가능. 첨부의 "사무실 맥북" 기기 이름은 결과물/첨부에 기기 정보가 있는지 **확인 필요**.
  6. **기획 창**: `reviewPlan(taskId, true|false, feedback)` 기존. "이 일 그만두기"는 기획 대기 카드가 `doing`(isAwaitingUser 4605줄)이라 `stopTask`로 되는지 **확인 필요**(`stopTask`는 approved일 때만 기획 전체 멈춤, 4349줄). 나눌 일의 "마감 12월 5일"은 `PlanSubtask`(title·detail·assigneeId·assigneeName)에 없음 → 빼기. "예상 비용 약 ₩18,000"도 데이터 없음 → 빼기 또는 추정 기능 별도.
  7. **하위 업무 창 '＋ 새 하위 업무'**: `createTask` 입력에 `parentId`가 **없음** → 입력에 `parentId` 추가 필요(그리고 기획 `childIds` 순서에 넣을지 결정). 실패 줄 '다시 시도'는 `assignTask` 기존.
  8. **대기 목록 창 줄 버튼·영향 줄**: 렌더러 `Approval`엔 `taskId`가 **없음**(types.ts 81~105); 카드↔결재 연결(`pending`의 `taskId`)은 메인 안에만 있음(office.ts 2103·4609). → 줄마다 "허락 요청/질문/기획 확인/결과 검토" 종류와 `승인`·`답하기` 버튼을 그리려면 `Approval.taskId?` 를 내려주거나 `WorkStatus`에 대기 까닭(`waitKind`, `approvalId`)을 더해야 함(**새 필드 필요**). 영향 줄은 `Approval.effectI18n`/`effectGuess`로 가능.
  9. **결과물 상세(artifact)**: `galleryList`의 `ArtifactInfo`(staffName·taskId·updatedAt·versionCount, types.ts 749)로 대부분 가능. "있는 곳: 사무실 맥북 · home 폴더"(기기·폴더)와 "요약"(보고 본문)은 `ArtifactInfo`에 없음 → 관련 업무 `task.result`에서 요약을 가져오고, 기기 이름은 원격/작업공간 정보에서 **확인 필요**.
  10. **보기 창 오류 '다시 시도'·'연결 상태 보기'**: 화면만(다시 `artifactOpen` 호출). 기기 연결 상자(끊긴 시각 "마지막 14:35")는 작업공간/기기 상태에서 가져올 수 있는지 **확인 필요**(`workspace/useWorkspaces.ts`).
  11. **되돌리기 창**: 기존 `workRevertInfo`·`revertWork`. "‘홈페이지 검토’에서"(업무 이름)는 `WorkRevertInfo`(types.ts 502~513: available·stale·startedAt·files·skipped)에 **없음** → `taskId/taskTitle` 추가 필요(또는 문구에서 빼기). 새 파일/고친 파일 구분은 `ChangeFile.status`(git 상태 글자)로 렌더러 계산 가능. "쉬운 이름"(첫 화면 큰 제목 ← Hero.tsx)은 데이터 없음 → 파일 이름 그대로 + 경로 '자세히' 추천.
  12. **매뉴얼 단계 확인**: `reviewRun(id, true|false, feedback)`·`stopRun(id)` 기존. 단계 줄은 `ProcessRun.steps`·`stepIndex`, 기록은 `history`로 가능. "다음 단계를 백서버가 시작해요"(다음 단계 담당)는 단계 정의에서 계산 가능한지 **확인 필요**. 보드 manual-run의 실패 줄 "그림 파일을 저장하지 못함"(실패 이유)과 '다시 시도'는 `ProcessRun`에 실패 이유 필드·재시도 IPC가 **없음**(RunStatus 'failed'만, types.ts 338) → `failReason` 필드 + `retryRun(id)`(실패한 단계부터) 새로 필요. 처음부터 다시는 `startRun` 재호출로 가능.
  13. 새 업무 창 '임시 저장됨 14:20': `useDraft`(lib/drafts.ts)는 저장 시각을 주는지 **확인 필요**(화면만).

- **'다음 차례' 해당 항목:**
  - 394 — 결과물 보기 창 "이 버전을 찾지 못했어요…" / "이 결과물은 이미 없어졌어요…"(실패 문구). 대조표 위치는 §D1-7 결과물(results)이지만 고칠 곳은 이 창의 `artifact-viewer.tsx`(`missing` 상태)라 `viewer-error`와 함께 처리. **results 쪽과 한 번만 세기.**
  - 그 밖에 §D1-5(276~329줄)·§D1-4 되돌리기(246~275줄)에는 '다음 차례' 줄 없음.

- **크기:** 큼(12개 창). 추천 순서: ① `new`·`new-detail`(대표 확정, board 개편과 같이; createTask+assignTask) → ② `delete`(대표 확정; 하위 카드·진행 중 처리 결정 먼저) → ③ `card`(탭 4개·버튼, `reworkTask` IPC) → ④ `plan` → ⑤ `subtasks`(`parentId` 입력) → ⑥ `waitlist`(Approval↔업무 연결 필드) → ⑦ `artifact`·`viewer-loading`·`viewer-error`(+394줄 문구; results와 같이) → ⑧ `revert`(staff-tools와 같이) → ⑨ `manual-step`(board manual-run·inbox와 같이, `retryRun`).


---

### chat — 대화(단체방)

- **앱 파일:**
  - 화면: `app/src/renderer/features/ChatPage.tsx`(1101줄 — `ChatPage`·`RoomChatPage`·`QuickChatPage`(빠른 대화도 이 안에서 그림, 90~110줄)·`RoomStatusStrip`·`RoomTabs`·`MessageList`·`PendingBubble`·`ProgressLines`·`TypingLine`·`RoomSummary`·`Bubble`·`FoldableText`·`ApprovalActions`·`PendingApprovalButtons`·`Composer`·`Recipients`)
  - 부품: `ChatExtras.tsx`(`BubbleMenu` 답장·복사 140줄, `ReplyBar`, `ReportActions` 180줄, `PlanNotice` 237줄, `ReserveMenu` 283줄, `ReservationCards` 398줄, `ChatSearch` 447줄 '이 방/모든 방'), `ChatSlimBar.tsx`(세로 폰 46px 머리), `ChatSide.tsx`(방 목록 세로·묶음 제목 `GROUP_LABEL` 13줄), `ChatRoomRail.tsx`(56px 띠), `RoomListColumn.tsx`(목록/띠 전환·고정 `office:chatRoomList`), `GroupRoomAbout.tsx`(ⓘ 안 소속 목록·지우기, `window.confirm`/`window.alert` 15·19줄), `ChatGroupDialog.tsx`, `chatRoomHooks.ts`(`useRoomEntries`·`useRoomPeople`), `usePendingSends.ts`(폰·원격 '보내는 중'), `QuestionBox.tsx`, `useDecide.ts`, `ProgressLine.tsx`, `AutoApprove.tsx`(`AlwaysApproveButton`), `FirstHint.tsx`
  - 공통: `renderer/components/attachments.tsx`(20MB 넘으면 조용히 뺌 23줄), `components/slash-menu`, `components/mention-text`, `components/stick-to-bottom`(`JumpToBottom`), `components/pop-menu`
  - 스토어: `renderer/store.ts`(`chatRoom`, `chatSeen`·`markChatSeen` 99·225줄, `chatFocus`, `chatReply`, `chatDraft`, `chatSearchRequest`, `isChatGroupDialogOpen`, `openPlanInInbox` 241줄, `isLoaded` 49줄)
  - shared: `shared/chatRooms.ts`(`findRoom`·`ChatRoomInfo` 89줄·`chatResponder` 36줄·`normalizeChatGroup` 146줄·`cardRoom` 226줄), `shared/chatUnread.ts`, `shared/chatRoomLayout.ts`, `shared/mention.ts`, `shared/progressView.ts`, `shared/pendingSend.ts`
  - main/IPC: `main/officeHandlers.ts` 180~185·216~217줄(`reactChat`·`searchChat`·`saveChatReservation`·`chatReservationAction`·`createChatGroup`·`deleteChatGroup`), `main/office.ts` 3368~3386줄(단체방), 5600~5660줄(반응·찾기·예약), 203줄 `CHAT_HISTORY = 300`, `main/db.ts` 918줄 `searchChat`; 타입 `shared/types.ts` `ChatMessage` 787줄, `ChatGroup` 283줄, Office 인터페이스 1472~1484줄(`chatHistory`·`sendChat`·`searchChat`·`chatAround`), `reviewPlan` 1407줄, `answerQuestion` 1409줄
- **바뀌는 점:** (시안 `report/a/chat.js`)
  - 공통 배치
    - 폰(<768): 방 하나가 화면 전체. 위 막대 = 뒤로 '대화'(→방 목록 화면) + 방 이름(긴 이름 2줄) + 🔍 하나. 그 아래 구성원 한 줄(`리더 백서버 · 채컬러 · 표테스트 · 대표`) + 진행 요약 줄(`chat-sum`). 지금 `ChatSlimBar`의 방 이름 ▾(방 목록·회의실 드롭다운)·일하는 얼굴·종·ⓘ·✨ 는 없어짐 → 방 목록은 '뒤로', 회의는 더보기 '회의', 비서는 더보기 '비서'.
    - 768+: 방 목록 240 고정 + 방. 지금의 1024 이하 56px 띠 접기(`ChatRoomRail`)·목록 접기/고정(`RoomListColumn`)은 없앰(dir §6 129행 '겹치지 않는다'). 방 머리 `chat-rh` = 방 아이콘 + 이름 + 구성원 줄 + `방에서 검색` 입력칸(1024+만, 768~1023은 숨김 — 이 폭의 찾기 입구는 확인 필요) + `⋯ 방 설정`.
    - 1400+: 3칸 — 오른쪽 280 '이 방의 업무'(하위 업무별 점·이름·담당·상태, `대화 속 종합 보고로 이동 ›`, `하위 업무 모두 보기 n개 ›`, `결재함에서 모아 보기 ›`). 이때 진행 요약 줄은 숨김. 지금 PC 1400+ 본문 max-w-3xl 가운데 정렬(ChatPage.tsx 467줄)·768 split의 왼쪽 `ChatSide`(지금 하는 일)는 없어짐.
    - 흰 바탕 대화 화면(`.room`): 남의 말풍선 연회색, 내 말풍선 연파랑(지금은 내 말풍선 `bg-primary` 꽉 찬 파랑, 639줄), 폰 말풍선 최대 85%·글자 16/24, 리더 말에 `리더` 배지.
    - 방 목록 줄: 얼굴 2개 + 방 이름 + 마지막 대화 미리보기 2줄 + 안 읽음 수 배지. 노란 점(결재 기다림)은 글 미리보기(`…허용을 기다려요`)로 대신. 목록 머리 `방 목록 n` + `＋ 새 방`(→ dlg-team · room-new), 그 아래 설명 "여러 직원이 함께 있는 방이에요. 팀·프로젝트마다 저절로 생기고, 직접 만들 수도 있어요."
    - 입력 줄(`R.roomInput`): 왼쪽 `＋`(더 하기) / 입력칸 안 오른쪽 `전달 방식 고르기`(지금 전달 / 끝나면 전달) / 보내기 원. 아래 키 안내 "Enter 보내기 · ⌘+Enter 줄바꿈 (윈도우는 Ctrl)" / 폰 "줄바꿈은 Enter, 보내기는 버튼". 지금은 일하는 직원이 받을 때만 '끝나면 보내기 · ⚡지금 끼어들기' 두 버튼으로 바뀜(1030~1038줄) → 보내기 전에 고르는 메뉴로.
  - `empty`: 날짜 구분선 `오늘 12월 3일` + 시스템 줄 `대표가 방을 만들었어요 · 리더 ○ · 구성원 n명` + 리더 얼굴 48 + 제목 "이 방에 지시를 적어 주세요" + 설명(리더가 기획안 → 승인 → 구성원) + 예시 칩 2개. 요약 줄 "아직 업무가 없어요 · 지시를 보내 주세요". 오른쪽 칸 "지시를 보내면 리더가 나눈 하위 업무가 여기에 생겨요." (지금은 빈 방 문구 없음)
  - `loading`: 방 목록 윤곽 3줄, 머리 윤곽, `대화를 불러오는 중…`, 말풍선 윤곽 4개, 입력칸 비활성 "불러오는 중…". 지금은 빈 칸(`store.isLoaded` 쓰면 됨).
  - `progress`: 요약 줄 `결제 화면 개선 · 2명 진행 중 · 승인 기다림 없음`(흰색 calm). 처리한 기획안 카드는 `✓ 대표 승인 · 09:03` + `내용 펼치기 ▾` 한 줄로 접힘. 진행 줄 `▶ 진행 중 · 채컬러 · 시안 25분째 · 최근 09:30`, `표테스트가 쓰는 중…`. 전달 방식 기본값 '끝나면 전달' + 키 안내.
  - `plus-menu`: `＋` 누르면 메뉴(PC 팝오버 340 / 폰 아래 시트+손잡이) "파일 붙이기 / 매뉴얼대로 시키기 / ─ / 고급: 명령어 목록 ▾"(펼치면 `/compact` 등 명령 + 설명), 맨 아래 "명령어를 몰라도 말로 시키면 돼요". 시트가 열리면 대화 목록 흐리게·입력 줄 inert. 지금은 PC에 📎·▾예약·'📘 매뉴얼'·'/ 명령' 버튼이 따로 있고 ＋ 메뉴는 split·slim에서만(990~1072줄) → PC도 ＋ 하나로. '예약'은 시안 메뉴에 없음(아래 488줄 항목).
  - `waiting`: 요약 줄 노랑 `결제 화면 개선 · 승인 1건 기다림`. 권한 카드 = 아이콘 + 제목 `검수 도구 설치 요청` + `⏳ 허용 대기 · 12분` + 설명 + 영향 칩(`폴더에 도구 1개 추가(약 12MB)`, `돈·외부 전송 없음`, `사무실 맥북`) + `이번만 허용`(파랑) / `반려`. 지금의 '앞으로 자동 승인'(`AlwaysApproveButton`, 727줄)은 단체방에서 빠지고 결재함·빠른 대화의 접힌 '고급'으로. 오른쪽 칸 `⏳ 검수 · 설치 허용 기다림`.
  - `done`: 허용 카드 `✓ 대표 허용(이번만) · 09:16` 한 줄. 구성원 완료 말풍선 + 첨부 칩. 리더 `종합 보고` 카드(요약 목록 + `결과 이미지 2장 보기 ›`) + `확인했어요`(파랑) / `수정 요청`. 지금 보고 빠른 버튼 '👍 좋아요 / 🔁 다시 해 줘 / 🔍 더 자세히 / 📋 카드 열기'(ChatExtras 198~210줄) → 이름 바꿈, 나머지 둘은 아래 다음 차례. 오른쪽 칸 `대화 속 종합 보고로 이동 ›`.
  - `error`: 멈춘 카드 `검수가 멈췄어요` + 빨간 줄 `! 사무실 맥북 연결 끊김 · 09:20 · 연결되면 이어서 해요`. 내 말풍선 아래 실패 상자 "! 보내지 못했어요 / 연결이 끊겨 전달되지 않았어요. 적은 글은 그대로 있어요. 첨부 server-config.zip (24MB)은 20MB를 넘어 빠졌어요." + `다시 보내기` / `첨부 빼고 보내기`. 입력 줄 위 띠 `! 사무실 맥북 연결 끊김 · 3분째` + `다시 연결`. 방 목록 미리보기 `! 보내지 못한 메시지 1개 · 검수 멈춤`. 지금은 PC 보내기 실패가 토스트(`common.sendFailedKept`, 829줄), 20MB 초과는 안내 없음(attachments.tsx 23줄).
  - `long`: 방 이름·요약 줄 2줄 말줄임, 내 긴 글 3줄 접고 `더 보기 (전체 9줄)`(지금 12줄 `max-h-[12lh]`, 680줄 → 3줄로), 기획안 카드를 방 안에서 `승인 / 수정 요청` + `자세히` + `기획안 전체 보기 ›`. 지금 `PlanNotice`는 '결재함에서 보기'로 보냄(255줄).
  - `many`: 목록 `방 이름·직원 찾기` 칸 + `모두 보기 46개 ›`, 안 읽음 99. 구성원 `… 외 5명 · 대표`. 맨 위 `이전 대화 더 보기 (1,240개)`. 떠 있는 `새 메시지 23 · 맨 아래로`(목록 아래 가운데, 줄 차지 안 함 — 지금 `JumpToBottom`을 하나로). 읽던 자리에서 열 때 맨 위 메시지 시작점 맞춤. 오른쪽 칸 `12개 중 8개`, 하위 업무 8줄.
- **필요한 백엔드 변경:**
  - 대부분 화면만: 방 꼬리표·묶음 구분은 `ChatRoomInfo.kind`·`RoomEntry.group`(chatRoomHooks.ts 54~92줄)로 이미 렌더러에 있음. '모든 방' 찾기는 `searchChat(q, undefined)`(types.ts 1479~1480줄, ChatExtras 461줄)로 이미 있음. 방 안 기획안 승인/수정 요청은 `reviewPlan(taskId, isApproved, feedback)`(types.ts 1407줄)로 가능. 보고 '확인했어요'·'수정 요청'·'더 자세히'는 `reactChat`·`setChatReply(redo)`·`sendChat`(ChatExtras 200~206줄) 그대로. 질문 '넘기기'는 `QuestionBox` 안에 이미 있음(96줄). 예약은 `saveChatReservation`·`chatReservationAction` 그대로.
  - '이 방의 업무' 오른쪽 칸·진행 요약 줄: 새 IPC 없이 렌더러 계산 가능 — `cardRoom`(shared/chatRooms.ts 226줄)으로 방의 기획 카드를 찾고 `plan.childIds`(types.ts 633줄)·하위 카드 `work.state`(types.ts 589줄 `WorkState`)·담당으로 줄을 만듦. 다만 '방의 지금 업무'를 고르는 규칙(가장 최근 기획 카드? 진행 중인 것 전부?)은 정해야 함 — shared에 순수 함수 하나 추가 추천(테스트 쉽게).
  - **새로 필요 — 이전 대화 더 보기:** main은 대화를 300개까지만 내려줌(`main/office.ts` 203줄 `CHAT_HISTORY = 300`), 지금 있는 건 `chatHistory()`·`chatAround(messageId)`(types.ts 1472·1482줄)뿐. 방별로 앞선 글을 불러오는 IPC(예: `chatBefore(room, beforeId, limit)`)와 방별 글 수(`(1,240개)` 표시) 필요. `main/db.ts`에 방별 쿼리 + `remote/v2.ts` 허용 목록 추가.
  - **확인 필요 — 연결 끊김 띠·기기 이름:** `Staff`에 '어느 PC에서 일하는지' 필드는 없음(types.ts Staff 174~240줄 확인). `사무실 맥북 연결 끊김 · 3분째`는 여러 PC 연결(features/workspace) 상태에서 오는지, 직원 `netWait`(types.ts 26줄)에서 오는지 확인 필요. 멈춘 카드의 원인 문구도 같은 확인.
  - **확인 필요 — 영향 칩(돈·외부 전송·기기):** `Approval`에는 `effectI18n`·`effectGuess`(types.ts 88~91줄)만 있고 '돈 드는지/밖으로 보내는지'를 나눈 필드는 없음. 결재함(inbox)과 같은 결정에 따름.
  - 단체방 리더(`리더` 배지, 지시 받는 사람): 팀·프로젝트 방은 `leadId` 있음, 단체방(`kind: 'group'`)은 `leadId: null`(chatRooms.ts 92줄) → room-new의 '주 팀 리더' 결정과 함께(아래 dlg-team 참고).
- **'다음 차례' 해당 항목:** (모두 지금 앱에는 있고 시안에 안 그려진 것 — 지울지 새 틀에 옮길지 정해 옮김)
  - 455 방 꼬리표(팀/프로젝트/단체방) — 지금 ChatPage.tsx 139줄
  - 456 ⓘ 방 설명 팝업 — 지금 141~149줄 → `⋯ 방 설정` 안으로
  - 458 찾기 범위 "이 방 / 모든 방" — ChatExtras 486~496줄
  - 459 찾기 결과 없음 "찾은 말이 없어요" — ChatExtras 499줄
  - 460 🗑 이 단체방 지우기 + 확인 창 "대화 기록은 남아요" — GroupRoomAbout.tsx(지금 `window.confirm`) → 앱 확인 창으로
  - 461 단체방 지우기 실패 알림 — 지금 `window.alert` → 토스트/상자로
  - 470 묶음 구분(전체 방 / 팀 / 프로젝트 / 단체방) — ChatSide `GROUP_LABEL`
  - 479 방 목록 접기 / 펼치기 / 고정 — 시안은 늘 펼침 → 뺄지 결정(추천: 뺌, 근거 dir §6 129행)
  - 488 ▾ 예약 보내기(지금·오늘 18시·내일 9시·월 9시·직접·반복) — 시안 ＋ 메뉴·전달 방식에 자리 없음 → 자리 결정 필요(추천: '전달 방식' 메뉴에 '예약…' 추가)
  - 489 예약 카드(지금 보내기·멈추기·고치기·취소)
  - 490 놓친 예약 "⚠ 놓친 예약…" + 지금 보내기/건너뛰기
  - 491 대기 메시지 카드(지금 보내기/취소, 3건 넘으면 접힘) — `RoomWaiting`
  - 492 답장 줄 / 인용("답장 취소") — `ReplyBar`·`ReplyQuote`
  - 493 보내기 전 첨부 미리보기 — `DraftAttachments`
  - 494 받는 사람 줄 — `Recipients`
  - 495 @ 자동완성(전체/팀/프로젝트/직원, 묶음마다 6개)
  - 496 "📘 매뉴얼" 버튼 — 시안 ＋ 메뉴 '매뉴얼대로 시키기'로 들어감
  - 498 입력창 max-h-32까지 늘어남 — 시안은 한 줄만 그림
  - 509 폰·원격 "보내는 중…" — `PendingBubble`
  - 512 "여기부터 새 메시지 {count}개" 구분선 — 479~481줄
  - 514 복사 → "복사했어요" 1.2초 — `BubbleMenu`(마우스 올림 메뉴라 폰·터치 자리 결정 필요)
  - 527 질문 "넘기기 (알아서 판단)" — 방 안 질문 카드 자체가 시안에 없음(`QuestionBox`)
  - 531 기획안 카드 상태 "고쳐 달라고 함 / 새 기획안으로 바뀜 / 닫힘" — `PlanNotice` 240줄 status
  - 534 보고 "🔍 더 자세히"
  - 535 보고 "📋 카드 열기" — 누르면 어디로 가는지 결정(추천: 업무 카드 창 dlg-work · card)
  - 536 좋아요 뒤 "👍 확인했어요 · {time}" — 종합 보고 카드 접힌 한 줄로
  - 그 밖(다음 차례 표시 없음, 같이 볼 것): 457 768~1023 폭 찾기 입구 없음, 530 반려·답함·넘김·철회·대체 결과 한 줄(`RESULT_LABEL` 55줄)
- **크기:** 큼. 추천 순서 ① 3칸 틀·방 목록(묶음 제목·꼬리표 포함, 접기/띠 제거)·폰 방 목록↔방 화면 ② 말풍선 모양·흰 바탕·리더 배지·접힘 3줄 ③ 입력 줄(＋ 메뉴·전달 방식·키 안내, 기존 @·/·답장·첨부 미리보기·받는 사람 줄·예약을 새 자리로 이식) ④ 방 안 카드(권한 카드 영향·처리 뒤 한 줄 접기, 기획안 방 안 승인, 종합 보고 카드) ⑤ 진행 요약 줄 + '이 방의 업무'(shared 계산 함수) ⑥ 빈·불러오는 중·오류 상자(20MB 안내·첨부 빼고 보내기) ⑦ ⋯ 방 설정(ⓘ 내용·지우기 확인 창) ⑧ 이전 대화 더 보기(새 IPC) ⑨ 연결 끊김 띠(확인 뒤).

---

### quickchat — 빠른 대화

- **앱 파일:**
  - 화면: 지금은 따로 된 페이지가 없음. 단체방 안의 방 하나로 그림 — `ChatPage.tsx` 83~110줄(`useQuickRoomStaff`면 `QuickChatPage`), 부품은 `QuickChat.tsx`(`useQuickChats` 57줄, `QuickRoomSection` 83줄 = 방 목록 안 '빠른 대화' 묶음·최근 3개·휴지통, `QuickApprovalToggle` 168줄, `QuickStartDialog` 201줄, `QuickModelSelect` 316줄, `QuickChatHead` 340줄, `QuickComposer` 375줄, `QuickEmpty` 423줄), `QuickManageDialog.tsx`, `ChatSide.tsx`(10줄 `QuickRoomSection` 끼움), `ProviderCards.tsx`(`useProviders`), `modelOptions.ts`
  - 스토어: `renderer/store.ts` `View`(14줄, 'quickchat' 없음), `chatRoom`, `isQuickStartOpen`/`setQuickStartOpen`, `settings.quickApproval`
  - shared: `shared/quickChat.ts`(`quickRoomId`·`quickStaffIdOf`·`sortQuickChats`·`countsAsStaff`·`quickTitleFrom`)
  - main/IPC: `main/officeHandlers.ts` 93~96줄, `main/office.ts` 1100~1197줄(`startQuickChat`·`sendQuickChat`·`closeQuickChat`·`deleteQuickChat`·`quickChatStats`), `main/db.ts` 288줄 `quickUsageTotal`, `main/remoteGuard.ts` 21~23줄(원격은 폴더·승인 고정), `main/remote/v2.ts` 102~105줄; 타입 `shared/types.ts` `QuickChatInput` 890줄, `QuickChatStats` 898줄, `Staff.isQuick/quickClosedAt/quickTitle` 232~237줄
- **바뀌는 점:** (시안 `report/a/quickchat.js`, fill-spec §3 #2 '빠른 대화 = 임시 직원과 1:1'로 시안이 이미 맞춰져 있음 — v1-diff 443줄 '엇갈림'은 해결됨)
  - 공통 배치: '대화' 메뉴 안 두 번째 탭(자기 페이지). 머리 제목 "빠른 대화" + 설명 "임시 직원과 1:1로 가볍게 묻기" + `단체방`(보조) / `＋ 새 빠른 대화`(주). 폰 위 막대 `＋`. 배치는 폰 목록 1칸(대화는 뒤로='빠른 대화' 전체 화면) / 태블릿 목록 42% + 대화 / PC 목록 320 + 대화 / 넓은 PC + 오른쪽 240 '빠른 대화는'(설명 3줄)·'이 대화'(메시지 수·첨부·AI 사용량 + `업무로 만들기 ›`). 지금은 방 목록 안 묶음(최근 3개, PC만 — `IS_REMOTE_SCREEN`이면 숨김 96줄).
  - 목록: 탭 `열린 대화 n` / `닫힌 대화 n`, 묶음 `답을 기다려요` / `최근`, 줄 = sparkle 아이콘 + 제목 + `Claude · 파일 읽기 허락 · 6분` + 상태 배지(`⏳ 답을 기다려요`·`▶ 쓰는 중`·`✓ 답변 받음`·`– 닫힘`). 줄의 마우스 올림 🗑 없앰(관리 창으로).
  - 대화 머리: sparkle 32 + `{제목} · 빠른 대화 · Claude` + `임시 직원과 1:1 · 열린 대화` + `업무로 만들기`(보조) + ✕ `대화 닫기`. 지금 머리의 '끝내기'·🗑·상태·폴더·'파일 고칠 때: …' 줄(340~372줄)은 없어짐. 입력창의 모델 칩(`QuickModelSelect`) 없어짐(시작 창 '자세히'로). 입력창에 `＋`(첨부) 생김 — 지금 빠른 대화는 첨부 없음(383줄 `attachments: []`). 전달 방식 메뉴 없음(`mode: false`).
  - `empty`: 왼쪽 빈 상자 sparkle 48 + "무엇이든 물어보세요" + "임시 직원과 1:1로 짧게 묻고 답을 받아요. 업무 보드에 카드가 생기지 않아요." + `＋ 새 빠른 대화`. 오른쪽 "어떤 AI와 이야기할까요?" + Claude/GPT 칩 + 예시 칩 3개 + 입력칸(창 없이 바로 시작). 지금 `QuickEmpty` 한 줄 문구.
  - `loading`: `임시 직원과 대화를 여는 중… AI 계정을 확인하고 있어요` + 말풍선 윤곽 + 입력 비활성 "대화가 열리면 보낼 수 있어요".
  - `progress`: 답 말풍선 아래 `▶ 쓰는 중 · GPT · 40초째` + `멈추기`(새로 생김). 지금 흐르는 글 상자(`ProgressLine` writing).
  - `waiting`: 허락 카드 = `⏳ 승인 대기` + `6분 기다림 · 사무실 맥북` + 쉬운 제목 `파일 읽기 · 결제 테스트 설정 파일` + 경로 작게 + 영향 칩(`읽기만 해요 · 파일은 그대로`, `돈·외부 전송 없음`) + `승인`/`반려` + 접힌 '고급 › 앞으로 자동 승인'(`R.autoRule`). 폰은 아래 고정 `반려`/`승인`(actbar).
  - `done`: `✓ 답변 받음 · 13:40`, `– 닫힘 · 메시지를 보내면 이어서 열어요`, 아래 `지식으로 남기기`/`업무로 만들기`, 토스트 "대화를 닫았어요 · 닫힌 대화에 보관" + `결과 보기`. 닫힌 대화 탭으로 이동.
  - `error`: 실패 상자 "! 빠른 대화를 시작하지 못했어요 / GPT 계정에 로그인이 필요해요. 적은 질문 “…”은 그대로 남아 있어요." + `다시 시도` / `AI 계정 연결`, '다른 AI로 물어보기' 칩, 오류 토스트(닫을 때까지). 지금 토스트 "시작하지 못했어요. 다시 시도해 주세요."(QuickChat.tsx 228줄)만.
  - `long`: 목록 제목 2줄, 질문·답 3줄 접기 + `더 보기 (전체 8줄)`, 안내 "답이 길어요 · 원문 복사 · 업무로 만들면 보고·결과물에 남아요", 오른쪽 '글자 2,400자 · AI 사용량 보통'.
  - `many`: 머리 설명 `열린 대화 12 · 닫힌 대화 48`, 목록 위 `질문 찾기` + `AI: 전체` 필터 칩, `답을 기다려요 3`, `모두 보기 (60) ›`(→ quick-manage), 오른쪽 "오래 쓰지 않은 대화 31개는 7일 뒤 자동으로 닫혀요."
- **필요한 백엔드 변경:**
  - '임시 직원 1:1'(dev-reference §5 추천안)은 지금 구조와 맞음: 임시 직원 = `Staff.isQuick`, 방 = `quickRoomId`, 사람 수·책상·수당 제외(`countsAsStaff`). 새 페이지는 화면만 — `store.ts` `View`에 'quickchat'를 더하거나 대화 탭 안 하위 탭으로(렌더러). 원격(폰)도 `startQuickChat`은 이미 허용(remoteGuard 21~23줄, v2.ts 102줄) → `IS_REMOTE_SCREEN` 숨김만 풀면 됨.
  - 상태 배지(`⏳ 답을 기다려요`/`▶ 쓰는 중`/`✓ 답변 받음`/`– 닫힘`)·열린/닫힌 탭: `Staff.status`·`approvals`·`quickClosedAt`로 렌더러 계산 가능. '답변 받음'은 마지막 글이 임시 직원이고 쉬는 중인 경우로 계산(규칙 정하기).
  - 첨부: 빠른 대화 보내기는 `sendQuickChat(s, text, attachments, …)`(office.ts 1125줄)로 이미 첨부를 받음 → 화면만.
  - `멈추기`: `interrupt(staffId)`(types.ts 1291줄) 있음 → 화면만.
  - `업무로 만들기`: `createTask({ title, detail, teamId, … })`(types.ts 1385줄)로 화면에서 대화 내용을 넣어 만들 수 있음. 다만 대화 기록을 카드에 잇는 필드(어느 빠른 대화에서 왔는지)는 없음 — 필요하면 `Task.fromChat`(types.ts 573줄)을 빠른 대화 방으로 채우는 main 쪽 입구 필요(추천안 대표 미확인, fill-spec §7 7번).
  - `지식으로 남기기`: `saveKnowledge(input)`(types.ts 1423줄) 있음 → 화면만(창은 dlg-knowhow · knowledge-edit 재사용).
  - **새로 필요 — 7일 뒤 자동 닫힘**(many 오른쪽 안내): 지금 main에 없음(v1-diff 626줄 '추정'). 넣으려면 main 타이머/시작 시 검사 + 설정값. 넣지 않으면 문구 삭제 — 결정 필요.
  - **새로 필요(선택) — '이 대화' 칸의 AI 사용량·글자 수:** 대화별 사용량은 `Staff.costUsd/tokensIn/tokensOut`(types.ts 206~208줄)이 있으나 오늘치인지 누적인지 확인 필요. 관리 창 `quickChatStats`는 합계·파일 크기만(office.ts 1193줄).
- **'다음 차례' 해당 항목:**
  - 621 오류 토스트 "지우지 못했어요." — 지금 `quick.deleteFailed`(QuickChat.tsx 76줄, QuickManageDialog 49줄). 시안 삭제는 quick-manage에서만 → 그 창 실패 문구로
  - 622 보내기 실패 토스트(단체방과 같음) — 지금 `common.sendFailedKept`(QuickChat.tsx 386줄) → chat · error와 같은 '보내지 못했어요 · 다시 보내기' 상자로
  - 그 밖(다음 차례 표시 없는 '사라짐(b)', 같이 결정): 608 머리 "임시 직원 · {engine}" — 시안 머리에 `· 빠른 대화 · Claude`로 들어가 해결됨, 611 머리 아래 상태·폴더·파일 고칠 때 줄(시안에 없음 — 오른쪽 '이 대화' 칸 또는 ⋯로 결정), 616 빠른 대화 '끝나면 보내기 / 지금 끼어들기'(시안 `mode:false` — 일하는 중 보내면 어떻게 할지 결정, 추천: 기본 '끝나면 전달')
- **크기:** 보통~큼. 추천 순서 ① 새 페이지 틀(대화 메뉴 탭, 목록 탭·묶음, 폰 목록↔대화) — `QuickRoomSection`을 방 목록에서 빼고 이 페이지로 ② 대화 머리(✕ 닫기·업무로 만들기)·입력 줄(＋ 첨부·키 안내, 모델 칩 제거) ③ 허락 카드(영향·고급 자동 승인)·진행 줄 멈추기 ④ 빈 화면(바로 시작 칩)·불러오는 중·오류 상자 ⑤ 닫힘·지식/업무로 만들기·토스트 ⑥ 넓은 PC 오른쪽 칸 ⑦ 많음(찾기·AI 필터) ⑧ 자동 닫힘(결정 뒤).

---

### dlg-team (일부) — 단체방 만들기·빠른 대화 창

#### room-new — 단체방 만들기

- **앱 파일:** `app/src/renderer/features/ChatGroupDialog.tsx`(`GroupForm` 30줄), 색 고르기 `OrgCreateDialog.tsx`(`ColorChoice`), 스토어 `isChatGroupDialogOpen`/`setChatGroupDialogOpen`, `openChatRoom`; shared `shared/chatRooms.ts`(`normalizeChatGroup` 146~152줄 — 둘 미만이면 null, `groupRoomMembers`, `GROUP_NAME_MAX` 155줄); main `main/office.ts` 3368~3380줄 `createChatGroup`(둘 미만이면 throw `chat.group.needTwo`), 타입 `ChatGroup`(types.ts 283~289줄: id·name·color·teamIds·labIds — 리더·주 팀 없음)
- **바뀌는 점:** (시안 `report/a/dlg-team.js` 182~198줄)
  - 제목 `＋ 새 단체방`, 설명 "한 팀이 리더와 함께 이야기하는 방이에요. 대표님이 말하면 리더가 기획하고 구성원에게 나눠요." (지금 "여러 팀·프로젝트 단체방 만들기")
  - `어느 팀의 방인가요?` 한 팀 고르기(라디오, 2단): 줄마다 `리더 백서버 · 구성원 1명`, 리더 없는 팀은 `리더를 정하면 고를 수 있어요`(노랑)로 막힘. 지금은 팀/프로젝트 체크 둘 이상.
  - `방에 들어올 사람` 미리보기(얼굴 + 이름 + 직무 + `★ 리더` 배지) — 새로 생김.
  - `방 이름` + 도움말 "비우면 팀 이름으로 지어요."
  - 접힌 `추가 선택 › 다른 팀 부르기 · 방 색`: 다른 팀·프로젝트 체크("부른 팀도 일은 개발팀 리더가 나눠요"), 방 색 5개. 지금은 색이 기본 화면.
  - 요약 `✓ 개발팀` + "참여 2명 · 리더 백서버 · 만들면 바로 그 방으로 가요", "방이 생겨도 직원마다 결재 규칙은 그대로예요.", `취소` / `만들기`.
  - 지금 "방이 있는 팀·프로젝트가 둘 이상 있어야…"(notEnough) 안내 → 팀 줄 옆 막힌 이유로.
- **필요한 백엔드 변경:** **있음(결정 필요).**
  - 시안은 '한 팀 + 그 리더'가 기본인데 지금 main은 둘 이상만 만들 수 있고(`normalizeChatGroup` 149줄, `createChatGroup` 3370줄), 한 팀만의 방은 이미 '팀 방'으로 저절로 있음(`roomTeams`, chatRooms.ts 15줄). fill-spec §3 #3은 "단체방 = 여러 직원이 함께 있는 방, 팀·프로젝트마다 저절로 생기고 직접 만들 수도 있음"으로 정함.
  - 선택지 A(화면만): 한 팀만 고르고 아무도 부르지 않으면 새로 만들지 않고 그 팀 방으로 보냄('이미 있는 방' 안내). 다른 팀을 부를 때만 `createChatGroup`.
  - 선택지 B(백엔드): `ChatGroup`에 주 팀(`leadTeamId` 또는 `leadId`) 필드 추가 → `db.saveChatGroup` 저장 칼럼, `normalizeChatGroup` 1개 허용, `findRoom`의 group `leadId`(지금 null, chatRooms.ts 92줄)를 주 팀 리더로, 멘션 없는 글 받는 사람(`chatResponder`, `sendChat`)을 그 리더로 — "부른 팀도 일은 개발팀 리더가 나눠요" 문구가 이 동작을 요구함.
  - 추천: B의 '주 팀 리더' 필드는 필요(시안 문구·chat의 `리더` 배지), 한 팀만 고른 경우는 A로 처리. 대표 미확인.
  - 리더 없는 팀 막기·참여 인원 계산은 화면만(`Team.leadId`, `groupRoomMembers`).
- **'다음 차례' 해당 항목:**
  - 581 만드는 중 버튼만 비활성(문구 없음) — 지금 `isSaving`(ChatGroupDialog 47·106줄) → 공통 '처리 중…'
  - 582 만들기 실패 안내 — 지금 `handleCreate`에 catch 없음(48~56줄) → 창 안 실패 상자 + 다시 시도
  - 584 단체방 ⓘ "함께 있는 팀·프로젝트" 목록 — `GroupRoomAbout`(26줄) → chat `⋯ 방 설정` 안으로(chat 456·460과 같이)
- **크기:** 보통(결정 B를 고르면 큼 쪽). 순서: 결정 → (B면 타입·db·shared·main 먼저) → 창 화면 → 실패·처리 중 문구.

#### quick-start — 빠른 대화 시작(로그인 필요)

- **앱 파일:** `QuickChat.tsx` `QuickStartDialog`(201~313줄), `ProviderCards.tsx` `useProviders`, 스토어 `isQuickStartOpen`; main `main/setup.ts` 42줄 `providerStatus`, `main/officeHandlers.ts` 25·201줄(`providerStatus`·`openClaudeLogin`·`openCodexLogin`), types.ts 1355·1357줄
- **바뀌는 점:** (dlg-team.js 201~214줄)
  - 제목 `＋ 새 빠른 대화`, 설명 "임시 직원과 1:1로 가볍게 물어봐요. 파일도 읽고 고칠 수 있어요."
  - `누구와 이야기할까요?` 세로 라디오: 고른 GPT가 로그인 안 됐으면 줄에 `! 로그인 필요` 배지 + 바로 밑 고치기 상자 "! GPT에 로그인해야 시작할 수 있어요 / ‘로그인 방법 보기’를 따라 로그인한 뒤 아래 ‘다시 확인’을 눌러 주세요. 지금 바로 이야기하려면 Claude를 고르세요." + `로그인 방법 보기` / `Claude로 바꾸기`. Claude 줄 `✓ 로그인됨`. 지금은 준비 안 된 카드가 비활성(disabled, 244줄)이고, 고른 쪽이 안 되면 다른 쪽으로 저절로 바뀜(215줄) → 고를 수 있게 하고 고치는 방법을 보여 줌.
  - `무엇을 물어볼까요? (선택)` 입력칸 — 새로 생김.
  - 접힌 `자세히 › 폴더 없이 대화만 · 파일 고칠 땐 매번 묻기`: 작업 폴더 `폴더 고르기`, 파일 고칠 때 `매번 묻기 / 자동 승인` + 설명. 지금은 기본 화면(276~303줄). '비우기' 버튼은 시안에 없음.
  - 아래 "로그인되면 아래 버튼이 ‘대화 시작’으로 바뀌어요." + `취소` / 주 버튼 `다시 확인`(로그인 필요일 때). 지금은 '대화 시작' 하나(비활성).
- **필요한 백엔드 변경:**
  - 로그인 판단: `providerStatus()`의 `status[p].state === 'ready'`(QuickChat.tsx 212줄) 그대로 — 화면만. `다시 확인`은 `useProviders` 다시 부르기. `로그인 방법 보기`는 `openClaudeLogin`/`openCodexLogin` 있음(터미널을 여는지 안내 화면인지 확인 필요 — copy.md는 '터미널' 낱말을 빼라고 함).
  - **새로 필요 — 첫 질문:** `QuickChatInput`(types.ts 890~895줄)에 첫 글 필드 없음. 화면에서 `startQuickChat` 뒤 `sendChat(text, [], quickRoomId(id), 'wait')`로 이어 보내면 화면만으로 가능(추천). main에 넣으려면 `QuickChatInput.firstMessage?`.
- **'다음 차례' 해당 항목:** 없음(시작 창 오류 토스트 620줄은 '개선'으로 quickchat · error에서 처리).
- **크기:** 작음~보통. quick-detail과 한 부품으로.

#### quick-detail — 빠른 대화 시작(자세히 펼침)

- **앱 파일:** 위와 같음 + `QuickModelSelect`(QuickChat.tsx 316~337줄 — 지금은 대화 입력창 옆), `modelOptions.ts`(`CLAUDE_MODEL_ROWS`)
- **바뀌는 점:** (dlg-team.js 217~228줄, fill-spec §2 #3) '자세히'를 펼치면 맨 위 `쓸 AI 종류` 선택칸 `기본 (추천)` + "잘 모르겠으면 기본으로 두세요", 그 아래 작업 폴더·파일 고칠 때. 접힌 줄 요약 `기본 AI · 폴더 없이 대화만 · 파일 고칠 땐 매번 묻기`. GPT 줄은 `○ 로그인 전`(neutral). 주 버튼 `대화 시작`. 대화 입력창의 모델 칩은 없앰.
- **필요한 백엔드 변경:** `startQuickChat`이 모델을 `'default'`로 고정(office.ts 1110줄), `QuickChatInput`에 `model` 없음. 화면에서 시작 직후 `updateStaff(id, { model })`(지금 `QuickModelSelect`가 쓰는 길, 325줄)로 바꾸면 화면만으로 가능. 깔끔하게 하려면 `QuickChatInput.model?: ModelChoice` 추가 + `remoteGuard` 검사(작음). 추천: 타입에 `model?` 추가.
- **'다음 차례' 해당 항목:** 없음(602 모델 칩은 fill-spec §2 #3 '위치만 바뀜'으로 이번 칸에서 처리).
- **크기:** 작음.

#### quick-manage — 빠른 대화 관리(많음)

- **앱 파일:** `QuickManageDialog.tsx`(19~128줄), `QuickChat.tsx` `engineName`·`quickTitleOf`·`useQuickChats`, `status.ts` `formatCost`·`formatTokens`; main `quickChatStats`(office.ts 1193~1197줄), `deleteQuickChat`(1172~1190줄)
- **바뀌는 점:** (dlg-team.js 231~239줄)
  - 제목 `빠른 대화 관리`, 설명 `빠른 대화 42개 · 진행 중 2 · 닫힘 40`(지금은 개수·용량 요약, 56줄)
  - 새로 생김: `제목·폴더로 찾기` 입력칸, 필터 칩 `전체 42` / `▶ 진행 중 2` / `○ 닫힘 40` / `Claude 31` / `GPT 11`
  - `3개 고름 · 보기: 전체` + `모두 선택`, 목록 줄마다 체크 + 제목 + `엔진·날짜 · ₩금액 · AI 사용량 적음/보통` + `▶ 진행 중`/`○ 닫힘` 배지. 검색·필터는 높이 고정, 목록만 스크롤 + `모두 보기 42건 (35건 더)`.
  - 아래 왼쪽 `선택 삭제 (3)`(빨강, 휴지통) / 오른쪽 주 버튼 `대화 열기`. 지금의 사용량 합계 칸(59~65줄)은 시안에 없음.
- **필요한 백엔드 변경:**
  - 찾기(제목·폴더)·필터(상태·엔진)·개수: `Staff.quickTitle`·`cwd`·`provider`·`quickClosedAt`로 화면만.
  - **새로 필요 — 대화별 금액·AI 사용량:** `quickChatStats`는 합계(`db.quickUsageTotal`, db.ts 288줄)와 파일 크기만 줌. 대화별 값은 `Staff.costUsd/tokens`(types.ts 206~208줄)가 누적인지 확인 필요 — 누적이 아니면 `QuickChatStats`에 `perChat: Record<id, {costUsd, tokens}>` 추가(db `usage` 표를 staff별 합산, quick=1). '적음/보통' 구간 기준도 정해야 함.
  - 원화 표시(₩): 지금 `formatCost`는 달러 — 환산 규칙 확인 필요(급여 화면과 같은 기준).
- **'다음 차례' 해당 항목:** 621 "지우지 못했어요."(위 quickchat 항목과 같은 줄 — 이 창의 실패 문구로 그림, 지금 49줄 토스트). 지우기 확인은 지금 `window.confirm`(36줄) → 앱 확인 창으로(다음 차례 표시는 없음).
- **크기:** 보통(대화별 사용량 필드 포함).

#### 이 범위의 '다음 차례' 줄 (v1-diff.md)
455, 456, 458, 459, 460, 461, 470, 479, 488, 489, 490, 491, 492, 493, 494, 495, 496, 498, 509, 512, 514, 527, 531, 534, 535, 536 (chat, 26줄) · 581, 582, 584 (room-new, 3줄) · 621, 622 (quickchat, 2줄) — 합계 31줄. 맡은 범위(448~631줄) 안에 다른 '다음 차례' 줄은 없음(`grep -n "다음 차례"` 결과 확인).


---

### staff-panel — 직원 패널(대화·결재)

- **앱 파일:**
  - `app/src/renderer/features/StaffPanel.tsx` (1439줄) — `StaffPanel`(215), `PanelBody`(401~), 탭 목록 `HIRED_TABS/EXTERNAL_TABS/QUICK_TABS`(397~399), 머리·⋯ `PopMenu`(624~), 결재 띠·진행 줄·사용량 줄(741~755), 기록 제목·글자 크기·'대화만 보기'(758~), 빈 기록 예시 칩(791~), 입력줄·＋메뉴·옵션 줄·매뉴얼/명령/내보내기/퇴사(830~990), `Profile`(1025, 소개 탭 — staff-tools 범위), `HeaderPortrait`(1433~, 업무 모드면 얼굴만, 아니면 `LiveMiniView`), `ResizeHandle`(357), `DayDivider`(334), `OlderLogsTop`(346), `WritingRow`(321)
  - 결재 탭: `app/src/renderer/features/ApprovalTab.tsx`(`ApprovalCard`·`ApprovalHistory`·`HistoryRow`), `ApprovalBand.tsx`(대화 탭 위 띠), `QuestionBox.tsx`(질문 선택지·직접 답하기·넘기기·`StopWorkButton`), `ApprovalSummary.tsx`, `WaitReasonLine.tsx`, `useDecide.ts`(+ `secretary/decideOutcome.ts`), `AutoApprove.tsx`의 `AlwaysApproveButton`(283, 지금 결재함만 씀)
  - 진행·도우미: `ProgressLine.tsx`(`ProgressLine`·`WaitingCards`), `app/src/renderer/components/helper-badge.tsx`(`HelpersBar`)
  - 기록: `useStaffRecord.ts`(getRecord·getRecordBefore), `app/src/renderer/components/stick-to-bottom.tsx`, `app/src/shared/recordLogs.ts`(`dayStarts`)
  - 탭 이름: `navGroups.ts` 91~99 (`StaffPanelTab`, `STAFF_PANEL_TAB_LABEL`)
  - 경계(staff-tools 대상, 이번 범위 아님): `ReviewTab.tsx`(바뀐 파일), `EquipmentTab.tsx`(도구), `Profile`·`InstructionsCard`(소개), `StaffExportDialog.tsx`(직원 설정 파일로 저장 = dlg-hire·export)
  - 붙는 곳: `app/src/renderer/App.tsx:192`(PC — main 오른쪽에 전역 `<StaffPanel />`), `app/src/renderer/layout/PhoneShell.tsx:91`
  - 메인/공유: `main/officeHandlers.ts:97`(decide)·`:99`(getRecordBefore)·`:152`(markReportsRead)·`:187`(approvalHistory) → `main/office.ts:1699`(approvalHistory)·`:1704`(decide)·`:1916`(getRecordBefore)·`:4845`(markReportsRead), `main/db.ts:461`(approvalRecordsPage), `shared/approvalHistory.ts`, `shared/types.ts` `Staff`(165~)·`StaffProgress`(151)·`ApprovalRecord`(113)·`ApprovalActor`(110), 원격 `main/remote/v2.ts:106,108,193,226`
- **바뀌는 점:**
  - 공통 틀(모든 상황)
    - 자리: 지금은 앱 전체 오른쪽에 380px(320~960 끌기) 패널이 본문 위·옆에 붙음(App.tsx:192, compact에서 겹침). 시안은 **직원 화면 안**에서 `직원 목록 320 | 패널 | (넓은 PC) 이 직원 · 지금 하는 일 240` 세 칸, 태블릿 `목록 42% + 패널`, 폰 전체 화면(뒤로 = '직원'). `ResizeHandle`·폭 저장(`office:staffPanelWidth`) 삭제. 사무실 지도·단체방 '이 직원 보기'에서 열 때 어디로 갈지(직원 화면으로 이동 후 선택 vs 지금처럼 겹침)는 확인 필요(시안은 직원 화면 그림만 있음).
    - 머리: 미니 뷰(`LiveMiniView`) 빼고 얼굴 48 + 이름 + "직무 · 상태 배지(▶ 일하는 중/⏳ 확인 필요/– 쉬는 중/! 문제 생김)". 작업 폴더 칩(`WorkDirChip`)은 staff-tools 머리로 이동. 오른쪽 버튼 순서 `[일 시키기] [⋯ 더 할 일] [✕ 닫기]`(fill-spec B1①). 폰 위 막대는 `＋(일 시키기)`·`⋯`.
    - 탭: 지금 5개(일/결재/검토/장비/소개, StaffPanel.tsx:397) → PC `대화 · 결재 n · 소개` + 오른쪽 `고급: 도구·바뀐 파일 ▾`(메뉴), 폰은 5칸 한 줄(대화·결재·소개·바뀐 파일·도구, 360폭까지, dev-reference §8 ⑨). 밑줄 탭 → 알약 탭(`R.tabs`). 결재 배지 숫자는 탭 글자 안.
    - 머리·사용량에서 토큰·$ 줄 삭제(StaffPanel.tsx:724~731, 750~755) → 소개 탭 맨 아래로(fill-spec §2 6번, staff-tools 범위).
    - '업무 기록' 제목·글자 크기 −/+ 버튼·'대화만 보기' 체크(758~788) 삭제 → '지시·보고만 보기'는 ⋯ 메뉴로. 글자 크기는 사라짐(시안 없음).
    - 입력줄: `R.roomInput` 대화방 공통 틀(단체방과 같음, 흰 바탕 `.room`). 클립 대신 `＋` 메뉴(파일 붙이기·매뉴얼대로 시키기·고급: 명령어 목록 — chat·plus-menu와 같음). 옵션 줄(자율 진행·빠르게·생각 깊이·기억 길이, 961~966)·📘 매뉴얼·/ 명령·내보내기·퇴사 줄(967~988) 삭제 → 옵션은 staff-tools `work-style`, 퇴사·매뉴얼은 ⋯.
    - 넓은 PC 오른쪽 칸(새): "{이름} · 지금 하는 일"(진행 막대 + 'n/m단계') + "오늘 ✓ 끝낸 일 n건 · 보고 n건" + `보고·결과물 ›` 링크.
  - `empty`: 지금 "guideHint.panel.emptyTitle" 글 + 예시 칩 3개 + 입력칸 파란 링 → 가운데 얼굴 48 + "아직 기록이 없어요" + "아래 칸에 첫 지시를 적어 보세요. {이름}이 하는 일과 보고가 여기에 쌓여요." + 칩 2개(가운데). 오른쪽 칸 "– 쉬는 중 · 맡은 일 없음" + `[일 시키기]`(파랑).
  - `loading`: "이전 기록을 불러오는 중…" 줄 + 말풍선 스켈레톤 3개, 입력칸 잠금 + 자리글 "기록을 불러오면 보낼 수 있어요". 지금은 기록이 `undefined`인 동안 빈 칸(OlderLogsTop만) — 첫 로드 상태를 `useStaffRecord`에서 꺼내야 함.
  - `progress`: 대화 탭 위 진행 띠 `▶ 진행 중 · {지시} · 12분째 · 최근 14:05` + `[멈추기]`(지금은 입력칸이 비었을 때만 입력줄 오른쪽에 멈추기 — 진행 띠로 이동) + 아래 `도우미 n명 ▾` 접기(펼치면 '도우미가 하는 일' 줄, fill-spec §4-4). 기록 끝 "{이름}이 보고 쓰는 중…"(깜빡임 없음, `WritingRow` 대신 한 줄). 입력줄 위 "일하는 중이에요. 보낼 때: [끝나면 보내기](기본 선택) [지금 끼어들기]" 고르기 칩 → 지금 두 버튼(925~943)을 칩 + 보내기 하나로. 키 안내 줄(hint).
  - `waiting`: 결재 탭. 위 두 칩 `기다리는 결재 n` / `내가 내린 결재 n`(지금은 제목 한 줄 + 아래 기록을 한 화면에 함께 → 칩으로 전환). 노란 소제목 "처리 대기 n · 오래된 순". 결재 카드: `⏳ 승인 대기` 배지 + "1시간 12분 기다림 · {기기 이름}" + 제목 + 설명 + **영향 목록**(R.impact: 파일 추가·용량·돈·외부 전송 여부) + `[승인](파랑) [반려]` + 카드 안 '고급 · 앞으로 자동 승인'(R.autoRule — 지금 결재함 `AlwaysApproveButton`만, 패널엔 없음). 카드의 '이 일 멈추기'(`StopWorkButton`, ApprovalTab.tsx:85) 없어짐(v1-diff 217). 질문 카드: `? 질문` 배지 + 질문 + `[답변 보내기] [알아서 판단]`(지금 `QuestionBox`는 선택지·직접 답하기 입력칸·'넘기기 (알아서 판단)' — 선택지·입력칸은 v1-diff 190 '다음 차례'로 유지). 머리 상태 "⏳ 확인 필요", 오른쪽 칸 "⏳ … 승인 기다림 · 1시간 12분째 / 출시 준비 기획 · 2/3단계에서 멈춤".
  - `done`: 승인 직후 결재 탭 위 완료 상자 "✓ 승인했어요 · {제목} · 14:22 · {이름}이 이어서 하고 있어요. 이 결재는 아래 기록과 결재함 완료·보관에 남아요." + 토스트 "승인했어요"(`[결과 보기]`). 지금은 카드가 사라지기만(useDecide isDone → null). 기록 줄 모양: 얼굴 + 제목 + 종류(승인함/반려함/자동 승인) + 배지(✓ 승인/↩ 반려/✓ 자동) + "오늘 10:12 · 내가 결정 / 규칙: 읽기만 / “반려 사유”". 처리한 곳 PC·휴대폰 구분은 시안에 없음(v1-diff 218, 사라짐 b — 넣을지 확인 필요). 줄 눌러 원래 명령 펼치기(HistoryRow)는 시안에 없음 → 결재함 상세로 위치 이동(v1-diff 219, 추정).
  - `error`: 대화 탭 위 빨간 띠 "! 어제 이전 기록을 못 불러왔어요" + `[다시 불러오기]`(지금 `OlderLogsTop` 오류 '다시 시도' — 문구·위치 변경). 보내기 실패: 지금 토스트 `common.sendFailedKept` + 입력칸 되돌림(StaffPanel.tsx:563~567) → 내 말풍선 아래 실패 상자 "! 보내지 못했어요 · {이름}의 AI 계정 연결이 끊겼어요. 적은 글은 그대로 있어요." + `[다시 보내기](파랑) [계정 연결 확인]`. 머리 상태 "! 문제 생김".
  - `long`: 보고 말풍선 3줄 + "더 보기 (전체 n줄)" + 첨부 칩, 말풍선 아래 `[검토 완료](파랑) [다시 요청]`. 대화 탭 위 결재 띠 "⏳ 결재 1 · 결재 1건이 기다려요 · {첫 건} · [결재 보기]" — 지금 띠의 바로 `[승인]`(ApprovalBand.tsx:22~26) 삭제(사라짐 a, design D12). 긴 기록 `[맨 아래로]`(JumpToBottom)·입력칸 자동 높이는 시안 없음(사라짐 b) — 유지 여부 확인 필요(대화방 공통 틀 `R.roomInput`은 한 줄).
  - `many`: 결재 탭 '내가 내린 결재 240' + 필터 칩 5개(전체/승인/반려/답변/자동) + **"결재 기록 찾기" 검색칸(새)** + 날짜 묶음 "오늘 · 14건"(건수 붙음, 지금 `dayLabel`만) + "이전 기록 더 보기 (240건 중 5건 표시) ›". 머리 "⏳ 확인 필요 12".
  - `menu`(새): ⋯ 메뉴(PC 떠 있는 264 메뉴, 폰 아래 시트 "{이름}에게 더 할 일"): ① 매뉴얼대로 일 시키기(→ dlg-team·assign 매뉴얼 칸 펼친 창, fill-spec B1①) ② 지시·보고만 보기 체크 + "도구를 쓴 기록은 숨겨요" ③ 대화 기록 저장하기 ④ 생김새 바꾸기 ─ ⑤ 퇴사시키기…(빨강 → dlg-hire·retire 확인 창, 지금 `window.confirm` StaffPanel.tsx:604). 지금 ⋯ 안의 '터미널에서 이어 하기'(630~)·글자 크기는 빠짐(이어 하기는 staff-tools·work-style). 외부·빠른 대화 직원일 때 항목 줄이기는 시안 없음 — 지금 규칙(isQuick이면 퇴사·내보내기 없음, StaffPanel.tsx:972~977) 유지.
  - `menu-work`(새): 업무 모드면 '생김새 바꾸기' 숨김 + 메뉴 아래 안내 "업무 모드라 생김새 바꾸기는 숨겨 두었어요 · 설정 › 일반에서 끌 수 있어요".
- **필요한 백엔드 변경:**
  - 결재 기록 불러오기·오류·옛 PC 안내: **없음.** `approvalHistory` IPC(officeHandlers.ts:187)와 실패 시 `unknown_method` → 옛 PC 판정(ApprovalTab.tsx:113~115), 문구 키 `approvalTab.loading/loadFailed/retry/empty/emptyFilter/oldPc`(dict/approvalTab.ts 29~34)가 이미 있음. 화면만 새 모양으로.
  - 결재 처리 실패: 없음(`useDecide`·`decideOutcome` → `secretary.approvals.failed` 문구).
  - **새로 필요(작음):** ① 결재 기록 **검색**(`many` "결재 기록 찾기") — `approvalRecordsPage`(db.ts:461)에 `query` 조건(LIKE on summary/effect) + `approvalHistory` opts·원격 `v2.ts:261` fieldsOf에 `query` 추가. ② **전체 건수**("내가 내린 결재 23", "240건 중 5건") — 페이지 응답에 `total` 추가(COUNT 쿼리). 둘 다 안 하면 칩 숫자·'n건 중' 문구를 빼야 함.
  - **대화 기록 저장하기**: 직원 대화 기록을 파일로 내보내는 IPC가 없음(officeApiShape.ts에 없음, 지금 '내보내기'는 `pack.export` = 직원 설정 파일). 새 IPC(예: `exportStaffLog(staffId)` + 저장 창) 필요. `shared/workspace.ts` 권한표·`remote/v2.ts`에도 추가(원격에선 막을지 확인 필요).
  - 넓은 PC '지금 하는 일' 칸: `Staff.statusSince`·`todayDone`·`progress.text`는 있음(types.ts 151~223). **단계 'n/m'·진행 막대 %·오늘 보고 n건**은 없음 — 업무 보드 카드(assigneeId·plan 하위 업무)에서 렌더러 계산 가능한지 확인 필요, 보고 수는 새 필드(`todayReports`) 또는 빼기.
  - 보고 말풍선 `[검토 완료][다시 요청]`: `LogEntry`(types.ts 517)에 업무 카드 연결(taskId)이 없음 → 이 직원의 '검토' 상태 업무를 store `tasks`에서 찾아 연결(렌더러) 가능 여부 확인 필요, 안 되면 `LogEntry.taskId` 새 필드.
  - 결재 카드 영향 목록(돈·외부 전송·파일): `Approval`은 효과 문장(`effectI18n`)만 있고 '돈/외부 전송' 구분 필드가 없음(ApprovalSummary.tsx, shared/approvalEffect.ts) → 결재함(inbox)과 같은 새 공통 계산(`shared/approvalImpact.ts` 같은 것) 필요. inbox 쪽과 한 번에.
  - 보내기 실패 원인("AI 계정 연결이 끊겼어요"): 지금 `instruct`는 실패만 throw, 원인 코드가 없음 → 확인 필요(provider 상태 store로 렌더러 추정 가능할 수도).
  - 결재 카드 "{기기 이름}": Approval에 기기 이름 필드가 있는지 확인 필요(워크스페이스 이름으로 대체 가능).
- **'다음 차례' 해당 항목:**
  - 226 결재 기록 빈 문구 "아직 내린 결재가 없어요 / 이 종류의 결재가 없어요" — 앱에 있음(ApprovalTab.tsx:173), 새 모양으로 옮기기
  - 227 결재 기록 "불러오는 중…" — 앱에 있음(ApprovalTab.tsx:162)
  - 232 "기록을 불러오지 못했어요." + "다시 시도" — 앱에 있음(ApprovalTab.tsx:164~170)
  - 233 옛 PC 버전 안내 — 앱에 있음(`approvalTab.oldPc`)
  - 234 결재 실패 "처리하지 못했어요…" — 앱에 있음(ApprovalTab.tsx:77), 결재함 `inbox:error` 형식에 맞추기
  - (걸침, inbox에서 셈) 190 질문 선택지 + "직접 답하기" — 패널 질문 카드도 같은 `QuestionBox`라 함께 적용. 181(자동결재 실패 문구)·187(브라우저 자동 허용)은 패널 무관.
- **크기:** 큼 (자리 이동 + 탭 재구성 + 결재 탭 칩 전환 + ⋯ 메뉴/퇴사 창 + 오른쪽 칸 + 새 IPC 2~3개)
  - 추천 순서: ① 자리 정하기(직원 화면 안 split, App.tsx 전역 패널 처리 — 지도·단체방에서 여는 길 결정) → ② 머리·탭(알약, 고급 메뉴, 폰 5칸)·토큰 줄 제거 → ③ 대화 탭을 대화방 공통 틀(`R.roomInput`, 단체방과 같은 부품)로, 진행 띠·도우미 칩·보낼 때 고르기 칩 → ④ 결재 탭(칩 전환·카드 영향 목록·자동 승인·완료 상자·226~234 문구) → ⑤ ⋯ 메뉴 + 퇴사 확인 창(dlg-hire·retire) + 업무 모드 안내 → ⑥ 백엔드: 결재 검색·전체 건수, 대화 기록 저장 IPC → ⑦ 넓은 PC 오른쪽 칸·보고 검토 버튼(데이터 확인 후).

### secretary — 비서(+빠른 비서 ⌘K)

- **앱 파일:**
  - `app/src/renderer/features/secretary/SecretaryPage.tsx`(83줄, 머리·찾기·대화 지우기 `window.confirm`·한도 문구·칩·입력)
  - `secretary/SecretaryChat.tsx`(491줄: `useExampleQuestions`·`ExampleChips`(72)·`BriefOff`(102)·`ResumeButton`(123)·`MyBubble`(228)·`SecretaryMessages`(258)·`SecretarySearch`(338)·`SecretaryComposer`(400))
  - `secretary/ConfirmCard.tsx`(228줄: 위험 경고·묶음 체크·고치기·비교·메모·경고·만료·이어서 하기·NOT_REPEATABLE 경고·위험 동사 버튼)
  - `secretary/EditCompareCard.tsx`(159줄: 첨삭 — 바꾼 이유·바뀐 곳만·두 칸·일부 적용·원문 보기·다시 비교·실패·만료)
  - `secretary/CompareView.tsx`(비교·전후 그림), `secretary/ApprovalCards.tsx`(비서 답 안 결재 카드), `secretary/QueuedBadge.tsx`(줄 서기·빼기·하나로 합쳐 묻기), `secretary/QuickSecretary.tsx`(⌘K 창), `secretary/SecretaryFace.tsx`, `secretary/decideOutcome.ts`, `secretary/draft.ts`
  - 입구: `app/src/renderer/App.tsx:80~91`(⌘K), `:104`(`<QuickSecretary />` PC만), `:166~168`(위 막대 '비서 ⌘K' 버튼), `layout/PhoneShell.tsx:69`(흰 머리)·`:123`(폰 위 막대 비서 버튼), `features/navGroups.ts:23`, `features/nav.ts:21`, store `app/src/renderer/store.ts:83,202,207,290`(isQuickSecretaryOpen)
  - 메인/공유: `main/secretary.ts`(상태 `:236`, MESSAGES_SHOWN 60 `:42`), `main/secretaryMemory.ts`(StoredSummary `:15`), `main/secretaryDescribe.ts`(`stepRisk` `:238`), `shared/secretaryTools.ts`(CARD_TTL_MS), `shared/secretaryQueue.ts`, `shared/types.ts` `SecretaryStep`(~1590)·`SecretaryBatchItem`(1615)·`SecretaryCompare`(1636)·`SecretaryEdit`(1645)·`SecretaryCard`(1656)·`SecretaryRunOptions`(1673)·`SecretaryMessage`(1684)·`SecretaryState`(1701), IPC `shared/officeApiShape.ts:171~178`(secretaryAsk·CancelQueued·MergeQueued·Resume·Run·Cancel·Clear·Opened), 문구 `shared/i18n/dict/secretary.ts`
- **바뀌는 점:**
  - 공통 틀
    - 배치: 지금 `max-w-3xl` 가운데 한 칸(SecretaryPage.tsx:68~79) → `대화 | 카드 모음`(태블릿 280, PC 320, 1400+ 360). 대화 칸은 대화방 공통 틀(`.room`, 흰 바탕, 입력 줄 맨 아래, 폰은 아래 탭 유지). 폰은 대화 1칸 + 위 접힌 줄 "⏳ n 확인 기다리는 카드 n건 · 누르면 카드 모음이 열려요".
    - 오른쪽 카드 모음(새): 탭 `확인 대기 n` / `완료·보관 n` — 확인 카드·첨삭 카드·비서 답의 결재 요청을 줄로(배지 ⏳ 확인 대기 / ⏳ 승인 대기 / ✓ 모두 했어요 / ✓ 승인함 / ✓ 적용함 / – 오래된 제안), 선택 줄 강조, "확인 대기 모두 보기 14건 ›". 아래 카드 "비서가 할 수 있는 일" 3줄. 지금은 대기·만료·완료 카드가 대화 타임라인에 섞임(v1-diff 773).
    - 머리: 설명 "…확인 카드에서 [실행]을 눌러야 해요" → "말로 묻고 시켜요 · 바꾸는 일은 확인 카드에서 승인해야 실행돼요". "오늘 비서 n 토큰"(secretary.todayTokens) → "오늘 비서 AI 사용량 · 적음/보통/많음"(토큰 수 → 단계 변환). 찾기 아이콘 버튼 → `[대화 찾기]`(보조) 글자 버튼, `[대화 지우기]`. 폰은 아이콘 2개.
    - 확인 카드 모양: 머리 `상태 배지 + "확인 카드 · n단계" … 시각`, 제목 h3, 단계 번호 원(✓/!/▶/–), 단계 아래 설명 줄, **"바뀌는 것" 영향 목록(새)**, 비교 `지금 | 바꿀 내용`(1024+ 나란히), 아래 줄 "10분 안에 승인하지 않으면 다시 확인해요" + `[반려] [고치기] [승인]` — 지금 `[취소] [고치기] [실행]`(ConfirmCard.tsx:200~214) 이름 변경(dir §4: 실행→승인, 취소→반려).
    - 예시 칩: 가로 스크롤(SecretaryPage.tsx:74) → 줄바꿈 `chiprow`. 완료 뒤엔 이어 묻기 칩("배너 진행 상황 알려 줘" 등 — 맥락 칩 생성 규칙 확인 필요).
  - `empty`: 가운데 비서 얼굴 48 + "무엇을 도와드릴까요?" + 설명(…무언가를 바꾸는 일은 확인 카드로 먼저 보여 드려요) + 칩 4개. PC 대화 칸 아래 힌트 "어느 화면에서나 ⌘K를 누르면 빠른 비서 창이 열려요". 오른쪽 "아직 확인 카드가 없어요. 비서에게 무언가를 시키면 여기에 모여요."
  - `loading`(새): "비서 대화를 불러오는 중…" + 말풍선 스켈레톤 + 입력 잠금 "대화를 불러오면 보낼 수 있어요" + 카드 모음 `확인 대기 –` 스켈레톤 3줄. 지금은 스냅샷 오기 전 `EMPTY_SECRETARY`로 빈 화면 — "아직 못 받음" 구분 필요(store `secretary`가 null인지로 판별 가능, 확인 필요).
  - `progress` = **빠른 비서(⌘K) 창**: 제목 "비서 ⌘K" → "빠른 비서", 설명 "업무·직원을 찾거나, 비서에게 짧게 묻고 시켜요. 바꾸는 일은 확인 카드로 만들어 비서 화면에 모아요." 입력칸(검색 아이콘 + ⌘K) → 글을 치면 **"맞는 업무·직원 3" 결과 줄(새, 업무 줄: 담당·단계 배지, 직원 줄)** → `비서에게 시키기 · “{글}”를 비서에게 묻거나 시켜요 · Enter` 큰 버튼 → 구분선 "이번에 연 뒤의 대화" → 대화(생각하는 중… 확인 카드를 만들고 있어요) → 줄 서기 `⏸ 차례 기다림 · 1번째 · “질문” · [빼기]`. 아래 왼쪽 "이번에 연 뒤의 대화만 보여요", 버튼 `[닫기] [비서 화면에서 이어 보기](파랑, 늘 보임)` — 지금은 카드가 생겼을 때만 '비서에서 이어 보기 →'(QuickSecretary.tsx:46~52). 폰은 아래 시트 + "↓ 아래로 더 있어요" 단서(지금 폰은 ⌘K 창 없음, App.tsx:104 `!isPhone`). 위 막대 버튼 '비서 ⌘K'(App.tsx:166) → "찾기·비서에게 묻기 ⌘K"(fill-spec §3-1, 추천안·대표 미확인 — dev-reference §5). 비어 있을 때 '자주 묻는 것' 칩은 시안 없음(사라짐 b, 유지 권장).
  - `waiting`: 내 말 → 비서 "세 가지를 차례로 할게요… 승인하기 전에는 아무것도 바뀌지 않아요." → 확인 카드(⏳ 확인 대기, 3단계, 바뀌는 것 4줄, 지금/바꿀 내용) → 비서 답 안 결재 요청 상자(노란 왼쪽 줄): 얼굴·제목 "… · 허락 요청" + "{기기} · 1시간 12분째" + 한 줄 설명 + 영향 목록 + `[승인] [반려] [결재함에서 열어 보기]`(지금 `ApprovalCards` — 직무·시각, 결재함 링크는 카드 밖 밑줄 글). 오른쪽 확인 대기 2줄.
  - `done`: 카드 머리 "✓ 모두 했어요 · 14:23 완료", 단계 모두 ✓, 안에 완료 상자 "✓ 실행 결과 · 3단계 모두 했어요 · {무엇이 됐는지}" + `[결과 보기](파랑) [업무 보드에서 보기]` + 토스트 "확인 카드를 실행했어요 · [결과 보기]". 지금은 제목이 '실행 결과'로 바뀌고 요약 글만(ConfirmCard.tsx:94~103, 132). 오른쪽 '완료·보관' 탭(확인 카드·결재 ✓ 승인함·첨삭 ✓ 적용함) + "완료·보관 모두 보기 7건 ›".
  - `error`: ① 실행 실패 카드 "! 중간에 멈춤" — 단계별 ✓/!/– 와 실패 이유, 실패 상자 "! 2번까지는 됐고 3번에서 멈췄어요 · 이미 된 1~2번은 그대로 둬요. …닫은 뒤 이어서 하면 3번부터 해요." + `[취소] [3번부터 이어서 하기](파랑)` + 오류 토스트(닫을 때까지). 지금 문구는 있음(secretary.result.stoppedAt·keepDone·resumeFrom) — 상자·토스트·[취소]가 새로. ② 답 실패 말풍선(빨강) "! 답을 받지 못했어요. {원인}({기기}). 보낸 질문은 그대로 남아 있어요." + `[다시 시도]` — 지금 `secretary.resend` '다시 보내기' → 이름 '다시 시도'. ③ 보내기 거절 띠(입력 위 노란 띠) "기다리는 질문이 3개라 지금은 못 보내요 · …쓴 글은 그대로 둘게요" — 지금은 입력 위 빨간 글 한 줄(SecretaryComposer `failText`, `secretary.queue.full`). '질문이 너무 잦아요'(queue.rate)·한도 안내(isLimited)·상한 멈춤 '이어서 하기'(ResumeButton)는 시안 없음(사라짐 b) — 같은 띠 모양으로 유지 권장.
  - `long`: 비서 말풍선 3줄 + "더 보기 (전체 12줄)"(지금 접지 않음), 확인 카드 제목 2줄 줄임, 단계 설명은 전부.
  - `many`: 찾기 줄(입력 + "12개 중 3번째" + `[이전] [다음]`, 폰 두 줄) — 지금 `SecretarySearch` 있음, 모양만. "앞 대화 요약 · 11월 28일 ~ 12월 2일 · 대화 214개 · [펼치기]"(기간·개수 새). 비서 답 안 `[결재함에서 모두 보기 14건]` 버튼(새). 과거를 읽고 있으면 새 글이 와도 맨 아래로 끌지 않기(dir §5 77행). 오른쪽 '확인 대기 14'(확인 카드·허락 요청·첨삭 '바뀐 곳 6군데'·'– 오래된 제안 · 다시 확인할까요?').
  - 첨삭 카드(EditCompareCard): 시안은 카드 모음 줄만 그림. 본문은 지금 것 유지 + 새 카드 모양(모서리·배지·버튼 이름)만 입히기.
  - 대화 지우기 확인: `window.confirm`(SecretaryPage.tsx:44) → 공통 확인 창(시안 없음, v1-diff 761 사라짐 b — 앱 창으로 바꾸기 권장).
- **필요한 백엔드 변경:**
  - '다음 차례' 카드 세부(807~863): **모두 지금 데이터로 됨 — 새 필드 없음.** 근거: 위험 경고 `card.risk==='danger'` + `secretary.dangerWarn`(ConfirmCard.tsx:117), 묶음 체크 `SecretaryStep.items` + `excluded` → `secretaryRun(id,{excluded})`(types 1611·1681), 전후 그림 `SecretaryCompare.kind==='image'`, 비서 메모 `card.notes`, 경고 `card.warnings`, 위험 동사 `DANGER_VERB`(ConfirmCard.tsx:19), 실행 중 `status==='running'`, 반복 경고 `NOT_REPEATABLE`(:16), 첨삭 `SecretaryEdit.reasons/original/revised/appliedOriginal` + `secretaryRun(id,{revised})`(일부 적용), 다시 비교 `status==='stale'`, 만료 `status==='expired'` 또는 `CARD_TTL_MS`, 결재 결과 `decideOutcome`, 하나로 합쳐 묻기 `secretaryMergeQueued` IPC(QueuedBadge.tsx:33). 화면만 새 모양으로 옮기면 됨.
  - **새로 필요:**
    - "바뀌는 것" 영향 목록: `SecretaryCard`에 없음. `main/secretaryDescribe.ts`에서 단계 메서드별로 쉬운 말 영향(팀 1개 추가·소속 변경·업무 보드 할 일 n건·돈/외부 전송 여부)을 만들어 `SecretaryCard.impact?: I18nText[]`로 내려주기 권장(렌더러 계산도 가능하나 '돈·외부 전송 없음' 판정은 메서드 표와 함께 main에 두는 게 맞음). 결재 요청 상자의 영향 목록은 inbox·staff-panel과 같은 새 공통 계산.
    - 앞 대화 요약 기간·개수: `StoredSummary`(secretaryMemory.ts:15)는 `text/upTo/coveredTs`뿐, `SecretaryState.summary`는 글만 → `summaryFrom`·`summaryTo`·`summaryCount` 같은 필드 추가(작음).
    - ⌘K '맞는 업무·직원 3': 새 IPC 불필요 — store의 `tasks`·`staff`로 렌더러에서 찾기 가능(확인 필요: 원격 화면 store에도 tasks가 있는지).
    - 오른쪽 카드 모음 '완료·보관' 312건·"모두 보기": main은 메시지를 최근 60개만 보냄(secretary.ts:42, :236) → 60개 밖 카드 목록은 못 보여 줌. 전체를 보이려면 카드 목록 페이지 IPC 새로 필요, 아니면 '최근 것만'으로 문구 조정(결정 필요).
    - 답 실패 원인·기기 이름("인터넷 연결이 잠시 끊겼어요(사무실 맥북)"): `SecretaryMessage`는 `isError`+글만 → 원인 코드·기기 이름은 확인 필요(워크스페이스 이름은 렌더러에 있을 수 있음).
    - AI 사용량 '적음/보통/많음': `usageTodayTokens`로 렌더러 변환(기준값만 정하면 됨) — 없음.
- **'다음 차례' 해당 항목:** (모두 앱에 이미 있는 것 — 새 카드 모양에 옮겨 담기)
  - 807 위험 카드 경고 "되돌릴 수 없어요…"
  - 810 묶음 항목 체크 "{total}개 중 {n}개 실행"
  - 813 "전후 그림 — {label}"
  - 814 "비서 메모: {notes}"
  - 815 ⚠ 경고 줄
  - 817 위험 동사 버튼(퇴사시키기·팀 없애기·프로젝트 없애기·매뉴얼 지우기)
  - 818 실행 중 "실행 중…"
  - 821 실패 때 반복하면 안 되는 일 경고
  - 837 첨삭 "바꾼 이유" 목록
  - 838 "바뀐 곳만 보기" 체크
  - 839 "지금"/"다듬은 안" 두 칸
  - 840 "취소 / 다시 다듬기 / 일부 적용 / 적용"("적용 중…")
  - 841 일부 적용 모드
  - 843 "적용 전 원문 보기"
  - 844 원문이 바뀜 "다시 비교"
  - 845 첨삭 실패 "적용하지 못했어요"
  - 846 첨삭 만료 "오래된 제안이에요" + "다시 확인할까요?"
  - 859 비서 결재 카드 결과 "이미 처리됐어요 / 반려했어요 / 처리하지 못했어요…"
  - 860 결재 처리 중 버튼 비활성('처리 중…')
  - 863 맨 앞 질문 "하나로 합쳐 묻기"
- **크기:** 큼 (2칸 배치·카드 모음 새로, 확인 카드 다시 그림, ⌘K 창 찾기 결과 새로, 상태 7종)
  - 추천 순서: ① 페이지 틀(대화 | 카드 모음, `.room` 대화방 틀 공유 — 단체방·직원 1:1과 같은 부품 먼저) → ② 확인 카드 새 모양(배지·번호 원·승인/반려 이름) + 807~821 옮기기 → ③ 카드 모음(대기/완료·보관 탭, 대화에서 카드 빼기 규칙) + 폰 접힌 줄 → ④ ⌘K 빠른 비서(찾기 결과 3줄·비서에게 시키기·늘 보이는 이어 보기·폰 시트, 위 막대 이름은 대표 확인 후) → ⑤ 첨삭 카드(837~846)·결재 상자(859·860)·줄 서기(863) 모양 → ⑥ 오류·로딩·긴 글·찾기·요약 → ⑦ 백엔드: `impact` 필드, 요약 기간·개수, (결정되면) 카드 목록 페이지 IPC.


---

### '다음 차례' 77줄 중 2단계에 넣은 줄 (v1-diff.md 줄 번호) — 60줄

| 페이지 | 줄 번호 | 개수 |
|---|---|---|
| inbox | 181, 187, 190 | 3 |
| staff-panel | 226, 227, 232, 233, 234 | 5 |
| results (+ dlg-work artifact 창에서 같이 고침, 한 번만 셈) | 394 | 1 |
| chat | 455, 456, 458, 459, 460, 461, 470, 479, 488, 489, 490, 491, 492, 493, 494, 495, 496, 498, 509, 512, 514, 527, 531, 534, 535, 536 | 26 |
| dlg-team · room-new | 581, 582, 584 | 3 |
| quickchat (+ quick-manage) | 621, 622 | 2 |
| secretary | 807, 810, 813, 814, 815, 817, 818, 821, 837, 838, 839, 840, 841, 843, 844, 845, 846, 859, 860, 863 | 20 |

전체: 181, 187, 190, 226, 227, 232, 233, 234, 394, 455, 456, 458, 459, 460, 461, 470, 479, 488, 489, 490, 491, 492, 493, 494, 495, 496, 498, 509, 512, 514, 527, 531, 534, 535, 536, 581, 582, 584, 621, 622, 807, 810, 813, 814, 815, 817, 818, 821, 837, 838, 839, 840, 841, 843, 844, 845, 846, 859, 860, 863

2단계 밖으로 남긴 17줄: 651·744(회의), 960(직원 목록), 989·1003(조직), 1109~1112(직원 도구·장비), 1140·1146(매뉴얼), 1170(지식), 1197·1202(하루 기록 report.js — results 메뉴 아래로 옮기지만 화면 자체는 report 페이지라 제외), 1514·1649·1659(시스템 창·폰). board·dlg-work 대조 구간(246~329줄)에는 '다음 차례' 줄이 없음.

## 3. 3단계 개발 목록 — 나머지 화면

작성 2026-12-04 · 기준: 브랜치 v2(1단계 ccee9302 뒤), 시안 `docs/design-refresh/renewal/report/a/*.js`, `fill-spec.md`, `v1-diff.md`, `dev-reference.md` §5. 앱 파일 근거는 실제로 열어 본 것만 적음.

| 시안 페이지 | 앱 파일 | 바뀌는 점(2~4개 핵심) | 필요한 백엔드 변경(없으면 '없음') | '다음 차례' 줄 번호 | 크기(작음/보통/큼) |
|---|---|---|---|---|---|
| office | `app/src/renderer/map/OfficeMap.tsx`(504줄, Hud·Minimap·OfficeExterior·ZoomControls), `map/DecorDrawer.tsx`(꾸미기 서랍·고른 물건 도구·전부 치우기 ClearAsk) | ① 전체 지도 화면 → '지도 칸 + 오른쪽 직원 목록(확인 필요/일하는 중/쉬는 중 묶음, 확인 필요 줄 안에서 바로 승인·반려)' 배치로 바꿈, 넓은 PC는 선택 직원 요약 칸 추가 ② 오른쪽 위 HUD(회사 Lv·현황 숫자)를 층 칩 줄 + 회사 레벨 줄(진행 막대·'다음 확장 보기' 글자 버튼, 마우스 올림 미리보기 제거)로 옮기고 지도 아래 조작 안내 한 줄 ③ 외관(outside)에 안내 상자·[다음 확장 보기][들어가기], 꾸미기(decor-edit)는 고른 물건 위 도구 줄 순서 고정(옮기기·돌리기·서랍에 넣기·놓기)과 서랍 키 안내, 전부 치우기 확인 문구를 '모두 n개 서랍으로' 형식으로 ④ 지도 읽기 실패 시 덮개+[다시 시도]이고 직원 목록은 그대로, 많음은 층 칩 가로 스크롤·층별 미니 요약·자리 부족 띠(기존 seatShort 재사용) | 없음 (직원 상태·결재·회사 레벨·자리 부족 계산 모두 기존 store/`@shared/officeLevel`로 그림) | 없음 | 큼 |
| staff | `app/src/renderer/features/Dashboard.tsx`(카드 격자/목록·팀/프로젝트 묶음), `StaffCard.tsx`, `StaffRow.tsx`, `staffView.ts` | ① 카드 격자·카드/목록 전환·팀/프로젝트 묶음 전환을 없애고 '목록 320 + 프로필 상세 + (넓은 PC) 오늘 요약 240' 한 가지로, 위에 '직원 목록 / 팀 구성' 하위 탭(org와 묶음) ② 목록을 '처리 대기(확인·문제) → 그 밖의 직원 · 급한 순' 구역으로, 줄 배지는 기호+글자 ③ 프로필에 지금 하는 일·진행 막대, 승인 카드(영향 한 줄+[승인][반려][결재함에서 보기], 폰은 아래 고정 줄), 실패 상자([다시 시도][대화][이 일 멈추기]), '오늘 끝낸 일 · 완료·보관' 목록+[결과 보기] ④ 많음: 구역별 건수·'모두 보기 n명'·팀 필터 칩, 필터 결과 없음 문구+[필터 지우기](지금 앱 `dashboard.empty.noMatch`·`clearFilter` 그대로 옮김) | 없음 (직원별 오늘 끝낸 일은 이미 쓰는 `window.office.timeline(today)` 결과를 직원별로 거르면 됨, 승인은 기존 결재 처리 사용) | 960 | 큼 |
| report | `app/src/renderer/features/ReportPage.tsx` | ① 가운데 고정 폭 → 목록 320 + 옆 상세 칸(기록 전체·첨부·[결과 보기][대화로 가기]) + 넓은 PC '오늘 보고서' 미리보기 칸 ② 날짜 줄 아래 요약 4칸(끝낸 일·지시·결재·문제, 누르면 그 종류만) ③ 상황별: 불러오는 중 윤곽, 진행 중 띠 "기록이 이어서 붙는 중"+[새 기록 보기], 빈 날 "기록 있는 날 보기", 복사 토스트 ④ 거른 결과 없음·복사 실패 문구 | 대부분 없음(`shared/recordDay.ts` summarizeDay·groupByStaff 재사용). 빈 날의 "기록 있는 날 보기(11월 30일)"는 가장 가까운 기록 있는 날을 찾는 조회가 없음(`timeline(since, until)`·`dailyReport(date)`만) — 새 조회 추가 또는 확인 필요. '업무별 결과' 탭은 results(2단계) 몫 | 1197, 1202 | 보통 |
| payroll | `app/src/renderer/features/PayrollPage.tsx`, `TokenSaverTop3.tsx`, `PlanUsageCard.tsx` | ① 먼저 보는 요약 4칸(추가로 나간 돈·남은 사용 가능량·완료 업무·사용량 적음/보통/많음), 토큰 숫자는 '자세히' 안으로 ② 보류 띠 → "처리 대기 · 보류 n" 목록에서 일마다 [바로 시작] ③ 폰은 표 대신 카드 목록, PC는 오른쪽 요금제 칸 360, 직원 찾기·정렬·팀 필터 ④ 아껴 쓰기 추천 [이렇게 바꾸기]→"✓ 바꿨어요·[되돌리기]"/실패 [다시 시도](TokenSaverTop3에 이미 있음, 모양만) | 일마다 바로 시작: 지금은 `releasePlanHold()` 전체 풀기뿐(`main/office.ts`) → 보류 항목 하나만 시작하는 API 추가, `HeldItem`(`shared/planHold.ts`)에 대기 시작 시각 필드 추가("13:40부터 대기"). 요금제 받기 실패 때 "3시간 전 값" 표시용 마지막 성공 시각 확인 필요 | 없음 | 보통 |
| org | `app/src/renderer/features/OrgPage.tsx`(378줄), `OrgDialogs.tsx`(OrgGroupDialog·WorkForm), `orgGroup.ts` | ① 팀·프로젝트 카드 격자 → '목록 320(팀 n / 프로젝트 n 구역) + 상세 + 넓은 PC 오른쪽 칸(무소속 n명·끝낸 프로젝트·고급 접힘 "이 PC의 다른 프로그램에서 일하는 직원")' ② 상세에 사람별 지금 하는 일·상태, '진행 중인 일' 구역(단계·진행 막대·[멈추기]), '처리 대기 · 확인 기다림'(영향+[승인][반려][열어서 확인]), 숨은 ⋯ 메뉴 대신 보이는 버튼 [일 시키기][대화방][이름·사람 바꾸기], 하는 일이 빈 팀은 "적어 두면…"+[적기] ③ 프로젝트 끝내기를 지우기 대신 '끝낸 프로젝트' 탭으로 보관 ④ 오류(일부 저장 실패: 사람별 넣음/못 넣음+[다시 시도]), 리더 없음 안내, 많음(팀·프로젝트·리더 찾기, 필터 칩 '확인 기다림·리더 없음') | 프로젝트 보관: `Lab`(shared/types.ts:266)에 보관 표시(예: endedAt/archived)·db 열·IPC 추가 필요, 지금은 `office.deleteLab`(main/office.ts:3355)이 줄을 지움. 시안의 '마감 12월 12일'은 Lab에 마감 필드가 없음 → 확인 필요(추가할지 대표 확인) | 989 | 큼 |
| meeting | `app/src/renderer/features/MeetingPage.tsx`(516줄), `MeetingLive.tsx`(진행 화면), `meetingPick.ts` | ① 한 줄 카드 목록·한 번에 하나 펼침 → '목록 320 + 회의 상세 + 넓은 PC 오른쪽 칸(사람별 발언 수·진행 맡음, "회의가 끝나면" 안내)', 탭은 '지금(처리 대기+진행 중) / 지난 회의', 결과 고르기를 지난 회의에서 '지금' 처리 대기로 옮김 ② 진행 상세에 [여기까지 정리하고 끝내기][정리 없이 끝내기](기존 endMeeting 'wrapup'/'discard'), 결정 요청 상자, 폰은 아래 고정 행동 ③ 완료 상자 "✓ 회의를 끝내고 결재함에 올렸어요"+[결재함에서 보기], [회의록 복사], 긴 회의록 3줄+더 보기 ④ 많음: '주제·참석자 찾기'+기간/결과/팀 필터+'더 보기 50건', 새 회의 폼에 인원 초과 문구 "⚠ 최대 {n}명이 다 차서…" | 없음 (회의 목록은 store `meetings` 전부를 받으므로 찾기·나눠 보기는 화면에서 처리). 오류 상자의 '원인'(예: 연결 끊김) 문구는 결과 처리 실패 이유가 저장되는지 확인 필요 — 지금은 `meeting.outcome.failed` 토스트만 | 651 | 큼 |
| schedule | `app/src/renderer/features/SchedulePage.tsx` | ① 위 입력 폼 + 목록 → 예약 목록(다음 실행 순, 켜짐/꺼짐 스위치) + 고른 예약 상세에서 바로 고치기·[저장]·[지금 실행]·[지우기] + 넓은 PC '오늘 예정' 시간표 ② '새 예약' 뒤 자주 쓰는 예약(출근 브리핑 등) 고르기 ③ 상황 새로: 지금 실행 중 띠(+대화 보기/멈추기), 실행 실패(원인)+[다시 시도], 상세 '최근 실행' 이력→결과 보기, '실행 기록' 탭, '실행 조건' 기기 카드 ④ 많음: 검색·켜짐/꺼짐/실패 필터·담당·정렬 | 큼: `Schedule`(`shared/types.ts`)에는 `lastRunDate`만 있음. 실행 이력(시각·결과·실패 원인·연결 업무/대화) 저장 테이블(`main/db.ts` schedule 옆)과 조회 API, 실행 실패 기록(직원 없음·보류·앱 꺼짐 놓침 — `runSchedule`은 직원 없으면 조용히 return), 지금 실행 중 상태·멈추기 연결 필요. 놓친 예약 처리는 단체방 예약(`settleMissedOnStart`)엔 있고 일정엔 없음 | 없음 | 큼 |
| manuals | `app/src/renderer/features/ManualsPage.tsx` | ① 카드 격자(process/personal 두 구역) → 목록 + 읽기 상세(언제 쓰나요·단계·파일·[고치기][쓸 사람 고르기][지우기]) ② 맨 위 "처리 대기 · 쓰는 곳 없음" 구역, 줄마다 쓰는 사람 얼굴+"쓰는 곳 n" ③ 매뉴얼/지식 상단 탭 묶음, 검색·필터 칩(쓰는 곳 없음·팀·한 명·직원), 넓은 PC 지식 바로가기 칸 ④ 지우기 `window.confirm` → 앱 안 확인 창, 구역만 빔 "아직 없어요", 원격 잠김 문구 | 작음: 상세의 "12월 1일 고침" 표시용으로 `Manual`(`shared/types.ts`)에 고친 시각(파일 mtime) 필드 추가. 원격 잠김 판단은 `main/remoteGuard.ts`(isRemoteManualScopeAllowed 등)에 이미 있음 — 화면에 넘겨줄 값만 확인 필요 | 1140, 1146 | 보통 |
| knowledge | `app/src/renderer/features/KnowledgePage.tsx` | ① 카드 목록 → 종류 탭(전체/배운 점/피드백/결정)+찾기(제목·내용·#태그) + 목록 + 읽기 상세(태그·연결 문서 [열기]·[고치기][매뉴얼에 넣기][지우기]) ② 상황: 불러오는 중 윤곽, 불러오기 실패(+기기 연결 상태), 저장 직후 "✓ 방금 저장" 배지·토스트 ③ 많음 "n건 중 m건"·관련도 순·"20건 더 보기"·[찾기 지우기], 넓은 PC 자주 쓰는 태그 칸 ④ 검색 결과 없음 문구, 지우기 확인 창(앱 안) | 상세 "쓰이는 곳"(어느 업무·직원이 이 지식을 읽었는지)은 기록이 없음 — 사용 기록 추가 또는 빼기, 확인 필요. "관련도 순"은 지금 화면 안 거르기라 정렬 규칙만 추가(백엔드 없음 가능). 시안 "1,284건"은 `KNOWLEDGE_MAX = 500`(`shared/knowledge.ts`)과 어긋남(예시 숫자) | 1170 | 보통 |
| staff-tools | app/src/renderer/features/StaffPanel.tsx(탭 줄 `HIRED_TABS`·소개 탭 1030~1070행), ReviewTab.tsx(바뀐 파일), EquipmentTab.tsx(도구), Autonomy.tsx·MemoryLength.tsx·TuningControls.tsx(일하는 방식 줄) | ① 탭을 기본(대화·결재·소개)+'고급' 묶음(바뀐 파일·도구)으로, 소개가 기본 탭 · 소개에 레벨·[생김새 바꾸기]·맨 아래 오늘 AI 사용량(+자세히 토큰) ② 바뀐 파일: 맨 위 '바뀐 내용 요약'(파일 n개·한 줄·화면에서 달라지는 점·영향 3줄) + [이대로 두기][작업 전으로 되돌리기], 경로·코드 비교·남길 설명·검토 보내기(PR)는 '고급' ③ 도구: 카드 켜짐/꺼짐 + 지금 방식 한 줄, 승인 규칙 3단계는 '고급' ④ '고급 › 도구' 맨 위 '일하는 방식' 카드(중간 확인 없이·빠르게·생각 깊이·대화 기억·쓸 AI) + '터미널에서 이어 하기'(resumeInTerminal 있음)·설치 오류 상자 | 바뀐 파일 '쉬운 이름·바뀐 점 한 줄'과 맨 위 요약 문장을 만드는 기능 새로 필요(지금 `WorkChanges`·`WorkRevertInfo`는 경로·줄 수·diff만, review.ts에 요약 없음). 오늘 사용량은 `getRecord`(office.ts:1906, usageSince 오늘 0시)로 이미 받음 | 1109, 1110, 1111, 1112 | 큼 |
| shop | app/src/renderer/features/ShopPage.tsx(Tab 10개·Collection·Missions·Ledger·Catalog), App.tsx 머리 자금 칩 | ① '자금'→'코인' 이름·₩ 표기 정리(머리 칩 `formatWon(funds)`·i18n featuresA 자금 문구), 상점 머리 "Lv.4 · 다음 레벨까지 끝낸 업무 n건" ② 배치: PC는 탭 10개 줄바꿈 + 오른쪽 현황 칸 280, 폰·태블릿은 '분류 ▾ · 10개 중 n번째' 고르기+앞뒤 ③ 도감: 빈 칸 회색 실루엣+"어디서 사나요?", 완성 배지 / 칭호를 '미션·업적' 아래 구역으로 / 코인 내역 기간 칩(이번 주·이번 달·전체)+빈 문구 ④ 벽지·가구 카드 상태(지금 쓰는 중·[적용]·[사기 · 코인 n]·[놓기]·겨울 한정) | 없음(ledger·setTitle·SHOP_SETS 있음). 확인 필요: 레벨은 경험치(xp) 기준이라 '끝낸 업무 n건'으로 바꿔 보여 줄 환산 규칙, 내역 최대는 코드 LEDGER_MAX=300(시안 '200건') | 없음 | 보통 |
| settings | app/src/renderer/features/SettingsPage.tsx(CATEGORIES 4개: general·ai·office·connect), ProviderCards.tsx, AutoApprove.tsx, AppUpdate.tsx(UpdateSection), connect/ConnectSection.tsx·ConnectParts.tsx, RemoteSection.tsx | ① 분류 5개로(‘고급 설정’ 추가), PC 왼쪽 분류 200+카드 2칸·폰 가로 칩, 각 분류 아래 '고급' 접기로 자동 승인·아껴 쓰기·빠른 대화·여러 PC·연결 방식·앱 밖 직원(hooks) 이동, 줄마다 "✓ 저장했어요" ② 일반: 화면·일하는 화면(업무 모드)·컴퓨터에서(로그인 켜기·메뉴바·바탕화면 비서 deskPet를 사무실에서 옮김)·앱 정보(버전·새 버전 확인·처음 안내·피드백·후원) — 시안의 '특별 테마 카드'는 12-04 테마 삭제 결정과 어긋나 빼야 함(확인 필요) ③ AI·업무: AI 계정 상태 여러 줄·보고와 비서·연결한 서비스 [관리]·고급(비서·요약 AI=internalAi, 직원 기본 AI 종류 쉬운 이름, 직원 화면 찍기) / 사무실: 색·낮밤·화분 슬라이더·수다·배치 처음으로 확인 창·데모데이 설정(지금은 GalleryPage에만) ④ 연결: 문제 띠(port_in_use 등)+[자동으로 고치기], 휴대폰 카드·기기 줄·[끊기], window.confirm 5곳(ConnectSection 44·48·183·197, ConnectParts 29)을 앱 안 확인 창으로, 기기 없음 빈 상태, Tailscale 안내 띠 | 연결 통로 충돌(`port_in_use`, remote/service.ts:634) '자동으로 고치기' — 빈 통로 번호를 골라 다시 켜는 IPC 새로 필요(지금은 RemoteGuide로 사람이 번호 바꿈). 나머지는 기존 설정 값(demoDay·internalAi·isStaffCaptureOn·layout 등) 그대로 | 없음 | 큼 |
| updates | app/src/renderer/features/UpdatesPage.tsx, AppUpdate.tsx, app/src/main/updates.ts·appInstall.ts | ① PC 오른쪽 240~300 '확인 상태' 칸(마지막 확인 시각·자동 확인 설명), 폰 1칸 ② 새 버전 카드에 크기(77MB)·공개 날짜·'설치 대기' 배지 ③ 내려받는 중 "48MB / 77MB · 약 30초 남음" + [취소], "직원은 하던 일 계속" ④ 실패 상자: 원인(어디까지 받다 끊김)·영향 없음·[다시 시도], verify/prepare 실패 문구 따로 | `InstallStatus`에 받은 바이트·전체 크기(남은 시간 계산용) 더하기, 내려받기 취소 IPC 새로(appInstall.ts 다운로드 중단). 실패 코드 download/verify/prepare는 이미 있음 | 1514 | 보통 |
| shell(남은 것) | app/src/renderer/App.tsx(pc-header 142~170행), layout/PhoneShell.tsx, features/AutoApprove.tsx(AutoApproveBadge), DemoStageHost.tsx(liveDemoOf), Sidebar.tsx(WorkModeRow), nav.ts(useNavBadges·claimable) | ① ⌘K 버튼(지금 '비서 ⌘K' 버튼)을 머리 칸 "찾기·비서에게 묻기 ⌘K"로, 빠른 비서 창에 글을 치면 맞는 업무·직원 3개를 먼저 보여 주고 아래 '비서에게 시키기' ② 데모데이 진행 중 띠 "🎤 데모데이 진행 중 · 2/5번째 발표 [발표장 가기]"(liveDemoOf 재사용, 업무 모드면 저절로 안 열림 규칙은 이미 있음) — 새로 만듦 ③ 자동 승인 배지 문구 "자동 승인 켜짐 · 18:00까지"·누르면 설정 AI·업무 고급으로, 폰은 본문 첫 줄 ④ 머리 '일하는 중 n'·연결 기기 표시, 자금 칩→코인. (업무 모드 스위치·상점 배지·"다시 연결됐어요"(shell.conn.back)는 이미 있음) | 없음(⌘K 결과는 store의 tasks·staff로 거름). 데모 띠의 'n/5번째 발표'는 Meeting/DemoStage 데이터에 진행 순번이 있는지 확인 필요 | 없음 | 보통 |
| dlg-hire | app/src/renderer/features/HireDialog.tsx(3단계 role·who·where), StaffMarketDialog.tsx, StaffExportDialog.tsx, AvatarEditor.tsx, StaffPanel.tsx:611(퇴사 window.confirm) | ① 3단계를 직무 → 이름·얼굴+쓸 AI(연결 확인 중·연결 안 됨 복구를 AI 고르기 바로 아래) → 첫 일(폴더·결재 방식은 기본값 요약+'자세히', 팀·업무 지침은 고급)로 재배치, 마지막 버튼 '일 시작하기' ② 퇴사 확인 창 새로 만듦(멈출 일 n건·결재 취소·남는 기록·되돌릴 수 없음, 끝나면 toast+[업무 보드 보기]) — window.confirm 대체 ③ 마켓·내보내기 실패를 window.alert 대신 창 안 상자+알림, 내보내기는 저장 폴더 칩(바탕화면·문서·다운로드)+[다른 폴더 고르기], 파일 이름은 고급 ④ 생김새 바꾸기 창(AvatarEditor 기반, 탭·색 이름, '고르면 바로 저장돼요') | 내보내기: `pack:exportStaff`(main/staffPack.ts:138)가 저장 대화상자를 직접 띄우므로 폴더·파일 경로를 받는 인자 추가 필요. 퇴사는 `fire()`가 이미 결재 취소·업무 담당 비우기(office.ts:1076·1094) — 백엔드 없음. 첫 일 맡기기는 hire 뒤 createTask/updateTask로 가능(확인 필요) | 없음 | 보통 |
| dlg-team · meeting-result / meeting-long | `app/src/renderer/features/MeetingOutcomeDialog.tsx`(107줄) | ① 회의 요약 3줄 + 할 일 목록을 펼치지 않아도 보이게, 긴 회의(800폭)는 고르기를 회의록보다 위에, '할 일 n개 더 보기'·'회의록 전체 보기 (n개 주제)' ② 이름 정리: 결재 올리기→"결재함에 올리기", 결과물 내기→"결과물 만들기"(형식 'HTML' 말 빼고 '화면·대시보드 / 정리 문서'), 건너뛰기→"회의록만 남기기"(왼쪽) ③ 주 버튼 옆 '고름 · 결과물 · 정리 문서 · {진행자}가 만들어요' 요약, 처리 중 버튼 "처리 중…" 문구, 폰은 아래 시트 | 없음 (기존 `resolveMeetingOutcome` 그대로) | 744 | 보통 |
| dlg-team · team-new / team-fail / assign / assign-noleader | `app/src/renderer/features/OrgCreateDialog.tsx`(3단계·PeoplePicker·LeadNote), `OrgDialogs.tsx`(WorkForm 일 시키기) | ① 팀 만들기 단계 표시를 'n/3단계 · 이름' 형식으로, 2단계 사람 고르기는 직원 줄마다 [리더로]/★ 리더 배지, "다른 팀 직원을 고르면 이 팀으로 옮겨요" 안내, 직원 0명이면 빈 상태 문구 ② 3단계 확인표(직원·색·일하는 곳) + 실패 상자·이름 칸 오류("같은 이름의 팀이 있어요. 예: …")·[다시 시도], 고른 값 유지 ③ 일 시키기: 리더 얼굴·상태 줄, '매뉴얼 (선택)' 설명, '최근 맡긴 일' 2~3줄(지금은 매뉴얼 실행 runs만 → 업무 카드 기준으로) ④ 리더 없음: [맡기기] 비활성 대신 창 안 띠 + '리더 정하기' 고르기, 정하면 바로 맡기기 | 같은 이름 팀 막기: `createTeam`(main/office.ts:2670)은 이름 중복을 검사하지 않음 → 메인에서 거절(오류 이유 돌려주기)하거나 화면에서 미리 검사, 둘 중 결정 필요. 리더 정하기는 기존 `updateTeam`/랩 leadId 변경으로 됨 | 1003 | 보통 |
| dlg-knowhow | `NewManualDialog.tsx`, `ManualEditor.tsx`, `ManualsPage.tsx`(쓸 사람 창), `KnowledgePage.tsx`(지식 남기기 창), `RefDocsEditor.tsx`, `McpAddDialog.tsx`, `McpSection.tsx` / manual-solo·tool-list는 새로 만듦 | ① 매뉴얼: 새 매뉴얼 진행 막대·단계·"약 20초", 편집기 임시 저장 표시 "저장됨 14:20/저장 실패"·검토 단계 "되돌리기 단계" 줄, 빈칸 경고 띠+[첫 빈칸으로 가기]·안 저장 닫기 앱 안 창, 한 명 업무 절차 편집(manual-solo, 위로/아래로/빼기), 지우기 확인 창 ② 쓸 사람 창: 직원 체크 + 팀·프로젝트 칩 + [저장 · 2명과 1팀] ③ 먼저 읽을 문서 창(refdocs): "3/10개", 없는 파일 줄+[다시 고르기], 경로 입력은 '고급' ④ 연결 서비스: 관리 창(tool-list 상태 배지·스위치·출처·[고치기][지우기]·빈 상태·claude.ai 줄 "여기서는 못 써요"), tool-edit(기존 editing 재사용), 지우기 확인, 지식 저장 실패 원인+남은 입력 | 대부분 없음(`draftManual`·`trainStaff`·`trainGroups`·`setRefDocs`·`missingFiles`·`customMcpList`·`deleteCustomMcp`·`refreshEquipment` 있음, McpAddDialog `editing`으로 고치기 됨). 확인 필요: 초안 진행 단계 표시는 `draftManual`이 한 번에 돌려줘 진행 이벤트 없음(가짜 진행 또는 이벤트 추가), 연결 줄 "연결 이유" 필드는 `CustomMcp`에 없을 수 있음, 편집기 임시 저장은 `renderer/lib/drafts` 재사용 여부 | 없음 | 큼 |
| dlg-system ① 새 버전·업데이트·새로워진 점·레벨업 (new-version, update-confirm, whats-new, levelup, levelup-multi) | app/src/renderer/features/AppUpdate.tsx(UpdateNotice·InstallConfirm·InstallError), WhatsNew.tsx, LevelUp.tsx | ① 창을 R.win 560/폰 아래 시트 모양으로, 업데이트 확인은 설정 배경 위 창 ② 새로워진 점에 실제 화면 예시 그림 ③ 레벨업 보상 '회사 자금' → '코인', 상점·사무실 링크 + 주 버튼 '하던 업무 계속' ④ levelup-multi(여러 단계·레벨표 바뀜·서랍 안내)는 LevelUp.tsx에 gained 목록·revamp 문구가 이미 있어 모양만 | 없음(보상 표기 단위만 shared/economy.ts formatWon·i18n 문구) | 1514(updates와 공유) | 보통 |
| dlg-system ② 기기 연결 (phone-changed, phone-option, pc-switch, device-wizard, device-step1~3, pair-receive) | app/src/renderer/features/RemoteUpgradeNotice.tsx, workspace/WorkspaceSwitcher.tsx, workspace/WorkspaceWizard.tsx + wizard.ts(what/where/prep/connect 4단계 이미 있음), workspace/PairParts.tsx | ① 마법사 1~3단계를 큰 고르기 카드·'준비했어요' 체크로 다시 그림, 꽉 찼을 때 '목록에서 하나 빼고 계속' ② pair-receive: 연결 코드 남은 시간·코드 복사/새로/끄기 + 받는 쪽 직접 입력을 한 창 좌우(폰 위아래)로 ③ pc-switch: PC별 '처리 대기 n' 글자 배지·'! 연결 끊김 · 어제부터' ④ phone-changed/phone-option 문구·3단계 방법 | PC별 끊긴 시각을 화면에 넘기는지 확인 필요(main/peer/peerStore.ts·peerManager.ts); 연결 코드 만료 시각을 렌더러에 넘기는지 확인 필요(main/peer/pairing.ts); phone-option 실제 내용 확인 필요 | 없음 | 큼 |
| dlg-system ③ 데모데이·장면 내보내기·기타 (demoday, demoday-open, demoday-empty, scene-export, feedback, help, path-sheet) | app/src/renderer/features/DemoStage.tsx·DemoStageHost.tsx, GalleryPage.tsx(DemoDayBar), sceneExport/SceneExport.tsx·useSceneExport.ts, FeedbackButton.tsx, HelpMenu.tsx, path-sheet(작업 폴더 고르기)는 대응 파일 확인 필요 | ① 데모데이 열기 확인 창 새로 만듦(결과물 수·직원·발표 순서 3줄·약 n분) + 빈 상태 창 ② 발표장을 본문 자리에만(위 막대·아래 탭 안 가림) ③ 녹화는 작은 판 '0:12 / 최대 1:00', 실패 '저장하지 못했어요 + 다른 폴더 고르기'(pickFolder 이미 있음) ④ 피드백 창에 보낼 오류 목록, 도움말 서랍 폰 시트 | 데모데이 미리보기 IPC 새로: 지금 office.ts runDemoDayNow→runDemoDay는 바로 시작하고 빈 경우 단체방 글만 올림 → demoEntries(수·직원·순서) 돌려주는 handler(officeHandlers.ts) 추가; path-sheet의 '최근 폴더 · 누가 언제 씀'은 데이터 출처 확인 필요 | 1649 | 큼 |
| onboarding (welcome, account, account-fail, practice-pick/run/done, tour, hint, empty-office, account-banner, alert-line) | app/src/renderer/features/Onboarding.tsx, Tutorial.tsx, CoachTour.tsx, FirstHint.tsx, ProviderBanner.tsx, AlertBar.tsx | ① 첫 실행 PC 가운데 560 / 폰 전체 화면, 환영에 연습 회사 직원 소개·1/4 단계 ② AI 계정: '계정이 없어요 · 만드는 법', 다른 AI 접기, 실패 화면 + '로그인 창 다시 열기' ③ 연습 끝 화면을 버튼 하나('첫 직원 데려오고 일 맡기기') + '코인 +300'으로 ④ 둘러보기 4장(CoachTour CHAPTERS) → 6장(결과물·지식 추가), 힌트 버튼 '닫기' | 시안의 Gemini 줄은 앱에 없음(shared/types.ts AiProvider = 'claude' \| 'codex') → 빼거나 새 공급자(확인 필요); 그 밖에 없음 | 없음 | 보통 |
| desktop ① 메뉴바 (tray, tray-sub, stop-all, tray-actions) | app/src/main/tray.ts, trayMenu.ts, index.ts(stopAll·quickTask·setRemoteEnabled·installUpdate의 dialog.showMessageBox) | ① 메뉴 순서·문구를 시안대로(요약 '끝낸 일·진행 중·확인 필요', '확인 필요 n건 ▸' 하위에 영향 한 줄 + 승인/반려/사무실에서 열기) ② 자동 승인 하위 '끄기/1시간만/오늘 18시까지/매일 근무시간 밖/모든 결재 맡기기…' (지금 1·4·8·12시간 + 매일 + '완전 자율' 체크) ③ 확인 창 3종(클립보드 할 일·휴대폰 켜기·새 버전)과 모두 멈추기 점 목록 문구 ④ 아이콘 옆 🤖 → '자동' 표시 | main 쪽 작업: 자동 승인 '오늘 18시까지' 계획 종류가 shared/autoApprove.ts AutoApprovePlan에 있는지 확인 필요(AUTO_HOURS=[1,4,8,12]만 확인); '모든 결재 맡기기'는 지금 setAutoFull 바로 켬 → 확인 창 추가; 메뉴 영향 한 줄용 결재 영향 요약 값 확인 필요 | 없음 | 보통 |
| desktop ② 컴퓨터 알림·OS 확인 창 (notify, peer-view, link-open, already-running) | app/src/main/index.ts(office.on('notify')·askViewGrant), office.ts emit('notify') 약 20곳, artifacts.ts(링크 열기 확인), dataLock.ts(quitForDataLock), shared/i18n(notify.* 키) | ① 알림 19종 제목/내용을 fill-spec §4-3 쉬운 말로(지금 키: attention·question·approval·report·planConfirm·processConfirm·processDone·meetingDecision·planHeld·planUsage·autoSummary·helpNotify·helpDeclined·reserve.missed·levelUp·stowedTitle·remoteChange·stopAllTitle·peer.view) ② 화면 보기 요청 창 문구(거절/허락) ③ 링크 열기 창: 주소 가운데 생략 + '모르는 주소면 열지 마세요' ④ 중복 실행 창 문구 | 없음(문구만). 참고: 알림 16 '보관'은 office.ts:964 레벨업 때 자리 없어진 가구를 서랍에 넣는 알림(fill-spec 확인 필요 해소) | 없음 | 보통 |
| desktop ③ 바탕화면 비서 (pet, pet-panel) | app/src/main/petWindow.ts, app/src/renderer/deskPet/PetPanel.tsx(1127줄), PetCharacter.tsx, PetBadge.tsx | ① 펼침 창 폭 360·구역 순서: 자동 승인 배지 → 확인 필요(줄마다 영향 한 줄 + 반려/승인) → 새로 끝난 일 n건 + 결과 열기 → '누구에게 말할까요?' 고르기 + 입력 + 보내기 → '최근 대화' 접기 → 캐릭터 숨기기/AI Office 열기 ② 말풍선 상태 3종 문구 ③ 새 토큰(유리·라이트) 적용 | '새로 끝난 일' 목록이 펫 창 store로 오는지 확인 필요; 결재·답하기·보내기는 있음(pet:decide·sendChat) | 없음 | 보통 |
| desktop ④ 다른 PC 사무실 창 (pc-window) | app/src/main/workspace/index.ts(창 만들기·titleBarOverlay PC 색), workspaceWindows.ts | ① 다른 PC 창 맨 위를 PC 색 띠로 + '집 PC의 사무실을 보고 있어요 · 여기서 한 일은 집 PC에서 일어나요' ② 창 제목 '집 PC · AI Office' | 없음(PC 색은 이미 넘김). 띠를 그리는 렌더러 파일 확인 필요 | 없음 | 작음 |
| phone-app (qr, pick-pc, connecting, fail) | android/app/src/main/java/com/claudeoffice/remote/ui/Onboarding.kt(Start·Scanner·Connecting·Connected), PcPicker.kt(지금 PcBar 칩/시트), ManualConnect.kt, StateScreens.kt; PC 쪽 app/src/renderer/features/connect/ConnectSection.tsx·RemoteSection.tsx; app/src/renderer/mobile/bridge.ts | ① QR 화면에 단계 목록 + 아래 고정 '코드 직접 입력'/'나중에 할게요' ② PC 고르기를 전체 화면 라디오 목록(켜짐/꺼짐·처리 대기·마지막 연결)으로 ③ 연결 중 단계 표시('PC에서 허락 기다리는 중') + '연결 그만두기', 실패 원인 화면(QR 만료) + 새 QR/이전 연결 ④ PC 쪽 QR 카드(남은 시간·직접 입력 코드)·연결 기기 목록·승인 창 | 새로: 새 폰 연결 때 PC에서 승인/반려 받는 단계(지금 main/remote/auth.ts는 코드 맞으면 바로 연결, 승인 단계 없음); 연결 실패를 PC 화면에 띠로 알리는 이벤트; QR 유효 시간(시안 5분)을 코드에서 어디서 정하는지 확인 필요(auth.ts의 WINDOW_MS 10분은 실패 횟수 창이라 QR 시간이 아님); PC 꺼짐·마지막 연결 시각이 PcInfo에 있는지 확인 필요(pending은 있음); 1659 '휴대폰 앱이 답하지 않아요'는 bridge.ts bridge_timeout 문구 | 1659 | 큼 |

### '다음 차례' 77줄 중 3단계에 넣은 줄 (17줄)

651, 744, 960, 989, 1003, 1109, 1110, 1111, 1112, 1140, 1146, 1170, 1197, 1202, 1514, 1649, 1659

- 페이지별: meeting 651 · dlg-team(회의 결과) 744 · staff 960 · org 989 · dlg-team(팀 만들기) 1003 · staff-tools(도구 탭) 1109~1112 · manuals 1140, 1146 · knowledge 1170 · report 1197, 1202 · updates 1514(dlg-system 업데이트 창과 공유) · dlg-system(장면 내보내기) 1649 · phone-app 1659
- 나머지 60줄은 3단계 대상이 아닌 페이지 몫: inbox(181, 187, 190), staff-panel(226, 227, 232~234), results(394), chat 단체방 세부(455~536), dlg-team room-new(581, 582, 584), quickchat(621, 622), secretary 확인·첨삭·결재 카드(807~863).

### 3단계 추천 작업 순서 (묶음 5개)

1. **목록+상세 읽기 화면** — staff, org, report, manuals, knowledge, payroll. 모두 '목록 320 + 상세 + 넓은 PC 오른쪽 칸' 같은 배치라 틀 부품을 한 번 만들고 돌려 씀. 백엔드는 작음: org 프로젝트 보관(`Lab` 보관 표시·db 열·IPC), `Manual` 고친 시각, payroll 보류 한 건만 시작 API·`HeldItem` 대기 시각. 다음 차례 960·989·1140·1146·1170·1197·1202 함께 처리.
2. **사무실·성장·직원 창** — office(지도+직원 목록 배치·회사 레벨 줄·외관·꾸미기 도구 줄), shop(자금→코인·도감·칭호·내역·벽지), shell 남은 것(⌘K "찾기·비서에게 묻기"·자동 승인 배지 문구·데모데이 띠·코인 칩), dlg-hire(3단계 재배치·퇴사 확인 창·생김새·내보내기 폴더), dlg-system ①(레벨업 코인). 백엔드는 `pack:exportStaff` 경로 인자 정도. 먼저 확인: 레벨 '끝낸 업무 n건' 환산 규칙(지금은 xp 기준).
3. **회의·팀·일정·매뉴얼 창·직원 도구** — meeting, dlg-team(회의 결과·팀 만들기·일 시키기), schedule, dlg-knowhow, staff-tools. 백엔드가 가장 큰 묶음: schedule 실행 이력 테이블·조회 API·실패 원인·놓친 예약, staff-tools 바뀐 파일 쉬운 요약 생성, `createTeam` 같은 이름 막기. 다음 차례 651·744·1003·1109~1112.
4. **설정·업데이트·연결·첫 실행** — settings(5분류·고급 접기·window.confirm 5곳 앱 안 창), updates, dlg-system ②(기기 추가 1~3단계·pair-receive), onboarding, phone-app(안드로이드 Kotlin). 백엔드: 연결 통로 충돌 '자동으로 고치기' IPC, `InstallStatus` 바이트·내려받기 취소 IPC, 새 폰 연결 PC 승인 단계(`main/remote/auth.ts`)·QR 유효 시간 확인. 먼저 확인: 시안 '특별 테마 카드'·Gemini 줄(앱에 없음)은 빼는 쪽으로 대표 확인. 다음 차례 1514·1659.
5. **앱 창 밖·데모데이** — desktop ①~④(메뉴바 메뉴·자동 승인 하위·확인 창, 알림 19종 문구, 바탕화면 비서 펼침 창, 다른 PC 창 띠), dlg-system ③(데모데이 열기·빈 상태·장면 내보내기). 백엔드: 데모데이 미리보기 IPC(지금 `runDemoDayNow`는 바로 시작), '모든 결재 맡기기' 확인 창(`setAutoFull`), '오늘 18시까지' 자동 승인 종류 확인. 다음 차례 1649.

### 참고 (확인하면서 나온 것)

- 알림 16번 '보관'(fill-spec 확인 필요)은 레벨업 때 자리 없어진 가구를 서랍에 넣는 알림(`app/src/main/office.ts:964`).
- 퇴사 `fire()`는 이미 결재 취소·업무 담당 비우기를 함(`office.ts:1076·1094`) → 퇴사 확인 창 문구 근거.
- 코인 내역 최대: 코드 `LEDGER_MAX=300`, 시안 '200건'. 지식 최대 `KNOWLEDGE_MAX=500`.
- shell에서 업무 모드 스위치·상점 배지·'다시 연결됐어요' 알림·자동 승인 배지는 이미 있음(문구만 남음).
