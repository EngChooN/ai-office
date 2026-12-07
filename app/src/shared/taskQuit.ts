import officeMsg from './i18n/dict/officeMsg.ts'
import type { Task } from './types'

// 대표가 '이 방의 업무' [그만두기]로 닫은 기획 — 카드는 완료(status 'done')로 닫히지만 화면·수에서는 '그만둠'으로 따로 본다.
// 그만둠: 기획 카드(plan.quitAt)와, 그때 진행하지 못하고 함께 닫힌 하위 업무(main/office.ts quitPlan이 결과 글 맨 앞에 '(그만둠) …' 줄을 단다).
// 그만두기 전에 이미 끝나 보고까지 낸 하위 업무는 그 줄이 없어 그대로 완료다.
// 기획이 아닌 일반 업무도 [그만두기](main/office.ts quitTask)로 닫으면 결과 글 맨 앞에 '(그만둠) 대표가 업무를…' 줄(taskQuitResult)이 붙는다.
// '(그만둠)' 줄은 옛 화면·폰·직원이 읽는 데이터라 그대로 쓰고, 표시가 있는 화면은 stripQuitNote로 걷어 낸다.
// 그 줄은 그만둘 때의 앱 언어로 적히므로 4개 언어 문구를 모두 알아본다

type QuitLike = Pick<Task, 'status'> & Partial<Pick<Task, 'plan' | 'result'>>

const QUIT_LINES = new Set(
  (['officeMsg.planQuitChild', 'officeMsg.planQuitResult', 'officeMsg.taskQuitResult'] as const).flatMap((k) => Object.values(officeMsg[k]) as string[]),
)

const firstLine = (s: string) => {
  const i = s.indexOf('\n')
  return (i < 0 ? s : s.slice(0, i)).trim()
}

/** 그만둔 기획 카드이거나 그때 함께 닫힌 하위 업무인지 */
export function isQuitTask(t: QuitLike): boolean {
  if (t.status !== 'done') return false
  return Boolean(t.plan?.quitAt) || QUIT_LINES.has(firstLine(t.result ?? ''))
}

/** 완료로 셀 카드 — 끝났고 그만둔 것이 아닌 것 */
export const isDoneNotQuit = (t: QuitLike) => t.status === 'done' && !isQuitTask(t)

/** 결과 글 맨 앞 '(그만둠) …' 안내 줄을 걷어 낸다 (화면에 '그만둠' 표시가 따로 있을 때) */
export function stripQuitNote(result: string): string {
  if (!QUIT_LINES.has(firstLine(result))) return result
  const i = result.indexOf('\n')
  return i < 0 ? '' : result.slice(i + 1)
}
