// 직원에게 넘기는 앞 대화 (docs/plans/answer-quality/staff-chat.md 7절 나) — 직원은 방 대화를 읽지 못하고, 새 대화로 넘기면 앞 말을 잊는다
import { t } from '../shared/i18n/index.ts'
import type { ChatMessage } from '../shared/types.ts'

/** 이보다 오래된 말은 지금 이야기와 상관없을 때가 많아 넘기지 않는다 */
const RECENT_MS = 48 * 60 * 60 * 1000
const OWNER_COUNT = 3
const OWNER_LINE_MAX = 100
const STAFF_LINE_MAX = 120
/** 이 길이를 넘는 직원 글을 '긴 글'(보고·설명)로 본다 */
const LONG_POST = 200
const BLOCK_MAX = 600

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()
const firstLine = (text: string) => oneLine(text.split('\n').map((l) => l.replace(/^[#>*\-\s]+|\*\*/g, '')).find((l) => l.trim()) ?? '')

/** 대표가 실제로 보낸 말만 (앱 안내도 'me'로 올라오지만 받은 직원 기록이 없다) */
const isOwnerWord = (m: ChatMessage) => m.from === 'me' && Boolean(m.deliveries?.length || m.taskRoute) && !m.text.startsWith('/') && Boolean(m.text.trim())

/** 새 대화로 넘길 때 함께 적는 대표의 최근 말 (오래된 것부터). currentId(지금 대표가 보낸 글)를 알면 그보다 앞선 글만 —
 *  글자 비교는 멘션(@이름)이 빠진 지시와 어긋나고, 뒤에 대기 중인 말도 섞인다. 모르면(업무 카드·보고 알림 등) 지시에 이미 든 말을 뺀다 */
export function recentOwnerWords(newestFirst: ChatMessage[], instruction: string, max = 200, now = Date.now(), currentId?: number): string[] {
  return newestFirst
    .filter((m) => isOwnerWord(m) && now - m.ts < RECENT_MS && (currentId === undefined ? !instruction.includes(m.text.trim()) : m.id < currentId))
    .slice(0, OWNER_COUNT)
    .reverse()
    .map((m) => clip(oneLine(m.text), max))
}

/** 방의 앞 글 묶음: 대표의 앞 말 3개와 바로 앞 직원 긴 글의 쓴 사람·첫 줄. 넘길 것이 없으면 '' */
export function roomContext(newestFirst: ChatMessage[], nameOf: (id: string) => string | undefined, now = Date.now()): string {
  const recent = newestFirst.filter((m) => now - m.ts < RECENT_MS && !m.threadOnly)
  const owner = recentOwnerWords(recent, '', OWNER_LINE_MAX, now).map((text) => t('staff.msg.roomContext.owner', { text }))
  const posts = recent.filter((m) => nameOf(m.from) !== undefined && !m.approval && !m.steps && m.text.trim())
  const post = posts.find((m) => m.text.length >= LONG_POST) ?? posts[0]
  const lines = [...owner, ...(post ? [`- ${nameOf(post.from)}: ${clip(firstLine(post.text), STAFF_LINE_MAX)}`] : [])]
  return lines.length ? clip([t('staff.msg.roomContext'), ...lines].join('\n'), BLOCK_MAX) : ''
}
