# 업무 보드 — 나머지 개선 항목(3~10) 상세 기획

- 작성: 2026-12-19 김기획 (상위 업무 2/9단계, 코드 안 고침)
- 앞 문서: [동시 진행·검토 생략 규칙](./plan-parallel-skip-review.md) (항목 1·2). 이 문서는 그 문서를 고치지 않고 항목 3~10만 다룬다.
- 읽은 코드: `app/src/main/sessionRotate.ts`, `main/hired.ts`(`send`·`rotateIfLong`·시작 지시문 조립 486줄), `main/office.ts`(`teamContext`·`refDocsFor`·`assignTask`·`workDirOf`·위임/업무 올리기/기획 도구·알림 `emit('notify')`·`scheduleTimer`), `main/workStatus.ts`, `main/db.ts`(업무 저장), `shared/workWait.ts`, `shared/todayQueue.ts`, `shared/taskRequests.ts`, `shared/refDocs.ts`, `shared/knowledge.ts`, `shared/roleLabel.ts`, `shared/types.ts`(`Task`·`WorkStatus`·`TaskHistoryNote`), `shared/i18n/dict/staff.ts`·`main.ts`·`workStatus.ts`, `renderer/features/work/NewTaskDialog.tsx`·`BoardCard.tsx`·`WorkStatusChips.tsx`, `today/PendingDetail.tsx`

## 0. 한눈에

| # | 항목 | 결론 | 앱 동작이 바뀌나 |
|---|---|---|---|
| 3 | 일 크기별 길 | 한다 — 리더 안내문 규칙 + 기획의 선택 값 `size` | 꼬리표·리더 경고만 (막지 않음) |
| 4 | 줄 긴 직원 알림·옮기기 제안 | 한다 — 줄 3건 또는 30분 | 알림·제안만, 옮기기는 사람 클릭 |
| 5 | 같은 검사 반복 줄이기 | **한다** — 단, 작업 폴더 안 파일이 아니라 **앱이 맡아 두는 기록 + 도구 1개** | 기록 있으면 지시문에 1~2줄 |
| 6 | 프로젝트 요약 카드 | **하지 않는다** — 대신 작은 보완 2개만 | 문구 2개, 참고 문서 자동 후보 |
| 7 | 지시 구조화 | 한다 — `doneWhen`·`checkHow` 선택 값 | 값이 있을 때만 지시문에 붙음 |
| 8 | 완료 보고 증거 | 한다 — 안내문 + '증거 없음' 작은 표시 | 표시만, 거절 없음 |
| 9 | 대표 답 대기 따로 보이기 | 한다 — 표시는 이미 있음, 문구 통일 + 60분 재알림 | 알림 1회 추가 |
| 10 | 병목 보기 | 한다 — `task.history`로 계산 | 상세에 한 줄, 카드에 '다시 N번' |

**공통 원칙**
- 값·표시가 없으면 지금과 완전히 같게 움직인다. 옛 카드에는 새 표시를 달지 않는다.
- 앱은 알리기만 한다. **자동 이동·자동 거절·자동 재지시는 만들지 않는다.**
- 새 계산은 모두 `shared/`의 순수 함수로 두고 시험한다.

**담당 경계 (같은 파일을 둘이 고치지 않게)**

| 담당 | 맡는 곳 |
|---|---|
| 강백엔 | `shared/*.ts`(새 순수 모듈 포함) · `shared/types.ts` · `main/**` · 직원이 읽는 글 `i18n/dict/staff.ts` · 앱 알림 글 `i18n/dict/main.ts` · `scripts/*.test.mts` 중 shared·main 시험 |
| 정리드 | `renderer/**` · 화면 글 `i18n/dict/v2work.ts`·`v2today.ts`·`workStatus.ts`·`board.ts` · 화면 시험 |

- 정리드는 `shared/types.ts`와 `shared/*.ts`를 고치지 않고 가져다 쓰기만 한다. 이름은 이 문서의 "약속한 이름"을 따른다. 강백엔이 먼저 타입·순수 함수를 저장하고, 정리드가 그 뒤에 화면을 붙인다.
- 폰 원격 화면(`renderer/mobile/remoteOffice.ts`)에 새 입력 값을 넘기는 일은 정리드, 원격 통로(`main/remote/**`)에서 받는 일은 강백엔.

---

## 3. 일 크기별 길

### 목적
작은 일에 기획→디자인→구현→리뷰→품질 확인을 모두 세워 줄과 검토 대기가 쌓이는 것을 막는다.

### 검토 생략(항목 2)과의 구분
- **가벼운 길 = 단계 수를 줄인다.** (계획을 올릴 때 리더가 정함)
- **검토 생략 = 있는 단계의 결과를 리더 검토 없이 넘긴다.** (앞 문서)
- 작은 일은 1단계라 그 단계가 곧 마지막 단계다. 마지막 단계는 검토 생략이 안 되므로, **작은 일도 리더가 결과를 확인하고 완료 보고를 쓴다.** 두 규칙은 서로 부딪치지 않는다.
- 12-09 결정("작은 일이어도 계획부터")은 그대로다. 작은 일은 한 단계짜리 계획을 올린다.

### 동작 규칙 — 크기 판단 (리더가 정함)

| 크기 | 이런 일 | 계획 모양 |
|---|---|---|
| 작음 | 한 직원이 한 번에 끝냄 · 결과물 1개 · 쉽게 되돌림 (문구·색·순서, 문서·조사, 작은 고침) | **1단계.** 리뷰·품질 확인 단계 없음. 리더가 결과를 확인 |
| 중간 | 담당 2~3명, 또는 화면·동작이 바뀜 | **2~4단계.** 리뷰와 품질 확인 중 **일 성격에 맞는 하나만**: 화면이 바뀌면 화면 확인(디자인 검수 또는 품질 확인), 앱 뒤쪽 처리·자료가 바뀌면 코드 리뷰 |
| 큼 | 여러 화면·자료 구조 변경, 5단계 이상, 되돌리기 어려움 | 기획→(디자인)→구현→리뷰→품질 확인 전체 |

- **무조건 '큼'으로 보는 일:** 자료 삭제·이전, 로그인·권한, 결제·외부 전송, 새 버전 내보내기. 리뷰와 품질 확인을 둘 다 넣는다.
- **판단이 안 서면 한 단계 큰 쪽.**
- **겹침 의심이면 순서대로:** 두 단계가 같은 파일·같은 화면·같은 자료를 건드릴 수 있으면 `parallel`을 붙이지 않는다. "겹치지 않는다"고 말할 수 있을 때만 동시 표시.

### 앱 쪽 (선택 값 하나)
- `propose_plan`에 `size?: 'small' | 'medium' | 'large'`. 저장은 `TaskPlan.size`. 안 적으면 지금과 같다.
- 앱은 어긋날 때 **리더에게만 도구 답으로 알린다(승인은 막지 않음):**
  - `small`인데 단계가 2개 이상 → "작은 일로 표시했는데 단계가 N개예요."
  - `large`인데 리뷰·품질 확인 단계가 없음 → "큰 일인데 리뷰·품질 확인 단계가 안 보여요."
  - 리뷰·품질 확인 단계 가리기는 앞 문서의 `canSkipReview`가 쓰는 낱말 판정을 같이 쓴다.
- 승인 카드에 크기 꼬리표를 보여 준다.

### 기본값
없음(숫자 기준 없음). 단계 수 기준(1 / 2~4 / 5 이상)은 안내문의 눈대중이다.

### 문구

화면 (정리드, `v2work.ts` 또는 승인 카드가 쓰는 dict)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `plan.size.small` | 작은 일 | Small job | 小さな仕事 | 小任务 |
| `plan.size.medium` | 보통 일 | Medium job | 中くらいの仕事 | 中等任务 |
| `plan.size.large` | 큰 일 | Big job | 大きな仕事 | 大任务 |
| `plan.size.smallHint` | 한 단계로 끝내고 리더가 확인해요 | One step, checked by the lead | 1段階で終え、リーダーが確認します | 一步完成，由负责人确认 |

직원이 읽는 글 (강백엔, `staff.ts`)

| 키(안) | ko (en·ja·zh는 같은 뜻으로 옮김) |
|---|---|
| `staff.tool.plan.size` | 일 크기: small(한 직원·한 단계) · medium(2~4단계) · large(전체 절차). 모르면 비워 두세요 |
| `staff.tool.plan.sizeSmallMany` | 작은 일로 표시했는데 단계가 {n}개예요. 한 단계로 줄이거나 크기를 고치세요. (승인은 그대로 진행됩니다) |
| `staff.tool.plan.sizeLargeNoCheck` | 큰 일인데 리뷰·품질 확인 단계가 안 보여요. 넣을지 다시 보세요. (승인은 그대로 진행됩니다) |

리더 안내문 추가분 (`staff.leadGuide`의 "작은 일이어도 예외 없이…" 줄 바로 뒤, 앞 문서 7절 초안 다음)

