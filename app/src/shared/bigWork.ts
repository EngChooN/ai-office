// 큰 일 마무리 (staff.bigWorkGuide): 만든 사람이 아닌 새 눈이 확인한다. 측정은 docs/plans/answer-quality/build-app-2026-12-31.md
import { CHECK_MARK } from './checks.ts'
import { t } from './i18n/index.ts'
import type { Staff, TaskPace } from './types'

/** 한 턴에 새로 쓴 코드가 이만큼이면 큰 일로 본다 (시험·문서 제외) — 어느 하나라도 넘으면 */
export const BIG_WORK_FILES = 5
export const BIG_WORK_LINES = 400

const CODE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|html?|s?css|less|py|rb|php|go|rs|java|kts?|swift|dart|cs|c|cc|cpp|h|hpp|mm?|sql|sh|ex|exs|scala|lua)$/i
const TEST_FILE = /(?:^|[\\/])(?:tests?|__tests__|specs?)[\\/]|[._-](?:test|spec)\.[^\\/]+$|(?:^|[\\/])test_[^\\/]+$/i
const HELPER_TOOLS = new Set(['Agent', 'Task'])

/** 확인을 맡길 도우미의 모델 지정. Claude 직원이 이미 Opus·Fable이면 같은 모델이 이어지니 지정하지 않는다. GPT는 도우미 모델을 고를 수 없다 */
export const checkerModelNote = (s: Pick<Staff, 'provider' | 'model'>): string => (s.provider === 'codex' || s.model === 'opus' || s.model === 'fable' ? '' : ' (model: "opus")')

/** 도우미에게 맡기는 말에 확인 표시(CHECK_RESULT)가 있으면 확인하는 방법을 뒤에 붙인다 — 직원이 줄여 옮기지 않게. 확인 부탁이 아니면 null */
export function withCheckerBrief(toolName: string, input: unknown): Record<string, unknown> | null {
  const i = (input ?? {}) as Record<string, unknown>
  const brief = t('staff.checkerBrief')
  if (!HELPER_TOOLS.has(toolName) || typeof i.prompt !== 'string' || !i.prompt.includes(CHECK_MARK) || i.prompt.includes(brief)) return null
  return { ...i, prompt: `${i.prompt}\n\n${brief}` }
}

const lineCount = (v: unknown): number => (typeof v === 'string' && v ? v.split('\n').length : 0)

/** 한 턴 동안 쓴 코드의 양과 도우미를 불렀는지 센다. 셸 명령으로 만든 파일은 세지 못한다 */
export class BigWorkWatch {
  private lines = new Map<string, number>()
  private hasHelper = false
  private isNudged = false

  note(toolName: string, input: unknown): void {
    if (HELPER_TOOLS.has(toolName)) this.hasHelper = true
    const i = (input ?? {}) as Record<string, unknown>
    const file = i.file_path
    if (typeof file !== 'string' || !CODE_FILE.test(file) || TEST_FILE.test(file)) return
    const before = this.lines.get(file) ?? 0
    // 통째로 다시 쓰면 더하지 않는다 — 같은 파일을 여러 번 저장해도 부풀지 않게
    if (toolName === 'Write') this.lines.set(file, Math.max(before, lineCount(i.content)))
    else if (toolName === 'Edit') this.lines.set(file, before + lineCount(i.new_string))
    else if (toolName === 'MultiEdit' && Array.isArray(i.edits)) this.lines.set(file, before + i.edits.reduce((n: number, e) => n + lineCount((e as { new_string?: unknown } | null)?.new_string), 0))
  }

  /** 끝내려 할 때: 큰 일인데 도우미 확인이 없었으면 true — 한 턴에 한 번만. 대표가 '빠르게'를 골랐으면 묻지 않고, '꼼꼼하게'면 작은 코드도 확인받게 한다 */
  takeNudge(pace?: TaskPace): boolean {
    if (this.hasHelper || this.isNudged || pace === 'fast' || !this.lines.size) return false
    if (pace === 'careful') return (this.isNudged = true)
    const total = [...this.lines.values()].reduce((a, b) => a + b, 0)
    if (this.lines.size < BIG_WORK_FILES && total < BIG_WORK_LINES) return false
    this.isNudged = true
    return true
  }

  reset(): void {
    this.lines.clear()
    this.hasHelper = false
    this.isNudged = false
  }
}
