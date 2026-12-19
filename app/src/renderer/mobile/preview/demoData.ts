// 소개 사이트 스크린샷용 가상 회사 (site/assets/screens/README.md) — 실제 직원·세션 이름이 캡처에 나오지 않게 한다
// 휴대폰·PC 미리보기 주소에 demo=ko|en|ja|zh. 2.0 소개(12-20)부터 AI를 처음 쓰는 비개발자 기준의 '작은 온라인 가게'로 바꿨다
// 메모·업무 대화·결과물의 '이번 달 지출 정리' 이야기는 demoStory.ts
// 타입만 가져온다 (node로 바로 읽을 수 있게)
import type { Lang } from '../../../shared/i18n/index.ts'

type Text = Record<Lang, string>

/** 직원: id · 이름 · 직무 · 아바타 · 팀 · 공급자(없으면 Claude, codex = GPT) */
export const DEMO_STAFF: { id: string; name: Text; role: Text; avatar: number; teamId: string; provider?: 'codex' }[] = [
  { id: 'd1', avatar: 1, teamId: 'dt1', name: { ko: '강리더', en: 'Leo Lead', ja: '森リード', zh: '林领航' }, role: { ko: '팀장', en: 'Team Lead', ja: 'チームリーダー', zh: '团队负责人' } },
  { id: 'd2', avatar: 5, teamId: 'dt2', name: { ko: '오플랜', en: 'Paula Plan', ja: '小野プラン', zh: '周策划' }, role: { ko: '기획자', en: 'Planner', ja: 'プランナー', zh: '策划' } },
  { id: 'd3', avatar: 6, teamId: 'dt2', name: { ko: '민마케', en: 'Max Market', ja: '宮マーケ', zh: '马推广' }, role: { ko: '마케터', en: 'Marketer', ja: 'マーケター', zh: '市场营销' } },
  { id: 'd5', avatar: 2, teamId: 'dt1', name: { ko: '나회계', en: 'Alex Account', ja: '金田ケイリ', zh: '钱会计' }, role: { ko: '회계 담당', en: 'Bookkeeper', ja: '経理', zh: '会计' } },
  { id: 'd4', avatar: 3, teamId: 'dt2', name: { ko: '채컬러', en: 'Coco Color', ja: '彩カラー', zh: '苏配色' }, role: { ko: '디자이너', en: 'Designer', ja: 'デザイナー', zh: '设计师' } },
  { id: 'd6', avatar: 10, teamId: 'dt1', name: { ko: '고상담', en: 'Cara Care', ja: '相田サポート', zh: '何客服' }, role: { ko: '고객 상담', en: 'Customer Support', ja: 'カスタマーサポート', zh: '客服' } },
  { id: 'd7', avatar: 9, teamId: 'dt2', name: { ko: '류데이터', en: 'Dana Data', ja: '数田データ', zh: '赵数据' }, role: { ko: '데이터 분석가', en: 'Data Analyst', ja: 'データアナリスト', zh: '数据分析师' } },
  { id: 'd8', avatar: 7, teamId: 'dt1', name: { ko: '조사무', en: 'Avery Assist', ja: '堀アシスト', zh: '李助理' }, role: { ko: '사무 보조', en: 'Office Assistant', ja: '事務アシスタント', zh: '行政助理' } },
  { id: 'd9', avatar: 4, teamId: 'dt2', provider: 'codex', name: { ko: '유리서치', en: 'Rita Research', ja: '岡リサーチ', zh: '叶调研' }, role: { ko: '리서처', en: 'Researcher', ja: 'リサーチャー', zh: '研究员' } },
  { id: 'd10', avatar: 8, teamId: 'dt1', provider: 'codex', name: { ko: '서문서', en: 'Theo Docs', ja: '文野ドキュ', zh: '宋文档' }, role: { ko: '글쓰기 담당', en: 'Writer', ja: 'ライター', zh: '文案' } },
]

