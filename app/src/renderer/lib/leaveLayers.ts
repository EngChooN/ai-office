// 글 속 화면 링크를 눌러 다른 화면으로 갈 때, 뒤 화면을 가리는 창을 닫는 명부 (lib/openView).
// 창(components/ui/dialog)과 직원 패널이 열려 있는 동안 스스로 올린다. 쓰던 글이 있으면 먼저 묻고, '계속 쓰기'면 이동하지 않는다
import { useEffect, useRef } from 'react'

export interface LeaveLayer {
  /** 지금 뒤 화면을 가리고 있는지 */
  isCovering(): boolean
  /** 닫으면 사라지는 쓰던 글이 있는지 */
  isDirty(): boolean
  close(): void
}

const layers = new Set<LeaveLayer>()

export function addLeaveLayer(layer: LeaveLayer): () => void {
  layers.add(layer)
  return () => void layers.delete(layer)
}

export function useLeaveLayer(isOpen: boolean, layer: LeaveLayer) {
  const latest = useRef(layer)
  useEffect(() => {
    latest.current = layer
  })
  useEffect(() => {
    if (!isOpen) return
    return addLeaveLayer({ isCovering: () => latest.current.isCovering(), isDirty: () => latest.current.isDirty(), close: () => latest.current.close() })
  }, [isOpen])
}

let isAsking = false
/** '닫을까요?'를 묻는 중인지 — 묻는 창이 초점을 가져가도 뒤 창이 '바깥 누름'으로 닫히거나 또 묻지 않게 (ui/dialog · WorkDialog) */
export const isAskingLeave = () => isAsking

/** none: 가린 것이 없었다 · left: 모두 닫았다 · kept: 대표가 계속 쓰기를 골랐다 · busy: 처리 중이라 닫히지 않는 창이 있다 */
export type LeaveResult = 'none' | 'left' | 'kept' | 'busy'

/** 가리는 것을 나중에 열린 것부터 닫는다. settle: 닫힘이 화면에 반영되기를 기다린다 */
export async function leaveAll(ask: () => Promise<boolean>, settle: () => Promise<void>): Promise<LeaveResult> {
  let hasClosed = false
  for (const layer of [...layers].reverse()) {
    if (!layers.has(layer) || !layer.isCovering()) continue
    if (layer.isDirty()) {
      isAsking = true
      const ok = await ask().finally(() => (isAsking = false))
      if (!ok) return 'kept'
    }
    layer.close()
    await settle()
    if (layers.has(layer) && layer.isCovering()) return 'busy'
    hasClosed = true
  }
  return hasClosed ? 'left' : 'none'
}
