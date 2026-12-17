// 휴대폰·PC 연결 안내의 '저장값'과 '오늘 화면 카드' 판단 — 순수 함수만 (화면·저장소 없이 scripts/connectGuide.test.mts로 시험)
// 저장은 앱 설정(Settings.connectGuide) 한 칸. '연결된 기기'(connected)와 '하던 안내'(draft)를 따로 기억한다 (plan.md §12)
// 모르는·깨진 값은 오류 없이 기본값으로 돌린다 (옛 설정·손상된 파일)
import type { RemoteMode } from './types'

export type ConnectTarget = 'phone' | 'pc'
/** 다른 PC 방향: 'out' = 이 PC의 사무실을 다른 PC에서 보기(코드 만들기), 'in' = 다른 PC의 사무실을 여기서 보기(코드 넣기). 휴대폰은 null */
export type ConnectDirection = 'out' | 'in'

/** 하던 안내 — 끝낸 단계(doneStep)만 기억하고 화면은 doneStep + 1단계로 이어 간다 */
export interface ConnectDraft {
  target: ConnectTarget
  direction: ConnectDirection | null
  method: RemoteMode
  /** 끝낸 마지막 단계 번호 (0 = 아직 하나도 못 끝냄, 최대 5 — 6은 '연결됐어요'라 저장하지 않고 draft를 지운다) */
  doneStep: number
  updatedAt: number
  /** 안내를 시작할 때 이미 연결돼 있던 같은 종류 기기의 id — 여기 없는 기기가 보이면 이번 안내로 연결된 것 (settleDraft가 채운다) */
  knownIds?: string[]
}

export interface ConnectCardState {
  /** 카드를 화면에 띄운 날 수 (하루에 한 번만 센다) */
  shownCount: number
  /** 마지막으로 센 날 'YYYY-MM-DD' (이 PC 시간) */
  lastShownDay: string | null
  /** [나중에]를 누른 시각들 (오래된 것부터, 최대 2개 — 두 번째면 영구히 끝) */
  snoozedAt: number[]
  /** 결재·질문이 한 번이라도 생긴 적이 있다 (생기면 true로 굳고 다시 false가 되지 않는다) */
  hasSeenDecision: boolean
}

export interface ConnectGuide {
  /** 이 PC에서 연결을 끝낸 기기 종류 */
  connected: ConnectTarget[]
  draft: ConnectDraft | null
  card: ConnectCardState
}

export const CARD_SNOOZE_MS = 7 * 24 * 60 * 60_000
export const CARD_MAX_SNOOZE = 2
export const GUIDE_LAST_STEP = 5

export const DEFAULT_CONNECT_GUIDE: ConnectGuide = { connected: [], draft: null, card: { shownCount: 0, lastShownDay: null, snoozedAt: [], hasSeenDecision: false } }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isTarget = (v: unknown): v is ConnectTarget => v === 'phone' || v === 'pc'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** 저장된 값을 안전한 모양으로 — 없거나 깨졌으면 기본값, 일부만 깨졌으면 그 부분만 기본값 */
export function sanitizeConnectGuide(raw: unknown): ConnectGuide {
  if (!isObj(raw)) return { ...DEFAULT_CONNECT_GUIDE, card: { ...DEFAULT_CONNECT_GUIDE.card, snoozedAt: [] }, connected: [] }
  const connected = Array.isArray(raw.connected) ? [...new Set(raw.connected.filter(isTarget))] : []
  let draft: ConnectDraft | null = null
  const d = raw.draft
  if (isObj(d) && isTarget(d.target) && isNum(d.doneStep)) {
    const method: RemoteMode = d.method === 'lan' || d.method === 'router' ? d.method : 'tailscale'
    draft = {
      target: d.target,
      direction: d.target === 'pc' ? (d.direction === 'in' ? 'in' : 'out') : null,
      method,
      doneStep: Math.min(GUIDE_LAST_STEP, Math.max(0, Math.floor(d.doneStep))),
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
      ...(Array.isArray(d.knownIds) ? { knownIds: d.knownIds.filter((id) => typeof id === 'string') } : {}),
    }
  }
  const c = isObj(raw.card) ? raw.card : {}
  const card: ConnectCardState = {
    shownCount: isNum(c.shownCount) ? Math.max(0, Math.floor(c.shownCount)) : 0,
    lastShownDay: typeof c.lastShownDay === 'string' ? c.lastShownDay : null,
    snoozedAt: Array.isArray(c.snoozedAt) ? c.snoozedAt.filter(isNum).slice(0, CARD_MAX_SNOOZE) : [],
    hasSeenDecision: c.hasSeenDecision === true,
  }
  return { connected, draft, card }
}

// ── 하던 안내 ─────────────────────────────────────────

/** 안내를 시작하거나(처음) 방식·방향을 바꿔 다시 시작한다. 같은 대상이면 끝낸 단계를 이어받는다 */
export function startDraft(g: ConnectGuide, d: { target: ConnectTarget; direction?: ConnectDirection | null; method?: RemoteMode }, now: number): ConnectGuide {
  const prev = g.draft
  const same = prev && prev.target === d.target && (d.target === 'phone' || prev.direction === (d.direction ?? 'out'))
  const method = d.method ?? prev?.method ?? 'tailscale'
  return { ...g, draft: { target: d.target, direction: d.target === 'pc' ? (d.direction ?? 'out') : null, method, doneStep: same && prev.method === method ? prev.doneStep : 0, updatedAt: now, ...(same && prev.knownIds ? { knownIds: prev.knownIds } : {}) } }
}

