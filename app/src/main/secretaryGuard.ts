// 비서 카드의 단계마다 "할 수 있는 일인가"·"정말 됐는가"를 앱이 확인한다 (plan-secretary.md 1-4·2-2).
// 화면 버튼은 대상이 있을 때만 눌리지만 비서는 id를 틀리거나 늦게 실행할 수 있다 — 아무 일도 안 됐는데 "완료"로 보이지 않게.
// 만들 때(propose)와 [실행]할 때 같은 규칙을 쓴다. electron 없음 (scripts/secretaryOpen.test.mts)
import type { OfficeMethod } from '../shared/officeApiShape.ts'
import { EFFORT_LEVELS, type OfficeSnapshot } from '../shared/types.ts'
import { placeLink } from '../shared/openTargets.ts'
import type { MissionsView } from '../shared/economy.ts'
import { guardShop, isShopMethod, type Call } from './secretaryShop.ts'

const MEMORY = ['short', 'normal', 'long', 'full']
const EFFORT: readonly string[] = ['default', ...EFFORT_LEVELS]
const STAFF_FIELDS = new Set(['teamId', 'name', 'role', 'model', 'avatar', 'systemPrompt', 'cwd', 'effort', 'memory', 'fast'])

/** 한 카드에 이 단계 하나만 담는 일 (되돌릴 수 없는 지우기) */
export const SINGLE_STEP_METHODS: ReadonlySet<string> = new Set(['deleteChatGroup'])
/** 휴대폰에서는 카드로 만들지도 실행하지도 않는 일 — 파일 열기(REMOTE_BLOCKED_METHODS)와 따로 둔다 (화면의 단체방 관리는 그대로) */
export const REMOTE_CARD_BLOCKED: ReadonlySet<string> = new Set(['deleteChatGroup'])

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
/** 앞 단계 결과("$1.id")는 아직 모르는 값이라 만들 때는 넘긴다 */
const isRef = (v: unknown) => typeof v === 'string' && /^\$\d+\./.test(v)

