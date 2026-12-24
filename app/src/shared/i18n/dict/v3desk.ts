// 2.0 3단계 화면 문구 (v3desk) — 앱 창 밖(바탕화면 비서·다른 PC 창 띠)·데모데이·장면 녹화·피드백·도움말
export default {
  // ── 바탕화면 비서 말풍선 (시안 desktop · pet: 같은 비서의 세 가지 상태) ──
  'v3desk.bubble.approval': { ko: '결재 {n}건', en: '{n} to approve', ja: '承認 {n}件', zh: '审批 {n} 件' },
  'v3desk.bubble.done': { ko: '{name} 일 끝났어요', en: '{name} finished', ja: '{name}の仕事が終わりました', zh: '{name} 完成了工作' },
  'v3desk.bubble.doneMany': { ko: '{name} 외 {n}명 일 끝났어요', en: '{name} and {n} more finished', ja: '{name}ほか{n}人の仕事が終わりました', zh: '{name} 等 {n} 人完成了工作' },

  // ── 바탕화면 비서 펼침 창 (시안 desktop · pet-panel) ──
  'v3desk.pet.autoOn': { ko: '완전 자율 켜짐', en: 'Full autonomy on', ja: '完全自律オン', zh: '完全自主已开启' },
  'v3desk.pet.working': { ko: '일하는 중 {n}', en: 'Working {n}', ja: '作業中 {n}', zh: '工作中 {n}' },
  'v3desk.pet.need': { ko: '확인 필요', en: 'Needs you', ja: '確認が必要', zh: '需要确认' },
  'v3desk.pet.doneHead': { ko: '새로 끝난 일 {n}건', en: '{n} newly finished', ja: '新しく終わった仕事 {n}件', zh: '新完成的工作 {n} 件' },
  'v3desk.pet.openResults': { ko: '결과 열기', en: 'Open results', ja: '結果を開く', zh: '打开结果' },
  'v3desk.pet.who': { ko: '누구에게 말할까요?', en: 'Who do you want to talk to?', ja: '誰に話しますか?', zh: '要和谁说?' },
  'v3desk.pet.whoHint': { ko: '비서 · 직원 · 단체방 중에서 골라요', en: 'Pick the secretary, a staff member, or a group room', ja: '秘書・スタッフ・グループルームから選びます', zh: '从秘书、员工、群聊中选择' },
  'v3desk.pet.recent': { ko: '최근 대화', en: 'Recent conversation', ja: '最近の会話', zh: '最近的对话' },
  'v3desk.pet.hide': { ko: '캐릭터 숨기기', en: 'Hide character', ja: 'キャラクターを隠す', zh: '隐藏角色' },
  'v3desk.pet.openApp': { ko: 'AI Office 열기', en: 'Open AI Office', ja: 'AI Office を開く', zh: '打开 AI Office' },

  // ── 다른 PC 사무실 창 (52절 A안: 아일랜드 연결 칸 툴팁·창 제목) ──
  'v3desk.pc.hint': {
    ko: '{name}의 사무실을 보고 있어요 · 여기서 한 일은 {name}에서 일어나요',
    en: "You're viewing {name}'s office · What you do here happens on {name}",
    ja: '{name}のオフィスを見ています · ここでしたことは{name}で行われます',
    zh: '正在查看 {name} 的办公室 · 在这里的操作会在 {name} 上执行',
  },
  'v3desk.pc.title': { ko: '{name} · AI Office', en: '{name} · AI Office', ja: '{name} · AI Office', zh: '{name} · AI Office' },

  // ── 도움말 서랍 (시안 dlg-system · help) ──
  'v3desk.help.practice': { ko: '연습해 보기 · AI 사용량 없음', en: 'Practice · no AI usage', ja: '練習する · AI 使用量なし', zh: '练习一下 · 不消耗 AI 用量' },
  'v3desk.help.start': { ko: '시작', en: 'Start', ja: '開始', zh: '开始' },
  'v3desk.help.tried': { ko: '해 봤어요', en: 'Tried', ja: '試しました', zh: '试过了' },
  'v3desk.help.tour': { ko: '화면 둘러보기', en: 'Tour the screens', ja: '画面を見て回る', zh: '浏览界面' },
  'v3desk.help.tourSub': { ko: '{n}곳', en: '{n} screens', ja: '{n}か所', zh: '{n} 处' },
  'v3desk.help.hintsSub': { ko: '꺼 둔 힌트를 다시 켜요', en: 'Turns hidden tips back on', ja: 'オフにしたヒントをもう一度オンにします', zh: '重新打开已关闭的提示' },
  'v3desk.help.onboardingSub': { ko: '처음 안내를 처음부터 다시 봐요', en: 'Go through the welcome guide again', ja: '最初の案内をはじめからもう一度見ます', zh: '从头再看一遍初次引导' },
  'v3desk.help.support': { ko: '의견·후원', en: 'Feedback & support', ja: 'ご意見・支援', zh: '反馈与赞助' },
  'v3desk.help.feedbackSub': { ko: '불편한 점이나 바라는 점을 알려 주세요', en: "Tell us what's not working or what you'd like", ja: '不便な点やご要望を教えてください', zh: '告诉我们不便之处或你的期望' },
  'v3desk.help.donateSub': { ko: '후원 페이지가 브라우저로 열려요', en: 'Opens the support page in your browser', ja: '支援ページがブラウザで開きます', zh: '在浏览器中打开赞助页面' },

  // ── 데모데이 열기 확인 창 (시안 dlg-system · demoday-open) ──
  'v3demo.open.title': { ko: '지금 데모데이를 열까요?', en: 'Hold Demo Day now?', ja: '今デモデーを開きますか?', zh: '现在举办演示日吗?' },
  'v3demo.open.desc': {
    ko: '발표할 결과물 {n}개 · 직원 {m}명이 차례로 발표해요 · 약 {min}분',
    en: '{n} results to present · {m} staff take turns · about {min} min',
    ja: '発表する成果物 {n}個 · スタッフ {m}人が順番に発表します · 約{min}分',
    zh: '要展示的成果 {n} 个 · {m} 名员工轮流汇报 · 约 {min} 分钟',
  },
  'v3demo.open.loading': { ko: '발표할 결과물을 세는 중이에요', en: 'Counting results to present', ja: '発表する成果物を数えています', zh: '正在统计要展示的成果' },
  'v3demo.open.fail': { ko: '데모데이 정보를 불러오지 못했어요', en: "Couldn't load Demo Day info", ja: 'デモデーの情報を読み込めませんでした', zh: '无法载入演示日信息' },
  'v3demo.open.order': { ko: '발표 순서', en: 'Order', ja: '発表の順番', zh: '汇报顺序' },
  'v3demo.open.titleMore': { ko: '{title} 외 {n}개', en: '{title} and {n} more', ja: '{title} ほか{n}個', zh: '{title} 等另外 {n} 个' },
  'v3demo.open.restPeople': { ko: '외 {n}명', en: '{n} more', ja: 'ほか{n}人', zh: '另外 {n} 人' },
  'v3demo.open.aiShort': { ko: 'AI가 발표 글을 써요', en: 'AI writes the talks', ja: 'AI が発表文を書きます', zh: 'AI 撰写汇报内容' },
  'v3demo.open.noAiShort': { ko: '정해진 문장으로 발표해요', en: 'Talks use set sentences', ja: '決まった文章で発表します', zh: '用固定语句汇报' },
  'v3demo.open.ai': {
    ko: '직원이 자기 말투로 짧게 발표해요. 발표마다 AI 사용량이 조금 들어요. 설정 › 사무실 › 데모데이에서 끌 수 있어요.',
    en: 'Staff give short talks in their own voice. Each talk uses a little AI. You can turn this off in Settings › Office › Demo Day.',
    ja: 'スタッフが自分の口調で短く発表します。発表ごとに AI 使用量が少しかかります。設定 › オフィス › デモデーでオフにできます。',
    zh: '员工用自己的语气简短汇报，每次汇报会消耗少量 AI 用量。可在 设置 › 办公室 › 演示日 中关闭。',
  },
  'v3demo.open.noAi': {
    ko: '정해진 문장으로 발표해서 AI 사용량이 들지 않아요. 설정 › 사무실 › 데모데이에서 AI 발표를 켤 수 있어요.',
    en: 'Talks use set sentences, so no AI is used. You can turn on AI talks in Settings › Office › Demo Day.',
    ja: '決まった文章で発表するため AI 使用量はかかりません。設定 › オフィス › デモデーで AI 発表をオンにできます。',
    zh: '使用固定语句汇报，不消耗 AI 用量。可在 设置 › 办公室 › 演示日 中开启 AI 汇报。',
  },
  'v3demo.open.since': { ko: '{date} 뒤로 끝낸 결과물이에요', en: 'Results finished after {date}', ja: '{date}以降に終えた成果物です', zh: '{date} 之后完成的成果' },
  'v3demo.open.go': { ko: '데모데이 열기', en: 'Hold Demo Day', ja: 'デモデーを開く', zh: '举办演示日' },
  'v3demo.open.startFail': { ko: '데모데이를 열지 못했어요', en: "Couldn't start Demo Day", ja: 'デモデーを開けませんでした', zh: '无法举办演示日' },
  'v3demo.open.startFailDesc': { ko: '잠시 뒤 다시 열어 보세요. 계속되면 앱을 다시 켜 주세요', en: 'Please try again in a moment. If it keeps failing, restart the app', ja: 'しばらくしてからもう一度開いてください。続く場合はアプリを再起動してください', zh: '请稍后再试。如果仍然失败，请重启应用' },

  // ── 데모데이 빈 상태 창 (시안 dlg-system · demoday-empty) ──
  'v3demo.empty.title': { ko: '데모데이 열기', en: 'Hold Demo Day', ja: 'デモデーを開く', zh: '举办演示日' },
  'v3demo.empty.head': { ko: '발표할 새 결과물이 없어요', en: 'No new results to present', ja: '発表する新しい成果物がありません', zh: '没有新的成果可展示' },
  'v3demo.empty.desc': {
    ko: '지난 데모데이 뒤로 새로 끝난 결과물이 없어요. 일이 끝나면 다시 열어 보세요.',
    en: 'Nothing new has been finished since the last Demo Day. Try again when work is done.',
    ja: '前回のデモデー以降、新しく終わった成果物がありません。仕事が終わったらもう一度開いてください。',
    zh: '自上次演示日以来没有新完成的成果。工作完成后再来举办吧。',
  },
  'v3demo.empty.go': { ko: '보고·결과물 보기', en: 'See reports & results', ja: '報告・成果物を見る', zh: '查看报告与成果' },

  // ── 데모데이 진행 중 띠 ──
  'v3demo.band.live': { ko: '🎤 데모데이 진행 중', en: '🎤 Demo Day in progress', ja: '🎤 デモデー進行中', zh: '🎤 演示日进行中' },
  'v3demo.band.turn': { ko: '{index}/{total}번째 발표', en: 'Talk {index}/{total}', ja: '{index}/{total}番目の発表', zh: '第 {index}/{total} 个汇报' },
  'v3demo.band.go': { ko: '발표장 가기', en: 'Go to the stage', ja: '発表会場へ', zh: '前往会场' },

  // ── 장면 녹화 작은 판 (시안 dlg-system · scene-export) ──
  'v3demo.rec.label': { ko: '사무실 장면 녹화', en: 'Office scene recording', ja: 'オフィスの場面の録画', zh: '办公室画面录制' },
  'v3demo.rec.recording': { ko: '녹화 중', en: 'Recording', ja: '録画中', zh: '录制中' },
  'v3demo.rec.max': { ko: '최대 {max}', en: 'max {max}', ja: '最大 {max}', zh: '最长 {max}' },
  'v3demo.rec.redact': { ko: '말풍선 글 가림', en: 'Bubble text hidden', ja: '吹き出しの文字を隠す', zh: '已隐藏气泡文字' },
  'v3demo.rec.where': { ko: '저장 위치: {folder}', en: 'Save to: {folder}', ja: '保存先: {folder}', zh: '保存位置: {folder}' },
  'v3demo.rec.afterStop': { ko: '멈추면 움직이는 그림(GIF)으로 만들어요', en: 'Stopping turns it into an animated GIF', ja: '止めると動く画像(GIF)にします', zh: '停止后会生成动图(GIF)' },
  'v3demo.rec.cancel': { ko: '그만두기', en: 'Discard', ja: 'やめる', zh: '放弃' },
  'v3demo.rec.stopSave': { ko: '멈추고 저장', en: 'Stop and save', ja: '止めて保存', zh: '停止并保存' },

  // ── 피드백 창 (시안 dlg-system · feedback) ──
  'v3demo.fb.desc': {
    ko: '최근 오류 기록 {n}건이 있어요. 함께 보내면 원인을 더 빨리 찾을 수 있어요.',
    en: 'There are {n} recent error records. Sending them helps us find the cause faster.',
    ja: '最近のエラー記録が {n}件あります。一緒に送ると原因を早く見つけられます。',
    zh: '最近有 {n} 条错误记录。一起发送能更快找到原因。',
  },
  'v3demo.fb.include': { ko: '오류 기록 함께 보내기 · {n}건', en: 'Send error records too · {n}', ja: 'エラー記録も送る · {n}件', zh: '一起发送错误记录 · {n} 条' },
  'v3demo.fb.includeHint': {
    ko: '오류 글과 시각, 앱 버전·OS만 보내요. 비밀번호·키 같은 값은 가려서 보내요.',
    en: 'Only the error text and time, app version, and OS are sent. Values like passwords and keys are masked.',
    ja: 'エラーの文と時刻、アプリのバージョン・OS だけを送ります。パスワードやキーなどは隠して送ります。',
    zh: '只发送错误内容与时间、应用版本和系统。密码、密钥等会被遮盖。',
  },
  'v3demo.fb.err': { ko: '오류', en: 'Error', ja: 'エラー', zh: '错误' },
  'v3demo.fb.more': { ko: '외 {n}건', en: '{n} more', ja: 'ほか{n}件', zh: '另外 {n} 条' },
  'v3demo.fb.hint': {
    ko: '‘피드백 쓰러 가기’를 누르면 인터넷 창에서 피드백 쓰는 곳이 열려요.',
    en: "Tapping 'Write feedback' opens the feedback page in your browser.",
    ja: '「フィードバックを書く」を押すと、ブラウザでフィードバックを書くページが開きます。',
    zh: '点击“去写反馈”会在浏览器中打开反馈页面。',
  },
} satisfies Record<string, { ko: string; en: string; ja: string; zh: string }>
