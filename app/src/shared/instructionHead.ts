// 직원에게 보낸 '지시' 글을 화면용으로 나눈다 (순수 함수 · 저장된 글은 바꾸지 않는다)
// 머리말([X의 도움 요청]·[X의 지시]·[업무 매뉴얼: X]) · 제목 · 보고 안내 줄을 떼어 본문만 남긴다.
// 형식은 사전(staff.msg.helpRequest·delegated)에서 정규식을 만들어 사전 문구가 바뀌어도 따라간다.
import staff from './i18n/dict/staff.ts'
import autonomy from './i18n/dict/autonomy.ts'
import workSteps from './i18n/dict/workSteps.ts'
import { t } from './i18n/index.ts'
import { REMOTE_MARK } from './recordDay.ts'

export type InstructionSourceKind = 'help' | 'delegated' | 'manual'
export type InstructionParts = {
  source?: { kind: InstructionSourceKind; name: string } // help·delegated는 보낸 사람 이름, manual은 매뉴얼 이름
  title?: string // 머리말 바로 뒤 '[제목]'의 괄호 뗀 글
  body: string // 머리말·제목·보고 안내 줄·매뉴얼 안내 문장을 뺀 나머지 (앞뒤 공백 정리)
  reportTo?: string // '(끝나면 결과를 X에게 보고하세요)'의 X
}

const TITLE_MAX = 80
const LANG_KEYS = ['ko', 'en', 'ja', 'zh'] as const
const NAME = '([^\\n\\[\\]]+?)'

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** 사전 틀 → 정규식 조각: 자리표시자는 이름 잡기, 나머지는 글자 그대로 */
const toPattern = (tpl: string) => tpl.split(/(\{\w+\})/).map((p) => (/^\{\w+\}$/.test(p) ? NAME : escape(p))).join('')

/** 사전 틀의 첫 줄에서 본문 자리({text}·{instruction}) 앞까지가 머리말 */
const headOf = (tpl: string, bodyKey: string) => tpl.split('\n')[0].split(bodyKey)[0].trimEnd()

type Head = { kind: InstructionSourceKind; re: RegExp }
const HEADS: Head[] = [
  ...LANG_KEYS.map((l) => ({ kind: 'help' as const, re: new RegExp(`^${toPattern(headOf(staff['staff.msg.helpRequest'][l], '{text}'))}(?=\\s|$)`) })),
  ...LANG_KEYS.map((l) => ({ kind: 'delegated' as const, re: new RegExp(`^${toPattern(headOf(staff['staff.msg.delegated'][l], '{instruction}'))}(?=\\s|$)`) })),
  // 매뉴얼 지시는 StaffPanel이 한국어로만 조립한다
  { kind: 'manual', re: /^\[업무 매뉴얼: ([^\n\[\]]+?)\](?=\s|$)/ },
]
/** 보고 안내 줄 (helpRequest 틀의 둘째 줄) — 한 줄 전체일 때만 */
const REPORT_RES = LANG_KEYS.map((l) => new RegExp(`^[ \\t]*${toPattern(staff['staff.msg.helpRequest'][l].split('\n')[1] ?? '')}[ \\t]*$`, 'm'))

const manualNote = (name: string) => new RegExp(`^[ \\t]*"${escape(name)}" 스킬\\(매뉴얼\\)을 사용해서 처리해 주세요\\.`)

/** 휴대폰에서 시작한 일은 기록 맨 앞에 '📱 원격 '이 붙는다 — 떼고 판정한다 */
const withoutRemoteMark = (text: string) => (text.startsWith(`${REMOTE_MARK} `) ? text.slice(REMOTE_MARK.length + 1) : text)

/** 머리말 하나만 맞춰 본다 */
function matchHead(text: string): { kind: InstructionSourceKind; name: string; len: number } | undefined {
  for (const h of HEADS) {
    const m = h.re.exec(text)
    if (m) return { kind: h.kind, name: m[1].trim(), len: m[0].length }
  }
  return undefined
}

