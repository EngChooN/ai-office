# '새로워진 점' 2.0 창 — 7가지 항목 문구 (목록 + 자세히 보기, 4개 언어)

작성 2026-12-17 · 김기획 · 1/6단계(기획과 문구)
대조한 코드: `feature/v2-new-features` `33aa8714`. **앱을 켜서 화면으로 확인하지는 않았다.** 코드와 문서로 읽은 것만 적었고, 그렇지 않은 것은 "추정"·"확인 필요"로 표시했다.
이 문서는 문구만 정한다. 앱 코드(`whatsNew20.ts`)와 CHANGELOG는 고치지 않았다.

## 0. 먼저 읽을 것

### 0-1. 문구 규칙
- 대상은 AI를 처음 쓰는 비개발자. "직원이 더 똑똑해졌다"는 쓰지 않는다. 확인된 사실만 쓴다.
- 이름은 앱 화면에 나오는 이름과 같게 쓴다(0-3 표). 지금 창의 영어·일본어·중국어 이름 일부가 앱과 달라 이번에 맞췄다(0-4).
- 목록 제목 35자 안, 설명 1문장. 자세히의 '할 수 있는 일'은 3~4줄, 한 줄에 한 가지.
- **2번과 5번 나누기:** 2번(단체방)은 "일이 어떤 차례로 흘러가는지"(계획 → 착수·중간·완료 보고, 업무별 대화)를 말한다. 5번(예시)은 "일을 어떻게 시작하는지"(예시 고르기·빈칸)와 "보고의 말투"(쉬운 말, 결과부터)만 말한다. 5번에는 계획·단계 이야기를 넣지 않는다.

### 0-2. 자세히 보기 공통 글자
| 쓰임 | 한국어 | English | 日本語 | 中文 |
|---|---|---|---|---|
| 목록으로 | 뒤로 | Back | 戻る | 返回 |
| 앞 항목 | 이전 | Previous | 前へ | 上一项 |
| 뒤 항목 | 다음 | Next | 次へ | 下一项 |
| 몇 번째 | {n} / {total} | {n} / {total} | {n} / {total} | {n} / {total} |
| 비교 머리 1 | 1.0에서는 | In 1.0 | 1.0では | 1.0 时 |
| 비교 머리 2 | 2.0에서는 | In 2.0 | 2.0では | 2.0 起 |
| 목록 머리 | 할 수 있는 일 | What you can do | できること | 可以做的事 |
| 위치 머리 | 어디서 쓰나요 | Where to find it | どこで使う? | 在哪里使用 |
| 줄 읽어 주기(화면 낭독용) | {title} 자세히 보기 | More about {title} | {title}の詳細を見る | 查看“{title}”详情 |

### 0-3. 앱에서 쓰는 이름 (코드에서 그대로 옮김)
| 한국어 | English | 日本語 | 中文 | 근거 키 |
|---|---|---|---|---|
| 오늘의 업무 | Today | 今日の業務 | 今日任务 | `nav.today` |
| 메모 | Memo | メモ | 备忘录 | `nav.memo` |
| 대화 | Chat | 会話 | 对话 | `navGroup.talk` |
| 결재함 | Approvals | 決裁箱 | 审批箱 | `nav.inbox` |
| 보고·결과물 | Reports & results | 報告・成果物 | 报告·成果 | `navGroup.results` |
| 비서 | Secretary | 秘書 | 秘书 | `nav.secretary` |
| 더 보기 (PC 메뉴) | More | もっと見る | 更多 | `navGroup.more` |
| 더보기 (휴대폰 아래 탭) | More | その他 | 更多 | `shell.more` |
| 사무실 보기 | Office view | オフィスを見る | 查看办公室 | `navGroup.office` |
| 일정 | Schedule | 予定 | 日程 | `navGroup.schedule` |
| 새 예약 | New schedule | 新しい予約 | 新预约 | `v3sched.new` |
| 자주 쓰는 예약 | Common schedules | よく使う予約 | 常用预约 | `v3sched.presets` |
| 페이지 지켜보기 | Watch a page | ページを見守る | 关注页面变化 | `schedule.preset.watch` |
| 화면 모드 | Appearance | 表示モード | 显示模式 | `settingsPage.uiMode.title` |
| 라이트 / 다크 | Light / Dark | ライト / ダーク | 浅色 / 深色 | `settingsPage.uiMode.*` |
| 기기 설정 따르기 | Match device | 端末の設定に合わせる | 跟随设备 | `settingsPage.uiMode.system` |
| 단체방 | Group rooms | グループルーム | 群聊 | `chat.group.listHeading`, 중국어는 `talk.tab.rooms` |
| 이 방의 업무 | Work in this room | このルームの業務 | 本群任务 | `talk.work.title` |
| 받는 업무 | Goes to | 記録先 | 归入任务 | `thread.target.label` |
| 사진·결과물 | Photos & results | 写真・成果物 | 图片·成果 | `media.button` |
| 착수 보고 / 중간 보고 | Kickoff report / Progress update | 着手報告 / 中間報告 | 开工报告 / 进度报告 | `talk.card.startReport`·`stepReport` |
| 일 시키기 | Assign work | 仕事を依頼 | 交办工作 | `memo.assign` |
| 따로따로 / 한 일로 묶기 | Separately / As one task | 別々に / 1つにまとめる | 分别交办 / 合并为一项 | `memo.assign.each`·`bundle` |
| 이런 일 시켜 보세요 | Try asking for this | こんな仕事を頼んでみましょう | 试试让员工做这些 | `taskEx.title` |
| 내용 보기 | Show message | 内容を見る | 查看内容 | `taskEx.preview` |
| 직접 지시하기 | Write my own | 自分で指示する | 自己写指示 | `taskEx.direct` |
| 새 업무 | New task | 新しい業務 | 新任务 | `shell.newTask` |
| 쉬운 말 | Plain words | やさしい言葉 | 简单说法 | `v3set.reportStyle.easy` |
| 심부름 직원 | Errand assistant | お使い担当 | 跑腿助理 | `role.errand` |
| 엑셀 / 워드 / PPT | Excel / Word / PowerPoint | Excel / Word / PowerPoint | Excel / Word / PowerPoint | `doc.kind.*` |