```
일 크기에 맞게 단계를 정하세요(size에 적습니다):
- 작음(한 직원이 한 번에, 결과물 하나, 쉽게 되돌림): 한 단계. 리뷰·품질 확인 단계를 따로 두지 말고 결과를 직접 확인하세요.
- 중간(담당 2~3명이거나 화면·동작이 바뀜): 2~4단계. 리뷰와 품질 확인은 일 성격에 맞는 하나만 — 화면이 바뀌면 화면 확인, 뒤쪽 처리·자료가 바뀌면 코드 리뷰.
- 큼(여러 화면·자료 구조 변경, 되돌리기 어려움): 기획→구현→리뷰→품질 확인 전체.
- 자료 삭제·이전, 로그인·권한, 외부 전송, 새 버전 내보내기는 크기와 상관없이 리뷰와 품질 확인을 둘 다 넣으세요.
- 판단이 안 서면 한 단계 큰 쪽으로. 두 단계가 같은 파일·화면·자료를 건드릴 수 있으면 parallel을 붙이지 말고 순서대로 하세요.
```

### 파일 경계
- 강백엔: `shared/types.ts`(`TaskPlan.size`), `shared/planHandoff.ts` 또는 새 `shared/planSize.ts`(`planSizeWarnings(size, subtasks)`), `main/office.ts` propose_plan 입력·도구 답, `staff.ts`.
- 정리드: `PlanCard.tsx`·`PendingDetail.tsx`·`TaskCardDialog.tsx`의 기획 머리에 꼬리표, 화면 dict.

### 자동 시험 (`scripts/planSize.test.mts`)
- [ ] `size` 없음 → 경고 없음, 저장된 기획에 `size` 칸 없음
- [ ] `small` + 1단계 → 경고 없음 / `small` + 2단계 → `smallMany`
- [ ] `large` + 리뷰·품질 확인 단계 있음 → 경고 없음 / 없음 → `largeNoCheck`
- [ ] 모르는 값은 무시(없음과 같음)

### 완료 기준
- [ ] `size` 없는 기획은 승인 카드·진행이 지금과 같다
- [ ] 경고가 나와도 기획은 그대로 올라가고 승인된다
- [ ] 리더 안내문 4개 언어에 크기 규칙이 들어갔다
- [ ] 승인 카드 꼬리표 캡처(PC 1400·1024, 폰 390)

---

## 4. 줄 긴 직원 알림·옮기기 제안

### 목적
한 직원에게 일이 몰려 뒤 카드가 오래 기다리는 것을 대표가 일찍 알고, 클릭 한 번으로 덜 바쁜 직원에게 옮길 수 있게 한다. (줄 서는 시간 평균 46분)

### 지금 동작 (확인함)
- 담당이 바쁘면 `assignTask`가 `taskQueue`에 세우고, 카드 상태는 '진행 중'이 된다. 이때 알림 "순서를 기다리고 있어요"(`notify.queued`)가 한 번 간다.
- 줄에 선 시각은 어디에도 남지 않는다. `taskQueue`는 메모리에만 있고 `db.ts`에 저장하지 않는다(앱을 다시 켜면 줄이 사라진다).
- 직원을 복사하는 '분신'은 **외부 Claude 창 전용**(`forkExternal`)이다. 고용한 직원에게는 분신 기능이 없다.

### 동작 규칙
1. **줄 길이** = 그 직원의 시작 전 카드 수 (`taskQueue` + 인터넷 끊김 보관 줄, 취합 차례 항목은 빼고 센다).
2. **알림 조건** (둘 중 하나):
   - A. 줄이 **3건 이상**이 되는 순간.
   - B. 줄 맨 앞 카드가 줄 선 지 **30분**을 넘김.
3. **알림 횟수:** 직원마다 조건 A는 줄이 2건 이하로 내려갔다 다시 3건이 될 때까지 한 번. 조건 B는 카드마다 한 번. 같은 직원 알림은 **30분에 한 번**을 넘지 않는다.
4. **확인 시점:** A는 줄 세울 때, B는 기존 `scheduleTimer`가 돌 때 같이 본다(새 타이머 없음).
5. **옮기기 제안:** 알림과 함께 후보를 최대 2명 보여 준다.
   - 후보 = 직무 값(`Staff.role`, 앞뒤 공백 뺀 글자)이 **똑같고**, 지금 쉬는 중이고, 줄이 비었고, 연습 직원·빠른 대화 임시 직원이 아닌 직원. 같은 팀·프로젝트 직원을 앞에 둔다.
   - 후보가 없으면 제안 없이 알림만 한다. **분신 제안은 넣지 않는다**(고용 직원용 분신 기능이 없음 — 요구사항의 '분신으로 옮기기'는 이번에 뺌).
6. **옮기기는 사람 클릭으로만.** [OO에게 옮기기]를 누르면 줄에 선 그 카드를 기존 담당 바꾸기(`updateTask`의 `assigneeId` + `assignTask`)로 옮긴다. 앱이 스스로 옮기지 않는다.
7. **옮길 수 있는 카드:** 아직 시작 안 한 줄 선 카드만. **기획의 하위 카드는 제안에서 뺀다**(담당이 기획에 적혀 있어 바꾸면 기획과 어긋남). 하위 카드가 걸리면 알림 글에 "리더가 계획을 고쳐 올릴 수 있어요"만 적는다.
8. **줄 선 시각:** 줄 항목에 `queuedAt`을 넣는다(메모리). 카드가 실제로 시작할 때 `task.history`에 `{ state: 'working', note: 'started' }` 줄을 더한다(`noteTaskHistory`, 새 까닭 값 `'started'`). 이 줄은 항목 10이 '줄 기다림'과 '작업'을 가르는 데 쓴다.
9. 표시·알림을 끌 설정은 따로 만들지 않는다. 업무 모드(`isWorkMode`)여도 이 알림은 보낸다(일에 관한 알림).

### 기본값 (조정안)
| 값 | 기본 | 근거 |
|---|---|---|
| `LINE_ALERT_COUNT` | 3건 | 요구 기본값 유지. 2건은 평소에도 흔해 알림이 잦다 |
| `LINE_ALERT_WAIT_MS` | 30분 | 요구 기본값 유지. 작업 중앙값 3~4분의 약 8배 |
| `LINE_ALERT_COOLDOWN_MS` | 30분 | 같은 직원 알림 되풀이 막기 (새로 정함) |
| 후보 수 | 2명 | 알림 글이 길어지지 않게 (새로 정함) |

값은 `shared/lineAlert.ts`의 상수로 두고, 설정 화면은 만들지 않는다.

### 문구

앱 알림 (강백엔, `main.ts`)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `notify.lineLong` | {name}에게 일이 {n}건 밀려 있어요 | {name} has {n} jobs waiting | {name}に仕事が{n}件たまっています | {name} 有 {n} 件任务在排队 |
| `notify.lineSlow` | '{title}'이(가) {time}째 순서를 기다려요 | "{title}" has waited {time} for its turn | 「{title}」が{time}順番を待っています | “{title}”已排队等了 {time} |
| `notify.lineBodyMove` | {to}는 지금 쉬는 중이에요. 눌러서 옮길 수 있어요. | {to} is free now. Tap to move it. | {to}は今手が空いています。タップで移せます。 | {to} 现在有空，点一下即可转交。 |
| `notify.lineBodyNone` | 같은 역할의 쉬는 직원이 없어요. 순서를 바꾸거나 그대로 둘 수 있어요. | No free teammate with the same role. You can reorder or leave it. | 同じ役割で手の空いたスタッフがいません。順番を変えるか、そのままにできます。 | 没有同岗位的空闲员工。可以调整顺序或保持不变。 |
| `notify.lineBodyPlan` | 기획에 묶인 단계라 여기서 옮길 수 없어요. 리더가 계획을 고쳐 올릴 수 있어요. | This step belongs to a plan, so it can’t be moved here. The lead can revise the plan. | 企画の段階なのでここでは移せません。リーダーが計画を直して出せます。 | 这是规划中的步骤，无法在此转交。负责人可以修改计划。 |

화면 (정리드)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `wk.line.chip` | 줄 {n}번째 · {time} 기다림 | #{n} in line · waited {time} | {n}番目 · {time}待ち | 排第 {n} · 已等 {time} |
| `wk.line.moveTo` | {name}에게 옮기기 | Move to {name} | {name}に移す | 转给 {name} |
| `wk.line.moved` | {name}에게 옮겼어요 | Moved to {name} | {name}に移しました | 已转给 {name} |
| `wk.line.keep` | 그대로 두기 | Leave it | そのままにする | 保持不变 |

### 파일 경계
- 강백엔: 새 `shared/lineAlert.ts` — `lineAlertOf({ queue, now, lastAlertAt, wasLong })`(알릴지·어느 조건), `moveCandidates(card, staff, queues)`(후보 최대 2명) · `main/office.ts` `assignTask`(줄 항목 `queuedAt`, 조건 A), `scheduleTimer`(조건 B), 줄에서 시작할 때 `'started'` 기록 · `shared/types.ts`(`TaskHistoryNote`에 `'started'`, 스냅샷에 `lineAlerts?: { staffId, taskId, since, candidates: string[] }[]`) · `main.ts`.
- 정리드: `BoardCard.tsx`의 차례 기다림 표시(이미 있는 `isWaitingTurn` 자리)에 칩, 오늘 화면(`TodayPage.tsx`)이나 직원 패널에 제안 줄 + [옮기기] 버튼(기존 `window.office.updateTask` 사용), 화면 dict.

