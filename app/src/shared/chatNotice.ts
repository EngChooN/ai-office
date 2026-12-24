/**
 * 예전 버전이 전체 방에 대표 이름으로 올리던 앱 안내(사용량 · 한도 보류/재개 · 자동결재/완전 자율 켜짐·마침).
 * 지금은 앱 알림과 안내 기록(officeNotice.ts)으로만 보낸다. 쌓인 글은 지우지 않고 대화를 읽을 때만 거른다 (db.ts).
 * 대표가 직접 쓴 옛 글이 숨지 않게 첫머리가 아니라 앱이 만든 문구 전체와 견준다 — 조금이라도 다르면 보인다.
 * 문구는 git에 남은 판본 전부(옛 문구와 4개 언어)
 */

/** 첫 글자 — 글마다 전체 모양을 견주기 전에 SQL에서 먼저 거른다 */
export const OLD_NOTICE_MARKS = ['📊', '⏳', '▶', '🤖'] as const

/** fmtDate가 만든 월·일·시·분: '10. 24. 오후 10:30' · '10/24, 10:30 PM' · '10/24 22:30' */
const D = '[\\d.,/: \\u00a0\\u202f]'
const WHEN = `${D}*\\d${D}*(?:(?:오전|오후|AM|PM|午前|午後|上午|下午)${D}*)?`
const PCT = '(?:80|100)%'
const N = '\\d+'

const WINDOW = {
  ko: '(?:(?:최근 )?(?:5시간|7일|30일)(?: · (?:Opus|Sonnet)| \\(추가 사용 포함\\))?|추가 사용)',
  en: '(?:(?:[Ll]ast )?(?:5 hours|7 days|30 days)(?: · (?:Opus|Sonnet)| \\(incl\\. extra usage\\))?|Extra usage)',
  ja: '(?:(?:直近)?(?:5時間|7日|30日)(?: · (?:Opus|Sonnet)|（追加利用を含む）)?|追加利用)',
  zh: '(?:(?:最近 )?(?:5 小时|7 天|30 天)(?: · (?:Opus|Sonnet)|（含额外用量）)?|额外用量)',
}
const RESET = `(?: · ${WHEN}에 초기화| · resets ${WHEN}| · ${WHEN}にリセット| · ${WHEN} 重置)`
const ENGINE = '(?:Claude|Codex|GPT\\(Codex\\)) · '
/** '플랜 사용률 5시간 80%' — 처음 문구 */
const OLD_USAGE = `(?:플랜 사용률 ${WINDOW.ko}|[Pp]lan usage ${WINDOW.en}|プラン使用率 ${WINDOW.ja}|套餐使用率 ${WINDOW.zh}) ${PCT}`
/** '사용량 80% (최근 5시간)' — 그 뒤 문구 */
const USAGE = `(?:(?:AI 요금제 )?사용량 ${PCT} \\(${WINDOW.ko}\\)|(?:AI plan usage|Usage) ${PCT} \\(${WINDOW.en}\\)|(?:AIプランの)?使用量 ${PCT}（${WINDOW.ja}）|(?:AI 套餐)?用量 ${PCT}（${WINDOW.zh}）)`

const PARTS = '(?:\\([^()\\n]{1,80}\\))?'
const SUMMARY = [
  `대신 승인 ${N}건${PARTS} · 기다리는 것 ${N}건 · 대신 답한 질문 ${N}건`,
  `자동결재 ${N}건${PARTS}, 기다리는 것 ${N}건, 대신 답한 질문 ${N}건`,
  `${N} approved for you${PARTS} · ${N} waiting · ${N} questions? answered for you`,
  `${N} auto-approved${PARTS}, ${N} waiting, ${N} questions? answered for you`,
  `代理承認 ${N}件${PARTS} · 待機中 ${N}件 · 代理回答 ${N}件`,
  `自動承認 ${N}件${PARTS}、待機中 ${N}件、代理回答 ${N}件`,
  `代为批准 ${N} 项${PARTS} · 等待中 ${N} 项 · 代为回答 ${N} 个问题`,
  `自动审批 ${N} 件${PARTS}，等待中 ${N} 件，代为回答 ${N} 个问题`,
].join('|')
const DONE = '(?:자동결재를 마쳤어요|완전 자율을 마쳤어요|Auto-approve finished|Full autonomy finished|自動承認が終わりました|完全自律が終わりました|自动审批已结束|完全自主已结束)'

