# '새로워진 점' 2.0 문구 (8줄 + CHANGELOG 2.0 글, 4개 언어)

작성 2026-12-14 · 김기획 · 2단계(글쓰기) · 근거: `changes.md`, CHANGELOG 초안(`2.0.0`, 출시일 2026-12-20은 임시), 앱 코드.
출시 버전 이름 2.0.0·날짜는 **대표 미확인 가정**(출시 때 확정).

코드로 확인한 것(글에 쓴 근거)
- '사무실 알림' 이름: `shared/i18n/dict/v2shell.ts` `island.cardLabel` = 사무실 알림 / Office alerts / オフィス通知 / 办公室提醒. '다이나믹 아일랜드'는 쓰지 않음.
- 알림 내용: 허락 요청·질문·오류로 멈춤·일 끝남·AI 요금제 사용량(`island.line.*`), 펼치면 [허용/반려]·[열기]·[자세히 보기] (`island.allow/reject/open/details`).
- 비서 탭 3개 묻기·맡기기·결재(`deskPet.tab.*`). 쓰다듬기 = 마우스를 캐릭터 머리 위에서 좌우로 문지르면 하트(`PetCharacter.tsx` `useRub`).
- 폰 8대까지 연결(`connect.replace.desc`).
- **확인 못 한 것**: 앱을 직접 켜 보지 않았음. "알림을 누르면 바로 이동"은 [열기] 버튼이 있다는 것까지만 확인해, 글에서는 "열 수 있어요"로 썼음.

## 1. 창에 들어갈 8줄 (종류 · 제목(35자 이내) · 설명 1문장)

종류 표기: 새 기능 / New / 新機能 / 新功能, 바뀜 / Changed / 変更 / 变化.

### 한국어
| # | 종류 | 제목 | 설명 |
|---|---|---|---|
| 1 | 바뀜 | 디자인이 통째로 새로워졌어요 | 반투명 유리 느낌의 새 화면이고, 라이트·다크 두 가지로 골라요. |
| 2 | 바뀜 | 첫 화면은 '오늘의 업무', 메뉴는 5개 | 사무실 지도는 '더 보기' 안으로 옮겼어요. |
| 3 | 새 기능 | 화면 위에 '사무실 알림'이 떠요 | 누가 일하는지, 허락·질문·완료 소식을 한 줄로 보여 주고 바로 열어 볼 수 있어요. |
| 4 | 바뀜 | 비서 창이 새로워졌어요 | 묻기·맡기기·결재 탭으로 나뉘고, 머리 위를 문지르면 하트가 떠요. |
| 5 | 바뀜 | 사무실과 직원 그림을 새로 그렸어요 | 가구와 직원이 새 도트 그림으로 바뀌었어요. |
| 6 | 새 기능 | 일을 맡기면 단계마다 보고해요 | 시작할 때, 중간에 몇 번째 단계인지, 끝났을 때 차례로 알려 줘요. |
| 7 | 새 기능 | 대화방 옆에 '이 방의 업무' 칸 | 그 방에서 한 일을 모아 보고, 멈춘 일은 이어서 하거나 다시 시킬 수 있어요. |
| 8 | 새 기능 | '이런 일 시켜 보세요' 예시와 능력 추가 | 예시를 골라 칸만 채우면 일이 시작되고, 직원에게 새 능력을 추가할 수 있어요. |

그 밖에(한 줄): 결재 카드의 '실행하면 바뀌는 것', 쉬운 오류 안내와 [다시 맡기기], 대화방 사진 모아 보기, 폰 여러 대 연결 등.
경고(한 줄): PC와 폰 앱을 함께 업데이트해 주세요. 새 폰은 PC에서 허락해야 연결돼요.

### English
| # | Type | Title | Description |
|---|---|---|---|
| 1 | Changed | A fully refreshed design | A new see-through glass look, with Light and Dark modes to choose from. |
| 2 | Changed | Home is "Today's tasks"; 5 menu items | The office map moved inside "More". |
| 3 | New | "Office alerts" appear at the top | See who is working and approvals, questions and finished tasks in one line, and open them right away. |
| 4 | Changed | A new secretary window | It has Ask, Assign and Approve tabs, and hearts float up when you rub its head. |
| 5 | Changed | Redrawn office and staff art | Furniture and staff have new pixel-art looks. |
| 6 | New | Staff report at every step | You hear at the start, at each step along the way, and at the end. |
| 7 | New | A "This room's tasks" panel by each chat | See all work done in that room, and resume or redo stalled tasks. |
| 8 | New | "Try asking for…" examples and new skills | Pick an example and fill in the blanks to start, and add new skills to your staff. |

More (one line): "What will change" on approval cards, easy error messages with [Reassign], browsing a chat's photos, connecting several phones, and more.
Warning (one line): Please update the PC and phone apps together. A new phone must be approved on the PC before it connects.

