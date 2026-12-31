// 직원 패널 답장: 인용할 글 뽑기 (순수 함수 · 저장된 글은 바꾸지 않는다)
// 단체방에서 보낸 지시는 [방 머리말] · [답장] 인용 · 뒤의 앱 안내까지 함께 저장된다 — 그대로 인용하면 끝난 옛 안내가 직원에게 다시 전해지므로
// 대표가 쓴 글만 남긴다. 화면(인용 줄)과 앱 뒤쪽(직원에게 전하는 원문)이 이 함수 하나를 같이 쓴다.
import staff from './i18n/dict/staff.ts'
import chatMessenger from './i18n/dict/chatMessenger.ts'
import { splitInstruction, teammateOf } from './instructionHead.ts'
import { REMOTE_MARK } from './recordDay.ts'
import type { LogEntry, LogReplyTo } from './types.ts'

export const REPLY_QUOTE_MAX = 140
export const REPLY_CONTEXT_MAX = 1500

const LANGS = ['ko', 'en', 'ja', 'zh'] as const
const NOTE_KEYS = ['staff.msg.requestLinkedSelf', 'staff.msg.requestAttachHint', 'staff.msg.chatPlanFirst', 'staff.msg.roomContext', 'staff.msg.roomContext.plain', 'staff.msg.taskContext', 'staff.msg.pastFeedback'] as const
/** 앱 안내 꼬리표: 사전 문구 맨 앞 '[분류 대기]' 같은 꼬리표 — 앞에 빈 줄이 있는 곳부터 끝까지가 앱 안내 */
const NOTE_TAGS = [...new Set(NOTE_KEYS.flatMap((k) => LANGS.map((l) => /^\[[^\]\n]+\]/.exec(staff[k][l])?.[0] ?? '')).filter(Boolean))]
/** 방 머리말 — 팀 방 "[이름 방]" · 프로젝트 "[이름 프로젝트]" · 단체방 "[이름 단체방]" · 이름 없는 "[단체방]" */
const ROOM_HEAD = /^\[(?:[^\n\[\]]* )?(?:방|프로젝트|단체방)\][ \t]*\n?/
/** 답장 인용 머리 — chat.reply.context 틀의 첫 줄(…:) 뒤 '> 글' 줄들과 빈 줄까지 */
const REPLY_HEADS = LANGS.map((l) => {
  const first = (chatMessenger['chat.reply.context'][l].split('\n')[0] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\w+\\\}/g, '[^\\n]*')
  return new RegExp(`^${first}\\n>[^\\n]*(?:\\n(?!\\n)[^\\n]*)*\\n\\n`)
})

/** 뒤에 붙은 앱 안내(방의 앞 글·분류·계획 먼저·붙이기)를 뗀 글. 인용과 말풍선이 같은 규칙을 쓴다 */
function cutAppNotes(text: string): string {
  let cut = -1
  for (const tag of NOTE_TAGS) {
    const i = text.lastIndexOf(`\n\n${tag}`)
    if (i >= 0 && (cut < 0 || i < cut)) cut = i
  }
  return cut >= 0 ? text.slice(0, cut) : text
}

/**
 * 직원 창 말풍선에 보일 글: 뒤의 앱 안내만 뗀다 (방 머리말·답장 인용은 그대로, 저장된 글도 그대로).
 * 도움 요청·지시·매뉴얼에는 앱 안내가 붙지 않으니 건드리지 않는다. 떼고 비면 원래 글
 */
export function bubbleTextOf(text: string): string {
  if (typeof text !== 'string' || splitInstruction(text).source) return text
  const body = cutAppNotes(text)
  return body.trim() ? body : text
}

/** 지시 기록(대표가 보낸 글)에서 대표가 직접 쓴 글만 뽑는다. 다 떼고 비면 원래 글(휴대폰 표시는 뺀다) */
export function quoteBodyOf(text: string): string {
  if (typeof text !== 'string') return ''
  // 휴대폰에서 보낸 표시는 기록 맨 앞(머리말보다 앞)에 붙는다 — 먼저 떼야 머리말을 알아본다
  const unmarked = text.startsWith(`${REMOTE_MARK} `) ? text.slice(REMOTE_MARK.length).trimStart() : text
  let body = unmarked
  const parts = splitInstruction(body)
  if (parts.source) body = parts.body
  body = body.replace(ROOM_HEAD, '')
  for (const re of REPLY_HEADS) {
    const m = re.exec(body)
    if (m) {
      body = body.slice(m[0].length)
      break
    }
  }
  body = cutAppNotes(body).trim()
  return body || unmarked.trim() || text.trim()
}

/** 직원에게 전하는 인용 원문: 빈 줄을 줄바꿈 하나로 줄이고 자른다 — quoteBodyOf가 첫 빈 줄을 인용의 끝으로 읽기 때문 */
export const replyContextOf = (text: string) => text.replace(/\r?\n(?:[^\S\n]*\n)+/g, '\n').slice(0, REPLY_CONTEXT_MAX)

/** 말풍선 위 한 줄 인용용: 공백을 한 칸으로 줄이고 140자까지 */
export const oneLineQuote = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, REPLY_QUOTE_MAX)

/** 직원 창에서 이 기록에 답장할 때의 인용: 보낸 쪽(나·팀원·그 직원)과 한 줄 글 */
export function replyTargetOf(l: Pick<LogEntry, 'id' | 'staffId' | 'type' | 'text'>): LogReplyTo {
  if (l.type !== 'instruction') return { id: l.id, from: l.staffId, text: oneLineQuote(l.text) }
  const teammate = teammateOf(l.text)
  return { id: l.id, ...(teammate ? { from: 'teammate', name: teammate } : { from: 'me' }), text: oneLineQuote(quoteBodyOf(l.text)) }
}