export function splitInstruction(text: string): InstructionParts {
  if (typeof text !== 'string') return { body: text == null ? '' : String(text) }
  try {
    const unmarked = withoutRemoteMark(text)
    const head = matchHead(unmarked)
    if (!head || !head.name) return { body: text } // 대표가 쓴 글은 휴대폰 표시까지 그대로
    let rest = unmarked.slice(head.len)
    // 매뉴얼 안내 문장은 머리말의 일부로 보고, 그 뒤 줄바꿈 하나까지 뗀다 (본문 첫 줄의 [제목]도 제목으로 읽는다)
    if (head.kind === 'manual') {
      const note = manualNote(head.name).exec(rest)
      if (note) rest = rest.slice(note[0].length).replace(/^[ \t]*\r?\n/, '')
    }

    // 제목: 같은 줄에 공백만 두고 이어지는 [..] — 다른 머리말·마크다운 링크·너무 긴 글은 제목 아님
    let title: string | undefined
    const tm = /^[ \t]*\[([^\n\[\]]+)\]/.exec(rest)
    if (tm) {
      const after = rest.slice(tm[0].length)
      const inner = tm[1].trim()
      const isLink = after.startsWith('(')
      const isHead = Boolean(matchHead(rest.replace(/^[ \t]+/, '')))
      if (inner && !isLink && !isHead && inner.length <= TITLE_MAX && /^(\s|$)/.test(after)) {
        title = inner
        rest = after
      }
    }

    // 보고 안내 줄: 어디 있든 한 줄 전체면 뺀다 (뒤에 붙는 리더 간 선택지·같은 폴더 안내는 본문에 남긴다)
    let reportTo: string | undefined
    for (const re of REPORT_RES) {
      const m = re.exec(rest)
      if (!m) continue
      reportTo = m[1].trim()
      rest = rest.slice(0, m.index) + rest.slice(m.index + m[0].length).replace(/^\n/, '')
      break
    }

    return {
      source: { kind: head.kind, name: head.name },
      ...(title ? { title } : {}),
      body: rest.trim(),
      ...(reportTo ? { reportTo } : {}),
    }
  } catch {
    return { body: text }
  }
}

/** 팀원이 보낸 지시·도움 요청이면 보낸 팀원 이름. 대표가 쓴 글(매뉴얼 지시 포함)·앱 안내문이면 undefined */
export function teammateOf(text: string): string | undefined {
  const source = splitInstruction(text).source
  return source && source.kind !== 'manual' ? source.name : undefined
}

// ── 앱이 직원에게 보낸 안내문 → 화면용 쉬운 이름 (대표가 쓴 글은 undefined) ──
// 새 안내 문구(staff.msg.*)를 더하면 INTERNALS에 넣는다. 지시 기록에 남지 않는 문구면 scripts/internalCoverage.test.mts 예외 목록에 까닭과 함께 적는다
export type InternalKey =
  | 'autoCheck' | 'memberReport' | 'withdrawn' | 'textAnswer' | 'helpFailed' | 'helpDeclined' | 'rework' | 'board'
  | 'subDone' | 'stepReview' | 'delegateFailed' | 'netResume' | 'replaced' | 'approved' | 'rejected' | 'autonomous' | 'sorting' | 'sentCanceled' | 'planFeedback' | 'process'
export type InternalLabel = { key: InternalKey; name?: string }