### 0-4. 지금 창과 이름이 달랐던 곳 (이번에 앱 이름으로 맞춤)
- '오늘의 업무' 영어: 창은 "Today's tasks", 앱 메뉴는 **Today**.
- '이 방의 업무': 창은 "This room's tasks / この部屋の業務 / 本房间任务", 앱은 **Work in this room / このルームの業務 / 本群任务**.
- '더 보기' 일본어: 창은 "その他", PC 메뉴는 **もっと見る**(휴대폰 아래 탭만 その他).
- '사무실': 메뉴 이름은 **사무실 보기**(Office view).
- 단체방 이름은 앱 안에서도 두 가지로 쓰인다(영어 Group rooms/Rooms, 중국어 联合群/群聊). 여기서는 위 표대로 썼다. **확인 필요**(앱 쪽을 하나로 맞출지는 이번 범위 밖).

---

## 1. 한국어 (기준)

### 1-0. 목록 7줄
| # | 종류 | 제목 | 설명 |
|---|---|---|---|
| 1 | 바뀜 | 디자인과 사무실 그림이 새로워졌어요 | 메뉴는 6개로 줄었고, 화면은 라이트·다크 중에 골라요. |
| 2 | 새 기능 | 단체방에서 일의 흐름이 보여요 | 계획부터 단계별 보고까지 방에서 보고, 업무마다 대화를 따로 봐요. |
| 3 | 새 기능 | 메모한 글로 바로 일을 시켜요 | 노트에 적은 글을 골라 직원에게 맡기고, 진행 상황도 그 글 옆에서 봐요. |
| 4 | 새 기능 | 엑셀·파워포인트·워드로 결과물 받기 | 문서 파일로 받은 결과를 앱에서 미리 보고, 열거나 내려받아요. |
| 5 | 새 기능 | 예시를 골라 빈칸만 채우면 시작돼요 | '이런 일 시켜 보세요'에서 카드를 고르면 지시문이 저절로 완성돼요. |
| 6 | 새 기능 | 생활 심부름도 맡겨요 | 가격 비교나 구독 정리를 시켜요. 결제·예약 확정은 직원이 하지 않아요. |
| 7 | 새 기능 | '페이지 지켜보기'로 바뀐 것만 받아요 | 평일 아침 정해 둔 페이지를 확인하고, 달라진 점만 3줄로 알려 줘요. |

**그 밖에:** 화면 위 '사무실 알림', 묻기·맡기기·결재 탭으로 바뀐 바탕화면 비서, 직원이 멈췄을 때 쉬운 오류 안내와 [다시 맡기기], PC에서 직원 능력 추가, 결재 카드의 '실행하면 바뀌는 것'과 보낼 글 전문, 폰 8대까지 연결 등.
**주의:** PC와 폰 앱을 함께 업데이트해 주세요. 새 폰은 PC에서 허락해야 연결돼요.

### 1-1. 디자인·사무실 그림
- **1.0에서는:** 메뉴가 길었고, 앱을 켜면 사무실 지도가 첫 화면이었어요.
- **2.0에서는:** 반투명한 새 화면에 메뉴는 6개만 두고, 앱을 켜면 '오늘의 업무'부터 보여요.
- **할 수 있는 일**
  - 메뉴는 오늘의 업무·메모·대화·결재함·보고·결과물·비서 6개만 늘 보여요. 나머지는 '더 보기'에 있어요.
  - 첫 화면 '오늘의 업무'에서 내가 할 일, AI가 하는 일, 끝난 일을 한눈에 봐요.
  - 설정의 '화면 모드'에서 라이트·다크를 고르거나 기기 설정을 따르게 해요. 색 테마는 없어졌어요.
  - 사무실 지도는 '더 보기 › 사무실 보기'로 옮겼어요. 가구와 직원 그림도 새로 그렸어요.
- **어디서 쓰나요:** PC는 왼쪽 메뉴의 '더 보기 › 사무실 보기', 휴대폰은 아래 '더보기 › 사무실 보기'에서 새 사무실을 봐요.
- **[바로 가 보기]:** 버튼 글자 **사무실 보기** → 사무실 화면(`map`)을 연다. 업무 모드에서는 사무실이 메뉴에 없어 직원 화면으로 바뀌어 열린다(`store.ts` `shownView`). 업무 모드일 때는 버튼을 **오늘의 업무 보기**(`today`)로 바꾸는 것을 추천한다.
- **찍을 화면:** 사무실 지도(새 가구·직원 그림)가 가운데 크게, 왼쪽에 메뉴 6개와 '더 보기'가 함께 보이는 PC 화면. 라이트·다크를 반씩 이어 붙인 한 장이면 '화면 모드'까지 한 번에 보인다(이디자 판단). 휴대폰용은 사무실 화면 + 아래 탭.
- **근거:** `app/src/renderer/features/navGroups.ts`(주 메뉴 6개·업무 모드에서 사무실 빠짐), `renderer/layout/PhoneShell.tsx` 36행(아래 탭: 오늘의 업무·대화·결재함·메모 + 더보기), `shared/uiTheme.ts`(화면 모드 3가지), `shared/i18n/dict/featuresB.ts` `settingsPage.uiMode.*`, `changes.md` C1·C9·R1·R2(메뉴 10묶음 → 줄임, 색 테마 15종 없어짐, 첫 화면이 사무실 지도였음).

### 1-2. 단체방
- **1.0에서는:** 단체방 대화에 여러 업무 이야기가 한데 섞여 있었어요.
- **2.0에서는:** 일을 맡기면 착수·중간·완료 보고가 차례로 오고, 방 옆 '이 방의 업무'에 업무가 모여요.
- **할 수 있는 일**
  - 리더에게 맡기면 계획부터 올려요. 결재함에서 승인하면 시작하고, 단계마다 어디까지 했는지 알려 줘요.
  - '이 방의 업무'에서 업무를 누르면 그 업무 대화만 모아 보고, 거기서 이어서 말해요.
  - 방에서 말할 때 '받는 업무'로 어느 업무에 갈지 미리 보고 바꿔요. 멈춘 일은 이어서 하거나 다시 시켜요.
  - '사진·결과물' 버튼으로 그 방에 올라온 사진과 결과물만 모아 봐요.
