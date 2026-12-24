// 원격 요청 하나를 처리하는 순수 함수 — 서버(HTTPS)와 테스트가 같은 함수를 부른다
// 판단 순서(규격 v1 2-4 · v2 9절): 버전(426) → 잠금 → 인증 → 속도 → 경로·메서드(404·405) → 본문(415·413·400) → 처리
// v1 경로는 아래 4개뿐이다. v2(/v2/*)는 같은 앞단(preflight)을 거친 뒤 service.ts가 처리한다

import type { ReReview, Staff, Task } from '../../shared/types'
import type { AuthGuard } from './auth.ts'
import type { Capabilities } from './capabilities.ts'
import { bearerToken } from './auth.ts'
import { isBlocked } from '../../shared/errors.ts'
import {
  BODY_MAX_BYTES,
  decisionsBody,
  fail,
  findDecision,
  ok,
  parseDecisionBody,
  parseInstructionBody,
  remoteHired,
  statusBody,
  SUPPORTED_VERSIONS,
  type RemoteResponse,
} from './protocol.ts'

/** 원격이 사무실에 할 수 있는 일 전부 (이 밖의 Office 기능은 타입으로도 닿지 않는다) */
export interface RemoteOfficePort {
  view(): { staff: Staff[]; tasks: Task[] }
  /** 업무별 '재검토 필요' — 상태 응답 때만 부른다(git을 읽어 비동기). 없으면 모두 판단 불가 */
  reReviews?(): Promise<Record<string, ReReview>>
  /** 처리했으면 true (이미 끝난 결정이면 false → 409). 승인을 막아야 하는 결재(받는 사람 미확인·생략)면 BlockedError를 던진다 → 422 blocked */
  decide(approvalId: string, allow: boolean): boolean
  answerQuestion(approvalId: string, answers: Record<string, string>): boolean
  reviewPlan(taskId: string, isApproved: boolean, feedback: string): boolean
  instruct(staffId: string, text: string): void
}

export interface RemoteRequest {
  method: string
  /** 경로 (쿼리 문자열 포함일 수 있음 — 상태 요청의 doneLimit만 읽는다) */
  url: string
  authorization?: string
  contentType?: string
  /** v2 같은 요청 다시 보내기 키 (헤더 Idempotency-Key) */
  idempotencyKey?: string
  /** v2 화면이 이 요청에 실은 능력 (헤더 X-Office-Capabilities, remote/capabilities.ts). 없으면 예전 폰 */
  capabilities?: Capabilities
  ip: string
  body: Buffer | null
  /** 읽는 도중 16KB를 넘었으면 true (나머지는 버렸다) */
  isBodyTooLarge?: boolean
  /** 서버가 본문을 읽기 전에 앞단(preflight)을 이미 통과시켰으면 true — 다시 세지 않는다(속도 제한·실패 횟수) */
  isPrechecked?: boolean
}

export interface RemoteContext {
  guard: AuthGuard
  office: RemoteOfficePort
  serverVersion: string
  now: number
  /** 앱이 켜지는 중·끝나는 중이면 false → 503 */
  isReady: boolean
}

/** 브라우저 보기·조작. 휴대폰은 직원·방 브라우저 모두, 화면 보기를 허락받은 다른 PC는 방 브라우저만 (v2routes·phoneRelay가 거른다) */
export const BROWSER_PATH = '/v2/browser'

/** 피어 토큰이 닿을 수 있는 경로 (허용 목록 — 여기 없으면 403 scope_denied) */
// 첨부 올리기(/v2/attachments)·첨부·결과물 받기(/v2/files·/v2/artifacts)는 '화면 보기' 허락을 받은 열쇠만 — 그 허락 검사는 v2routes가 한다
export const isPeerPathAllowed = (path: string) => path === '/v2/events' || path === '/v2/call' || path === '/v2/attachments' || path === BROWSER_PATH || path.startsWith('/v2/peer/') || /^\/v2\/(files|artifacts)\//.test(path)


