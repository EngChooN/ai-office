// 결재 카드에 풀어 보일 '받는 사람·제목·본문·첨부' — 서비스 도구(메일 등) 입력에서 뽑는다 (표시용, 허용 판정에는 쓰지 않는다)
// 비밀값은 가려서 담고, 읽지 못한 칸은 비워 둔다. 메일 외 서비스는 칸 이름을 알 수 없으면 status 'unknown'(= '확인하지 못함')

import { maskSecrets } from './redact.ts'

/** 수정 요청 사유 글자 상한 */
export const REVISION_REASON_MAX = 500
/** 본문 전문 상한 — 결재 기록·폰으로 퍼지니 무한정 담지 않는다 */
export const DETAIL_BODY_MAX = 20_000
const DETAIL_SUBJECT_MAX = 300
export const DETAIL_RECIPIENTS_MAX = 200
export const DETAIL_ATTACH_MAX = 50

export interface ApprovalDetail {
  /** mail: 메일로 보이는 도구 · other: 그 밖의 서비스 */
  kind: 'mail' | 'other'
  /** ok: 받는 사람·본문 중 읽힌 것이 있음 · unknown: 하나도 읽지 못함 → 카드에 "확인하지 못했어요. 원문을 봐 주세요" */
  status: 'ok' | 'unknown'
  recipients: string[]
  /** 받는 사람(받는 사람·참조·숨은 참조)을 읽어 냈는가 — false면 칸에 "확인하지 못했어요" */
  isRecipientKnown: boolean
  cc: string[]
  bcc: string[]
  subject?: string
  body?: string
  /** 본문이 상한에서 잘렸는가 */
  isBodyCut?: boolean
  attachments: string[]
  /** 받는 사람·참조·숨은 참조·첨부의 실제 전체 개수 (위 목록은 상한에서 잘릴 수 있으니 화면은 이 수로 표시) */
  recipientCount: number
  ccCount: number
  bccCount: number
  attachmentCount: number
  /** 받는 사람·참조·숨은 참조·첨부 중 하나라도 상한에서 잘려 목록이 전부가 아님 → 화면은 "일부만 보여요", 승인은 막힘 */
  isTruncated: boolean
}

/** 승인을 막는 이유 코드 (BlockedError.reason) */
export type ApprovalBlockReason = 'recipient_unknown' | 'detail_truncated'

export const APPROVAL_BLOCK_MESSAGE: Record<ApprovalBlockReason, string> = {
  recipient_unknown: '받는 사람을 확인하지 못해 허락할 수 없어요. 원문을 확인하거나 수정을 요청해 주세요.',
  detail_truncated: '받는 사람이나 첨부가 너무 많아 전부 보여 드릴 수 없어요. 전부 확인할 수 없는 결재는 허락할 수 없어요.',
}

/** 이 결재를 허락(승인)해도 되는가 — 막아야 하면 이유 코드, 괜찮으면 null. 반려·수정 요청에는 쓰지 않는다. detail이 없는 결재(메일·서비스 보내기가 아닌 것)는 null */
export function approvalBlockReason(detail: ApprovalDetail | null | undefined): ApprovalBlockReason | null {
  if (!detail) return null
  if (detail.status === 'unknown' || !detail.isRecipientKnown) return 'recipient_unknown'
  if (detail.isTruncated || detail.isBodyCut) return 'detail_truncated'
  return null
}

const TO_KEYS = ['to', 'recipients', 'recipient', 'to_addresses', 'toAddresses', 'to_address', 'email', 'emails', 'receiver', 'receivers', 'address']
const CC_KEYS = ['cc', 'cc_addresses', 'ccAddresses']
const BCC_KEYS = ['bcc', 'bcc_addresses', 'bccAddresses']
const SUBJECT_KEYS = ['subject', 'title']
const BODY_KEYS = ['body', 'text', 'html', 'content', 'message', 'plain_text', 'plainText', 'body_text']
const ATTACH_KEYS = ['attachments', 'attachment', 'files', 'file_paths', 'attachment_paths', 'attachmentPaths']

const isMailTool = (toolName: string) => /mail|outlook|smtp/i.test(toolName)
/** 보내는 동작인가 (읽기·검색 도구에는 카드를 만들지 않는다) */
const isSendLike = (toolName: string) => /send|reply|forward|draft|post|compose|create_message|publish/i.test(toolName)