### 자동 시험 (`scripts/lineAlert.test.mts`)
- [ ] 줄 2건·20분 → 알림 없음
- [ ] 줄 3건이 되는 순간 → A 알림, 4건이 돼도 다시 안 알림, 2건으로 내려갔다 3건 → 다시 알림
- [ ] 맨 앞 카드 30분 초과 → B 알림 1회, 같은 카드로 다시 안 알림
- [ ] 쿨다운 30분 안에는 A·B 어느 쪽도 다시 안 알림
- [ ] 취합 차례 항목은 줄 길이에 안 들어감
- [ ] 후보: 같은 직무·쉬는 중·줄 빔만, 연습·임시 직원 제외, 최대 2명, 같은 팀 먼저
- [ ] 기획 하위 카드 → 후보 빈 목록 + `plan` 사유
- [ ] 기존 `enqueue`·`todayQueue` 시험이 그대로 통과

### 완료 기준
- [ ] 줄이 2건 이하이고 30분 안이면 지금과 똑같다(새 알림·표시 없음)
- [ ] 앱이 카드를 스스로 옮기는 코드가 없다(옮기기는 버튼 핸들러에서만)
- [ ] 사본 앱에서 한 직원에게 카드 3장 → 알림 1번, 후보 버튼으로 옮기면 새 담당이 바로 시작
- [ ] 캡처(PC 1400·1024, 폰 390) — 칩으로 카드 글이 잘리지 않는지

---

## 5. 같은 검사 반복 줄이기 — **한다**

### 목적
구현 직원 → 리뷰 직원 → 품질 확인 직원이 **같은 저장 번호에서** 코드 오류 검사·전체 자동 시험을 각자 다시 돌리는 시간을 줄인다.

### 판단 근거 (코드로 확인한 것)
- 지금 앱에는 "이 저장 번호에서 이미 통과했다"를 다음 직원에게 알려 주는 길이 **없다.** 새 업무 카드를 받으면 `send(..., fresh=true)` → `rotateIfLong`이 문맥 2만 토큰만 넘어도 새 대화로 시작하고, 넘어가는 것은 **직전 보고 4,000자**뿐이다. 다른 직원에게는 그것도 없다. 기획 단계에서는 `askHandoff`가 앞 단계 결과 글을 붙이지만, 저장 번호와 맞는지는 아무도 확인하지 않는다.
- 이 저장소의 자동 시험 파일은 300개가 넘는다(`app/scripts/*.test.mts`). 전체를 세 번 돌리면 그만큼 기다린다.
- 앱에는 이미 저장 번호를 읽는 부품이 있다(`main/review.ts` `headCommit`, `work.reviewCommit`). 새 부품이 거의 필요 없다.
- **확인 못 함:** 실제로 같은 저장 번호에서 검사를 몇 번 되풀이하는지는 세지 않았다. 효과 크기는 추정이다. → 구현 첫머리에 강백엔이 `log` 표에서 `npm test`·`tsc` 호출을 세어 본다(완료 기준에 넣음). 되풀이가 거의 없으면 안내문 규칙만 남기고 도구는 만들지 않는다.

### 방식 결정 — 작업 폴더 안 파일이 아니라 "앱이 맡아 두는 기록"
작업 폴더에 파일을 두는 규약은 쓰지 않는다. 이유:
1. 폴더를 정하지 않은 직원은 홈 폴더에서 돈다(`workDirOf` → `source: 'none'`). 파일 위치를 서로 맞추기 어렵다.
2. 같은 폴더를 여러 직원이 쓰면 기록 파일이 저장(커밋)에 섞이거나 서로 덮어쓴다(12-10 사고와 같은 종류).
3. 직원이 저장 번호를 손으로 적으면 틀리거나 옛 결과를 옮겨 적을 수 있다(12-10 품질 확인 보고 사고). **저장 번호는 앱이 직접 읽어 찍어야** 믿을 수 있다.

그래서: 직원은 도구로 "통과했다"만 알리고, **저장 번호·깨끗한지 여부는 앱이 git으로 직접 확인해** 앱 자료 폴더에 적는다.

### 기록 규약

**저장 위치:** `<앱 자료 폴더>/check-records.json` (작업 폴더 밖, 저장소에 안 섞임)

**한 줄의 모양**
```json
{
  "root": "/Users/…/ai-office",
  "commit": "dd116a8d…(전체 40자)",
  "kind": "typecheck",
  "command": "npx tsc --noEmit",
  "passed": true,
  "summary": "오류 0",
  "staffId": "…",
  "staffName": "정리드",
  "at": 1766100000000
}
```
- `kind`: `typecheck`(코드 오류 검사) · `test`(전체 자동 시험) · `lint` · `build`(설치 파일 만들기 전 묶기). 넷뿐이다. 일부만 돌린 시험은 기록하지 않는다.
- `root`: `git rev-parse --show-toplevel` 결과. `commit`: `git rev-parse HEAD`.
- 같은 `root + commit + kind`는 최신 한 줄만 둔다. 전체 200줄, 7일 지난 줄은 지운다.

**기록 조건 (도구 `record_check`)**
- 입력: `kind`, `command`, `passed`, `summary?`(120자), `folder?`(없으면 직원 작업 폴더).
- 앱이 확인: git 저장소인가 → 아니면 거절. **저장 안 한 변경(추적 중인 파일)이 있으면 거절**하고 "저장한 뒤 돌린 결과만 기록해요"라고 답한다. (`git status --porcelain --untracked-files=no`가 비어야 함)
- `passed: false`도 적는다(다음 직원이 "실패한 상태"임을 알게). 단, 반복 생략은 통과 기록에만 적용.

**기록이 '쓸 수 있다'의 뜻 (`validChecks`)**
- 같은 `root`, **지금 HEAD와 같은 `commit`**, `passed: true`, 24시간 안.
- 지금 그 폴더에 저장 안 한 변경이 없을 것(앱이 지시를 보낼 때 다시 확인).
- 하나라도 어긋나면 기록이 없는 것으로 본다.

**직원에게 전달**
- 업무 카드·기획 단계를 맡길 때(`assignTask`, `askHandoff`), 그 일의 폴더에 쓸 수 있는 기록이 있으면 지시 끝에 붙인다. 없으면 아무것도 안 붙인다.
- 폴더 정하기: 직원이 정한 폴더(`ownCwd`) → 없으면 카드 프로젝트의 폴더(`lab.cwd`) → 둘 다 없으면 붙이지 않음.
- 직원 안내문에 규칙을 넣는다(아래 문구).

**역할별 규칙**
- 구현 직원: 저장한 뒤 마지막에 한 번 돌리고 `record_check`로 알린다. 고친 게 없으면 다시 돌리지 않는다.
- 리뷰 직원: 기록이 있으면 전체 검사를 다시 돌리지 않는다. 보고에 "검사 기록 인용(누가·언제·저장 번호)"이라고 적는다.
- 품질 확인 직원: 기록이 있으면 **같은 명령의 전체 재실행만** 건너뛴다. 직접 써 보는 확인·바뀐 부분 시험은 그대로 한다.
- 누구든 기록이 없거나, 파일을 고쳤거나, 결과가 의심되면 다시 돌린다.

### 기본값
| 값 | 기본 |
|---|---|
| 유효 시간 | 24시간 |
| 보관 | 200줄·7일 |
| 종류 | typecheck · test · lint · build |

