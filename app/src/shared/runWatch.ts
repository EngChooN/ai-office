// 돌려 보지 않은 코드 막기 (staff.runNudge): 코드를 고친 뒤 시험·실행·화면 보기를 한 번도 안 하고 끝내려 하면 한 번 돌려보낸다.
// AI는 혼자 다시 생각하는 것보다 실제 실행 결과를 볼 때 잘 고친다. 돌렸는지만 보고, 결과가 맞는지는 판단하지 않는다. 테스트: scripts/runWatch.test.mts
import { isEditCommand } from './checks.ts'
import { base, lexSegments, resolveCommand } from './commandScan.ts'
import type { TaskPace } from './types'
import { bashWrites } from './writtenFiles.ts'

/** 이보다 작은 수정은 돌려보내지 않는다 — 글자 하나 고친 일까지 느려지지 않게 (어느 하나라도 넘으면 본다) */
export const RUN_MIN_LINES = 10
export const RUN_MIN_FILES = 3

/** 돌려 볼 수 있는 파일. 꾸밈(css)·문서·자료는 뺀다 */
const RUNNABLE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|html?|py|rb|php|go|rs|java|kts?|swift|dart|cs|c|cc|cpp|h|hpp|mm?|sql|sh|ex|exs|scala|lua)$/i
const RUNNABLE_NAME = /[\w./-]+\.(?:[cm]?[jt]sx?|vue|svelte|html?|py|rb|php|go|rs|java|kts?|swift|dart|cs|cpp|sql|sh)\b/i
const TEMP = /^['"]?(?:\/private)?\/(?:tmp|var\/folders)\//
/** 보거나 옮기기만 하는 명령 — 돌려 본 것이 아니다 */
const NOT_RUN = new Set(
  'ls cat head tail less more wc grep egrep rg find fd pwd echo printf which file stat du df tree diff date whoami cd mkdir rmdir rm cp mv ln touch chmod chown sed awk cut tr sort uniq xargs tee git gh sleep wait kill pkill killall lsof ps pgrep export set source unset true false test [ exit read jq basename dirname realpath rsync tar unzip zip patch dd truncate brew'.split(' '),
)
const PACKAGE = /^(?:npm|pnpm|yarn|bun|pip3?|poetry|uv|cargo|gem|bundle|go)$/
const PACKAGE_NOT_RUN = /^(?:install|i|ci|add|remove|rm|uninstall|update|upgrade|init|pkg|view|ls|list|get|mod|lock|sync)$/
const INTERPRETER = /^(?:python[\d.]*|node|nodejs|deno|bun|ruby|perl|php)$/
/** 화면을 직접 보는 도구 */
const SCREEN_TOOL = /^mcp__office(?:-browser__browser_(?:snapshot|take_screenshot)|-computer__computer|__capture_screen)$/

/** 시험·프로그램을 실제로 돌리는 명령인가 */
export function isRunCommand(command: string): boolean {
  const isEdit = isEditCommand(command)
  return lexSegments(command).some((seg) => {
    const { cmd, args } = resolveCommand(seg)
    if (!cmd) return false
    const name = base(cmd).toLowerCase()
    if (NOT_RUN.has(name)) return false
    const first = args.find((a) => !a.startsWith('-'))
    if (PACKAGE.test(name)) return first !== undefined && !PACKAGE_NOT_RUN.test(first)
    // 파일을 고치는 한 줄 스크립트(python - <<EOF …)는 돌려 본 것이 아니다
    if (isEdit && INTERPRETER.test(name)) return first !== undefined && RUNNABLE.test(first)
    return true
  })
}

const lineCount = (v: unknown): number => (typeof v === 'string' && v ? v.split('\n').length : 0)

/** 한 턴에 고친 코드와, 그 뒤에 돌려 봤는지 */
export class RunWatch {
  /** 아직 돌려 보지 않은 파일 → 바뀐 줄 수 */
  private pending = new Map<string, number>()
  private isNudged = false

  note(toolName: string, input: unknown): void {
    const i = (input ?? {}) as Record<string, unknown>
    if (SCREEN_TOOL.test(toolName)) return this.pending.clear()
    if (toolName === 'Bash') {
      const command = typeof i.command === 'string' ? i.command : ''
      if (isEditCommand(command)) this.noteCommandEdit(command)
      if (isRunCommand(command)) this.pending.clear()
      return
    }
    const files = Array.isArray(i.files) ? i.files : [i.file_path]
    let lines = 0
    if (toolName === 'Write') lines = lineCount(i.content)
    else if (toolName === 'Edit') lines = typeof i.changed_lines === 'number' ? i.changed_lines : Math.max(lineCount(i.new_string), lineCount(i.old_string))
    else if (toolName === 'MultiEdit' && Array.isArray(i.edits)) lines = i.edits.reduce((n: number, e) => n + lineCount((e as { new_string?: unknown } | null)?.new_string), 0)
    else return
    for (const f of files) if (typeof f === 'string') this.add(f, lines)
  }

  private noteCommandEdit(command: string) {
    const targets = bashWrites(command).targets.filter((p) => RUNNABLE.test(p) && !TEMP.test(p))
    const named = targets.length ? targets : [RUNNABLE_NAME.exec(command)?.[0] ?? '']
    for (const f of named) this.add(f, lineCount(command))
  }
  private add(file: string, lines: number) {
    if (RUNNABLE.test(file) && !TEMP.test(file)) this.pending.set(file, (this.pending.get(file) ?? 0) + lines)
  }

  /** 끝내려 할 때: 돌려 보지 않은 코드가 있으면 true — 한 턴에 한 번만. '꼼꼼하게'면 작은 수정도 본다 */
  takeNudge(pace?: TaskPace): boolean {
    if (this.isNudged || !this.pending.size) return false
    const total = [...this.pending.values()].reduce((a, b) => a + b, 0)
    if (pace !== 'careful' && total < RUN_MIN_LINES && this.pending.size < RUN_MIN_FILES) return false
    return (this.isNudged = true)
  }

  reset(): void {
    this.pending.clear()
    this.isNudged = false
  }
}