function pick(o: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]
  return undefined
}

/** 주소 한 칸: 문자열("a@b.com, c@d.com"·"이름 <a@b.com>")·배열·{email,name} 객체 */
function listOf(v: unknown): string[] {
  const out: string[] = []
  const walk = (x: unknown) => {
    if (typeof x === 'string') {
      for (const part of x.split(/[,;\n]/)) {
        const s = part.trim()
        if (s) out.push(s)
      }
    } else if (Array.isArray(x)) x.forEach(walk)
    else if (x && typeof x === 'object') {
      const o = x as Record<string, unknown>
      const email = pick(o, ['email', 'address', 'emailAddress', 'mail'])
      const name = pick(o, ['name', 'displayName'])
      if (typeof email === 'string') out.push(typeof name === 'string' && name ? `${name} <${email}>` : email)
      else if (o.emailAddress && typeof o.emailAddress === 'object') walk(o.emailAddress)
    }
  }
  walk(v)
  return out
}

function attachNames(v: unknown): string[] {
  const out: string[] = []
  const walk = (x: unknown) => {
    if (typeof x === 'string') {
      const s = x.trim()
      if (s) out.push(s.split(/[\\/]/).pop() || s)
    } else if (Array.isArray(x)) x.forEach(walk)
    else if (x && typeof x === 'object') {
      const o = x as Record<string, unknown>
      const n = pick(o, ['filename', 'fileName', 'name', 'path', 'file_path'])
      if (typeof n === 'string') walk(n)
    }
  }
  walk(v)
  return out
}

const text = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

/** 도구 입력에서 결재 카드용 정리본을 뽑는다. 보내는 서비스 도구가 아니거나 입력이 객체가 아니면 null (카드는 평소대로) */
export function approvalDetailOf(toolName: string, input: unknown): ApprovalDetail | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const isService = toolName.startsWith('mcp__')
  if (!isService && !isMailTool(toolName)) return null
  const kind: ApprovalDetail['kind'] = isMailTool(toolName) ? 'mail' : 'other'
  if (!isSendLike(toolName)) return null
  const o = input as Record<string, unknown>

  const to = listOf(pick(o, TO_KEYS))
  const cc = listOf(pick(o, CC_KEYS))
  const bcc = listOf(pick(o, BCC_KEYS))
  const subjectRaw = text(pick(o, SUBJECT_KEYS))
  const bodyRaw = text(pick(o, BODY_KEYS))
  const attachments = attachNames(pick(o, ATTACH_KEYS))

  const recipients = to.slice(0, DETAIL_RECIPIENTS_MAX).map((s) => maskSecrets(s))
  const isRecipientKnown = to.length + cc.length + bcc.length > 0
  const isBodyCut = bodyRaw.length > DETAIL_BODY_MAX
  const detail: ApprovalDetail = {
    kind,
    status: isRecipientKnown || bodyRaw || subjectRaw ? 'ok' : 'unknown',
    recipients,
    isRecipientKnown,
    cc: cc.slice(0, DETAIL_RECIPIENTS_MAX).map((s) => maskSecrets(s)),
    bcc: bcc.slice(0, DETAIL_RECIPIENTS_MAX).map((s) => maskSecrets(s)),
    attachments: attachments.slice(0, DETAIL_ATTACH_MAX).map((s) => maskSecrets(s)),
    recipientCount: to.length,
    ccCount: cc.length,
    bccCount: bcc.length,
    attachmentCount: attachments.length,
    isTruncated: to.length > DETAIL_RECIPIENTS_MAX || cc.length > DETAIL_RECIPIENTS_MAX || bcc.length > DETAIL_RECIPIENTS_MAX || attachments.length > DETAIL_ATTACH_MAX,
  }
  if (subjectRaw) detail.subject = maskSecrets(subjectRaw.slice(0, DETAIL_SUBJECT_MAX))
  if (bodyRaw) {
    detail.body = maskSecrets(bodyRaw.slice(0, DETAIL_BODY_MAX))
    if (isBodyCut) detail.isBodyCut = true
  }
  return detail
}