/** 단계를 끝냈다고 기록 (뒤로 가도 더 앞에서 끝낸 단계는 줄이지 않는다). 하던 안내가 없으면 그대로 */
export function finishStep(g: ConnectGuide, step: number, now: number): ConnectGuide {
  if (!g.draft || !isNum(step)) return g
  const doneStep = Math.min(GUIDE_LAST_STEP, Math.max(g.draft.doneStep, Math.floor(step)))
  return { ...g, draft: { ...g.draft, doneStep, updatedAt: now } }
}

/** 하던 안내를 버린다 (끝까지 하지 않고 지우기) */
export const clearDraft = (g: ConnectGuide): ConnectGuide => (g.draft ? { ...g, draft: null } : g)

/** 연결이 끝났다 — '연결된 기기'에 더하고, 같은 대상의 하던 안내는 지운다 */
export function markConnected(g: ConnectGuide, target: ConnectTarget): ConnectGuide {
  return { ...g, connected: g.connected.includes(target) ? g.connected : [...g.connected, target], draft: g.draft?.target === target ? null : g.draft }
}

/** 연결한 기기가 모두 끊겼다 — '연결된 기기'에서 뺀다 */
export const markDisconnected = (g: ConnectGuide, target: ConnectTarget): ConnectGuide => (g.connected.includes(target) ? { ...g, connected: g.connected.filter((t) => t !== target) } : g)

/** 화면에 '이어서 하기'를 보여 줄 하던 안내 — 끝낸 단계가 1 이상일 때만 (처음·1단계 전에는 저장 안내가 없다, plan.md §12) */
export const resumableDraft = (g: ConnectGuide): ConnectDraft | null => (g.draft && g.draft.doneStep >= 1 ? g.draft : null)

/** 이어서 하기로 열 단계 (끝낸 단계 + 1, 최대 5) */
export const resumeStep = (d: Pick<ConnectDraft, 'doneStep'>): number => Math.min(GUIDE_LAST_STEP, d.doneStep + 1)

// ── 오늘 화면 카드 ─────────────────────────────────────

/** 카드 조건에 쓰는 사실 (모두 이 PC 화면에서 알 수 있는 값) */
export interface ConnectCardFacts {
  /** 첫 설정(온보딩)을 끝냈다 */
  isOnboarded: boolean
  /** 고용한 직원 수 (연습·빠른 대화 직원은 뺀 값) */
  staffCount: number
  /** 지금 결재·질문이 몇 건 기다리는지 — 저장된 '생긴 적 있음'(hasSeenDecision)과 합쳐 쓴다 */
  pendingDecisions: number
  /** 연결된 휴대폰이 1대라도 있다 (RemoteStatus.phones) */
  hasPhone: boolean
  /** 휴대폰·원격 화면이면 true — 입구를 넣지 않는다 */
  isRemoteScreen: boolean
}

/** '결재·질문이 생긴 적 있음'을 굳힌다. 이미 true이거나 지금 기다리는 게 없으면 같은 객체를 돌려줘 저장을 건너뛴다 */
export function noteDecision(g: ConnectGuide, pendingDecisions: number): ConnectGuide {
  if (g.card.hasSeenDecision || !(pendingDecisions > 0)) return g
  return { ...g, card: { ...g.card, hasSeenDecision: true } }
}

export type ConnectCard = { kind: 'none' } | { kind: 'intro' } | { kind: 'resume'; draft: ConnectDraft }

/**
 * 오늘 화면에 띄울 카드.
 * - 휴대폰·원격 화면, 연결된 휴대폰이 있을 때는 없음 (다른 PC를 하던 중이면 그 '이어서 하기'만 남는다)
 * - [나중에]는 두 카드가 기록을 같이 쓴다: 0번이면 바로, 1번이면 7일 뒤, 2번이면 영구히 없음 (메뉴판 줄의 'n단계까지 했어요'는 남는다)
 * - 하던 안내(끝낸 단계 ≥ 1)가 있으면 '이어서 하기' 카드 (아래 소개 카드 조건은 보지 않는다)
 * - 아니면 소개 카드: 첫 설정 끝 + 직원 1명 이상 + 결재·질문이 생긴 적 있음
 */
export function connectCardOf(g: ConnectGuide, f: ConnectCardFacts, now: number): ConnectCard {
  const draft = resumableDraft(g)
  // 휴대폰이 이미 있으면 휴대폰 카드는 없다. 다른 PC를 하던 중이면 그 카드는 남긴다
  if (f.isRemoteScreen || (f.hasPhone && draft?.target !== 'pc')) return { kind: 'none' }
  const n = g.card.snoozedAt.length
  if (n >= CARD_MAX_SNOOZE) return { kind: 'none' }
  if (n === 1 && now - g.card.snoozedAt[0] < CARD_SNOOZE_MS) return { kind: 'none' }
  if (draft) return { kind: 'resume', draft }
  if (!f.isOnboarded || f.staffCount < 1 || !(g.card.hasSeenDecision || f.pendingDecisions > 0)) return { kind: 'none' }
  return { kind: 'intro' }
}

/** 카드를 띄운 날을 센다 (하루 한 번). 같은 날이면 같은 객체를 돌려준다 */
export function recordCardShown(g: ConnectGuide, now: number): ConnectGuide {
  const day = localDay(now)
  if (g.card.lastShownDay === day) return g
  return { ...g, card: { ...g.card, shownCount: g.card.shownCount + 1, lastShownDay: day } }
}

/** [나중에]: 시각을 기록한다 (최대 2번까지만 — 그 뒤 호출은 무시) */
export function snoozeCard(g: ConnectGuide, now: number): ConnectGuide {
  if (g.card.snoozedAt.length >= CARD_MAX_SNOOZE) return g
  return { ...g, card: { ...g.card, snoozedAt: [...g.card.snoozedAt, now] } }
}

/** 이 PC 시간 기준 'YYYY-MM-DD' */
export function localDay(at: number): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
