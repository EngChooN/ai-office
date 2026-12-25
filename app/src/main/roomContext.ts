// 직원에게 넘기는 앞 대화 (docs/plans/answer-quality/staff-chat.md 7절 나) — 직원은 방 대화를 읽지 못하고, 새 대화로 넘기면 앞 말을 잊는다
import { t } from '../shared/i18n/index.ts'
import type { ChatMessage } from '../shared/types.ts'

/** 이보다 오래된 말은 지금 이야기와 상관없을 때가 많아 넘기지 않는다 */
const RECENT_MS = 48 * 60 * 60 * 1000
const OWNER_COUNT = 3
const OWNER_LINE_MAX = 100
const STAFF_LINE_MAX = 120
/** 바로 앞 직원 글은 본문 앞 이만큼 넘긴다 */
const POST_MAX = 1500
const BLOCK_MAX = 2200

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

/** 방의 앞 글 묶음: 대표의 앞 말 3개와 바로 앞 직원 글. 넘길 것이 없으면 ''.
 *  가장 최근 직원 글이 받는 직원(to) 자신의 것이면 직원 글은 붙이지 않는다 — 더 옛날의 남의 글로 바꾸면 엉뚱한 글을 가리킨다.
 *  isPlain(특정 글에 답장 — 가리키는 글이 인용에 있다 · 업무 대화방 — 그 방 글은 여기 없다)이면 '바로 앞 글'이라 하지 않고 첫 줄만 */
export function roomContext(newestFirst: ChatMessage[], nameOf: (id: string) => string | undefined, { to, isPlain = false }: { to?: string; isPlain?: boolean } = {}, now = Date.now()): string {
  const recent = newestFirst.filter((m) => now - m.ts < RECENT_MS && !m.threadOnly)
  const owner = recentOwnerWords(recent, '', OWNER_LINE_MAX, now).map((text) => t('staff.msg.roomContext.owner', { text }))
  // 받는 직원 자신의 것은 질문·결재·단계 글도 '가장 최근 글'이다 — 건너뛰면 더 옛 남의 글이 대신 붙는다
  const latest = recent.find((m) => nameOf(m.from) !== undefined && (m.from === to || (!m.approval && !m.steps)) && m.text.trim())
  const post = latest && latest.from !== to ? latest : undefined
  if (!post || isPlain) {
    const lines = [...owner, ...(post ? [`- ${nameOf(post.from)}: ${clip(firstLine(post.text), STAFF_LINE_MAX)}`] : [])]
    return lines.length ? clip([t('staff.msg.roomContext.plain'), ...lines].join('\n'), BLOCK_MAX) : ''
  }
  // 빈 줄은 줄인다 — 본문 속 '[꼬리표]' 문단을 quoteBodyOf가 앱 안내의 시작으로 읽지 않게
  const text = post.text.trim().replace(/\r?\n(?:[^\S\n]*\n)+/g, '\n')
  const head = [t('staff.msg.roomContext'), ...owner]
  const label = (sent: number) => t('staff.msg.roomContext.post', { name: nameOf(post.from) ?? '', total: text.length, sent })
  // 적은 글자 수가 실제와 같게, 묶음 한도를 넘는 만큼은 본문에서 덜어 낸다
  const room = BLOCK_MAX - [...head, label(POST_MAX)].join('\n').length - 1
  const body = text.slice(0, Math.min(POST_MAX, room))
  return [...head, label(body.length), body].join('\n')
}
