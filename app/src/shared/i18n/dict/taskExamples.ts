import type { Entry } from './index.ts'

// 업무 예시 모음 '이런 일 시켜 보세요' (구조는 renderer/features/examples/taskExamples.ts). 문구 원본: docs/design-refresh/v2-features/spec.md §1
// 칸 이름(f.*)은 지시문 줄 머리에도 쓰이므로 짧은 명사로, 예시(ph)는 '예:'로 시작한다

/** 생활 심부름 카드(21~26) 지시문 끝에 붙는 공통 안전 문구 */
const ERRAND_SAFETY: Entry = {
  ko: '주문·결제·예약 확정은 하지 말고, 로그인이 필요하면 대표에게 알려 줘. 결과는 표나 번호 목록으로.',
  en: 'Do not place orders, make payments or confirm bookings, and tell me if a login is needed. Give the result as a table or numbered list.',
  ja: '注文・支払い・予約の確定はせず、ログインが必要なら代表に知らせて。結果は表か番号つきリストで。',
  zh: '不要下单、付款或确认预订,需要登录时请告诉老板。结果用表格或编号列表给出。',
}
const withSafety = (e: Entry): Entry => ({
  ko: `${e.ko} ${ERRAND_SAFETY.ko}`,
  en: `${e.en} ${ERRAND_SAFETY.en}`,
  ja: `${e.ja}${ERRAND_SAFETY.ja}`,
  zh: `${e.zh}${ERRAND_SAFETY.zh}`,
})

