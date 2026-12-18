# 처음 안내 2.0(2안) — 연습 연결 설계안 ① (최가독: 가독성·재활용 관점)

- 작성: 최가독 (설계만, 코드 수정 없음) · 기준: `feature/v2-new-features` `3c68ced7` · 기획서 11-1·11-2 참고
- 경로는 `app/src/` 기준. 박패턴(유지보수·검증 관점) 안은 보지 않았고, 이 메모는 독립 안이다.

## 0. 결론 먼저

| 질문 | 추천 | 한 줄 이유 |
|---|---|---|
| (a) 가로채기 위치 | **`office.createTask` 맨 앞 한 줄 분기 → `tutorial.takeTask`** (화면 쪽은 손대지 않음) | 화면 코드(`TodayPage.tsx:570`)가 그대로라 파일이 적고, 앱이 이미 쓰는 `takeChat`(`office.ts:6850`)과 같은 모양이다 |
| (b) 가짜 허락 방식 | **연습 전용 저장** (엔진 상태에 id 1개) + `decide` 앞 분기 1개. 촬영용 `demoApprovalIds`는 **쓰지 않고**, "decide 앞에서 가로채는 모양"만 따라 함 | 이름·정리 시점이 연습 엔진 한 곳에 모이고, 촬영용 집합이 가진 "앱 켤 때 결재 복원 통째 건너뛰기" 부작용을 피한다 |

## 1. 사실 확인 (코드에서 직접 읽은 것)

- `assignTask`는 **연습 카드·연습 직원이면 맨 앞에서 그냥 끝낸다**(`office.ts:5126`). 연습 직원은 AI 세션도 없다(`:1233`). 즉 [맡기기]가 `createTask`까지 가도 AI는 안 쓰인다. 가로채기가 빠져도 "사용량 0"이 깨지지는 않고, 가로채기는 "연습 카드·보고를 보이게" 하는 용도다.
- 화면의 [맡기기]는 `window.office.createTask({... assigneeId, start: true})` 한 번(`TodayPage.tsx:570`). 이 이름은 비서(`secretary.ts:64`)·회의 결과물 등 **안쪽 호출자 약 12곳도 같이 쓰는 공용 부품**이다(`office.ts:630, 3828, 3927, 5464, 5492, 5864, 6530, 6544, 7435` 등).
- 화면이 엔진에 말하는 전용 통로가 이미 있다: `tutorialStart/Act/Cleanup`(`officeHandlers.ts:166-168`).
- 허락은 직원의 `s.approvals`(메모리)에 얹으면 알림 줄에 뜬다(`shared/island.ts:71-91`, 연습 직원도 안 거름). 저장은 `persistApproval`을 부를 때만 되므로(`office.ts:2621`), **직접 얹기만 하면 디스크에 남지 않는다.**
- 촬영용 `demoApprovalIds`(`:393`)는 허락 id 집합이지만 네 가지 일을 한꺼번에 맡는다: ①저장 제외(`:2622`) ②**앱 켤 때 진짜 대기 결재 복원을 통째로 건너뜀**(`:2648`) ③닫힐 때 '취소' 기록 생략(`:1592`) ④`decide`에서 "이미 끝난 결재" 오류 면제(`:2050`). 연습에 필요한 것은 사실상 ④와 "눌렸다는 신호"뿐.
- 연습 데이터 정리는 한 함수(`clearPracticeData`, `:5687`)가 직원·카드·회의·랩·팀을 모두 지운다. 직원을 지우면 그 직원 `approvals`도 함께 사라진다(추정: `hired.delete`). 앱을 켤 때 `tutorial.load()`(`main/tutorial.ts:79`)는 저장된 걸음을 이어 가며 "들어올 때 한 일을 한 번 더" 한다.

## 2. 질문 (a) 가로채기 위치

| | A1. `office.createTask` 앞에서 분기 (추천) | A2. 화면 전용 호출 (`tutorialTakeTask` 같은 새 통로) |
|---|---|---|
| 모양 | `createTask` 첫 줄: 담당이 연습 직원이면 `return this.tutorial.takeTask(input)` | `TodayPage`에서 받는 사람이 연습 직원이면 새 `window.office.tutorialXxx`를, 아니면 `createTask`를 부름 |
| 고칠 파일 | `office.ts`(1줄) + `tutorial.ts`(`takeTask`) | 위 둘 + `officeHandlers.ts` + preload·타입 + `TodayPage.tsx` 분기 |
| 읽는 사람 | `takeChat`과 똑같은 모양이라 한 번 보면 이해. 화면은 연습인지 몰라도 됨 | 분기가 화면에 보여 눈에 띄지만, "연습인가?" 판단이 화면·앱 뒤쪽 두 곳에 퍼짐 |
| 재활용 | 기존 호출·기존 화면 그대로. 비서·폰이 우연히 연습 직원에게 맡겨도 같은 길로 감 | 새 통로 하나 추가. 폰·비서 길은 따로 막아야 함 |
| 안전망 | 놓쳐도 `assignTask`가 연습이면 멈춤(AI 0) | 같음 |
| 위험 | `createTask`가 공용 부품(호출자 ~12곳). 조건이 넓으면 엉뚱한 곳이 가로채임. `createPracticeTask`(`:630`)가 내부에서 `createTask`를 다시 부르므로 **무한 반복 위험** | 새 통로를 화면에서 잊고 안 부르면 연습이 안 이어짐(눈에 보임). 화면이 '연습 직원' 정보를 이미 알아야 함(`isPractice`는 받는 목록에 있음) |

**추천: A1.** 이유 — ① 화면 변경은 "맡기기 칸·칩 켜기(11-1)"로 이미 충분히 크므로 가로채기까지 화면에 넣지 않는 편이 읽기 쉽다. ② 이 앱은 사용자 입력 가로채기를 엔진 쪽 한 줄(`takeChat`)로 해 왔다. 같은 모양을 따른다. ③ 새 통로·타입이 없다.

**위험을 줄이는 방법(구현 지침):**
1. 조건은 정확히 `input.assigneeId`가 있고 그 직원이 `isPractice`일 때만. `createPracticeTask`는 담당 없이 만들므로 이 조건에 안 걸린다(주석 한 줄로 이유를 남김).
2. `takeTask`는 `createPracticeTask`로 카드를 만들고 엔진 신호(`taskCreated`)를 보낸 뒤 그 카드를 돌려준다 — 반환 형식은 `Task`로 같음.
3. 비서가 연습 직원 id로 부를 수 있는지는 확인 못 함(받는 사람 목록엔 안 나옴, `quickChat.ts:10`). 걸리더라도 연습 카드로 처리돼 해는 없음.

**A1의 한계:** 공용 부품 첫 줄에 연습 전용 분기가 들어가 "연습 지식이 공용 코드에 샌다"는 비용이 있다. `takeChat`도 같은 비용을 이미 치르고 있어 새로 늘어나는 종류의 부담은 아니다.

## 3. 질문 (b) 가짜 허락 방식