/** 장비를 지급한 직원 (앱 기본 장비 이름: office-computer = 컴퓨터 조작, office-browser = 브라우저) */
export const DEMO_EQUIPMENT: Record<string, string[]> = { d8: ['office-computer', 'office-browser'] }

export const DEMO_TEAMS: { id: string; name: Text; color: string; leadId: string }[] = [
  { id: 'dt1', name: { ko: '운영팀', en: 'Operations', ja: '運営チーム', zh: '运营组' }, color: '#4a7fe0', leadId: 'd1' },
  { id: 'dt2', name: { ko: '성장팀', en: 'Growth', ja: 'グロースチーム', zh: '增长组' }, color: '#e8925a', leadId: 'd2' },
]

export const DEMO_LAB = {
  id: 'dl1',
  color: '#58b07a',
  leadId: 'd1',
  cwd: '/Users/me/Documents/shop',
  name: { ko: '연말 할인 행사', en: 'Year-end sale', ja: '年末セール', zh: '年末促销' } as Text,
  goal: { ko: '12월 마지막 주에 연말 할인 행사를 연다', en: 'Run the year-end sale in the last week of December', ja: '12月最終週に年末セールを開く', zh: '在12月最后一周举办年末促销' } as Text,
}

/** 업무 보드 카드 (ago = 몇 분 전) — dk4가 '이번 달 지출 정리' (demoStory.ts와 같은 업무) */
export const DEMO_TASKS: { id: string; status: 'todo' | 'doing' | 'review' | 'done'; assigneeId: string | null; teamId: string; ago: number; title: Text; result?: Text; plan?: { spec: Text; subtasks: { title: Text; assigneeId: string }[] } }[] = [
  {
    id: 'dk1', status: 'doing', assigneeId: 'd2', teamId: 'dt2', ago: 20,
    title: { ko: '연말 할인 행사 기획', en: 'Year-end sale plan', ja: '年末セールの企画', zh: '年末促销方案' },
    plan: {
      spec: { ko: '## 목표\n12월 마지막 주 할인 행사', en: '## Goal\nA sale in the last week of December', ja: '## 目標\n12月最終週のセール', zh: '## 目标\n12月最后一周的促销' },
      subtasks: [
        { assigneeId: 'd4', title: { ko: '행사 포스터 시안', en: 'Sale poster designs', ja: 'セールのポスター案', zh: '促销海报设计' } },
        { assigneeId: 'd3', title: { ko: '행사 안내 문자 쓰기', en: 'Write the sale text message', ja: 'セール案内メッセージを書く', zh: '撰写促销短信' } },
        { assigneeId: 'd8', title: { ko: '재고 확인하기', en: 'Check the stock', ja: '在庫を確認する', zh: '核对库存' } },
      ],
    },
  },
  { id: 'dk2', status: 'doing', assigneeId: 'd4', teamId: 'dt2', ago: 12, title: { ko: '행사 포스터 시안 2개', en: 'Sale poster — 2 options', ja: 'セールのポスター案 2つ', zh: '促销海报两版' } },
  { id: 'dk3', status: 'doing', assigneeId: 'd3', teamId: 'dt2', ago: 30, title: { ko: '행사 안내 문자 쓰기', en: 'Write the sale text message', ja: 'セール案内メッセージを書く', zh: '撰写促销短信' } },
  { id: 'dk4', status: 'doing', assigneeId: 'd5', teamId: 'dt1', ago: 9, title: { ko: '이번 달 지출 정리', en: "This month's expenses", ja: '今月の支出まとめ', zh: '本月支出整理' } },
  { id: 'dk5', status: 'todo', assigneeId: 'd6', teamId: 'dt1', ago: 60, title: { ko: '반품 문의 답장 쓰기', en: 'Reply to return requests', ja: '返品の問い合わせに返信', zh: '回复退货咨询' } },
  { id: 'dk6', status: 'todo', assigneeId: 'd8', teamId: 'dt1', ago: 60, title: { ko: '택배 상자 주문하기', en: 'Order shipping boxes', ja: '配送用の箱を注文する', zh: '订购快递纸箱' } },
  { id: 'dk7', status: 'done', assigneeId: 'd7', teamId: 'dt2', ago: 8, title: { ko: '지난달 판매 순위 정리', en: "Last month's best sellers", ja: '先月の売れ筋ランキング', zh: '上月销量排行' }, result: { ko: '1위 수제 머그컵 128개', en: 'No. 1: handmade mug, 128 sold', ja: '1位 手作りマグカップ 128個', zh: '第1名 手工马克杯 128个' } },
  { id: 'dk8', status: 'review', assigneeId: 'd9', teamId: 'dt2', ago: 22, title: { ko: '택배사 3곳 요금 비교', en: 'Compare 3 courier prices', ja: '宅配業者3社の料金比較', zh: '对比3家快递价格' }, result: { ko: '비교표 정리', en: 'Comparison table ready', ja: '比較表を作成', zh: '对比表已整理' } },
  { id: 'dk9', status: 'doing', assigneeId: 'd10', teamId: 'dt1', ago: 10, title: { ko: '새 상품 소개 글', en: 'New product description', ja: '新商品の紹介文', zh: '新品介绍文案' } },
]

