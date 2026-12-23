import { GlobeIcon, XIcon } from 'lucide-react'
import { roomBrowserId, type BrowserTab } from '@shared/browserView'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { useOffice } from '@/store'
import { isMyTurn, openBrowserPane, setScreenShared, tabName, useBrowserPane, waitingNames } from './browserStore'

// 단체방 입력칸 위: 방 브라우저에서 보고 있는 화면이 말과 함께 간다는 표시. ✕로 끄고 다시 켤 수 있다

const PILL = 'lg-plate flex max-w-full min-w-0 items-center gap-1 self-start rounded-full py-1 pr-1.5 pl-3 text-xs leading-5 max-md:text-sm'
const PILL_BUTTON = 'text-primary hit-44 relative h-auto shrink-0 px-1 py-0 text-xs leading-5 hover:bg-transparent max-md:text-sm short:min-h-0'

/** 이 방 브라우저가 열려 있으면 보낼 페이지(빈 탭이면 null)와 함께 보낼지 */
export function useRoomScreen(room: string | undefined): { id: string; page: BrowserTab | null; isOn: boolean } | null {
  const id = roomBrowserId(room)
  const state = useBrowserPane((s) => s.states.find((b) => b.staffId === id))
  const isFolded = useBrowserPane((s) => s.folded.includes(id))
  const isOff = useBrowserPane((s) => s.unshared.includes(id))
  const tab = state?.tabs.find((x) => x.id === state.activeId)
  if (!state?.isOpen || state.status !== 'live' || isFolded) return null
  const page = tab && /^https?:/.test(tab.url) ? tab : null
  return { id, page, isOn: page !== null && !isOff }
}

/** 바깥 창으로 꺼내 두거나 로그인·결제 칸에 커서를 둔 채 대화하는 동안 직원이 기다리면 여기서 바로 풀어 준다 (그 밖에는 저절로 풀린다) */
function WaitingPill({ id }: { id: string }) {
  const state = useBrowserPane((s) => (s.openId === id ? undefined : s.states.find((b) => b.staffId === id)))
  const staff = useOffice((s) => s.staff)
  const names = state && isMyTurn(state) && (state.isPinned || state.isGuarded) ? waitingNames(state, staff) : ''
  if (!names) return null
  return (
    <div role="status" className={PILL}>
      <span className="min-w-0 truncate">{t('browserView.room.waitingHere', { names })}</span>
      <Button type="button" variant="ghost" className={PILL_BUTTON} onClick={() => void window.officeBrowser?.give(id)}>
        {t('browserView.give')}
      </Button>
    </div>
  )
}

export function RoomScreenBar({ screen }: { screen: NonNullable<ReturnType<typeof useRoomScreen>> }) {
  return (
    <>
      <WaitingPill id={screen.id} />
      {screen.page ? <SharingPill id={screen.id} page={screen.page} isOn={screen.isOn} /> : <BlankPill id={screen.id} />}
    </>
  )
}

/** 이 기기에서 접어 둔 방 브라우저를 다시 연다. 함께 보낼지와 누가 조작하는지는 건드리지 않는다 */
function ReopenButton({ id }: { id: string }) {
  return (
    <Button type="button" variant="ghost" className={PILL_BUTTON} onClick={() => openBrowserPane(id)}>
      {t('browserView.room.reopen')}
    </Button>
  )
}

/** 빈 탭: 보낼 화면은 없지만, 접어 둔 방 브라우저를 다시 열 수 있게 한다 */
function BlankPill({ id }: { id: string }) {
  const isShown = useBrowserPane((s) => s.openId === id)
  if (isShown) return null
  return (
    <div data-room-screen="blank" className={PILL}>
      <GlobeIcon aria-hidden className="text-muted-foreground size-3.5 shrink-0" />
      <span className="text-muted-foreground min-w-0 truncate">{t('browserView.room.isOpen')}</span>
      <ReopenButton id={id} />
    </div>
  )
}

function SharingPill({ id, page, isOn }: { id: string; page: BrowserTab; isOn: boolean }) {
  // 다른 브라우저를 보고 있거나 칸을 숨겼으면 '보는 화면'이 무엇인지 헷갈리지 않게 방 브라우저라고 밝힌다
  const isShown = useBrowserPane((s) => s.openId === id)
  return (
    <div data-room-screen={isOn ? 'on' : 'off'} className={PILL}>
      <GlobeIcon aria-hidden className={isOn ? 'text-primary size-3.5 shrink-0' : 'text-muted-foreground size-3.5 shrink-0'} />
      {/* 휴대폰은 좁아서 페이지 이름을 둘째 줄에 */}
      <div className="flex min-w-0 items-center gap-1 phone:flex-col phone:items-start phone:gap-0">
        <span className="text-muted-foreground shrink-0 phone:max-w-full phone:shrink phone:wrap-anywhere">{t(isOn ? (isShown ? 'browserView.room.sharing' : 'browserView.room.sharingHidden') : 'browserView.room.notSharing')}</span>
        {isOn && (
          <Button type="button" variant="ghost" title={t('browserView.room.show')} onClick={() => openBrowserPane(id)} className="hit-44 relative block h-auto min-w-0 shrink truncate p-0 text-xs leading-5 font-semibold hover:bg-transparent max-md:text-sm phone:min-h-0 phone:max-w-full phone:min-w-0 phone:p-0 phone:text-sm">
            {tabName(page)}
          </Button>
        )}
      </div>
      {isOn ? (
        <Button type="button" size="icon" variant="ghost" className="hit-44 relative size-5 shrink-0 rounded-full" aria-label={t('browserView.room.stopSharing')} title={t('browserView.room.stopSharing')} onClick={() => setScreenShared(id, false)}>
          <XIcon className="size-3.5" />
        </Button>
      ) : (
        <>
          {/* 보내는 중에는 페이지 이름이 여는 버튼이다. 안 보낼 때는 이름이 없으니 따로 둔다 */}
          {!isShown && <ReopenButton id={id} />}
          <Button type="button" variant="ghost" className={PILL_BUTTON} onClick={() => setScreenShared(id, true)}>
            {t('browserView.room.share')}
          </Button>
        </>
      )}
    </div>
  )
}