- **어디서 쓰나요:** PC는 '대화'에서 단체방을 열면 옆에 '이 방의 업무'가 보여요. 창이 좁거나 휴대폰이면 방 이름 아래 업무 현황 줄을 눌러요.
- **[바로 가 보기]:** 버튼 글자 **대화 열기** → 대화 화면(`chat`)을 연다.
- **찍을 화면:** 단체방 한 곳. 가운데 대화에 '착수 보고' 카드와 '중간 보고'가 보이고, 오른쪽 '이 방의 업무' 칸에 업무 2~3개(진행 중 1, 끝남 1)가 보인다. 입력줄 위 '받는 업무:' 표시가 잘리지 않게.
- **근거:** `shared/i18n/dict/taskThread.ts`(받는 업무·업무 대화방), `talk.work.title`, `rh.tab.label`, `media.*`(이 방에 올라온 것만 모음), `talk.card.startReport`·`stepReport`, `memo.assign.guide.lead`(리더는 계획부터, 결재함에서 승인하면 시작), CHANGELOG `[2.0.0]` 새 기능 3번째 줄.
- **확인함(리더 검토):** '이 방의 업무 보기'(`rh.tab.label`)는 화면 낭독용 이름이라 눈에 보이는 버튼이 아니다. 휴대폰과 좁은 PC 창(대화 폭 1100 미만)에서는 방 이름 아래 현황 줄(`ChatRoomAside.tsx` `RoomSummaryLine`, 예: '업무 2개 진행 중')을 누르면 열린다. 4개 언어 문구를 고쳤다.

### 1-3. 메모
- **1.0에서는:** 메모가 없었어요. 시킬 일은 대화나 새 업무 창에 따로 적었어요.
- **2.0에서는:** 노트를 쓰다가 고른 글이나 할 일 줄을 그대로 직원에게 시켜요.
- **할 수 있는 일**
  - 글을 드래그하거나 할 일 줄의 [시키기]를 누르면 '일 시키기' 창이 떠요. 받을 직원만 고르면 돼요.
  - 여러 줄을 골랐으면 '따로따로' 시킬지 '한 일로 묶기'를 할지 골라요.
  - 시킨 글 옆에 진행 중·확인 필요·완료 같은 상태가 보여요.
  - 휴대폰에서는 읽기·체크·일 시키기만 돼요. 글쓰기는 PC에서 해 주세요. PC와 연결이 끊기면 읽기만 돼요.
- **어디서 쓰나요:** PC는 왼쪽 메뉴 '메모', 휴대폰은 아래 탭 '메모'에서 열어요.
- **[바로 가 보기]:** 버튼 글자 **메모 열기** → 메모 화면(`memo`)을 연다.
- **찍을 화면:** 노트 한 장. 할 일 줄 3~4개 중 한 줄은 '진행 중', 한 줄은 '완료' 상태가 붙어 있고, 한 줄 끝에 [시키기] 버튼이 보인다. 가능하면 '일 시키기' 창이 뜬 모습을 겹쳐서(받을 직원 고르는 칸이 보이게). 휴대폰용은 "휴대폰에서는 읽기·체크·시키기를 할 수 있어요" 안내 줄이 보이는 노트 화면.
- **근거:** `docs/specs/memo.md`, `renderer/features/memo/phoneMemo.ts` 16행 `CAN_WRITE`(터치 기기는 읽기·체크·시키기만), `shared/i18n/dict/memo.ts` `memo.readOnly`·`memo.offline.*`·`memo.assign.*`·`memo.state.*`·`memo.sentEmpty`.
- **주의:** 기획서(`memo.md` 8절 D7)는 "휴대폰 쓰기까지"로 정했지만 **지금 코드는 휴대폰 쓰기가 꺼져 있다.** 출시 전에 켜지면 4번째 줄을 고쳐야 한다.

### 1-4. 엑셀·파워포인트·워드
- **1.0에서는:** 엑셀·파워포인트·워드 파일은 앱에서 결과물로 볼 수 없었어요.
- **2.0에서는:** 직원이 만든 문서 파일이 업무 카드에 붙고, 앱 안에서 바로 내용을 봐요.
- **할 수 있는 일**
  - "결과는 엑셀 파일로 줘"라고 말하거나, 예시의 '결과를 어떤 파일로 받을까요?'에서 워드·엑셀·PPT를 골라요.
  - 업무 카드와 '보고·결과물'에서 문서를 간단히 미리 봐요.
  - PC에서는 [열기]로 내 컴퓨터의 워드·엑셀·파워포인트에서 열고, [내려받기]로 저장해요.
  - 휴대폰에서는 [내려받기]만 돼요. 미리보기는 간단한 모양이라, 정확한 모양은 파일을 열어 확인해 주세요.
- **어디서 쓰나요:** 업무 카드, 그리고 메뉴 '보고·결과물'에서 봐요. PC와 휴대폰이 같아요.
- **[바로 가 보기]:** 버튼 글자 **보고·결과물 열기** → 보고·결과물 화면(`gallery`)을 연다.
- **찍을 화면:** 업무 카드(또는 결과물 보기 창)에서 엑셀 표 미리보기가 열려 있고 [열기]·[내려받기] 버튼이 보이는 모습. 표는 5~6줄짜리 쉬운 내용(예: 가격 비교표)으로.
- **근거:** `shared/docKinds.ts`(docx·xlsx·pptx, 휴대폰엔 [열기] 없음), `shared/i18n/dict/doc.ts`(`doc.notice`·`doc.fail.*`), `renderer/features/doc/DocFiles.tsx`, 쓰이는 곳 `work/TaskCardDialog.tsx`·`results/ResultViewer.tsx`·`today/PendingDetail.tsx`, `taskExamples.ts` `taskEx.format`·`taskEx.fmt.*`. 1.10.1 코드에는 문서 미리보기 파일이 없다(`git grep` 확인).
- **확인함(리더 검토):** '결과를 어떤 파일로 받을까요?' 칸은 모든 예시의 빈칸 채우기 창에 뜬다(`ExampleFillDialog.tsx`, 조건 없음). 암호가 걸렸거나 너무 큰 파일은 미리보기가 안 되고 열기·내려받기만 된다(문구에는 넣지 않음).