/** 할 수 없는 까닭 (할 수 있으면 null). planned = 카드를 만들 때 같은 카드의 앞 단계들 ([실행]할 때는 없음) */
export function guardStep(snap: OfficeSnapshot, method: OfficeMethod, args: unknown[], planned?: readonly Call[], missions?: () => MissionsView): string | null {
  if (isShopMethod(method)) return args.some(isRef) ? null : guardShop(snap, method, args, planned, missions)
  const [a0, a1, a2] = args
  if (isRef(a0)) return null
  const staff = snap.staff.find((s) => s.id === a0)
  const noStaff = '그 직원을 찾지 못했어요. 현황에서 id를 확인해 주세요.'
  switch (method) {
    case 'setAutoFull':
      if (a0 !== false) return `완전 자율은 비서가 켜지 않아요 — 모든 결재가 묻지 않고 승인되는 일이라 대표가 직접 켜야 해요. 대신 열 곳: ${placeLink('settings:auto')}`
      return snap.autoApprove.config.mode === 'off' ? '완전 자율은 이미 꺼져 있어요.' : null
    case 'updateStaff': {
      if (!staff) return null // 없는 직원은 카드의 주의할 점(precheck)이 알린다
      const p = isObj(a1) ? a1 : {}
      const odd = Object.keys(p).filter((k) => !STAFF_FIELDS.has(k))
      if (odd.length) return `직원 정보에 없는 칸이에요: ${odd.join(', ')}. 쓸 수 있는 칸: ${[...STAFF_FIELDS].join(', ')}`
      if ('effort' in p && !EFFORT.includes(p.effort as string)) return `effort(생각 깊이)는 ${EFFORT.join('|')} 중 하나예요.`
      if ('memory' in p && !MEMORY.includes(p.memory as string)) return `memory(기억 길이)는 ${MEMORY.join('|')} 중 하나예요.`
      if ('fast' in p && typeof p.fast !== 'boolean') return 'fast(빠르게)는 true 또는 false예요.'
      return null
    }
    case 'reworkTask': {
      const task = snap.tasks.find((t) => t.id === a0)
      if (!task) return '그 업무 카드를 찾지 못했어요. 현황에서 id를 확인해 주세요.'
      if (task.status === 'doing') return '지금 하고 있는 업무예요. 고칠 점은 그 직원에게 지시로 보내 주세요.'
      if (!snap.staff.some((s) => s.id === task.assigneeId)) return '담당 직원이 없는 카드예요. assignTask로 맡겨 주세요.'
      return String(a1 ?? '').trim() ? null : '무엇을 고칠지 적어 주세요.'
    }
    case 'requestRevision': {
      const approval = snap.staff.flatMap((s) => s.approvals).find((a) => a.id === a0)
      if (!approval) return '그 결재를 찾지 못했어요. 이미 처리됐을 수 있어요.'
      if (approval.questions) return '직원이 묻는 질문이에요. answerQuestion으로 답해 주세요.'
      return String(a1 ?? '').trim() ? null : '무엇을 고칠지 적어 주세요.'
    }
    case 'moveTaskRequest':
      return a1 === 'none' || a1 === 'new' || isRef(a1) || snap.tasks.some((t) => t.id === a1) ? null : '옮길 업무를 찾지 못했어요. 업무 id나 "new"·"none"을 넣어 주세요.'
    case 'waitingAction':
      if (a2 !== 'now' && a2 !== 'cancel') return 'action은 "now" 또는 "cancel"이에요.'
      return staff?.progress?.waiting?.some((w) => w.id === a1) ? null : '기다리는 그 메시지를 찾지 못했어요. 이미 보냈거나 취소했을 수 있어요.'
    case 'cancelSent':
      if (!staff) return noStaff
      return isObj(a1) && typeof a1.chatId === 'number' ? null : '거둘 글 번호가 필요해요: { chatId: number }'
    case 'faultRestart':
      if (!staff) return noStaff
      return staff.fault || staff.status === 'error' ? null : '고장 난 직원이 아니에요. staff_detail로 상태를 확인해 주세요.'
    case 'faultReleaseBrowserLock':
      return staff ? null : noStaff
    case 'closeQuickChat':
      if (!staff?.isQuick) return '빠른 대화가 아니에요. 현황에서 빠른 대화 id를 확인해 주세요.'
      return staff.quickClosedAt ? '이미 닫은 빠른 대화예요.' : null
    case 'startQuickChat': {
      const p = isObj(a0) ? a0 : {}
      const odd = Object.keys(p).filter((k) => k !== 'provider' && k !== 'model')
      if (odd.length) return `빠른 대화는 provider·model만 고를 수 있어요 (${odd.join(', ')} 빼기). 폴더나 파일 고칠 때 방식은 시작 창에서 골라요: ${placeLink('quick')}`
      return p.provider === 'claude' || p.provider === 'codex' ? null : 'provider는 "claude" 또는 "codex"예요.'
    }
    case 'createChatGroup': {
      const p = isObj(a0) ? a0 : {}
      const teams = Array.isArray(p.teamIds) ? p.teamIds : []
      const labs = Array.isArray(p.labIds) ? p.labIds : []
      if (typeof p.name !== 'string' || !p.name.trim()) return '단체방 이름을 적어 주세요.'
      const lost = [...teams.filter((id) => !isRef(id) && !snap.teams.some((t) => t.id === id)), ...labs.filter((id) => !isRef(id) && !snap.labs.some((l) => l.id === id))]
      if (lost.length) return `없는 팀·프로젝트예요: ${lost.join(', ')}`
      return new Set([...teams, ...labs]).size >= 2 ? null : '팀·프로젝트를 합쳐 둘 이상 골라 주세요.'
    }
    case 'deleteChatGroup':
      return snap.chatGroups?.some((g) => g.id === a0) ? null : '그 단체방을 찾지 못했어요. 이미 지웠을 수 있어요.'
    case 'ackScheduleResults': {
      const ids = Array.isArray(a0) ? a0 : []
      return ids.length && ids.every((id) => snap.scheduleResults?.some((r) => r.runId === id)) ? null : '확인할 예약 결과를 찾지 못했어요. 현황(schedules)에서 id를 확인해 주세요.'
    }
    default:
      return null
  }
}

/** 부르기는 했지만 실제로는 안 된 결과면 그 까닭 (화면용 함수들은 오류 대신 값으로 알린다) */
export function failedResult(method: OfficeMethod, result: unknown): string | null {
  if (result === false) return '이미 처리됐거나 대상을 찾지 못했어요'
  // 사기·보상 받기는 안 돼도 오류 대신 { ok: false, message }를 준다
  if (isObj(result) && result.ok === false) return typeof result.message === 'string' && result.message ? result.message : '하지 못했어요'
  if (method === 'cancelSent' && result === 'gone') return '이미 끝난 일이라 거두지 못했어요'
  if (method === 'moveTaskRequest' && result === null) return '그 글을 옮기지 못했어요. 대표가 보낸 글만 옮길 수 있어요'
  if (method === 'ackScheduleResults' && result === 0) return '이미 확인한 결과예요'
  return null
}