const LINE_NAME = '([^\\n]+?)'
/** 사전 틀 앞부분 → 정규식: 이름 자리({name}·{title})만 잡고 다른 자리표시자는 없어야 한다 */
const namePattern = (tpl: string) => tpl.split(/(\{\w+\})/).map((p) => (/^\{\w+\}$/.test(p) ? LINE_NAME : escape(p))).join('')
/** 머리 꼬리표 '[자동 점검]'만 — 뒤 문구가 바뀐 옛 기록도 잡는다 */
const bracketOf = (tpl: string) => escape(/^\[[^\]\n]+\]/.exec(tpl)?.[0] ?? tpl)
/** 이름 자리({title}·{name}) 하나만 잡고 그 문장 끝(또는 다음 자리)까지 맞춘다 — 앞에 있는 다른 자리({i}·{n})는 잡지 않는다 */
const nameAt = (slot: string) => (tpl: string) => {
  const end = tpl.indexOf(slot) + slot.length
  const sentence = tpl.slice(0, end) + (/^[^{.。\n]*/.exec(tpl.slice(end))?.[0] ?? '')
  return sentence.split(/(\{\w+\})/).map((p) => (p === slot ? LINE_NAME : /^\{\w+\}$/.test(p) ? '[^\\n]+?' : escape(p))).join('')
}
const TEMPLATES = { ...staff, ...autonomy, ...workSteps }
type Internal = { key: InternalKey; re: RegExp }
const internal = (key: InternalKey, tplKey: keyof typeof TEMPLATES, head: (tpl: string) => string, tail = ''): Internal[] =>
  LANG_KEYS.map((l) => ({ key, re: new RegExp(`^${head(TEMPLATES[tplKey][l])}${tail}`) }))
/** 이름까지 맞춰 보고, 어느 문구와도 다르면 꼬리표만으로 잡는다 (이름 없이) */
const named = (key: InternalKey, slot: string, ...tplKeys: (keyof typeof TEMPLATES)[]) => [...tplKeys.flatMap((k) => internal(key, k, nameAt(slot))), ...tplKeys.flatMap((k) => internal(key, k, bracketOf))]
const INTERNALS: Internal[] = [
  ...internal('autoCheck', 'staff.msg.leadNudge', bracketOf),
  ...internal('autoCheck', 'staff.msg.backgroundNudge', bracketOf),
  ...internal('withdrawn', 'staff.msg.withdrawn', bracketOf),
  ...internal('textAnswer', 'staff.msg.textAnswer', bracketOf),
  ...internal('rework', 'staff.msg.reworkFeedback', bracketOf),
  // 이름까지: '{role}' 앞(팀원 보고·협업 거절), 첫 줄 끝(업무 보드), 첫 문장 전체(도움 못 끝냄 — 꼬리표가 없다)
  ...internal('memberReport', 'staff.msg.memberReport', (s) => namePattern(s.split('{role}')[0])),
  ...internal('helpDeclined', 'staff.msg.helpDeclined', (s) => namePattern(s.split('{role}')[0])),
  ...internal('board', 'staff.msg.board', namePattern, '(?=\\n|$)'),
  ...internal('helpFailed', 'staff.msg.helpFailed.error', namePattern),
  ...internal('helpFailed', 'staff.msg.helpFailed.stopped', namePattern),
  // 리더에게 가는 업무 진행 안내
  ...named('subDone', '{title}', 'staff.msg.subDone'),
  ...named('stepReview', '{title}', 'staff.msg.stepReview', 'staff.msg.stepReviewMany'),
  ...named('delegateFailed', '{name}', 'staff.msg.delegateFailed.error', 'staff.msg.delegateFailed.stopped'),
  ...internal('netResume', 'staff.msg.netResume', bracketOf),
  ...internal('replaced', 'staff.msg.replaced', bracketOf),
  ...internal('approved', 'staff.msg.restoredApproved', bracketOf),
  ...internal('rejected', 'staff.msg.restoredRejected', bracketOf),
  ...internal('autonomous', 'staff.msg.autonomousContinue', bracketOf),
  ...internal('sorting', 'staff.msg.requestLinked', bracketOf),
  ...internal('sorting', 'staff.msg.requestToLeadNoTask', bracketOf),
  ...internal('sentCanceled', 'staff.msg.sentCanceled', bracketOf),
  // office.ts가 한국어로만 조립하는 안내 (사전에 없다)
  { key: 'planFeedback', re: /^\[대표 피드백\] "([^\n]+?)" 기획안을 다시 봐 주세요\./ },
  { key: 'process', re: /^\[프로세스 "[^\n]+?" · \d+\/\d+단계: ([^\n]+)\](?=\n|$)/ },
]

/** 앱이 만든 안내문이면 종류와 이름, 대표가 쓴 글이면 undefined */
export function internalLabel(text: string): InternalLabel | undefined {
  if (typeof text !== 'string') return undefined
  const body = withoutRemoteMark(text)
  for (const it of INTERNALS) {
    const m = it.re.exec(body)
    if (!m) continue
    const name = m[1]?.trim()
    return name ? { key: it.key, name } : { key: it.key }
  }
  return undefined
}

/** 쉬운 이름(현재 앱 언어). 이름을 못 읽었으면 끝의 ': '를 뗀다 */
export const internalText = (label: InternalLabel) => t(`staffPanel.internal.${label.key}`, { name: label.name ?? '' }).replace(/[:：]\s*$/, '')

/** 글자만 필요할 때: 쉬운 이름, 대표가 쓴 글이면 undefined */
export function internalName(text: string): string | undefined {
  const label = internalLabel(text)
  return label && internalText(label)
}
