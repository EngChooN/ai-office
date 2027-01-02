import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ChevronLeftIcon, ChevronRightIcon, CopyIcon, EllipsisIcon, ExternalLinkIcon, Maximize2Icon, MessageCircleIcon, Minimize2Icon, RotateCwIcon, XIcon } from 'lucide-react'
import { isRoomBrowser, type BrowserElement, type BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import { addDraftFiles } from '@/components/attachments'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'
import { WindowLights } from '@/components/window-lights'
import { copyText } from '@/lib/copyText'
import { appendText, readDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN, IS_TOUCH } from '@/shell'
import { useBackLayer } from '@/mobile/backStack'
import { useLeaveLayer } from '@/lib/leaveLayers'
import { useOffice } from '@/store'
import { useWindowFrame } from '@/features/officeFloat'
import { BROWSER_WINDOW, closeWindow, isViewOpenNow, lowerWindow, raiseWindow, shownViewNow, useIsViewOpen, useOfficeWindow, setWindowFull, setWindowWide } from '@/features/officeWindow'
import { askConfirm } from '../settingsKit'
import { hhmm, isPhoneNow } from '../talkKit'
import { useThread } from '../roomWork/thread'
import { Address } from './Address'
import { browserOwner, OwnerRow, ownerTitle, type BrowserOwner } from './BrowserOwner'
import { DoneButton, SecretNotice, StatusLine } from './BrowserStatus'
import { activeUrl, canUse, closeRoomLabel, foldBrowserPane, hideBrowserPane, isInRoomOf, receiveStates, tabName, useBrowserPane } from './browserStore'
import { isMac, zoomKey } from './keys'
import { LookMenu } from './LookMenu'
import { markTarget, type Mark, type MarkTool } from './mark'
import { MarkLayer, type Shot } from './MarkLayer'
import { OtherBrowsers } from './OtherBrowsers'
import { PageTools, type PageTool } from './PageTools'
import { PageView, pictureBox } from './PageView'
import { PaneHandle, paneWidth, readRatio, usePaneFit } from './paneFit'
import { PhoneAddressBar, PhoneStatusBar } from './PhoneBars'
import { elementNote } from './pick'
import { PickLayer } from './PickLayer'
import { TabBar } from './TabBar'
import { TabHistory } from './TabHistory'

/** 판이 이보다 좁으면 창으로 꺼내기·크게·표시해서 보내기를, 더 좁으면 앞으로까지 더보기로 옮긴다 */
const NARROW = 605
const TINY = 440
/** 이 폭부터 도구 줄이 넓어진다 — 창을 끄는 중에도 바로 바꾼다 */
const BREAKS = [TINY + 1, NARROW + 1]

// 오른쪽 브라우저 칸 (시안 docs/design-refresh/browser-frame-compare.html '가', 12-22 대표): 둥근 판·바깥 여백 없이 칸을 꽉 채운다(12-30 대표). 위 도구 줄 → 탭 줄 → 페이지(폭 전부) → 아래 도구 모음(PageTools, 늘 보인다).
// 좁으면 일부 도구는 더보기로 간다. 맨 오른쪽 ✕는 칸만 닫는다 — 탭과 직원이 하던 일은 그대로 (12-23 대표).
// 맨 위 한 줄은 누구 브라우저인지(방·직원, BrowserOwner). 방 브라우저는 그 방 대화 옆에만 보이고, 대표와 그 방 직원들이 차례대로 쓴다
// 직원이 쓰는 진짜 크롬을 실시간으로 보여 준다. 대표는 언제든 바로 만지고, 그동안 직원 도구는 저절로 기다렸다가 잇는다. PC·태블릿은 앱 틀(App.tsx)의 본문과 직원 패널 사이에, 폰은 폰 틀(PhoneShell)에 화면 전체로
// 폰(isPhone)은 배치가 다르다: 위에 상태 줄, 아래에 주소 줄과 도구 모음 (PhoneBars, 시안 docs/design-refresh/mobile-browser-2026-12 'B', 12-23 대표)

export function BrowserPane({ isPhone = false }: { isPhone?: boolean }) {
  const { openId, openView, states } = useBrowserPane()
  const office = useOffice(useShallow((s) => ({ staff: s.staff, teams: s.teams, labs: s.labs, chatGroups: s.chatGroups })))
  const owner = openId ? browserOwner(openId, office) : null
  const isChatOpen = useIsViewOpen('chat')
  const isViewOpen = useIsViewOpen(openView)
  // 사무실에서는 따로 떠 있는 창이라 다른 창을 닫아도 남는다 (방 브라우저는 그 방 대화가 열려 있는 동안)
  const isFloating = useOfficeWindow((s) => s.stage !== null) && !isPhone
  const isHere = useOffice((s) => (openId && isRoomBrowser(openId) ? isInRoomOf(openId, { view: isChatOpen ? 'chat' : s.view, chatRoom: s.chatRoom }) : isFloating || isViewOpen || s.selectedId === openId))
  useEffect(() => window.officeBrowser?.onState(receiveStates), [])
  // 칸을 열 때마다 지금 상태를 다시 묻는다 — 소식을 한 번 놓쳐도 단추가 모두 꺼진 채로 남지 않게
  useEffect(() => {
    void window.officeBrowser?.state().then(receiveStates)
  }, [openId])
  if (!openId || !owner || !isHere) return null
  return <Pane key={openId} isFloating={isFloating} id={openId} owner={owner} state={states.find((b) => b.staffId === openId)} isPhone={isPhone} />
}

function Pane({ id, owner, state, isPhone, isFloating }: { isFloating: boolean; id: string; owner: BrowserOwner; state: BrowserViewState | undefined; isPhone: boolean }) {
  const isFull = useBrowserPane((s) => s.isFull)
  const fit = usePaneFit()
  const [ratio, setRatio] = useState(readRatio)
  const [lastAt, setLastAt] = useState(0)
  const lastAtRef = useRef(0)
  const imgRef = useRef<HTMLImageElement>(null)
  const [hasFrame, setHasFrame] = useState(false)
  /** 그리려고 멈춘 그림 (그리는 동안만) */
  const [shot, setShot] = useState<Shot | null>(null)
  const [markTool, setMarkTool] = useState<MarkTool>('arrow')
  const [marks, setMarks] = useState<Mark[]>([])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /** 요소를 고르기 시작했을 때의 탭·주소. 하나라도 바뀌면 고르기를 끝낸다 */
  const [pickedAt, setPickedAt] = useState<string | null>(null)
  const pageKey = state?.status === 'live' && state.place === 'inside' && !state.dialog ? [state.activeId, activeUrl(state)].join(' ') : null
  const isPicking = pickedAt !== null && pickedAt === pageKey && !shot
  useEffect(() => {
    if (!isPicking) setPickedAt(null)
  }, [isPicking])
  const isCover = !isFloating && !!fit && (isFull || !fit.canSplit)
  const isScreen = useOfficeWindow((s) => s.full === BROWSER_WINDOW)
  const { ref: frameRef, frame, bar, edges, width: frameWidth } = useWindowFrame(BROWSER_WINDOW, { isOn: isFloating, breaks: BREAKS })
  useEffect(() => {
    if (!isFloating) return
    raiseWindow(BROWSER_WINDOW)
    return () => closeWindow(BROWSER_WINDOW)
  }, [isFloating])
  // 휴대폰 뒤로 가기와 같은 규칙: 덮은 화면은 하나씩 접힌다
  const leaveCover = owner.kind === 'room' ? hideBrowserPane : foldBrowserPane
  useBackLayer(isCover, leaveCover, 'panel')
  useLeaveLayer(isCover, { isCovering: () => true, isDirty: () => marks.length > 0, close: leaveCover })
  // 덮인 본문·대화 칸은 탭 키로 들어가지 못하게
  /** 대화(입력칸)가 이 칸에 덮였는지 — 사무실에서는 대화가 위에 뜬 창에 있어 본문을 덮어도 그대로 보인다 */
  const isChatCovered = useOfficeWindow((s) => s.view === null) && isCover
  useEffect(() => {
    if (!isCover) return
    const covered = document.querySelectorAll<HTMLElement>('.app-body > main')
    for (const el of covered) el.inert = true
    return () => {
      for (const el of covered) el.inert = false
    }
  }, [isCover])
  // 끊긴 순간의 시각만 남긴다 (그림마다 다시 그리지 않게)
  const isGone = !state
  useEffect(() => {
    if (isGone) setLastAt(lastAtRef.current)
  }, [isGone])
  if (!fit) return null
  const width = isFloating ? frameWidth : isCover ? fit.room : paneWidth(fit.room, ratio)
  const isUsable = canUse(state)
  const hasPage = hasFrame && isUsable && activeUrl(state) !== ''
  const startMark = async (tool: MarkTool) => {
    const img = imgRef.current
    if (!img) return
    // 다음 그림이 와도 바뀌지 않게 따로 담는다
    const image = new Image()
    image.src = img.src
    try {
      await image.decode()
      setMarks([])
      setMarkTool(tool)
      setPickedAt(null)
      setShot({ image, unit: image.naturalWidth / pictureBox(img).width })
    } catch {
      showToast({ kind: 'err', title: t('browserView.mark.failed') })
    }
  }
  /** 고른 도구를 다시 누르면 끄고 페이지 조작으로 돌아간다. 그린 것이 있으면 [닫기]로만 버린다 */
  const chooseTool = (tool: PageTool) => {
    if (tool === 'pick') {
      setShot(null)
      setPickedAt(isPicking ? null : pageKey)
    } else if (!shot) void startMark(tool)
    else if (tool !== markTool) setMarkTool(tool)
    else if (!marks.length) setShot(null)
  }
  const attachMark = () => {
    canvasRef.current?.toBlob(
      (blob) => {
        if (!blob) return showToast({ kind: 'err', title: t('browserView.mark.failed') })
        addDraftFiles(`${inputOf().key}:files`, [new File([blob], `${t('browserView.mark.file')}.jpg`, { type: blob.type })])
        setShot(null)
        goToInput('')
      },
      'image/jpeg',
      0.92,
    )
  }
  const attachElement = (el: BrowserElement) => {
    const tab = state?.tabs.find((x) => x.id === state.activeId)
    setPickedAt(null)
    if (tab) goToInput(elementNote(el, tab))
  }
  const inputOf = () => markTarget(id, { ...useOffice.getState(), view: isViewOpenNow('chat') ? 'chat' : shownViewNow() }, useThread.getState().openId)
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
    if (!isChatCovered || (target.place === 'panel' && !isPhoneNow())) return
    if (isFloating) setWindowWide(BROWSER_WINDOW, false)
    else if (fit.canSplit) useBrowserPane.setState({ isFull: false })
    else leaveCover()
  }
  /** 화면 배율 키는 페이지·주소칸 어디에 커서가 있어도 이 칸이 먼저 받는다 (앱 전체 배율로 가지 않게) */
  const handleZoomKey = (e: KeyboardEvent) => {
    const to = isUsable && !shot ? zoomKey(e.nativeEvent, isMac()) : null
    if (!to) return
    e.preventDefault()
    e.stopPropagation()
    void window.officeBrowser?.look(id, { set: 'zoom', to })
  }
  const page = (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <PageView staffId={id} state={state} imgRef={imgRef} hasFrame={hasFrame} isHeld={!!shot} isPicking={isPicking} onFrame={() => ((lastAtRef.current = Date.now()), setHasFrame(true))}>
        <PageNote staffId={id} owner={owner} state={state} lastAt={lastAt} isPhone={isPhone} />
        {isPicking && <PickLayer staffId={id} imgRef={imgRef} onClose={() => setPickedAt(null)} onPick={attachElement} />}
      </PageView>
      {shot && <MarkLayer shot={shot} tool={markTool} marks={marks} setMarks={setMarks} canvasRef={canvasRef} onClose={() => setShot(null)} />}
    </div>
  )
  const tools = (children: ReactNode) => (
    <PageTools tool={shot ? markTool : isPicking ? 'pick' : null} isReady={hasPage} marks={shot ? marks.length : null} onTool={chooseTool} onUndo={() => setMarks((m) => m.slice(0, -1))} onClose={() => setShot(null)} onAttach={attachMark}>
      {children}
    </PageTools>
  )
  if (isPhone) {
    const toChat = () => goToInput('')
    return (
      <section onKeyDownCapture={handleZoomKey} data-browser-pane aria-label={ownerTitle(owner)} className="bg-page fixed inset-0 z-50 flex flex-col gap-2 bg-(image:--page-glow) pt-[calc(var(--island-top)+6px)] pr-[env(safe-area-inset-right)] pb-[calc(8px+max(var(--ime,0px),env(safe-area-inset-bottom)))] pl-[env(safe-area-inset-left)]">
        <PhoneStatusBar id={id} owner={owner} state={state} isHeld={!!shot} onChat={toChat} />
        {page}
        {/* 가로로 눕히면 두 줄을 나란히 놓아 페이지 높이를 남긴다 */}
        <div className="mx-2.5 flex shrink-0 flex-col gap-2 short:flex-row">
          <PhoneAddressBar id={id} state={state} isUsable={isUsable} isHeld={!!shot} onChat={toChat} onFold={() => void leaveCover()} />
          <div className="glass glass-lg flex h-[52px] min-w-0 items-center rounded-full short:flex-1 [&>*]:min-w-0 [&>*]:flex-1">
            {tools(
              <Button type="button" size="sm" variant="ghost" className="text-foreground px-2.5 text-[13px] phone:min-h-9 phone:min-w-9 phone:text-[13px]" onClick={toChat}>
                {t('browserView.phone.chat')}
              </Button>,
            )}
          </div>
        </div>
      </section>
    )
  }
  return (
    <>
      {!isCover && !isFloating && <PaneHandle room={fit.room} ratio={ratio} onRatio={setRatio} />}
      <section
        ref={frameRef}
        onKeyDownCapture={handleZoomKey}
        data-browser-pane
        aria-label={ownerTitle(owner)}
        style={isCover ? { left: fit.left, width } : { width }}
        {...frame}
        className={cn('bg-surface flex min-h-0 shrink-0 flex-col overflow-hidden', isFloating ? cn('border-line absolute', !isScreen && 'rounded-(--r-card) border shadow-(--shadow-dialog)') : isCover ? 'absolute inset-y-0 z-20' : 'border-line border-l')}
      >
        <div inert={!!shot} className={cn('shrink-0', shot && 'opacity-50')}>
          <OwnerRow id={id} owner={owner} bar={bar} isFloating={isFloating} lights={isFloating && <WindowLights winKey={BROWSER_WINDOW} closeLabel={isRoomBrowser(id) ? closeRoomLabel(state) : undefined} onClose={() => void foldBrowserPane()} />}>
            <StatusLine owner={owner} state={state} />
          </OwnerRow>
          <ToolRow staffId={id} state={state} width={width} canExpand={!isFloating && fit.canSplit} isFull={isFull} isFloating={isFloating} />
          {state && <TabBar staffId={id} state={state} isUsable={isUsable} />}
        </div>
        {page}
        <SecretNotice id={id} owner={owner} state={state} />
        {tools(
          <>
            <OtherBrowsers id={id} />
            {/* 방 브라우저가 대화를 덮고 있으면, 켜 둔 채 대화로 돌아간다 */}
            {isChatCovered && owner.kind === 'room' && (
              <Button type="button" size={width > NARROW ? 'sm' : 'icon'} variant="secondary" className={cn(width <= NARROW && 'size-9')} aria-label={t('browserView.room.toChat')} title={t('browserView.room.toChat')} onClick={hideBrowserPane}>
                {width > NARROW ? t('browserView.room.toChat') : <MessageCircleIcon />}
              </Button>
            )}
          </>,
        )}
        {edges}
      </section>
    </>
  )
}