### 1-5. 업무 예시
- **1.0에서는:** 무엇을 어떻게 시킬지 처음부터 직접 써야 했어요.
- **2.0에서는:** 예시 카드를 고르고 빈칸만 채우면 직원이 바로 시작해요.
- **할 수 있는 일**
  - 기획자·리서처·마케터처럼 직무별로 예시를 찾아보고, 카드를 눌러 빈칸을 채워요.
  - 누구에게 맡길지 고르고, [내용 보기]로 직원에게 갈 지시문을 미리 읽고 고칠 수 있어요.
  - 직원은 결과부터 쉬운 말로 짧게 보고해요. 어려운 용어는 풀어 쓰거나 맨 아래에 모아요.
  - 맞는 예시가 없으면 [직접 지시하기]로 하고 싶은 일을 그대로 적어요.
- **어디서 쓰나요:** '새 업무' 창의 예시 줄에서 골라요. '오늘의 업무'가 비어 있을 때는 첫 화면에도 보여요. PC와 휴대폰이 같아요.
- **[바로 가 보기]:** 버튼 글자 **예시 보기** → '이런 일 시켜 보세요' 전체 보기 창을 연다(`openExampleGallery()`).
- **찍을 화면:** '이런 일 시켜 보세요' 전체 보기 창. 위에 직무 탭, 아래에 카드 6장쯤. 가능하면 카드 하나를 눌러 빈칸 채우기 창이 뜬 모습(빈칸 2개 + '누구에게 맡길까요?')을 옆에 겹쳐서.
- **근거:** `renderer/features/examples/exampleStore.ts`·`ExampleCards.tsx`(빈 화면 카드 줄)·`taskExamples.ts`(예시 26장), `work/NewTaskDialog.tsx` 187행(새 업무 창 예시 줄), `shared/i18n/dict/taskExamples.ts` `taskEx.*`, 보고 말투는 `v3set.reportStyle.easy`('쉬운 말 (기본)').
- **나누기:** 계획·단계 보고 이야기는 2번에만 있다. 여기서는 시작하는 법과 보고 말투만 말한다.

### 1-6. 생활 심부름·심부름 직원
- **1.0에서는:** 생활 심부름 예시도, 심부름을 맡는 직무도 없었어요.
- **2.0에서는:** 심부름 예시 6가지와 '심부름 직원' 직무가 생겼어요.
- **할 수 있는 일**
  - 항공권 3곳 비교표, 상품 최저가 비교, 지원사업 공고 정리를 표로 받아요.
  - 안 쓰는 사이트 탈퇴 안내, 구독 서비스 정리, 리뷰·문의 글 초안도 맡겨요.
  - 직원을 고용할 때 직무로 '심부름 직원'을 고르면 심부름에 맞는 기본 지침이 들어가요.
  - 주문·결제·예약 확정은 직원이 하지 않아요. 로그인이 필요하면 먼저 알려 줘요.
- **어디서 쓰나요:** 예시는 '이런 일 시켜 보세요'의 리서처·자유 직무 탭에, '심부름 직원'은 직원 고용 창의 직무 목록에 있어요.
- **[바로 가 보기]:** 버튼 글자 **심부름 예시 보기** → '이런 일 시켜 보세요' 전체 보기 창을 연다(5번과 같은 창). 탭을 미리 골라 여는 길은 지금 없다(열 때마다 '전체' 탭). '전체' 탭의 맨 앞에 심부름 카드가 나오므로 그대로 쓴다(리더 확인).
- **찍을 화면:** '항공권 3곳 비교표' 빈칸 채우기 창(출발지·도착지·날짜 칸). 또는 그 결과로 온 3곳 비교표. 결제 화면·카드 번호처럼 "직원이 결제한다"로 읽힐 그림은 넣지 않는다.
- **근거:** `docs/plans/errand-2026-12/plan.md` 1·2절, `shared/i18n/dict/taskExamples.ts` `ERRAND_SAFETY`(주문·결제·예약 확정 금지, 로그인 필요하면 알림)·카드 6장 제목, `shared/types.ts` `ROLE_PRESETS`('심부름 직원'), `shared/hireGuide.ts` 17행, `role.errand`.

### 1-7. 페이지 지켜보기
- **1.0에서는:** '자주 쓰는 예약'에 출근 브리핑·퇴근 보고·주간 정리만 있었어요.
- **2.0에서는:** '페이지 지켜보기'가 생겨, 정해 둔 페이지의 달라진 점만 알려 줘요.
- **할 수 있는 일**
  - '일정'에서 [새 예약]을 누르고 '자주 쓰는 예약'의 '페이지 지켜보기'를 골라요.
  - 이름, 시각(평일 오전 9시), 지시문이 저절로 채워져요. 지시문 끝에 지켜볼 주소만 적어요.
  - 지난번과 비교해 바뀐 것만 3줄로 보고해요. 바뀐 게 없으면 '변화 없음' 한 줄만 와요.
  - PC 앱이 켜져 있어야 해요. 결재 방식이 '모두 결재'인 직원은 중간에 결재를 기다릴 수 있어요.
- **어디서 쓰나요:** PC는 왼쪽 메뉴 '더 보기 › 일정', 휴대폰은 아래 '더보기 › 일정'에서 [새 예약]을 눌러요.
- **[바로 가 보기]:** 버튼 글자 **일정 열기** → 일정 화면(`schedule`)을 연다.
- **찍을 화면:** 새 예약 창에서 '자주 쓰는 예약' 4개 가운데 '페이지 지켜보기'가 골라져 있고, 시각 09:00·평일과 지시문 앞부분이 채워진 모습. 옆이나 아래에 "바뀐 것 3줄" 보고 말풍선 하나를 붙이면 결과까지 보인다.
- **근거:** `renderer/features/schedule/ScheduleDetail.tsx` 31~36행(`PRESETS` 4개, 09:00·평일), `shared/i18n/dict/featuresB.ts` `schedule.preset.watch`·`watchInstruction`(3줄·변화 없음·첫 확인·확인 못 함), `v3sched.new`·`v3sched.presets`, `errand-2026-12/plan.md` 3절과 범위 밖('PC 꺼도 계속 일하기' 없음), 1.10.1 `SchedulePage.tsx`(예약 3종만 있었음).
- **확인함(리더 검토):** '모두 결재'면 멈출 수 있다는 안내는 예약 화면(`features/schedule`)에 없다. 그래서 4번째 줄을 이 안내로 바꿨다('첫 확인'·'확인 못 함' 설명은 뺌).