| | B1. `demoApprovalIds` 재사용 | B2. 연습 전용 저장 (추천) |
|---|---|---|
| 모양 | 가짜 허락 id를 촬영용 집합에 넣음. `decide`는 이미 이 id를 "정상"으로 통과시킴 | 엔진 저장 상태(`Saved`)에 `approvalId` 1개. 허락은 연습 직원 `approvals`에 직접 얹음. `decide` 맨 앞에 `if (this.tutorial.takeApproval(id)) return true` |
| 새로 필요한 것 | 그래도 "눌렸다 → 엔진에 `approved`" 연결은 **새 분기가 필요**(이 id가 연습 것인지 촬영 것인지 집합만으로 구분 불가) | `takeApproval` 하나 + `decide` 분기 하나 |
| 읽는 사람 | "촬영용 집합에 연습 id가 왜?"가 헷갈림. 한 집합이 두 용도 | 연습 관련은 `tutorial.ts` 한 곳에 모임. 이름이 뜻을 말함 |
| 부작용 | ②번(앱 켤 때 복원 건너뜀) 조건이 `size`로 걸려 있어, 집합에 값이 남은 채 켜지는 길이 생기면 **진짜 대기 결재가 안 살아남**. ①③도 의도하지 않은 채 따라옴 | 없음. 저장·복원·기록 경로를 아예 타지 않음(직접 얹기라 `persistApproval` 불림 없음) |
| 재활용 | 코드 줄은 최소 | "decide 앞에서 가로채기" 모양만 재활용. 집합 자체는 재활용 안 함 |
| 위험 | 연습 뒤 id가 집합에 남으면 `decide`가 그 id를 '정상'으로 계속 인정(해는 작지만 원인 찾기 어려움) | 전용 정리 코드가 필요(아래) — 하지만 이미 있는 `cleanup`에 한 줄 |

**추천: B2.** 이유 — 한 집합이 "촬영·연습" 두 뜻을 가지면 이름이 거짓이 되고, 앱 켤 때 결재 복원을 건너뛰는 부작용(`:2648`)이 연습에 끌려온다. 연습 전용이 줄 수는 몇 줄 더 늘지만 읽기·검증이 쉽다.

### 가짜 허락이 연습 뒤 남는 문제 — 정리 지점 표

| 언제 | 무슨 일이 일어남 | 지우는 방법 | 자동 시험 |
|---|---|---|---|
| 연습 끝(완료) | 마지막 걸음 뒤 연습 회사 정리는 첫 직원 고용 때(`office.ts:1189`)라 **그 전까지 연습 직원이 남음** | 연습이 끝나는 전환에서 `approvalId`가 비어 있게 함: 허락은 [허용] 눌린 순간 `s.approvals`에서 빼고 `approvalId=null` | 허락 누른 뒤 `approvals`가 비고 `approvalId`가 null |
| 건너뛰기 | 허락 걸음 도중 건너뛰면 허락이 눌리지 않은 채 남을 수 있음(**가장 위험**) | `skipStep`이 허락 걸음을 넘길 때, 또는 걸음 전환 시 `dropApproval`성 정리 호출. 안전하게는 "연습 걸음이 허락 걸음이 아니면 허락 제거"를 **걸음 전환 공통 지점에 한 번만** 둠 | 허락 걸음에서 건너뛰기 → 알림 줄 `ask` 없음 |
| 앱 재시작 | 허락은 메모리라 **사라지는데**, 저장된 걸음은 "허락 기다림"이라 멈춘 연습이 남음 | `tutorial.load()`에서 업무 연습이 허락 걸음이었고 허락이 없으면 `cleanup()`(기획서 완료 기준 "재시작 뒤 연습 카드 안 남음"과 일치). 대안은 `load()`의 "들어올 때 한 일 다시" 규칙으로 허락을 다시 만들어 이어 가기 — 이어 가기가 더 친절하지만 완료 기준과 어긋나 **정리를 추천** | 재시작 흉내(새 엔진 `load()`) 뒤 연습 카드·직원·`approvals` 없음 |
| 고용 직전 | 이미 `cleanup()` 호출(`:1189`) | `clearPracticeData`가 직원을 지워 허락도 사라짐 | 기존 시험에 `approvals` 확인 한 줄 |

**남는 위험 / 확인 못 한 것**
- 가짜 허락이 **OS 알림·폰 푸시·소리**를 내는지는 확인 못 함(`office.ts`에서 결재 알림 호출을 찾지 못했으나 다른 파일 가능성 있음). 구현 때 사본 앱에서 확인.
- 알림 줄이 업무 모드·폰에서도 가짜 허락을 보여 주는지는 기획서 11-9와 같이 "확인 못 함".
- 가짜 허락의 `toolName`·글은 위험하지 않은 연습 글로(기획서 11-2 지침). 사용자가 [허용]을 누르면 `recordApproval` 기록이 남지 않게 B2의 분기가 그 앞에서 끝나야 함(기록에 연습 허락이 남으면 진짜 기록처럼 보임).

## 4. 합친 구현 모양 (참고)

```
TodayPage [맡기기] ─ createTask(assigneeId=연습직원, start)         (화면 변경 없음)
  └ office.createTask 첫 줄: 연습 직원이면 tutorial.takeTask(input)   ← (a)
       ├ port.createPracticeTask → 연습 카드
       ├ 엔진: taskCreated → 가짜 허락 얹기(s.approvals + saved.approvalId)  ← (b)
       └ 보고 3개(시작·단계·끝)는 엔진 타이머가 postPracticeChat으로
알림 줄 [허용] ─ decide(id) 맨 앞: tutorial.takeApproval(id)면 approvals에서 빼고 'approved' 신호, return true  ← (b)
정리: 걸음 전환·cleanup·load()에서 approvalId 비우기
```

## 5. 정리드에게 정해 주실 것

1. (a) A1 추천 — 대안 A2는 화면에 분기를 드러내고 싶을 때. 공용 부품 `createTask`에 연습 분기를 넣는 것이 꺼려지면 A2.
2. (b) B2 추천 — 재활용 쪽(B1)이 줄 수는 적지만 촬영용 부작용(`:2648`)을 끌고 옴.
3. 앱 재시작 시 연습: **정리(추천)** vs 이어 가기. 정리가 기획서 완료 기준과 맞음.

---

# 연습 연결 설계안 ② (박패턴: 유지보수·변경 영향·검증 관점) + 최종 확정

- 작성: 박패턴 · 기준: `feature/v2-new-features` `43030e72` · 코드 수정 없음(설계만)
- 최가독 안(위 0~5절)을 읽고 쓴다. 경로는 `app/src/` 기준.

## 6. 박패턴 안 ② — 두 질문의 답과 최가독 안과의 비교

