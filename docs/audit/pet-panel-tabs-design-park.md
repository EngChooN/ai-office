# 비서 펼침 창 탭 개편 — 설계안 (박패턴: 유지보수성·변경 영향 최소화·검증 가능성)

대상: `app/src/renderer/deskPet/PetPanel.tsx`(1171줄), `app/src/shared/deskPet.ts`, 시안 `docs/design-refresh/secretary-window/mix.html`. 코드는 고치지 않음. 최가독 안은 아직 못 받음(상대 의견 추측 안 함).

## 1. 요구사항 해석
- 지금 창은 위→아래 한 줄기(결재 목록 → 끝난 일 → 말 걸기 → 최근 대화 → 숨기기/앱 열기). 이를 탭 3개(묻기/맡기기/결재)로 가른다.
- 기능은 하나도 버리지 않고 자리만 옮긴다(아래 §6 이동표).
- 새 로직(카드 더미 순서·'나중에'·자동 탭 이동)은 `shared/deskPet.ts`의 순수 함수 + 시험.

## 2. 핵심 설계 선택
**(A) 파일 분리: PetPanel.tsx를 4개로 쪼갠다** — 추천
- `PetPanel.tsx`: 머리줄·탭바·창 높이 보고·훅 연결만(껍데기). 
- `PetAskTab.tsx`(묻기), `PetWorkTab.tsx`(맡기기), `PetApprovalTab.tsx`(결재 더미).
- 이미 1171줄이고 ApprovalCard·ApprovalMenu·DoneCard·TargetPicker·FeedRow·훅 4개가 한 파일. 탭 3개를 더 얹으면 1500줄을 넘는다. 이득: 탭별로 고치고 읽기 쉬움, 최가독 쪽 캐릭터 파일과 충돌 없음. 추가 복잡도: props 전달(아래 훅 묶음으로 완화).
- 기존 부품(`ApprovalCard`·`ApprovalMenu`·`DoneCard`·`FeedRow`·`TargetPicker`·훅)은 **내용을 바꾸지 않고** 파일만 옮긴다(`deskPet/parts/`). 로직 회귀 위험을 줄이려 "이동 커밋"과 "탭 개편 커밋"을 나눈다.
- 대안(B): 한 파일 유지 — diff는 작지만 파일 비대화. 비추천.

**(B) 상태는 껍데기가 쥔다.** `useApprovalActions`(settled·busy)·`useChat`·`useAutoLog`는 탭을 바꿔도 끊기면 안 되므로(처리 중 결재, 4초 갱신) `PetPanel`에서 한 번 만들어 props로 내림. 탭 컴포넌트가 훅을 따로 만들면 탭 전환 때 중복 요청·상태 소실.
- 탭 화면은 **전부 마운트하고 숨김(hidden)** 으로 전환하면 입력 중 글·스크롤 위치가 보존됨. 이득: 묻기 탭 입력을 쓰다가 결재 탭을 봐도 안 사라짐. 단점: 숨은 탭도 렌더. 이 창은 작아 문제 없음. 창 높이 보고(`setPanelHeight`)는 **활성 탭 내용**만 재도록 `contentRef`를 활성 탭에 건다.

## 3. 순수 함수 (shared/deskPet.ts에 추가)
| 함수 | 역할 | 이유 |
|---|---|---|
| `type PetCard = approval \| question \| done` | 더미 한 장의 형 (`petApprovals` 결과 + `newDone` 결과를 합쳐 `kind`·`key`·`at`). 질문은 `a.questions?.length`로 구분 | 데이터 변환 위치를 한 곳에 |
| `buildDeck(approvals, dones, later: string[])` | 더미 순서: 결재·질문은 오래된 순, 끝난 일은 그 뒤. `later`(나중에 누른 key 목록, 눌린 순)에 있는 카드는 맨 아래로 | '나중에' 규칙을 화면 밖에서 시험 |
| `deferCard(later, key)` | later 목록에 추가(중복 제거, 맨 뒤) | 상태 갱신을 순수화 |
| `pruneLater(later, deck)` | 더미에서 사라진 key 정리 | 목록 무한 증가 방지 |
| `shouldJumpToApprovals({prevKeys, nextKeys, tab, isTyping})` | 새 결재·질문 key가 생겼고(끝난 일은 제외 — 이동할 일 아님) 입력칸에 쓰는 중이 아니며 이미 결재 탭이 아니면 true | 자동 이동 판단을 시험 가능하게. `isTyping`은 화면이 `document.activeElement`·입력값으로 계산해 넘김 |
| `petTabBadge(deck)` | 결재 탭 숫자 = 결재+질문+끝난 일 수 (시안 `M-n`과 동일). 0이면 숨김 | 규칙 한 곳 |
| `petPileCount(n)` | (캐릭터 쪽 발밑 서류 더미용, 요구 2) `n>3` 이면 `min(n-2,5)` | 이번 작업 범위에는 탭 배지와 같은 입력을 씀. 캐릭터 파일은 최가독 몫이라 함수만 제공 |

