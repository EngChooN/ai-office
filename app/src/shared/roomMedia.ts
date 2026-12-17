// 대화방 사진·결과물 모음: 종류별로 따로 불러온 글과 그 뒤에 새로 온 글을 합친다 (대화 목록을 얼마나 불러왔는지와 무관)
import { isImageAttachment, type Attachment, type ChatMessage } from './types.ts'

export type RoomMediaKind = 'photos' | 'results'

export const isMediaOf = (kind: RoomMediaKind, a: Attachment): boolean => (kind === 'results' ? !!a.artifact : !a.artifact && isImageAttachment(a))

const countOf = (kind: RoomMediaKind, list: readonly ChatMessage[]) => list.reduce((n, m) => n + (m.attachments?.filter((a) => isMediaOf(kind, a)).length ?? 0), 0)

/** 종류 하나의 불러온 상태. total이 없으면 종류별로 못 찾는 예전 PC — 받은 글에서 골라 쓰고, 개수는 불러온 만큼만 안다 */
export interface RoomMediaPage {
  /** id 오름차순 */
  messages: ChatMessage[]
  hasMore: boolean
  total?: number
}

/** 앞선 쪽을 이어 붙인다 (겹친 글은 한 번만) */
export function prependMedia(cur: RoomMediaPage, older: RoomMediaPage): RoomMediaPage {
  const firstId = cur.messages[0]?.id ?? Infinity
  return { ...cur, messages: [...older.messages.filter((m) => m.id < firstId), ...cur.messages], hasMore: older.hasMore && older.messages.length > 0 }
}

/**
 * 보여 줄 글과 전체 개수. live = 지금 대화 목록의 이 방 글 — 처음 불러온 뒤에 새로 온 것만 더한다.
 * (대화를 위로 올려 앞선 글을 불러와도 모음은 그대로다)
 */
export function mediaView(kind: RoomMediaKind, page: RoomMediaPage, live: readonly ChatMessage[], sinceId: number): { messages: ChatMessage[]; total: number } {
  const fresh = live.filter((m) => m.id > sinceId && m.attachments?.some((a) => isMediaOf(kind, a)))
  const messages = [...page.messages.filter((m) => m.id <= sinceId), ...fresh]
  return { messages, total: page.total === undefined ? countOf(kind, messages) : page.total + countOf(kind, fresh) }
}