| 질문 | 박패턴 안 | 최가독 안 | 같은가 |
|---|---|---|---|
| (a) 가로채기 위치 | **A1**: `office.createTask` 첫 줄 분기 → `tutorial.takeTask` | A1 | 같음 |
| (b) 가짜 허락 | **B2**: 연습 전용 저장 + `decide` 맨 앞 분기. 허락은 `addApproval`을 **절대 거치지 않고** 직원 `approvals`에 직접 얹음 | B2 | 같음 (아래 "추가 근거") |
| 정리 시점 | **한 곳**: `Tutorial.persist()` 안에서 "지금 걸음이 허락 걸음이어야만 허락이 있다"를 맞춤(선언식 맞추기) | 걸음 전환 공통 지점 + 끝·`load`·`cleanup`에 각각 | **차이** |
| 재시작 | 진행 중인 업무 연습이면 `load()`에서 `cleanup()` | 정리 추천 | 같음 |

### 6-1. 두 안의 공통점·차이점

- **공통:** A1·B2·재시작 정리. 두 질문의 큰 결론이 같아 갈림길이 없다.
- **차이는 "허락을 언제 지우나"의 구조 하나뿐이다.**
  - 최가독: 연습 끝·건너뛰기·`load`·`cleanup`에서 각각 `approvalId`를 비움 → 지점 4곳, 새 걸음을 추가할 때 지우기를 잊을 수 있음.
  - 박패턴: 허락은 **걸음 정의가 정한다**(`StepDef.approval: true`인 걸음에서만 존재). 상태가 바뀌어 저장될 때마다(`persist`) "있어야 하나/있나"를 비교해 맞춤. 건너뛰기·끝·종료·재시작 어느 길로 걸음이 바뀌어도 같은 한 줄을 지나므로 **누락이 구조적으로 불가능**하다. 대신 `persist`가 "저장 + 허락 맞추기" 두 일을 하게 되는 복잡도가 생긴다(함수 1개·약 12줄 추가).
- 나머지(a 위험 조건, `createPracticeTask` 재호출)는 최가독 확인이 맞다. 아래 6-2에 이유를 더했다.

### 6-2. 추가 근거 (코드에서 읽은 것)

1. **`addApproval`(`office.ts:2713`)을 쓰면 안 되는 이유가 최가독 지적보다 크다.** 그 함수는 ①`persistApproval`(디스크 저장) ②단체방 글 `postChat` ③**OS 알림 `emit('notify')`** ④**`requestEffectGuess`(AI 호출 가능)**까지 한다. 가짜 허락을 이 길로 넣으면 알림·소리가 울리고 "AI 사용량 0"이 깨질 수 있다. 직접 얹기(`s.approvals = [...]`)는 이 네 가지를 모두 피한다. → **OS 알림·소리: 안 남(코드로 확인, 사본 앱 확인은 구현 때)**. 폰 푸시도 같은 `notify` 이벤트를 쓰는 것으로 보이며(추정) 같은 이유로 안 남.
2. **`createTask` 반복 호출 안 됨(확인).** `createPracticeTask`(`office.ts:630`)와 `reviewPracticePlan`(`:5492`)은 둘 다 `assigneeId` 없이 `createTask`를 부른다 → 조건 "`assigneeId`가 있고 그 직원이 `isPractice`"에 걸리지 않는다. 단, `takeTask`가 받은 입력을 `createPracticeTask`에 넘길 때 **`assigneeId`·`start`를 떼고** 넘겨야 한다(안 떼면 자기 자신을 다시 부름).
3. **조건이 안 맞으면 지금 동작 그대로 둔다.** `takeTask`가 `null`(연습 걸음이 아님)이면 `createTask`는 원래 흐름으로 진행 → 지금과 같은 결과(담당이 연습 직원인 일반 카드가 생기고 `assignTask`가 멈춤, `clearPracticeData`가 담당을 비움 `:5691`). 새 위험 없음.
4. **다른 곳이 `approvals`를 읽는 문제(리더 질문 2).** 트레이(`trayMenu.ts:56·83`), 비서(`secretaryCompact.ts:49·55`), 폰 `remotePort.view`가 가짜 허락을 본다. 결정: **거르지 않는다.** 이유 — ①연습은 계정 없이 하므로 비서가 돌 일이 거의 없다 ②트레이·폰 [허용]은 모두 `decide` 맨 앞을 지나 같은 가로채기로 처리돼 해가 없다 ③거르려면 3곳에 `isPractice` 조건을 넣어야 하는데 얻는 이득이 없다. 허락 걸음이 끝나면 위 선언식 맞추기로 곧바로 사라진다. 구현 때 사본 앱에서 트레이에 한 줄 보이는지만 눈으로 확인(확인 못 함 → 구현 단계로).
5. **연습 걸음 입력 검증:** `remote/v2.ts:367` 폰이 보내는 `tutorialAct`는 `type`·`view`만 허용. 새 입력 `resultOpened`가 폰에서 올 일은 없고(연습은 PC에서만) 막혀 있어도 해가 없다 → **손대지 않음.**

## 7. 최종 설계 (정리드가 그대로 따라 구현)

두 안의 결론은 같고, **정리 구조만 박패턴의 "선언식 맞추기"를 채택**한다. 이유: 건너뛰기 도중 누락이 가장 큰 위험(양쪽 합의)이고, 이 구조는 시험 1개로 모든 길을 덮는다. 추가 복잡도는 `persist` 안의 함수 1개뿐이다.

### 7-1. 한눈에

```
[맡기기] createTask(assigneeId=연습직원)
  └ office.createTask 첫 줄 ─ 연습 직원이면 tutorial.takeTask(input) ─ 카드 만들고 'taskCreated' 신호
Tutorial.persist() ─ (저장) + syncApproval(): 걸음이 허락 걸음이면 가짜 허락 얹기, 아니면 빼기
알림 줄/트레이/폰 [허용] ─ office.decide 맨 앞: tutorial.takeApproval(id) → 'approved' 신호, return true
  (recordApproval·log·settleChat·persist·알림 어느 것도 거치지 않는다)
```

### 7-2. 고칠 파일·함수 (위에서 아래 순서로 구현)