- '나중에'는 **화면 상태(React)** 로만 둔다. 서버·저장소에 쓰지 않음(창을 닫았다 열면 원래 순서). 이득: 백엔드 변경 없음. 한계: 앱 재시작 시 초기화 — 시안과 동일.
- 끝난 일 카드를 넘기면(확인) 앱의 "읽음"이 바뀌지 않는다: 지금 `newDone`은 `unreadReports`로 걸러 앱에서 열면 사라짐. 더미에서 "확인"은 `later`처럼 **창 안에서만 숨김**(`dismissed` key 목록). 확인 필요: 정리드가 '확인'이 읽음 처리까지 해야 하는지 결정(현재 IPC에 읽음 처리 없음 — 추측으로 만들지 않음).

## 4. 화면 구조
```
PetPanel (머리줄: SecretaryFace·이름·상태 한 줄·'일하는 중 N'·자동 배지·⋯메뉴(숨기기/앱 열기)·닫기)
 ├ PetAskTab   : 비서 대화 피드(feed, JumpToBottom) + 빠른 질문 칩 3 + SecretaryComposer
 ├ PetWorkTab  : 직원 얼굴 격자(+ '대화방' 줄) → 선택 → 입력칸 / '지금 하는 일' 목록
 └ PetApprovalTab : 맨 위 카드 1장 + 남은 수 + 빈 화면
탭바(아래): 💬 묻기 · 🧑‍💼 맡기기 · 🔔 결재 [n]
```
- 상태 한 줄 = 기존 `busyLine` 규칙 재사용(`비서 isBusy ? activity||생각 중 : 기다리는 중`). 새 규칙 만들지 않음.
- 숨기기·앱 열기는 머리줄 ⋯ 메뉴로(기존 `ApprovalMenu`의 메뉴 마크업 재사용). 없애는 기능 없음, 위치만 이동.
- 탭 접근성: `role="tablist/tab/tabpanel"`, 화살표 키 이동. 결재 탭 배지는 `aria-label`에 숫자 포함. 기존 `aria-live` 알림 유지.
- 카드 날아가기: 승인/답 → CSS `translateX` 후 `onTransitionEnd`가 아니라 **타이머(350ms) 후 목록에서 제거**(기존 `settled` 4초 유지와 충돌하지 않게 카드 애니메이션은 카드 컴포넌트 안 로컬 상태, 결과 문구 "승인했어요"는 기존 settledOf 그대로 노출). '움직임 줄이기'는 `prefers-reduced-motion` + 앱 설정값 둘 다 보고 애니메이션 없이 즉시 제거.

## 5. 데이터 흐름·상태·오류
- 승인/반려/질문 답: 기존 `actions.run(a, call, kind)` 그대로. 성공 시에만 날아가기, `busy`·`error`는 카드 안에 표시(오류면 카드 유지 + "앱에서 열기" 길 유지 — 기존 `deskPet.failed` 문구).
- 더미 카드 키: 결재 `a.id`, 끝난 일 `d.key`. 처리돼 `settled`로 남은 결재(4초)는 더미 맨 위를 계속 차지하지 않게, `buildDeck`은 대기 중 결재만 받고 settled는 **카드 위 한 줄 토스트**로 분리(화면 책임).
- 새 결재 도착 판단은 `prevKeys` ref와 비교(기존 `useApprovalActions`의 `prev` 패턴 재사용).
- 대화방 보내기: 맡기기 탭 격자 아래 '대화방' 줄 → 같은 `send` 분기(`current.kind==='room'`) 재사용. TargetPicker는 격자로 대체되므로 **대화방 선택만** 남기는 작은 목록으로 축소(기존 `petTargets().rooms` 사용).
- '지금 하는 일' 목록: `staff.filter(hired && working)`의 `activity`. 진행 막대는 직원 데이터에 진행률 필드가 있는지 **아직 확인 못 함** — 없으면 막대 없이 한 줄(요구사항 "진행 표시가 있으면 막대"에 부합).