async function moveBrowser(staffId: string, place: BrowserViewState['place']) {
  if (place === 'window' && !(await askConfirm({ title: t('browserView.popOut.title'), desc: t('browserView.popOut.desc'), confirmLabel: t('browserView.popOut.ok') }))) return
  const moved = await window.officeBrowser?.move(staffId, place).catch(() => 'failed' as const)
  if (moved === 'busy' || moved === 'failed') showToast({ kind: 'err', title: t(moved === 'busy' ? 'browserView.moveBusy' : 'browserView.failed') })
}

function ToolRow({ staffId, state, width, canExpand, isFull, isFloating }: { isFloating: boolean; staffId: string; state: BrowserViewState | undefined; width: number; canExpand: boolean; isFull: boolean }) {
  const isUsable = canUse(state)
  const tab = state?.tabs.find((x) => x.id === state.activeId)
  const isNarrow = width <= NARROW
  const isTiny = width <= TINY
  const nav = (to: 'back' | 'forward' | 'reload') => void window.officeBrowser?.nav(staffId, { to })
  // 창으로 꺼내기는 PC 앞에서만
  const canPop = state?.place === 'inside' && !IS_REMOTE_SCREEN
  const foldLabel = isRoomBrowser(staffId) ? closeRoomLabel(state) : t('browserView.fold')
  const toggleFull = () => useBrowserPane.setState({ isFull: !isFull })
  const fullLabel = t(isFull ? 'browserView.half' : 'browserView.full')
  const tool = (label: string, icon: ReactNode, onClick: () => void, isDisabled = false) => (
    <Button type="button" size="icon" variant="ghost" className="size-8 disabled:bg-transparent" disabled={isDisabled} aria-label={label} title={label} onClick={onClick}>
      {icon}
    </Button>
  )
  return (
    <div className={cn('flex shrink-0 items-center gap-0.5', isNarrow ? 'p-1.5' : 'px-2.5 py-2')}>
      {tool(t('browserView.back'), <ChevronLeftIcon />, () => nav('back'), !isUsable)}
      {!isTiny && tool(t('browserView.forward'), <ChevronRightIcon />, () => nav('forward'), !isUsable)}
      {tool(t('browserView.reload'), <RotateCwIcon />, () => nav('reload'), !isUsable)}
      <Address key={state?.activeId} staffId={staffId} state={state} isUsable={isUsable} hasIcon={!isNarrow} />
      <LookMenu staffId={staffId} state={state} isUsable={isUsable} />
      {!isNarrow && canPop && tool(t('browserView.popOut'), <ExternalLinkIcon />, () => void moveBrowser(staffId, 'window'))}
      {!isNarrow && canExpand && tool(fullLabel, isFull ? <Minimize2Icon /> : <Maximize2Icon />, toggleFull)}
      <PopMenu icon={<EllipsisIcon />} label={t('browserView.more')} opens="down" menuWidth={280} buttonClassName="size-8" isDisabled={!state}>
        {(close) => (
          <>
            {isTiny && isUsable && (
              <PopMenuItem icon={<ChevronRightIcon />} onClick={() => (nav('forward'), close())}>
                {t('browserView.forward')}
              </PopMenuItem>
            )}
            {IS_TOUCH && isUsable && (
              <PopMenuItem icon={<CopyIcon />} onClick={() => (void window.officeBrowser?.copy(staffId), close())}>
                {t('browserView.phone.copy')}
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
            {isUsable && tab && (
              <PopMenuItem icon={<XIcon />} title={tabName(tab)} onClick={() => (void window.officeBrowser?.tab(staffId, { do: 'close', id: tab.id }), close())}>
                <span className="truncate">{t('browserView.closeTab', { title: tabName(tab) })}</span>
              </PopMenuItem>
            )}
            <TabHistory staffId={staffId} canGo={isUsable} onDone={close} />
          </>
        )}
      </PopMenu>
      {!isFloating && (
        <Button type="button" size="icon" variant="secondary" className="text-foreground ml-1 size-8" aria-label={foldLabel} title={foldLabel} onClick={() => void foldBrowserPane()}>
          <XIcon />
        </Button>
      )}
    </div>
  )
}

/** 페이지 자리에 그림 대신(또는 위에) 보이는 안내 */
function PageNote({ staffId, owner, state, lastAt, isPhone }: { staffId: string; owner: BrowserOwner; state: BrowserViewState | undefined; lastAt: number; isPhone: boolean }) {
  if (!state) return <p className="bg-popover text-popover-foreground absolute inset-x-3 bottom-3 rounded-(--r-in) px-3 py-2 text-center text-[13px] shadow-(--shadow-card)">{lastAt ? t('browserView.ended', { time: hhmm(lastAt) }) : t('browserView.empty')}</p>
  const isOutside = state.place === 'window' && state.status === 'live'
  const isUsable = canUse(state)
  // 빈 탭은 크롬이 까맣게 그리기도 해 안내로 덮는다
  if (!isOutside && state.status === 'live' && activeUrl(state)) return null
  return (
    <div className="bg-surface absolute inset-0 grid place-content-center justify-items-center gap-3 p-6 text-center">
      <p className="font-semibold">{t(state.status === 'starting' ? 'browserView.starting' : isOutside ? 'browserView.outside.title' : isUsable ? (isPhone ? 'browserView.phone.startHere' : 'browserView.startHere') : 'browserView.empty')}</p>
      {isOutside && (
        <>
          <p className="text-muted-foreground max-w-[360px] text-sm break-keep">{t(IS_REMOTE_SCREEN ? 'browserView.phone.outside' : 'browserView.outside.desc')}</p>
          {!IS_REMOTE_SCREEN && (
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => void moveBrowser(staffId, 'inside')}>
                {t('browserView.bringIn')}
              </Button>
              {/* 창에서 볼일을 다 마쳤는지는 알 수 없어, 직원이 이어 갈 때를 여기서 알린다 */}
              {state.isPinned && <DoneButton id={staffId} owner={owner} state={state} />}
            </div>
          )}
        </>
      )}
    </div>
  )
}