| # | 파일 | 함수·위치 | 바꿀 것 |
|---|---|---|---|
| 1 | `shared/tutorial.ts` | `TutorialEvent`(:12) | 새 신호 **`taskCreated` · `approved` · `resultOpened`** 추가 |
| 2 | 〃 | `TutorialInput`(:17) | 입력 **`{ type: 'resultOpened' }`** 추가 (화면이 "결과 열기"를 누를 때) |
| 3 | 〃 | `StepDef`(:55~) | 필드 **`approval?: boolean`** 추가 (그 걸음 동안만 가짜 허락이 있음) |
| 4 | 〃 | `STEPS.task`(:69~) | 업무 대본을 4걸음+기다림으로 교체: `x1`(until `taskCreated`, isMain) → `x2`(until `approved`, isMain, **`approval: true`**, bubbles lead) → `x2wait`·`x3wait`(until `timer`, enter `{kind:'report', step:'start'|'progress'}`·`work start`) → `x4`(until `resultOpened`, isMain, enter `work done`+`{kind:'report', step:'end'}`+`finishTask`) → 끝. 새 효과 종류 `report` 추가(`TutorialEffect`:33). 회의 대본은 그대로 |
| 5 | 〃 | 신규 순수 함수 **`wantsApproval(state): boolean`** | `currentStep(state)?.approval === true`. 한 곳에 두어 단위 시험이 쉽다 |
| 6 | `main/tutorial.ts` | `Saved`(:50)·`EMPTY`(:60) | 필드 **`approvalId: string \| null`** (기본 null) |
| 7 | 〃 | `TutorialPort`(:30) | 추가: **`addPracticeApproval(staffId, approval: Approval): void`**(직원 `approvals`에 직접 얹기+`scheduleEmit`, `persistApproval`·`postChat`·`notify` 안 부름) · **`dropPracticeApproval(approvalId): void`**(모든 직원에서 해당 id 제거) · `postPracticeChat` meta에 `reportStep?` (보고 3개 구분, 11-1 ③) |
| 8 | 〃 | 신규 **`takeTask(input): Task \| null`** | ①지금 걸음 `until`이 `taskCreated`가 아니면 `null` ②`port.createPracticeTask`에 `{title, detail, teamId: cast.teamId, labId: cast.labId}`만 넘김(**`assigneeId`·`start` 제거**) ③그 카드를 `assigneeId=cast.leadId, status 'doing'`으로 저장 ④`saved.taskId` 기록 ⑤`apply(onEvent(taskCreated))` ⑥카드 반환 |
| 9 | 〃 | 신규 **`takeApproval(id): boolean`** | `id !== saved.approvalId`면 `false`. 맞으면 `apply(onEvent(approved))` 후 `true`. **`recordApproval` 같은 기록은 부르지 않음** |
| 10 | 〃 | 신규 private **`syncApproval(next: Saved): Saved`** | `want = next.cast && wantsApproval(next.state)`. `want && !approvalId` → `crypto.randomUUID()`로 id를 만들고 `port.addPracticeApproval(cast.leadId, practiceApproval(id))` 후 `approvalId=id`. `!want && approvalId` → `port.dropPracticeApproval(approvalId)` 후 `approvalId=null`. 바뀐 `Saved`를 돌려줌 |
| 11 | 〃 | `persist(next)`(:~170) | 첫 줄을 `this.saved = this.syncApproval(next)`로. 이 한 줄이 **허락을 지우는 유일한 지점** |
| 12 | 〃 | 신규 순수 함수 `practiceApproval(id, now)` | `toolName`·`summary`는 `t('tutorial.task.approval.*')`(위험 없는 연습 문장, 예: "연습용 자료 읽기"). `effectI18n`·`impact`·`alwaysRule`·`taskId`는 **넣지 않음**(AI 추정 안 부름). `createdAt: now` |
| 13 | 〃 | `act()`(:106) `case 'end'` | 업무 연습이면 `cleanup()`으로 연결(아래 7-3). 새 입력 `resultOpened`는 `default` 분기(`onEvent`)로 처리됨 |
| 14 | 〃 | `load()`(:79) | 맨 앞(저장 복원 직후): 저장된 `state.scenario === 'task'`이고 `step !== DONE_STEP`이면 **`this.cleanup(); return`**. 이어 가기 안 함 |
| 15 | `main/office.ts` | `createTask`(:5094) 첫 줄 | `if (input.assigneeId && this.hired.get(input.assigneeId)?.isPractice) { const practice = this.tutorial.takeTask(input); if (practice) return practice }` + 이유 주석 한 줄(`createPracticeTask`는 담당 없이 부르므로 걸리지 않음) |
| 16 | 〃 | `decide`(:2036) 맨 첫 줄 | `if (this.tutorial.takeApproval(approvalId)) return true` — `textAsks` 검사보다 앞. `answerQuestion`은 손대지 않음(가짜 허락은 질문이 아님) |
| 17 | 〃 | `new Tutorial({...})` port(:606~) | `addPracticeApproval`: `const s = this.hired.get(id); if (s) { s.approvals = [...s.approvals, a]; this.scheduleEmit() }` / `dropPracticeApproval`: 모든 `hired`에서 id 제거 + `scheduleEmit` / `postPracticeChat`에 `reportStep` 전달 |
| 18 | `main/officeHandlers.ts` | (변경 없음) | `tutorialAct`는 입력을 그대로 넘김. 폰 검증(`remote/v2.ts:367`)도 변경 없음 |
| 19 | `renderer/features/Tutorial.tsx` 등 | 화면 걸음 | "결과 열기" 버튼·처리 대기 줄 클릭에서 `tutorialAct({type:'resultOpened'})` 호출(구현 정리드 몫, 11-2 ④) |
| 20 | `docs/specs/tutorial-scenario.md` | 새 대본 | `approval` 걸음·신호 3개 기록 |

### 7-3. 가짜 허락·연습 카드를 지우는 지점 (명시)

| 상황 | 지우는 지점 | 무엇이 지워지나 |
|---|---|---|
| **연습 끝**(마지막 걸음 완료 → DONE) | `persist` → `syncApproval` | 허락 걸음이 아니므로 허락 제거(이미 [허용] 눌렀으면 이전에 이미 제거됨). 연습 카드·직원은 끝 창 뒤 아래 "끝 창 닫기" |
| **끝 창 닫기·소개 카드 건너뛰기·연습 끝내기**(`act({type:'end'})`) | `act` `case 'end'` → 업무 연습이면 `cleanup()` | `port.clearPracticeData()`가 연습 카드·직원·단체방 글·허락(직원과 함께)을 지움, 진행 상태는 `EMPTY`(+해 본 기록 유지) |
| **건너뛰기**(허락 걸음 도중 `skipStep`) | `apply` → `persist` → `syncApproval` | 다음 걸음은 허락 걸음이 아니므로 허락 제거. 별도 `skip` 효과 불필요 |
| **앱 재시작** | `load()` 맨 앞 `cleanup()` | 업무 연습이 진행 중(DONE 전)이면 카드·직원·허락 모두 정리, 진행도 접음 |
| **첫 직원 고용** | `office.hire`(:1189) 기존 `cleanup()` | 변경 없음. 같은 `clearPracticeData` |

가정: `act 'end'`는 업무 연습에서 연습 카드까지 지우는 것으로 한다(기획서 "연습 끝 때 연습 카드 정리"). 회의 연습의 `end`는 지금처럼 연습 회사를 남긴다(기존 동작 불변).

### 7-4. 자동 시험 (`scripts/tutorialApproval.test.mts` 신규, `tutorialChat.test.mts`의 가짜 office 방식 재사용)

가짜 port에 `approvals`를 기록하는 배열을 둔다. 모두 AI·계정 없이 돈다.

