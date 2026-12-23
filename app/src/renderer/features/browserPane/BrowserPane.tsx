import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ChevronLeftIcon, ChevronRightIcon, CopyIcon, EllipsisIcon, ExternalLinkIcon, GlobeIcon, LockIcon, Maximize2Icon, Minimize2Icon, PencilLineIcon, RotateCwIcon, SquareMousePointerIcon, XIcon } from 'lucide-react'
import { isRoomBrowser, toWebUrl, type BrowserElement, type BrowserPageEntry, type BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import type { Staff } from '@shared/types'
import { addDraftFiles } from '@/components/attachments'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { copyText } from '@/lib/copyText'
import { appendText, readDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN, IS_TOUCH } from '@/shell'
import { useBackLayer } from '@/mobile/backStack'
import { useOffice } from '@/store'
import { askConfirm } from '../settingsKit'
import { Avatar } from '../StaffCard'
import { hhmm, isPhoneNow } from '../talkKit'
import { useThread } from '../roomWork/thread'
import { browserOwner, OwnerIcon, OwnerRow, ownerTitle, type BrowserOwner } from './BrowserOwner'
import { browserAsk, foldBrowserPane, hideBrowserPane, isBlank, isInRoomOf, isMyTurn, openBrowserPane, receiveStates, tabName, useBrowserPane, waitingNames } from './browserStore'
import { isMac, zoomKey } from './keys'
import { LookMenu } from './LookMenu'
import { markTarget } from './mark'
import { MarkLayer, type Shot } from './MarkLayer'
import { PageView, pictureBox } from './PageView'
import { PaneHandle, paneWidth, readRatio, usePaneFit } from './paneFit'
import { elementNote } from './pick'
import { PickLayer } from './PickLayer'
import { TabBar } from './TabBar'

/** 판이 이보다 좁으면 창으로 꺼내기·크게·표시해서 보내기를, 더 좁으면 앞으로까지 더보기로 옮긴다 */
const NARROW = 605
const TINY = 440

// 오른쪽 브라우저 칸 (시안 docs/design-refresh/browser-frame-compare.html '가', 12-22 대표): 한 판 안에 위 도구 줄 → 탭 줄 → 페이지(폭 전부) → 아래 조작 줄.
// 좁으면 일부 도구는 더보기로 간다. 맨 오른쪽 ✕는 칸만 닫는다 — 탭과 직원이 하던 일은 그대로 (12-23 대표).
// 맨 위 한 줄은 누구 브라우저인지(방·직원, BrowserOwner). 방 브라우저는 그 방 대화 옆에만 보이고, 대표와 그 방 직원들이 차례대로 쓴다
// 직원이 쓰는 진짜 크롬을 실시간으로 보여 준다. 조작은 한 번에 한쪽만. PC·태블릿은 앱 틀(App.tsx)의 본문과 직원 패널 사이에, 폰은 폰 틀(PhoneShell)에 화면 전체로

export function BrowserPane() {
  const { openId, openView, states } = useBrowserPane()
  const office = useOffice(useShallow((s) => ({ staff: s.staff, teams: s.teams, labs: s.labs, chatGroups: s.chatGroups })))
  const owner = openId ? browserOwner(openId, office) : null
  const isHere = useOffice((s) => (openId && isRoomBrowser(openId) ? isInRoomOf(openId, s) : s.view === openView || s.selectedId === openId))
  useEffect(() => {
    void window.officeBrowser?.state().then(receiveStates)
    return window.officeBrowser?.onState(receiveStates)
  }, [])
  if (!openId || !owner || !isHere) return null
  return <Pane key={openId} id={openId} owner={owner} state={states.find((b) => b.staffId === openId)} />
}

function Pane({ id, owner, state }: { id: string; owner: BrowserOwner; state: BrowserViewState | undefined }) {
  const isFull = useBrowserPane((s) => s.isFull)
  const fit = usePaneFit()
  const [ratio, setRatio] = useState(readRatio)
  const [lastAt, setLastAt] = useState(0)
  const lastAtRef = useRef(0)
  const imgRef = useRef<HTMLImageElement>(null)
  const [hasFrame, setHasFrame] = useState(false)
  /** 표시하려고 멈춘 그림 (표시하는 동안만) */
  const [shot, setShot] = useState<Shot | null>(null)
  /** 요소를 고르기 시작했을 때의 탭·주소·차례. 하나라도 바뀌면 고르기를 끝낸다 */
  const [pickedAt, setPickedAt] = useState<string | null>(null)
  const pageKey = state?.status === 'live' && state.place === 'inside' && !state.dialog ? [state.activeId, activeUrl(state), state.owner, state.controller].join(' ') : null
  const isPicking = pickedAt !== null && pickedAt === pageKey && !shot
  useEffect(() => {
    if (!isPicking) setPickedAt(null)
  }, [isPicking])
  const isCover = !!fit && (isFull || !fit.canSplit)
  // 휴대폰 뒤로 가기와 같은 규칙: 덮은 화면은 하나씩 접힌다
  const leaveCover = owner.kind === 'room' ? hideBrowserPane : foldBrowserPane
  useBackLayer(isCover, leaveCover, 'panel')
  // 덮인 본문은 탭 키로 들어가지 못하게
  useEffect(() => {
    const main = document.querySelector<HTMLElement>('.app-body > main')
    if (!isCover || !main) return
    main.inert = true
    return () => {
      main.inert = false
    }
  }, [isCover])
  // 끊긴 순간의 시각만 남긴다 (그림마다 다시 그리지 않게)
  const isGone = !state
  useEffect(() => {
    if (isGone) setLastAt(lastAtRef.current)
  }, [isGone])
  if (!fit) return null
  const width = isCover ? fit.room : paneWidth(fit.room, ratio)
  const innerWidth = width - (isCover ? 24 : 12)
  const canMark = hasFrame && state?.status === 'live' && state.place === 'inside' && activeUrl(state) !== ''
  const startMark = async () => {
    const img = imgRef.current
    if (!img) return
    // 다음 그림이 와도 바뀌지 않게 따로 담는다
    const image = new Image()
    image.src = img.src
    try {
      await image.decode()
      setShot({ image, unit: image.naturalWidth / pictureBox(img).width })
    } catch {
      showToast({ kind: 'err', title: t('browserView.mark.failed') })
    }
  }
  const togglePick = () => setPickedAt(isPicking ? null : pageKey)
  const attachMark = (file: File) => {
    addDraftFiles(`${inputOf().key}:files`, [file])
    setShot(null)
    goToInput('')
  }
  const attachElement = (el: BrowserElement) => {
    const tab = state?.tabs.find((x) => x.id === state.activeId)
    setPickedAt(null)
    if (tab) goToInput(elementNote(el, tab))
  }
  const inputOf = () => markTarget(id, useOffice.getState(), useThread.getState().openId)
  /** 이 직원·방의 대화 입력칸으로 간다. 글이 있으면 쓰던 글 뒤에 붙인다 */
  const goToInput = (text: string) => {
    const office = useOffice.getState()
    const target = inputOf()
    if (target.place === 'panel') {
      office.select(id)
      // 빈 글이면 쓰던 글은 그대로 두고 대화 탭으로 옮겨 입력칸에 커서를 둔다
      office.setStaffDraft({ staffId: id, text })
    } else if (text) office.setChatDraft(appendText(readDraft(`${target.key}:draft`, ''), text))
    // 입력칸을 덮고 있으면 비켜 준다 (PC에서 직원 패널은 덮이지 않는다)
    if (!isCover || (target.place === 'panel' && !isPhoneNow())) return
    if (fit.canSplit) useBrowserPane.setState({ isFull: false })
    else leaveCover()
  }
  const isMine = isMyTurn(state) && state?.place === 'inside'
  /** 화면 배율 키는 페이지·주소칸 어디에 커서가 있어도 이 칸이 먼저 받는다 (앱 전체 배율로 가지 않게) */
  const handleZoomKey = (e: KeyboardEvent) => {
    const to = isMine && !shot ? zoomKey(e.nativeEvent, isMac()) : null
    if (!to) return
    e.preventDefault()
    e.stopPropagation()
    void window.officeBrowser?.look(id, { set: 'zoom', to })
  }
  return (
    <>
      {!isCover && <PaneHandle room={fit.room} ratio={ratio} onRatio={setRatio} />}
      <section
        onKeyDownCapture={handleZoomKey}
        data-browser-pane
        aria-label={ownerTitle(owner)}
        style={isCover ? { left: fit.left, width } : { width }}
        className={cn('flex min-h-0 shrink-0 flex-col pt-1 pr-3 pb-3', isCover && 'bg-page absolute inset-y-0 z-20 pl-3 phone:fixed phone:inset-0 phone:!left-0 phone:!mt-0 phone:z-50 phone:!w-full phone:p-0 phone:pb-(--ime)')}
      >
        <div className="glass flex min-h-0 flex-1 flex-col overflow-hidden rounded-(--r-in) phone:rounded-none phone:pt-[env(safe-area-inset-top)] phone:pb-[env(safe-area-inset-bottom)]">
          <div inert={!!shot} className={cn('shrink-0', shot && 'opacity-50')}>
            <OwnerRow id={id} owner={owner} />
            <ToolRow staffId={id} state={state} width={innerWidth} canExpand={fit.canSplit} isFull={isFull} onMark={canMark ? startMark : undefined} onPick={canMark && pageKey ? togglePick : undefined} isPicking={isPicking} />
            {state && <TabBar staffId={id} state={state} isMine={isMine} />}
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <PageView staffId={id} state={state} imgRef={imgRef} hasFrame={hasFrame} isHeld={!!shot} isPicking={isPicking} onFrame={() => ((lastAtRef.current = Date.now()), setHasFrame(true))}>
              <PageNote staffId={id} state={state} lastAt={lastAt} />
              {isPicking && <PickLayer staffId={id} imgRef={imgRef} canScroll={isMine} onClose={() => setPickedAt(null)} onPick={attachElement} />}
            </PageView>
            {/* 표시하는 동안에도 자리는 지킨다 — 페이지 칸 크기가 바뀌면 페이지가 다시 배치된다 */}
            <div className={cn('shrink-0', shot && 'invisible')}>
              {owner.kind === 'staff' ? (
                <TurnRow staff={owner.staff} state={state} onMark={canMark ? startMark : undefined} hasMark={innerWidth > NARROW} />
              ) : (
                <RoomTurnRow id={id} state={state} onMark={canMark ? startMark : undefined} hasMark={innerWidth > NARROW} isCover={isCover} />
              )}
            </div>
            {shot && <MarkLayer shot={shot} onClose={() => setShot(null)} onAttach={attachMark} />}
          </div>
        </div>
      </section>
    </>
  )
}

async function moveBrowser(staffId: string, place: BrowserViewState['place']) {
  if (place === 'window' && !(await askConfirm({ title: t('browserView.popOut.title'), desc: t('browserView.popOut.desc'), confirmLabel: t('browserView.popOut.ok') }))) return
  await window.officeBrowser?.move(staffId, place).catch(() => showToast({ kind: 'err', title: t('browserView.failed') }))
}

const hostOf = (url: string) => (URL.canParse(url) ? new URL(url).host : '') || url

/** onMark·onPick이 없으면 지금은 표시하거나 고를 화면이 없는 것 */
function ToolRow({ staffId, state, width, canExpand, isFull, onMark, onPick, isPicking }: { staffId: string; state: BrowserViewState | undefined; width: number; canExpand: boolean; isFull: boolean; onMark: (() => void) | undefined; onPick: (() => void) | undefined; isPicking: boolean }) {
  const isMine = isMyTurn(state) && state?.place === 'inside'
  const tab = state?.tabs.find((x) => x.id === state.activeId)
  const isNarrow = width <= NARROW
  const isTiny = width <= TINY
  const nav = (to: 'back' | 'forward' | 'reload') => void window.officeBrowser?.nav(staffId, { to })
  // 창으로 꺼내기는 PC 앞에서만
  const canPop = state?.place === 'inside' && !IS_REMOTE_SCREEN
  const foldLabel = t(isRoomBrowser(staffId) ? 'browserView.room.fold' : 'browserView.fold')
  const toggleFull = () => useBrowserPane.setState({ isFull: !isFull })
  const fullLabel = t(isFull ? 'browserView.half' : 'browserView.full')
  const tool = (label: string, icon: ReactNode, onClick: () => void, isDisabled = false) => (
    <Button type="button" size="icon" variant="ghost" className="size-8 disabled:bg-transparent" disabled={isDisabled} aria-label={label} title={label} onClick={onClick}>
      {icon}
    </Button>
  )
  return (
    <div className={cn('flex shrink-0 items-center gap-0.5', isNarrow ? 'p-1.5' : 'px-2.5 py-2')}>
      {tool(t('browserView.back'), <ChevronLeftIcon />, () => nav('back'), !isMine)}
      {!isTiny && tool(t('browserView.forward'), <ChevronRightIcon />, () => nav('forward'), !isMine)}
      {tool(t('browserView.reload'), <RotateCwIcon />, () => nav('reload'), !isMine)}
      <Address key={state?.activeId} staffId={staffId} state={state} isMine={isMine} hasIcon={!isNarrow} />
      <LookMenu staffId={staffId} state={state} isMine={isMine} />
      {!isTiny && (
        <Button type="button" size="icon" variant={isPicking ? 'secondary' : 'ghost'} className="size-8 disabled:bg-transparent" disabled={!onPick} aria-pressed={isPicking} aria-label={t('browserView.pick')} title={t('browserView.pick')} onClick={onPick}>
          <SquareMousePointerIcon className={isPicking ? 'text-primary' : undefined} />
        </Button>
      )}
      {!isNarrow && canPop && tool(t('browserView.popOut'), <ExternalLinkIcon />, () => void moveBrowser(staffId, 'window'))}
      {!isNarrow && canExpand && tool(fullLabel, isFull ? <Minimize2Icon /> : <Maximize2Icon />, toggleFull)}
      <PopMenu icon={<EllipsisIcon />} label={t('browserView.more')} opens="down" menuWidth={280} buttonClassName="size-8" isDisabled={!state}>
        {(close) => (
          <>
            {isTiny && isMine && (
              <PopMenuItem icon={<ChevronRightIcon />} onClick={() => (nav('forward'), close())}>
                {t('browserView.forward')}
              </PopMenuItem>
            )}
            {IS_TOUCH && isMine && (
              <PopMenuItem icon={<CopyIcon />} onClick={() => (void window.officeBrowser?.copy(staffId), close())}>
                {t('browserView.phone.copy')}
              </PopMenuItem>
            )}
            {isTiny && onPick && (
              <PopMenuItem icon={<SquareMousePointerIcon />} onClick={() => (close(), onPick())}>
                {t('browserView.pick')}
              </PopMenuItem>
            )}
            {isNarrow && onMark && (
              <PopMenuItem icon={<PencilLineIcon />} onClick={() => (close(), onMark())}>
                {t('browserView.mark')}
              </PopMenuItem>
            )}
            {isNarrow && canPop && (
              <PopMenuItem icon={<ExternalLinkIcon />} onClick={() => (close(), void moveBrowser(staffId, 'window'))}>
                {t('browserView.popOut')}
              </PopMenuItem>
            )}
            {isNarrow && canExpand && (
              <PopMenuItem icon={isFull ? <Minimize2Icon /> : <Maximize2Icon />} onClick={() => (toggleFull(), close())}>
                {fullLabel}
              </PopMenuItem>
            )}
            <PopMenuItem
              icon={<CopyIcon />}
              onClick={() => {
                void copyText(activeUrl(state)).then((isOk) => isOk && showToast({ kind: 'ok', title: t('browserView.copied') }))
                close()
              }}
            >
              {t('browserView.copyUrl')}
            </PopMenuItem>
            {isMine && tab && (
              <PopMenuItem icon={<XIcon />} title={tabName(tab)} onClick={() => (void window.officeBrowser?.tab(staffId, { do: 'close', id: tab.id }), close())}>
                <span className="truncate">{t('browserView.closeTab', { title: tabName(tab) })}</span>
              </PopMenuItem>
            )}
            <TabHistory staffId={staffId} canGo={isMine} onDone={close} />
          </>
        )}
      </PopMenu>
      <Button type="button" size="icon" variant="secondary" className="text-foreground ml-1 size-8" aria-label={foldLabel} title={foldLabel} onClick={() => void foldBrowserPane()}>
        <XIcon />
      </Button>
    </div>
  )
}

const activeUrl = (state: BrowserViewState | undefined) => {
  const url = state?.tabs.find((x) => x.id === state.activeId)?.url ?? ''
  return isBlank(url) ? '' : url
}

/** 평소에는 사이트 이름만. 누르면 전체 주소가 보이고, 대표 차례에는 고쳐서 옮겨 간다 */
function Address({ staffId, state, isMine, hasIcon }: { staffId: string; state: BrowserViewState | undefined; isMine: boolean; hasIcon: boolean }) {
  const url = activeUrl(state)
  const [typed, setTyped] = useState<string | null>(null)
  // 대표가 새로 연 빈 탭이면 바로 주소를 치게 한다
  const isBlankTab = state?.tabs.some((x) => x.id === state.activeId && isBlank(x.url)) ?? false
  useEffect(() => setTyped((v) => (isMine && isBlankTab ? '' : v === '' ? null : v)), [isMine, isBlankTab])
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (typed === null || !isMine || !toWebUrl(typed)) return
    void window.officeBrowser?.nav(staffId, { to: 'url', url: typed })
    setTyped(null)
  }
  if (typed === null) {
    const Icon = url.startsWith('https:') ? LockIcon : GlobeIcon
    return (
      <Button type="button" size="sm" variant="secondary" disabled={!state} aria-label={`${t('browserView.address')} ${url}`} title={url} onClick={() => setTyped(url)} className="text-foreground mx-1 min-w-0 flex-1 text-[13px] font-normal">
        {hasIcon && url && <Icon className="size-3.5" />}
        <span className="truncate">{url ? hostOf(url) : t('browserView.address')}</span>
      </Button>
    )
  }
  return (
    <form onSubmit={handleSubmit} className="mx-1 min-w-0 flex-1">
      <Input autoFocus aria-label={t('browserView.address')} placeholder={t('browserView.address.hint')} className="h-8 text-[13px]" readOnly={!isMine} value={typed} onFocus={(e) => e.currentTarget.select()} onBlur={() => setTyped(null)} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setTyped(null))} onChange={(e) => setTyped(e.target.value)} />
    </form>
  )
}