/** 회의: 대표 결정을 기다리는 질문 하나 */
export const DEMO_MEETING = {
  id: 'dm1',
  participantIds: ['d1', 'd2', 'd3', 'd4'],
  topic: { ko: '연말 행사 회의', en: 'Year-end sale meeting', ja: '年末セール会議', zh: '年末促销会议' } as Text,
  /** 발언 (ago = 몇 분 전) */
  lines: [
    { from: 'd1', ago: 21, text: { ko: '재고는 넉넉해요. 인기 상품 세 가지만 수요일까지 더 들여오면 돼요.', en: "Stock looks fine. We just need more of our top 3 items by Wednesday.", ja: '在庫は十分です。人気商品3つだけ水曜までに追加すれば大丈夫です。', zh: '库存充足，只需在周三前补货3款热销商品。' } as Text },
    { from: 'd4', ago: 19, text: { ko: '포스터 시안은 두 가지로 준비했어요. 내일 오전에 확정본 드릴게요.', en: 'I prepared two poster designs. You’ll get the final one tomorrow morning.', ja: 'ポスター案は2種類用意しました。明日の午前に確定版をお渡しします。', zh: '海报准备了两版，明天上午给出定稿。' } as Text },
    { from: 'd3', ago: 17, text: { ko: '안내 문자는 행사 하루 전 저녁에 보낼게요.', en: "I'll send the sale message the evening before.", ja: '案内メッセージはセール前日の夜に送ります。', zh: '促销短信会在活动前一天晚上发出。' } as Text },
    { from: 'd2', ago: 15, text: { ko: '행사는 12월 26일부터 일주일로 정리할게요.', en: "Let's run the sale for a week from December 26.", ja: 'セールは12月26日から1週間でまとめます。', zh: '活动定为12月26日起一周。' } as Text },
  ],
  decision: {
    askedBy: 'd3',
    question: { ko: '행사 첫날 무료 배송을 할까요?', en: 'Should we offer free shipping on day one?', ja: '初日は送料無料にしますか？', zh: '第一天要包邮吗？' } as Text,
    options: { ko: ['한다', '안 한다'], en: ['Yes', 'No'], ja: ['する', 'しない'], zh: ['包邮', '不包邮'] } as Record<Lang, string[]>,
  },
}

/** 결재 id (휴대폰·PC 미리보기 공통) — 단체방 메시지의 approvalOf와 DEMO_LIVE의 결재를 잇는다 */
export const demoApprovalId = (staffId: string) => `demo:${staffId}`

