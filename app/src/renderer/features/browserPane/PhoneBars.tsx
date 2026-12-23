import type { ReactNode } from 'react'
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CopyIcon, EllipsisIcon, GlobeIcon, MessageCircleIcon, PlusIcon, PowerIcon, RotateCwIcon, ScreenShareIcon, ScreenShareOffIcon, XIcon } from 'lucide-react'
import { roomOfBrowser, type BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'
import { copyText } from '@/lib/copyText'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { Address } from './Address'
import { OwnerIcon, type BrowserOwner } from './BrowserOwner'
import { canFinishSecret, DoneButton, StatusDot, useSecretName, useStatusText } from './BrowserStatus'
import { activeUrl, closeRoomLabel, foldBrowserPane, isElsewhere, setScreenShared, tabName } from './browserStore'
import { LookItems } from './LookMenu'
import { OtherBrowserItems, useOtherBrowsers } from './OtherBrowsers'
import { useRoomScreen } from './RoomScreenBar'
import { TabHistory } from './TabHistory'

// 폰 브라우저의 위·아래 막대 (시안 docs/design-refresh/mobile-browser-2026-12 'B' 하단 주소칸, 12-23 대표).
// 위는 상태 한 줄, 아래는 주소 줄(그 밑 도구 모음은 PageTools). 탭과 가끔 쓰는 것은 눌러 여는 판(PopMenu)에 있다.
// 높이가 바뀌면 페이지가 다시 배치되므로 로그인·결제 안내가 떠도 막대 높이는 그대로다 (알림 섬까지 떠 있을 때만 아래 UNDER_ISLAND)

const BAR = 'glass glass-lg flex h-[52px] min-w-0 items-center rounded-full px-(--tabbar-inset)'
/** 막대 안 버튼: 폭 320에서도 한 줄에 들어오게 최소 폭(48)을 푼다 */
const BAR_BUTTON = 'size-10 disabled:bg-transparent phone:min-h-11 phone:min-w-10'
const ITEM = 'min-h-11'
/** 알림 섬은 닫을 때까지 맨 위를 덮는다. [다 했어요]가 있을 때만 막대가 섬 높이만큼 자리를 내주고, 페이지도 그만큼 줄어 가려지는 칸이 없다.
 *  가로 화면은 낮아서 아래로 비키지 않고 섬과 반씩 나란히 (index.css .isl-line.isl-ph) */
const UNDER_ISLAND = 'portrait:[:root:has(.isl-line.isl-ph)_&]:mt-[calc(var(--isl-line-ph)+6px)] short:[:root:has(.isl-line.isl-ph)_&]:w-[calc(50%-14px)]'
const LINE = 'mt-1 border-t border-(--line) pt-1'

const Group = ({ children }: { children: ReactNode }) => <div className={cn('flex flex-col', LINE)}>{children}</div>

/** 맨 위 줄: 누구와 보는지·누가 쓰는지. 로그인·결제 칸에서 기다리면 [다 했어요]가 여기 뜬다 */
export function PhoneStatusBar({ id, owner, state, isHeld, onChat }: { id: string; owner: BrowserOwner; state: BrowserViewState | undefined; isHeld: boolean; onChat: () => void }) {
  const secretName = useSecretName(owner, state)
  const { now, waiting, isAlert } = useStatusText(owner, state)
  const screen = useRoomScreen(roomOfBrowser(id) ?? undefined)
  const isRoom = owner.kind === 'room'
  const idle = !isRoom ? t('browserView.owner.staff') : !screen?.page ? t('browserView.owner.room') : t(screen.isOn ? 'browserView.phone.shared' : 'browserView.room.notSharing')
  // 다른 기기에서 조작 중이면 [다 했어요]가 없다 — 그 기기에서 마치라고 알린다
  const isTheirs = isElsewhere(state) && (!!secretName || (!!state?.isGuarded && !!waiting))
  const main = secretName && !isTheirs ? t('browserView.phone.secret', { name: secretName }) : now || waiting
  const sub = isTheirs ? t('browserView.phone.secretElsewhere') : secretName ? t('browserView.phone.secretHint') : now && waiting
  const canFinish = !!secretName && !!state && canFinishSecret(state)
  return (
    <div data-browser-owner={owner.kind} data-browser-secret={canFinish ? 'mine' : secretName || isTheirs ? 'theirs' : undefined} className={cn(BAR, 'mx-2.5 shrink-0 gap-1 pl-3', (secretName || isTheirs) && 'bg-wait-bg!', canFinish && UNDER_ISLAND)}>
      <OwnerIcon owner={owner} />
      <div role="status" data-browser-status={state?.owner} title={[owner.name, main || idle, sub].filter(Boolean).join(' · ')} className="ml-1 min-w-0 flex-1 text-[13px] leading-[18px]">
        {main ? (
          <>
            <p className="flex min-w-0 items-center gap-1.5 font-semibold">
              <StatusDot isAlert={!!secretName || isAlert} />
              <span className="truncate">{main}</span>
            </p>
            {sub && <p className="text-muted-foreground truncate text-xs">{sub}</p>}
          </>
        ) : (
          <p className="flex min-w-0 gap-1">
            <b className="min-w-0 truncate font-semibold">{owner.name}</b>
            <span className={cn('shrink-0', screen?.isOn ? 'text-primary' : 'text-muted-foreground')}>· {idle}</span>
          </p>
        )}
      </div>
      {canFinish ? <DoneButton id={id} owner={owner} state={state} className="h-10 px-4 text-sm phone:min-h-10 phone:text-sm" /> : !secretName && !isTheirs && isRoom && <RoomMenu id={id} screen={screen} isHeld={isHeld} onChat={onChat} />}
    </div>
  )
}

/** 방 화면 메뉴: 보는 화면 함께 보내기·다른 브라우저·채팅 */
function RoomMenu({ id, screen, isHeld, onChat }: { id: string; screen: ReturnType<typeof useRoomScreen>; isHeld: boolean; onChat: () => void }) {
  return (
    <PopMenu
      icon={
        <>
          {t('browserView.phone.roomMenu')}
          <ChevronDownIcon />
        </>
      }
      label={t('browserView.phone.roomMenu')}
      opens="down"
      menuWidth={280}
      isDisabled={isHeld}
      buttonClassName="w-auto gap-0.5 px-2.5 text-[13px] disabled:bg-transparent phone:min-h-10 phone:text-[13px]"
    >
      {(close) => <RoomItems id={id} screen={screen} onChat={onChat} onDone={close} />}
    </PopMenu>
  )
}

function RoomItems({ id, screen, onChat, onDone }: { id: string; screen: ReturnType<typeof useRoomScreen>; onChat: () => void; onDone: () => void }) {
  const others = useOtherBrowsers(id)
  return (
    <>
      {screen?.page && (
        <PopMenuItem icon={screen.isOn ? <ScreenShareOffIcon /> : <ScreenShareIcon />} className={ITEM} onClick={() => (setScreenShared(id, !screen.isOn), onDone())}>
          {t(screen.isOn ? 'browserView.room.stopSharing' : 'browserView.phone.share')}
        </PopMenuItem>
      )}
      <OtherBrowserItems others={others} onDone={onDone} className={ITEM} />
      <PopMenuItem icon={<MessageCircleIcon />} className={ITEM} onClick={() => (onDone(), onChat())}>
        {t('browserView.room.toChat')}
      </PopMenuItem>
    </>
  )
}

/** 아래 주소 줄: 뒤로 · 주소 · 탭 개수 · 더보기 · 접기. 주소를 고치는 동안에는 주소 칸이 줄을 다 쓴다 */
export function PhoneAddressBar({ id, state, isUsable, isHeld, onChat, onFold }: { id: string; state: BrowserViewState | undefined; isUsable: boolean; isHeld: boolean; onChat: () => void; onFold: () => void }) {
  return (
    <div inert={isHeld} data-browser-address className={cn(BAR, 'short:flex-1 [&>[data-slot=button]]:phone:min-h-11 [&:has(>form)>:not(form)]:hidden', isHeld && 'opacity-50')}>
      <Button type="button" size="icon" variant="ghost" className={BAR_BUTTON} disabled={!isUsable} aria-label={t('browserView.back')} title={t('browserView.back')} onClick={() => void window.officeBrowser?.nav(id, { to: 'back' })}>
        <ChevronLeftIcon />
      </Button>
      <Address key={state?.activeId} staffId={id} state={state} isUsable={isUsable} hasIcon={false} />
      <TabsMenu id={id} state={state} isUsable={isUsable} />
      <MoreMenu id={id} state={state} isUsable={isUsable} onChat={onChat} />
      <Button type="button" size="icon" variant="ghost" className={BAR_BUTTON} aria-label={t('browserView.phone.fold')} title={t('browserView.phone.fold')} onClick={onFold}>
        <XIcon />
      </Button>
    </div>
  )
}

/** 열린 탭: 다른 탭 보기는 언제나, 새로 열고 닫기는 앱 안에 있을 때만 */
function TabsMenu({ id, state, isUsable }: { id: string; state: BrowserViewState | undefined; isUsable: boolean }) {
  const tabs = state?.tabs ?? []
  const act = (action: Parameters<NonNullable<typeof window.officeBrowser>['tab']>[1]) => void window.officeBrowser?.tab(id, action)
  return (
    <PopMenu icon={<span className="grid h-5 min-w-5 place-items-center rounded-[6px] border-2 border-current px-0.5 text-[11px] leading-none font-bold tabular-nums">{tabs.length}</span>} label={`${t('browserView.tabs')} ${tabs.length}`} menuWidth={320} isDisabled={!state} buttonClassName={BAR_BUTTON}>
      {(close) => (
        <>
          <ul aria-label={t('browserView.tabs')}>
            {tabs.map((tab) => {
              const isActive = tab.id === state?.activeId
              return (
                <li key={tab.id} className={cn('flex items-center rounded-(--r-menu-item)', isActive && 'bg-(--sel)')}>
                  <Button type="button" size="sm" variant="ghost" aria-current={isActive || undefined} title={tab.url} onClick={() => (act({ do: 'show', id: tab.id }), close())} className={cn('text-foreground min-w-0 flex-1 justify-start px-2.5 text-sm font-normal hover:bg-transparent phone:min-h-11 phone:text-sm', isActive && 'text-primary font-semibold')}>
                    <GlobeIcon />
                    <span className="truncate">{tabName(tab)}</span>
                  </Button>
                  {isUsable && (
                    <Button type="button" size="icon" variant="ghost" className="phone:min-h-11 phone:min-w-11" aria-label={t('browserView.closeTab', { title: tabName(tab) })} title={t('browserView.closeTab', { title: tabName(tab) })} onClick={() => act({ do: 'close', id: tab.id })}>
                      <XIcon />
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
          {isUsable && (
            <PopMenuItem icon={<PlusIcon />} className={ITEM} onClick={() => (act({ do: 'new' }), close())}>
              {t('browserView.newTab')}
            </PopMenuItem>
          )}
        </>
      )}
    </PopMenu>
  )
}

function MoreMenu({ id, state, isUsable, onChat }: { id: string; state: BrowserViewState | undefined; isUsable: boolean; onChat: () => void }) {
  const isRoom = roomOfBrowser(id) !== null
  const screen = useRoomScreen(roomOfBrowser(id) ?? undefined)
  const nav = (to: 'forward' | 'reload') => void window.officeBrowser?.nav(id, { to })
  const copyUrl = () => void copyText(activeUrl(state)).then((isOk) => isOk && showToast({ kind: 'ok', title: t('browserView.copied') }))
  return (
    <PopMenu icon={<EllipsisIcon />} label={t('browserView.more')} menuWidth={320} isDisabled={!state} buttonClassName={BAR_BUTTON}>
      {(close) => (
        <>
          {isUsable && (
            <>
              <div className="grid grid-cols-2">
                <PopMenuItem icon={<ChevronRightIcon />} className={ITEM} onClick={() => (nav('forward'), close())}>
                  {t('browserView.forward')}
                </PopMenuItem>
                <PopMenuItem icon={<RotateCwIcon />} className={ITEM} onClick={() => (nav('reload'), close())}>
                  {t('browserView.reload')}
                </PopMenuItem>
              </div>
              <PopMenuItem icon={<CopyIcon />} className={ITEM} onClick={() => (void window.officeBrowser?.copy(id), close())}>
                {t('browserView.phone.copy')}
              </PopMenuItem>
            </>
          )}
          <PopMenuItem icon={<CopyIcon />} className={ITEM} onClick={() => (copyUrl(), close())}>
            {t('browserView.copyUrl')}
          </PopMenuItem>
          {isUsable && (
            <Group>
              <LookItems staffId={id} state={state} onDone={close} itemClassName={ITEM} />
            </Group>
          )}
          <Group>
            <RoomItems id={id} screen={screen} onChat={onChat} onDone={close} />
            {isRoom && (
              <PopMenuItem icon={<PowerIcon />} className={ITEM} onClick={() => (close(), void foldBrowserPane())}>
                {closeRoomLabel(state)}
              </PopMenuItem>
            )}
          </Group>
          <TabHistory staffId={id} canGo={isUsable} onDone={close} />
        </>
      )}
    </PopMenu>
  )
}
