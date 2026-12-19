# 중간 보고 카드에 '검토 완료' 버튼 넣기 — 조사·요구 정리 (정리드 전달용)

2026-12-19 김기획. 코드는 고치지 않음. 줄 번호는 `feature/v2-new-features` 기준.

## 1. 한 줄 결론
- 버튼이 없는 까닭은 **고장이 아니라 일부러 뺀 것**이다. `StepReportCard` 주석: "확인할 일이 아니라 버튼이 없다 (대표 결정 12-06)". 이번 대표 요청이 그 결정을 바꾼다.
- 결재 정보는 **이미 이어져 있다.** 중간 보고 메시지에는 `taskId`(단계 카드 id)가 들어 있고, 앱 뒤쪽 `reactChat(messageId, 'like')`는 이어진 카드가 `review`면 `done`으로 옮긴다. 결재함 '검토 완료'와 같은 `updateTask(id, { status: 'done' })` 경로다.
- 그래서 **화면 쪽(renderer) 작업만으로 된다.** 앱 뒤쪽(main)·통로 추가 없음.

## 2. 지금 어떻게 돌아가나
| 무엇 | 어디 | 내용 |
|---|---|---|
| 결재함 '결과 검토' 목록 | `app/src/shared/todayQueue.ts:58` | `status === 'review'`인 카드 전부 (기획의 단계 카드 포함) |
| 결재함 [검토 완료] | `app/src/renderer/features/today/PendingDetail.tsx:1029` `ReviewDetail.complete` | `window.office.updateTask(task.id, { status: 'done' })` + 알림 `pending.toast.reviewed` |
| 보드·업무방 [검토 완료] | `app/src/renderer/features/work/BoardCard.tsx:60` `markReviewed(task)` | 같은 `updateTask` + 알림 `wk.toast.reviewed` (재사용 가능) |
| 완료 보고 카드 [확인했어요] | `app/src/renderer/features/ChatExtras.tsx:289` `ReportCard` | `window.office.reactChat(m.id, 'like')` |
| `reactChat` | `app/src/main/office.ts:7908` | 메시지에 `reaction` 기록 + 이어진 카드가 `review`면 `updateTask(done)` |
| `updateTask` 뒤처리 | `app/src/main/office.ts:5191` | 단계 카드면 `advancePlan(parentId)` 호출 (기획 진행은 그대로 이어짐) |
| 중간 보고 종류 정하기 | `app/src/main/office.ts:2456` `reportMetaFor` | 아래 3절 |
| 중간 보고 그리기 | `app/src/renderer/features/ChatPage.tsx:943` → `ChatExtras.tsx:280` `StepReportCard` | 버튼(foot) 없음 |
| 카드에 보고 적기 | `app/src/main/office.ts:2440` `noteCardReport` | 담당이 끝내며 올린 보고를 `task.reportChat = { chatId, room }`로 적음 |

- 중간 보고는 `threadOnly`(`shared/taskThread.ts:87`)라 **단체방 안 업무 대화방**에 보인다. PC·폰 모두 같은 `ChatPage`를 쓴다.

## 3. 중간 보고(`reportKind: 'step'`)는 두 종류
| 종류 | `taskId`가 가리키는 카드 | 그 카드 상태 | 버튼 |
|---|---|---|---|
| A. 기획 단계 카드의 보고 (`t.parentId` 있음) | 단계 카드 자신 | 보통 `review` (완전 자율이면 바로 `done`) | **보임** |
| B. 리더가 delegate로 맡긴 팀원의 보고 | 리더의 카드(부모) | `doing` | **숨김** (검토 대상 아님) |

- 착수 보고(`start`)는 대상 아님. 버튼 없음 유지.

## 4. 요구사항 (구현 규칙)
### 4-1. 보일 조건 — 전부 참일 때만 [검토 완료] 버튼
1. `reportKindOf(m) === 'step'`
2. `m.taskId`의 카드가 있고 `status === 'review'`
3. 그 카드의 마지막 보고가 이 메시지다: `task.reportChat?.chatId === m.id`. `reportChat`이 없는 옛 카드는 `m.from === task.assigneeId`이면 통과.
   (다시 요청으로 보고가 여러 번 온 경우 옛 보고에는 버튼을 달지 않기 위함)
4. 업무방이 읽기 전용이 아니다 (`ThreadContext.isReadOnly`가 아님 — `ReportCard`의 `canAct`와 같음)
5. `m.isPractice`가 아니다 (연습 보고는 지금처럼 버튼 없음)

### 4-2. 처리됨 표시 — 버튼 대신 초록 한 줄
- 조건: 위 1·3이 참이고 카드 `status === 'done'`이며 `wasReviewed(task)`(`shared/todayQueue.ts:180`)가 참.
- **메시지의 `reaction`이 아니라 카드 상태로 판단한다.** 그래야 결재함·보드에서 눌러도 여기에 '검토 완료'로 보인다.
- 표시는 `RoomCard`의 `done` 칸 재사용. 시각은 `doneAtOf(task)`와 같은 방식(`history`의 마지막 `done`)으로.
- 완전 자율로 자동 통과한 단계(검토 칸을 안 거침 → `wasReviewed` 거짓)는 아무 표시도 하지 않는다. 지금과 같음.
- 되돌리기(확인 취소) 링크는 넣지 않는다.

