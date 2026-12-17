/** 업데이트 소식 창을 지금 어떻게 할지 — open: 띄운다 · markSeen: 띄우지 않고 이번 버전을 본 것으로 적는다 · wait: 나중에 다시 본다 */
export type WhatsNewAction = 'open' | 'markSeen' | 'wait'

export interface WhatsNewInput {
  isLoaded: boolean
  isOnboarded: boolean
  /** 코치마크·튜토리얼 선택·튜토리얼이 진행 중 — 겹치지 않게 끝난 뒤로 미룬다 */
  isBusy: boolean
  /** 이 기기에서 마지막으로 본 버전 (처음이면 null) */
  seen: string | null
  version: string
  hasRelease: boolean
}

export function whatsNewAction(i: WhatsNewInput): WhatsNewAction {
  if (!i.isLoaded) return 'wait'
  // 시작 마법사부터 하는 사람(새로 설치)은 소식이 아니라 첫 실행 안내를 본다 — 이번 버전은 본 것으로 둔다
  if (!i.isOnboarded) return 'markSeen'
  // 소식 글이 없는 버전이라도 1.x에서 올라온 사람에게는 2.0 창(글이 아니라 일곱 항목)을 보여 준다
  if (i.seen === i.version || (!i.hasRelease && !isFromV1(i.seen, i.version))) return 'markSeen'
  return i.isBusy ? 'wait' : 'open'
}

/**
 * 2.0 개편 창(일곱 항목)을 보여 줄지 — 1.x(본 버전 기록이 없던 옛 버전 포함)에서 2.x로 올라온 사람만.
 * 2.0.0 안내를 이미 본 사람은 2.0.1부터 그 버전의 소식 글을 본다
 */
export const isFromV1 = (seen: string | null, version: string) => /^2\./.test(version) && (seen === null || /^[01]\./.test(seen))