---

## 2. English

### 2-0. List
| # | Type | Title | Description |
|---|---|---|---|
| 1 | Changed | A new design and new office art | The menu is down to 6 items, and you can choose Light or Dark. |
| 2 | New | See how work moves in group rooms | Follow a job from plan to step-by-step reports, with a separate chat for each job. |
| 3 | New | Turn your notes into work | Select text in a note, assign it to staff, and see progress next to that text. |
| 4 | New | Get results as Excel, PowerPoint or Word | Preview document files in the app, then open or download them. |
| 5 | New | Pick an example and fill in the blanks | Choose a card in "Try asking for this" and the request is written for you. |
| 6 | New | Hand off everyday errands | Ask for price comparisons or a subscription review. Staff never pay or confirm bookings. |
| 7 | New | "Watch a page" reports only what changed | Each weekday morning it checks your page and tells you the changes in 3 lines. |

**More:** "Office alerts" at the top of the screen, the desktop secretary with Ask, Assign and Approve tabs, easy error messages with [Reassign] when staff stop, adding new skills to staff on the PC, "What will change" and the full text to be sent on approval cards, connecting up to 8 phones, and more.
**Note:** Please update the PC and phone apps together. A new phone must be approved on the PC before it connects.

### 2-1. Design and office art
- **In 1.0:** The menu was long, and the office map was the first screen.
- **In 2.0:** A new see-through look with just 6 menu items, and the app opens on "Today".
- **What you can do**
  - Only 6 items stay in the menu: Today, Memo, Chat, Approvals, Reports & results and Secretary. Everything else is under "More".
  - On "Today", see what you need to do, what AI is doing and what is finished.
  - In Settings, under "Appearance", choose Light or Dark, or match your device. Color themes are gone.
  - The office map moved to "More › Office view". Furniture and staff were redrawn.
- **Where to find it:** On the PC, open "More › Office view" in the left menu. On your phone, tap "More › Office view" at the bottom.
- **Button:** Open Office view (work mode: Open Today)

### 2-2. Group rooms
- **In 1.0:** Talk about several jobs was mixed together in one group room.
- **In 2.0:** After you assign a job, kickoff, progress and final reports arrive in order, and jobs are gathered in "Work in this room".
- **What you can do**
  - A lead submits a plan first. Approve it in Approvals and work starts, with an update at each step.
  - Click a job in "Work in this room" to see only that job's messages and keep talking there.
  - Before you send, "Goes to" shows which job your message joins, and you can change it. Resume or redo a stalled job.
  - Use "Photos & results" to see only the photos and results posted in that room.
- **Where to find it:** On the PC, open a group room in "Chat" and "Work in this room" is beside it. In a narrow window or on your phone, tap the work status line under the room name.
- **Button:** Open Chat

### 2-3. Memo
- **In 1.0:** There was no Memo. You wrote each request separately in a chat or a new task.
- **In 2.0:** While writing a note, assign the text you select or a to-do line straight to staff.
- **What you can do**
  - Drag over text or press [Assign] on a to-do line, and "Assign work" opens. Just choose who gets it.
  - With several lines selected, choose "Separately" or "As one task".
  - Next to assigned text you see its status, such as In progress, Needs you or Done.
  - On your phone you can read, check off and assign only. Please write on your PC. If the PC is disconnected, the phone is read only.
- **Where to find it:** On the PC, open "Memo" in the left menu. On your phone, tap the "Memo" tab at the bottom.
- **Button:** Open Memo

### 2-4. Excel, PowerPoint and Word
- **In 1.0:** Excel, PowerPoint and Word files could not be viewed as results in the app.
- **In 2.0:** Document files your staff make are attached to the task card, and you can look inside them in the app.
- **What you can do**
  - Say "Give me the result as an Excel file", or choose Word, Excel or PowerPoint under "What file should the result be?" in an example.
  - See a simple preview on the task card and in "Reports & results".
  - On the PC, [Open] opens the file in Word, Excel or PowerPoint on your computer, and [Download] saves it.
  - On your phone, only [Download] is available. The preview is simplified, so open the file to check the exact layout.
- **Where to find it:** On task cards and in "Reports & results". It is the same on PC and phone.
- **Button:** Open Reports & results

### 2-5. Task examples
- **In 1.0:** You had to write every request from scratch.
- **In 2.0:** Pick an example card, fill in the blanks, and your staff starts right away.
- **What you can do**
  - Browse examples by role, such as Planner, Researcher or Marketer, then tap a card and fill in the blanks.
  - Choose who should do it, and use [Show message] to read and edit the request before it is sent.
  - Staff report in plain words, result first and short. Hard terms are explained or moved to the bottom.
  - If nothing fits, use [Write my own] and describe what you want done.
- **Where to find it:** In the example row of the "New task" window. When "Today" is empty, examples also show on the first screen. It is the same on PC and phone.
- **Button:** See examples

### 2-6. Everyday errands and the Errand assistant
- **In 1.0:** There were no errand examples and no role for errands.
- **In 2.0:** There are 6 errand examples and a new "Errand assistant" role.
- **What you can do**
  - Get tables for "Compare flights on 3 sites", "Find the lowest price" and "Sum up a grant notice".
  - Also ask for "How to close unused accounts", "Review my subscriptions" and "Draft a review or inquiry".
  - When you hire, choose the "Errand assistant" role and it comes with basic instructions for errands.
  - Staff do not place orders, pay or confirm bookings. If a login is needed, they tell you first.
- **Where to find it:** Examples are under the Researcher and General tabs of "Try asking for this". "Errand assistant" is in the role list when you hire.
- **Button:** See errand examples

