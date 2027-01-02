// 대기 메시지: 일하는 중에 직원 패널(휴대폰 포함)에서 보낸 지시를 앱이 들고 있다가 하던 일이 끝나면 하나씩 보낸다 (그때 기록에 넣는다)
// 엔진(Claude 입력 스트림)에 바로 넘기면 하던 일 중간에 섞여 들어가 취소·지금 보내기를 할 수 없어서 앱 쪽에 둔다

export interface WaitingMessage<O, A, R = never> {
  id: string
  text: string
  origin: O
  attachments: A[]
  /** 화면에 보일 글 (대화방 지시는 머리말 "[OO 랩]" 없이 보낸 글 그대로) — 없으면 text */
  shown?: string
  /** 직원 패널 답장 대상 — 보내는 순간 복사해 둔다 (기다리는 동안 기록이 지워져도 전해지게) */
  reply?: R
  /** 일하는 직원에게 이미 들려줬다 (답을 기다리는 중). 답 없이 일이 끝나면 평소처럼 지시로 보낸다 */
  isHeard?: boolean
  /** 직원이 '하던 일 끝나고 할게요'라고 답했다 — 일이 끝나면 지시로 보낸다 */
  isPromised?: boolean
}

/** 패널 지시를 대기 메시지로 들고 있을까 — 일하는 중일 때만. 결재·질문을 기다리는 중(대표 말이 결재를 거둔다)·/명령(멈추기 같은 제어)·빈 글은 바로 전한다 */
export function shouldWait(a: { status: string; approvals: number; text: string; isSlash: boolean }) {
  return a.status === 'working' && a.approvals === 0 && !a.isSlash && a.text.trim() !== ''
}

export class WaitingMessages<O, A, R = never> {
  private lists = new Map<string, WaitingMessage<O, A, R>[]>()
  private readonly newId: () => string

  constructor(newId: () => string = () => crypto.randomUUID()) {
    this.newId = newId
  }

  list(staffId: string): readonly WaitingMessage<O, A, R>[] {
    return this.lists.get(staffId) ?? []
  }

  add(staffId: string, msg: Omit<WaitingMessage<O, A, R>, 'id'>) {
    const item = { id: this.newId(), ...msg }
    this.lists.set(staffId, [...this.list(staffId), item])
    return item
  }

  /** 하나를 꺼낸다 (지금 보내기·취소). 없으면 null */
  take(staffId: string, id: string) {
    const list = this.list(staffId)
    const msg = list.find((m) => m.id === id)
    if (!msg) return null
    this.set(staffId, list.filter((m) => m !== msg))
    return msg
  }

  /** 대기 중인 말의 표시만 고친다 (순서는 그대로) */
  mark(staffId: string, id: string, patch: { isHeard?: boolean; isPromised?: boolean }) {
    this.set(staffId, this.list(staffId).map((m) => (m.id === id ? { ...m, ...patch } : m)))
  }

  /** 새 일을 시작했다 — 앞 일 동안 들려준 표시를 지워 다시 들려준다 */
  unhear(staffId: string) {
    this.set(staffId, this.list(staffId).map((m) => (m.isHeard && !m.isPromised ? { ...m, isHeard: false } : m)))
  }

  /** 받은 순서대로 맨 앞 하나를 꺼낸다 (하던 일이 끝났을 때) */
  shift(staffId: string) {
    const [next, ...rest] = this.list(staffId)
    if (!next) return null
    this.set(staffId, rest)
    return next
  }

  clear(staffId: string) {
    this.lists.delete(staffId)
  }

  private set(staffId: string, list: WaitingMessage<O, A, R>[]) {
    if (list.length) this.lists.set(staffId, list)
    else this.lists.delete(staffId)
  }
}
