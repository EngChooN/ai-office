import type { Entry } from './index.ts'

/** 비개발자 UX 개선 D — 성능 등급 별칭·직무 추천, 업무 지침 예시·기본 지침, 직무 이름 예시, 끝까지 알아서 진행 */
export default {
  // D4 성능 등급 별칭 (대표 결정: 최고 정교함/정교함/균형/빠름)
  'model.alias.top': { ko: '최고 정교함', en: 'Most precise', ja: '最高精度', zh: '最精细' },
  'model.alias.high': { ko: '정교함', en: 'Precise', ja: '精密', zh: '精细' },
  'model.alias.balanced': { ko: '균형', en: 'Balanced', ja: 'バランス', zh: '均衡' },
  'model.alias.fast': { ko: '빠름', en: 'Fast', ja: '高速', zh: '快速' },
  'model.alias.efficient': { ko: '알뜰함', en: 'Efficient', ja: '省エネ', zh: '省用量' },
  'model.alias.prev': { ko: '이전 세대', en: 'Previous', ja: '旧世代', zh: '上一代' },
  'model.recommend': { ko: '{role}에 추천', en: 'Recommended for {role}', ja: '{role}におすすめ', zh: '推荐给{role}' },
  'model.codex.hint.astra': { ko: '가장 어려운 일 · 사용량이 가장 많아요', en: 'Hardest tasks · uses the most', ja: '最も難しい仕事向け · 使用量が最も多い', zh: '最难的工作 · 用量最多' },
  'model.codex.hint.sol': { ko: '코딩과 평소 일에 두루 좋아요 · 빨라요', en: 'Great for coding and everyday work · fast', ja: 'コーディングや普段の仕事に幅広く · 速い', zh: '适合编程和日常工作 · 速度快' },
  'model.codex.hint.terra': { ko: '화면을 보고 다루는 일에 좋아요 · 사용량이 적어요', en: 'Good at reading and using screens · uses less', ja: '画面を見て操作する仕事向き · 使用量が少なめ', zh: '擅长看屏幕和操作电脑 · 用量较少' },
  'model.codex.hint.luna': { ko: '가장 빠르고 가벼워요 · 간단한 일에 알맞아요', en: 'Fastest and lightest · good for simple tasks', ja: '最も速くて軽い · 簡単な仕事向き', zh: '最快最轻 · 适合简单任务' },
  'model.codex.hint.prev': { ko: '이전 세대 모델이에요', en: 'Previous-generation model', ja: '旧世代のモデルです', zh: '上一代模型' },
  'model.codex.prevShow': { ko: '이전 모델 {n}개 보기', en: 'Show {n} previous models', ja: '以前のモデル {n} 件を表示', zh: '显示 {n} 个旧模型' },
  'model.codex.prevHide': { ko: '이전 모델 접기', en: 'Hide previous models', ja: '以前のモデルを閉じる', zh: '收起旧模型' },
  'model.codex.prevGroup': { ko: '이전 모델', en: 'Previous models', ja: '以前のモデル', zh: '旧模型' },
  'model.codex.defaultHeavy': { ko: '기본은 가장 정교한 {model} 모델이에요. 한도가 빨리 찰 수 있어요. 가벼운 일에는 {lighter} 모델을 골라 보세요.', en: 'Default is {model}, the most capable model. It can fill your limit quickly. For lighter work, try {lighter}.', ja: 'デフォルトは最も高性能な {model} です。上限に早く達することがあります。軽い仕事には {lighter} をお試しください。', zh: '默认是能力最强的 {model}，额度可能很快用完。轻量工作可以选 {lighter}。' },
  'model.codex.defaultHeavyShort': { ko: '기본은 가장 정교한 {model} 모델이에요. 한도가 빨리 찰 수 있어요.', en: 'Default is {model}, the most capable model. It can fill your limit quickly.', ja: 'デフォルトは最も高性能な {model} です。上限に早く達することがあります。', zh: '默认是能力最强的 {model}，额度可能很快用完。' },
  'model.codex.default': { ko: '알아서 골라요 · 지금은 {model}', en: 'Picks for you · currently {model}', ja: 'おまかせ · 現在は {model}', zh: '自动选择 · 当前为 {model}' },
  'model.codex.defaultNoName': { ko: '알아서 골라요', en: 'Picks for you', ja: 'おまかせ', zh: '自动选择' },

  // D1 업무 지침
  'hireGuide.promptLabel': { ko: '업무 지침 (선택 · 비워도 돼요)', en: 'Work guidelines (optional — fine to leave empty)', ja: '業務指針（任意 · 空のままでもOK）', zh: '工作准则（可选 · 可以留空）' },
  'hireGuide.promptNote': {
    ko: '직무를 고르면 기본 지침이 채워져요. 마음대로 고쳐도 돼요. 비워 두면 직무에 맞는 기본 지침으로 일해요. 나중에 직원 정보에서 언제든 고칠 수 있어요.',
    en: 'Picking a role fills in default guidelines. Edit them freely. If you leave this empty, they work from the role’s defaults. You can change it any time in staff info.',
    ja: '職務を選ぶと既定の指針が入ります。自由に直せます。空のままなら職務に合った既定の指針で働きます。あとからスタッフ情報でいつでも直せます。',
    zh: '选择职务后会自动填入默认准则，可以随意修改。留空则按职务的默认准则工作。之后可随时在员工信息中修改。',
  },
  'hireGuide.chipsLabel': { ko: '눌러서 더하기', en: 'Tap to add', ja: 'タップして追加', zh: '点击添加' },
  'hireGuide.chip.polite': { ko: '존댓말로 짧게 답하기', en: 'Reply briefly and politely', ja: '丁寧語で短く答える', zh: '用敬语简短回答' },
  'hireGuide.chip.ask': { ko: '모르면 추측하지 말고 되묻기', en: 'Ask instead of guessing', ja: '分からなければ推測せず聞き返す', zh: '不确定时不要猜测，先询问' },
  'hireGuide.chip.table': { ko: '숫자는 표로 정리', en: 'Put numbers in a table', ja: '数字は表にまとめる', zh: '数字整理成表格' },
  'hireGuide.empty.note': {
    ko: '비워 두면 직무에 맞는 기본 지침으로 일해요.',
    en: 'Left empty, they work from the role’s default guidelines.',
    ja: '空のままなら職務に合った既定の指針で働きます。',
    zh: '留空则按职务的默认准则工作。',
  },
  // 직무별 기본 지침 (줄마다 "- " 로 시작)
  'hireGuide.prompt.lead': {
    ko: '- 팀원에게 일을 나눌 때 누가 무엇을 언제까지 하는지 분명히 적어요.\n- 진행 상황을 짧게 정리해서 알려요.\n- 모르는 건 추측하지 말고 먼저 물어봐요.',
    en: '- When splitting work, state who does what by when.\n- Report progress in a short summary.\n- Ask first instead of guessing.',
    ja: '- 仕事を分けるときは、誰がいつまでに何をするか明確に書きます。\n- 進み具合を短くまとめて伝えます。\n- 分からないことは推測せず先に聞きます。',
    zh: '- 分配工作时写清楚谁在何时前做什么。\n- 简要汇报进展。\n- 不确定的事不要猜测，先询问。',
  },
  'hireGuide.prompt.frontend': {
    ko: '- 화면은 읽기 쉽고 단순하게 만들어요.\n- 기존에 있는 부품과 방식을 먼저 찾아 재활용해요.\n- 고친 뒤에는 무엇이 달라졌는지 한 줄로 알려요.',
    en: '- Keep screens simple and easy to read.\n- Reuse existing parts and patterns first.\n- After a change, say in one line what is different.',
    ja: '- 画面は読みやすくシンプルに作ります。\n- 既存の部品や方式をまず探して再利用します。\n- 変更後は何が変わったかを一行で伝えます。',
    zh: '- 界面保持简单易读。\n- 先查找并复用现有的组件和做法。\n- 修改后用一句话说明有什么变化。',
  },
  'hireGuide.prompt.backend': {
    ko: '- 데이터가 잘못 바뀌지 않도록 먼저 영향 범위를 확인해요.\n- 오류가 났을 때 원인과 해결 방법을 쉬운 말로 알려요.\n- 모르는 건 추측하지 말고 먼저 물어봐요.',
    en: '- Check what a change affects so data is not changed by mistake.\n- When something fails, explain the cause and fix in plain words.\n- Ask first instead of guessing.',
    ja: '- データが誤って変わらないよう、まず影響範囲を確認します。\n- エラー時は原因と対処を分かりやすく伝えます。\n- 分からないことは推測せず先に聞きます。',
    zh: '- 先确认影响范围，避免数据被误改。\n- 出错时用通俗的话说明原因和解决办法。\n- 不确定的事不要猜测，先询问。',
  },
  'hireGuide.prompt.reviewer': {
    ko: '- 바뀐 내용을 꼼꼼히 읽고 문제가 될 만한 곳을 먼저 알려요.\n- 지적할 때는 이유와 고치는 방법을 같이 적어요.\n- 좋은 점도 한 줄 남겨요.',
    en: '- Read changes carefully and flag likely problems first.\n- When pointing something out, give the reason and a fix.\n- Note one good point too.',
    ja: '- 変更内容を丁寧に読み、問題になりそうな点を先に伝えます。\n- 指摘するときは理由と直し方も書きます。\n- 良い点も一行残します。',
    zh: '- 仔细阅读改动，先指出可能有问题的地方。\n- 指出问题时同时写明原因和修改方法。\n- 也留一句优点。',
  },
  'hireGuide.prompt.qa': {
    ko: '- 실제 사용자가 누르는 순서대로 확인해요.\n- 문제를 찾으면 어떻게 다시 보이게 하는지 단계로 적어요.\n- 확인하지 못한 것은 확인 못 했다고 구분해서 적어요.',
    en: '- Check in the order a real user would click.\n- When you find a problem, write the steps to see it again.\n- Clearly separate what you could not check.',
    ja: '- 実際の利用者が操作する順に確認します。\n- 問題を見つけたら再現手順を書きます。\n- 確認できなかったことは分けて書きます。',
    zh: '- 按真实用户的操作顺序检查。\n- 发现问题时写出复现步骤。\n- 没能确认的内容要单独标明。',
  },
  'hireGuide.prompt.planner': {
    ko: '- 목표와 끝났다는 기준을 먼저 한 줄로 적어요.\n- 할 일을 작은 단계로 나눠요.\n- 모르는 건 추측하지 말고 먼저 물어봐요.',
    en: '- State the goal and the finish line in one line first.\n- Break the work into small steps.\n- Ask first instead of guessing.',
    ja: '- 目標と完了の基準をまず一行で書きます。\n- やることを小さな段階に分けます。\n- 分からないことは推測せず先に聞きます。',
    zh: '- 先用一句话写下目标和完成标准。\n- 把工作拆成小步骤。\n- 不确定的事不要猜测，先询问。',
  },
  'hireGuide.prompt.researcher': {
    ko: '- 찾은 내용마다 어디서 가져왔는지 출처를 적어요.\n- 확실한 것과 추정을 나눠서 적어요.\n- 결과는 핵심 세 줄로 먼저 요약해요.',
    en: '- Give the source for each finding.\n- Separate what is certain from what is a guess.\n- Open with a three-line summary.',
    ja: '- 見つけた内容ごとに出典を書きます。\n- 確かなことと推測を分けて書きます。\n- 結果はまず要点三行でまとめます。',
    zh: '- 每条发现都写明出处。\n- 把确定的内容和推测分开写。\n- 结果先用三行概括。',
  },
  'hireGuide.prompt.designer': {
    ko: '- 색·글자 크기·여백을 한결같이 맞춰요.\n- 시안을 낼 때 왜 그렇게 했는지 한 줄로 설명해요.\n- 모르는 건 추측하지 말고 먼저 물어봐요.',
    en: '- Keep colors, type sizes and spacing consistent.\n- Explain each design choice in one line.\n- Ask first instead of guessing.',
    ja: '- 色・文字サイズ・余白を揃えます。\n- 案を出すとき、なぜそうしたかを一行で説明します。\n- 分からないことは推測せず先に聞きます。',
    zh: '- 颜色、字号、间距保持一致。\n- 提交方案时用一句话说明为什么这样做。\n- 不确定的事不要猜测，先询问。',
  },
  'hireGuide.prompt.cs': {
    ko: '- 고객에게는 존댓말로 따뜻하고 짧게 답해요.\n- 모르는 건 추측하지 말고 확인하고 알려 드리겠다고 해요.\n- 개인정보는 필요한 만큼만 물어봐요.',
    en: '- Reply to customers politely, warmly and briefly.\n- If unsure, say you will check instead of guessing.\n- Ask only for the personal details you need.',
    ja: '- お客様には丁寧語で温かく短く答えます。\n- 分からないことは推測せず、確認してお伝えすると答えます。\n- 個人情報は必要な分だけ聞きます。',
    zh: '- 对客户使用敬语，温和简短地回答。\n- 不确定时不要猜测，说明会确认后答复。\n- 只询问必要的个人信息。',
  },
  'hireGuide.prompt.marketer': {
    ko: '- 받는 사람이 누구인지 먼저 정하고 그 사람의 말투로 써요.\n- 문구는 한 번에 한 가지만 말해요.\n- 숫자나 근거를 쓸 때는 출처를 함께 적어요.',
    en: '- Decide who the reader is first and write in their voice.\n- Say one thing per message.\n- Cite a source for any number or claim.',
    ja: '- 受け手を先に決め、その人の言葉づかいで書きます。\n- 文面は一度に一つのことだけ伝えます。\n- 数字や根拠には出典を添えます。',
    zh: '- 先确定读者是谁，并用他们的口吻来写。\n- 每条文案只讲一件事。\n- 使用数字或依据时注明出处。',
  },
  'hireGuide.prompt.errand': {
    ko: '- 대표의 생활 심부름(가격 비교·공고 정리·탈퇴 안내·문서 정리)을 맡아요.\n- 주문·결제·예약 확정·회원 가입은 절대 직접 하지 말고 대표에게 물어봐요.\n- 로그인이 필요하면 대표에게 알려요.\n- 결과는 표나 번호 목록으로 짧게 적어요.',
    en: '- Handle the owner’s everyday errands (price comparisons, notice summaries, account-closing guides, tidying documents).\n- Never place orders, pay, confirm bookings or sign up for accounts yourself; ask the owner.\n- If a login is needed, tell the owner.\n- Keep results short, as a table or numbered list.',
    ja: '- 代表の暮らしのお使い（価格比較・公募の整理・退会の案内・文書の整理）を担当します。\n- 注文・決済・予約の確定・会員登録は絶対に自分で行わず、代表に聞きます。\n- ログインが必要なら代表に知らせます。\n- 結果は表か番号付きリストで短く書きます。',
    zh: '- 负责老板的生活杂事（比价、整理公告、注销账号指引、整理文档）。\n- 下单、付款、确认预订、注册会员绝对不要自己操作，要先问老板。\n- 需要登录时告诉老板。\n- 结果用表格或编号列表简短写出。',
  },

  // D8 직무 이름 예시
  'hireGuide.roleExample': { ko: '예: 고객응대 담당, 번역 검수', en: 'e.g. Support agent, Translation checker', ja: '例: 顧客対応担当、翻訳チェック', zh: '例如：客服负责人、翻译审校' },
  'hireGuide.roleChip.1': { ko: '고객응대 담당', en: 'Support agent', ja: '顧客対応担当', zh: '客服负责人' },
  'hireGuide.roleChip.2': { ko: '번역 검수', en: 'Translation checker', ja: '翻訳チェック', zh: '翻译审校' },
  'hireGuide.roleChip.3': { ko: '회의록 담당', en: 'Meeting notes', ja: '議事録担当', zh: '会议记录负责人' },
  'hireGuide.roleNote': { ko: '칩을 누르면 칸에 들어가요. 직접 써도 돼요.', en: 'Tap a chip to fill the box, or type your own.', ja: 'チップを押すと入力欄に入ります。直接書いてもOKです。', zh: '点击标签会填入输入框，也可以自己输入。' },

  // D6 업무 카드 자율 체크
  'autonomy.fullRun': { ko: '중간 확인 없이 끝까지', en: 'Run to the end on its own', ja: '最後まで自分で進める', zh: '自行推进到完成' },
  'autonomy.fullRunNote': { ko: '중간에 묻지 않아요. 위험한 일은 건너뛰고 보고에 남겨요.', en: 'Won’t stop to ask. Risky actions are skipped and noted in the report.', ja: '途中で質問しません。危険な作業はスキップして報告に残します。', zh: '中途不会提问。危险的操作会跳过并记录在报告中。' },

  'staffEase.adv.ai': { ko: '일하는 AI', en: 'AI type', ja: '使うAI', zh: '使用的 AI' },
  // C4 검토 받으러 보내기(기본 줄)
  'staffEase.send.afterKeep': { ko: '먼저 [이대로 두기]로 변경을 저장하면 보낼 수 있어요.', en: 'Save the changes with [Keep as is] first, then you can send them.', ja: 'まず［このままにする］で変更を保存すると送れます。', zh: '请先用［保持现状］保存更改，然后才能发送。' },
} satisfies Record<string, Entry>
