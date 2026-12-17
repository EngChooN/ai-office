// 연결 안내 창의 순서·입구 상태 판단 — 순수 함수만 (화면 없이 scripts/connectFlow.test.mts로 시험)
import { markConnected, resumableDraft, type ConnectDirection, type ConnectDraft, type ConnectGuide, type ConnectTarget } from './connectGuide.ts'
import { seenAgo, type ConnectDevice } from './connectModel.ts'
import type { PeerSlotView } from './peerProtocol'
import type { RemoteMode, RemoteStatus, TsDevice, TsState } from './types'
import type { WorkspaceStatus, WorkspaceView } from './workspace'

export type GuidePage = 'pick' | 'phoneStart' | 'pcStart' | 'tsInstall' | 'tsLogin' | 'otherInstall' | 'otherLogin' | 'appGet' | 'appAllow' | 'link' | 'done'

/** 저장·막대에 쓰는 단계 번호 (시작 0 · 완료 6). 같은 와이파이 길도 저장은 같은 번호(4·5)로 하고 보일 때만 1·2로 줄인다 */
const STEP: Record<GuidePage, number> = { pick: 0, phoneStart: 0, pcStart: 0, tsInstall: 1, tsLogin: 2, otherInstall: 3, otherLogin: 3, appGet: 4, appAllow: 4, link: 5, done: 6 }
export const stepOfPage = (page: GuidePage) => STEP[page]

const WIFI_SKIPPED = 3
const isWifi = (method: RemoteMode) => method === 'lan'
export const totalSteps = (method: RemoteMode) => (isWifi(method) ? 2 : 5)
/** 화면에 보일 단계 번호 — 같은 와이파이 길은 4·5단계가 1·2 */
export const shownStep = (step: number, method: RemoteMode) => Math.max(0, isWifi(method) ? step - WIFI_SKIPPED : step)
/** 이 화면에 왔다면 끝낸 단계 (0 = 아직 없음 → 저장할 것이 없어 [닫기]) */
export const doneBefore = (page: GuidePage, method: RemoteMode) => {
  const done = Math.min(5, Math.max(0, STEP[page] - 1))
  return isWifi(method) && done <= WIFI_SKIPPED ? 0 : done
}

/** 지나갈 화면 순서. 이 PC의 Tailscale이 이미 준비됐으면 1·2단계를 뺀다 */
export function pagesOf({ target, method, isFromPick, tsState }: { target: ConnectTarget; method: RemoteMode; isFromPick: boolean; tsState: TsState }): GuidePage[] {
  const ts: GuidePage[] = isWifi(method) ? [] : [...(tsState === 'notInstalled' ? (['tsInstall', 'tsLogin'] as const) : tsState === 'running' ? [] : (['tsLogin'] as const)), 'otherInstall', 'otherLogin']
  return [...(isFromPick ? (['pick'] as const) : []), target === 'phone' ? 'phoneStart' : 'pcStart', ...ts, 'appGet', ...(target === 'phone' ? (['appAllow'] as const) : []), 'link', 'done']
}

/** 이어서 하기로 열 첫 화면 */
export function pageOfStep(step: number): GuidePage {
  if (step <= 1) return 'tsInstall'
  if (step === 2) return 'tsLogin'
  if (step === 3) return 'otherInstall'
  return step === 4 ? 'appGet' : 'link'
}

/** 같은 계정의 상대 기기: online = 켜진 기기 이름들, isOff = 목록에는 있는데 모두 꺼짐, isUnknown = 읽지 못함(수동 버튼을 바로 켠다) */
export function otherDevices(devices: TsDevice[] | null | undefined, target: ConnectTarget): { online: string[]; isOff: boolean; isUnknown: boolean } {
  if (!devices) return { online: [], isOff: false, isUnknown: true }
  const same = devices.filter((d) => d.kind === target)
  const online = same.filter((d) => d.isOnline).map((d) => d.name)
  return { online, isOff: same.length > 0 && online.length === 0, isUnknown: false }
}

/** 이 안내를 하려면 이 PC의 연결 방식을 바꿔야 하는지. 다른 PC를 여기서 볼 때는 이 PC로 들어오는 연결이 없어 방식을 건드리지 않는다 */
export const needsModeChange = (d: Pick<ConnectDraft, 'target' | 'direction' | 'method'>, mode: RemoteMode) => (d.target === 'phone' || d.direction !== 'in') && mode !== d.method

const DEFAULT_PORT = 47900 // main/remote/service.ts DEFAULT_REMOTE_PORT와 같아야 함
/** 휴대폰용 도움말에 따로 적을 포트. 기본값이면 null — 이미 나간 휴대폰 앱은 '주소:포트'를 못 받아 주소만 보여 준다 */
export const phonePortToShow = (port: number) => (port === DEFAULT_PORT ? null : port)

// ── 허락을 어디서 묻는가 (요청마다 한 곳) ────────────────

/** 공용 허락 창이 보여 줄 휴대폰 요청. 안내 창의 마지막 단계가 직접 묻는 동안에만 비킨다 — 안내가 열려 있다는 것만으로 숨기면 요청을 볼 곳이 없다 */
export function popupAskOf<T extends { id: string }>({ req, ended, hiddenId, isGuideAsking }: { req: T | null; ended: T | null; hiddenId: string | null; isGuideAsking: boolean }): T | null {
  if (isGuideAsking) return null
  return ended ?? (req && req.id !== hiddenId ? req : null)
}

