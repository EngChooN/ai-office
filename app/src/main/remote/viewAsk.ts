// 다른 PC의 '화면 보기' 요청을 어디서 물을지 정한다: 평소엔 네이티브 상자, 연결 안내 창이 열려 있으면(보류) 창 안에서
// electron을 쓰지 않는다 — scripts/viewAsk.test.mts가 가짜 상자로 그대로 돌린다

export interface ViewAskSlot {
  id: string
  label: string
}

export interface ViewAskDeps {
  /** 이 슬롯이 아직 허락을 기다리는지 (단일 출처는 AuthGuard — 창 안에서 정했거나 슬롯이 사라졌으면 false) */
  isPending(slotId: string): boolean
  /** 시스템 알림 — 보류 중에도 띄운다 */
  notify(slot: ViewAskSlot): void
  /** 네이티브 상자를 띄우고 허락(true)·거절(false)을 받는다 */
  ask(slot: ViewAskSlot): Promise<boolean>
  decide(slotId: string, isAllowed: boolean): void
}

export class ViewAsk {
  private deps: ViewAskDeps
  private isHeld = false
  /** 슬롯마다 마지막 요청 하나 — 객체가 곧 그 요청의 신분이다 (창 안에서 정한 뒤 다시 온 요청에 옛 상자의 답이 붙지 않게) */
  private asks = new Map<string, { slot: ViewAskSlot; isShown: boolean }>()

  constructor(deps: ViewAskDeps) {
    this.deps = deps
  }

  /** 새 요청이 왔다 (대기에 새로 들어갔을 때만 불린다) */
  request(slot: ViewAskSlot) {
    this.asks.set(slot.id, { slot, isShown: false })
    this.deps.notify(slot)
    if (!this.isHeld) this.showWaiting()
  }

  /** 보류를 켜고 끈다. 끄면 아직 정하지 않은 요청을 그때 네이티브 상자로 묻는다 */
  hold(isHeld: boolean) {
    this.isHeld = isHeld
    if (!isHeld) this.showWaiting()
  }

  /** 이 요청을 지금 네이티브 상자가 묻고 있는지 */
  isBoxOpen(slotId: string): boolean {
    return this.asks.get(slotId)?.isShown === true && this.deps.isPending(slotId)
  }

  private showWaiting() {
    for (const [id, ask] of [...this.asks]) {
      if (!this.deps.isPending(id)) this.asks.delete(id)
      else if (!ask.isShown) void this.show(ask)
    }
  }

  private async show(ask: { slot: ViewAskSlot; isShown: boolean }) {
    const { id } = ask.slot
    ask.isShown = true
    try {
      const isAllowed = await this.deps.ask(ask.slot)
      // 상자가 떠 있는 동안 창 안에서 이미 정했거나 새 요청으로 바뀌었으면 이 답은 버린다
      if (this.asks.get(id) !== ask) return
      this.asks.delete(id)
      if (this.deps.isPending(id)) this.deps.decide(id, isAllowed)
    } catch {
      // 상자를 못 띄웠다 — 요청은 대기로 남기고 다음에 보류가 풀릴 때 다시 묻는다
      ask.isShown = false
    }
  }
}