const RETRY_SEC_WHEN_UNAVAILABLE = 5
/** 승인 대기 중 휴대폰이 다시 물어볼 간격 (초) */
export const APPROVAL_POLL_SEC = 2
const STATUS_PATH = '/v1/status'
const DECISIONS_PATH = '/v1/decisions'
const INSTRUCTIONS_PATH = '/v1/instructions'
const DECISION_ID = /^\/v1\/decisions\/([^/]{1,300})$/

type Route = { name: 'status' | 'decisions' | 'instruction' } | { name: 'decision'; id: string } | null

function route(path: string): { route: Route; allow: string } {
  if (path === STATUS_PATH) return { route: { name: 'status' }, allow: 'GET' }
  if (path === DECISIONS_PATH) return { route: { name: 'decisions' }, allow: 'GET' }
  if (path === INSTRUCTIONS_PATH) return { route: { name: 'instruction' }, allow: 'POST' }
  const m = path.match(DECISION_ID)
  if (m) {
    try {
      return { route: { name: 'decision', id: decodeURIComponent(m[1]) }, allow: 'POST' }
    } catch {
      return { route: null, allow: '' }
    }
  }
  return { route: null, allow: '' }
}

function readJson(req: RemoteRequest): { value: unknown } | RemoteResponse {
  if (!/^application\/json\b/i.test(req.contentType ?? '')) return fail('unsupported_media_type')
  if (req.isBodyTooLarge || (req.body?.length ?? 0) > BODY_MAX_BYTES) return fail('payload_too_large')
  try {
    return { value: JSON.parse(req.body?.toString('utf8') || '') }
  } catch {
    return fail('invalid_request')
  }
}

/** 모든 경로(v1·v2)가 처음에 거치는 검사. 통과하면 null, 아니면 오류 응답 */
export function preflight(req: Pick<RemoteRequest, 'url' | 'authorization' | 'ip'>, ctx: Pick<RemoteContext, 'guard' | 'now' | 'isReady'>): RemoteResponse | null {
  const { guard, now } = ctx
  const path = req.url.split('?')[0]
  // ② 버전: /v<n>/…인데 지원하지 않는 버전이면 인증 전에 알려 준다 (비밀 정보 없음)
  const version = path.match(/^\/v(\d+)(\/|$)/)
  if (version && !SUPPORTED_VERSIONS.includes(Number(version[1]))) return fail('protocol_unsupported', { supported: SUPPORTED_VERSIONS })
  // ③④ 잠금·인증 (잠금 중이면 맞는 토큰도 auth_locked)
  const auth = guard.check(bearerToken(req.authorization), req.ip, now)
  if (!auth.ok) {
    if (auth.code === 'auth_locked') return fail('auth_locked', { retryAt: auth.retryAt })
    // 승인 대기: 휴대폰은 retryAfterSec마다 다시 묻다가 approval_denied·approval_timeout이면 멈춘다 (expiresAt = 승인 마감 시각)
    if (auth.code === 'approval_pending') return fail('approval_pending', { retryAfterSec: APPROVAL_POLL_SEC, ...('expiresAt' in auth && auth.expiresAt !== undefined ? { expiresAt: auth.expiresAt } : {}) })
    return fail(auth.code)
  }
  // 기기 토큰 다시 받기(응답이 끊긴 QR 토큰)는 /v2/call claimDeviceToken만 — 메서드는 v2routes가 본문을 읽고 다시 거른다
  if (auth.isClaimRetry && path !== '/v2/call') return fail('token_revoked')
  // 피어 토큰은 휴대폰 토큰보다 좁다: v1·v2 대부분의 경로는 막고 /v2/events·/v2/peer/*·/v2/call(결재 메서드만, 아래에서 다시 거른다)만 지나간다 (설계서 8-1)
  if (auth.slot !== 'phone' && !isPeerPathAllowed(path)) return { status: 403, headers: {}, body: { protocolVersion: version ? Number(version[1]) : 1, error: 'scope_denied', message: '이 연결로는 할 수 없는 일이에요' } }
  const retryAfterSec = guard.rateLimit(now, auth.slot, auth.phoneId, path === BROWSER_PATH ? 'browser' : 'call')
  if (retryAfterSec !== null) return fail('rate_limited', { retryAfterSec })
  if (!ctx.isReady) return fail('office_unavailable', { retryAfterSec: RETRY_SEC_WHEN_UNAVAILABLE })
  return null
}