/** 단체방: 지시 → 보고 → 질문 (from = 직원 id 또는 'me', approvalOf = 그 직원의 DEMO_LIVE 결재를 단 메시지) */
export const DEMO_CHAT: { from: string; ago: number; text: Text; approvalOf?: string }[] = [
  { from: 'me', ago: 70, text: { ko: '@오플랜 연말 할인 행사 준비해 주세요', en: '@Paula Plan please get the year-end sale ready', ja: '@小野プラン 年末セールの準備をお願いします', zh: '@周策划 请准备年末促销活动' } },
  { from: 'd2', ago: 66, text: { ko: '계획을 올렸어요. 포스터는 채컬러, 안내 문자는 민마케, 재고는 조사무가 맡아요.', en: 'Plan is up. Coco takes the poster, Max the text message, Avery the stock check.', ja: '計画を上げました。ポスターは彩カラー、案内は宮マーケ、在庫は堀アシストが担当します。', zh: '方案已提交。海报由苏配色、短信由马推广、库存由李助理负责。' } },
  { from: 'me', ago: 52, text: { ko: '@나회계 이번 달 지출을 엑셀로 정리해 줘', en: "@Alex Account put this month's expenses in an Excel sheet", ja: '@金田ケイリ 今月の支出をExcelにまとめて', zh: '@钱会计 把这个月的支出整理成 Excel 表' } },
  { from: 'd5', ago: 48, text: { ko: '네, 카드·계좌 내역부터 모을게요.', en: "Sure, I'll start by gathering card and bank records.", ja: 'はい、カードと口座の明細から集めます。', zh: '好的，我先收集银行卡和账户明细。' } },
  { from: 'me', ago: 40, text: { ko: '@유리서치 택배사 3곳 요금 비교해 줘', en: '@Rita Research compare prices for 3 couriers', ja: '@岡リサーチ 宅配業者3社の料金を比べて', zh: '@叶调研 对比一下3家快递的价格' } },
  { from: 'me', ago: 30, text: { ko: '@류데이터 지난달 판매 순위 정리해 줘', en: "@Dana Data list last month's best sellers", ja: '@数田データ 先月の売れ筋をまとめて', zh: '@赵数据 整理一下上月销量排行' } },
  { from: 'd9', ago: 22, text: { ko: '비교표 정리했어요. 상자 20개 기준으로 **한빛택배**가 가장 싸요.', en: 'Comparison is ready. For 20 boxes, **Swift Post** is the cheapest.', ja: '比較表をまとめました。箱20個なら**ひかり便**が一番安いです。', zh: '对比表整理好了。按20箱计算，**闪电快递**最便宜。' } },
  { from: 'd7', ago: 8, text: { ko: '정리했어요. 1위는 **수제 머그컵**으로 128개 팔렸어요.', en: 'Done. No. 1 is the **handmade mug**, with 128 sold.', ja: 'まとめました。1位は**手作りマグカップ**で128個売れました。', zh: '整理好了。第1名是**手工马克杯**，卖出128个。' } },
  { from: 'd4', ago: 5, approvalOf: 'd4', text: { ko: '포스터 시안 2개 올렸어요. 하나 골라 주세요.', en: 'Two poster designs are up. Please pick one.', ja: 'ポスター案を2つ上げました。どちらか選んでください。', zh: '两版海报已上传，请选一版。' } },
  { from: 'd5', ago: 2, approvalOf: 'd5', text: { ko: '카드 내역 3건은 어느 항목인지 모르겠어요. 어떻게 할까요?', en: "I'm not sure which category 3 card payments belong to. What should I do?", ja: 'カード明細の3件がどの項目か分かりません。どうしますか？', zh: '有3笔刷卡记录不知道归哪一类，怎么处理？' } },
]

