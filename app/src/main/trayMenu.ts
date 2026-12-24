// 메뉴바(맥)·알림 영역 트레이(윈도우) 메뉴 내용 — electron 없이 만들어 테스트한다 (그리는 건 tray.ts)
// 순서(시안 report/a/desktop.js TRAY, fill-spec §4-2 tray): 오늘 요약 → 확인 필요 n건 ▸ → 완전 자율 ▸ → 결재함·보드 열기 → 직원 ▸ → 비서에게 말하기
//   → 복사한 글로 할 일·바탕화면 비서·휴대폰 연결 ▸·새 버전 받기 → 모든 일 멈추기 → AI Office 열기·설정·끝내기

import type { MenuItemConstructorOptions } from 'electron'
import type { Approval, OfficeSnapshot, Staff, StaffStatus } from '../shared/types'
import { isAwaitingTeam } from '../shared/delegation.ts'
import { t, tr, type TKey } from '../shared/i18n/index.ts'
import { countsAsStaff } from '../shared/quickChat.ts'
import { approvalImpact } from '../shared/todayQueue.ts'
import { hasSendText } from '../shared/approvalEffectUi.ts'
import { maskSecrets } from '../shared/redact.ts'
import { approvalHeadline } from '../shared/approvalEffect.ts'
import { approvalBlockReason } from '../shared/approvalDetail.ts'

const TEXT_MAX = 40
const APPROVALS_MAX = 15

export interface TrayMenuActions {
  open(staffId?: string): void
  /** 앱 창을 띄우고 그 화면(결재함·업무 보드·설정)으로 바로 이동 */
  openView(view: 'inbox' | 'board' | 'settings'): void
  /** 새 버전 설치 (확인 창은 호출 쪽이 띄운다) */
  installUpdate(): void
  /** 승인·반려. 승인이 막힌 결재(BlockedError)면 던질 수 있다 — 메뉴가 잡아서 사무실을 연다 */
  decide(approvalId: string, allow: boolean): unknown
  /** '완전 자율' 끄기. 메뉴는 끌 때만 바로 부른다 (켜기는 askAutoFull로 확인을 거친다) */
  setAutoFull(isFull: boolean): void
  /** '완전 자율 켜기…': 확인 창을 띄우고 [맡기기]를 누를 때만 완전 자율을 켠다 (확인 창은 호출 쪽이 띄운다) */
  askAutoFull(): void
  /** 전체 멈추기 (확인 창은 호출 쪽이 띄운다) */
  stopAll(): void
  /** 클립보드 글로 업무 보드에 할 일 추가 */
  quickTask(): void
  /** 비서에게 말하기 */
  talkToSecretary(): void
  /** 바탕화면 비서 캐릭터 다시 불러오기 (맥·윈도우만 — 없으면 메뉴에 없다) */
  summonDeskPet?: () => void
  /** 바탕화면 비서 켜기·끄기 (summonDeskPet과 같이 맥·윈도우만) */
  setDeskPetOn?: (isOn: boolean) => void
  setRemoteEnabled(isOn: boolean): void
}

export interface TrayExtra {
  now: number
  /** 앱 버전 (툴팁에 쓴다) */
  version: string
  /** 새 버전이 있으면 그 버전과 설치 중 여부 (없으면 null) */
  update: { version: string; isInstalling: boolean } | null
  today: { done: number; costUsd: number }
  /** 휴대폰 연결 상태 (원격이 준비 안 됐으면 null) */
  remote: { isEnabled: boolean; isListening: boolean; port: number } | null
}

const clip = (s: string) => (s.length > TEXT_MAX ? `${s.slice(0, TEXT_MAX)}…` : s)

/** 아이콘 옆 숫자·툴팁에 쓰는 확인 필요 수 (결재·질문 + 외부 직원 확인 요청) */
export function attentionCount(snap: OfficeSnapshot) {
  return snap.staff.reduce((n, s) => n + s.approvals.length, 0) + snap.staff.filter((s) => s.kind === 'external' && s.status === 'waiting').length
}

