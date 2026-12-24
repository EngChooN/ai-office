import type { BudgetPeriod } from './types'

export const BUDGET_PERIODS: BudgetPeriod[] = ['day', 'week', 'month']
export const BUDGET_WARN_RATIOS = [0.8, 1]
/** 주의 시작 요일 (0 = 일요일, 1 = 월요일) — [미확정] 대표 결정 전 임시값 */
export const WEEK_STARTS_ON = 1

/** 달력 기준 기간의 시작 시각 */
export function periodStart(period: BudgetPeriod, d: Date) {
  if (period === 'month') return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  if (period === 'week') x.setDate(x.getDate() - ((x.getDay() - WEEK_STARTS_ON + 7) % 7))
  return x.getTime()
}

/**
 * 예산에 세는 토큰 — [미확정] 대표 결정 전 임시로 입력+출력 합산.
 * tokensIn에는 캐시 읽기·쓰기 토큰이 이미 섞여 있다 (hired.ts·transcript.ts 기록 방식). 정의가 바뀌면 여기만 고친다.
 */
export function budgetTokens(u: { tokensIn: number; tokensOut: number }) {
  return u.tokensIn + u.tokensOut
}

/** "5M", "340K", "1,000,000" → 토큰 수. 빈 값은 0(제한 없음), 못 읽으면 null */
export function parseTokens(text: string) {
  if (!text.trim()) return 0
  const m = text.replace(/[,\s]/g, '').match(/^(\d+(?:\.\d+)?)([kKmM]?)$/)
  if (!m) return null
  const unit = { k: 1_000, m: 1_000_000 }[m[2].toLowerCase()] ?? 1
  return Math.round(Number(m[1]) * unit)
}

/**
 * 알림 범위 키: 기간·기간 시작·단위·한도. 한도를 바꾸면 키가 달라져 같은 기간에도 다시 알린다.
 * 예) "day:1792508400000:tok:5000000", "month:1790866800000:usd:50"
 */
export function budgetAlertScope(period: BudgetPeriod, start: number, unit: 'tok' | 'usd', limit: number) {
  return `${period}:${start}:${unit}:${limit}`
}

/**
 * 아직 안 알린 문턱 중 넘은 것이 있으면 가장 높은 문턱 하나만 알린다.
 * keys = 이번에 알린 것으로 표시할 키 (넘은 문턱 전부 — 80%와 100%를 한 번에 넘으면 100%만 알리고 80%도 표시)
 */
export function nextBudgetAlert(scope: string, usedRatio: number, warned: ReadonlySet<string>) {
  const crossed = BUDGET_WARN_RATIOS.filter((r) => usedRatio >= r)
  const fresh = crossed.filter((r) => !warned.has(`${scope}:${r}`))
  if (fresh.length === 0) return null
  return { ratio: Math.max(...fresh), keys: crossed.map((r) => `${scope}:${r}`) }
}

/**
 * 요금제 사용량 알림 키: "plan:<창 이름>:<초기화 시각>:<문턱>" (창 이름에 'codex:'가 붙기도 한다).
 * 초기화 시각을 모르고 알렸으면 시각 자리에 "?<알린 시각>" — 나중에 진짜 시각이 오면 linkPlanReset이 바꿔 적는다
 */
const PLAN_KEY = /^plan:(.+):(\??)(\d+):([\d.]+)$/
const DAY_MS = 86_400_000
/** 창 하나의 길이. 이름에 분이 적힌 창('300m')은 그대로, 모르는 창(추가 사용 등)은 한 달로 넉넉히 */
const planWindowMs = (window: string) => {
  const type = window.replace(/^codex:/, '')
  if (type === 'five_hour') return 5 * 3_600_000
  if (type.startsWith('seven_day')) return 7 * DAY_MS
  const minutes = /^(\d+)m$/.exec(type)
  return minutes ? Number(minutes[1]) * 60_000 : 31 * DAY_MS
}
const isSameDay = (at: number, now: Date) => periodStart('day', new Date(at)) === periodStart('day', now)
/** 같은 기간인데 초기화 시각이 조금씩 다르게 와도 한 기간으로 본다 (가장 짧은 창이 5시간) */
const PLAN_RESET_SLACK_MS = 3_600_000

/** 요금제 사용량 알림의 범위 키. 이번 기간에 이미 알린 키가 있으면 그 키를 이어 쓴다.
 *  초기화 시각을 모르면 아직 안 끝난 기간의 키, 없으면 하루를 한 기간으로 */
export function planAlertScope(window: string, resetsAt: number | null, warned: Iterable<string>, now: Date) {
  // 뒤에 알린 것부터 — 시각을 모르는 기록이 여럿이면 마지막 것이 넘은 문턱을 모두 갖고 있다
  for (const key of [...warned].reverse()) {
    const m = PLAN_KEY.exec(key)
    if (!m || m[1] !== window) continue
    const at = Number(m[3])
    const isSame = resetsAt === null ? (m[2] ? isSameDay(at, now) : at > now.getTime()) : !m[2] && Math.abs(at - resetsAt) <= PLAN_RESET_SLACK_MS
    if (isSame) return `plan:${window}:${m[2]}${m[3]}`
  }
  return `plan:${window}:${resetsAt ?? `?${now.getTime()}`}`
}

/**
 * 뒤늦게 온 진짜 초기화 시각에, 시각을 모른 채 알린 키를 잇는다 — 같은 기간에 두 번 알리지 않게.
 * 알린 때가 그 시각에 끝나는 기간 안이면 진짜 시각의 키로 바꾸고, 앞 기간에 알린 것이면 버린다 (새 기간에는 다시 알린다)
 */
export function linkPlanReset(window: string, resetsAt: number, warned: Iterable<string>): string[] {
  const linked = [...warned].flatMap((key) => {
    const m = PLAN_KEY.exec(key)
    if (!m || !m[2] || m[1] !== window) return [key]
    return Number(m[3]) >= resetsAt - planWindowMs(window) ? [`plan:${window}:${resetsAt}:${m[4]}`] : []
  })
  return [...new Set(linked)]
}

/** 시각을 모르는 키에는 이번에 알린 때를 적는다 — 아침에 80%, 오후에 100%를 알렸으면 오후 것이 오후 기간에 이어지게 */
export const stampPlanKey = (key: string, now: Date) => key.replace(PLAN_KEY, (all, window: string, unknown: string, _at: string, ratio: string) => (unknown ? `plan:${window}:?${now.getTime()}:${ratio}` : all))

/** 지난 기간의 알림 키는 버린다 (저장해 둔 키가 끝없이 늘지 않게) */
export function pruneAlertKeys(keys: Iterable<string>, now: Date) {
  return [...keys].filter((key) => {
    const plan = PLAN_KEY.exec(key)
    if (plan) {
      const at = Number(plan[3])
      // 초기화 시각을 모르는 키는 진짜 시각이 올 수 있는 동안(창 길이) 남긴다
      return plan[2] ? isSameDay(at, now) || at + planWindowMs(plan[1]) > now.getTime() : at + PLAN_RESET_SLACK_MS > now.getTime()
    }
    const [period, start] = key.split(':')
    return BUDGET_PERIODS.includes(period as BudgetPeriod) && Number(start) === periodStart(period as BudgetPeriod, now)
  })
}
