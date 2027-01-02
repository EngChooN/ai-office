// 3D 사무실의 기능 창들 — 앱의 실제 화면을 사무실 위에 떠 있는 창으로 연다 (01-02 대표, 시안 docs/design-refresh/feedback-0102/windows). 여러 개를 함께 열고, 넓게 보면 아래 메뉴만 남기고 사무실을 덮는다
import { memo, Suspense, useEffect, useLayoutEffect, type CSSProperties } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { FloatLayer } from '@/components/ui/layer'
import { PageTabsProvider } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { WindowLights } from '@/components/window-lights'
import { WindowSay } from '@/features/life/WindowSay'
import { LoadingNote } from '@/features/today/parts'
import { NAV_GROUPS, menuTitle } from '@/features/nav'
import { groupOfView, OWN_TAB_VIEWS, visibleTabs } from '@/features/navGroups'
import { passedEsc, SnapGhost, useStage, useWindowFrame, WindowHost } from '@/features/officeFloat'
import { closeWindow, setWindowFull, setWindowWide, useOfficeWindow, type OfficeWin } from '@/features/officeWindow'
import { cn } from '@/lib/utils'
import { useBackLayer } from '@/mobile/backStack'
import { renderPage, retryPage } from '@/layout/pages'
import { setPhonePane } from '@/layout/pane'
import { PaneTools } from '@/layout/PaneTools'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

/** Esc로 먼저 닫힐 것 — 메뉴·대화 상자, 그리고 스스로 닫히는 화면 조각([data-esc]) */
const ESC_FIRST = '[role="menu"]:not([data-state="closed"]), [role="dialog"][data-state="open"]:not([data-dialog-window] *), [data-esc]'
/** 글을 쓰는 중이면 Esc가 이 칸을 닫지 않는다 */
const isEscTaken = (e: KeyboardEvent) => (e.defaultPrevented && !passedEsc.has(e)) || (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]') !== null)

/** 전체화면 → 최대화 → 원래 크기 차례로 돌아가고, 그다음에 닫는다 */
const stepBack = (w: OfficeWin) => (useOfficeWindow.getState().full === w.key ? setWindowFull(w.key, false) : useOfficeWindow.getState().wides.includes(w.key) ? setWindowWide(w.key, false) : closeWindow(w.key))

/** 창이 이보다 좁으면 화면을 폰 배치로 그린다 (세로 폰과 같은 선, layoutState SPLIT_MIN_WIDTH) */
const PHONE_WIDTH = 600
const BREAKS = [PHONE_WIDTH]
/** 폰 배치는 손가락에 맞춘 크기라 PC에서는 커 보인다 — 90%로 줄인다 (12-30 대표) */
const PHONE_ZOOM = 0.9
/** 칸 안 폰 배치: 폰 틀의 떠 있는 위·아래 막대가 이 칸에는 없다 */
const PHONE_STYLE = { zoom: PHONE_ZOOM,  '--phone-head': '0px', '--phone-foot': '0px', '--island-top': '0px' } as CSSProperties

/** isOn: 사무실 모드 (업무 모드는 창 없이 본문을 바꾼다) */
export function Office3dWindows({ isOn }: { isOn: boolean }) {
  useStage(isOn)
  const { wins, ghosts } = useOfficeWindow(useShallow((s) => ({ wins: s.wins, ghosts: s.ghosts })))
  /** 기능 창 가운데 맨 앞 — 안내가 가리키고 그림자가 진하다 */
  const front = useOfficeWindow((s) => s.order.findLast((k) => s.wins.some((w) => w.key === k)))
  useEffect(() => {
    // 메뉴는 같은 Esc에 먼저 닫혀 사라지므로, 누른 순간(잡기 단계)에 열려 있었는지 봐 둔다
    let hadLayer = false
    const lookKey = () => (hadLayer = document.querySelector(ESC_FIRST) !== null)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || hadLayer || isEscTaken(e)) return
      const s = useOfficeWindow.getState()
      const top = s.wins.find((w) => w.key === s.order.at(-1))
      if (top) stepBack(top)
    }
    window.addEventListener('keydown', lookKey, true)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('keydown', lookKey, true)
      window.removeEventListener('keydown', handleKey)
    }
  }, [])
  return (
    <>
      <SnapGhost />
      {/* 한 목록으로 그린다 — 나누면 숨겨 두는 창이 새로 만들어져, 거기서 띄운 작은 창이 사라진다 */}
      {[...wins, ...ghosts].map((w) => {
        const isGhost = !wins.includes(w)
        return <WindowBody key={w.id} win={w} isFront={!isGhost && w.key === front} isGhost={isGhost} />
      })}
    </>
  )
}

