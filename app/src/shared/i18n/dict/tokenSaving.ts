import type { Entry } from './index.ts'

// 토큰 절약: 급여 화면 '이번 주 토큰 아끼기 Top 3' · 설정 '토큰 절약 모드'
export default {
  'tokenSaver.title': { ko: '이번 주 사용량 아끼기 추천 3명', en: 'Top 3 to save usage this week', ja: '今週の使用量節約 おすすめ3人', zh: '本周用量节省推荐 3 人' },
  'tokenSaver.desc': {
    ko: '이번 주에 사용량이 많았던 직원 중 설정을 한 단계 낮추면 아낄 수 있는 사람이에요',
    en: 'Staff with high usage this week who could save by lowering one setting a step',
    ja: '今週使用量が多かったスタッフのうち、設定を一段階下げると節約できる人です',
    zh: '本周用量较多、把一项设置调低一档就能节省的员工',
  },
  'tokenSaver.tokens': { ko: '{n} 사용', en: '{n} used', ja: '{n} 使用', zh: '已用 {n}' },
  'tokenSaver.reason.fable': { ko: '가장 똑똑한(비싼) 등급이에요: Fable', en: 'Top (priciest) performance level: Fable', ja: '一番賢い（高い）性能レベルです: Fable', zh: '最聪明（最贵）的等级：Fable' },
  'tokenSaver.reason.opus': { ko: '아주 똑똑한(비싼) 등급이에요: Opus', en: 'High (pricey) performance level: Opus', ja: 'とても賢い（高い）性能レベルです: Opus', zh: '很聪明（较贵）的等级：Opus' },
  'tokenSaver.reason.effort': { ko: 'GPT 직원의 생각 깊이가 깊게 이상이에요', en: 'This GPT employee thinks at Deep or higher', ja: 'GPT スタッフの考える深さが「深く」以上です', zh: '这位 GPT 员工的思考深度在“深入”或以上' },
  'tokenSaver.reason.memoryFull': { ko: '대화 기억이 최대예요', en: 'Conversation memory is set to Max', ja: '会話の記憶が最大です', zh: '对话记忆设为最大' },
  'tokenSaver.reason.memoryLong': { ko: '대화 기억이 길게예요', en: 'Conversation memory is set to Long', ja: '会話の記憶が長めです', zh: '对话记忆设为长' },
  'tokenSaver.save': { ko: '아끼기', en: 'Save', ja: '節約する', zh: '节省' },
  'tokenSaver.hint.model': {
    ko: '성능 등급을 {to}(으)로 한 단계 낮춰요. 아주 어려운 일은 덜 꼼꼼할 수 있어요',
    en: 'Lowers the performance level one step to {to}. Very hard tasks may be handled less thoroughly',
    ja: '性能レベルを {to} に一段階下げます。とても難しい仕事は丁寧さが少し落ちることがあります',
    zh: '把性能等级降一档到 {to}。特别难的工作可能没那么细致',
  },
  'tokenSaver.hint.effort': {
    ko: '생각 깊이를 {to}(으)로 한 단계 낮춰요. 아주 어려운 일은 덜 꼼꼼할 수 있어요',
    en: 'Lowers thinking depth one step to {to}. Very hard tasks may be handled less thoroughly',
    ja: '考える深さを {to} に一段階下げます。とても難しい仕事は丁寧さが少し落ちることがあります',
    zh: '把思考深度降一档到 {to}。特别难的工作可能没那么细致',
  },
  'tokenSaver.hint.memory': {
    ko: '대화 기억을 보통으로 줄여요. 대화가 길어지면 더 일찍 새 대화로 넘겨요',
    en: 'Lowers conversation memory to Normal. Long conversations move to a new one sooner',
    ja: '会話の記憶を普通に減らします。会話が長くなると早めに新しい会話へ引き継ぎます',
    zh: '把对话记忆降到普通。对话变长时会更早转到新对话',
  },
  'tokenSaver.done': { ko: '바꿨어요', en: 'Changed', ja: '変更しました', zh: '已更改' },
  'tokenSaver.undo': { ko: '되돌리기', en: 'Undo', ja: '元に戻す', zh: '撤销' },
  'tokenSaver.failed': { ko: '바꾸지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.', en: 'Couldn\'t change it. Check your internet connection, then try again.', ja: '変更できませんでした。 インターネット接続を確認してから、もう一度お試しください。', zh: '没能更改。 请检查网络连接后再试。' },
  'settingsPage.tokenSaver.title': { ko: '사용량 아끼기 모드', en: 'Usage saver mode', ja: '使用量節約モード', zh: '用量节省模式' },
  'settingsPage.tokenSaver.desc': {
    ko: '새로 추가하는 직원을 {model} 등급과 짧은 대화 기억으로 시작해요. GPT 직원은 생각 깊이를 낮게, 대화 기억을 짧게 해요. 지금 있는 직원은 바뀌지 않아요',
    en: 'New hires start with the {model} level and short conversation memory. GPT staff get low thinking depth and short memory. Current staff are not changed',
    ja: '新しく雇うスタッフを {model} の性能レベルと短い会話の記憶で始めます。GPT スタッフは考える深さを低く、会話の記憶を短くします。今いるスタッフは変わりません',
    zh: '新雇用的员工默认用 {model} 等级和短对话记忆。GPT 员工把思考深度设低、对话记忆设短。现有员工不变',
  },
  'settingsPage.tokenSaver.toggle': { ko: '사용량 아끼기 모드 켜기', en: 'Turn on usage saver mode', ja: '使用量節約モードをオンにする', zh: '开启用量节省模式' },
} satisfies Record<string, Entry>
