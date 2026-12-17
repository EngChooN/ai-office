import type { Entry } from './index.ts'

/** '새로워진 점' 창 2.0판 (시안 renewal/whats-new-2.0 A안, 문구 copy-2.0.md) — 줄마다 그림 + 종류 + 제목 + 설명, 아래 '그 밖에'와 경고 */
export default {
  'wn20.kind.new': { ko: '새 기능', en: 'New', ja: '新機能', zh: '新功能' },
  'wn20.kind.changed': { ko: '바뀜', en: 'Changed', ja: '変更', zh: '变化' },
  'wn20.design.title': { ko: '디자인이 통째로 새로워졌어요', en: 'A fully refreshed design', ja: 'デザインが丸ごと新しくなりました', zh: '设计全面焕新' },
  'wn20.design.desc': {
    ko: '반투명 유리 느낌의 새 화면이고, 라이트·다크 두 가지로 골라요.',
    en: 'A new see-through glass look, with Light and Dark modes to choose from.',
    ja: 'すりガラスのような新しい画面で、ライトとダークから選べます。',
    zh: '全新的半透明玻璃质感，可选浅色或深色。',
  },
  'wn20.home.title': { ko: "첫 화면은 '오늘의 업무', 메뉴는 6개", en: 'Home is "Today\'s tasks"; 6 menu items', ja: '最初の画面は「今日の業務」、メニューは6つ', zh: '首页是“今日任务”，菜单精简为6项' },
  'wn20.home.desc': { ko: "사무실 지도는 '더 보기' 안으로 옮겼어요.", en: 'The office map moved inside "More".', ja: 'オフィスの地図は「その他」の中に移りました。', zh: '办公室地图移到了“更多”里。' },
  'wn20.alerts.title': { ko: "화면 위에 '사무실 알림'이 떠요", en: '"Office alerts" appear at the top', ja: '画面の上に「オフィス通知」が出ます', zh: '屏幕上方出现“办公室提醒”' },
  'wn20.alerts.desc': {
    ko: '누가 일하는지, 허락·질문·완료 소식을 한 줄로 보여 주고 바로 열어 볼 수 있어요.',
    en: 'See who is working and approvals, questions and finished tasks in one line, and open them right away.',
    ja: '誰が作業中か、許可・質問・完了を1行で表示し、すぐ開けます。',
    zh: '一行显示谁在工作，以及批准、提问、完成的消息，可直接打开。',
  },
  'wn20.secretary.title': { ko: '비서 창이 새로워졌어요', en: 'A new secretary window', ja: '秘書ウィンドウが新しくなりました', zh: '助理窗口焕新' },
  'wn20.secretary.desc': {
    ko: '묻기·맡기기·결재 탭으로 나뉘고, 머리 위를 문지르면 하트가 떠요.',
    en: 'It has Ask, Assign and Approve tabs, and hearts float up when you rub its head.',
    ja: '質問・依頼・決裁のタブに分かれ、頭の上をなでるとハートが出ます。',
    zh: '分为提问、委派、审批三个标签，摸摸它的头顶会冒出爱心。',
  },
  'wn20.pixel.title': { ko: '사무실과 직원 그림을 새로 그렸어요', en: 'Redrawn office and staff art', ja: 'オフィスと社員の絵を描き直しました', zh: '重新绘制办公室和员工' },
  'wn20.pixel.desc': { ko: '가구와 직원이 새 도트 그림으로 바뀌었어요.', en: 'Furniture and staff have new pixel-art looks.', ja: '家具と社員が新しいドット絵になりました。', zh: '家具和员工换成了新的像素画。' },
  'wn20.steps.title': { ko: '일을 맡기면 단계마다 보고해요', en: 'Staff report at every step', ja: '仕事を任せると段階ごとに報告します', zh: '交办任务后每一步都会汇报' },
  'wn20.steps.desc': {
    ko: '시작할 때, 중간에 몇 번째 단계인지, 끝났을 때 차례로 알려 줘요.',
    en: 'You hear at the start, at each step along the way, and at the end.',
    ja: '開始時、途中の段階、終了時の順に知らせます。',
    zh: '开始时、进行到第几步、完成时依次通知你。',
  },
  'wn20.roomTasks.title': { ko: "대화방 옆에 '이 방의 업무' 칸", en: 'A "This room\'s tasks" panel by each chat', ja: 'チャットの横に「この部屋の業務」欄', zh: '聊天旁新增“本房间任务”栏' },
  'wn20.roomTasks.desc': {
    ko: '그 방에서 한 일을 모아 보고, 멈춘 일은 이어서 하거나 다시 시킬 수 있어요.',
    en: 'See all work done in that room, and resume or redo stalled tasks.',
    ja: 'その部屋の仕事をまとめて見られ、止まった仕事は続きから、またはやり直しで再開できます。',
    zh: '集中查看该房间的任务，停下的任务可继续或重新交办。',
  },
  'wn20.examples.title': { ko: "'이런 일 시켜 보세요' 예시와 능력 추가", en: '"Try asking for this" examples and new skills', ja: '「こんな仕事を頼んでみましょう」の例と能力の追加', zh: '“试试让员工做这些”示例与新增能力' },
  'wn20.examples.desc': {
    ko: '예시를 골라 칸만 채우면 일이 시작되고, 직원에게 새 능력을 추가할 수 있어요.',
    en: 'Pick an example and fill in the blanks to start, and add new skills to your staff.',
    ja: '例を選んで空欄を埋めるだけで開始でき、社員に新しい能力も追加できます。',
    zh: '选个示例填写空格即可开始，还能给员工添加新能力。',
  },
  'wn20.moreLabel': { ko: '그 밖에', en: 'More', ja: 'その他', zh: '其他' },
  'wn20.more': {
    ko: "노트를 쓰고 바로 일을 시키는 '메모'(글쓰기는 PC에서만), 결재 카드의 '실행하면 바뀌는 것', 쉬운 오류 안내와 [다시 맡기기], 대화방 사진 모아 보기, 폰 여러 대 연결 등.",
    en: 'Memo for writing notes and assigning work from them (writing on the PC only), "What will change" on approval cards, easy error messages with [Reassign], browsing a chat\'s photos, connecting several phones, and more.',
    ja: 'ノートを書いてそのまま仕事を頼める「メモ」(書けるのはPCだけ)、決裁カードの「実行すると変わること」、やさしいエラー案内と[再依頼]、チャットの写真まとめ表示、スマホの複数台接続など。',
    zh: '可写笔记并直接交办的“备忘录”(仅限电脑书写)、审批卡片的“执行后会改变什么”、易懂的错误提示与[重新交办]、聊天照片集中浏览、连接多部手机等。',
  },
  'wn20.warn': {
    ko: 'PC와 폰 앱을 함께 업데이트해 주세요. 새 폰은 PC에서 허락해야 연결돼요.',
    en: 'Please update the PC and phone apps together. A new phone must be approved on the PC before it connects.',
    ja: 'PCとスマホのアプリを一緒にアップデートしてください。新しいスマホはPCで許可すると接続できます。',
    zh: '请同时更新电脑和手机应用。新手机需要在电脑上批准才能连接。',
  },
} satisfies Record<string, Entry>
