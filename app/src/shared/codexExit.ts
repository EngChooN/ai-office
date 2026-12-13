// Codex가 꺼졌을 때 화면에 보일 쉬운 문구 — 종료 번호만 보이던 것을 원인별 한 줄로 (이슈 #23·#24)
import { classifyFault, faultInfoOf, type FaultInfo, type FaultInput } from './faultTriage.ts'
import { INTL_LOCALE, getLang, t, type TVars } from './i18n/index.ts'
import type { Lang } from './i18n/index.ts'
import type { TKey } from './i18n/dict/index.ts'

/** 윈도우가 프로그램을 강제로 끈 종료 번호 (맥·리눅스 신호와 구분해 안내한다) */
const WIN_KILLED = new Set([1073807364, 3221225786, 1073807366])
const isWinKilled = (code: number | null | undefined) => code != null && (WIN_KILLED.has(code) || WIN_KILLED.has(code >>> 0))

/** 마지막 기록 한 줄 (알 수 없는 종료 때 원인 단서) — 가장 뒤의 비어 있지 않은 줄 */
function lastLine(tail: string | undefined): string {
  const lines = (tail ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return (lines[lines.length - 1] ?? '').slice(0, 160)
}

/** 한도 알림의 풀리는 시각(초)을 앱 언어 시각으로 — 오늘이면 시각만, 다른 날이면 날짜도 붙인다 */
export function resetAtText(resetsAt: number | undefined, lang: Lang = getLang(), now = Date.now()): string {
  if (!resetsAt) return ''
  const d = new Date(resetsAt * 1000)
  const sameDay = d.toDateString() === new Date(now).toDateString()
  // ko-KR의 오전/오후는 ICU 버전에 따라 AM/PM으로 나올 수 있어 직접 쓴다 (limitReason.ts와 같은 까닭)
  if (lang === 'ko') {
    const h = d.getHours()
    const date = sameDay ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 `
    return `${date}${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], { ...(sameDay ? {} : { month: 'short', day: 'numeric' }), hour: 'numeric', minute: '2-digit' }).format(d)
}

/** 마지막 한도 알림 → 종료 입력에 붙일 값. 막히지 않았으면 빈 값 (사용 중 알림은 꺼짐 원인이 아니다) */
export function limitInputOf(info: { status: string; resetsAt?: number } | null | undefined, now = Date.now()): Pick<FaultInput, 'limitReached' | 'limitResetsAt'> {
  if (info?.status !== 'rejected') return {}
  // 풀리는 시각이 이미 지났으면 옛 알림이다
  if (info.resetsAt && info.resetsAt * 1000 < now) return {}
  return { limitReached: true, limitResetsAt: info.resetsAt }
}

/** 종료 입력을 원인별 쉬운 문구 키와 채울 값으로 바꾼다 */
export function codexExitText(input: FaultInput, lang?: Lang): string {
  const r = classifyFault(input)
  const code = input.exitCode ?? input.signal ?? '?'
  const time = r.params.retryAt || resetAtText(input.limitResetsAt, lang)
  const vars: TVars = { code: String(code), time, last: lastLine(input.stderrTail) }
  let key: TKey
  if (r.kind === 'B') key = time ? 'fault.exit.limitAt' : 'fault.exit.limit'
  else if (r.kind === 'A') key = 'fault.exit.login'
  else if (r.kind === 'C') key = 'fault.exit.network'
  else if (r.kind === 'F') key = 'fault.exit.missing'
  else if (r.kind === 'D') key = isWinKilled(input.exitCode) ? 'fault.exit.winKilled' : input.signal ? 'fault.exit.signal' : 'fault.exit.killed'
  else if (r.kind === 'E') key = 'fault.exit.loop'
  else key = vars.last ? 'fault.exit.unknownLast' : 'fault.exit.unknown'
  return t(key, vars, lang)
}

/** 종료 오류: 쉬운 문구 + 분류 정보 (종료 번호는 문구 끝에 남겨 문의 때 쓴다) */
export function codexExitError(input: FaultInput): { message: string; fault: FaultInfo } {
  return { message: codexExitText(input), fault: faultInfoOf(input) }
}
