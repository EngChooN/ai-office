import type { ViewerItem } from './image-viewer'

// 사진 크게 보기의 목록 계산 (화면 없이 시험할 수 있게 따로 뺐다)

/** 같은 사진 자리: 같은 첨부라도 다른 메시지에 올라왔으면 다른 자리 */
export const isSameViewerItem = (a: ViewerItem, b: ViewerItem) => a.attachment.id === b.attachment.id && a.messageId === b.messageId

/** 목록에서 누른 사진의 자리 — 메시지를 알면 그 메시지의 것으로 (같은 사진이 여러 메시지에 있을 때 엉뚱한 자리로 열리지 않게). 없으면 -1 */
export function viewerIndexOf(items: readonly ViewerItem[], attachmentId: string, messageId?: number): number {
  const exact = messageId == null ? -1 : items.findIndex((x) => x.attachment.id === attachmentId && x.messageId === messageId)
  return exact >= 0 ? exact : items.findIndex((x) => x.attachment.id === attachmentId)
}

/** 열어 둔 채 목록이 바뀌었을 때(이전 대화를 더 불러옴·새 사진) 보던 사진의 새 자리. 목록에서 빠졌으면 -1 */
export const reindexViewer = (next: readonly ViewerItem[], current: ViewerItem) => next.findIndex((x) => isSameViewerItem(x, current))