const WindowBody = memo(function WindowBody({ win, isFront, isGhost }: { win: OfficeWin; isFront: boolean; isGhost: boolean }) {
  const { id, key, view } = win
  const group = groupOfView(NAV_GROUPS, view)
  const { ref, frame, bar, edges, width, isWide, isFull } = useWindowFrame(key, { isOn: !isGhost, breaks: BREAKS })
  const isLow = useOfficeWindow((s) => s.low.includes(key))
  useBackLayer(!isGhost && !isLow, () => stepBack(win))
  const isPhone = width < PHONE_WIDTH
  useLayoutEffect(() => {
    if (isGhost) return
    setPhonePane(view, isPhone)
    return () => setPhonePane(view, false)
  }, [view, isPhone, isGhost])

  const tabs = group ? visibleTabs(group, false) : []
  const hasTabs = tabs.length > 1 && !OWN_TAB_VIEWS.has(view)
  const title = menuTitle(view)
  const tabRow = hasTabs && <Segmented size="sm" aria-label={title} value={view} onValueChange={(v) => useOffice.getState().setView(v)} options={tabs.map((x) => ({ value: x.view, label: t(x.labelKey) }))} />
  return (
    <aside
      ref={ref}
      aria-label={title}
      data-office-window={isGhost ? undefined : view}
      data-tour={isFront ? 'office-window' : undefined}
      {...frame}
      hidden={isGhost}
      className={cn(
        // 화면들의 바탕색(--page)을 창 색에 맞춘다 — 머리 흐림이 다른 색 띠로 보이지 않게
        'glass-panel panel-opaque text-foreground border-line [--page:var(--surface)] absolute flex min-h-0 flex-col overflow-hidden',
        isGhost ? 'hidden' : isFull ? '' : 'rounded-(--r-card) border',
        !isFull && (isFront ? 'shadow-(--shadow-dialog)' : 'shadow-(--shadow-card)'),
      )}
    >
      {/* 이름 줄: 무슨 창인지 늘 왼쪽 위에 (12-30 대표), 창 단추 셋은 오른쪽 위에 (01-03 대표). 잡고 끌면 창이 따라온다. 좁은 창은 모바일처럼 탭을 아래 줄로 내린다 */}
      <FloatLayer {...bar} title={isFull ? undefined : t(isWide ? 'd3.window.narrowHint' : 'd3.window.wideHint')} className={cn('flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3 pb-1 select-none', !isFull && 'cursor-grab touch-none active:cursor-grabbing')}>
        <h2 className="min-w-0 truncate pl-1 text-xl leading-8 font-bold">{group?.label}</h2>
        {!isPhone && <div data-tour={isFront ? 'office-tabs' : undefined}>{tabRow}</div>}
        {/* 화면의 찾기·＋는 창 단추와 칸막이로 나눈다 — ＋가 창 단추로 보이지 않게 */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {isPhone && (
            <div className="border-line flex items-center gap-2 border-r pr-2 empty:hidden">
              <PaneTools view={view} />
            </div>
          )}
          <WindowLights winKey={key} onClose={() => closeWindow(key)} />
        </div>
        {isPhone && tabRow && (
          <div data-tour={isFront ? 'office-tabs' : undefined} className="w-full">
            {tabRow}
          </div>
        )}
      </FloatLayer>
      {/* contain: 폰 배치에서 화면을 덮는 상세(fixed)가 앱 창이 아니라 이 창만 덮게 */}
      <div key={view} {...(isPhone && { 'data-layout': 'phone', 'data-slim': '', 'data-pane': '', style: PHONE_STYLE })} className="relative min-h-0 flex-1 contain-layout">
        <WindowHost value={id}>
        <PageTabsProvider value={null}>
          <LoadErrorBoundary key={view} onRetry={() => retryPage(view)} onClose={() => closeWindow(key)}>
            {() => <Suspense fallback={<LoadingNote text={t('v3office.loading')} />}>{renderPage(view)}</Suspense>}
          </LoadErrorBoundary>
        </PageTabsProvider>
        </WindowHost>
      </div>
      {!isGhost && <WindowSay view={view} place={title} />}
      {edges}
    </aside>
  )
})