/** 이 탭이 지나온 페이지. 옮겨 가기는 대표 차례에만 */
function TabHistory({ staffId, canGo, onDone }: { staffId: string; canGo: boolean; onDone: () => void }) {
  const [entries, setEntries] = useState<BrowserPageEntry[]>([])
  useEffect(() => void window.officeBrowser?.history(staffId).then(setEntries), [staffId])
  return (
    <div className="mt-1 border-t border-(--line) pt-1">
      <p className="text-muted-foreground px-2.5 py-1 text-xs">{t('browserView.history')}</p>
      {!entries.length && <p className="text-muted-foreground px-2.5 py-1 text-sm">{t('browserView.history.empty')}</p>}
      <ul className="max-h-60 overflow-y-auto">
        {entries.map((e) => (
          <li key={e.id}>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!canGo || e.isCurrent}
              title={e.url}
              onClick={() => {
                void window.officeBrowser?.nav(staffId, { to: 'entry', id: e.id })
                onDone()
              }}
              className={cn('text-foreground disabled:text-foreground block h-auto w-full truncate rounded-(--r-menu-item) px-2.5 py-1.5 text-left font-normal disabled:bg-transparent', e.isCurrent && 'font-semibold')}
            >
              {isBlank(e.url) ? t('browserView.newTab') : e.title || e.url}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 누가 조작 중인지 + [내가 조작]·[돌려주기]. 직원이 로그인·결제 칸 앞에서 기다리면 눈에 띄게 */
function TurnRow({ staff, state, onMark, hasMark }: { staff: Staff; state: BrowserViewState | undefined; onMark: (() => void) | undefined; hasMark: boolean }) {
  const isMine = isMyTurn(state)
  const isOther = state?.owner === 'user' && !isMine
  const ask = state?.owner === 'user' ? null : browserAsk(staff)
  const key = isMine ? 'browserView.myTurn' : isOther ? 'browserView.otherTurn' : ask === 'secret' ? 'browserView.secret' : ask ? 'browserView.asking' : staff.status === 'idle' ? 'browserView.staffIdle' : 'browserView.staffTurn'
  return (
    <div className={cn('flex min-h-12 shrink-0 items-center gap-2 py-2 pr-2.5 pl-4 text-[13px]', ask && 'bg-wait-bg')}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', isMine ? 'bg-primary' : ask ? 'bg-(--status-waiting)' : 'bg-(--status-working)')} />
      <p role="status" className={cn('min-w-0 flex-1 leading-[1.35] font-semibold break-keep', isMine && 'text-primary')}>
        {state && t(key, { name: staff.name })}
        {ask === 'secret' && <span className="text-muted-foreground block text-xs font-normal">{t('browserView.secret.hint')}</span>}
      </p>
      <OtherBrowsers id={staff.id} />
      {state && hasMark && <MarkButton onMark={onMark} />}
      {state && (
        <Button size="sm" variant={isMine || ask === 'secret' ? 'default' : 'outline'} className={cn(!isMine && ask !== 'secret' && 'bg-surface shadow-[0_0_0_1px_var(--line)]')} disabled={state.status !== 'live' || (IS_REMOTE_SCREEN && state.place === 'window')} onClick={() => void (isMine ? window.officeBrowser?.give(staff.id) : window.officeBrowser?.take(staff.id))}>
          {t(isMine ? 'browserView.give' : 'browserView.take')}
        </Button>
      )}
    </div>
  )
}

/** 켜져 있는 다른 브라우저로 옮겨 가기 */
function OtherBrowsers({ id }: { id: string }) {
  const states = useBrowserPane((s) => s.states)
  const office = useOffice(useShallow((s) => ({ staff: s.staff, teams: s.teams, labs: s.labs, chatGroups: s.chatGroups })))
  const others = states.flatMap((b) => {
    const owner = b.staffId === id ? null : browserOwner(b.staffId, office)
    return owner ? [{ id: b.staffId, owner }] : []
  })
  if (!others.length) return null
  return (
    <PopMenu icon={<span className="text-[13px]">+{others.length}</span>} label={others.map((o) => ownerTitle(o.owner)).join(', ')} opens="up" buttonClassName="size-8">
      {(close) =>
        others.map((o) => (
          <PopMenuItem key={o.id} icon={<OwnerIcon owner={o.owner} />} onClick={() => (openBrowserPane(o.id), close())}>
            <span className="truncate">{ownerTitle(o.owner)}</span>
          </PopMenuItem>
        ))
      }
    </PopMenu>
  )
}

function MarkButton({ onMark }: { onMark: (() => void) | undefined }) {
  return (
    <Button size="sm" variant="ghost" disabled={!onMark} className="disabled:bg-transparent" onClick={onMark}>
      <PencilLineIcon />
      {t('browserView.mark')}
    </Button>
  )
}

/** 방 브라우저의 조작 줄: 지금 누구 차례인지·누가 기다리는지, [내가 조작]·[직원에게 넘기기]. 대화를 덮고 있으면 켜 둔 채 대화로 돌아가는 버튼 */
function RoomTurnRow({ id, state, onMark, hasMark, isCover }: { id: string; state: BrowserViewState | undefined; onMark: (() => void) | undefined; hasMark: boolean; isCover: boolean }) {
  const staff = useOffice((s) => s.staff)
  const isMine = isMyTurn(state)
  const holder = state?.owner === 'staff' ? staff.find((s) => s.id === state.turn) : undefined
  const ask = browserAsk(holder)
  const names = state ? waitingNames(state, staff) : ''
  const key = isMine ? 'browserView.room.mine' : state?.owner === 'user' ? 'browserView.room.other' : ask === 'secret' ? 'browserView.secret' : ask ? 'browserView.asking' : holder ? 'browserView.room.turn' : 'browserView.room.free'
  // 지금 눌러야 일이 풀리는 버튼만 진하게
  const isUrgent = isMine ? names !== '' : ask === 'secret'
  return (
    <div data-room-turn={isMine ? 'mine' : (holder?.id ?? state?.owner)} className={cn('flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 py-2 pr-2.5 pl-4 text-[13px]', ask && 'bg-wait-bg')}>
      {holder ? <Avatar avatar={holder.avatar} name={holder.name} teamId={holder.teamId} className="size-6 shrink-0 rounded-lg" /> : <span aria-hidden className={cn('size-2 shrink-0 rounded-full', isMine ? 'bg-primary' : 'bg-(--status-working)')} />}
      <div role="status" className="min-w-0 flex-[1_1_120px] leading-[1.35] break-keep">
        <p className={cn('font-semibold', isMine && 'text-primary')}>{state && t(key, { name: holder?.name ?? '' })}</p>
        {ask === 'secret' && <p className="text-muted-foreground text-xs">{t('browserView.secret.hint')}</p>}
        {names && <p className="text-muted-foreground text-xs">{t('browserView.room.waiting', { names })}</p>}
      </div>
      <OtherBrowsers id={id} />
      {state && hasMark && <MarkButton onMark={onMark} />}
      {state && (
        <Button size="sm" variant={isUrgent ? 'default' : 'outline'} className={cn(!isUrgent && 'bg-surface shadow-[0_0_0_1px_var(--line)]')} disabled={state.status !== 'live' || (IS_REMOTE_SCREEN && state.place === 'window')} onClick={() => void (isMine ? window.officeBrowser?.give(id) : window.officeBrowser?.take(id))}>
          {t(isMine ? 'browserView.room.handOver' : 'browserView.take')}
        </Button>
      )}
      {isCover && (
        <Button size="sm" variant={isUrgent ? 'outline' : 'default'} onClick={hideBrowserPane}>
          {t('browserView.room.toChat')}
        </Button>
      )}
    </div>
  )
}

/** 페이지 자리에 그림 대신(또는 위에) 보이는 안내 */
function PageNote({ staffId, state, lastAt }: { staffId: string; state: BrowserViewState | undefined; lastAt: number }) {
  if (!state) return <p className="bg-popover text-popover-foreground absolute inset-x-3 bottom-3 rounded-(--r-in) px-3 py-2 text-center text-[13px] shadow-(--shadow-card)">{lastAt ? t('browserView.ended', { time: hhmm(lastAt) }) : t('browserView.empty')}</p>
  const isOutside = state.place === 'window' && state.status === 'live'
  // 빈 탭은 크롬이 까맣게 그리기도 해 안내로 덮는다
  if (!isOutside && state.status === 'live' && activeUrl(state)) return null
  return (
    <div className="bg-surface absolute inset-0 grid place-content-center justify-items-center gap-3 p-6 text-center">
      <p className="font-semibold">{t(state.status === 'starting' ? 'browserView.starting' : isOutside ? 'browserView.outside.title' : isMyTurn(state) ? 'browserView.startHere' : 'browserView.empty')}</p>
      {isOutside && (
        <>
          <p className="text-muted-foreground max-w-[360px] text-sm break-keep">{t(IS_REMOTE_SCREEN ? 'browserView.phone.outside' : 'browserView.outside.desc')}</p>
          {!IS_REMOTE_SCREEN && (
            <Button size="sm" variant="secondary" onClick={() => void moveBrowser(staffId, 'inside')}>
              {t('browserView.bringIn')}
            </Button>
          )}
        </>
      )}
    </div>
  )
}