/** 휴대폰이 더 달라고 한 완료 개수 (?doneLimit=N). 없거나 이상하면 기본값, 범위는 protocol이 맞춘다 */
function doneLimitOf(url: string): number | undefined {
  const raw = new URLSearchParams(url.split('?')[1] ?? '').get('doneLimit')
  const n = raw && /^\d{1,4}$/.test(raw) ? Number(raw) : NaN
  return Number.isFinite(n) ? n : undefined
}

const BLOCKED_MESSAGE_MAX = 300
/** BlockedError 문장을 응답에 실을 모양으로 (첫 줄만·300자) */
const blockedText = (message: string) => String(message ?? '').split('\n')[0].trim().slice(0, BLOCKED_MESSAGE_MAX)

export function handleRequest(req: RemoteRequest, ctx: RemoteContext): RemoteResponse | Promise<RemoteResponse> {
  const { office, now } = ctx
  const path = req.url.split('?')[0]
  const blocked = preflight(req, ctx)
  if (blocked) return blocked
  // ⑤ 경로·메서드
  const { route: r, allow } = route(path)
  if (!r) return fail('not_found')
  if (req.method !== allow) return fail('method_not_allowed', { allow })

  const { staff, tasks } = office.view()
  if (r.name === 'status') {
    const doneLimit = doneLimitOf(req.url)
    const body = (reReviews: Record<string, ReReview>) => ok(200, statusBody(staff, tasks, ctx.serverVersion, reReviews, doneLimit), now)
    return office.reReviews ? office.reReviews().then(body, () => body({})) : body({})
  }
  if (r.name === 'decisions') return ok(200, decisionsBody(staff, tasks), now)

  // ⑥ 본문
  const json = readJson(req)
  if (!('value' in json)) return json

  if (r.name === 'instruction') {
    const input = parseInstructionBody(json.value)
    if (!input) return fail('invalid_request')
    if (!remoteHired(staff).some((s) => s.id === input.staffId)) return fail('staff_not_found')
    office.instruct(input.staffId, input.text)
    return ok(202, { accepted: true, staffId: input.staffId }, now)
  }

  if (r.name !== 'decision') return fail('not_found')
  const decision = findDecision(r.id, staff, tasks)
  if (!decision) return fail('already_decided')
  const action = parseDecisionBody(json.value, decision)
  if (action === 'invalid_request' || action === 'invalid_action') return fail(action)
  // 요약이 잘려 휴대폰에서 전체를 못 본 결재는 승인하지 못한다 (반려는 안전하므로 받는다)
  if (decision.kind === 'approval' && decision.isTruncated && action.action === 'approve') return fail('review_on_pc')
  // ⑦ 처리 — 데스크톱과 같은 Office 기능을 부른다
  let result: 'approved' | 'rejected' | 'answered' | 'skipped'
  let isHandled: boolean
  if (decision.kind === 'plan') {
    const isApproved = action.action === 'approve'
    isHandled = office.reviewPlan(decision.taskId, isApproved, 'feedback' in action ? action.feedback : '')
    result = isApproved ? 'approved' : 'rejected'
  } else if (action.action === 'answer') {
    isHandled = office.answerQuestion(decision.approvalId, action.answers)
    result = 'answered'
  } else {
    const allow = action.action === 'approve'
    try {
      isHandled = office.decide(decision.approvalId, allow)
    } catch (e) {
      // 받는 사람 미확인·목록 생략·본문 잘림 결재의 승인 → 500이 아니라 422 blocked + 이유 코드 (409 already_decided와 구분, 반려는 여기 오지 않는다)
      // 문장은 Office가 사전 글귀(approvalLockText)로 만든 것 — 첫 줄만, 길이 제한해서 싣는다 (비면 코드 기본 문장)
      if (isBlocked(e)) return fail('blocked', { reason: e.reason, ...(blockedText(e.message) ? { message: blockedText(e.message) } : {}) })
      throw e
    }
    result = action.action === 'skip' ? 'skipped' : allow ? 'approved' : 'rejected'
  }
  if (!isHandled) return fail('already_decided')
  return ok(200, { decisionId: r.id, result }, now)
}