1. **허락은 허락 걸음에서만**: `x2` 진입 시 `addPracticeApproval` 1회, `approvalId` 설정. 그 외 걸음에서는 허락 0개.
2. **[허용] 누름**: `takeApproval(id)` → `true`, 허락 제거, 걸음이 `x2wait`로 넘어감, **`recordApproval` 상당 호출 0**(가짜 port에 기록 함수가 없어 호출되면 시험 실패하게).
3. **건너뛰기(허락 걸음 도중, 가장 위험)**: `act(skipStep)` 뒤 허락 0, `approvalId` null.
4. **연습 끝(DONE)·`act(end)`**: 허락 0, `act(end)` 뒤 `clearPracticeData` 호출됨·`snapshot().hasPractice` false.
5. **재시작**: 허락 걸음에서 멈춘 저장 상태로 새 `Tutorial` 생성 → `load()` → `clearPracticeData` 호출됨, 허락·카드·직원 0, 진행도 idle(+`completed` 유지).
6. **이어 가지 않음 대비**: DONE 상태로 저장 후 `load()`는 정리하지 않음(끝 창 유지).
7. **`takeTask` 가드**: 지금 걸음이 `x1`이 아니면 `null`, `x1`이면 카드 1장·담당=리드·`createPracticeTask`에 넘어온 입력에 `assigneeId`/`start` 없음(재귀 방지).
8. **알 수 없는 id**: `takeApproval('다른-id')` → `false`(진짜 결재를 가로채지 않음).
9. **순수 함수**: `wantsApproval`이 `x2`에서만 true(모든 걸음 순회).

사본 앱(AI 주소 막은 상태) 수동 확인 3건: ①가짜 허락 때 OS 알림·소리 없음 ②트레이에 한 줄 보여도 [허용]이 정상 진행 ③업무 모드·폰 390폭 알림 줄 표시(11-9 확인 못 함 항목).

### 7-5. 확인 못 한 것·남는 위험

- OS 알림·폰 푸시: 코드상 `addApproval` 안의 `emit('notify')`만 알림을 내므로 직접 얹기는 안 울린다고 판단(코드 확인). 실제 확인은 구현 후 사본 앱에서.
- 비서가 연습 직원 id로 업무를 맡길 수 있는지: 받는 사람 목록에 안 나오므로 낮은 위험으로 봄(추정). 걸려도 `takeTask`가 가로채 연습 카드가 된다.
- 알림 줄이 업무 모드·폰에서 가짜 허락을 보이는지: 확인 못 함 → 7-4 수동 ③.
- 새 걸음 대본(걸음 수·대기 시간·보고 글)은 기획서 11-2를 따르며 이 메모는 구조만 정한다.

## 8. 정리드에게 정해 주실 것

없음(두 안이 같은 결론이라 갈림길이 사라졌다). 다만 확정 설계에서 **정리 구조는 박패턴의 선언식 맞추기**를 택했다. 이를 원치 않으면(`persist` 안 맞추기가 부담스러우면) 최가독의 "지점별 비우기"로 바꿔도 7-2의 #1~9·15~17은 그대로 쓸 수 있고, #10·11만 지점별 호출로 바뀐다. 추천: 선언식(누락 방지·시험 1개로 전부 덮음).

## 9. 임시 영어 키 목록 (3단계, 6단계에서 번역)

3단계에서 한국어 최종 글(기획서 13절)을 넣으면서, 일본어(ja)·중국어(zh)는 영어(en)와 같은 글로 임시로 넣었다. 6단계에서 이 목록의 ja·zh를 옮긴다.

**새 키 (ja·zh = 임시 영어) — 36개**

- `dict/guideHint.ts`: `firstHint.today`, `firstHint.island`, `firstHint.memo`, `firstHint.memo.remote`, `firstHint.results`, `helpMenu.ways`, `helpMenu.waysSub`
- `dict/v3onboard.ts`: `ways.title`, `ways.desc`, `ways.chat.title`, `ways.chat.body`, `ways.memo.title`, `ways.memo.body`, `ways.ai.title`, `ways.ai.body`, `ways.tools.title`, `ways.tools.body`, `ways.secretary.title`, `ways.secretary.body`, `ways.office.title`, `ways.office.body`, `ways.try`, `ways.hire`, `ways.skip`, `ways.skipToast`, `ways.needStaff`, `ways.more.phone`, `ways.more.phoneDesc`, `phoneIntro.way.chat.title`, `phoneIntro.way.chat.body`, `phoneIntro.way.memo.title`, `phoneIntro.way.memo.body`, `phoneIntro.way.results.title`, `phoneIntro.way.results.body`, `phoneIntro.pcEasier`
- `dict/featuresA.ts`: `coachTour.memo.body`

**고친 키 (뜻이 바뀌어 ja·zh를 임시 영어로 바꿈) — 16개**

- `dict/featuresA.ts`: `onboarding.welcome.flow.approve`, `onboarding.finish.cleanupNote`
- `dict/v3onboard.ts`: `v3onb.pick.taskDesc`, `v3onb.done.flow`, `v3onb.done.nextTitle`, `v3onb.done.nextDesc`, `v3onb.map.title`, `v3onb.map.desc`, `v3onb.map.yes`
- `dict/featuresB.ts`: `settingsPage.guide.desc`, `settingsPage.guide.practice`
- `dict/guideHint.ts`: `firstHint.chat`
- `dict/tutorial.ts`: `tutorial.picker.title`, `tutorial.picker.desc`, `tutorial.cast.labGoal`, `tutorial.reward.label`

**고쳤지만 ja·zh는 그대로 둔 키 — 1개**

- `dict/guideHint.ts`: `firstHint.meeting` (한국어 "1분 만에" → "약 1분이면"만 바뀜. en·ja·zh는 이미 "약 1분" 뜻이라 그대로)

### 4단계 새 키·고친 키 (ja·zh = 임시 영어)

4단계(업무 연습 새 대본)에서 기획서 13-1 글을 넣었다. ja·zh는 en과 같은 영어로 임시로 넣었고, 6단계에서 옮긴다.

**새 키 — 14개** (`dict/tutorial.ts`)