## 6. 기능 이동표 (빠짐없음 확인용)
| 기존 | 새 위치 |
|---|---|
| 결재 카드 ApprovalCard(요청자 줄·효과 문장·승인/반려) | 결재 탭 맨 위 카드 (그대로 재사용, 크게는 CSS) |
| ApprovalMenu(항상 승인·작업 멈추기·앱에서 열기) | 카드 ⋯ 그대로 |
| 직원 질문 QuestionBox(짧은 것 인라인/긴 것 앱 열기) | 결재 탭 질문 카드 |
| 완료 카드·결과 열기 | 결재 탭 '끝난 일' 카드 |
| 자동결재 배지·AutoCard 기록 | 머리줄 배지 / 묻기 탭 피드 |
| TargetPicker(비서·직원·방) | 맡기기 탭 격자+대화방 줄 (비서는 묻기 탭) |
| 최근 대화 피드·JumpToBottom | 묻기 탭(비서)·맡기기 탭(선택한 직원/방 대화) |
| 숨기기·앱 열기 | 머리줄 ⋯ 메뉴 |
| 열 때 입력칸 포커스(onPanelShown) | 활성 탭의 입력칸(`.pet-composer textarea`) |
| Esc로 닫기 | 그대로 |
- **줄어드는 것(확인 필요)**: 맡기기 탭에서 직원 대화 피드를 계속 보여 줄지(지금은 '최근 대화' 접이식). 설계는 "선택한 직원/방의 최근 대화를 격자 아래 접이식"으로 유지해 기능 보존을 추천. 시안엔 없어 시각 밀도는 정리드·대표 판단.

## 7. 재사용 vs 새로 만들기
- 재사용: 위 표의 기존 컴포넌트·훅 전부, `SecretaryComposer`, `Face`, `petTargets`, `mergeFeed`.
- 새로 만든다: 탭바, 얼굴 격자(`Face` 재사용+상태 점), 카드 더미 컨테이너, 빈 화면(축하), 빠른 질문 칩(기존 `send`로 비서에 보냄 — 문구만).
- 일반화 안 함: 탭 컴포넌트를 범용 `Tabs`로 만들지 않음(앱 본 창 탭이 이미 있다면 그 컴포넌트 재사용 검토 — 확인 못 함, 정리드가 `components/ui`에서 확인).

## 8. 문구·테마
- `v3desk.ts` 사전(ko·en·ja·zh)에 `deskPet.tab*`, 칩 3개, 빈 화면, 상태 한 줄, 나중에, 대화방 줄 키 추가. 4언어 키 누락은 기존 사전 검사 시험이 잡는지 확인.
- 스타일은 `index.css`의 `.pet-panel` 블록(변수 대비 보정)을 기준으로 토큰(`--line`·`--fill`)만 사용. **`theme-retro.css`는 `src` 안에서 찾지 못했음 — 지시문의 '레트로 펼침 창 블록' 위치를 확인 못 함**. 레트로는 정리드가 실제 테마 파일 위치를 확인해 같은 토큰으로 점검.
- 창 폭 400, 높이 240~520: 결재 카드 1장이 이 안에 들어가야 하므로 질문 카드는 `fitsPetPanel`로 이미 걸러짐(그대로).

## 9. 검증
- `scripts/deskPet.test.mts`에 추가(순수 함수): `buildDeck` 순서(오래된 순·끝난 일 뒤), `deferCard`→맨 아래·중복 제거, 모두 later면 순서 유지, `pruneLater`, `shouldJumpToApprovals`(새 결재+비입력→true / 입력 중→false / 이미 결재 탭→false / 끝난 일만 새로→false / 삭제만→false), `petTabBadge`(0·n·경계).
- 기존 시험(`deskPetFeed`·`petApprovalMenu`)이 부품 이동 후 그대로 통과해야 함(이동 커밋 단독 검증).
- 수동: 가짜 API 시험 앱(메모리: reference_fake-api-e2e)으로 결재 3장 → 승인/나중에/전부 비움, 입력 중 새 결재 도착 시 이동 안 함, 4개 언어·라이트·다크 캡처, 윈도우는 코드 동일(경로·단축키 분기 없음).
- `npm run typecheck`·`lint`·`test`.

## 10. 순서 제안 (커밋 단위)
1. 순수 함수 + 시험(화면 영향 0)
2. 부품 파일 이동(동작 변화 0)
3. 탭 껍데기·결재 탭
4. 묻기·맡기기 탭
5. 사전 4언어·SPEC·CHANGELOG

## 정리드가 정할 쟁점
1. 파일 분리(A) vs 한 파일 유지(B) → **A 추천**.
2. 끝난 일 카드 '확인'이 앱 읽음까지 바꿀지 → 추천: 창 안에서만 숨김(IPC 새로 만들지 않음).
3. 맡기기 탭의 직원 대화 피드 유지 → 추천: 접이식 유지.
4. 레트로 테마 파일 위치 확인 필요.