### 4-3. 그 밖의 경우 — 지금과 같음 (버튼·표시 없음)
B 종류, 카드가 지워짐, `doing`·`todo`(다시 요청 중), 착수 보고.

### 4-4. 누르면
- `markReviewed(task)`(`BoardCard.tsx:60`)를 부른다. 결재함과 같은 `updateTask` 경로이고 알림·실패 처리가 이미 들어 있다.
- 누르는 동안 버튼 비활성(두 번 누르기 방지). 실패하면 다시 누를 수 있게 푼다 (`roomWork/controls.tsx:216` 방식).
- `reactChat`은 쓰지 않는다 (반응 기록이 따로 남아 상태가 둘이 되는 것을 피함).

### 4-5. 버튼 구성·위치
- `StepReportCard`의 `RoomCard`에 `foot` 추가: **[검토 완료]**(기본 버튼, `size="sm"`) 하나 + 아래 글 링크 **'업무 카드 열기'**(`openWorkCard(m.taskId)`, `talk.card.openCard`).
- '다시 요청'은 이번 범위에서 넣지 않는다 (결재함·카드에서 가능).
- 폰 폭: `RoomCard` foot이 이미 줄바꿈·최소 폭 처리(`flex-wrap`, `flex-[1_1_120px]`)를 한다. 글 링크는 `max-md:min-h-11` 유지.

### 4-6. 글 (4개 언어) — `app/src/shared/i18n/dict/v2talk.ts`에 추가
| 키 | ko | en | ja | zh |
|---|---|---|---|---|
| `talk.card.reviewDone` | 검토 완료 | Mark reviewed | 確認完了 | 审阅完成 |
| `talk.card.reviewedAt` | 검토 완료 · {time} | Reviewed · {time} | 確認完了 · {time} | 已审阅 · {time} |

결재함 `pending.review.done`·`pending.badge.reviewDone`과 같은 낱말이다. 영·일·중은 기존 문구를 따랐고 원어민 검수는 없음.

### 4-7. 주석 고치기
`StepReportCard` 주석의 "확인할 일이 아니라 버튼이 없다 (대표 결정 12-06)"를 새 규칙(12-19 대표 요청)으로 바꾼다.

## 5. 구현 안내
- 보일지 판단은 순수 함수로 뺀다. 예: `shared/taskReportLink.ts`에 `stepReviewStateOf(m, task): 'ask' | 'done' | null`. `StepReportCard`는 `useOffice`로 카드를 찾아 이 함수만 부른다.
- 자동 시험(`app/scripts/*.test.mts`, `pnpm test`) — 위 함수에 대해:
  1. A 종류 + `review` + 마지막 보고 → `'ask'`
  2. 같은 카드가 `done` + 검토 이력 있음 → `'done'`
  3. `done`인데 검토 이력 없음(자동 통과) → `null`
  4. B 종류(카드 `doing`) → `null`
  5. 옛 보고(`reportChat.chatId`가 다른 메시지) → `null`
  6. 카드 없음·착수 보고·연습 → `null`
- 화면 확인(사본 앱): 중간 보고에서 누름 → 결재함 '결과 검토'에서 사라지고 완료·보관에 '검토 완료'. 반대로 결재함에서 누름 → 업무방 카드가 '검토 완료 · 시각'으로 바뀜. PC 1400폭·폰 폭 캡처.

## 6. 확인 필요 / 남은 문제
- **폰 미리보기(`renderer/mobile/preview/threadFake.ts`)**: 중간 보고 가짜 데이터에 `review` 상태 단계 카드가 이어져 있는지 확인 못 함. 캡처용으로 한 건 필요할 수 있다.
- **완료 보고 카드(`ReportCard`)도 같은 어긋남이 있다**: 결재함에서 검토 완료해도 방의 완료 보고 카드에는 [확인했어요] 버튼이 남는다(`reaction`만 봄). 이번 범위 밖. 같은 방식(카드 상태로 판단)으로 나중에 맞출 수 있다.
- 대표가 단계 카드를 검토 완료하지 않아도 기획은 다음 단계로 간다(`planHandoff.ts` `isFinished`가 `review`도 끝난 것으로 봄). 이 버튼은 결재함 건수를 줄이는 용도이고 진행을 막거나 풀지 않는다.
- 리더가 취합 보고를 올리면 남은 단계 카드는 자동으로 완료가 된다. 그때 카드에 '검토 완료 · 시각'이 뜬다(검토 칸을 거쳤으므로). 대표가 직접 누르지 않은 것도 같은 글로 보이는 점은 결재함 배지와 같은 동작이다.
