// 결재 카드의 영향 표 (파일·밖으로 보냄·돈) — 도구 입력과 AI 추정에서 계산하는 순수 로직 (electron 없이 테스트한다)
// 확실할 때만 'none'·'change'·'delete'·'fetch'·'send'를 적고, 조금이라도 애매하면 'unknown'. 돈이 든다고 단언하지 않는다. 허용 판정에는 쓰지 않는다

import { commandName, effectOf, HIDDEN_CHARS } from './approvalEffect.ts'
import { hintVerbs } from './approvalGuess.ts'
import { BROWSER_TOOL_PREFIX } from './browserTools.ts'
import type { ApprovalImpact, EffectGuess, EffectVerb } from './types'

type Files = ApprovalImpact['files']
type External = ApprovalImpact['external']

/** money는 이 PC 안에서만 끝나는 게 확실할 때만 'none' (설치는 내려받으므로 제외) */
const impact = (files: Files, external: External, install = false): ApprovalImpact => ({ files, external, money: external === 'none' && !install ? 'none' : 'unknown' })
const UNKNOWN: ApprovalImpact = { files: 'unknown', external: 'unknown', money: 'unknown' }

const EDIT_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob', 'LS', 'NotebookRead'])
const WEB_TOOLS = new Set(['WebFetch', 'WebSearch'])
/** 페이지를 열거나 보기만 하는 브라우저 조작 (클릭·입력·올리기·코드 실행은 무엇을 보낼지 몰라 unknown) */
const BROWSER_VIEW = new Set(['browser_navigate', 'browser_navigate_back', 'browser_navigate_forward', 'browser_reload', 'browser_snapshot'])

/** 이 결재의 영향 표. 질문(AskUserQuestion)이면 undefined */
export function approvalImpactOf(toolName: string, input: Record<string, unknown>, guess?: EffectGuess): ApprovalImpact | undefined {
  if (toolName === 'AskUserQuestion') return undefined
  if (EDIT_TOOLS.has(toolName)) return impact('change', 'none')
  if (READ_TOOLS.has(toolName)) return impact('none', 'none')
  if (WEB_TOOLS.has(toolName)) return impact('none', 'fetch')
  if (toolName === 'Bash') return typeof input.command === 'string' ? bashImpact(input.command, guess) : UNKNOWN
  if (toolName.startsWith(BROWSER_TOOL_PREFIX)) return BROWSER_VIEW.has(toolName.slice(BROWSER_TOOL_PREFIX.length)) ? impact('none', 'fetch') : UNKNOWN
  // 컴퓨터 조작·외부(mcp) 도구·그 밖의 도구: 무엇을 바꾸고 보내는지 앱이 모른다
  return UNKNOWN
}

/** 규칙으로 확실히 푼 셸 효과 문장(키) → 영향. 여기 없는 키(unknown.*)는 낱말로 판단한다 */
const RULE_IMPACT: [RegExp, Files, External][] = [
  [/^approval\.effect\.(readOnly|gitCleanDry)$/, 'none', 'none'],
  [/^approval\.effect\.(rm(One|Dir|Many|DirMany)|rmdir(Many)?|gitClean(Ignored)?|gitResetHard(To)?)$/, 'delete', 'none'],
  [/^approval\.effect\.(mkdir|touch|mv|cp|cpDir)(Many)?(Keep)?$|^approval\.effect\.(gitCommit(All|Amend)?|gitAdd(All|Many)?)$/, 'change', 'none'],
  [/^approval\.effect\.(gitPush(Remote|Force)?|fetchSend)$/, 'none', 'send'],
  [/^approval\.effect\.gitPull(Branch)?$/, 'change', 'fetch'],
]

function bashImpact(command: string, guess?: EffectGuess): ApprovalImpact {
  if (HIDDEN_CHARS.test(command)) return UNKNOWN
  const key = effectOf('Bash', { command })?.key
  if (key === 'approval.effect.fetchGet') {
    // wget은 받은 것을 파일로 쓴다. 실행 파일 이름을 못 구하면 단언하지 않는다
    const name = commandName(command)
    return impact(name === 'wget' ? 'change' : name === 'curl' ? 'none' : 'unknown', 'fetch')
  }
  const rule = key && RULE_IMPACT.find(([re]) => re.test(key))
  if (rule) return impact(rule[1], rule[2])
  // 규칙으로 못 푼 명령: 글자에서 찾은 낱말 ∪ AI 낱말
  const verbs = new Set<EffectVerb>([...hintVerbs(command), ...(guess?.verbs ?? [])])
  // AI 추정이 없거나 unsure면 글자에서 찾은 위험(삭제·보내기)만 확실하고 나머지는 모른다
  const sure = !!guess && !guess.unsure && verbs.size > 0
  return impact(filesOf(verbs, sure), externalOf(verbs, sure), verbs.has('install'))
}

/** 무엇을 할지 모르는 동작 — 실행·설치·시스템 설정 */
const OPAQUE: EffectVerb[] = ['run', 'install', 'system']

function filesOf(verbs: Set<EffectVerb>, sure: boolean): Files {
  if (verbs.has('delete')) return 'delete'
  if (!sure || OPAQUE.some((v) => verbs.has(v))) return 'unknown'
  return verbs.has('modify') || verbs.has('create') ? 'change' : 'none'
}

function externalOf(verbs: Set<EffectVerb>, sure: boolean): External {
  if (verbs.has('send')) return 'send'
  if (!sure || OPAQUE.some((v) => verbs.has(v))) return 'unknown'
  return verbs.has('fetch') ? 'fetch' : 'none'
}