### 문구 (강백엔, `staff.ts` — 직원이 읽는 글)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `staff.checks.guide` | 코드 오류 검사·전체 시험은 저장(커밋)한 뒤 마지막에 한 번만 돌리고, 통과하면 mcp__office__record_check로 알리세요. 지시에 [검사 기록]이 붙어 있고 그 뒤로 파일을 고치지 않았으면 같은 검사를 다시 돌리지 말고 보고에 기록을 인용하세요. | Run the type check and full tests once at the end, after committing, and report a pass with mcp__office__record_check. If the instruction carries a [Check record] and you have not changed files since, do not rerun the same check; cite the record in your report. | 型チェックと全体テストはコミット後、最後に一度だけ実行し、通ったら mcp__office__record_check で知らせてください。指示に［検査記録］が付いていて、その後ファイルを直していなければ、同じ検査をやり直さず報告に記録を引用してください。 | 类型检查和全量测试请在提交后、最后只跑一次，通过后用 mcp__office__record_check 告知。如果指示里带有［检查记录］且之后没有改过文件，不要重跑同一检查，在汇报中引用该记录即可。 |
| `staff.checks.found` | [검사 기록] 저장 번호 {commit}에서 이미 통과: {list} | [Check record] Already passed at commit {commit}: {list} | ［検査記録］コミット {commit} で通過済み: {list} | ［检查记录］提交 {commit} 已通过：{list} |
| `staff.checks.item` | {kind}({name}, {ago}) | {kind} ({name}, {ago}) | {kind}（{name}、{ago}） | {kind}（{name}，{ago}） |
| `staff.checks.kind.typecheck` | 코드 오류 검사 | type check | 型チェック | 类型检查 |
| `staff.checks.kind.test` | 전체 시험 | full tests | 全体テスト | 全量测试 |
| `staff.checks.kind.lint` | 코드 규칙 검사 | lint | リント | 代码规范检查 |
| `staff.checks.kind.build` | 묶기(빌드) | build | ビルド | 构建 |
| `staff.tool.check.desc` | 방금 돌린 코드 오류 검사·전체 시험 결과를 남긴다. 저장 번호는 앱이 직접 읽는다. 저장 안 한 변경이 있으면 기록되지 않는다. | Record the result of a type check or full test run you just did. The app reads the commit itself. Nothing is recorded while there are uncommitted changes. | 今実行した型チェック・全体テストの結果を残す。コミット番号はアプリが読む。未コミットの変更があると記録されない。 | 记录刚跑完的类型检查或全量测试结果。提交号由应用读取。有未提交的更改时不会记录。 |
| `staff.tool.check.saved` | 기록했어요 · {kind} · 저장 번호 {commit} | Recorded · {kind} · commit {commit} | 記録しました · {kind} · コミット {commit} | 已记录 · {kind} · 提交 {commit} |
| `staff.tool.check.dirty` | 저장 안 한 변경이 있어 기록하지 않았어요. 저장(커밋)한 뒤 돌린 결과만 기록해요. | Not recorded: there are uncommitted changes. Only results run after committing are recorded. | 未コミットの変更があるため記録しませんでした。コミット後に実行した結果だけ記録します。 | 有未提交的更改，未记录。只记录提交后运行的结果。 |
| `staff.tool.check.noRepo` | 저장소(git) 폴더가 아니라 기록하지 않았어요. | Not recorded: this folder is not a git repository. | git リポジトリではないため記録しませんでした。 | 该文件夹不是 git 仓库，未记录。 |

화면 문구는 없다(대표 화면에 새 표시 없음).

### 파일 경계
- 강백엔만: 새 `shared/checkRecords.ts`(`validChecks(records, { root, head, isClean, now })`, `upsertCheck`, `pruneChecks`, `checksLine`) · 새 `main/checkStore.ts`(파일 읽기·쓰기, git 확인은 `main/review.ts` 재사용) · `main/office.ts`(`record_check` 도구, `assignTask`·`askHandoff`에 한 줄 붙이기) · `main/hired.ts` 486줄 조립에 `staff.checks.guide` 추가 · `staff.ts`.
- 정리드: 없음.

### 자동 시험 (`scripts/checkRecords.test.mts`)
- [ ] 같은 root·HEAD·통과·24시간 안·깨끗함 → 쓸 수 있음
- [ ] HEAD가 다름 / 실패 기록 / 24시간 지남 / 지금 저장 안 한 변경 있음 → 없음
- [ ] 같은 root+commit+kind는 최신 한 줄로 바뀜
- [ ] 200줄·7일 넘으면 오래된 것부터 지움
- [ ] 짧은 번호·전체 번호가 섞여도 같은 저장 번호로 봄(`reReviewOf`와 같은 규칙)
- [ ] `checksLine`: 기록 0개면 빈 글(지시문에 아무것도 안 붙음)
- [ ] 깨진 파일·모르는 칸은 무시하고 빈 목록

### 완료 기준
- [ ] (먼저) 강백엔이 `log` 표에서 같은 날 같은 폴더의 `npm test`·`tsc` 호출 수를 세어 보고에 적었다. 되풀이가 거의 없으면 도구 없이 안내문만 적용하고 그 사실을 보고한다
- [ ] 기록이 없으면 지시문·화면이 지금과 같다
- [ ] 저장 안 한 변경이 있을 때 기록·인용이 둘 다 안 된다(사본 앱의 임시 저장소로 확인)
- [ ] 저장 번호가 바뀌면 옛 기록이 지시문에 안 붙는다
- [ ] 시작 지시문 길이가 `PROMPT_MAX`(8,000자)를 넘지 않는다

### 남는 위험
- 추적하지 않는 새 파일(저장 전 새 시험 파일 등)은 '깨끗함' 판정에 안 잡힌다. 저장 뒤에만 기록하게 한 규칙으로 줄인다.
- 직원이 거짓으로 `passed: true`를 보낼 수 있다. 앱은 명령을 대신 돌리지 않는다(시간·사용량 때문). 품질 확인 직원의 직접 확인으로 받친다.
- 환경 차이(Node 버전 등)로 사람마다 결과가 다를 수 있다. 의심되면 다시 돌리는 규칙으로 둔다.

---

## 6. 프로젝트 요약 카드 — **하지 않는다** (작은 보완 2개만)

### 조사 결과 — 직원이 일을 시작할 때 이미 받는 것
| 받는 것 | 어디서 | 크기 |
|---|---|---|
| 이름·직무, 말투 규칙, 팀·프로젝트 이름·**목표**·일하는 곳 | `hired.ts` 486줄 + `teamContext` | 전체 8,000자 상한(`PROMPT_MAX`), 업무 지침은 4,000자 상한 |
| 참고 문서 **경로 목록** (개인·팀·프로젝트, 최대 15개) | `refDocsFor` → `refDocsPrompt` | 경로만, 내용은 안 넣음 |
| 작업 폴더의 `CLAUDE.md` | 대화 엔진이 스스로 읽음 | 파일 크기만큼 |
| 관련 지식 창고 3건 | `assignTask` → `knowledgeBrief` | 600자 |
| 직전 보고 | `rotateIfLong` → `handoffText` | 4,000자 |
| 기획서·앞 단계 결과·리더 검토 메모 | `askHandoff` | 단계마다 |

### 하지 않는 이유
1. **겹친다.** 프로젝트 요약이 할 일(목표·구조·규칙 알려 주기)은 프로젝트 목표 + `CLAUDE.md` + 참고 문서 + 지식 창고가 이미 나눠 하고 있다. 손으로 쓴 요약 카드는 `CLAUDE.md`를 하나 더 만드는 것과 같다.
2. **자리가 없다.** 시작 지시문은 8,000자에서 잘린다. 요약 카드를 넣으면 뒤에 붙는 업무 지침(직원 성격·규칙)이 잘릴 수 있다.
3. **자동으로 만들면 돈이 들고 낡는다.** 앱이 AI로 요약을 만들면 사용량이 들고, 코드가 바뀔 때마다 다시 만들어야 한다. 낡은 요약은 틀린 길로 이끈다.
4. **직원이 문서를 다시 읽는 진짜 까닭은 따로 있다.** 아래 두 가지이고, 둘 다 요약 카드 없이 고칠 수 있다.

### 대신 하는 보완 2개
**(가) "먼저 다 읽어라"는 문구를 고친다.** 지금 참고 문서 안내는 "작업 전에 아래 참고 문서를 먼저 읽고"이고, 새 대화 안내는 "프로젝트 문서(CONTEXT·SPEC·변경 기록)를 다시 읽으세요"다. 이 저장소의 `CONTEXT.md`는 21,000자다. 매번 통째로 읽게 만드는 문구다.

| 키 | 지금(ko) | 바꿀 글(ko) |
|---|---|---|
| `staff.refdocs.intro` | 작업 전에 아래 참고 문서를 먼저 읽고(Read) 그 방식을 따르세요. 이 문서들은 결재 없이 읽을 수 있습니다. | 아래 참고 문서의 방식을 따르세요. 이번 일과 관련된 부분만 찾아 읽고(큰 문서는 통째로 읽지 않기), 이 대화에서 이미 읽은 문서는 다시 읽지 않습니다. 이 문서들은 결재 없이 읽을 수 있습니다. |
| `staff.rotate.intro` | …이전 대화의 자세한 내용은 기억나지 않으니, 필요하면 프로젝트 문서(CONTEXT·SPEC·변경 기록)와 업무 카드를 다시 읽으세요. | …이전 대화의 자세한 내용은 기억나지 않습니다. 아래 직전 보고와 이번 지시로 충분하면 바로 시작하고, 모자란 부분만 프로젝트 문서에서 찾아 읽으세요. |

en·ja·zh도 같은 뜻으로 옮긴다:
- en `staff.refdocs.intro`: Follow the approach in the reference documents below. Read only the parts relevant to this job (do not read large documents in full), and do not re-read a document you have already read in this conversation. You can read these without approval.
- ja: 下の参考文書のやり方に従ってください。今回の仕事に関係する部分だけ探して読み（大きな文書を丸ごと読まない）、この会話で既に読んだ文書は読み直しません。これらの文書は承認なしで読めます。
- zh: 请遵循下列参考文档的做法。只查阅与本次任务相关的部分（不要通读大文档），本次对话中已读过的文档不要重读。这些文档无需审批即可阅读。
- en `staff.rotate.intro`(뒤 문장): You do not remember the details of the earlier conversation. If the last report and this instruction are enough, start right away; look up only what is missing in the project documents.
- ja: 以前の会話の詳細は覚えていません。下の直前の報告と今回の指示で足りれば、すぐ始めてください。足りない部分だけプロジェクト文書で探して読んでください。
- zh: 你不记得之前对话的细节。如果下面的上次汇报和本次指示已经足够，请直接开始；只在项目文档中查找缺少的部分。

