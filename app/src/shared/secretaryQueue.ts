// 비서에게 연달아 물을 때의 대기 줄 — electron 없음 (scripts/secretaryQueue.test.mts)
import type { Attachment } from './types.ts'
import type { AttachDropped } from './secretaryAttach.ts'

// 줄은 main(Secretary)이 하나만 갖고, 화면은 스냅샷의 queued(대기 중인 'me' 메시지 id, 순서대로)로 '차례 기다림 · n번째'를 그린다

/** 밀린 질문 한도 (답하는 중인 질문은 빼고) — 꽉 차면 질문을 받지 않고 입력창에 남긴다 */
export const QUEUE_MAX = 3

/** 질문 하나 글자 상한 — 받을 때 자르고, 합친 질문도 이 안이어야 한다 (한리뷰) */
export const ASK_TEXT_MAX = 4000

export interface QueuedAsk {
  /** 화면에 이미 보이는 'me' 메시지 id */
  msgId: number
  text: string
  /** 휴대폰(원격)에서 온 질문 — 원격 제한(①)을 그 질문의 답에도 건다 */
  remote: boolean
  /** 이 질문에 붙인 파일 (저장소에서 다시 찾은 것만 — shared/secretaryAttach) */
  attachments?: Attachment[]
  /** 말한 창의 이름 — 비서에게만 들려준다 */
  place?: string
  /** 답하는 중인 비서에게 이미 들려줬다 — 먼저 답하면 줄에서 빠지고, 아니면 제 차례에 답한다 */
  isHeard?: boolean
}

/** dropped: 붙인 파일 중 크기·개수 상한으로 뺀 것 (없으면 생략) */
export type SecretaryAskResult = { ok: true; dropped?: AttachDropped[] } | { ok: false; reason: 'full' | 'rate' | 'empty' }

/** 대기 몇 번째인지 (1부터). 대기 중이 아니면 0 */
export const queuePosition = (queued: readonly number[], msgId: number) => queued.indexOf(msgId) + 1

/** 합친 질문 본문: 머리말 + "1. …" 줄. 머리말은 부르는 쪽 언어로 */
export const mergedText = (texts: readonly string[], intro: string) => [intro, ...texts.map((x, i) => `${i + 1}. ${x}`)].join('\n')

export class AskQueue {
  private items: QueuedAsk[] = []

  get size() {
    return this.items.length
  }

  get isFull() {
    return this.items.length >= QUEUE_MAX
  }

  ids(): number[] {
    return this.items.map((x) => x.msgId)
  }

  push(item: QueuedAsk) {
    this.items.push(item)
  }

  /** 답하는 중에 들려줄 말 — 같은 곳(PC·휴대폰)에서 온 글만. 붙인 파일이 있으면 제 차례에 */
  hear(remote: boolean): QueuedAsk[] {
    const fresh = this.items.filter((x) => !x.isHeard && x.remote === remote && !x.attachments?.length)
    for (const x of fresh) x.isHeard = true
    return fresh
  }

  /** 들려준 말에 먼저 답했다 — 줄에서 뺀다. 없으면(취소했거나 모르는 번호) null */
  answered(msgId: number): QueuedAsk | null {
    const i = this.items.findIndex((x) => x.isHeard && x.msgId === msgId)
    return i < 0 ? null : this.items.splice(i, 1)[0]
  }

  /** 새 질문을 시작했다 — 남은 말은 이번 답에서 다시 들려준다 */
  unhear() {
    for (const x of this.items) x.isHeard = false
  }

  /** 끼어들기: 맨 앞에 — 부르는 쪽이 바로 꺼내 답하므로 한도(QUEUE_MAX)를 보지 않는다 */
  pushFirst(item: QueuedAsk) {
    this.items.unshift(item)
  }

  shift(): QueuedAsk | undefined {
    return this.items.shift()
  }

  /** 줄에서 뺀다. 이미 답을 시작했거나(줄에 없으면) false */
  cancel(msgId: number): boolean {
    const before = this.items.length
    this.items = this.items.filter((x) => x.msgId !== msgId)
    return this.items.length < before
  }

  /**
   * 대기 질문 2개 이상을 첫 질문 자리의 한 칸으로 합친다. 휴대폰 질문이 하나라도 있으면 합친 것도 휴대폰 질문 —
   * 원격 제한이 더 엄격한 쪽을 따른다 (PC 질문과 섞어 ①의 차단을 비켜 가지 못하게).
   * 돌려주는 값: 남는 칸(첫 질문 id)과 지울 메시지 id들. 합칠 게 없으면(이미 답을 시작해 1개 이하) null,
   * 합친 글이 질문 글자 상한을 넘으면 'tooLong' — 줄은 그대로 둔다 (잘라서 질문 끝을 잃지 않게)
   */
  merge(intro: string): { kept: QueuedAsk; removed: number[] } | 'tooLong' | null {
    if (this.items.length < 2) return null
    const text = mergedText(this.items.map((x) => x.text), intro)
    if (text.length > ASK_TEXT_MAX) return 'tooLong'
    const [first, ...rest] = this.items
    // 붙인 파일도 한 칸으로 모은다 (질문 하나 상한은 받을 때 이미 걸렀고, 합친 질문은 상한 없이 다 넘긴다 — 대기 최대 QUEUE_MAX개)
    const files = this.items.flatMap((x) => x.attachments ?? [])
    const kept: QueuedAsk = { msgId: first.msgId, text, remote: this.items.some((x) => x.remote), ...(files.length ? { attachments: files } : {}) }
    this.items = [kept]
    return { kept, removed: rest.map((x) => x.msgId) }
  }

  clear() {
    this.items = []
  }
}
