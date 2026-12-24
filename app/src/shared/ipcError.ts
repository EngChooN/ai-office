const stripWrap = (text: string) => text.replace(/^Error invoking remote method '[^']*': /, '').replace(/^(?:[A-Z]\w*)?Error: /, '')

/** 화면에 보일 오류 문구: Electron IPC 포장("Error invoking remote method '…': ")과 오류 이름 접두어("InvalidArgsError: ")를 지운다 */
export function ipcErrorText(e: unknown, fallback = ''): string {
  if (!(e instanceof Error)) return fallback
  return stripWrap(e.message) || fallback
}

// 프로그램 원문 표시: 오류 이름·코드·경로·스택처럼 사람이 쓴 문장에는 없는 것
const TECH_MARK = /\b\w*Error\b|\bE[A-Z]{3,}\b|\b[A-Z]{2,}_[A-Z_]+\b|errno|spawn|https?:\/\/|\/Users\/|[A-Za-z]:\\|\n\s+at |\(reading '|\bundefined\b|status code/
// 한글·가나·한자 — 앱이 직접 만든 문장은 한·중·일 글자로 쓰여 있다 (프로그램 원문은 영어)
const CJK = /[぀-ヿ㐀-鿿가-힯]/

/** 앱이 직접 만든 사람 말인가 (메인이 한·중·일 문장으로 던진 이유) — 아니면 프로그램 원문으로 보고 쉬운 말 뒤 [자세히]에 접는다 */
export const isPlainSentence = (text: string): boolean => CJK.test(text) && !TECH_MARK.test(text)

/**
 * 오류를 화면용 두 갈래로: text = 먼저 보일 쉬운 문장, raw = [자세히]에 접을 원문(앱 문장이면 빈 글)
 * known = main이 번역해 보내는 앱 문장들 — 영어 화면에서는 한·중·일 글자로 가릴 수 없어 이 목록과 같으면 그대로 보인다
 */
export function friendlyError(e: unknown, fallback: string, known: readonly string[] = []): { text: string; raw: string } {
  const msg = e instanceof Error ? ipcErrorText(e) : typeof e === 'string' ? stripWrap(e) : ''
  if (!msg.trim()) return { text: fallback, raw: '' }
  return isPlainSentence(msg) || known.includes(msg) ? { text: msg, raw: '' } : { text: fallback, raw: msg }
}

/** 칸이 없는 알림용: 쉬운 문장만 돌려주고 원문은 기록(console)에만 남긴다 */
export function friendlyToastText(e: unknown, fallback: string, where = ''): string {
  const { text, raw } = friendlyError(e, fallback)
  if (raw) console.warn(`[${where || 'error'}]`, raw)
  return text
}
