import { useEffect, useMemo } from 'react'
import { ChevronRightIcon, MonitorIcon, MonitorSmartphoneIcon, MoonIcon, SmartphoneIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { connectCardOf, noteDecision, recordCardShown, sanitizeConnectGuide, snoozeCard, type ConnectDraft } from '@shared/connectGuide'
import { entryOf, linkOf, shownStep, totalSteps, type DeviceLink, type EntryState } from '@shared/connectFlow'
import { devicesOf } from '@shared/connectModel'
import { countsAsStaff } from '@shared/quickChat'
import { isKeepAwakeActive } from '@shared/keepAwake'
import { openConnectGuide, saveConnectGuide, useConnectGuideUi } from './guideStore'
import { useConnectData } from './useConnectData'

// '휴대폰·PC 연결'의 세 입구: 오늘 화면 카드(ConnectCard) · 메뉴판 맨 아래 줄(ConnectMenuRow) · 도움말 줄(ConnectHelpRow).
// 이 PC 화면에서만 그린다(쓰는 쪽에서 IS_REMOTE_SCREEN으로 막는다) — 휴대폰·원격 화면에는 입구가 없다

/** 하던 안내: '휴대폰 2/5단계까지 했어요' */
export const draftText = (d: ConnectDraft) => t(`cg.entry.draft.${d.target}`, { n: shownStep(d.doneStep, d.method), total: totalSteps(d.method) })

const seenText = (seen: Extract<DeviceLink, { kind: 'away' }>['seen']) => (seen ? t(seen.key, { n: seen.n ?? 0, month: seen.month ?? 0, day: seen.day ?? 0 }) : null)

/** 기기 고르기 카드의 상태 꼬리표 */
export function linkText(link: DeviceLink): string {
  if (link.kind === 'on') return t('cg.pick.on')
  if (link.kind === 'off') return t('cg.entry.off')
  return (link.kind === 'away' && seenText(link.seen)) || t('cg.entry.away.idle')
}

function entryText(s: EntryState): string {
  if (s.kind === 'draft') return draftText(s.draft)
  if (s.kind === 'on') return t(`cg.entry.on.${s.who}`)
  if (s.kind === 'away') {
    const when = seenText(s.seen)
    return when ? t(`cg.entry.away.${s.who}`, { when }) : t('cg.entry.away.idle')
  }
  return t(s.kind === 'off' ? 'cg.entry.off' : 'cg.entry.none')
}

function useEntry() {
  const raw = useOffice((s) => s.settings.connectGuide)
  const guide = useMemo(() => sanitizeConnectGuide(raw), [raw])
  const { status, slots, peers, workspaces, now, loadSlots } = useConnectData({ isTsPolling: false })
  // 이 PC를 보는 PC 목록은 바뀌어도 따로 알리지 않는다 — 원격 상태가 새로 올 때와 안내 창이 닫힐 때 다시 읽는다
  const isGuideOpen = useConnectGuideUi((s) => s.start !== null)
  useEffect(loadSlots, [loadSlots, status, isGuideOpen])
  const devices = useMemo(() => (status ? devicesOf({ status, slots, peers, workspaces, now }) : []), [status, slots, peers, workspaces, now])
  const isEnabled = !!status?.isEnabled
  const state = entryOf(guide, linkOf(devices, 'phone', isEnabled, now), linkOf(devices, 'pc', isEnabled, now))
  // 시안 2번: 연결 중 PC 잠들지 않게 하기가 실제로 막고 있을 때 이 줄 밑에 '잠자기 방지 중'
  const isKeepAwakeOn = useOffice((s) => s.settings.isKeepAwakeOn === true)
  const isAwake = isKeepAwakeActive(isKeepAwakeOn, status)
  return { guide, state, isLoaded: status !== null, hasPhone: devices.some((d) => d.kind === 'phone'), isAwake }
}

/** 메뉴판 맨 아래 한 줄 (업무 모드 줄 위). 좁은 메뉴판은 아이콘 + '연결' + 상태 점 */
export function ConnectMenuRow({ isWide }: { isWide: boolean }) {
  const { state, isAwake } = useEntry()
  const sub = entryText(state)
  const label = `${t('cg.entry')} · ${sub}${isAwake ? ` · ${t('keepAwake.mark')}` : ''}`
  const open = () => openConnectGuide('pick')
  if (!isWide)
    return (
      <button type="button" data-connect-entry="menu" onClick={open} aria-label={label} title={label} className="focus-ring hover:bg-fill relative flex h-[52px] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium">
        <MonitorSmartphoneIcon aria-hidden className="size-5 text-primary" />
        <span className="w-full truncate text-center">{t('cg.entry.short')}</span>
        {(state.kind === 'on' || state.kind === 'draft') && <i aria-hidden className={cn('absolute top-1.5 right-2.5 size-[9px] rounded-full', state.kind === 'on' ? 'bg-(--ok)' : 'bg-(--wait)')} />}
      </button>
    )
  return (
    <button type="button" data-connect-entry="menu" onClick={open} title={label} className="focus-ring hover:bg-fill flex w-full min-w-0 shrink-0 items-start gap-2 rounded-[10px] px-2 py-1.5 text-left">
      {/* 아이콘·글자 자리는 위 메뉴 줄(Sidebar itemShape)과 같게 */}
      <MonitorSmartphoneIcon aria-hidden className="size-[19px] shrink-0 text-primary" strokeWidth={1.7} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm leading-5">{t('cg.entry')}</span>
        <span className="flex items-start gap-1.5 text-xs leading-[17px] text-(--text-2)">
          {state.kind === 'on' && <i aria-hidden className="mt-[5px] size-2 shrink-0 rounded-full bg-(--ok)" />}
          <span className="min-w-0 text-pretty">{sub}</span>
        </span>
        {isAwake && (
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-(--sel) px-2 py-px text-xs leading-[17px] font-semibold text-(--primary-press) dark:text-primary">
            <MoonIcon aria-hidden className="size-3" />
            {t('keepAwake.mark')}
          </span>
        )}
      </span>
    </button>
  )
}

/** 사무실 모드 창 맨 윗줄의 둥근 버튼 (메뉴판이 없을 때). 좁은 창에서는 가운데 알림과 겹쳐 숨긴다 — 도움말에 같은 입구가 있다 */
export function ConnectTopButton() {
  const { state } = useEntry()
  const label = `${t('cg.entry')} · ${entryText(state)}`
  return (
    <Button variant="secondary" size="icon" data-connect-entry="top" className="size-8 max-[1023px]:hidden" aria-label={label} title={label} onClick={() => openConnectGuide('pick')}>
      <MonitorSmartphoneIcon />
      {(state.kind === 'on' || state.kind === 'draft') && <i aria-hidden className={cn('absolute top-0 right-0 size-2 rounded-full', state.kind === 'on' ? 'bg-(--ok)' : 'bg-(--wait)')} />}
    </Button>
  )
}

/** 도움말 '더 알아보기' 맨 위 줄 — 모양은 도움말 줄 것을 받아 쓴다 */
export function ConnectHelpRow({ row, icon, sub, onOpen }: { row: string; icon: string; sub: string; onOpen: () => void }) {
  const { state } = useEntry()
  return (
    <button type="button" data-connect-entry="help" className={row} onClick={onOpen}>
      <span className={icon}>
        <MonitorSmartphoneIcon aria-hidden className="size-[18px] text-primary" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block font-semibold">{t('cg.entry')}</b>
        <span className={sub}>{state.kind === 'none' ? t('cg.entry.helpSub') : entryText(state)}</span>
      </span>
      <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
    </button>
  )
}

/** 오늘 화면 카드: 결재·질문이 처음 생긴 뒤 소개하고, 하던 안내가 있으면 이어서 하게 한다. pendingDecisions = 지금 기다리는 결재·질문 수 */
export function ConnectCard({ pendingDecisions }: { pendingDecisions: number }) {
  const { guide, isLoaded, hasPhone } = useEntry()
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const staffCount = useOffice((s) => s.staff.filter(countsAsStaff).length)
  const card = isLoaded ? connectCardOf(guide, { isOnboarded, staffCount, pendingDecisions, hasPhone, isRemoteScreen: false }, Date.now()) : { kind: 'none' as const }
  const isShown = card.kind !== 'none'
  // 결재가 생긴 적이 있다는 것과 카드를 본 날을 한 번에 저장한다 (같은 값이면 저장하지 않는다)
  useEffect(() => {
    saveConnectGuide((g) => {
      const noted = noteDecision(g, pendingDecisions)
      return isShown ? recordCardShown(noted, Date.now()) : noted
    })
  }, [pendingDecisions, isShown])
  if (card.kind === 'none') return null

  const draft = card.kind === 'resume' ? card.draft : null
  const Icon = draft?.target === 'pc' ? MonitorIcon : SmartphoneIcon
  const title = draft ? t(`cg.card.resume.${draft.target}`) : t('cg.card.title')
  const desc = draft ? t(`cg.card.resumeDesc.${draft.target}`, { n: shownStep(draft.doneStep, draft.method), total: totalSteps(draft.method) }) : t('cg.card.desc')
  return (
    <section data-connect-entry="card" aria-label={title} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-(--r-card) bg-(--surface) px-6 py-5 shadow-(--shadow-card)">
      <span aria-hidden className="grid size-[52px] shrink-0 place-items-center rounded-full bg-(--sel) text-primary">
        <Icon className="size-6" />
      </span>
      <div className="min-w-[260px] flex-1">
        <h2 className="text-[17px] leading-6 font-semibold">{title}</h2>
        <p className="text-[15px] leading-[22px] text-pretty text-(--text-2)">{desc}</p>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Button variant="ghost" size="lg" onClick={() => saveConnectGuide((g) => snoozeCard(g, Date.now()))}>
          {t('cg.card.later')}
        </Button>
        <Button size="lg" className="px-5" onClick={() => openConnectGuide(draft ? 'resume' : 'phone')}>
          {t(draft ? 'cg.resume' : 'cg.card.go')}
        </Button>
      </div>
    </section>
  )
}