/** 맥 메뉴바 아이콘 옆 글자: ' 3 자율 •' (확인 필요 수 · 완전 자율 켜짐 · 새 버전) */
export function trayTitle(count: number, isAuto: boolean, hasUpdate: boolean) {
  return `${count ? ` ${count}` : ''}${isAuto ? ` ${t('tray.titleAuto')}` : ''}${hasUpdate ? ' •' : ''}`
}

/** '완전 자율: …' 뒤의 상태 — 꺼짐 / 켜짐 (끌 때까지) */
export function autoApproveState(snap: OfficeSnapshot) {
  return snap.autoApprove.config.mode === 'full' ? t('tray.autoOn') : t('tray.autoOff')
}

/** 결재 영향 한 줄 (화면 staffPanel/parts.tsx impactShortItems와 같은 규칙: 설치 · 파일 · 돈·외부 전송) */
export function approvalImpactLine(a: Approval): string {
  const imp = approvalImpact(a)
  const outside = imp.money === 'none' && imp.outside === 'none' ? t('pending.impact.short.noMoneyOutside') : t(`pending.impact.short.outside.${imp.outside}` as TKey)
  const items = [t(`pending.impact.short.files.${imp.files}` as TKey), outside]
  if (imp.install) items.unshift(t('pending.impact.short.install'))
  return [...new Set(items)].join(' · ')
}

/** 결재 제목: 효과 문장이 있으면 그것, 없으면 도구 + 요약 (비밀값은 가린다) */
const approvalTitle = (a: Approval) => maskSecrets(a.detail ? approvalHeadline(a) : a.effectI18n ? tr(a.effectI18n) : `${a.toolName} ${a.summary}`.trim())

/** 이 결재를 승인하면 Office.decide가 막는가 (질문 카드는 막지 않는다 — Office.assertApprovable과 같은 판정) */
export const isApproveBlocked = (a: Approval) => !a.questions && approvalBlockReason(a.detail) !== null

/** 메뉴 클릭은 메인 프로세스에서 바로 돈다 — 던지면 앱 오류 창이 뜨니 잡고, 그 결재를 사무실에서 연다 (메뉴를 연 사이 상태가 바뀐 경우) */
function safeDecide(actions: TrayMenuActions, a: Approval, allow: boolean) {
  try {
    const r = actions.decide(a.id, allow)
    if (r instanceof Promise) r.catch(() => actions.open(a.staffId))
  } catch {
    actions.open(a.staffId)
  }
}

/** '확인 필요 n건 ▸' 하위: 결재마다 '누가 · 무엇' + 영향 한 줄 + 승인/반려/사무실에서 열기 */
function needMenu(snap: OfficeSnapshot, actions: TrayMenuActions): MenuItemConstructorOptions[] {
  const approvals = snap.staff.flatMap((s) => s.approvals.map((a) => ({ a, name: s.name })))
  const items: MenuItemConstructorOptions[] = []
  for (const { a, name } of approvals.slice(0, APPROVALS_MAX)) {
    if (items.length) items.push({ type: 'separator' })
    const title = approvalTitle(a)
    const full = `${name} · ${title}`
    // 질문이거나, 읽어야 할 보낼 글이 있거나, 제목이 메뉴 폭보다 길어 잘리면 메뉴에서 바로 승인하지 않고 사무실에서 전체를 보고 처리한다 (L2)
    // 승인이 막힌 결재(받는 사람 미확인·목록 생략·본문 잘림 — 보낼 글 없는 서비스 도구도 status 'unknown'이면 여기)도 승인 줄 없이 사무실에서
    const openOnly = Boolean(a.questions) || hasSendText(a) || full.length > TEXT_MAX || isApproveBlocked(a)
    items.push({ label: clip(full), enabled: false })
    items.push({ label: a.questions ? t('tray.needQuestion') : approvalImpactLine(a), enabled: false })
    if (!openOnly) items.push({ label: t('tray.approve'), click: () => safeDecide(actions, a, true) }, { label: t('tray.reject'), click: () => safeDecide(actions, a, false) })
    items.push({ label: t('tray.openInOffice'), click: () => actions.open(a.staffId) })
  }
  if (approvals.length > APPROVALS_MAX) items.push({ type: 'separator' }, { label: t('tray.moreApprovals', { n: approvals.length - APPROVALS_MAX }), click: () => actions.openView('inbox') })
  const external = snap.staff.filter((s) => s.kind === 'external' && s.status === 'waiting')
  if (external.length && items.length) items.push({ type: 'separator' })
  for (const s of external) items.push({ label: clip(t('tray.externalWaiting', { name: s.name })), click: () => actions.open(s.id) })
  return items
}

