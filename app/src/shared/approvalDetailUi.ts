// 결재 카드 '받는 사람·본문 풀어 보이기' 화면 판단 — 화면 밖 순수 함수 (scripts/approvalDetailUi.test.mts)
// 값은 approvalDetail.ts가 이미 비밀값을 가려 담아 온다. 여기서는 읽지 못한 칸을 지어내 채우지 않는다

import type { ApprovalBlockReason, ApprovalDetail } from './approvalDetail.ts'
import { REVISION_REASON_MAX, approvalBlockReason } from './approvalDetail.ts'
import { t, type Lang, type TKey } from './i18n/index.ts'

/** 받는 사람이 이보다 많으면 앞의 몇 명만 보이고 [외 N명 펼치기] */
export const RECIPIENTS_FOLDED = 3

/** 칸마다 실제 전체 수 — 목록은 상한(200명·50개)에서 잘릴 수 있으니 전체 수를 쓴다. 전체 수가 없던 예전 결재는 목록 길이 */
export function detailCounts(d: ApprovalDetail): { to: number; cc: number; bcc: number; attach: number } {
  return { to: d.recipientCount ?? d.recipients.length, cc: d.ccCount ?? d.cc.length, bcc: d.bccCount ?? d.bcc.length, attach: d.attachmentCount ?? d.attachments.length }
}

/** 받는 사람·참조·숨은 참조를 모두 합친 인원 (실제 전체 수) */
export const detailPeople = (d: ApprovalDetail) => {
  const c = detailCounts(d)
  return c.to + c.cc + c.bcc
}

/** 받는 사람을 확인하지 못했는가 — 이때는 받는 사람 칸에 주의를 띄우고 원문을 펼쳐 둔다. 허락 잠금은 approvalLock이 정한다 */
export const isRecipientUnknown = (d: ApprovalDetail) => approvalBlockReason(d) === 'recipient_unknown'

/** 허락 잠금 까닭: 받는 사람 미확인 · 목록 생략(받는 사람·참조·첨부가 상한을 넘음) · 본문 잘림 */
export type ApprovalLockKind = 'recipientUnknown' | 'listCut' | 'bodyCut'

/** [보내기 허락]을 잠글지와 그 까닭 — 판정은 뒤쪽과 같은 approvalBlockReason 한 군데. 잠그지 않으면 null ([고쳐 달라]·[그냥 반려]는 언제나 된다) */
export function approvalLock(d: ApprovalDetail | null | undefined): { reason: ApprovalBlockReason; kind: ApprovalLockKind } | null {
  const reason = approvalBlockReason(d)
  if (!reason || !d) return null
  if (reason === 'recipient_unknown') return { reason, kind: 'recipientUnknown' }
  return { reason, kind: d.isTruncated ? 'listCut' : 'bodyCut' }
}

/** 잠금 안내 문구 (버튼 근처·뒤쪽이 막았을 때 같은 글) */
export function approvalLockText(kind: ApprovalLockKind, lang?: Lang): string {
  return t(`approvalDetail.block.${kind}` as TKey, {}, lang)
}

/** 목록이 상한에서 잘렸을 때 '200명까지만 보여 드려요(전체 201명)' — 안 잘렸으면 null */
export function cutNote(shown: number, total: number, unit: 'people' | 'files', lang?: Lang): string | null {
  if (total <= shown) return null
  return t(unit === 'people' ? 'approvalDetail.cut.people' : 'approvalDetail.cut.files', { shown, total }, lang)
}

/** 결재 제목 한 줄 (컴퓨터용 글 대신 사람 말): '휴무 안내 · 3명에게 메일 발송' · '메일 발송 · 3명' · '휴무 안내 · 메일 발송' · '메일 발송' */
export function detailHeadline(d: ApprovalDetail, lang?: Lang): string {
  const pre: string = d.kind === 'mail' ? 'approvalDetail.head.mail' : 'approvalDetail.head.other'
  const subject = d.status === 'unknown' ? '' : (d.subject ?? '').replace(/\s+/g, ' ').trim()
  const n = isRecipientUnknown(d) ? 0 : detailPeople(d)
  const shape = subject ? (n ? 'subjectTo' : 'subject') : n ? 'to' : 'bare'
  return t(`${pre}.${shape}` as TKey, { subject, n }, lang)
}

/** 받는 사람 목록에서 지금 보일 줄과 접힌 인원. hidden은 펼치면 실제로 더 보이는 줄 수(목록에 담긴 것만) — 상한 밖 인원은 세지 않는다 */
export function visibleRecipients<T>(list: readonly T[], isOpen: boolean, limit = RECIPIENTS_FOLDED): { shown: T[]; hidden: number; isFoldable: boolean } {
  const isFoldable = list.length > limit
  if (!isFoldable || isOpen) return { shown: [...list], hidden: 0, isFoldable }
  return { shown: list.slice(0, limit), hidden: list.length - limit, isFoldable }
}

/** '김하나 <hana@example.com>' → 이름·주소로 나눈다. 꺾쇠가 없으면 통째로 주소 */
export function splitAddress(s: string): { name: string; addr: string } {
  const m = /^\s*"?([^"<]*?)"?\s*<([^<>]+)>\s*$/.exec(s)
  if (m && m[1]) return { name: m[1].trim(), addr: m[2].trim() }
  if (m) return { name: '', addr: m[2].trim() }
  return { name: '', addr: s.trim() }
}

/** 고칠 점 입력칸 상태: 글자 수·보낼 수 있는가 (빈칸·공백만이면 잠금, 상한 넘으면 잠금) */
export function revisionInput(text: string): { length: number; max: number; canSend: boolean } {
  const length = text.length
  return { length, max: REVISION_REASON_MAX, canSend: text.trim().length > 0 && length <= REVISION_REASON_MAX }
}