/** PC 대시보드 '최근 활동' (ago = 몇 분 전 — 오늘 기록만 보이니 짧게) */
export const DEMO_FEED: { from: string; ago: number; type: 'result' | 'reply' | 'approval' | 'delegate' | 'commit'; text: Text }[] = [
  { from: 'd7', ago: 9, type: 'result', text: { ko: '지난달 판매 순위 정리 완료 — 1위 수제 머그컵', en: "Finished last month's best sellers — No. 1 handmade mug", ja: '先月の売れ筋ランキングが完了 — 1位 手作りマグカップ', zh: '上月销量排行完成 — 第1名 手工马克杯' } },
  { from: 'd2', ago: 8, type: 'delegate', text: { ko: '행사 포스터를 채컬러에게 맡겼어요', en: 'Handed the sale poster to Coco Color', ja: 'セールのポスターを彩カラーに任せました', zh: '已把促销海报交给苏配色' } },
  { from: 'd9', ago: 7, type: 'result', text: { ko: '택배사 요금 비교 완료 — 한빛택배가 가장 쌈', en: 'Courier prices compared — Swift Post is cheapest', ja: '宅配料金の比較が完了 — ひかり便が最安', zh: '快递价格对比完成 — 闪电快递最便宜' } },
  { from: 'd4', ago: 6, type: 'reply', text: { ko: '포스터 시안 2개를 올렸어요', en: 'Uploaded two poster designs', ja: 'ポスター案を2つ上げました', zh: '已上传两版海报' } },
  { from: 'd5', ago: 2, type: 'approval', text: { ko: '질문: 카드 내역 3건 항목', en: 'Question: 3 card payments', ja: '質問: カード明細3件の項目', zh: '提问：3笔刷卡记录的分类' } },
]

/** 직원별 하루 토큰 (지난 7일치를 이 크기 근처로 넣는다) */
export const DEMO_TOKENS_PER_DAY: Record<string, number> = { d1: 420_000, d2: 260_000, d3: 180_000, d4: 310_000, d5: 520_000, d6: 470_000, d7: 150_000, d8: 230_000, d9: 340_000, d10: 210_000 }

/** 플랜 사용률 카드 (Claude · GPT) — 리셋까지 남은 분. 80% 아래로 둬서 보류·경고가 뜨지 않게 */
export const DEMO_PLAN_USAGE: Record<'claude' | 'codex', { type: string; percent: number; resetsInMin: number }[]> = {
  claude: [
    { type: 'five_hour', percent: 42, resetsInMin: 130 },
    { type: 'seven_day', percent: 63, resetsInMin: 3 * 1440 + 200 },
  ],
  codex: [
    { type: 'five_hour', percent: 18, resetsInMin: 220 },
    { type: 'seven_day', percent: 35, resetsInMin: 5 * 1440 + 60 },
  ],
}

/**
 * 비서 대화 (PC 비서 화면): 못 하는 일 안내 → 카드 합치기 확인 카드(전·후 비교). agoMin = 몇 분 전.
 * 카드 단계 글은 앱(secretaryDescribe)이 한국어로만 만들어서, 다른 언어 캡처에 섞이지 않게 여기서 언어별로 적는다
 */