### 日本語
| # | 種類 | タイトル | 説明 |
|---|---|---|---|
| 1 | 変更 | デザインが丸ごと新しくなりました | すりガラスのような新しい画面で、ライトとダークから選べます。 |
| 2 | 変更 | 最初の画面は「今日の業務」、メニューは5つ | オフィスの地図は「その他」の中に移りました。 |
| 3 | 新機能 | 画面の上に「オフィス通知」が出ます | 誰が作業中か、許可・質問・完了を1行で表示し、すぐ開けます。 |
| 4 | 変更 | 秘書ウィンドウが新しくなりました | 質問・依頼・決裁のタブに分かれ、頭の上をなでるとハートが出ます。 |
| 5 | 変更 | オフィスと社員の絵を描き直しました | 家具と社員が新しいドット絵になりました。 |
| 6 | 新機能 | 仕事を任せると段階ごとに報告します | 開始時、途中の段階、終了時の順に知らせます。 |
| 7 | 新機能 | チャットの横に「この部屋の業務」欄 | その部屋の仕事をまとめて見られ、止まった仕事は続きから、またはやり直しで再開できます。 |
| 8 | 新機能 | 「こんな仕事を頼もう」の例と能力の追加 | 例を選んで空欄を埋めるだけで開始でき、社員に新しい能力も追加できます。 |

その他(1行): 決裁カードの「実行すると変わること」、やさしいエラー案内と[再依頼]、チャットの写真まとめ表示、スマホの複数台接続など。
警告(1行): PCとスマホのアプリを一緒にアップデートしてください。新しいスマホはPCで許可すると接続できます。

### 中文
| # | 类型 | 标题 | 说明 |
|---|---|---|---|
| 1 | 变化 | 设计全面焕新 | 全新的半透明玻璃质感，可选浅色或深色。 |
| 2 | 变化 | 首页是“今日任务”，菜单精简为5项 | 办公室地图移到了“更多”里。 |
| 3 | 新功能 | 屏幕上方出现“办公室提醒” | 一行显示谁在工作，以及批准、提问、完成的消息，可直接打开。 |
| 4 | 变化 | 助理窗口焕新 | 分为提问、委派、审批三个标签，摸摸它的头顶会冒出爱心。 |
| 5 | 变化 | 重新绘制办公室和员工 | 家具和员工换成了新的像素画。 |
| 6 | 新功能 | 交办任务后每一步都会汇报 | 开始时、进行到第几步、完成时依次通知你。 |
| 7 | 新功能 | 聊天旁新增“本房间任务”栏 | 集中查看该房间的任务，停下的任务可继续或重新交办。 |
| 8 | 新功能 | “试试这样的任务”示例与新增能力 | 选个示例填写空格即可开始，还能给员工添加新能力。 |

其他(一行): 审批卡片的“执行后会改变什么”、易懂的错误提示与[重新交办]、聊天照片集中浏览、连接多部手机等。
警告(一行): 请同时更新电脑和手机应用。新手机需要在电脑上批准才能连接。

## 2. CHANGELOG 2.0 글 전문

규칙 점검: 한눈에 보기 5줄·각 35자 이내(공백 포함), 새 기능 2개·개선 4개. 8줄의 내용과 일치(1·5는 '그 밖에', 2·4·8은 한눈에·개선 항목에 포함).
넣을 때: 각 언어 CHANGELOG 파일의 맨 위(규칙 아래, 1.10.1 앞)에, 앱 버전은 2.0.0으로.

### CHANGELOG.md (한국어)
```markdown
## [2.0.0] - 2026-12-20

### 한눈에 보기
- **새 기능** 첫 화면이 '오늘의 업무'로 바뀌었어요
- **새 기능** 화면 위에 '사무실 알림'이 떠요
- **새 기능** 일을 시키면 단계마다 보고가 와요
- **개선** 메뉴는 5개, 나머지는 '더 보기'에
- **개선** 디자인이 새로워지고 라이트·다크만 남았어요

PC와 폰 앱을 함께 업데이트해 주세요. 새 폰은 PC에서 허락해야 연결돼요.

### 새 기능
- 첫 화면이 '오늘의 업무'로 바뀌었어요. 내가 할 일·AI가 하는 일·끝난 일을 한눈에 볼 수 있어요.
- 화면 위에 '사무실 알림'이 떠요. 누가 일하는지와 허락·질문·완료 소식을 한 줄로 보여 줘요.
- 일을 시키면 시작, 몇 번째 단계, 끝날 때 차례로 보고가 와요.
- 대화방 옆 '이 방의 업무' 칸에서 그 방의 일을 모아 보고, 멈춘 일을 이어서 하거나 다시 시킬 수 있어요.
- '이런 일 시켜 보세요' 예시를 고르면 일을 바로 시작하고, 직원에게 새 능력도 추가할 수 있어요.

### 개선
- 메뉴를 5개로 줄이고 나머지는 '더 보기'에 모았어요. 사무실 지도는 '더 보기 › 사무실'에 있어요.
- 반투명 새 디자인이 됐어요. 색 테마는 없어지고 라이트·다크 두 가지로 단순해졌어요.
- 바탕화면 비서가 묻기·맡기기·결재 탭으로 새로워졌고, 사무실과 직원 그림도 새로 그렸어요.
- 새 폰은 PC에서 허락해야 연결돼요. 폰은 8대까지 연결할 수 있어요.
```