/** 기다리던 PC가 거절됐는지 — 대기가 풀렸는데 목록에 남아 있고 허락되지 않았다 (안내 안이든 따로 뜬 창이든 어디서 눌렀는지와 상관없다) */
export const isViewRefused = (waitingId: string | null, slots: Pick<PeerSlotView, 'id' | 'view' | 'viewPending'>[]) => slots.some((s) => s.id === waitingId && !s.viewPending && !s.view)

// ── 안내 창 밖에서 끝난 연결 ─────────────────────────────

/** 지금 읽은 기기 목록. 읽지 않은 것은 비워 둔다 (빈 목록과 다르다) */
export interface SeenDevices {
  phones?: Pick<RemoteStatus['phones'][number], 'id'>[]
  slots?: Pick<PeerSlotView, 'id' | 'view'>[]
  workspaces?: Pick<WorkspaceView, 'id' | 'status'>[]
}

/** 아직 허락받지 못했거나 다시 짝지어야 하는 PC — 여기서 'ready'가 되면 새로 연결된 것이다. 잠깐 끊긴 PC(offline 등)는 이미 연결된 것으로 본다 */
const NOT_LINKED = new Set<WorkspaceStatus>(['grantNone', 'grantPending', 'grantDenied', 'unpaired'])
const idsOf = (list: { id: string }[]) => list.map((d) => d.id)

/** 하던 안내와 같은 종류·방향의 기기: known = 이미 연결된 것으로 볼 기기, ready = 지금 연결이 끝난 기기. 그 목록을 읽지 않았으면 null */
function linkedOf(d: Pick<ConnectDraft, 'target' | 'direction'>, { phones, slots, workspaces }: SeenDevices): { known: string[]; ready: string[] } | null {
  if (d.target === 'phone') return phones ? { known: idsOf(phones), ready: idsOf(phones) } : null
  if (d.direction === 'in') return workspaces ? { known: idsOf(workspaces.filter((w) => !NOT_LINKED.has(w.status))), ready: idsOf(workspaces.filter((w) => w.status === 'ready')) } : null
  const views = slots && idsOf(slots.filter((s) => s.view))
  return views ? { known: views, ready: views } : null
}

/** 안내를 하던 동안 새 기기가 연결됐으면 하던 안내를 지운다. 처음 볼 때는 이미 있던 기기를 적어 두기만 한다 — 두 번째 기기를 안내하던 기록이 지워지지 않게 */
export function settleDraft(g: ConnectGuide, seen: SeenDevices): ConnectGuide {
  const { draft } = g
  const linked = draft && linkedOf(draft, seen)
  if (!draft || !linked) return g
  const { knownIds } = draft
  if (!knownIds) return { ...g, draft: { ...draft, knownIds: linked.known } }
  return linked.ready.some((id) => !knownIds.includes(id)) ? markConnected(g, draft.target) : g
}

/** 계정 가리기: 앞 몇 글자와 @ 뒤만 남긴다 (두 계정을 눈으로 견줄 만큼만) */
export function maskAccount(loginName: string): string {
  const at = loginName.lastIndexOf('@')
  const id = at > 0 ? loginName.slice(0, at) : loginName
  return `${id.slice(0, Math.min(5, Math.ceil(id.length / 2)))}●●●${at > 0 ? loginName.slice(at) : ''}`
}

// ── 입구(메뉴판 줄·기기 고르기) 상태 ─────────────────────

export type DeviceLink = { kind: 'none' } | { kind: 'on' } | { kind: 'away'; seen: ReturnType<typeof seenAgo> | null } | { kind: 'off' }
export type EntryState = { kind: 'draft'; draft: ConnectDraft } | { kind: 'none' } | { kind: 'on'; who: 'phone' | 'pc' | 'both' } | { kind: 'away'; who: ConnectTarget; seen: ReturnType<typeof seenAgo> | null } | { kind: 'off' }

/** 휴대폰 또는 다른 PC 한 종류의 연결 상태 — 실제 기기 목록으로만 판단한다 (connectGuide.connected는 보지 않는다, plan.md §13-2) */
export function linkOf(devices: ConnectDevice[], target: ConnectTarget, isEnabled: boolean, now: number): DeviceLink {
  const mine = devices.filter((d) => (d.kind === 'phone') === (target === 'phone'))
  if (mine.length === 0) return { kind: 'none' }
  // 이 PC가 보는 PC('pc')는 이 PC의 연결을 꺼도 이어진다
  if (mine.some((d) => d.isOnline && (isEnabled || d.kind === 'pc'))) return { kind: 'on' }
  if (!isEnabled && mine.every((d) => d.kind !== 'pc')) return { kind: 'off' }
  const last = Math.max(0, ...mine.map((d) => (d.kind === 'pc' ? 0 : (d.seenAt ?? 0))))
  return { kind: 'away', seen: last > 0 ? seenAgo(last, now) : null }
}

/** 메뉴판 줄의 보조 글: 하던 안내 → 지금 연결됨 → 꺼짐 → N분 전 → 아직 연결 안 함 */
export function entryOf(guide: ConnectGuide, phone: DeviceLink, pc: DeviceLink): EntryState {
  const draft = resumableDraft(guide)
  if (draft) return { kind: 'draft', draft }
  if (phone.kind === 'on' || pc.kind === 'on') return { kind: 'on', who: phone.kind === pc.kind ? 'both' : phone.kind === 'on' ? 'phone' : 'pc' }
  if (phone.kind === 'off' || pc.kind === 'off') return { kind: 'off' }
  if (phone.kind === 'away') return { kind: 'away', who: 'phone', seen: phone.seen }
  if (pc.kind === 'away') return { kind: 'away', who: 'pc', seen: pc.seen }
  return { kind: 'none' }
}

export type { ConnectDirection }