export const DEMO_SECRETARY: { role: 'me' | 'secretary'; agoMin: number; text: Text; card?: { title: Text; label: Text; detail: Text; compareLabel: Text; before: Text; after: Text } }[] = [
  { role: 'me', agoMin: 6, text: { ko: '조사무 월급 좀 올려 줘', en: 'Give Avery Assist a raise', ja: '堀アシストの給料を上げて', zh: '给李助理涨点工资' } },
  {
    role: 'secretary',
    agoMin: 6,
    text: {
      ko: '급여는 제가 바꿀 수 없어요. 직원 급여는 쓴 토큰으로 정해져요. **기록 › 비용**에서 직원별 금액을 볼 수 있어요.',
      en: "I can't change pay. Staff pay is based on the tokens they use. You can see each person's amount in **Records › Costs**.",
      ja: '給料は私には変えられません。社員の給料は使ったトークンで決まります。**記録 › コスト**で社員ごとの金額を確認できます。',
      zh: '工资我改不了。员工工资按使用的 token 计算。可以在**记录 › 费用**里查看每位员工的金额。',
    },
  },
  { role: 'me', agoMin: 2, text: { ko: '행사 문자 카드 두 개 하나로 합쳐 줘', en: 'Merge the two sale message cards into one', ja: 'セール案内のカード2枚を1枚にまとめて', zh: '把两张促销短信卡片合并成一张' } },
  {
    role: 'secretary',
    agoMin: 1,
    text: { ko: '합치기 전에 확인해 주세요. 계획 속 카드를 따로 만든 카드 아래에 붙이고 지울게요.', en: "Please check before I merge. I'll append the plan's card to the separate card, then delete it.", ja: 'まとめる前に確認してください。計画内のカードを別のカードの下に追記してから削除します。', zh: '合并前请确认。我会把方案里的卡片接在另一张卡片下面,然后删除它。' },
    card: {
      title: { ko: '업무 카드 합치기', en: 'Merge task cards', ja: 'カードをまとめる', zh: '合并任务卡片' },
      label: { ko: '카드 합치기 — 행사 안내 문자 쓰기', en: 'Merge cards — Write the sale text message', ja: 'カードをまとめる — セール案内メッセージを書く', zh: '合并卡片 — 撰写促销短信' },
      detail: { ko: '남길 카드: 행사 안내 문자 쓰기 · 합칠 카드: 연말 할인 행사 기획의 문자 단계', en: 'Keep: Write the sale text message · Merge in: the message step of the sale plan', ja: '残すカード: セール案内メッセージを書く · まとめるカード: 年末セール企画のメッセージ段階', zh: '保留: 撰写促销短信 · 并入: 年末促销方案的短信步骤' },
      compareLabel: { ko: '카드 설명', en: 'Card description', ja: 'カードの説明', zh: '卡片说明' },
      before: { ko: '행사 안내 문자 쓰기', en: 'Write the sale text message', ja: 'セール案内メッセージを書く', zh: '撰写促销短信' },
      after: {
        ko: '행사 안내 문자 쓰기\n+ 연말 할인 행사 기획의 문자 단계 (민마케)',
        en: 'Write the sale text message\n+ Message step of the sale plan (Max Market)',
        ja: 'セール案内メッセージを書く\n+ 年末セール企画のメッセージ段階（宮マーケ）',
        zh: '撰写促销短信\n+ 年末促销方案的短信步骤（马推广）',
      },
    },
  },
]

/** 터미널에서 돌아가는 외부 Claude 세션 ('일하는 중') — 비개발자 소개용이라 비워 둔다 */
export const DEMO_EXTERNAL: { sessionId: string; cwd: string; name: Text; agoMin: number }[] = []

/**
 * 꾸민 사무실 (Lv.4 1층 15×15칸, 회의실은 뒤 오른쪽) — 상점의 Lv.4 이하 품목만. [품목, gx, gy, 돌리기]
 * 뒤 왼쪽 운영팀 섬·오른쪽 성장팀 섬(책상 2개에 마주 앉는 의자 4개), 앞 왼쪽 라운지, 앞 오른쪽 놀이·간식 코너
 * 앱의 canPlace 검사를 통과한 배치다 — 바꾸면 꾸미기 화면에서 놓이는지 확인할 것
 */