const STATUS_KEY: Record<StaffStatus, TKey> = {
  working: 'tray.st.working',
  waiting: 'tray.st.waiting',
  error: 'tray.st.error',
  idle: 'tray.st.idle',
  offline: 'tray.st.offline',
  netWait: 'tray.st.netWait',
}

/** '직원 ▸' 하위: 팀(·프로젝트) 이름 아래 직원 '이름 · 상태', 맨 아래 '앱 밖에서 일하는 직원' 묶음 (한 사람이 팀과 프로젝트에 함께 보일 수 있다) */
function staffMenu(snap: OfficeSnapshot, actions: TrayMenuActions): MenuItemConstructorOptions[] {
  // 연습·빠른 대화 임시 직원은 직원 목록에서 뺀다 (결재·진행 중 수·모두 멈추기에는 그대로 들어간다)
  const hired = snap.staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
  const external = snap.staff.filter((s) => s.kind === 'external')
  const person = (s: Staff): MenuItemConstructorOptions => ({ label: clip(`${s.name} · ${t(isAwaitingTeam(s) ? 'tray.st.working' : (STATUS_KEY[s.status] ?? 'tray.st.idle'))}`), click: () => actions.open(s.id) })
  const items: MenuItemConstructorOptions[] = []
  const group = (name: string, list: Staff[]) => {
    if (!list.length) return
    items.push({ label: clip(name), enabled: false }, ...list.map(person))
  }
  for (const tm of snap.teams.filter((x) => x.kind !== 'project')) group(tm.name, hired.filter((s) => s.teamId === tm.id))
  const teamIds = new Set(snap.teams.map((x) => x.id))
  group(t('tray.noTeam'), hired.filter((s) => !s.teamId || !teamIds.has(s.teamId)))
  const labs = snap.labs.map((l) => ({ l, members: hired.filter((s) => s.labIds.includes(l.id)) })).filter((x) => x.members.length)
  if (labs.length) {
    items.push({ type: 'separator' })
    for (const { l, members } of labs) group(t('tray.lab', { name: l.name }), members)
  }
  if (external.length) {
    items.push({ type: 'separator' })
    group(t('tray.external'), external)
  }
  return items
}

/** '완전 자율 ▸' 하위: 켜기(확인 창을 거친다)·끄기 한 줄 + 위험한 작업도 승인된다는 안내 */
function autoMenu(snap: OfficeSnapshot, actions: TrayMenuActions): MenuItemConstructorOptions {
  const a = snap.autoApprove
  const c = a.counts
  const submenu: MenuItemConstructorOptions[] = [
    ...(a.isActive ? [{ label: t('tray.autoDone', { done: c.edit + c.command + c.other, answered: c.answered }), enabled: false }, { type: 'separator' as const }] : []),
    // 켜기는 확인 창을 거친다 (askAutoFull), 이미 켜져 있으면 체크된 항목을 눌러 바로 끈다
    a.config.mode === 'full' ? { label: t('tray.autoAllOn'), type: 'checkbox', checked: true, click: () => actions.setAutoFull(false) } : { label: t('tray.autoFullAsk'), click: () => actions.askAutoFull() },
    { label: t('tray.autoWaits'), enabled: false },
  ]
  return { label: t('tray.autoLabel', { state: autoApproveState(snap) }), submenu }
}

