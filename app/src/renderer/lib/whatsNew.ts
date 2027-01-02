import { isBefore22 } from './newsTour.ts'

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
  /** 처음 PC와 이어진 새 폰 — '휴대폰에서는 이렇게 써요' 한 장이 대신 뜬다 (lib/phoneIntro.ts) */
  isNewPhone?: boolean
}

export function whatsNewAction(i: WhatsNewInput): WhatsNewAction {
  if (!i.isLoaded) return 'wait'
  // 시작 마법사부터 하는 사람(새로 설치)은 소식이 아니라 첫 실행 안내를 본다 — 이번 버전은 본 것으로 둔다
  if (!i.isOnboarded) return 'markSeen'
  // 새로 연결한 폰은 연결 직후 한 장만 띄운다 — 두 창이 연달아 뜨지 않게 이번 버전은 본 것으로 (기획 11-4)
  if (i.isNewPhone) return 'markSeen'
  // 소식 글이 없는 버전이라도 새 사무실(2.1)이나 새 기능(2.2)을 처음 보는 사람에게는 안내를 보여 준다
  if (i.seen === i.version || (!i.hasRelease && !isBefore21(i.seen, i.version) && !isBefore22(i.seen, i.version))) return 'markSeen'
  return i.isBusy ? 'wait' : 'open'
}

/** 새 사무실 안내(2.1)를 보여 줄지 — 2.1보다 앞선 버전(본 버전 기록이 없던 옛 버전 포함)에서 올라온 사람. 이미 본 사람은 그 버전의 소식 글을 본다 */
export const isBefore21 = (seen: string | null, version: string) => /^2\.[1-9]/.test(version) && (seen === null || /^([01]|2\.0)\./.test(seen))