### 2-7. Watch a page
- **In 1.0:** "Common schedules" had only Morning briefing, End-of-day report and Weekly summary.
- **In 2.0:** "Watch a page" is new. It tells you only what changed on a page you choose.
- **What you can do**
  - In "Schedule", press [New schedule] and choose "Watch a page" under "Common schedules".
  - The name, time (weekdays at 9:00 AM) and request are filled in. Just add the page address at the end of the request.
  - It compares with last time and reports only the changes, in 3 lines. If nothing changed, you get one line: "No changes".
  - The PC app must be running. Staff set to "Approve all" may pause to wait for your approval.
- **Where to find it:** On the PC, open "More › Schedule" in the left menu. On your phone, tap "More › Schedule" at the bottom, then press [New schedule].
- **Button:** Open Schedule

---

## 3. 日本語

### 3-0. 一覧
| # | 種類 | タイトル | 説明 |
|---|---|---|---|
| 1 | 変更 | デザインとオフィスの絵が新しくなりました | メニューは6つに減り、画面はライトとダークから選べます。 |
| 2 | 新機能 | グループルームで仕事の流れが見えます | 計画から段階ごとの報告までルームで見られ、業務ごとに会話を分けて見られます。 |
| 3 | 新機能 | メモした文章でそのまま仕事を頼めます | ノートの文章を選んで社員に任せ、進み具合もその文章の横で見られます。 |
| 4 | 新機能 | Excel・PowerPoint・Wordで成果物を受け取る | 文書ファイルの成果物をアプリでプレビューし、開いたりダウンロードしたりできます。 |
| 5 | 新機能 | 例を選んで空欄を埋めるだけで始まります | 「こんな仕事を頼んでみましょう」でカードを選ぶと、指示文が自動でできあがります。 |
| 6 | 新機能 | 暮らしのお使いも任せられます | 価格比較やサブスクの整理を頼めます。支払いや予約の確定は社員が行いません。 |
| 7 | 新機能 | 「ページを見守る」で変わったことだけ届きます | 平日の朝に決めたページを確認し、変わった点だけを3行で知らせます。 |

**その他:** 画面の上の「オフィス通知」、質問・依頼・決裁のタブに変わったデスクトップ秘書、社員が止まったときのやさしいエラー案内と[再依頼]、PCでの社員の能力追加、決裁カードの「実行すると変わること」と送る文章の全文表示、スマホ8台までの接続など。
**注意:** PCとスマホのアプリを一緒にアップデートしてください。新しいスマホはPCで許可すると接続できます。

### 3-1. デザイン・オフィスの絵
- **1.0では:** メニューが長く、アプリを開くとオフィスの地図が最初の画面でした。
- **2.0では:** すりガラスのような新しい画面でメニューは6つだけになり、アプリを開くと「今日の業務」から始まります。
- **できること**
  - メニューは今日の業務・メモ・会話・決裁箱・報告・成果物・秘書の6つだけが常に見えます。ほかは「もっと見る」にあります。
  - 最初の画面「今日の業務」で、自分がやること、AIがやっていること、終わったことをひと目で見られます。
  - 設定の「表示モード」でライトかダークを選ぶか、端末の設定に合わせられます。カラーテーマはなくなりました。
  - オフィスの地図は「もっと見る › オフィスを見る」に移りました。家具と社員の絵も描き直しました。
- **どこで使う?:** PCは左メニューの「もっと見る › オフィスを見る」、スマホは下の「その他 › オフィスを見る」で新しいオフィスを見られます。
- **ボタン:** オフィスを見る（業務モードでは「今日の業務を見る」）

### 3-2. グループルーム
- **1.0では:** グループルームの会話に、いくつもの業務の話が混ざっていました。
- **2.0では:** 仕事を任せると着手報告・中間報告・完了報告が順に届き、ルームの横の「このルームの業務」に業務がまとまります。
- **できること**
  - リーダーに任せるとまず計画を出します。決裁箱で承認すると始まり、段階ごとにどこまで進んだかを知らせます。
  - 「このルームの業務」で業務を押すと、その業務の会話だけをまとめて見て、そこで続きを話せます。
  - ルームで話すとき、「記録先」でどの業務に入るかを先に確かめて変えられます。止まった仕事は続きから、またはやり直しで再開できます。
  - 「写真・成果物」ボタンで、そのルームに投稿された写真と成果物だけをまとめて見られます。
- **どこで使う?:** PCは「会話」でグループルームを開くと横に「このルームの業務」が出ます。ウィンドウが狭いときやスマホでは、ルーム名の下の業務状況の行を押します。
- **ボタン:** 会話を開く

### 3-3. メモ
- **1.0では:** メモはありませんでした。頼みたいことは会話や新しい業務の画面に別に書いていました。
- **2.0では:** ノートを書きながら、選んだ文章ややることの行をそのまま社員に頼めます。
- **できること**
  - 文章をドラッグするか、やることの行の[依頼する]を押すと「仕事を依頼」の画面が出ます。担当する社員を選ぶだけです。
  - 複数の行を選んだときは、「別々に」頼むか「1つにまとめる」かを選べます。
  - 頼んだ文章の横に、進行中・確認が必要・完了などの状態が出ます。
  - スマホでは読む・チェック・依頼だけができます。文章はPCで書いてください。PCとの接続が切れると読むだけになります。
- **どこで使う?:** PCは左メニューの「メモ」、スマホは下のタブの「メモ」から開きます。
- **ボタン:** メモを開く

### 3-4. Excel・PowerPoint・Word
- **1.0では:** Excel・PowerPoint・Wordのファイルは、アプリで成果物として見られませんでした。
- **2.0では:** 社員が作った文書ファイルが業務カードに付き、アプリの中ですぐ内容を見られます。
- **できること**
  - 「結果はExcelファイルでください」と伝えるか、例の「結果をどのファイルで受け取りますか?」でWord・Excel・PowerPointを選びます。
  - 業務カードと「報告・成果物」で、文書を簡単にプレビューできます。
  - PCでは[開く]でパソコンのWord・Excel・PowerPointで開き、[ダウンロード]で保存します。
  - スマホでは[ダウンロード]だけができます。プレビューは簡易表示なので、正確な見た目はファイルを開いて確かめてください。