/** 새 버전 줄: 없으면 안 보이고, 있으면 눌러서 받기(확인은 호출 쪽), 받는 중이면 비활성 */
function updateItems(extra: TrayExtra, actions: TrayMenuActions): MenuItemConstructorOptions[] {
  const u = extra.update
  if (!u) return []
  if (u.isInstalling) return [{ label: t('tray.updating'), enabled: false }]
  return [{ label: t('tray.updateAvailable', { version: u.version }), click: () => actions.installUpdate() }]
}

export function buildTrayMenu(snap: OfficeSnapshot, extra: TrayExtra, actions: TrayMenuActions): MenuItemConstructorOptions[] {
  const count = attentionCount(snap)
  const working = snap.staff.filter((s) => s.status === 'working' || isAwaitingTeam(s)).length
  const need = needMenu(snap, actions)
  const staff = staffMenu(snap, actions)
  const r = extra.remote
  const pet = Boolean(snap.settings?.isDeskPetOn)
  return [
    { label: t('tray.summary', { done: extra.today.done, working, count }), enabled: false },
    { type: 'separator' },
    need.length ? { label: t('tray.need', { n: count }), submenu: need } : { label: t('tray.need', { n: 0 }), enabled: false },
    autoMenu(snap, actions),
    { type: 'separator' },
    { label: t('tray.openInbox'), click: () => actions.openView('inbox') },
    { label: t('tray.openBoard'), click: () => actions.openView('board') },
    ...(staff.length ? [{ label: t('tray.staff'), submenu: staff }] : []),
    { label: t('tray.talkSecretary'), click: () => actions.talkToSecretary() },
    { type: 'separator' },
    { label: t('tray.quickTask'), click: () => actions.quickTask() },
    ...(actions.setDeskPetOn ? [{ label: t('tray.deskPet'), type: 'checkbox' as const, checked: pet, click: () => actions.setDeskPetOn!(!pet) }] : []),
    // 켜 두었는데 안 보이면(숨김·다른 화면) 다시 불러온다
    ...(actions.summonDeskPet && pet ? [{ label: t('tray.deskPetSummon'), click: () => actions.summonDeskPet!() }] : []),
    {
      label: t('tray.phone', { state: r ? (r.isListening ? t('tray.phoneOn') : r.isEnabled ? t('tray.phoneStarting') : t('tray.phoneOff')) : t('tray.phoneSoon') }),
      enabled: Boolean(r),
      submenu: r ? [r.isEnabled ? { label: t('tray.phoneDisable'), click: () => actions.setRemoteEnabled(false) } : { label: t('tray.phoneEnable'), click: () => actions.setRemoteEnabled(true) }] : [],
    },
    ...updateItems(extra, actions),
    { type: 'separator' },
    {
      label: t('tray.stopAll'),
      enabled: working > 0 || snap.staff.some((s) => s.kind === 'hired' && (s.status === 'waiting' || s.status === 'netWait')),
      click: () => actions.stopAll(),
    },
    { type: 'separator' },
    { label: t('tray.open'), click: () => actions.open() },
    { label: t('tray.openSettings'), click: () => actions.openView('settings') },
    { label: t('tray.quit'), role: 'quit' },
  ]
}

/** 메뉴가 바뀌었는지 비교하는 열쇠 (클릭 함수는 빼고 글자·구조만) */
export function menuKey(items: MenuItemConstructorOptions[]): string {
  const strip = (i: MenuItemConstructorOptions): unknown => [i.label ?? i.type ?? i.role, i.enabled, i.checked, Array.isArray(i.submenu) ? i.submenu.map(strip) : null]
  return JSON.stringify(items.map(strip))
}
