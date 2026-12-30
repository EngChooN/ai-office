// 바탕화면 비서가 "어느 PC의 비서"를 보여 줄지 정한다 — 다른 PC 화면을 보고 있으면 그 PC의 스냅샷·단체방 글·호출을, 아니면 이 PC 것을.
// Electron을 직접 부르지 않는다 (scripts/petSource.test.mts가 가짜로 돌린다). 이 PC 설정(캐릭터 켜기·크기·투명도)은 늘 이 PC 것이다 — 여기는 내용만 바꾼다

import type { OfficeSnapshot } from '../shared/types'

export interface PetSourceDeps {
  /** 지금 보고 있는 PC ('self' = 이 PC, 아니면 워크스페이스 id) */
  target(): 'self' | string
  localSnapshot(): OfficeSnapshot
  /** 보고 있는 PC에 호출 (끊김·허락 전엔 쓰기를 거절한다) */
  call(workspaceId: string, method: string, args: unknown[]): Promise<unknown>
  /** 바탕화면 비서 창들에 이벤트를 보낸다 */
  sendToPet(channel: string, payload: unknown): void
}

/** 비서 옆 작은 창(앱 화면)도 앱 창처럼 받는 이벤트 → 채널 */
const APP_EVENTS = { chat: 'office:onChat', log: 'office:onLog', memoChanged: 'office:onMemoChanged' } as const

export function createPetSource(deps: PetSourceDeps) {
  /** 보고 있는 원격 PC의 마지막 스냅샷 (누구 것인지 함께 — 다른 PC로 옮겨 가면 버린다) */
  let remote: { id: string; snapshot: OfficeSnapshot } | null = null

  const isRemote = () => deps.target() !== 'self'

  /** 지금 보는 PC의 스냅샷을 새로 받아 비서 창들에 보낸다. 받는 사이 다른 PC로 옮겨 갔으면 버린다 */
  const refresh = async () => {
    const id = deps.target()
    if (id === 'self') {
      deps.sendToPet('office:onSnapshot', deps.localSnapshot())
      return
    }
    try {
      const snapshot = (await deps.call(id, 'snapshot', [])) as OfficeSnapshot
      if (deps.target() !== id || !snapshot) return
      remote = { id, snapshot }
      deps.sendToPet('office:onSnapshot', snapshot)
    } catch {
      // 못 받으면 이전 값을 두고 다음 이벤트·전환 때 다시 받는다
    }
  }

  return {
    isRemote,
    /** 결재·질문 확인이 읽는 직원 목록의 출처 */
    snapshot(): OfficeSnapshot {
      const id = deps.target()
      return id !== 'self' && remote?.id === id ? remote.snapshot : deps.localSnapshot()
    },
    /** 보는 PC가 바뀌었다 — 비서 창이 그 PC 것으로 다시 그려지게 */
    onSwitch() {
      remote = null
      void refresh()
    },
    /** 워크스페이스 글(이벤트·다시 읽기 요청) — 보는 PC 것만 받는다 */
    onMessage(workspaceId: string, msg: unknown) {
      if (workspaceId !== deps.target() || !msg || typeof msg !== 'object') return
      const m = msg as { type?: unknown; name?: unknown; data?: unknown }
      if (m.type === 'resync') return void refresh()
      if (m.type !== 'event') return
      if (m.name === 'snapshot' && m.data) {
        remote = { id: workspaceId, snapshot: m.data as OfficeSnapshot }
        deps.sendToPet('office:onSnapshot', m.data)
      } else if (typeof m.name === 'string' && m.name in APP_EVENTS) deps.sendToPet(APP_EVENTS[m.name as keyof typeof APP_EVENTS], m.data)
    },
    /** 비서 창이 부른 office:* 를 보는 PC로 */
    call: (method: string, args: unknown[]) => deps.call(deps.target(), method, args),
  }
}

export type PetSource = ReturnType<typeof createPetSource>