- **どこで使う?:** 業務カードと、メニューの「報告・成果物」で見られます。PCもスマホも同じです。
- **ボタン:** 報告・成果物を開く

### 3-5. 仕事の例
- **1.0では:** 何をどう頼むかを、最初から自分で書く必要がありました。
- **2.0では:** 例のカードを選んで空欄を埋めるだけで、社員がすぐに始めます。
- **できること**
  - 企画・リサーチ・マーケターなど職種ごとに例を探し、カードを押して空欄を埋めます。
  - 誰に任せるかを選び、[内容を見る]で社員への指示文を先に読んで直せます。
  - 社員は結果から、やさしい言葉で短く報告します。難しい用語は言い換えるか、いちばん下にまとめます。
  - 合う例がなければ、[自分で指示する]でやりたいことをそのまま書けます。
- **どこで使う?:** 「新しい業務」の画面の例の行から選びます。「今日の業務」が空のときは最初の画面にも出ます。PCもスマホも同じです。
- **ボタン:** 例を見る

### 3-6. 暮らしのお使い・お使い担当
- **1.0では:** 暮らしのお使いの例も、お使いを受け持つ職種もありませんでした。
- **2.0では:** お使いの例6つと、職種「お使い担当」ができました。
- **できること**
  - 「航空券を3サイトで比較」「商品の最安値を比較」「助成金の公募要領を整理」を表で受け取れます。
  - 「使わないサイトの退会案内」「サブスクを整理」「レビュー・問い合わせ文の下書き」も任せられます。
  - 社員を雇うときに職種で「お使い担当」を選ぶと、お使いに合った基本の指針が入ります。
  - 注文・支払い・予約の確定は社員が行いません。ログインが必要なときは先に知らせます。
- **どこで使う?:** 例は「こんな仕事を頼んでみましょう」のリサーチ・フリーのタブに、「お使い担当」は社員を雇う画面の職種リストにあります。
- **ボタン:** お使いの例を見る

### 3-7. ページを見守る
- **1.0では:** 「よく使う予約」には朝のブリーフィング・退勤報告・週次まとめだけがありました。
- **2.0では:** 「ページを見守る」が加わり、決めたページの変わった点だけを知らせます。
- **できること**
  - 「予定」で[新しい予約]を押し、「よく使う予約」の「ページを見守る」を選びます。
  - 名前、時刻(平日の午前9時)、指示文が自動で入ります。指示文の最後に見守るアドレスだけを書きます。
  - 前回と比べて変わったことだけを3行で報告します。変わっていなければ「変化なし」の1行だけが届きます。
  - PCのアプリが起動している必要があります。「すべて承認」に設定した社員は、途中で承認を待つことがあります。
- **どこで使う?:** PCは左メニューの「もっと見る › 予定」、スマホは下の「その他 › 予定」で[新しい予約]を押します。
- **ボタン:** 予定を開く

---

## 4. 中文

### 4-0. 列表
| # | 类型 | 标题 | 说明 |
|---|---|---|---|
| 1 | 变化 | 设计和办公室画面焕然一新 | 菜单精简为6项，画面可选浅色或深色。 |
| 2 | 新功能 | 在群聊里看清工作的进展 | 从计划到每一步的汇报都能在群里看到，每项任务还有单独的对话。 |
| 3 | 新功能 | 用备忘录里的文字直接交办 | 选中笔记里的文字交给员工，进度就显示在那段文字旁边。 |
| 4 | 新功能 | 以 Excel、PowerPoint、Word 接收成果 | 文档成果可以在应用里预览，也可以打开或下载。 |
| 5 | 新功能 | 选个示例，填好空格就能开始 | 在“试试让员工做这些”里选一张卡片，指示会自动写好。 |
| 6 | 新功能 | 生活琐事也能交办 | 可以让员工比价或整理订阅。付款和确认预订，员工不会去做。 |
| 7 | 新功能 | “关注页面变化”只汇报变了什么 | 工作日早上查看你指定的页面，只用3行告诉你有变化的地方。 |

**其他：** 屏幕上方的“办公室提醒”、改为提问·委派·审批标签的桌面助理、员工停下时易懂的错误提示与[重新交办]、在电脑上给员工添加新能力、审批卡片上的“执行后会改变什么”和待发送内容全文、最多连接8部手机等。
**注意：** 请同时更新电脑和手机应用。新手机需要在电脑上批准才能连接。

### 4-1. 设计与办公室画面
- **1.0 时：** 菜单很长，打开应用后首先看到的是办公室地图。
- **2.0 起：** 换成半透明的新画面，菜单只留6项，打开应用先看到“今日任务”。
- **可以做的事**
  - 菜单只常驻6项：今日任务、备忘录、对话、审批箱、报告·成果、秘书。其余都在“更多”里。
  - 在首页“今日任务”一眼看到我要做的事、AI 正在做的事和已完成的事。
  - 在设置的“显示模式”里选浅色或深色，也可以跟随设备。颜色主题已取消。
  - 办公室地图移到了“更多 › 查看办公室”。家具和员工的画面也重新绘制了。
- **在哪里使用：** 电脑上在左侧菜单的“更多 › 查看办公室”，手机上在底部的“更多 › 查看办公室”查看新办公室。
- **按钮：** 查看办公室（工作模式下为“查看今日任务”）

### 4-2. 群聊
- **1.0 时：** 群聊里好几项任务的对话混在一起。
- **2.0 起：** 交办后，开工报告、进度报告、完成报告会依次送达，任务集中显示在旁边的“本群任务”里。
- **可以做的事**
  - 交给负责人时，会先提交计划。你在审批箱批准后开始，每一步都会告诉你进行到哪里。
  - 在“本群任务”里点开一项任务，就只看这项任务的对话，并在那里接着说。
  - 在群里发言前，可以通过“归入任务”先看这句话会归到哪项任务，并可更改。停下的任务可以继续或重新交办。
  - 点“图片·成果”按钮，只查看这个群里发布的图片和成果。
