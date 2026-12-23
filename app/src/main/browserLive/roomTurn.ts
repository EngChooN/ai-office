// 방 브라우저의 차례: 한 번에 직원 한 명만 조작하고 나머지는 온 순서대로 기다린다. 크롬 없이 시험할 수 있는 순수 로직.
// 대표가 만지는 동안(pause)에는 아무도 못 쓰지만, 쥐고 있던 직원의 차례는 그대로라 대표가 손을 떼면 이어서 한다

/**
 * free: 바로 써도 된다 · waited: 대표가 화면을 바꿨다 · turn: 방 브라우저 차례지만 지금 화면을 아직 보지 않았다
 * closed: 방 브라우저가 닫혀 이제 자기 브라우저를 쓴다 · cancelled: 기다리다 멈췄다
 */
export type Wait = 'free' | 'waited' | 'turn' | 'closed' | 'cancelled'

/** 다른 직원이 기다리는데 이만큼 브라우저를 안 쓰면 넘긴다 — 서로를 기다리다 영원히 멈추지 않게 하는 마지막 장치 */
export const HOLD_IDLE_MS = 3 * 60_000

interface Waiter {
  staffId: string
  done: (r: Wait) => void
}

interface RoomTurnHooks {
  /** 쥔 직원이 바뀌었다 (놓은 순간 직원 도구를 뗀다) */
  released(staffId: string): void
  changed(): void
  /** 쥔 직원이 브라우저 결재를 기다리는 중인가 — 대표를 기다리는 것이라 넘기지 않는다 */
  isAsking(staffId: string): boolean
}

export class RoomTurn {
  private readonly hooks: RoomTurnHooks
  private readonly holdIdleMs: number
  holder: string | null = null
  private isPaused = false
  /** 지금 화면을 실제로 본 직원. 대표가 바꾸거나 다른 직원에게 넘어가면 다시 봐야 한다 */
  private seen = new Set<string>()
  /** 화면이 바뀌었을 수 있을 때마다 1씩 */
  changes = 0
  private queue: Waiter[] = []
  /** 지금 답변에서 이 방 브라우저를 쓴 직원들 */
  private users = new Set<string>()
  private usedAt = 0
  private timer: NodeJS.Timeout | null = null

  constructor(hooks: RoomTurnHooks, holdIdleMs = HOLD_IDLE_MS) {
    this.hooks = hooks
    this.holdIdleMs = holdIdleMs
  }

  /** 기다리는 직원 (온 순서) */
  get waiting(): string[] {
    return [...new Set(this.queue.map((w) => w.staffId))]
  }

  /** 도구를 쓰기 전에 wait를 거쳐야 하나 */
  needs(staffId: string) {
    return this.isPaused || this.holder !== staffId || !this.seen.has(staffId)
  }

  wait(staffId: string, signal: AbortSignal): Promise<Wait> {
    if (signal.aborted) return Promise.resolve('cancelled')
    const canGo = !this.isPaused && (this.holder === staffId || (!this.holder && !this.queue.length))
    if (canGo) return Promise.resolve(this.grant(staffId))
    return new Promise((resolve) => {
      const waiter: Waiter = {
        staffId,
        done: (r) => {
          this.queue = this.queue.filter((w) => w !== waiter)
          signal.removeEventListener('abort', cancel)
          resolve(r)
        },
      }
      const cancel = () => {
        waiter.done('cancelled')
        this.hooks.changed()
      }
      signal.addEventListener('abort', cancel)
      this.queue.push(waiter)
      this.watchHold()
      this.hooks.changed()
    })
  }

  /** 이 직원이 지금 화면을 봤다 (차례를 받은 것만으로는 본 것이 아니다) */
  saw(staffId: string) {
    this.seen.add(staffId)
  }

  /** 쥔 직원의 도구가 움직였다 */
  touch() {
    this.usedAt = Date.now()
  }

  /** 차례를 놓는다 (맡기고 기다림·답변 끝·멈춤) */
  release(staffId: string) {
    if (this.holder !== staffId) return
    this.holder = null
    this.hooks.released(staffId)
    this.next()
    this.hooks.changed()
  }

  /** 답변이 끝났거나 떠났다 — 남은 기다림도 거둔다 */
  leave(staffId: string) {
    this.users.delete(staffId)
    const left = this.queue.filter((w) => w.staffId === staffId)
    for (const w of left) w.done('cancelled')
    if (this.holder === staffId) this.release(staffId)
    else if (left.length) this.hooks.changed()
  }

  /** 대표가 만지기 시작했다 */
  pause() {
    this.isPaused = true
  }

  /** 대표가 화면을 바꿨다 (내려 보기만 한 것은 아니다) */
  userChanged() {
    this.changes++
    this.seen.clear()
  }

  /** 대표가 손을 뗐다: 쥐고 있던 직원, 없으면 맨 앞에서 기다리던 직원부터 */
  resume() {
    this.isPaused = false
    this.touch()
    this.next()
    this.watchHold()
  }

  /** 방 브라우저를 닫았다. 닫힌 것을 아직 모르는 직원(쓰던 중이지만 기다리지는 않던)을 돌려준다 */
  close(): string[] {
    const { holder } = this
    const told = new Set(this.waiting)
    const untold = [...this.users].filter((id) => !told.has(id))
    this.holder = null
    this.isPaused = false
    this.userChanged()
    this.users.clear()
    if (holder) this.hooks.released(holder)
    for (const w of [...this.queue]) w.done('closed')
    this.watchHold()
    return untold
  }

  private grant(staffId: string): Wait {
    const isNew = this.holder !== staffId
    if (isNew) {
      // 놓았다가 그대로 다시 잡았으면 본 것이 이어지고, 다른 직원이 본 것은 이제 옛 화면이다
      this.changes++
      for (const id of this.seen) if (id !== staffId) this.seen.delete(id)
    }
    const r = this.seen.has(staffId) ? 'free' : 'turn'
    this.holder = staffId
    this.users.add(staffId)
    this.touch()
    // 도구 여러 개를 한꺼번에 부른 직원은 모두 풀어 준다
    for (const w of this.queue.filter((x) => x.staffId === staffId)) w.done(r)
    this.watchHold()
    if (isNew) this.hooks.changed()
    return r
  }

  private next() {
    if (this.isPaused || !this.queue.length) return
    const first = this.holder ?? this.queue[0].staffId
    if (this.queue.some((w) => w.staffId === first)) this.grant(first)
  }

  private watchHold() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    if (this.isPaused || !this.holder || !this.queue.length) return
    this.timer = setTimeout(() => {
      const { holder } = this
      if (holder && !this.isPaused && this.queue.length && Date.now() - this.usedAt >= this.holdIdleMs && !this.hooks.isAsking(holder)) return this.release(holder)
      this.watchHold()
    }, Math.max(this.holdIdleMs - (Date.now() - this.usedAt), Math.min(this.holdIdleMs, 5000)))
    this.timer.unref()
  }
}