- `tutorial.task.x1.hint`, `tutorial.task.x2.hint`, `tutorial.task.x2.bubble`, `tutorial.task.approval.summary`, `tutorial.task.approval.tool`, `tutorial.task.approval.rejectBlocked`, `tutorial.task.x2wait.hint`, `tutorial.task.report.start`, `tutorial.task.x3wait.hint`, `tutorial.task.openChat`, `tutorial.task.report.step`, `tutorial.task.x4.hint`, `tutorial.task.x4.bubble`, `tutorial.label.summary`
- `tutorial.task.x4.hint` 한국어는 13-1 표와 다르다: "일이 끝났어요. ‘처리 대기’에 온 완료 보고를 눌러 결과를 확인해 보세요. 나중에는 ‘보고·결과물’에도 모여요." (처리 대기 줄에는 [결과 보기] 버튼이 없고 줄을 누르면 결과가 열리기 때문, 13-8 #4)

**고친 키 — 8개** (`dict/tutorial.ts`, 뜻이 바뀌어 ja·zh도 임시 영어)

- `tutorial.task.card.title`, `tutorial.task.card.detail`, `tutorial.task.result.title`, `tutorial.task.result.summary`, `tutorial.task.result.changes`, `tutorial.task.result.note`, `tutorial.done.task`, `tutorial.picker.taskDesc`
- `tutorial.picker.title`·`picker.desc`·`cast.labGoal`·`reward.label`은 3단계에서 이미 고쳤다(위 목록).

**지운 키 — 43개** (기획서 13-7)

- `dict/tutorial.ts` 39개: 옛 걸음 안내 11개(`p1.hint`·`p2.message`·`p3.hint`·`p6.hint`·`p6.done`·`a3.bubble`·`auto1.hint`·`auto1.bubble`·`a5.hint`·`a5.toast`·`auto2.hint`), 옛 기획안 7개(`tutorial.task.plan.*`), 옛 팀원 말 6개, 옛 라벨 9개, 안 쓰는 키 6개(`tutorial.common.end`, `tutorial.done.title`·`real`·`other`·`reward`, `tutorial.guide.progress`)
- `dict/featuresA.ts` 2개: `onboarding.finish.hire`, `onboarding.welcome.lead` / `dict/guideHint.ts` 1개: `helpMenu.practice`
- `tutorial.task.p2.hint`도 지웠다(43개 모두). `scripts/tutorialRemote.test.mts:15`가 쓰던 것을 `tutorial.task.x1.hint`로 바꿨다. `tutorial.task.reviseBlocked`는 화면 3곳이 써서 남긴다.

### 5단계 새 키 (ja·zh = 임시 영어)

5단계(휴대폰 '연결 직후 한 장')에서 기획서 13-5 글을 넣었다. 키 이름은 13-5 그대로. ja·zh는 en과 같은 영어로 임시로 넣었고, 6단계에서 옮긴다.

**새 키 — 11개** (`dict/v3onboard.ts`)

- `phoneIntro.title`, `phoneIntro.can.title`, `phoneIntro.can.1`~`4`, `phoneIntro.pc.title`, `phoneIntro.pc.1`~`4`
- 함께 쓰는 기존 키: `ways.title`·`ways.try`(13-4), `phoneIntro.way.*`·`phoneIntro.pcEasier`(3단계), 버튼 `firstHint.ok`(그대로, ko '알겠어요')

## 10. 3단계 구현 기록 (정리드, 2026-12-19)

- **소개 한 장**: `features/WaysIntro.tsx`(화면) + `lib/waysIntro.ts`(카드 순서·이동 규칙, 시간 상수 `PRACTICE_MINUTES` 업무 2·회의 1) + `features/waysStore.ts`(열림 상태 `onboarding`|`help`). 끝 창 [다음] → `isOnboarded` 저장 → 오늘의 업무 위에 한 장. 그래서 기존 사용자에게는 저절로 안 뜬다.
- **폰 배치**: feature 화면은 `useLayout`을 쓰지 않는 규칙(`mobile.test.mts`) 때문에 PC 카드와 폰 3장을 둘 다 그리고 `phone:` 변형으로 하나만 보인다. 연습·연결 작은 줄은 원격 화면에서 뺀다.
- **[지금 해 보기]**: 대화·AI 고르기·도구와 매뉴얼은 진짜 직원이 없으면 오늘의 업무 위 직원 추가 창 + `ways.needStaff` 알림. AI 고르기는 직원 설정 창 첫 칸, 도구와 매뉴얼은 '일하는 방식' 칸(`openStaffSettings(id, 'way')`).
- **H1 이전 규칙**: 설정을 불러올 때가 아니라 띄울 때 판단한다(`shouldShowHint`의 `hasRealTask`). 설정 불러오기(`types.ts`)는 업무 목록 없이 순수하게 돌기 때문.
- **힌트 순서**: 같은 화면이면 `today` 먼저, `island`는 그다음(`SHOW_AFTER`).
- **떠 있는 힌트 1초 대기(새로 고침)**: 첫 직원을 데려온 순간 레벨업 창이 바로 다음 그리기에서 열려, 먼저 뜬 '새 일' 힌트가 곧바로 닫히고 '본 것'으로만 남는 것을 사본 앱에서 발견. 창이 없는 상태가 1초 이어질 때 띄우고, 창이 있으면 1초마다 다시 본다(`FirstHint.tsx`).
- **화면 규칙 시험 조정**: 고용 창을 여는 파일 목록 `Onboarding.tsx` → `WaysIntro.tsx`(`menuEntries`), 아이콘 데이터 허용 `WaysIntro.tsx`(`duoIcon`), 직접 만든 버튼 기준선 324→325(도움말 서랍 줄, `glassLayer`).
- **13-3과 앱 글이 다른 곳**: 힌트 버튼은 앱에서 [닫기](`common.close`)다. 13-3의 [알겠어요]가 아니다. 규칙(앱 글 우선)대로 앱 글을 두었다.

## 11. 4단계 구현 기록 (정리드, 2026-12-19)

설계 7절(박패턴 확정안)대로 구현. 달라진 곳·더한 곳만 적는다.

- **대본** (`shared/tutorial.ts`): `x1`(taskCreated, 건너뛰기 = `makeTask`) → `x2`(approved, `approval: true`, 들어올 때도 `makeTask`) → `x2wait` 4초 → `x3wait` 6초(isMain, 3/4) → `x4`(resultOpened). 효과는 `makeTask`·`report`·`work`만 남기고 옛 `sendChat`·`proposePlan`·`approvePlan`·`finishTask`·`chat`은 지웠다. 신호 `ack`·`chatSent`·`planApproved`·`taskDone`과 `takeChat`도 지웠다(쓰는 걸음이 없음). 기다리는 걸음은 보고 글을 말풍선으로 띄워 오늘의 업무 '진행 중'에 연습 직원이 보인다(새 글 없음).
- **보고 3개 자리**: 착수·중간 보고는 카드와 **잇지 않고** 전체 방에 올린다. 카드와 이으면 `insertChat`이 업무 대화방에만 보이게(`threadOnly`) 숨기는데, 연습 카드는 업무 대화방을 열지 않아(`openTaskThread`·`office.taskThread`가 연습을 거름) 어디에도 안 보이기 때문. 완료 보고만 카드와 잇는다. 안내 상자 [대화에서 보기]는 전체 방을 연다.
- **설계와 다른 곳 1 — 가짜 허락 `impact`**: 7-2 #12는 넣지 않기로 했으나 기획서 13-8 #1대로 파일·외부·돈 모두 `'none'`을 넣었다(없으면 알림 줄이 위험으로 보고 [허용]을 숨김). AI 효과 추정과는 무관.
- **설계와 다른 곳 2 — [반려]**: `takeApproval(id, allow)`로 받아 반려면 걸음·허락을 그대로 둔다. 화면은 `useDecide`가 연습 허락 반려를 보내지 않고 알림(`tutorial.task.approval.rejectBlocked`)만 띄우고, 펼친 알림 줄에서는 토스트가 접을 때까지 미뤄져 상자 안에 같은 글 한 줄을 바로 띄운다(`IslandView` `ApprovalBox`).
- **결과 받기 신호**: 처리 대기에서 연습 완료 보고 줄을 **직접 눌러 열었을 때**(PC가 맨 위 줄을 저절로 보여 준 것은 세지 않음), 또는 카드 창(단체방 완료 보고의 [결과 보기] → 보고 탭)을 열었을 때 2.5초 뒤(또는 닫을 때) `resultOpened`. 바로 넘기면 끝 창이 결과를 덮는다. 처리 대기에서 [검토 완료]를 눌러도 넘어간다(`updateTask` → `notify('resultOpened')`).
- **맡기기 칸** (`TodayPage`): 연습 `x1`일 때만 '새 일 맡기기' 칸을 열고 [새 업무] 버튼은 숨김. 받는 사람은 연습 직원 1명, 예시 칩은 첫 예시 하나, 입력칸은 읽기 전용, 보낼 글은 예시와 같아야 한다(13-8 #3).
- **연습 직원 수**: 업무 연습은 리드 1명(`PracticeCast.designerId·devId = null`). 회의 연습을 시작할 때 리드만 있으면 정리하고 3명으로 새로 만든다.
- **정리**: `persist`가 허락을 맞추는 유일한 곳(선언식). `cleanup`은 혹시 몰라 허락을 먼저 뺀 뒤 연습 회사를 지운다. 앱을 켤 때 끝나지 않은 업무 연습은 정리(`load`). `act end`는 업무 연습이면 `cleanup`.
- **새로 고친 문제(사본 앱에서 발견)**: 처음 안내 도중 연습이 '끝' 단계일 때 화면이 다시 불리면(앱 재시작 포함) 처음 안내는 환영부터 다시 뜨는데 연습 카드·직원이 남았다(보드 숫자 1). `Onboarding.tsx`가 진행 중일 때만 접던 것을 끝 단계여도 접도록 고쳤다.
- **시험**: `tutorial.test.mts` 새 대본으로, `tutorialChat.test.mts` → `tutorialApproval.test.mts`(시험 항목 7-4의 9개 + 반려·직원 수·보고 한 번씩). `menuEntries`의 옛 첫 걸음(직원 추가) 고정 시험을 새 첫 걸음(오늘의 업무 맡기기 칸)으로 바꿨다.

## 12. 5단계 구현 기록 (정리드, 2026-12-19) — 휴대폰 '연결 직후 한 장' + 폰 카드 3장 + 새로워진 점 순서

- **처음 연결 신호 확인**: `wasOpen`(`mobile/ui.ts`)은 메모리 값이라 "이번 화면 로드에서 첫 연결"이다(셸이 `connection: open`을 처음 보낼 때 거짓→참, 재연결은 `isBack` 쪽). 그래서 기기 첫 연결 판정은 저장값을 따로 둔다. `mobile/install.ts`의 연결 처리에 `isFirstOpen = msg.state === 'open' && !s.wasOpen`을 두고, 그때 `openPhoneIntroOnce()`를 부른다. 가짜 셸 미리보기에서 첫 연결 때 한 번 뜨는 것을 확인했다.
- **기기별 기록** (`lib/phoneIntro.ts`): 폰 저장소 키 `office:phoneIntro` = `pending`/`seen`. `webOwner.ts`의 `DEVICE_KEYS`에 넣어 PC를 바꿔도 남는다.
  - 켤 때(`bootPhoneIntro`): 키가 없으면 새 폰인지 가린다. 이미 쓰던 폰 = `office:lastSeenVersion`(새로워진 점 기록)이나 주인 PC 기록(`ai-office:webOwner`)이 있는 폰 → `seen`으로 넣어 **기존 폰엔 새로 안 뜬다**. 주인 PC 기록은 `webOwner` 청소가 새 주인을 적기 전에 읽는다(`hadOwnerAtBoot`).
  - 새 폰은 `pending` → 첫 연결 + 첫 스냅샷 뒤 `openWays('phone')`, 띄우는 순간 `seen`. 연결 전에 앱을 꺼도 `pending`이 남아 다음 첫 연결에 뜬다.
- **새로워진 점·레벨 축하와 순서**: 새 폰이면 이번 세션의 새로워진 점은 `markSeen`(`whatsNewAction`의 `isNewPhone`), 레벨 축하는 첫 실행처럼 지금 레벨을 본 것으로(`LevelUp`의 `isFirstRunRef` 초깃값). 그래서 한 장만 뜬다. 폰에는 처음 안내·연습·끝 창이 없어(`Onboarding` 원격 null) PC의 끝 창 → 소개 한 장 흐름과 겹치지 않는다. 이미 쓰던 폰은 예전대로 새로워진 점만 뜬다.
- **화면** (`WaysIntro.tsx` `phone` 모드, `waysStore`): 제목 '휴대폰에서는 이렇게 써요' → '휴대폰에서 되는 일' 4줄(✓) · 'PC에서만 되는 일' 4줄(–) → '이런 방법도 있어요' 소제목 + 폰 카드 3장 + 작은 줄 `pcEasier` → [알겠어요] 하나. 폰 도움말 '이런 방법도 있어요'(help 모드)도 폰 배치면 같은 모양(`hidden phone:block`), PC는 그대로. `useLayout` 없이 `phone:` 변형만 쓴다. 연습·연결 작은 줄은 원격 화면에서 이미 빠져 있다(`!IS_REMOTE_SCREEN`).
- **'사무실 보기' 폰 동작**: 폰 더보기 시트 → '사무실'로 사무실 화면이 열린다(미리보기 390폭, 업무 모드에선 원래 빠짐). 그래서 `pcEasier`("…사무실 보기는 PC에서 하면 편해요")는 그대로 두고 'PC에서만 되는 일'로 옮기지 않았다.
- **가짜 허락 눈 확인** (AI 주소 막은 새 설치 사본 앱): 허락 걸음에서 화면 위 알림 줄과 처리 대기에 연습 허락이 뜨고, 맥 메뉴 막대 아이콘 옆에 숫자 '1'이 붙는다(주의가 필요한 수를 세는 기존 동작, 설계 7절대로 거르지 않음). [승인] 뒤 숫자가 사라진다. 허락이 뜬 뒤 6초 동안 화면 오른쪽 위를 연속으로 찍었는데 맥 알림 배너는 없었다(코드상 `notify` 신호를 내지 않음). 정리 뒤 허락 0건, AI 사용 기록 0건.
- **미리보기 옵션**: `mobile-preview.html?phone=new` = 처음 연결하는 새 폰(기기 기록 비움). 없으면 이미 쓰던 폰.
- **시험**: `scripts/phoneIntro.test.mts` 7개(새 폰 한 번·재시작 pending·기존 폰 seen·새로워진 점 markSeen·PC 바꿔도 유지·연결 고리·화면 키).

## 13. 6단계 번역 기록 (정리드, 2026-12-19)

- **대상**: ja·zh가 en과 같던 키 85개(9절 3·4·5단계 목록 전부). 원래 같은 글인 5개(`levelUp.revamp.higherBold`·`hire.provider`·`remote.step.qr`·`planUsage.titleClaude`·`planUsage.chipCodex`)는 그대로. 반영 뒤 ja·zh = en인 키는 이 5개뿐.
- **용어 (기존 사전에서 가져옴)**
  - 연습: 練習 / 练习
  - 허용 버튼: ［許可］ / [允许] (`island.allow`)
  - 처음 안내: 初回の案内 / 入门指南
  - 처리 대기: 処理待ち / 待处理 (`today.pending`)
  - 보고·결과물: 報告・成果物 / 报告·成果 (`navGroup.results`)
  - 사무실 보기: 「オフィスを見る」 / 查看办公室 (`navGroup.office`)
  - 메모 [일 시키기]: ［仕事を依頼］ / [交办工作] (`memo.assign`)
  - **이런 방법도 있어요: こんな使い方もあります / 还可以这样用** (`ways.title`·`helpMenu.ways`·`ways.skipToast`·`v3onb.done.nextTitle` 네 곳 같은 글)
- **en 수정 1개**: `tutorial.task.x3wait.hint`의 ‘Report’ → ‘Done report’(실제 카드 이름 `talk.card.report`와 맞춤).
- **남은 용어 흔들림 (기존 사전, 이번에 안 고침)**
  - ja '직원': 社員(v3onboard·memo·whatsNew20 등 20개 파일)과 スタッフ(featuresA·B 등 다수)가 섞여 있다. 새 글은 v3onboard에 맞춰 社員.
  - ja 사무실 보기: オフィスを見る와 オフィス表示.
  - zh: 查看办公室와 办公室视图, 报告·成果와 汇报·成果.
- **확인**: `npm test` 3,190개 중 3,189 통과·실패 0(1개 원래 건너뜀). `npm run typecheck` 통과. 미리보기 4개 언어 × (폰 390폭 새 폰 한 장, PC 1400 '이런 방법도 있어요') 캡처. 잘림 없음, `{자리}` 그대로 보임 없음.

### 13-1. 쉬운 말 점검 결과 (김기획, 2026-12-19)

- **본 것**: 9절 85개 + `firstHint.meeting`, 4개 언어. 앱 전체 사전(9,286개)에서 실제 버튼·메뉴 이름과 대조했다.
- **어려운 말**: MCP·스킬·최적화·튜토리얼·사이클·결재(承認·审批 포함)는 4개 언어 모두 0건.
- **네 용어**: 연습(Practice·練習·练习), 처음 안내(intro guide·初回の案内·入门指南), 허락/[허용](permission/[Allow]·許可·允许), 이런 방법도 있어요(Other ways to work·こんな使い方もあります·还可以这样用) 모두 한 말로 이어진다.
- **이름 대조 통과**: `island.allow`, `today.pending`, `navGroup.results`·`office`, `memo.assign`·`memo.send`, `today.try.send`, `talk.card.startReport`·`stepReport`·`report`, `v2results.tab.dailyLog`, `talk.work.title`, `staffPanel.settings.title`·`section.way`, `equipment.mcp.title`·`skills.title`, `secretary.run`, `hire.model`, `v3desk.help.tour`.
- **고친 글 14곳 (13개 키)**

| 키 | 언어 | 지금 글 → 고친 글 | 이유 |
|---|---|---|---|
| `phoneIntro.pcEasier` | ja | オフィス表示 → 「オフィスを見る」 | 메뉴 이름(`navGroup.office`)과 맞춤. 새 글 안에서 두 말이 섞여 있었음 |
| `ways.more.phone` | ja | スマートフォン接続 → スマホ接続 | 같은 창의 폰 글이 모두 スマホ(앱 전체 155 대 19) |
| `phoneIntro.pc.2` | ja·en | 練習する → 練習してみる / Practice → Try practice | 메뉴 이름 '연습해 보기'(`tutorial.picker.title`)와 같은 글 |
| `phoneIntro.can.4` | ja | メモを読む・チェック・依頼 → メモを読む・チェックする・依頼する | 말끝을 한 가지로, 버튼 ［依頼する］와 맞춤 |
| `firstHint.today` | zh | 要交出的工作 → 要交办的工作 | '交出'는 '내놓다·넘겨주다' 느낌. 버튼 말 [交办]으로 |
| `ways.memo.body`·`phoneIntro.way.memo.body`·`coachTour.memo.body` | zh | 要交出去的行 → 要交办的行 | 위와 같음 |
| `firstHint.island` | zh | 员工请求允许或完成工作时 → 员工需要你允许，或完成工作时 | '请求允许'가 어색함 |
| `firstHint.meeting` | zh | 用 1 分钟练习一下 → 约 1 分钟就能练习一下 | 시간은 '약 1분' 한 가지(기획서 13-0) |
| `ways.office.body` | zh | 和TA说话 → 跟这位员工说话 | 'TA'는 인터넷 말투 |
| `ways.needStaff` | zh | 请先请来… → 先请来… | '请'이 두 번 겹침 |
| `tutorial.label.summary` | zh | 整理内容 → 整理好的内容 | '정리한 내용' 뜻 그대로('정리할 내용'으로 읽힐 수 있었음) |
| `tutorial.task.x4.hint` | en | Tap the report → Tap the Done report | 카드 이름 `talk.card.report`와 맞춤 |

- **용어 흔들림 추천 (새 글 범위에서는 안 바꿈)**
  - ja 직원: 앱 전체는 スタッフ 500개(59개 파일) 대 社員 109개(20개 파일). 메뉴 이름도 スタッフ設定·スタッフマーケット이다. **앱 전체를 맞춘다면 スタッフ로**, 처음 안내 2.0과 따로 떼어 한 번에 한다. 이번 새 글은 같은 창의 옛 글(v3onboard 社員 25 대 スタッフ 3)에 맞춘 社員을 그대로 둔다. 새 글만 スタッフ로 바꾸면 같은 화면 안에서 오히려 섞인다.
  - 사무실 보기: ja オフィスを見る(13 대 7), zh 查看办公室(15 대 6). 메뉴 이름이 이쪽이라 이 말로. 남은 곳은 `v3office.title` 등.
  - 보고·결과물: zh 报告·成果(18 대 1). `v3office.aside.results` 한 곳만 汇报·成果라 그 한 줄만 고치면 된다. 낱말 '보고'는 报告(114)·汇报(115)가 반반이라 앱 전체 작업 때 报告로.
  - 이번 범위 밖에서 본 것: en `no AI quota`(6개) 대 `no AI usage`(82개), `island.line.ask`의 en 'approval'·zh '批准'은 버튼 말(Allow·允许)과 다르다. ja `firstHint.meeting`의 スタッフ는 짝인 `firstHint.meeting.remote`(고정 시험)와 맞춰 그대로 뒀다.
- **확인 못 함**: 고친 뒤 화면을 다시 찍지 않았다(글 길이는 거의 같음). 원어민 검수는 받지 않았다.