export const DEMO_DECOR: [string, number, number, (0 | 3)?][] = [
  // 방향은 r0(↙)·r3(↘)만 (design-final.md) — 의자는 책상 뒤에서 화면 쪽을 보므로 마주 보는 자리 대신 줄을 하나 더 두고, 남는 자리는 r3 세트
  ['lv-cubicle-desk', 0, 3], ['lv-cubicle-desk', 2, 3], ['chair', 0, 2], ['chair', 2, 2], ['lv-cubicle-desk', 4, 5, 3], ['chair', 3, 5, 3],
  ['lv-cubicle-desk', 6, 6], ['lv-cubicle-desk', 8, 6], ['chair', 6, 5], ['chair', 8, 5], ['lv-cubicle-desk', 6, 9], ['lv-cubicle-desk', 8, 9], ['chair', 6, 8], ['chair', 8, 8],
  ['lv-cubicle-desk', 13, 5, 3], ['chair', 12, 5, 3],
  ['bookshelf', 0, 0], ['fig-tree', 2, 0], ['whiteboard', 3, 0], ['monstera', 12, 4], ['fern', 14, 7],
  ['lv-studio-sofa', 1, 11], ['zone-low-table', 1, 12], ['lv-studio-sofa', 0, 12, 3], ['rug-round', 1, 12], ['lava-lamp', 3, 13], ['monstera', 0, 14], ['floor-lamp', 3, 11],
  ['jukebox', 13, 8, 3], ['foosball', 6, 13], ['icecream', 13, 9, 3], ['coffee-machine', 13, 10, 3], ['flower-pot', 12, 14],
]
/** 벽지·바닥 (상점 품목 id) */
export const DEMO_SURFACES = { work: { wallpaper: 'wall-cream', floor: 'floor-carpet' } }

/**
 * 실시간 상태 — activity는 실제 앱처럼 직원이 쓰는 문장 한 줄(hired.ts), 없으면 결재 요약을 쓴다.
 * 결재는 질문(AskUserQuestion)만 둔다: 명령어·좌표 허락은 비개발자 소개에 맞지 않는다
 */
export const DEMO_LIVE: Record<string, { status: 'working' | 'waiting' | 'idle' | 'error'; activity?: Text; approval?: { toolName: string; summary: Text; input?: Record<string, unknown>; options?: Record<Lang, string[]> } }> = {
  d1: { status: 'working', activity: { ko: '행사 일정 맞추는 중', en: 'Lining up the sale schedule', ja: 'セールの日程を調整中', zh: '正在对齐活动日程' } },
  d2: { status: 'idle' },
  d3: { status: 'working', activity: { ko: '안내 문자 쓰는 중', en: 'Writing the sale message', ja: '案内メッセージを作成中', zh: '正在写促销短信' } },
  d4: {
    status: 'waiting',
    approval: {
      toolName: 'AskUserQuestion',
      summary: { ko: '포스터 시안 중 어느 쪽으로 갈까요?', en: 'Which poster design should we go with?', ja: 'ポスター案はどちらにしますか？', zh: '海报用哪一版？' },
      options: { ko: ['A안 (사진 중심)', 'B안 (그림 중심)'], en: ['A (photo)', 'B (illustration)'], ja: ['A 案（写真）', 'B 案（イラスト）'], zh: ['A 版（照片）', 'B 版（插画）'] },
    },
  },
  d5: {
    status: 'waiting',
    approval: {
      toolName: 'AskUserQuestion',
      summary: { ko: '카드 내역 3건, 어느 항목에 넣을까요?', en: 'Which category for 3 card payments?', ja: 'カード明細3件、どの項目に入れますか？', zh: '3笔刷卡记录归到哪一类？' },
      options: { ko: ['기타 항목으로 넣기', '빼고 정리하기'], en: ['Put them under Other', 'Leave them out'], ja: ['「その他」に入れる', '除いてまとめる'], zh: ['归入“其他”', '先不计入'] },
    },
  },
  d6: { status: 'working', activity: { ko: '반품 문의 읽는 중', en: 'Reading return requests', ja: '返品の問い合わせを確認中', zh: '正在查看退货咨询' } },
  d7: { status: 'idle' },
  d8: { status: 'working', activity: { ko: '택배 상자 가격 찾는 중', en: 'Looking up box prices', ja: '箱の価格を調べ中', zh: '正在查纸箱价格' } },
  d9: { status: 'idle' },
  d10: { status: 'working', activity: { ko: '상품 소개 글 쓰는 중', en: 'Writing the product description', ja: '商品紹介文を作成中', zh: '正在写商品介绍' } },
}