### CHANGELOG.en.md
```markdown
## [2.0.0] - 2026-12-20

### At a glance
- **New** Home is now "Today's tasks"
- **New** "Office alerts" appear at the top
- **New** Staff report at every step
- **Better** 5 menu items; the rest are in "More"
- **Better** New design, with Light and Dark only

Please update the PC and phone apps together. A new phone must be approved on the PC to connect.

### New features
- Home is now "Today's tasks". See what you need to do, what the AI is doing, and what's finished at a glance.
- "Office alerts" appear at the top of the screen, showing who is working and approvals, questions and finished tasks in one line.
- When you assign work, you get reports at the start, at each step, and at the end.
- The "This room's tasks" panel next to a chat gathers that room's work, and lets you resume or redo stalled tasks.
- Pick a "Try asking for…" example to start work right away, and add new skills to your staff.

### Improvements
- The menu is down to 5 items and the rest are in "More". The office map is under "More › Office".
- A new see-through design. Color themes are gone, and it's simply Light or Dark.
- The desktop secretary is redone with Ask, Assign and Approve tabs, and the office and staff art is redrawn.
- A new phone must be approved on the PC before it connects. You can connect up to 8 phones.
```

### CHANGELOG.ja.md
```markdown
## [2.0.0] - 2026-12-20

### ひと目で
- **新機能** 最初の画面が「今日の業務」に
- **新機能** 画面の上に「オフィス通知」が出ます
- **新機能** 仕事を頼むと段階ごとに報告が届きます
- **改善** メニューは5つ、残りは「その他」に
- **改善** 新デザインでライト・ダークのみに

PCとスマホのアプリを一緒に更新してください。新しいスマホはPCで許可すると接続できます。

### 新機能
- 最初の画面が「今日の業務」になりました。自分の仕事・AIの仕事・終わった仕事をひと目で見られます。
- 画面の上に「オフィス通知」が出ます。誰が作業中か、許可・質問・完了を1行で知らせます。
- 仕事を頼むと、開始・途中の段階・終了の順に報告が届きます。
- チャットの横の「この部屋の業務」欄で、その部屋の仕事をまとめて見られ、止まった仕事は続きからやり直せます。
- 「こんな仕事を頼もう」の例を選ぶとすぐ始められ、社員に新しい能力も追加できます。

### 改善
- メニューを5つに減らし、残りは「その他」にまとめました。オフィスの地図は「その他 › オフィス」にあります。
- すりガラスのような新デザインになりました。カラーテーマはなくなり、ライトとダークの2つになりました。
- デスクトップの秘書が質問・依頼・決裁のタブで新しくなり、オフィスと社員の絵も描き直しました。
- 新しいスマホはPCで許可すると接続できます。スマホは8台まで接続できます。
```

### CHANGELOG.zh.md
```markdown
## [2.0.0] - 2026-12-20

### 一览
- **新功能** 首页变为“今日任务”
- **新功能** 屏幕上方出现“办公室提醒”
- **新功能** 交办任务后每一步都会汇报
- **改进** 菜单精简为5项，其余在“更多”
- **改进** 全新设计，仅保留浅色和深色

请同时更新电脑和手机应用。新手机需要在电脑上批准才能连接。

### 新功能
- 首页变为“今日任务”。我要做的事、AI在做的事、已完成的事一目了然。
- 屏幕上方出现“办公室提醒”，一行显示谁在工作，以及批准、提问、完成的消息。
- 交办任务后，会依次收到开始、进行到第几步、完成的汇报。
- 聊天旁的“本房间任务”栏集中显示该房间的任务，停下的任务可以继续或重新交办。
- 选一个“试试这样的任务”示例即可立即开始，还能给员工添加新能力。

### 改进
- 菜单精简为5项，其余收在“更多”里。办公室地图在“更多 › 办公室”。
- 全新的半透明设计。颜色主题已取消，只保留浅色和深色两种。
- 桌面助理改为提问、委派、审批三个标签，办公室和员工的画面也重新绘制。
- 新手机需要在电脑上批准才能连接。最多可连接8部手机。
```

## 3. 구현 때 바꾼 점 (2026-12-14 정리드, 3단계)

- CHANGELOG 새 기능 5번째 줄: 예시는 실제로 빈칸을 채운 뒤 [맡기기]를 눌러야 시작해서 "예시를 골라 빈칸만 채우면 일이 시작"으로 4개 언어 모두 고침.
- 예시 모음 이름을 앱 화면 제목과 같게: en "Try asking for this", ja「こんな仕事を頼んでみましょう」, zh“试试让员工做这些”(창 8번 줄 제목과 CHANGELOG 모두).
- 경고 문단은 업데이트 소식 화면에 보이도록 `### 한눈에 보기` 위로 옮김(위치만, 글은 그대로).
