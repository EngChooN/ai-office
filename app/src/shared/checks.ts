// 확인 과정 기록 — 직원이 도우미에게 결과 확인을 맡긴 때·찾은 문제 수·고쳤는지를 실제 신호로만 적는다 (3D 사무실·완료 알림·직원 실력이 같은 값을 쓴다).
// 확인을 맡긴 부탁인지는 부탁 글에 든 표시(CHECK_MARK)로 안다: 지침(staff.bigWorkGuide)이 도우미의 마지막 줄에 'CHECK_RESULT: 문제 수'를 적게 한다.
// 표시가 없거나 수를 못 읽으면 지어내지 않고 모른다(issues null)로 둔다. 테스트: scripts/checks.test.mts
import type { CheckRound, Staff, Task } from './types'
import { bashWrites } from './writtenFiles.ts'

export const CHECK_MARK = 'CHECK_RESULT'
/** 카드 하나에 남기는 확인 회차 수 */
export const CHECK_ROUNDS_MAX = 20
const RESULT_RE = /CHECK_RESULT\W*(\d{1,3})\b/g
const HELPER_TOOLS = new Set(['Agent', 'Task'])
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

const TEMP_PATH = /^['"]?(?:\/private)?\/(?:tmp|var\/folders)\//
/** 스크립트(python·node heredoc)가 파일을 쓰는 코드이거나, 대상 이름 없이 파일을 바꾸는 명령 */
const WRITE_CODE = /\.write(?:_text|_bytes|lines)?\(|\bwrite(?:File|FileSync|TextFile)\(|\bopen\([^)\n]*,\s*['"][wax]|\bgit\s+(?:apply|am|restore|checkout)\b|\bpatch\b\s/
const PRINT_CODE = /\b(?:sys\.|process\.)?std(?:out|err)\.write\(/g

/** 고친 것으로 칠 명령인가. 시험을 돌리거나 임시 파일만 쓴 명령은 고친 것이 아니다 */
export function isEditCommand(command: string): boolean {
  const { writes, targets } = bashWrites(command)
  if (!writes) return false
  return targets.some((p) => !TEMP_PATH.test(p)) || WRITE_CODE.test(command.replace(PRINT_CODE, ''))
}
const isEdit = (name: string, input: unknown): boolean => {
  if (EDIT_TOOLS.has(name)) return true
  const command = (input as { command?: unknown } | null)?.command
  return name === 'Bash' && typeof command === 'string' && isEditCommand(command)
}

/** 도우미 보고에서 찾은 문제 수 (마지막에 적은 것). 없으면 null */
export function issuesIn(text: string): number | null {
  const last = [...text.matchAll(RESULT_RE)].at(-1)
  return last ? Number(last[1]) : null
}

/** 한 턴의 확인 회차를 센다. 바뀌면 새 배열을 돌려주고, 그대로면 null */
export class CheckWatch {
  private list: CheckRound[] = []
  /** 지금 회차의 도우미가 실제로 돌기 시작했다 */
  private isSeen = false

  get rounds(): CheckRound[] {
    return this.list
  }
  private get open() {
    const last = this.list.at(-1)
    return last && last.endedAt === undefined ? last : null
  }
  private patch(p: Partial<CheckRound>) {
    this.list = [...this.list.slice(0, -1), { ...this.list[this.list.length - 1], ...p }]
    return this.list
  }

  /** 직원 본인이 도구를 불렀다 */
  tool(name: string, input: unknown, at: number): CheckRound[] | null {
    if (HELPER_TOOLS.has(name)) {
      const prompt = (input as { prompt?: unknown } | null)?.prompt
      if (typeof prompt !== 'string' || !prompt.includes(CHECK_MARK) || this.open) return null
      this.isSeen = false
      return (this.list = [...this.list, { startedAt: at }].slice(-CHECK_ROUNDS_MAX))
    }
    const last = this.list.at(-1)
    return last?.endedAt !== undefined && last.issues && !last.isFixed && isEdit(name, input) ? this.patch({ isFixed: true }) : null
  }

  /** 도우미가 마지막으로 한 말 */
  helperSaid(text: string, at: number): CheckRound[] | null {
    const issues = issuesIn(text)
    return this.open && issues !== null ? this.patch({ endedAt: at, issues }) : null
  }

  /** 도우미 목록이 바뀌었다: 돌던 확인이 결과 없이 끝났으면 모른다로 닫는다 */
  helpers(isRunning: boolean, at: number): CheckRound[] | null {
    if (!this.open) return null
    if (isRunning) this.isSeen = true
    else if (this.isSeen) return this.patch({ endedAt: at, issues: null })
    return null
  }

  /** 턴이 끝났다: 시작도 못 한 확인은 없던 일로 */
  settle(at: number): CheckRound[] | null {
    if (!this.open) return null
    return this.isSeen ? this.patch({ endedAt: at, issues: null }) : (this.list = this.list.slice(0, -1))
  }

  /** 새 일 */
  reset(): boolean {
    const had = this.list.length > 0
    this.list = []
    this.isSeen = false
    return had
  }
}

export type CheckStage = 'checking' | 'found' | 'passed' | 'unknown'
/** 마지막 회차가 어디쯤인가 */
export function checkStage(rounds: readonly CheckRound[] | undefined): CheckStage | null {
  const last = rounds?.at(-1)
  if (!last) return null
  if (last.endedAt === undefined) return 'checking'
  return last.issues === null || last.issues === undefined ? 'unknown' : last.issues ? 'found' : 'passed'
}

/** 끝난 뒤의 한 줄: 한 번에 통과 · 고치고 다시 통과 · 찾아서 고침 · 찾기만 함. 확인이 없었거나 결과를 모르면 null */
export type CheckOutcome = { kind: 'first' | 'recheck' | 'fixed' | 'found'; n: number }
export function checkOutcome(rounds: readonly CheckRound[] | undefined): CheckOutcome | null {
  const done = (rounds ?? []).filter((r) => r.endedAt !== undefined && typeof r.issues === 'number')
  const last = done.at(-1)
  if (!last || last !== rounds?.at(-1)) return null
  const n = done.reduce((sum, r) => sum + (r.issues ?? 0), 0)
  if (!last.issues) return n ? { kind: 'recheck', n } : { kind: 'first', n: 0 }
  return { kind: last.isFixed ? 'fixed' : 'found', n }
}

/** 저장된 값 읽기 */
export function parseChecks(v: unknown): CheckRound[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out = v.flatMap((r: Partial<CheckRound> | null): CheckRound[] =>
    r && typeof r.startedAt === 'number' ? [{ startedAt: r.startedAt, ...(typeof r.endedAt === 'number' ? { endedAt: r.endedAt, issues: typeof r.issues === 'number' ? r.issues : null } : {}), ...(r.isFixed === true ? { isFixed: true } : {}) }] : [])
  return out.length ? out.slice(-CHECK_ROUNDS_MAX) : undefined
}

export interface StaffSkill {
  /** 끝낸 일 */
  done: number
  /** 대표가 고쳐 달라고 하지 않고 끝난 일 */
  accepted: number
  /** 결과를 아는 확인을 받은 일과, 그중 첫 확인에서 문제가 없던 일 */
  checked: number
  firstPass: number
  /** 맡아서 보고하기까지 걸린 시간의 가운데 값 (ms). 기록이 모자라면 null */
  minutesMs: number | null
}
/** 이만큼은 모여야 비율로 말한다 */
export const SKILL_MIN = 3
type SkillTask = Pick<Task, 'assigneeId' | 'status' | 'reworkAt' | 'requests' | 'checks' | 'history' | 'isPractice' | 'plan'>

/** 직원의 실제 기록. 연습과 여럿이 나눠 한 기획은 세지 않는다 */
export function skillOf(staffId: Staff['id'], tasks: readonly SkillTask[]): StaffSkill {
  const mine = tasks.filter((x) => x.assigneeId === staffId && !x.isPractice && !x.plan)
  const done = mine.filter((x) => x.status === 'done')
  const known = mine.filter((x) => x.status === 'done' || x.status === 'review').flatMap((x) => {
    const first = x.checks?.[0]
    return first && typeof first.issues === 'number' ? [first.issues] : []
  })
  const times = done.map((x) => workMs(x.history)).filter((n): n is number => n !== null).sort((a, b) => a - b)
  return {
    done: done.length,
    accepted: done.filter((x) => !x.reworkAt && !x.requests?.some((r) => r.kind === 'change')).length,
    checked: known.length,
    firstPass: known.filter((n) => n === 0).length,
    minutesMs: times.length >= SKILL_MIN ? times[times.length >> 1] : null,
  }
}

/** 처음 일하기 시작해 검토·완료로 갈 때까지 */
export function workMs(history: Task['history']): number | null {
  const from = history?.find((h) => h.state === 'working')
  const to = from && history?.find((h) => h.at > from.at && (h.state === 'review' || h.state === 'done'))
  return from && to ? to.at - from.at : null
}
