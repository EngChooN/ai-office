// AI 사용 한도에 걸려 멈춘 까닭(영어 원문)을 앱 언어 한 줄로 바꾼다 — '이 방의 업무' 칸 기획 멈춤 안내
// 원문 예: "You've hit your session limit · resets 4:40am (Asia/Seoul)" · "You've hit your weekly limit · resets Dec 8, 4am (Asia/Seoul)"
import { getLang, INTL_LOCALE, t, type Lang } from './i18n/index.ts'

const LIMIT = /hit your (?:\w+ )?limit|usage limit reached/i
const RESET = /resets\s+(?:([A-Z][a-z]{2})\w*\s+(\d{1,2}),?\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** 한도 때문이 아니면 null — 그때는 원문을 그대로 보여 준다 */
export function limitReasonText(reason: string, lang: Lang = getLang()): string | null {
  if (!LIMIT.test(reason)) return null
  const when = resetWhen(reason, lang)
  return when ? t('talk.work.limitAt', { when }, lang) : t('talk.work.limit', undefined, lang)
}

/** 'resets 4:40am' → '오전 4:40' (날짜가 붙으면 '12월 8일 오전 4시'). 원문에 적힌 시각을 그대로 옮긴다 — 시간대는 바꾸지 않는다 */
function resetWhen(reason: string, lang: Lang): string | null {
  const m = RESET.exec(reason)
  if (!m) return null
  const [, mon, day, h, min, ampm] = m
  const month = mon ? MONTHS.indexOf(mon.toLowerCase()) : -1
  if (mon && month < 0) return null
  const hour = (Number(h) % 12) + (ampm.toLowerCase() === 'pm' ? 12 : 0)
  // Node/Electron에 포함된 ICU 버전에 따라 ko-KR의 dayPeriod가 `오전/오후` 대신
  // `AM/PM`으로 나올 수 있다. 화면 문구와 테스트가 실행 환경에 흔들리지 않게
  // 한국어는 원문에 있는 12시간제를 직접 옮긴다.
  if (lang === 'ko') {
    const date = mon ? `${month + 1}월 ${Number(day)}일 ` : ''
    const period = ampm.toLowerCase() === 'pm' ? '오후' : '오전'
    return `${date}${period} ${Number(h)}${min ? `:${min}` : '시'}`
  }
  const at = new Date(Date.UTC(2000, Math.max(month, 0), day ? Number(day) : 1, hour, min ? Number(min) : 0))
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    timeZone: 'UTC',
    ...(mon ? { month: 'short', day: 'numeric' } : {}),
    hour: 'numeric',
    ...(min ? { minute: '2-digit' } : {}),
  }).format(at)
}