**(나) 폴더를 정하지 않은 직원에게 프로젝트의 `CLAUDE.md` 경로를 알려 준다.** 폴더를 정하지 않은 직원은 홈 폴더에서 돌아서(`workDirOf`) 프로젝트 폴더의 `CLAUDE.md`를 엔진이 읽어 주지 않는다. 이 직원에게만, 소속 프로젝트에 일하는 곳(`lab.cwd`)이 있고 그 안에 `CLAUDE.md`가 **실제로 있으면** 참고 문서 목록 맨 앞에 그 경로를 넣는다(내용은 안 넣음, 기존 15개 상한 안에서). 폴더를 정한 직원과 `CLAUDE.md`가 없는 프로젝트는 지금과 같다.

### 기본값
없음.

### 파일 경계
- 강백엔만: `staff.ts`(두 키 4개 언어), `main/office.ts` `refDocsFor`(프로젝트 `CLAUDE.md` 후보 넣기 — 순수 부분은 `shared/refDocs.ts`에 `labGuideDocs(labs, hasOwnCwd, exists)`).
- 정리드: 없음.

### 자동 시험
- [ ] `scripts/refDocs.test.mts`: 폴더 정한 직원 → 추가 없음 / 폴더 없는 직원 + `lab.cwd/CLAUDE.md` 있음 → 맨 앞에 1개 / 파일 없음 → 추가 없음 / 이미 등록된 경로면 중복 없음 / 15개 상한 유지
- [ ] `scripts/sessionRotate.test.mts`·`i18n.test.mts` 그대로 통과(문구만 바뀜)

### 완료 기준
- [ ] 요약 카드·AI 요약 호출을 만들지 않았다
- [ ] 두 문구가 4개 언어로 바뀌었다
- [ ] 폴더 정한 직원의 시작 지시문은 문구 말고 달라진 게 없다

### 확인 못 함
- 문구를 바꾼 뒤 직원이 실제로 덜 읽는지는 써 봐야 안다. 구현 뒤 한 주 동안 업무 카드의 사용량(`task.usage`)을 전과 비교하는 것을 권한다(이번 범위 밖).

---

## 7. 지시 구조화 (완료 기준·확인 방법)

### 목적
"어디까지 하면 끝인지"와 "어떻게 확인하는지"를 지시에 따로 적어, 직원이 덜 하거나 더 하는 일과 다시 요청을 줄인다.

### 동작 규칙
1. 새 선택 값 두 개: **`doneWhen`(완료 기준)**, **`checkHow`(확인 방법)**. 각 500자까지, 앞뒤 공백을 빼고 비면 없는 것으로 본다.
2. 받는 곳:
   - 화면 새 업무 창: '완료 기준(선택)' 칸 하나 (`doneWhen`만).
   - 직원 도구: `add_task`(`doneWhen?`, `checkHow?`), `delegate`(`doneWhen?`, `checkHow?`), `propose_plan`의 단계(`subtasks[].doneWhen?`, `checkHow?`).
   - 폰 원격·비서의 업무 만들기: 같은 값을 그대로 넘긴다(화면 칸은 새 업무 창과 같은 화면 조각을 쓰면 같이 생긴다).
3. 저장: `Task.doneWhen?`, `Task.checkHow?`. 기획 단계는 `PlanSubtask`에 두고, 하위 카드를 만들 때 카드로 옮긴다.
4. **값이 있으면 직원 지시문에 항상 붙인다.** `assignTask`가 만드는 글에서 설명(`detail`) 바로 뒤:
   ```
   ## 완료 기준
   {doneWhen}

   ## 확인 방법
   {checkHow}
   ```
   `delegate`는 지시 글 끝에 같은 모양으로 붙인다. 값이 없으면 제목도 안 붙는다.
5. 다시 요청(`reworkTask`)·줄에서 시작·이어 하기에서도 같은 값이 다시 붙는다(카드에 저장돼 있으므로).
6. 대화방에서 바로 한 지시에는 칸이 없다. 대신 **단체방 지시 규칙**을 리더 안내문에 넣는다: 리더는 단체방 지시를 받으면 일을 맡기기 전에 목표·범위·완료 기준 3줄로 정리해 적고, 팀원에게 맡길 때 `doneWhen`에 완료 기준을 넣는다.
7. 화면: 카드 상세에 '완료 기준' 줄을 보여 준다(값이 있을 때만). 보드 카드 겉에는 아무것도 더하지 않는다.
8. 앱은 완료 기준을 채웠는지 검사하지 않는다(거절·재지시 없음). 항목 8의 증거 표시와도 묶지 않는다.

### 기본값
| 값 | 기본 |
|---|---|
| 글자 상한 | 각 500자 |
| 필수 여부 | 선택(비워도 됨) |

### 문구

화면 (정리드, `v2work.ts`)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `wk.new.doneWhen` | 완료 기준 (선택) | Done when (optional) | 完了の基準（任意） | 完成标准（可选） |
| `wk.new.doneWhenPh` | 예: 버튼이 파란색으로 보이고, 폰에서도 글자가 안 잘린다 | e.g. The button is blue and the text isn’t cut off on a phone | 例: ボタンが青く見え、スマホでも文字が切れない | 例如：按钮显示为蓝色，手机上文字也不被截断 |
| `wk.new.doneWhenHint` | 어디까지 하면 끝인지 적어 두면 직원이 덜 헤매요 | Saying what “done” looks like helps staff finish in one go | どこまでで終わりかを書くと、スタッフが迷いません | 写明做到什么算完成，员工更容易一次做好 |
| `wk.card.doneWhen` | 완료 기준 | Done when | 完了の基準 | 完成标准 |
| `wk.card.checkHow` | 확인 방법 | How to check | 確認方法 | 确认方法 |

직원이 읽는 글 (강백엔, `staff.ts`)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `staff.msg.doneWhen` | ## 완료 기준 | ## Done when | ## 完了の基準 | ## 完成标准 |
| `staff.msg.checkHow` | ## 확인 방법 | ## How to check | ## 確認方法 | ## 确认方法 |
| `staff.tool.doneWhen` | 완료 기준: 무엇이 되면 끝인지 (선택, 500자) | Done when: what must be true to call it finished (optional, 500 chars) | 完了の基準: 何ができたら終わりか（任意、500字） | 完成标准：做到什么算完成（可选，500 字） |
| `staff.tool.checkHow` | 확인 방법: 무엇을 돌리거나 보면 확인되는지 (선택, 500자) | How to check: what to run or look at to confirm (optional, 500 chars) | 確認方法: 何を実行・確認すれば分かるか（任意、500字） | 确认方法：运行或查看什么可以确认（可选，500 字） |

`staff.tool.delegate.instruction`은 "맡길 일. 완료 기준은 doneWhen에 따로"로 고친다(4개 언어).

리더 안내문 추가분 (`staff.leadGuide`, 항목 3 추가분 뒤)
```
단체방에서 받은 지시는 일을 맡기기 전에 목표 · 범위 · 완료 기준 세 줄로 정리해 답에 적으세요.
팀원에게 맡길 때는 doneWhen(무엇이 되면 끝인지)과 checkHow(무엇을 돌리거나 보면 확인되는지)를 채우세요. 모르는 것은 지어내지 말고 비워 두세요.
```

### 파일 경계
- 강백엔: `shared/types.ts`(`Task`·`PlanSubtask`·`createTask` 입력), 새 `shared/taskBrief.ts`(`cleanBrief(v)`, `briefBlock({ doneWhen, checkHow })`), `main/db.ts`(업무 표에 칸 2개 — 기존 `ALTER TABLE` 방식), `main/office.ts`(`createTask`, `assignTask`, `delegateFrom`, `add_task`·`delegate`·`propose_plan` 입력, 하위 카드 만들 때 옮기기), `main/remote/**`·`officeApiShape.ts`(값 통과), `staff.ts`.
- 정리드: `NewTaskDialog.tsx`·`newTaskSend.ts`(칸·임시 저장·보내기), `TaskCardDialog.tsx`·`PendingDetail.tsx`(상세 줄), `mobile/remoteOffice.ts`(값 넘기기), `v2work.ts`.