export default {
  // ── 공통 화면 글자
  'taskEx.title': { ko: '이런 일 시켜 보세요', en: 'Try asking for this', ja: 'こんな仕事を頼んでみましょう', zh: '试试让员工做这些' },
  'taskEx.lead': {
    ko: '카드를 고르고 빈칸만 채우면 직원이 바로 시작해요.',
    en: 'Pick a card and fill in the blanks. Your staff starts right away.',
    ja: 'カードを選んで空欄を埋めるだけで、社員がすぐに始めます。',
    zh: '选一张卡片,填好空格,员工就会马上开始。',
  },
  'taskEx.search': { ko: '예시 찾기', en: 'Find an example', ja: '例を探す', zh: '查找示例' },
  'taskEx.pick': { ko: '고르기', en: 'Choose', ja: '選ぶ', zh: '选择' },
  'taskEx.seeAll': { ko: '전체 보기', en: 'See all', ja: 'すべて見る', zh: '查看全部' },
  'taskEx.more': { ko: '더 보기', en: 'See more', ja: 'もっと見る', zh: '查看更多' },
  'taskEx.footNote': {
    ko: '원하는 예시가 없나요? 하고 싶은 일을 그대로 적어도 돼요.',
    en: "Don't see what you need? Just write what you want done.",
    ja: 'ぴったりの例がありませんか? やりたいことをそのまま書いてもかまいません。',
    zh: '没有合适的示例?直接写下想做的事也可以。',
  },
  'taskEx.direct': { ko: '직접 지시하기', en: 'Write my own', ja: '自分で指示する', zh: '自己写指示' },
  'taskEx.empty': {
    ko: '맞는 예시가 없어요. 직접 지시해 보세요.',
    en: 'No matching examples. Try writing your own request.',
    ja: '合う例がありません。自分で指示してみましょう。',
    zh: '没有匹配的示例。试着自己写指示吧。',
  },
  'taskEx.firstWork': {
    ko: '{name}에게 첫 일을 시켜 보세요',
    en: 'Give {name} a first task',
    ja: '{name}に最初の仕事を頼んでみましょう',
    zh: '给{name}安排第一项工作吧',
  },

  // ── 직무 탭
  'taskEx.role.all': { ko: '전체', en: 'All', ja: 'すべて', zh: '全部' },
  'taskEx.role.planner': { ko: '기획자', en: 'Planner', ja: '企画', zh: '策划' },
  'taskEx.role.researcher': { ko: '리서처', en: 'Researcher', ja: 'リサーチ', zh: '研究员' },
  'taskEx.role.marketer': { ko: '마케터', en: 'Marketer', ja: 'マーケター', zh: '营销' },
  'taskEx.role.designer': { ko: '디자이너', en: 'Designer', ja: 'デザイナー', zh: '设计师' },
  'taskEx.role.cs': { ko: '고객 응대', en: 'Support', ja: 'お客様対応', zh: '客服' },
  'taskEx.role.lead': { ko: '팀장', en: 'Team lead', ja: 'チームリーダー', zh: '组长' },
  'taskEx.role.free': { ko: '자유 직무', en: 'General', ja: 'フリー', zh: '通用' },
  'taskEx.role.dev': { ko: '개발자', en: 'Developer', ja: '開発者', zh: '开发' },
  'taskEx.role.review': { ko: '검토·점검', en: 'Review & QA', ja: 'レビュー・点検', zh: '审查·检查' },

  // ── 빈칸 채우기 창
  'taskEx.optional': { ko: '(선택)', en: '(optional)', ja: '(任意)', zh: '(可选)' },
  'taskEx.required': { ko: '여기를 채워 주세요', en: 'Please fill this in', ja: 'ここを入力してください', zh: '请填写这里' },
  'taskEx.who': { ko: '누구에게 맡길까요?', en: 'Who should do it?', ja: '誰に任せますか?', zh: '交给谁?' },
  'taskEx.recommend': { ko: '추천', en: 'Suggested', ja: 'おすすめ', zh: '推荐' },
  'taskEx.idle': { ko: '쉬는 중', en: 'Free', ja: '休憩中', zh: '空闲' },
  'taskEx.busy': { ko: '일하는 중', en: 'Working', ja: '作業中', zh: '工作中' },
  'taskEx.format': { ko: '결과를 어떤 파일로 받을까요?', en: 'What file should the result be?', ja: '結果をどのファイルで受け取りますか?', zh: '结果要什么文件?' },
  'taskEx.fmt.text': { ko: '글로만', en: 'Text only', ja: '文章だけ', zh: '仅文字' },
  'taskEx.fmt.docx': { ko: '워드', en: 'Word', ja: 'Word', zh: 'Word' },
  'taskEx.fmt.xlsx': { ko: '엑셀', en: 'Excel', ja: 'Excel', zh: 'Excel' },
  'taskEx.fmt.pptx': { ko: 'PPT', en: 'PowerPoint', ja: 'PowerPoint', zh: 'PPT' },
  'taskEx.fmtLine.docx': { ko: '결과는 워드 파일로 줘.', en: 'Please give me the result as a Word file.', ja: '結果はWordファイルでください。', zh: '结果请做成Word文件。' },
  'taskEx.fmtLine.xlsx': { ko: '결과는 엑셀 파일로 줘.', en: 'Please give me the result as an Excel file.', ja: '結果はExcelファイルでください。', zh: '结果请做成Excel文件。' },
  'taskEx.fmtLine.pptx': { ko: '결과는 PPT 파일로 줘.', en: 'Please give me the result as a PowerPoint file.', ja: '結果はPowerPointファイルでください。', zh: '结果请做成PPT文件。' },
  'taskEx.preview': { ko: '내용 보기', en: 'Show message', ja: '内容を見る', zh: '查看内容' },
  'taskEx.previewTitle': { ko: '직원에게 갈 지시문', en: 'Message to your staff', ja: '社員への指示文', zh: '发给员工的指示' },
  'taskEx.fold': { ko: '접기', en: 'Hide', ja: '閉じる', zh: '收起' },
  'taskEx.previewNote': { ko: '눌러서 직접 고쳐도 돼요.', en: 'You can tap to edit it.', ja: 'タップして直接直せます。', zh: '可以点开直接修改。' },
  'taskEx.previewReset': { ko: '처음 문장으로', en: 'Reset message', ja: '最初の文に戻す', zh: '恢复原文' },
  'taskEx.cancel': { ko: '취소', en: 'Cancel', ja: 'キャンセル', zh: '取消' },
  'taskEx.assign': { ko: '맡기기', en: 'Assign', ja: '任せる', zh: '交给TA' },
  'taskEx.hireAssign': { ko: '직원 뽑고 맡기기', en: 'Hire and assign', ja: '社員を採用して任せる', zh: '招聘后交给TA' },
  'taskEx.startNote': { ko: '맡기면 {name} 직원이 바로 시작해요.', en: '{name} will start right away.', ja: '任せると{name}がすぐに始めます。', zh: '交给{name}后会马上开始。' },
  'taskEx.queueNote': {
    ko: '지금 모두 일하는 중이에요. 맡기면 대기열에 넣어 두고, 손이 비면 시작해요.',
    en: "Everyone is busy right now. It'll wait in line and start when someone is free.",
    ja: '今はみんな作業中です。任せると順番待ちに入り、手が空いたら始めます。',
    zh: '现在大家都在忙。交给后会先排队,有空就开始。',
  },
  'taskEx.noStaff': {
    ko: '아직 직원이 없어요. 먼저 한 명을 뽑으면 이 일을 바로 맡길 수 있어요.',
    en: 'You have no staff yet. Hire one first and you can assign this right away.',
    ja: 'まだ社員がいません。先に1人採用すると、この仕事をすぐに任せられます。',
    zh: '还没有员工。先招聘一位,就能马上交给TA。',
  },
  'taskEx.noRole': {
    ko: '{role} 직원이 아직 없어요. 다른 직원에게 맡겨도 돼요.',
    en: "You don't have a {role} yet. You can give it to someone else.",
    ja: '{role}の社員はまだいません。ほかの社員に任せてもかまいません。',
    zh: '还没有{role}员工。也可以交给其他员工。',
  },
  'taskEx.hireRole': { ko: '뽑기', en: 'Hire', ja: '採用', zh: '招聘' },
  'taskEx.done': {
    ko: '{name}에게 맡겼어요. 끝나면 알려 드려요.',
    en: "Assigned to {name}. We'll let you know when it's done.",
    ja: '{name}に任せました。終わったらお知らせします。',
    zh: '已交给{name}。完成后会通知你。',
  },
  'taskEx.fail': { ko: '맡기지 못했어요. 다시 시도해 주세요.', en: "Couldn't assign it. Please try again.", ja: '任せられませんでした。もう一度お試しください。', zh: '没能交出去。请再试一次。' },
  'taskEx.attach': { ko: '파일 고르기', en: 'Choose files', ja: 'ファイルを選ぶ', zh: '选择文件' },
  'taskEx.folder': { ko: '폴더 고르기', en: 'Choose folder', ja: 'フォルダーを選ぶ', zh: '选择文件夹' },
  'taskEx.dropHint': { ko: '파일을 끌어다 놓아도 돼요', en: 'You can also drag files here', ja: 'ファイルをドラッグしても大丈夫です', zh: '也可以把文件拖到这里' },
  'taskEx.attached': { ko: '첨부한 파일 {n}개', en: '{n} attached file(s)', ja: '添付ファイル{n}件', zh: '附件{n}个' },
  'taskEx.removeFile': { ko: '{name} 빼기', en: 'Remove {name}', ja: '{name}を外す', zh: '移除{name}' },
  'taskEx.retry': { ko: '다시 시도', en: 'Try again', ja: 'もう一度', zh: '重试' },

  // ── 1 경쟁사 한눈에 비교
  'taskEx.compare.title': { ko: '경쟁사 한눈에 비교', en: 'Compare competitors at a glance', ja: '競合をひと目で比較', zh: '一眼看懂竞品对比' },
  'taskEx.compare.desc': {
    ko: '경쟁 서비스 3곳을 가격·강점·약점으로 표로 비교해요',
    en: 'Compares 3 competitors by price, strengths and weaknesses in a table',
    ja: '競合サービス3社を価格・強み・弱みで表にして比較します',
    zh: '用表格从价格、优势、劣势对比3家竞品',
  },
  'taskEx.compare.intro': {
    ko: '우리 서비스와 경쟁 서비스 3곳을 가격·강점·약점으로 비교해 표로 정리해 줘.',
    en: 'Compare our service with 3 competitors by price, strengths and weaknesses, and organize it in a table.',
    ja: '自社サービスと競合サービス3社を価格・強み・弱みで比較して、表にまとめて。',
    zh: '把我们的服务和3家竞品按价格、优势、劣势进行对比,整理成表格。',
  },
  'taskEx.compare.f.ours': { ko: '우리 서비스', en: 'Our service', ja: '自社サービス', zh: '我们的服务' },
  'taskEx.compare.f.ours.ph': { ko: '예: AI Office', en: 'e.g. AI Office', ja: '例: AI Office', zh: '例: AI Office' },
  'taskEx.compare.f.rivals': { ko: '비교할 경쟁사 3곳', en: '3 competitors to compare', ja: '比較する競合3社', zh: '要对比的3家竞品' },
  'taskEx.compare.f.rivals.ph': { ko: '예: 노션 AI, 코파일럿, 젠스파크', en: 'e.g. Notion AI, Copilot, Genspark', ja: '例: Notion AI、Copilot、Genspark', zh: '例: Notion AI、Copilot、Genspark' },
  'taskEx.compare.f.focus': { ko: '중요하게 볼 점', en: 'What matters most', ja: '重視する点', zh: '重点关注' },
  'taskEx.compare.f.focus.ph': { ko: '예: 처음 쓰는 사람도 쉬운지', en: 'e.g. Easy for first-time users', ja: '例: 初めての人でも使いやすいか', zh: '例: 新手是否容易上手' },

  // ── 2 새 기능 아이디어 10개
  'taskEx.ideas.title': { ko: '새 기능 아이디어 10개', en: '10 new feature ideas', ja: '新機能アイデア10個', zh: '10个新功能点子' },
  'taskEx.ideas.desc': {
    ko: '고객 불만을 보고 개선 아이디어와 우선순위를 제안해요',
    en: 'Reads customer complaints and suggests ideas in priority order',
    ja: 'お客様の不満を見て、改善アイデアと優先順位を提案します',
    zh: '根据客户抱怨提出改进点子和优先顺序',
  },
  'taskEx.ideas.intro': {
    ko: '고객 불만을 읽고 개선 아이디어 10개를 우선순위와 이유와 함께 제안해 줘.',
    en: 'Read the customer complaints and suggest 10 improvement ideas with priority and reasons.',
    ja: 'お客様の不満を読んで、改善アイデアを10個、優先順位と理由つきで提案して。',
    zh: '阅读客户抱怨,提出10个改进点子,并附上优先顺序和理由。',
  },
  'taskEx.ideas.f.complaints': { ko: '고객 불만 내용 또는 파일', en: 'Complaints or a file', ja: '不満の内容またはファイル', zh: '抱怨内容或文件' },
  'taskEx.ideas.f.complaints.ph': { ko: '예: 가입이 어렵다, 알림이 너무 많다', en: 'e.g. Sign-up is hard, too many notifications', ja: '例: 登録が難しい、通知が多すぎる', zh: '例: 注册太难、通知太多' },
  'taskEx.ideas.f.customer': { ko: '대상 고객', en: 'Target customers', ja: '対象のお客様', zh: '目标客户' },
  'taskEx.ideas.f.customer.ph': { ko: '예: 30대 직장인', en: 'e.g. Office workers in their 30s', ja: '例: 30代の会社員', zh: '例: 30多岁的上班族' },

  // ── 3 일정표 만들기
  'taskEx.schedule.title': { ko: '일정표 만들기', en: 'Make a schedule', ja: 'スケジュール表を作る', zh: '制作日程表' },
  'taskEx.schedule.desc': { ko: '할 일을 날짜별 일정표로 정리해요', en: 'Turns a to-do list into a dated schedule', ja: 'やることを日付ごとのスケジュール表にまとめます', zh: '把待办整理成按日期排列的日程表' },
  'taskEx.schedule.intro': {
    ko: '아래 할 일을 마감일까지 날짜별 일정표로 정리해 줘. 무리한 날이 없게 나눠 줘.',
    en: 'Turn the to-dos below into a day-by-day schedule up to the deadline. Spread the work so no day is overloaded.',
    ja: '下のやることを締め切りまでの日付ごとのスケジュール表にまとめて。無理な日がないように分けて。',
    zh: '把下面的待办按日期排到截止日,整理成日程表。分配均匀,别让某天太满。',
  },
  'taskEx.schedule.f.todos': { ko: '할 일 목록', en: 'To-do list', ja: 'やることリスト', zh: '待办清单' },
  'taskEx.schedule.f.todos.ph': { ko: '예: 시안 만들기, 검토, 인쇄 맡기기', en: 'e.g. Draft, review, send to print', ja: '例: 試案作成、レビュー、印刷の依頼', zh: '例: 做初稿、审核、送印' },
  'taskEx.schedule.f.deadline': { ko: '마감일', en: 'Deadline', ja: '締め切り', zh: '截止日期' },
  'taskEx.schedule.f.deadline.ph': { ko: '예: 12월 24일', en: 'e.g. Dec 24', ja: '例: 12月24日', zh: '例: 12月24日' },
  'taskEx.schedule.f.people': { ko: '일하는 사람 수', en: 'Number of people', ja: '作業する人数', zh: '参与人数' },
  'taskEx.schedule.f.people.ph': { ko: '예: 3명', en: 'e.g. 3', ja: '例: 3人', zh: '例: 3人' },

  // ── 4 시장 조사 한 장 요약
  'taskEx.market.title': { ko: '시장 조사 한 장 요약', en: 'One-page market research', ja: '市場調査を1枚に要約', zh: '一页市场调研摘要' },
  'taskEx.market.desc': {
    ko: '주제를 조사해 출처와 함께 한 장으로 요약해요',
    en: 'Researches a topic and sums it up on one page with sources',
    ja: 'テーマを調べ、出典つきで1枚にまとめます',
    zh: '调研一个主题,附出处总结成一页',
  },
  'taskEx.market.intro': {
    ko: '아래 주제를 조사해서 출처를 달아 한 장으로 요약해 줘. 확실하지 않은 내용은 "확인 필요"로 표시해 줘.',
    en: 'Research the topic below and summarize it on one page with sources. Mark anything uncertain as "needs checking".',
    ja: '下のテーマを調べて、出典をつけて1枚にまとめて。はっきりしない内容は「要確認」と書いて。',
    zh: '调研下面的主题,附上出处总结成一页。不确定的内容标注"待确认"。',
  },
  'taskEx.market.f.topic': { ko: '조사 주제', en: 'Topic', ja: '調査テーマ', zh: '调研主题' },
  'taskEx.market.f.topic.ph': { ko: '예: 국내 반려동물 보험 시장', en: 'e.g. The pet insurance market in Korea', ja: '例: 国内のペット保険市場', zh: '例: 国内宠物保险市场' },
  'taskEx.market.f.questions': { ko: '꼭 포함할 질문', en: 'Questions to answer', ja: '必ず入れたい質問', zh: '必须回答的问题' },
  'taskEx.market.f.questions.ph': { ko: '예: 시장 규모, 주요 회사', en: 'e.g. Market size, key players', ja: '例: 市場規模、主要企業', zh: '例: 市场规模、主要公司' },
  'taskEx.market.f.region': { ko: '지역', en: 'Region', ja: '地域', zh: '地区' },
  'taskEx.market.f.region.ph': { ko: '예: 한국', en: 'e.g. Korea', ja: '例: 韓国', zh: '例: 韩国' },

  // ── 5 긴 글 쉽게 요약
  'taskEx.summary.title': { ko: '긴 글 쉽게 요약', en: 'Summarize a long read', ja: '長い文章をやさしく要約', zh: '把长文简单总结' },
  'taskEx.summary.desc': { ko: '보고서·논문·기사를 핵심 5줄로 줄여요', en: 'Boils a report, paper or article down to 5 key lines', ja: '報告書・論文・記事を要点5行にまとめます', zh: '把报告、论文、文章浓缩成5句要点' },
  'taskEx.summary.intro': {
    ko: '아래 글을 읽고 핵심을 5줄로 쉽게 요약해 줘. 어려운 말은 풀어서 써 줘.',
    en: 'Read the text below and summarize the key points in 5 simple lines. Explain any hard terms.',
    ja: '下の文章を読んで、要点を5行でやさしくまとめて。難しい言葉はかみくだいて書いて。',
    zh: '阅读下面的内容,用5句话简单总结要点。难懂的词请解释。',
  },
  'taskEx.summary.f.source': { ko: '파일 또는 주소', en: 'File or link', ja: 'ファイルまたはURL', zh: '文件或链接' },
  'taskEx.summary.f.source.ph': { ko: '예: https://… 또는 파일 고르기', en: 'e.g. https://… or choose a file', ja: '例: https://… またはファイルを選ぶ', zh: '例: https://… 或选择文件' },
  'taskEx.summary.f.reader': { ko: '읽는 사람', en: 'Who will read it', ja: '読む人', zh: '读者' },
  'taskEx.summary.f.reader.ph': { ko: '예: 이 분야를 모르는 팀원', en: 'e.g. A teammate new to the field', ja: '例: この分野を知らないチームメンバー', zh: '例: 不了解这个领域的同事' },

  // ── 6 후보 비교 추천
  'taskEx.recommend.title': { ko: '후보 비교 추천', en: 'Compare and recommend', ja: '候補を比べておすすめ', zh: '对比候选并推荐' },
  'taskEx.recommend.desc': {
    ko: '노트북·서비스 같은 후보를 조건에 맞게 골라요',
    en: 'Picks the best laptop, service and more for your needs',
    ja: 'ノートPCやサービスなどの候補を条件に合わせて選びます',
    zh: '按条件挑选笔记本、服务等候选',
  },
  'taskEx.recommend.intro': {
    ko: '아래 조건에 맞는 후보를 3개 골라 장단점을 비교하고, 하나를 추천해 줘.',
    en: 'Pick 3 options that fit the conditions below, compare their pros and cons, and recommend one.',
    ja: '下の条件に合う候補を3つ選んで長所と短所を比べ、1つおすすめして。',
    zh: '按下面的条件挑3个候选,对比优缺点,并推荐一个。',
  },
  'taskEx.recommend.f.what': { ko: '무엇을 고르나요', en: 'What to choose', ja: '何を選びますか', zh: '要选什么' },
  'taskEx.recommend.f.what.ph': { ko: '예: 디자인 작업용 노트북', en: 'e.g. A laptop for design work', ja: '例: デザイン作業用のノートPC', zh: '例: 做设计用的笔记本电脑' },
  'taskEx.recommend.f.budget': { ko: '예산·조건', en: 'Budget & conditions', ja: '予算・条件', zh: '预算·条件' },
  'taskEx.recommend.f.budget.ph': { ko: '예: 200만 원 이하, 가벼운 것', en: 'e.g. Under $1,500, lightweight', ja: '例: 20万円以下、軽いもの', zh: '例: 1万元以内,轻便' },
  'taskEx.recommend.f.candidates': { ko: '생각해 둔 후보', en: 'Options in mind', ja: '考えている候補', zh: '已有的候选' },
  'taskEx.recommend.f.candidates.ph': { ko: '예: 맥북 에어, 갤럭시 북', en: 'e.g. MacBook Air, Galaxy Book', ja: '例: MacBook Air、Galaxy Book', zh: '例: MacBook Air、Galaxy Book' },

  // ── 7 블로그 글 초안
  'taskEx.blog.title': { ko: '블로그 글 초안', en: 'Blog post draft', ja: 'ブログ記事の下書き', zh: '博客文章初稿' },
  'taskEx.blog.desc': { ko: '주제와 말투에 맞춘 800자 글을 써요', en: 'Writes an 800-character post in the tone you want', ja: 'テーマと口調に合わせて800字の記事を書きます', zh: '按主题和语气写一篇800字文章' },
  'taskEx.blog.intro': {
    ko: '아래 주제로 블로그 글 초안을 800자 안팎으로 써 줘. 제목 후보 3개도 함께 줘.',
    en: 'Write a blog post draft of about 800 characters on the topic below. Add 3 title ideas too.',
    ja: '下のテーマでブログ記事の下書きを800字前後で書いて。タイトル案も3つつけて。',
    zh: '按下面的主题写一篇800字左右的博客初稿,再给3个标题备选。',
  },
  'taskEx.blog.f.topic': { ko: '주제', en: 'Topic', ja: 'テーマ', zh: '主题' },
  'taskEx.blog.f.topic.ph': { ko: '예: 혼자 일하는 사람의 AI 활용법', en: 'e.g. How solo workers can use AI', ja: '例: ひとりで働く人のAI活用法', zh: '例: 独立工作者如何用AI' },
  'taskEx.blog.f.tone': { ko: '말투', en: 'Tone', ja: '口調', zh: '语气' },
  'taskEx.blog.f.tone.ph': { ko: '예: 친근하고 쉽게', en: 'e.g. Friendly and simple', ja: '例: 親しみやすく、やさしく', zh: '例: 亲切易懂' },
  'taskEx.blog.f.keywords': { ko: '넣을 키워드', en: 'Keywords', ja: '入れたいキーワード', zh: '要包含的关键词' },
  'taskEx.blog.f.keywords.ph': { ko: '예: 업무 자동화, 시간 절약', en: 'e.g. automation, saving time', ja: '例: 業務自動化、時間節約', zh: '例: 工作自动化、节省时间' },

  // ── 8 SNS 문구 5가지
  'taskEx.sns.title': { ko: 'SNS 문구 5가지', en: '5 social media posts', ja: 'SNS投稿文5パターン', zh: '5条社交媒体文案' },
  'taskEx.sns.desc': { ko: '한 소식을 채널별 문구 5가지로 바꿔요', en: 'Turns one piece of news into 5 posts for each channel', ja: '1つのお知らせをチャンネル別の文章5つにします', zh: '把一条消息改写成适合各渠道的5条文案' },
  'taskEx.sns.intro': {
    ko: '아래 소식을 알리는 SNS 문구를 채널에 맞게 5가지 써 줘.',
    en: 'Write 5 social media posts announcing the news below, each suited to the channel.',
    ja: '下のお知らせを伝えるSNS投稿文を、チャンネルに合わせて5パターン書いて。',
    zh: '为下面的消息写5条适合渠道的社交媒体文案。',
  },
  'taskEx.sns.f.news': { ko: '알릴 내용', en: 'News to share', ja: '伝える内容', zh: '要宣传的内容' },
  'taskEx.sns.f.news.ph': { ko: '예: 12월 한 달 30% 할인', en: 'e.g. 30% off all December', ja: '例: 12月の1か月間30%割引', zh: '例: 12月全月八折' },
  'taskEx.sns.f.channels': { ko: '채널', en: 'Channels', ja: 'チャンネル', zh: '渠道' },
  'taskEx.sns.f.channels.ph': { ko: '예: 인스타그램, 스레드', en: 'e.g. Instagram, Threads', ja: '例: Instagram、Threads', zh: '例: 小红书、微博' },
  'taskEx.sns.f.emoji': { ko: '이모지', en: 'Emoji', ja: '絵文字', zh: '表情符号' },
  'taskEx.sns.f.emoji.ph': { ko: '예: 조금만 써 줘', en: 'e.g. Just a few', ja: '例: 少しだけ使って', zh: '例: 少用一点' },

  // ── 9 행사 안내문
  'taskEx.event.title': { ko: '행사 안내문', en: 'Event invitation', ja: 'イベント案内文', zh: '活动通知' },
  'taskEx.event.desc': { ko: '날짜·장소로 초대 문구와 안내 메일을 써요', en: 'Writes an invite and an email from the date and place', ja: '日時と場所から招待文と案内メールを書きます', zh: '根据日期和地点写邀请语和通知邮件' },
  'taskEx.event.intro': {
    ko: '아래 행사의 초대 문구와 안내 메일을 써 줘. 준비물·찾아오는 길처럼 참석자가 궁금할 내용도 넣어 줘.',
    en: 'Write an invitation and an announcement email for the event below. Include what guests may wonder about, like what to bring and how to get there.',
    ja: '下のイベントの招待文と案内メールを書いて。持ち物や行き方など、参加者が気になることも入れて。',
    zh: '为下面的活动写邀请语和通知邮件,也写上参加者可能关心的内容,比如要带的东西和交通方式。',
  },
  'taskEx.event.f.name': { ko: '행사 이름', en: 'Event name', ja: 'イベント名', zh: '活动名称' },
  'taskEx.event.f.name.ph': { ko: '예: 연말 고객 감사 모임', en: 'e.g. Year-end customer thank-you party', ja: '例: 年末のお客様感謝会', zh: '例: 年终客户答谢会' },
  'taskEx.event.f.when': { ko: '날짜·장소', en: 'Date & place', ja: '日時・場所', zh: '日期·地点' },
  'taskEx.event.f.when.ph': { ko: '예: 12월 20일 저녁 7시, 성수동', en: 'e.g. Dec 20, 7 PM, downtown', ja: '例: 12月20日 19時、渋谷', zh: '例: 12月20日晚7点,市中心' },
  'taskEx.event.f.guests': { ko: '참석 대상', en: 'Guests', ja: '参加対象', zh: '参加对象' },
  'taskEx.event.f.guests.ph': { ko: '예: 올해 가입한 고객', en: 'e.g. Customers who joined this year', ja: '例: 今年登録したお客様', zh: '例: 今年注册的客户' },

  // ── 10 포스터 문구·구성안
  'taskEx.poster.title': { ko: '포스터 문구·구성안', en: 'Poster copy & layout', ja: 'ポスターの文言・構成案', zh: '海报文案·版式' },
  'taskEx.poster.desc': { ko: '포스터 문구와 화면 구성을 글로 제안해요', en: 'Suggests poster copy and a layout in words', ja: 'ポスターの文言と構成を文章で提案します', zh: '用文字提出海报文案和版式' },
  'taskEx.poster.intro': {
    ko: '아래 목적의 포스터에 들어갈 문구와 구성(제목·그림·글 위치)을 2가지 안으로 제안해 줘.',
    en: 'Suggest 2 options for the copy and layout (title, image, text placement) of a poster for the purpose below.',
    ja: '下の目的のポスターに入れる文言と構成(タイトル・絵・文字の位置)を2案提案して。',
    zh: '为下面用途的海报提出2套文案和版式(标题、图片、文字位置)。',
  },
  'taskEx.poster.f.purpose': { ko: '목적', en: 'Purpose', ja: '目的', zh: '用途' },
  'taskEx.poster.f.purpose.ph': { ko: '예: 동네 플리마켓 홍보', en: 'e.g. Promote a local flea market', ja: '例: 地域のフリーマーケットの宣伝', zh: '例: 宣传社区跳蚤市场' },
  'taskEx.poster.f.size': { ko: '크기', en: 'Size', ja: 'サイズ', zh: '尺寸' },
  'taskEx.poster.f.size.ph': { ko: '예: A3 세로', en: 'e.g. A3 portrait', ja: '例: A3縦', zh: '例: A3竖版' },
  'taskEx.poster.f.mood': { ko: '분위기', en: 'Mood', ja: '雰囲気', zh: '风格' },
  'taskEx.poster.f.mood.ph': { ko: '예: 밝고 따뜻하게', en: 'e.g. Bright and warm', ja: '例: 明るく温かく', zh: '例: 明亮温暖' },

  // ── 11 화면 개선 의견
  'taskEx.uiReview.title': { ko: '화면 개선 의견', en: 'Screen feedback', ja: '画面の改善意見', zh: '界面改进意见' },
  'taskEx.uiReview.desc': {
    ko: '올려 준 화면 사진을 보고 쉬운 개선 의견을 줘요',
    en: 'Looks at your screenshot and gives easy-to-follow suggestions',
    ja: 'アップした画面写真を見て、わかりやすい改善意見を出します',
    zh: '看你上传的截图,给出通俗的改进意见',
  },
  'taskEx.uiReview.intro': {
    ko: '아래 화면 사진을 보고 처음 쓰는 사람 눈으로 개선할 점을 중요한 순서로 알려 줘.',
    en: 'Look at the screenshot below and list improvements in order of importance, from a first-time user’s view.',
    ja: '下の画面写真を見て、初めて使う人の目線で改善点を重要な順に教えて。',
    zh: '看下面的截图,从新用户的角度按重要程度列出改进点。',
  },
  'taskEx.uiReview.f.shot': { ko: '화면 사진', en: 'Screenshot', ja: '画面写真', zh: '截图' },
  'taskEx.uiReview.f.shot.ph': { ko: '파일 고르기를 누르거나 끌어다 놓아 주세요', en: 'Choose a file or drag it here', ja: 'ファイルを選ぶか、ドラッグしてください', zh: '点选择文件或拖到这里' },
  'taskEx.uiReview.f.concern': { ko: '신경 쓰이는 곳', en: 'What bothers you', ja: '気になるところ', zh: '在意的地方' },
  'taskEx.uiReview.f.concern.ph': { ko: '예: 버튼이 너무 많아 보여요', en: 'e.g. Too many buttons', ja: '例: ボタンが多すぎる気がする', zh: '例: 按钮看起来太多' },

  // ── 12 자주 묻는 질문 정리
  'taskEx.faq.title': { ko: '자주 묻는 질문 정리', en: 'Build an FAQ', ja: 'よくある質問をまとめる', zh: '整理常见问题' },
  'taskEx.faq.desc': {
    ko: '문의 내역에서 자주 나온 질문 10개와 답을 뽑아요',
    en: 'Pulls the top 10 questions and answers from past inquiries',
    ja: '問い合わせ履歴からよくある質問10個と回答を抜き出します',
    zh: '从咨询记录中提炼10个常见问题和答案',
  },
  'taskEx.faq.intro': {
    ko: '아래 문의 내역에서 자주 나온 질문 10개를 뽑고, 고객이 바로 이해할 수 있는 답을 달아 줘.',
    en: 'Find the 10 most common questions in the inquiries below and write answers customers can understand right away.',
    ja: '下の問い合わせ履歴からよくある質問を10個選び、お客様がすぐわかる回答をつけて。',
    zh: '从下面的咨询记录中找出10个最常见的问题,并写上客户一看就懂的答案。',
  },
  'taskEx.faq.f.inquiries': { ko: '문의 내역 파일', en: 'Inquiry history file', ja: '問い合わせ履歴ファイル', zh: '咨询记录文件' },
  'taskEx.faq.f.inquiries.ph': { ko: '파일 고르기를 누르거나 내용을 붙여 넣어 주세요', en: 'Choose a file or paste the text', ja: 'ファイルを選ぶか、内容を貼り付けてください', zh: '点选择文件或粘贴内容' },
  'taskEx.faq.f.period': { ko: '기간', en: 'Period', ja: '期間', zh: '时间范围' },
  'taskEx.faq.f.period.ph': { ko: '예: 최근 3개월', en: 'e.g. Last 3 months', ja: '例: 直近3か月', zh: '例: 最近3个月' },

  // ── 13 사과·안내 공지문
  'taskEx.notice.title': { ko: '사과·안내 공지문', en: 'Apology notice', ja: 'お詫び・お知らせ文', zh: '致歉·说明公告' },
  'taskEx.notice.desc': { ko: '장애·지연 상황을 정중한 공지로 알려요', en: 'Explains an outage or delay in a polite notice', ja: '障害・遅延を丁寧なお知らせで伝えます', zh: '用礼貌的公告说明故障或延误' },
  'taskEx.notice.intro': {
    ko: '아래 상황을 고객에게 알리는 정중한 사과·안내 공지문을 써 줘. 변명 없이 짧고 분명하게 써 줘.',
    en: 'Write a polite apology notice to customers about the situation below. Keep it short and clear, without excuses.',
    ja: '下の状況をお客様に伝える丁寧なお詫び・お知らせ文を書いて。言い訳せず、短くはっきり書いて。',
    zh: '为下面的情况写一份给客户的礼貌致歉说明公告。简短清楚,不找借口。',
  },
  'taskEx.notice.f.what': { ko: '무슨 일이 있었나요', en: 'What happened', ja: '何がありましたか', zh: '发生了什么' },
  'taskEx.notice.f.what.ph': { ko: '예: 오전 2시간 동안 결제가 안 됐어요', en: 'e.g. Payments failed for 2 hours this morning', ja: '例: 午前中2時間、決済ができませんでした', zh: '例: 上午有2小时无法付款' },
  'taskEx.notice.f.until': { ko: '언제까지 해결하나요', en: 'When it will be fixed', ja: 'いつまでに解決しますか', zh: '什么时候解决' },
  'taskEx.notice.f.until.ph': { ko: '예: 오늘 오후 6시', en: 'e.g. Today 6 PM', ja: '例: 今日の18時', zh: '例: 今天下午6点' },
  'taskEx.notice.f.reward': { ko: '보상', en: 'Compensation', ja: '補償', zh: '补偿' },
  'taskEx.notice.f.reward.ph': { ko: '예: 다음 달 이용료 10% 할인', en: 'e.g. 10% off next month', ja: '例: 来月の利用料10%割引', zh: '例: 下月费用九折' },

  // ── 14 이번 주 할 일 나누기
  'taskEx.weekPlan.title': { ko: '이번 주 할 일 나누기', en: "Split this week's work", ja: '今週のやることを分ける', zh: '分配本周工作' },
  'taskEx.weekPlan.desc': { ko: '목표를 직원별 할 일로 나눠 배정안을 만들어요', en: 'Breaks a goal into tasks for each staff member', ja: '目標を社員ごとのやることに分けて割り当て案を作ります', zh: '把目标拆成每位员工的任务并给出分配方案' },
  'taskEx.weekPlan.intro': {
    ko: '이번 주 목표를 우리 사무실 직원들의 할 일로 나눠 누가 무엇을 언제 할지 배정안을 만들어 줘. 바로 맡기지 말고 안부터 보여 줘.',
    en: "Break this week's goal into tasks for our office staff and draft who does what and when. Show me the plan before assigning anything.",
    ja: '今週の目標を事務所の社員のやることに分けて、誰が何をいつやるか割り当て案を作って。すぐに任せず、まず案を見せて。',
    zh: '把本周目标拆成办公室员工的任务,做一份谁在什么时候做什么的分配方案。先给我看方案,不要直接分配。',
  },
  'taskEx.weekPlan.f.goal': { ko: '이번 주 목표', en: "This week's goal", ja: '今週の目標', zh: '本周目标' },
  'taskEx.weekPlan.f.goal.ph': { ko: '예: 새 상품 소개 페이지 공개', en: 'e.g. Launch the new product page', ja: '例: 新商品紹介ページを公開', zh: '例: 上线新品介绍页' },
  'taskEx.weekPlan.f.off': { ko: '쉬는 날', en: 'Days off', ja: '休みの日', zh: '休息日' },
  'taskEx.weekPlan.f.off.ph': { ko: '예: 금요일', en: 'e.g. Friday', ja: '例: 金曜日', zh: '例: 周五' },

  // ── 15 프로젝트 소개서
  'taskEx.intro.title': { ko: '프로젝트 소개서', en: 'Project one-pager', ja: 'プロジェクト紹介書', zh: '项目介绍书' },
  'taskEx.intro.desc': { ko: '처음 듣는 사람도 아는 1페이지 소개를 써요', en: 'Writes a one-page intro anyone can follow', ja: '初めて聞く人にもわかる1ページの紹介を書きます', zh: '写一页初次听说的人也能看懂的介绍' },
  'taskEx.intro.intro': {
    ko: '아래 프로젝트를 처음 듣는 사람도 이해하게 1페이지 소개서로 써 줘. 무엇을·왜·지금 어디까지를 꼭 넣어 줘.',
    en: 'Write a one-page introduction to the project below that a newcomer can understand. Cover what it is, why, and where it stands now.',
    ja: '下のプロジェクトを初めて聞く人にもわかるように、1ページの紹介書にして。何を・なぜ・今どこまでを必ず入れて。',
    zh: '把下面的项目写成一页介绍,让初次听说的人也能看懂。务必写明做什么、为什么、目前进展。',
  },
  'taskEx.intro.f.project': { ko: '프로젝트 폴더 또는 설명', en: 'Project folder or description', ja: 'プロジェクトフォルダーまたは説明', zh: '项目文件夹或说明' },
  'taskEx.intro.f.project.ph': { ko: '예: 폴더 고르기 또는 "동네 빵집 예약 앱"', en: 'e.g. Choose a folder or "bakery booking app"', ja: '例: フォルダーを選ぶ、または「パン屋の予約アプリ」', zh: '例: 选择文件夹或"面包店预约App"' },
  'taskEx.intro.f.reader': { ko: '읽는 사람', en: 'Who will read it', ja: '読む人', zh: '读者' },
  'taskEx.intro.f.reader.ph': { ko: '예: 투자자, 새로 온 팀원', en: 'e.g. Investors, new teammates', ja: '例: 投資家、新しいメンバー', zh: '例: 投资人、新同事' },

  // ── 16 엑셀 표 정리
  'taskEx.tableClean.title': { ko: '엑셀 표 정리', en: 'Clean up a spreadsheet', ja: 'Excelの表を整理', zh: '整理Excel表格' },
  'taskEx.tableClean.desc': { ko: '지저분한 표의 중복·빈칸·형식을 정리해요', en: 'Fixes duplicates, blanks and formats in a messy table', ja: '散らかった表の重複・空欄・形式を整えます', zh: '清理杂乱表格的重复、空格和格式' },
  'taskEx.tableClean.intro': {
    ko: '아래 표에서 중복·빈칸·형식이 다른 칸을 정리해 줘. 원본은 그대로 두고 정리한 파일을 따로 만들고, 무엇을 고쳤는지도 알려 줘.',
    en: 'Clean up duplicates, blanks and inconsistent formats in the table below. Keep the original, save the cleaned version separately, and tell me what you changed.',
    ja: '下の表の重複・空欄・形式がばらばらなセルを整理して。元のファイルはそのままにして整理したファイルを別に作り、何を直したかも教えて。',
    zh: '整理下面表格中的重复、空格和格式不一致的单元格。保留原文件,另存整理后的文件,并告诉我改了什么。',
  },
  'taskEx.tableClean.f.file': { ko: '엑셀/CSV 파일', en: 'Excel/CSV file', ja: 'Excel/CSVファイル', zh: 'Excel/CSV文件' },
  'taskEx.tableClean.f.file.ph': { ko: '파일 고르기를 누르거나 끌어다 놓아 주세요', en: 'Choose a file or drag it here', ja: 'ファイルを選ぶか、ドラッグしてください', zh: '点选择文件或拖到这里' },
  'taskEx.tableClean.f.rule': { ko: '정리 기준', en: 'How to clean', ja: '整理の基準', zh: '整理标准' },
  'taskEx.tableClean.f.rule.ph': { ko: '예: 날짜는 2026-12-10 모양으로', en: 'e.g. Dates as 2026-12-10', ja: '例: 日付は2026-12-10の形に', zh: '例: 日期统一为2026-12-10格式' },

  // ── 17 영수증·내역 합계
  'taskEx.receipts.title': { ko: '영수증·내역 합계', en: 'Total up receipts', ja: '領収書・明細の合計', zh: '汇总收据·账单' },
  'taskEx.receipts.desc': { ko: '사진·파일의 금액을 분류해 합계표를 만들어요', en: 'Sorts amounts from photos and files into a totals table', ja: '写真やファイルの金額を分類して合計表を作ります', zh: '把照片和文件里的金额分类,做成汇总表' },
  'taskEx.receipts.intro': {
    ko: '아래 영수증·내역에서 날짜·내용·금액을 뽑아 분류별 합계표로 만들어 줘. 읽기 어려운 금액은 따로 표시해 줘.',
    en: 'Pull the date, item and amount from the receipts below and make a totals table by category. Flag any amounts that are hard to read.',
    ja: '下の領収書・明細から日付・内容・金額を抜き出して、分類ごとの合計表にして。読みにくい金額は別に印をつけて。',
    zh: '从下面的收据和账单中提取日期、内容、金额,按类别做成汇总表。看不清的金额单独标出。',
  },
  'taskEx.receipts.f.files': { ko: '영수증 파일들', en: 'Receipt files', ja: '領収書ファイル', zh: '收据文件' },
  'taskEx.receipts.f.files.ph': { ko: '파일 고르기를 누르거나 끌어다 놓아 주세요', en: 'Choose files or drag them here', ja: 'ファイルを選ぶか、ドラッグしてください', zh: '点选择文件或拖到这里' },
  'taskEx.receipts.f.category': { ko: '분류 기준', en: 'Categories', ja: '分類の基準', zh: '分类标准' },
  'taskEx.receipts.f.category.ph': { ko: '예: 식비, 교통비, 사무용품', en: 'e.g. Meals, transport, supplies', ja: '例: 食費、交通費、事務用品', zh: '例: 餐费、交通费、办公用品' },

  // ── 18 번역·말투 다듬기
  'taskEx.translate.title': { ko: '번역·말투 다듬기', en: 'Translate or polish', ja: '翻訳・口調を整える', zh: '翻译·润色语气' },
  'taskEx.translate.desc': { ko: '글을 다른 언어나 정중한 말투로 바꿔요', en: 'Changes text into another language or a politer tone', ja: '文章をほかの言語や丁寧な口調に変えます', zh: '把文字改成其他语言或更礼貌的语气' },
  'taskEx.translate.intro': {
    ko: '아래 글을 원하는 언어·말투로 바꿔 줘. 뜻이 달라지지 않게 하고, 고친 이유가 있으면 짧게 알려 줘.',
    en: 'Rewrite the text below in the language or tone I want. Keep the meaning, and briefly note any changes worth explaining.',
    ja: '下の文章を希望の言語・口調に変えて。意味が変わらないようにし、直した理由があれば短く教えて。',
    zh: '把下面的文字改成我要的语言或语气。意思不要变,有需要说明的修改就简短说一下。',
  },
  'taskEx.translate.f.text': { ko: '원문', en: 'Original text', ja: '原文', zh: '原文' },
  'taskEx.translate.f.text.ph': { ko: '바꿀 글을 붙여 넣어 주세요', en: 'Paste the text here', ja: '変えたい文章を貼り付けてください', zh: '把要改的文字粘贴到这里' },
  'taskEx.translate.f.target': { ko: '바꿀 언어·말투', en: 'Target language or tone', ja: '変えたい言語・口調', zh: '目标语言·语气' },
  'taskEx.translate.f.target.ph': { ko: '예: 영어, 정중한 비즈니스 말투', en: 'e.g. Korean, polite business tone', ja: '例: 英語、丁寧なビジネス口調', zh: '例: 英语,礼貌的商务语气' },

  // ── 19 우리 화면 문구 점검
  'taskEx.copyCheck.title': { ko: '우리 화면 문구 점검', en: 'Check our screen text', ja: '画面の文言チェック', zh: '检查界面文字' },
  'taskEx.copyCheck.desc': { ko: '화면 글자의 오탈자·말투를 점검표로 만들어요', en: 'Lists typos and tone issues in on-screen text', ja: '画面の文字の誤字・口調をチェック表にします', zh: '把界面文字的错别字和语气问题做成检查表' },
  'taskEx.copyCheck.intro': {
    ko: '아래 프로젝트의 화면 글자를 훑어 오탈자와 말투가 다른 곳을 점검표로 만들어 줘. 코드는 고치지 말고 표만 줘.',
    en: 'Scan the on-screen text in the project below and list typos and inconsistent tone in a checklist. Do not change the code—just give me the list.',
    ja: '下のプロジェクトの画面の文字を見て、誤字と口調がばらばらな箇所をチェック表にして。コードは直さず、表だけちょうだい。',
    zh: '浏览下面项目的界面文字,把错别字和语气不统一的地方做成检查表。不要改代码,只给表格。',
  },
  'taskEx.copyCheck.f.folder': { ko: '프로젝트 폴더', en: 'Project folder', ja: 'プロジェクトフォルダー', zh: '项目文件夹' },
  'taskEx.copyCheck.f.folder.ph': { ko: '폴더 고르기를 눌러 주세요', en: 'Choose a folder', ja: 'フォルダーを選んでください', zh: '请点选择文件夹' },
  'taskEx.copyCheck.f.tone': { ko: '말투 기준', en: 'Tone guide', ja: '口調の基準', zh: '语气标准' },
  'taskEx.copyCheck.f.tone.ph': { ko: '예: 존댓말 "~해요"로 통일', en: 'e.g. Friendly, plain English', ja: '例: 「です・ます」で統一', zh: '例: 统一用"您"' },

  // ── 20 출시 전 점검표
  'taskEx.releaseCheck.title': { ko: '출시 전 점검표', en: 'Pre-release checklist', ja: 'リリース前チェック表', zh: '发布前检查表' },
  'taskEx.releaseCheck.desc': {
    ko: '바뀐 내용을 보고 출시 전 확인 항목을 표로 만들어요',
    en: 'Reviews what changed and lists what to check before release',
    ja: '変更内容を見て、リリース前の確認項目を表にします',
    zh: '查看改动内容,把发布前要确认的事项做成表格',
  },
  'taskEx.releaseCheck.intro': {
    ko: '아래 프로젝트에서 최근 바뀐 내용을 보고 출시 전에 확인할 항목을 표로 만들어 줘. 위험한 순서로 정리해 줘.',
    en: 'Review recent changes in the project below and list what to check before release in a table, riskiest first.',
    ja: '下のプロジェクトの最近の変更を見て、リリース前に確認する項目を表にして。リスクの高い順に並べて。',
    zh: '查看下面项目最近的改动,把发布前要确认的事项做成表格,按风险从高到低排列。',
  },
  'taskEx.releaseCheck.f.folder': { ko: '프로젝트 폴더', en: 'Project folder', ja: 'プロジェクトフォルダー', zh: '项目文件夹' },
  'taskEx.releaseCheck.f.folder.ph': { ko: '폴더 고르기를 눌러 주세요', en: 'Choose a folder', ja: 'フォルダーを選んでください', zh: '请点选择文件夹' },
  'taskEx.releaseCheck.f.changes': { ko: '바뀐 내용 설명', en: 'What changed', ja: '変更内容の説明', zh: '改动说明' },
  'taskEx.releaseCheck.f.changes.ph': { ko: '예: 결제 화면을 새로 만들었어요', en: 'e.g. Rebuilt the checkout screen', ja: '例: 決済画面を作り直しました', zh: '例: 重做了付款页面' },

  // ── 21 항공권 3곳 비교표
  'taskEx.flightCompare.title': { ko: '항공권 3곳 비교표', en: 'Compare flights on 3 sites', ja: '航空券を3サイトで比較', zh: '3家机票比价表' },
  'taskEx.flightCompare.desc': {
    ko: '출발·도착·날짜를 주면 항공사·예약 사이트 3곳 가격과 조건을 표로 정리해요',
    en: 'Give a route and date to get prices and terms from 3 airlines or booking sites in a table',
    ja: '出発地・到着地・日付から、航空会社や予約サイト3つの料金と条件を表にまとめます',
    zh: '给出出发地、目的地和日期,把3家航空公司或订票网站的价格和条件整理成表格',
  },
  'taskEx.flightCompare.intro': withSafety({
    ko: '아래 일정의 항공권을 항공사·예약 사이트 3곳에서 찾아 가격·수하물·환불 조건을 표로 비교해 줘. 확인한 시각과 링크를 함께 적고, 확인 못 한 가격은 추측하지 말고 "확인 못 함"으로 표시해 줘.',
    en: 'Look up flights for the trip below on 3 airline or booking sites and compare price, baggage and refund terms in a table. Include the time you checked and the links. Never guess a price you could not confirm; mark it "not confirmed".',
    ja: '下の日程の航空券を航空会社や予約サイト3つで探し、料金・手荷物・払い戻し条件を表で比較して。確認した時刻とリンクも書き、確認できなかった料金は推測せず「確認できず」と書いて。',
    zh: '按下面的行程在3家航空公司或订票网站查机票,用表格对比价格、行李和退票条件。写上查询时间和链接,没能确认的价格不要猜,标注"未确认"。',
  }),
  'taskEx.flightCompare.f.from': { ko: '출발지', en: 'From', ja: '出発地', zh: '出发地' },
  'taskEx.flightCompare.f.from.ph': { ko: '예: 서울(인천)', en: 'e.g. Seoul (ICN)', ja: '例: 東京(羽田)', zh: '例: 上海(浦东)' },
  'taskEx.flightCompare.f.to': { ko: '도착지', en: 'To', ja: '到着地', zh: '目的地' },
  'taskEx.flightCompare.f.to.ph': { ko: '예: 오사카', en: 'e.g. Osaka', ja: '例: ソウル', zh: '例: 大阪' },
  'taskEx.flightCompare.f.date': { ko: '날짜', en: 'Dates', ja: '日付', zh: '日期' },
  'taskEx.flightCompare.f.date.ph': { ko: '예: 1월 10일 출발, 1월 13일 돌아옴', en: 'e.g. Leave Jan 10, return Jan 13', ja: '例: 1月10日出発、1月13日帰り', zh: '例: 1月10日出发,1月13日返回' },
  'taskEx.flightCompare.f.people': { ko: '인원', en: 'Travelers', ja: '人数', zh: '人数' },
  'taskEx.flightCompare.f.people.ph': { ko: '예: 어른 2명, 아이 1명', en: 'e.g. 2 adults, 1 child', ja: '例: 大人2人、子ども1人', zh: '例: 2位成人,1位儿童' },

  // ── 22 상품 최저가 비교
  'taskEx.priceCompare.title': { ko: '상품 최저가 비교', en: 'Find the lowest price', ja: '商品の最安値を比較', zh: '商品最低价对比' },
  'taskEx.priceCompare.desc': {
    ko: '상품 이름을 주면 쇼핑몰 3~5곳 가격·배송비·도착일을 표로 비교해요',
    en: 'Give a product name to compare price, shipping and delivery date at 3 to 5 stores',
    ja: '商品名から、ショップ3〜5店の価格・送料・到着日を表で比較します',
    zh: '给出商品名,用表格对比3~5家商城的价格、运费和送达日期',
  },
  'taskEx.priceCompare.intro': withSafety({
    ko: '아래 상품을 쇼핑몰 3~5곳에서 찾아 가격·배송비·도착일을 표로 비교하고, 배송비까지 더해 가장 싼 곳을 알려 줘. 확인한 시각과 링크를 함께 적고, 확인 못 한 가격은 추측하지 말고 "확인 못 함"으로 표시해 줘.',
    en: 'Find the product below at 3 to 5 online stores, compare price, shipping and delivery date in a table, and tell me the cheapest including shipping. Include the time you checked and the links. Never guess a price you could not confirm; mark it "not confirmed".',
    ja: '下の商品をネットショップ3〜5店で探し、価格・送料・到着日を表で比較して、送料込みで一番安い店を教えて。確認した時刻とリンクも書き、確認できなかった価格は推測せず「確認できず」と書いて。',
    zh: '在3~5家网上商城查找下面的商品,用表格对比价格、运费和送达日期,并告诉我含运费最便宜的是哪家。写上查询时间和链接,没能确认的价格不要猜,标注"未确认"。',
  }),
  'taskEx.priceCompare.f.product': { ko: '상품 이름', en: 'Product name', ja: '商品名', zh: '商品名称' },
  'taskEx.priceCompare.f.product.ph': { ko: '예: 로지텍 MX Master 3S 마우스', en: 'e.g. Logitech MX Master 3S mouse', ja: '例: ロジクール MX Master 3S マウス', zh: '例: 罗技 MX Master 3S 鼠标' },
  'taskEx.priceCompare.f.link': { ko: '참고 링크', en: 'Reference link', ja: '参考リンク', zh: '参考链接' },
  'taskEx.priceCompare.f.link.ph': { ko: '예: https://… (보고 있던 상품 주소)', en: 'e.g. https://… (the product page you saw)', ja: '例: https://… (見ていた商品のURL)', zh: '例: https://…(看过的商品链接)' },

  // ── 23 지원사업 공고 정리
  'taskEx.grantPdf.title': { ko: '지원사업 공고 정리', en: 'Sum up a grant notice', ja: '助成金の公募要領を整理', zh: '整理扶持项目公告' },
  'taskEx.grantPdf.desc': {
    ko: '공고 PDF를 주면 자격·금액·마감·제출 서류를 한 장 표로 정리해요',
    en: 'Give a grant notice PDF to get eligibility, amount, deadline and documents in a one-page table',
    ja: '公募要領のPDFから、応募資格・金額・締め切り・提出書類を1枚の表にまとめます',
    zh: '给出公告PDF,把申请资格、金额、截止日期和提交材料整理成一页表格',
  },
  'taskEx.grantPdf.intro': withSafety({
    ko: '아래 지원사업 공고를 읽고 자격·금액·마감·제출 서류를 한 장 표로 정리해 줘. 우리 회사 상황을 적었으면 자격에 맞는지도 알려 주고, 공고에 없는 내용은 추측하지 말고 "확인 필요"로 표시해 줘.',
    en: 'Read the grant notice below and organize eligibility, amount, deadline and required documents in a one-page table. If I described our company, tell me whether we qualify. Do not guess anything the notice does not say; mark it "needs checking".',
    ja: '下の公募要領を読んで、応募資格・金額・締め切り・提出書類を1枚の表にまとめて。会社の状況が書いてあれば資格に合うかも教えて。要領にない内容は推測せず「要確認」と書いて。',
    zh: '阅读下面的扶持项目公告,把申请资格、金额、截止日期和提交材料整理成一页表格。如果写了我们公司的情况,也告诉我是否符合资格。公告里没有的内容不要猜,标注"待确认"。',
  }),
  'taskEx.grantPdf.f.file': { ko: '공고 파일', en: 'Notice file', ja: '公募要領ファイル', zh: '公告文件' },
  'taskEx.grantPdf.f.file.ph': { ko: '예: 공고 PDF 고르기 또는 공고 주소', en: 'e.g. Choose the notice PDF or paste its link', ja: '例: 公募要領のPDFを選ぶ、またはURL', zh: '例: 选择公告PDF或粘贴链接' },
  'taskEx.grantPdf.f.company': { ko: '우리 회사 상황', en: 'About our company', ja: '会社の状況', zh: '我们公司的情况' },
  'taskEx.grantPdf.f.company.ph': { ko: '예: 창업 2년 차, 직원 5명, 서울', en: 'e.g. 2 years old, 5 employees, Seoul', ja: '例: 創業2年目、社員5人、東京', zh: '例: 创业第2年,5名员工,上海' },

  // ── 24 안 쓰는 사이트 탈퇴 안내
  'taskEx.unsubscribe.title': { ko: '안 쓰는 사이트 탈퇴 안내', en: 'How to close unused accounts', ja: '使わないサイトの退会案内', zh: '闲置网站注销指南' },
  'taskEx.unsubscribe.desc': {
    ko: '사이트 이름을 주면 탈퇴 경로와 주의점(남은 포인트·구독 해지 순서)을 단계별로 안내해요',
    en: 'Give a site name to get step-by-step closing instructions and cautions (leftover points, what to cancel first)',
    ja: 'サイト名から、退会の手順と注意点(残りのポイント・定期購入の解約順)を順番に案内します',
    zh: '给出网站名称,分步说明注销路径和注意事项(剩余积分、先取消订阅等)',
  },
  'taskEx.unsubscribe.intro': withSafety({
    ko: '아래 사이트의 탈퇴 경로를 찾아 어디를 누르면 되는지 단계별로 안내해 줘. 남은 포인트와 구독을 먼저 해지해야 하는지 같은 주의점도 알려 줘. 탈퇴나 해지 버튼은 직접 누르지 말고 방법만 안내해 줘.',
    en: 'Find how to close an account on the site below and walk me through where to click, step by step. Include cautions such as leftover points and whether to cancel subscriptions first. Do not press any close-account or cancel button yourself; only explain how.',
    ja: '下のサイトの退会方法を調べて、どこを押せばよいか順番に案内して。残りのポイントや、先に定期購入の解約が必要かなどの注意点も教えて。退会や解約のボタンは自分で押さず、方法の案内だけにして。',
    zh: '查找下面网站的注销路径,分步告诉我该点哪里。也说明剩余积分、是否要先取消订阅等注意事项。不要自己点注销或取消订阅按钮,只说明方法。',
  }),
  'taskEx.unsubscribe.f.site': { ko: '사이트 이름', en: 'Site name', ja: 'サイト名', zh: '网站名称' },
  'taskEx.unsubscribe.f.site.ph': { ko: '예: 예전에 쓰던 쇼핑몰 이름이나 주소', en: 'e.g. Name or link of a store you no longer use', ja: '例: 以前使っていたショップの名前やURL', zh: '例: 以前用过的商城名称或网址' },

  // ── 25 구독 서비스 정리
  'taskEx.subscriptionAudit.title': { ko: '구독 서비스 정리', en: 'Review my subscriptions', ja: 'サブスクを整理', zh: '整理订阅服务' },
  'taskEx.subscriptionAudit.desc': {
    ko: '쓰고 있는 구독 목록을 주면 월 비용 합계와 겹치는 서비스·해지 추천을 표로 정리해요',
    en: 'List your subscriptions to get the monthly total, overlaps and what to cancel in a table',
    ja: '利用中のサブスク一覧から、月額の合計・重複・解約のおすすめを表にまとめます',
    zh: '给出正在用的订阅清单,把每月总费用、重复的服务和取消建议整理成表格',
  },
  'taskEx.subscriptionAudit.intro': withSafety({
    ko: '아래 구독 목록으로 월 비용 합계를 내고, 겹치는 서비스와 해지하면 좋을 것을 이유와 함께 표로 정리해 줘. 1년 요금은 월 요금으로 바꿔 계산하고, 금액을 모르는 것은 추측하지 말고 따로 표시해 줘. 해지는 직접 하지 마.',
    en: 'Add up the monthly cost of the subscriptions below, and list overlaps and what to cancel, with reasons, in a table. Convert yearly fees to monthly, and flag unknown amounts instead of guessing. Do not cancel anything yourself.',
    ja: '下のサブスク一覧から月額の合計を出し、重複しているサービスと解約したほうがよいものを理由つきで表にまとめて。年額は月額に直して計算し、金額がわからないものは推測せず別に印をつけて。解約は自分でしないで。',
    zh: '根据下面的订阅清单算出每月总费用,把重复的服务和建议取消的项目连同理由整理成表格。年费换算成月费,不清楚的金额不要猜,单独标出。不要自己取消订阅。',
  }),
  'taskEx.subscriptionAudit.f.list': { ko: '구독 목록', en: 'Subscriptions', ja: 'サブスク一覧', zh: '订阅清单' },
  'taskEx.subscriptionAudit.f.list.ph': { ko: '예: 넷플릭스 월 17,000원, 유튜브 프리미엄 월 14,900원', en: 'e.g. Netflix $15/month, YouTube Premium $14/month', ja: '例: Netflix 月1,590円、YouTube Premium 月1,280円', zh: '例: 爱奇艺每月25元,腾讯视频每月25元' },

  // ── 26 리뷰·문의 글 초안
  'taskEx.reviewDraft.title': { ko: '리뷰·문의 글 초안', en: 'Draft a review or inquiry', ja: 'レビュー・問い合わせ文の下書き', zh: '评价·咨询文字初稿' },
  'taskEx.reviewDraft.desc': {
    ko: '상황을 적어 주면 상품 리뷰나 고객센터 문의 글 초안을 2가지 말투로 써요',
    en: 'Describe the situation to get a product review or support message drafted in 2 tones',
    ja: '状況を書くと、商品レビューやサポートへの問い合わせ文の下書きを2つの口調で書きます',
    zh: '写下情况,用2种语气起草商品评价或客服咨询',
  },
  'taskEx.reviewDraft.intro': withSafety({
    ko: '아래 상황에 맞는 상품 리뷰나 고객센터 문의 글 초안을 2가지 말투로 써 줘. 적어 준 사실만 쓰고 없는 내용은 지어내지 마. 사이트에 직접 올리거나 보내지 말고 초안만 보여 줘.',
    en: 'Draft a product review or support message for the situation below in 2 different tones. Use only the facts I gave and do not make anything up. Do not post or send it yourself; just show me the drafts.',
    ja: '下の状況に合う商品レビューまたはサポートへの問い合わせ文の下書きを、2つの口調で書いて。書いてある事実だけを使い、ない内容は作らないで。サイトに投稿したり送ったりせず、下書きだけ見せて。',
    zh: '根据下面的情况,用2种语气起草商品评价或客服咨询。只写我提供的事实,不要编造。不要自己发布或发送,只给我看初稿。',
  }),
  'taskEx.reviewDraft.f.situation': { ko: '상황', en: 'Situation', ja: '状況', zh: '情况' },
  'taskEx.reviewDraft.f.situation.ph': { ko: '예: 주문한 컵이 깨져서 왔어요. 교환하고 싶어요', en: 'e.g. The cup I ordered arrived broken. I want an exchange', ja: '例: 注文したカップが割れて届いた。交換してほしい', zh: '例: 订的杯子到货时碎了,想换货' },
  'taskEx.reviewDraft.f.tone': { ko: '말투', en: 'Tone', ja: '口調', zh: '语气' },
  'taskEx.reviewDraft.f.tone.ph': { ko: '예: 정중하게, 단호하게', en: 'e.g. Polite, firm', ja: '例: 丁寧に、きっぱりと', zh: '例: 礼貌、坚定' },
} satisfies Record<string, Entry>