- **在哪里使用：** 电脑上在“对话”里打开群聊，旁边就是“本群任务”。窗口较窄或在手机上时，点群名下方的任务状态栏。
- **按钮：** 打开对话

### 4-3. 备忘录
- **1.0 时：** 没有备忘录。要交办的事只能另外写在对话或新任务里。
- **2.0 起：** 写笔记时，把选中的文字或待办行直接交给员工。
- **可以做的事**
  - 拖选文字，或点击待办行的[交办]，就会弹出“交办工作”。只需选择接收的员工。
  - 选了多行时，可以选“分别交办”或“合并为一项”。
  - 已交办的文字旁会显示进行中、需要确认、已完成等状态。
  - 手机上只能查看、勾选和交办。请在电脑上写内容。与电脑断开连接时只能查看。
- **在哪里使用：** 电脑上点左侧菜单的“备忘录”，手机上点底部标签的“备忘录”。
- **按钮：** 打开备忘录

### 4-4. Excel、PowerPoint、Word
- **1.0 时：** Excel、PowerPoint、Word 文件无法在应用里作为成果查看。
- **2.0 起：** 员工做好的文档会附在任务卡片上，在应用里就能直接看内容。
- **可以做的事**
  - 说一句“结果请做成Excel文件”，或在示例的“结果要什么文件?”里选 Word、Excel 或 PPT。
  - 在任务卡片和“报告·成果”里简单预览文档。
  - 在电脑上，点[打开]会用本机的 Word、Excel、PowerPoint 打开，点[下载]可保存。
  - 在手机上只能[下载]。预览是简化显示，准确的版式请打开文件确认。
- **在哪里使用：** 在任务卡片和菜单“报告·成果”里查看。电脑和手机相同。
- **按钮：** 打开报告·成果

### 4-5. 任务示例
- **1.0 时：** 要做什么、怎么交办，都得从头自己写。
- **2.0 起：** 选一张示例卡片，填好空格，员工就会马上开始。
- **可以做的事**
  - 按策划、研究员、营销等职务查找示例，点开卡片填写空格。
  - 选择交给谁，并通过[查看内容]先阅读、修改发给员工的指示。
  - 员工会先说结果，用简单的说法简短汇报。难懂的术语会换种说法，或集中放在最下面。
  - 没有合适的示例时，点[自己写指示]，直接写下想做的事。
- **在哪里使用：** 在“新任务”窗口的示例一栏里选择。“今日任务”为空时，首页也会显示。电脑和手机相同。
- **按钮：** 查看示例

### 4-6. 生活琐事·跑腿助理
- **1.0 时：** 既没有生活琐事的示例，也没有负责跑腿的职务。
- **2.0 起：** 新增6个跑腿示例和“跑腿助理”职务。
- **可以做的事**
  - “3家机票比价表”“商品最低价对比”“整理扶持项目公告”都会以表格交给你。
  - “闲置网站注销指南”“整理订阅服务”“评价·咨询文字初稿”也可以交办。
  - 招聘员工时把职务选为“跑腿助理”，就会带上适合跑腿的基本指引。
  - 下单、付款、确认预订，员工不会去做。需要登录时会先告诉你。
- **在哪里使用：** 示例在“试试让员工做这些”的研究员、通用标签里，“跑腿助理”在招聘窗口的职务列表里。
- **按钮：** 查看跑腿示例

### 4-7. 关注页面变化
- **1.0 时：** “常用预约”里只有上班简报、下班汇报和每周总结。
- **2.0 起：** 新增“关注页面变化”，只告诉你指定页面有变化的地方。
- **可以做的事**
  - 在“日程”里点[新预约]，在“常用预约”中选择“关注页面变化”。
  - 名称、时间（工作日上午9点）和指示会自动填好。只需在指示末尾写上要关注的地址。
  - 与上次对比，只用3行汇报有变化的地方。没有变化时只会收到一行“无变化”。
  - 电脑上的应用需要保持运行。设为“全部审批”的员工可能会中途等待你审批。
- **在哪里使用：** 电脑上在左侧菜单的“更多 › 日程”，手机上在底部的“更多 › 日程”里点[新预约]。
- **按钮：** 打开日程

---

## 5. 구현·디자인 단계에 넘길 것
- **[바로 가 보기] 여는 곳 요약**
  | # | 버튼 글자(한국어) | 여는 곳 |
  |---|---|---|
  | 1 | 사무실 보기 (업무 모드: 오늘의 업무 보기) | `setView('map')` / 업무 모드면 `setView('today')` |
  | 2 | 대화 열기 | `setView('chat')` |
  | 3 | 메모 열기 | `setView('memo')` |
  | 4 | 보고·결과물 열기 | `setView('gallery')` |
  | 5 | 예시 보기 | `openExampleGallery()` |
  | 6 | 심부름 예시 보기 | `openExampleGallery()` ('전체' 탭으로 열림) |
  | 7 | 일정 열기 | `setView('schedule')` |
- 사진은 지금 `whatsNewShots`의 8장(1-design … 8-examples, 4개 언어)을 7장으로 다시 찍는다. 3(메모)·4(문서)·6(심부름)·7(지켜보기)은 새로 찍어야 한다. 1·2·5는 기존 사진을 손봐 쓸 수 있는지 이디자가 판단한다.
- 지금 사전의 `wn20.alerts.*`·`wn20.secretary.*`·`wn20.pixel.*`·`wn20.steps.*`·`wn20.home.*`는 목록에서 빠진다. 내용은 1번·2번 자세히와 '그 밖에'로 옮겼다.
- CHANGELOG `[2.0.0]`과 말이 다른 곳은 없다(메모 휴대폰 범위, 결제·예약 확정 안 함, 3줄 보고, 문서 열기·내려받기 모두 같은 뜻).

## 6. 확인 못 한 것
- 앱을 켜서 화면으로 본 것은 없다. 위치 설명(오른쪽 칸, 버튼 자리)은 코드 이름과 기존 문서로 썼다.
- 영어·일본어·중국어는 원어민 검토를 받지 않았다.
- 항목별 '확인 필요' 4가지(2·4·6·7번)는 리더가 코드로 확인해 각 항목에 적었다. 화면으로 보는 확인은 시안 사진을 찍을 때 함께 한다.