### 자동 시험 (`scripts/taskBrief.test.mts` + 기존 시험)
- [ ] 값 없음·공백만 → 블록 빈 글, 지시문이 지금과 글자 하나 안 다름
- [ ] `doneWhen`만 / `checkHow`만 / 둘 다 → 있는 제목만 나옴
- [ ] 500자 넘으면 500자로 자름
- [ ] 저장했다 다시 읽어도 값이 남음(`dbReopenChild` 방식)
- [ ] 기획 단계의 값이 하위 카드로 옮겨짐
- [ ] 다시 요청 뒤 지시문에도 붙음
- [ ] 옛 카드(칸 없음)를 읽어도 오류 없음

### 완료 기준
- [ ] 칸을 비우고 올린 업무는 지금과 똑같이 보이고 똑같은 지시문이 간다
- [ ] 값을 넣으면 직원이 받은 지시(직원 기록)에서 두 제목이 보인다
- [ ] 새 업무 창 캡처(PC 1400·1024, 폰 390) — 칸이 늘어 버튼이 화면 밖으로 밀리지 않는지
- [ ] 4개 언어 문구

---

## 8. 완료 보고 증거

### 목적
"됐습니다"만 있는 보고를 대표·리더가 한눈에 가려, 확인 없이 넘어가는 일을 줄인다. 앱은 표시만 하고 판단은 사람이 한다.

### 동작 규칙
1. **직원 안내문:** 완료 보고 끝에 '확인한 것'을 적는다 — 저장 번호(코드를 고쳤을 때), 돌린 검사·시험과 결과, 캡처(화면을 바꿨을 때), 만든 파일. 확인하지 못한 것은 '확인 못 함'으로 적는다. 해당 없는 항목은 지어내지 않는다.
2. **앱 감지 (`evidenceOf`)** — 카드가 검토·완료로 갈 때 한 번 계산해 `Task.evidence`에 적는다:

   | 종류 | 있다고 보는 조건 |
   |---|---|
   | `commit` 저장 번호 | 보고 글에 7~40자 16진수 낱말(숫자와 글자가 모두 섞인 것) 또는 `work.reviewCommit`이 일을 시작할 때의 저장 번호와 다름 |
   | `test` 시험 결과 | 보고 글에 검사·시험 낱말(`tsc`, `npm test`, test, 시험, 테스트, 검사, テスト, 测试 등)과 결과 낱말(통과, 실패, pass, fail, ✓, 成功, 通过, 숫자+건/개)이 같은 줄에 있음 |
   | `capture` 캡처 | 이 카드를 하는 동안 `report_image`·`capture_screen`을 썼거나 보고에 그림이 붙음 |
   | `file` 결과 파일 | `task.artifacts`·`task.resultFiles`가 있거나 보고에 파일 경로·주소(`http`)가 있음 |

3. **'증거 없음' 표시 조건 (모두 만족):** `Task.evidence`가 있고(=이 기능 뒤에 끝난 카드) · 네 종류가 **하나도 없고** · 보고 글이 비어 있지 않고 · 카드가 검토 중 또는 완료 · 기획의 상위 카드가 아님(상위 카드는 하위 카드의 증거를 모아 본다 — 하위 중 하나라도 있으면 있음).
4. 표시는 **작은 회색 꼬리표**다. 색으로 경고하지 않는다. 누르면 설명이 나온다. 거절·재지시·알림은 없다.
5. 조사·글쓰기처럼 코드가 아닌 일도 파일·주소가 있으면 증거가 있는 것으로 본다. 질문에 답만 한 카드에 표시가 붙을 수 있다 — 그래서 표시를 약하게 둔다.
6. **리더에게:** 단계 끝 검토 글(`staff.msg.stepReview`)과 취합 글에 증거가 없는 단계를 한 줄로 알려 준다. 리더가 다시 맡길지 정한다.
7. 옛 카드(`evidence` 칸 없음)에는 표시하지 않는다.

### 기본값
| 값 | 기본 |
|---|---|
| 표시 | 켬(설정 없음) |
| 감지 종류 | commit · test · capture · file |

### 문구

화면 (정리드, `v2work.ts`)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `wk.evidence.none` | 증거 없음 | No proof | 証拠なし | 无凭据 |
| `wk.evidence.noneTip` | 보고에 저장 번호·시험 결과·캡처·파일이 안 보여요. 필요하면 '다시 요청'으로 확인을 부탁하세요. | The report shows no commit, test result, screenshot or file. Use “Ask again” if you want it checked. | 報告にコミット番号・テスト結果・スクリーンショット・ファイルが見当たりません。必要なら「再依頼」で確認を頼めます。 | 汇报中没有提交号、测试结果、截图或文件。如有需要，可用“再次请求”让其确认。 |
| `wk.evidence.commit` | 저장 번호 | Commit | コミット | 提交号 |
| `wk.evidence.test` | 시험 결과 | Test result | テスト結果 | 测试结果 |
| `wk.evidence.capture` | 캡처 | Screenshot | スクリーンショット | 截图 |
| `wk.evidence.file` | 파일 | File | ファイル | 文件 |

직원이 읽는 글 (강백엔, `staff.ts`)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `staff.reportProof` | 완료 보고 끝에 '확인한 것'을 적으세요: 저장 번호(코드를 고쳤을 때), 돌린 검사·시험과 결과, 캡처(화면을 바꿨을 때), 만든 파일. 확인하지 못한 것은 '확인 못 함'으로 적고, 없는 것을 지어내지 마세요. | End your completion report with “What I checked”: the commit (if you changed code), the checks and tests you ran with results, a screenshot (if you changed a screen), and files you made. Mark what you could not check as “Not checked”; never invent any. | 完了報告の最後に「確認したこと」を書いてください: コミット番号（コードを直した場合）、実行した検査・テストと結果、スクリーンショット（画面を変えた場合）、作ったファイル。確認できなかったものは「未確認」と書き、ないものを作らないでください。 | 完成汇报的最后请写“已确认的内容”：提交号（改了代码时）、运行过的检查和测试及结果、截图（改了界面时）、生成的文件。没能确认的写“未确认”，不要编造。 |
| `staff.msg.noProof` | 참고: {name}의 보고에는 저장 번호·시험 결과·캡처·파일이 보이지 않습니다. 필요하면 확인을 다시 맡기세요. | Note: {name}’s report shows no commit, test result, screenshot or file. Ask for a check again if needed. | 参考: {name}の報告にはコミット番号・テスト結果・スクリーンショット・ファイルが見当たりません。必要なら確認を頼み直してください。 | 提示：{name} 的汇报中没有提交号、测试结果、截图或文件。如有需要，请再次要求确认。 |

`staff.reportProof`는 `staff.startReport` 옆(시작 지시문)에 붙인다. 8,000자 상한 안인지 확인한다.

### 파일 경계
- 강백엔: 새 `shared/evidence.ts`(`evidenceOf({ result, startCommit, reviewCommit, hasCapture, artifacts, resultFiles })`, `lacksEvidence(task, children)`), `shared/types.ts`(`Task.evidence?: { commit: boolean; test: boolean; capture: boolean; file: boolean }`), `main/office.ts`(끝날 때 계산·저장, 캡처 도구 사용 기억, 검토·취합 글에 한 줄), `main/db.ts`(저장 칸), `staff.ts`.
- 정리드: `BoardCard.tsx`(`UnresolvedChip` 옆 꼬리표), `TaskCardDialog.tsx`·`PendingDetail.tsx`(있는 증거 종류 줄 + 없음 설명), `v2work.ts`.

### 자동 시험 (`scripts/evidence.test.mts`)
- [ ] "됐습니다."만 → 넷 다 없음
- [ ] `dd116a8d` 포함 → commit / `12345678`(숫자만)·`deadbeef` 같은 일반 낱말 처리 규칙대로
- [ ] "npm test 통과 312건" → test / "시험은 못 돌렸습니다" → test 아님
- [ ] 4개 언어 시험 낱말 각각
- [ ] 캡처 도구 사용 → capture / 결과 파일 있음 → file / 주소만 있음 → file
- [ ] `evidence` 칸 없는 옛 카드 → 표시 없음
- [ ] 보고 글 빔 → 표시 없음(항목 2의 '결과 빔' 규칙이 따로 처리)
- [ ] 기획 상위 카드: 하위 중 하나라도 증거 있음 → 표시 없음

### 완료 기준
- [ ] 표시 때문에 카드가 거절·되돌려지거나 직원이 다시 깨워지는 코드가 없다
- [ ] 이 기능 전에 끝난 카드에는 표시가 없다
- [ ] 꼬리표가 회색·작은 글씨이고 카드 제목을 밀어내지 않는다(캡처 PC 1400·1024, 폰 390)
- [ ] 직원 안내문 4개 언어

### 확인 필요
- 캡처 도구(`report_image`·`capture_screen`)를 쓴 사실이 지금 카드에 남는지. 안 남으면 카드를 하는 동안 썼는지를 메모리에 적어 두었다가 끝날 때 넣는다(강백엔 확인).
- 일을 시작할 때의 저장 번호를 지금 어디에 적는지(없으면 `commit`은 보고 글의 번호로만 판정).

---

## 9. 대표 답 대기 따로 보이기

### 목적
"직원이 느린 것"과 "대표 답을 기다리는 것"을 갈라 보여 주고, 답이 오래 안 오면 한 번만 다시 알린다. (검토·확인 대기 평균 42분)

