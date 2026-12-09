import type { Entry } from './index.ts'

/** 비개발자 UX 개선 D·C5 (12-09) — uxdAuto */
export default {
  // D7 자동결재 켜기 전 확인 창 (shared/autoConfirm planConfirmText)
  'uxd.auto.confirm.hoursTitle': { ko: '{n}시간 동안 알아서 결재할까요?', en: 'Auto-approve for the next {n}h?', ja: '{n}時間、おまかせで決裁しますか？', zh: '接下来 {n} 小时自动审批吗？' },
  'uxd.auto.confirm.hoursLabel': { ko: '{n}시간만 맡기기', en: 'Hand over for {n}h', ja: '{n}時間だけ任せる', zh: '只交给他们 {n} 小时' },
  'uxd.auto.confirm.todayTitle': { ko: '오늘 {time}까지 알아서 결재할까요?', en: 'Auto-approve until {time} today?', ja: '今日{time}まで、おまかせで決裁しますか？', zh: '今天到 {time} 为止自动审批吗？' },
  'uxd.auto.confirm.todayLabel': { ko: '{time}까지 맡기기', en: 'Hand over until {time}', ja: '{time}まで任せる', zh: '交给他们到 {time}' },
  'uxd.auto.confirm.dailyTitle': { ko: '매일 {start}–{end}에 알아서 결재할까요?', en: 'Auto-approve every day {start}–{end}?', ja: '毎日 {start}–{end} はおまかせで決裁しますか？', zh: '每天 {start}–{end} 自动审批吗？' },
  'uxd.auto.confirm.dailyLabel': { ko: '매일 이 시간에 맡기기', en: 'Hand over at these hours', ja: '毎日この時間に任せる', zh: '每天这个时段交给他们' },
  'uxd.auto.confirm.desc': { ko: '켜 둔 동안 결재를 대신 처리해요. 언제든 끌 수 있어요.', en: 'While it is on, approvals are handled for you. You can turn it off anytime.', ja: 'オンの間は決裁を代わりに処理します。いつでもオフにできます。', zh: '开启期间会替你处理审批，随时可以关闭。' },
  'uxd.auto.confirm.does1': { ko: '알아서: 파일 고치기·명령 실행 결재를 대신 승인해요', en: 'Handled: file edits and commands are approved for you', ja: 'おまかせ：ファイル修正・コマンド実行の決裁を代わりに承認します', zh: '自动：替你批准修改文件、运行命令的审批' },
  'uxd.auto.confirm.does2': { ko: '알아서: 직원이 물어보면 "알아서 판단해 진행"이라고 답해요', en: 'Handled: when staff ask, they are told to decide and keep going', ja: 'おまかせ：スタッフが質問したら「判断して進めて」と答えます', zh: '自动：员工提问时，会回答“自己判断继续做”' },
  'uxd.auto.confirm.doesnt': { ko: '안 해요: 지우기·코드 올리기·밖으로 보내기는 대표님을 기다려요', en: 'Not handled: deleting, uploading code and sending things out wait for you', ja: 'しないこと：削除・コードのアップロード・外部送信はあなたを待ちます', zh: '不处理：删除、上传代码、对外发送会等你来决定' },
  'uxd.auto.confirm.fullLabel': { ko: '완전 자율로 맡기기', en: 'Hand over fully', ja: '完全自律で任せる', zh: '完全交给他们' },
  'uxd.auto.confirm.fullDesc': { ko: '자동결재가 켜져 있는 동안 직원들이 묻지 않고 끝까지 일해요. 언제든 끌 수 있어요.', en: 'While auto-approve is on, staff work to the end without asking. You can turn it off anytime.', ja: '自動決裁がオンの間、スタッフは質問せず最後まで作業します。いつでもオフにできます。', zh: '自动审批开启期间，员工会不再询问、一直做到完成。随时可以关闭。' },
  'uxd.auto.confirm.fullDoes1': { ko: '알아서: 직원들이 묻지 않고 일을 끝까지 해요', en: 'Handled: staff finish the work without asking', ja: 'おまかせ：スタッフは質問せず最後まで作業します', zh: '自动：员工不再询问，把工作做完' },
  'uxd.auto.confirm.fullDoes2': { ko: '알아서: 기획안도 승인하고 다음 일로 넘어가요', en: 'Handled: plans are approved and the next task starts', ja: 'おまかせ：企画案も承認して次の仕事に進みます', zh: '自动：计划也会批准，并继续下一项工作' },
  'uxd.auto.confirm.fullDoesnt': { ko: '안 해요: 지우기·코드 올리기·밖으로 보내기는 건너뛰고 나중에 알려 드려요', en: 'Not handled: deleting, uploading code and sending things out are skipped and reported later', ja: 'しないこと：削除・コードのアップロード・外部送信はスキップして、あとでお知らせします', zh: '不处理：删除、上传代码、对外发送会跳过，之后告诉你' },
  // C5 설정 '간단히' — 모두 보기에만 있는 칸의 이름·한 줄 설명 줄 (settingsSections SIMPLE_HIDDEN_ROWS)
  'uxd.settings.hidden.quickDesc': { ko: '빠른 대화에서 파일을 고칠 때 물어볼지 정해요', en: 'Choose whether quick chat asks before editing files', ja: 'クイック会話でファイルを直すとき、確認するかを決めます', zh: '决定快速对话修改文件前是否先询问' },
  'uxd.settings.hidden.open': { ko: '모두 보기에서 열기', en: 'Open in Show all', ja: '「すべて表示」で開く', zh: '在“全部显示”中打开' },
} satisfies Record<string, Entry>