const SHAPES = [
  // 사용량
  `📊 (?:Claude ?|${ENGINE})?${OLD_USAGE}${RESET}?`,
  `📊 ${ENGINE}${USAGE}${RESET}?`,
  // 한도 보류
  `⏳ (?:플랜 사용률|AI 요금제 사용량)이 ${N}%라 예약 업무와 기획 자동 진행을 ${WHEN}까지 보류해요\\. 회복되면 자동으로 이어 가요\\. 급하면 상황판의 \\[바로 시작\\]을 누르세요\\.`,
  `⏳ AI 사용량이 ${N}%라 예약한 일과 기획 자동 진행을 ${WHEN}까지 미뤄요\\. 한도가 풀리면 저절로 이어서 해요\\. 급하면 \\[바로 시작\\]을 눌러 주세요\\.`,
  `⏳ (?:Plan|AI plan|AI) usage is at ${N}%, so scheduled work and automatic plan steps [^\\n]{1,20} until ${WHEN}\\. They [^\\n]{1,80}\\. If it is urgent, press \\[Start now\\](?: on the status board)?\\.`,
  `⏳ (?:プラン使用率|AIプランの?使用量|AIの使用量)が${N}%のため、[^\\n]{1,40}自動進行を${WHEN}まで[^\\n]{1,60}急ぐ場合は(?:状況ボードの)?\\[今すぐ開始\\]を押してください。`,
  `⏳ (?:(?:AI )?套餐使用率|AI 套餐用量|AI 用量)已达 ${N}%，[^\\n]{1,40}自动推进将[^\\n]{1,10}到 ${WHEN}。额度恢复后会自动继续。若很紧急，请点击(?:状态看板的)?“立即开始”。`,
  // 재개
  `▶️ (?:AI 요금제|플랜) 한도가 풀려 보류했던 일 ${N}건을 시작했어요\\.`,
  `▶️ The (?:AI )?plan limit recovered — started ${N} held item(?:\\(s\\)|s)?\\.`,
  `▶️ (?:AI)?プラン上限が回復したため、保留していた${N}件を開始しました。`,
  `▶️ (?:AI )?套餐额度已恢复，已开始 ${N} 项暂缓的任务。`,
  // 켜짐
  `🤖 자동결재를 시작해요(?: \\([^()\\n]{1,60}\\))?\\. 위험 명령·푸시·외부 전송은 기다렸다가 결재함에 남겨요\\.`,
  '🤖 완전 자율 단계예요 — 모든 직원이 묻지 않고 끝까지 진행하고, 위험 작업은 건너뛰고 보고에 남겨요\\.',
  '🤖 완전 자율이 켜졌어요 — 직원별 승인 설정과 상관없이 위험한 작업까지 모두 승인하고 끝까지 진행해요\\.',
  '🤖 Fully autonomous — every employee carries on to the end without asking; risky actions are skipped and listed in the reports\\.',
  '🤖 Full autonomy is on — every approval is granted, risky actions included, and staff carry on to the end\\.',
  '🤖 完全自律モードです — すべての(?:社員|スタッフ)が質問せず最後まで進め、危険な作業はスキップして報告に残します。',
  '🤖 完全自律がオンになりました — スタッフごとの設定に関係なく、危険な作業も含めすべて承認して最後まで進めます。',
  '🤖 完全自主模式 — 所有员工都不提问、推进到完成；危险操作会跳过并写进汇报。',
  '🤖 完全自主已开启 — 无论员工的审批设置如何，包括危险操作在内全部批准并推进到完成。',
  // 마침: 뒤에 '· 직원: 대신 답한 질문' 줄이 붙기도 한다
  `🤖 ${DONE} — (?:${SUMMARY})(?:\\n· [\\s\\S]*)?`,
]
/** 앱 안내는 1,200자를 넘지 않았다 — 긴 글은 견주지 않는다 */
const NOTICE_TEXT_MAX = 1200
const OLD_NOTICE = new RegExp(`^(?:${SHAPES.join('|')})$`, 'u')

/** 예전 버전이 대화방에 올린 앱 안내 문구 그대로인가 */
export const isOldNotice = (text: string) => text.length <= NOTICE_TEXT_MAX && OLD_NOTICE.test(text)