### 지금 동작 (확인함)
- 상태 '대표 응답 대기'(`awaitingUser`)와 시작 시각(`work.waitingSince`)이 이미 있다(`main/workStatus.ts`).
- 화면에 "대표 응답 대기"와 "42분째"가 이미 보인다(`WorkStatusChips.tsx`, `workStatus.waitedFor`).
- 질문·결재가 처음 생길 때 알림이 한 번 간다. **다시 알리는 것은 없다.**
- 단계 기록(`task.history`)에 대기에 들어가고 나온 시각이 남는다.

### 동작 규칙
1. **표시 문구 통일:** 카드·상세의 상태 글을 **"대표님 확인 기다리는 중 · N분"**으로 바꾼다. 계산은 그대로 `waitTime(work.waitingSince, now)`.
2. **시간 분리:** 대기 시간은 작업 시간에 넣지 않는다. 계산은 항목 10의 `taskDurations`가 맡는다(대표 답 대기 구간을 따로 합산).
3. **다시 알림:** 대기가 **60분**을 넘으면 알림을 **한 번** 보낸다.
   - 같은 대기(같은 `taskId` + 같은 `waitingSince`)에는 한 번뿐. 답하고 다시 대기에 들어가면 새로 센다.
   - 확인은 기존 `scheduleTimer`에서. 보낸 기록은 메모리에 둔다(앱을 다시 켜면 60분 넘은 대기에 한 번 더 갈 수 있음 — 받아들임).
   - 여러 카드가 같은 때 넘으면 알림 하나로 묶는다("확인 기다리는 일 N건").
   - 완전 자율 진행 중에는 대표 답 대기가 생기지 않으므로 해당 없음.
4. **대상은 '대표 응답 대기'만.** '검토 중'(끝난 일을 대표가 훑어보는 상태)은 일이 막힌 게 아니라서 다시 알리지 않는다. 시간은 항목 10에서 '확인 대기'로 같이 보여 준다.
5. 알림을 눌러 가는 곳은 기존 질문·결재 알림과 같다(그 직원·그 카드).
6. 자동으로 대신 답하거나 넘기지 않는다.

### 기본값 (조정안)
| 값 | 기본 | 근거 |
|---|---|---|
| `OWNER_WAIT_REMIND_MS` | 60분 | 요구 기본값 유지 |
| 다시 알림 횟수 | 1번 | 요구사항 "한 번 다시 알림" |

`shared/workWait.ts`의 상수로 둔다.

### 문구

화면 (정리드, `workStatus.ts`)

| 키 | ko | en | ja | zh |
|---|---|---|---|---|
| `workStatus.state.awaitingUser` (고침) | 대표님 확인 기다리는 중 | Waiting for your answer | あなたの確認待ち | 等待你确认 |
| `workStatus.ownerWait` (새) | 대표님 확인 기다리는 중 · {time} | Waiting for your answer · {time} | あなたの確認待ち · {time} | 等待你确认 · {time} |

앱 알림 (강백엔, `main.ts`)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `notify.ownerWait` | {name}가 대표님 확인을 {time}째 기다리고 있어요 | {name} has been waiting {time} for your answer | {name}があなたの確認を{time}待っています | {name} 已等你确认 {time} |
| `notify.ownerWaitMany` | 대표님 확인을 기다리는 일이 {n}건 있어요 | {n} jobs are waiting for your answer | あなたの確認を待つ仕事が{n}件あります | 有 {n} 件任务在等你确认 |
| `notify.ownerWaitBody` | {title} | {title} | {title} | {title} |

주의: `workStatus.state.awaitingUser`를 고치면 상태 이름이 길어진다. 좁은 곳(보드 칸 머리·폰)에서 잘리면 그 자리만 옛 짧은 글을 `workStatus.state.awaitingUserShort`로 남겨 쓴다(정리드 판단, 캡처로 확인).

### 파일 경계
- 강백엔: `shared/workWait.ts`(`OWNER_WAIT_REMIND_MS`, `ownerWaitDue(tasks, now, reminded)` — 알릴 카드 목록), `main/office.ts`(`scheduleTimer`에서 호출, 보낸 기록 Set), `main.ts`.
- 정리드: `WorkStatusChips.tsx`·`work/parts.tsx`·`BoardCard.tsx`·`PendingDetail.tsx`의 상태 글, `workStatus.ts`.

### 자동 시험 (`scripts/workStatus.test.mts`·새 `ownerWait.test.mts`)
- [ ] 59분 → 없음 / 60분 → 알림 대상 / 이미 보낸 대기 → 없음
- [ ] 답하고 다시 대기(새 `waitingSince`) → 다시 대상
- [ ] `waitingSince` 없음·이상한 값 → 없음(오류 없음)
- [ ] '검토 중'·'완료' 카드는 대상 아님
- [ ] 여러 건 → 한 번에 묶인 목록
- [ ] 기존 `waitTime`·`waitLabel` 시험 그대로 통과

### 완료 기준
- [ ] 60분 전에는 지금과 알림 횟수가 같다
- [ ] 한 대기에 다시 알림이 한 번만 간다(사본 앱에서 기준을 1분으로 줄여 확인하고 되돌림)
- [ ] 상태 글이 4개 언어로 바뀌고 좁은 화면에서 안 잘린다(캡처 PC 1400·1024, 폰 390)
- [ ] 폰 원격 화면에서도 같은 글이 보인다

---

## 10. 병목 보기

### 목적
한 업무가 어디에서 시간을 썼는지(줄 기다림·작업·확인 기다림)와 몇 번 다시 했는지를 카드에서 바로 본다.

### 지금 동작 (확인함)
- `task.history`에 단계가 바뀐 시각이 최근 50줄 남는다(`appendTaskHistory`). 다시 요청은 `note: 'rework'`로 남는다.
- 상세 화면이 이미 `taskTimeline(task)`로 이력을 그린다(`PendingDetail.tsx`).
- **빈틈:** 줄에 선 카드도 상태가 '진행 중'이라, 기록만으로는 줄 기다림과 실제 작업을 가를 수 없다. → 항목 4의 `'started'` 기록으로 메운다.

### 동작 규칙
1. **계산 (`taskDurations(history, now)`)** — 구간마다 다음 줄까지의 시간을 더한다. 끝나지 않은 카드는 마지막 구간을 지금까지로 센다.

   | 묶음 | 기록의 어느 구간 | 화면 이름 |
   |---|---|---|
   | 기다림 | `queued` 구간 + `working`에 들어간 뒤 `'started'` 줄 전까지(줄 선 시간) | 기다림 |
   | 작업 | `working` 구간(위 줄 선 시간 뺀 것) | 작업 |
   | 대표 답 | `awaitingUser` 구간 | 대표님 확인 |
   | 확인 | `review` 구간 | 확인 기다림 |
   | 다시 | `note: 'rework'` 줄 수 | 다시 N번 |

   `'started'` 줄이 없는 `working` 구간은 통째로 작업으로 센다(옛 카드·바로 시작한 카드).
2. **어디에 보이나**
   - **카드 상세:** 한 줄 "기다림 12분 · 작업 30분 · 대표님 확인 5분 · 확인 기다림 42분 · 다시 2번". 0분인 묶음은 뺀다. 가장 긴 묶음을 굵게.
   - **기획 상위 카드 상세:** 단계 목록의 각 줄 끝에 그 단계의 가장 긴 묶음 하나("작업 30분"). 가장 오래 걸린 단계에 '가장 오래 걸림' 꼬리표.
   - **보드 카드 겉:** '다시 N번'만(1번 이상일 때). 시간은 겉에 안 넣는다(카드가 복잡해짐).
3. 기록이 없는 옛 카드는 아무것도 안 보인다. 기록이 50줄에서 잘린 카드는 "최근 기록만 계산했어요"를 작게 붙인다(첫 줄이 `queued`가 아니고 줄 수가 50이면).
4. 시계가 어긋나 음수가 나오면 0으로. 1분 미만은 기존 '1분 미만' 글(`waitLabel`)을 쓴다.
5. 저장하는 값은 없다. 볼 때마다 계산한다.

### 기본값
| 값 | 기본 |
|---|---|
| 보드 카드 겉 표시 | '다시 N번'만 |
| 굵게 | 가장 긴 묶음 1개 |

### 문구 (정리드, `v2work.ts`)

| 키(안) | ko | en | ja | zh |
|---|---|---|---|---|
| `wk.time.line` | 기다림 {time} | Waited {time} | 待ち {time} | 排队 {time} |
| `wk.time.work` | 작업 {time} | Worked {time} | 作業 {time} | 工作 {time} |
| `wk.time.owner` | 대표님 확인 {time} | Your answer {time} | あなたの確認 {time} | 等你确认 {time} |
| `wk.time.review` | 확인 기다림 {time} | In review {time} | 確認待ち {time} | 待审核 {time} |
| `wk.time.rework` | 다시 {n}번 | Redone {n}× | やり直し {n}回 | 重做 {n} 次 |
| `wk.time.title` | 어디서 시간이 걸렸나요 | Where the time went | どこで時間がかかったか | 时间花在了哪里 |
| `wk.time.longest` | 가장 오래 걸림 | Took longest | 最も時間がかかった | 耗时最长 |
| `wk.time.clipped` | 최근 기록만 계산했어요 | Based on recent history only | 最近の記録だけで計算しました | 仅按最近记录计算 |

