// Codex가 꺼졌을 때 화면에 보일 쉬운 문구 — 종료 번호만 보이던 것을 원인별 한 줄로 (이슈 #23·#24)
import { classifyFault, faultInfoOf, type FaultInfo, type FaultInput } from './faultTriage.ts'
import { t, type TVars } from './i18n/index.ts'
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

/** 종료 입력을 원인별 쉬운 문구 키와 채울 값으로 바꾼다 */
export function codexExitText(input: FaultInput, lang?: Lang): string {
  const r = classifyFault(input)
  const code = input.exitCode ?? input.signal ?? '?'
  const vars: TVars = { code: String(code), time: r.params.retryAt ?? '', last: lastLine(input.stderrTail) }
  let key: TKey
  if (r.kind === 'B') key = r.params.retryAt ? 'fault.exit.limitAt' : 'fault.exit.limit'
  else if (r.kind === 'A') key = 'fault.exit.login'
  else if (r.kind === 'C') key = 'fault.exit.network'
  else if (r.kind === 'F') key = 'fault.exit.missing'
  else if (r.kind === 'D') key = isWinKilled(input.exitCode) ? 'fault.exit.winKilled' : 'fault.exit.killed'
  else if (r.kind === 'E') key = 'fault.exit.loop'
  else key = vars.last ? 'fault.exit.unknownLast' : 'fault.exit.unknown'
  return t(key, vars, lang)
}

/** 종료 오류: 쉬운 문구 + 분류 정보 (종료 번호는 문구 끝에 남겨 문의 때 쓴다) */
export function codexExitError(input: FaultInput): { message: string; fault: FaultInfo } {
  return { message: codexExitText(input), fault: faultInfoOf(input) }
}