### 파일 경계
- 강백엔: `shared/todayQueue.ts` 옆 새 `shared/taskDurations.ts`(`taskDurations(history, now)` → `{ line, work, owner, review, reworks, isClipped }`, `longestOf(d)`), `'started'` 기록은 항목 4에서 넣음.
- 정리드: `TaskCardDialog.tsx`·`PendingDetail.tsx`(상세 한 줄, 기획 단계 줄), `BoardCard.tsx`('다시 N번'), `v2work.ts`.

### 자동 시험 (`scripts/taskDurations.test.mts`)
- [ ] 기록 없음 → 전부 0, 화면 표시 없음
- [ ] queued→working→review→done → 기다림·작업·확인이 구간 그대로
- [ ] working→(started)→review → 줄 선 시간이 기다림으로, 나머지가 작업으로
- [ ] started 줄 없음 → working 전체가 작업
- [ ] awaitingUser 구간이 작업에 안 들어가고 대표 답으로
- [ ] rework 줄 2개 → 다시 2번, 다시 한 뒤 구간도 더해짐
- [ ] 끝나지 않은 카드 → 마지막 구간이 지금까지
- [ ] 시각이 뒤바뀐 기록 → 음수 없이 0
- [ ] 50줄이고 첫 줄이 queued 아님 → `isClipped`
- [ ] `taskHistoryNote.test.mts`: `'started'` 까닭이 저장·복원됨

### 완료 기준
- [ ] 옛 카드에 새 줄이 안 보인다
- [ ] 줄에 섰던 카드의 상세에서 '기다림'이 0이 아니다(사본 앱: 한 직원에게 카드 2장)
- [ ] 대표 답을 기다린 시간이 '작업'에 안 섞인다
- [ ] 상세 캡처(PC 1400·1024, 폰 390) — 한 줄이 길어 꺾일 때 모양

---

## 11. 앞 문서의 "확인 필요" 4건 — 코드로 본 답

| 앞 문서의 물음 | 답 |
|---|---|
| 직무(`Staff.role`) 값의 모양 | 고용 때 고르는 12개 기본 직무는 **한국어 글자 그대로 저장**된다(`roleLabel.ts`의 `ROLE_KEY`: '코드 리뷰어', 'QA' 등 — 언어를 바꿔도 저장값은 한국어). 직접 입력한 직무는 자유 글이다. → 리뷰·품질 확인 가리기는 ① 직무가 정확히 '코드 리뷰어'·'QA'이거나 ② 직무·단계 제목에 낱말(리뷰·검토·QA·품질·검수 / review·QA / レビュー・品質 / 审查·质量 등)이 있으면 그렇다고 본다. ①이 있어 기본 직무는 놓치지 않는다. |
| 폴더를 정하지 않은 직원의 작업 폴더 | 앱은 모른다. `workDirOf`는 직원이 정한 폴더(`ownCwd`)가 없으면 홈 폴더를 주고 `source: 'none'`으로 표시한다. 실제로 어느 폴더에서 일할지는 지시 글에 달렸다. → 같은 폴더 경고는 `ownCwd`끼리, 없으면 카드 프로젝트의 `lab.cwd`로 비교하고, 둘 다 없으면 "모름"으로 보고 경고하지 않는다. |
| 아직 가르지 않은 요청 읽기 | 상위 카드의 `task.requests`에서 `isUnsorted === true`인 줄이 있으면 '가르지 않은 요청 있음'이다(`shared/taskRequests.ts` `makeRequest`·`sortedRequest`, `office.ts` 7342줄에서 붙임). `classify_request`가 가르면 `sortedRequest`가 이 표시를 뗀다. 순수 함수 한 줄이면 된다: `requests.some((r) => r.isUnsorted)`. |
| 새 표시가 기획 저장에 남는지 | 남는다. 기획은 업무 표의 `plan` 칸에 **통째로 JSON 글**로 저장·복원된다(`db.ts` 905·974줄). `PlanSubtask`에 칸을 더하면 따로 손대지 않아도 저장된다. 단, 업무 카드(`Task`) 자체의 새 칸(`doneWhen`·`checkHow`·`evidence`)은 칸별 저장이라 표에 칸을 더해야 한다. |

## 12. 구현 순서 제안 (참고)

1. 강백엔: `types.ts` 새 칸 + 순수 모듈 6개(`planSize`, `lineAlert`, `checkRecords`, `taskBrief`, `evidence`, `taskDurations`) + 시험 → 저장.
2. 강백엔: `office.ts`·`db.ts`·`hired.ts` 연결, `staff.ts`·`main.ts` 문구.
3. 정리드: 화면(새 업무 창 → 카드 상세 → 보드 카드 → 승인 카드 순), 화면 dict.
4. 앞 문서(항목 1·2)와 `office.ts`의 같은 함수(`assignTask`, `askHandoff`, propose_plan)를 건드리므로 **강백엔 한 사람이 차례로** 넣는다. 정리드와는 파일이 안 겹친다.

## 13. 전체 완료 기준 (이 문서 범위)

- [ ] 새 값·표시가 하나도 없는 업무는 지금과 똑같이 움직인다(기존 시험이 고침 없이 통과)
- [ ] 새 시험 파일 6개 + 기존 시험 추가분, `npm test` 실패 0, `tsc --noEmit` 통과
- [ ] 자동 이동·자동 거절·자동 재지시 코드가 없다(한리뷰 확인 항목)
- [ ] 사본 앱(빈 자료, AI 주소 막음): 줄 알림, 60분 재알림(기준을 줄여 확인), 완료 기준 칸, 증거 표시, 시간 한 줄
- [ ] 캡처: PC 1400·1024, 폰 390, 4개 언어 중 한국어 + 글이 가장 긴 언어 하나
- [ ] 이디자 화면 검수, 한리뷰 전체 변경 검토, 오큐에이 회귀(기존 기획·멈춤·취합·결재·알림·줄 서기)
- [ ] 시작 지시문이 8,000자 상한에서 잘리지 않는다(업무 지침 4,000자인 직원으로 확인)

## 14. 가정·확인 필요

**가정**
1. 일 크기는 리더가 정하고 앱은 어긋남만 알린다. 앱이 크기를 스스로 판정하지 않는다.
2. 줄 알림의 '분신으로 옮기기'는 뺐다. 고용 직원용 분신 기능이 없어서다(`forkExternal`은 외부 Claude 창 전용).
3. 기획의 하위 카드는 옮기기 제안에서 뺐다.
4. 검사 기록은 작업 폴더 안 파일이 아니라 앱 자료 폴더에 두고 도구로 받는다(요구사항의 '파일 규약'을 이 모양으로 정함).
5. 60분 다시 알림은 '대표 응답 대기'에만 건다. '검토 중'에는 걸지 않는다.
6. '증거 없음'은 네 종류가 하나도 없을 때만 붙는다. 종류별로 따지지 않는다.
7. 새 업무 창에는 '완료 기준' 칸만 넣고 '확인 방법'은 직원 도구에서만 받는다(기획서 문장 그대로).
8. en·ja·zh 문구는 초안이다.

**확인 필요 (구현 때 강백엔이 볼 것)**
- 같은 저장 번호에서 검사를 되풀이한 실제 횟수(항목 5 착수 조건).
- 캡처 도구 사용 사실과 일 시작 때의 저장 번호가 카드에 남는지(항목 8).
- 앱을 다시 켠 뒤 줄 선 카드가 어떻게 되는지 — `taskQueue`가 저장되지 않아, 다시 켠 뒤에는 줄 알림·'기다림' 계산이 그 카드에서 끊긴다(항목 4·10). 12-07의 "재시작 뒤 19개 그만둠"과 같은 뿌리로 보인다(추정).
- `workStatus.state.awaitingUser`를 쓰는 곳 전부(폰 원격·바탕화면 비서 포함)에서 긴 글이 들어가는지(항목 9).
- `PROMPT_MAX` 8,000자에 지금 얼마나 차 있는지 — 안내문 2개(`staff.checks.guide`, `staff.reportProof`)를 더해도 되는지.

**남은 위험**
- 안내문 규칙(항목 3·5·7·8)은 직원이 안 따를 수 있다. 앱이 강제하지 않기로 했으므로, 효과는 써 보며 확인해야 한다.
- 낱말로 하는 감지(리뷰 단계·시험 결과)는 다르게 쓰면 놓친다. 그래서 감지 결과로는 표시만 하고 막지 않는다.
- 알림이 3종 늘어난다(줄 2종·대표 답 1종). 횟수 제한을 걸었지만, 실제로 귀찮은지는 대표가 써 봐야 안다.
