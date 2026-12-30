// 3D 사무실의 기능 칸 — 앱의 실제 화면을 직원 패널과 같은 자리(본문 오른쪽)에 붙여 연다 (12-30 대표). 왼쪽 가장자리를 끌어 폭을 바꾸고, 넓게 보면 사무실을 다 덮는다
import { Suspense, useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'
import { Maximize2Icon, Minimize2Icon, XIcon } from 'lucide-react'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { Button } from '@/components/ui/button'
import { FloatLayer } from '@/components/ui/layer'
import { PageTabsProvider } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { LoadingNote } from '@/features/today/parts'
import { NAV_GROUPS, menuTitle } from '@/features/nav'
import { groupOfView, OWN_TAB_VIEWS, visibleTabs, type NavGroupId } from '@/features/navGroups'
import { hideBrowserPane } from '@/features/browserPane/browserStore'
import { closeOfficeWindow, useIsWindowCovered, useOfficeWindow } from '@/features/officeWindow'
import { windowWidthOf } from '@/features/officeWindowRule'
import { ResizeHandle, usePanelFit } from '@/features/staffPanel/panelWidth'
import { cn } from '@/lib/utils'
import { useBackLayer } from '@/mobile/backStack'
import { renderPage, retryPage } from '@/layout/pages'
import { setPhonePane } from '@/layout/pane'
import { PaneTools } from '@/layout/PaneTools'
import { useOffice, type View } from '@/store'
import { t } from '@shared/i18n'

/** Esc로 먼저 닫힐 것 — 메뉴·대화 상자, 그리고 스스로 닫히는 화면 조각([data-esc]) */
const ESC_FIRST = '[role="menu"]:not([data-state="closed"]), [role="dialog"][data-state="open"], [data-esc]'
/** 글을 쓰는 중이면 Esc가 이 칸을 닫지 않는다 */
const isEscTaken = (e: KeyboardEvent) => e.defaultPrevented || (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]') !== null)

const setWide = (isWide: boolean) => {
  // 넓은 칸은 브라우저 칸까지 덮는다 — 뒤에 열린 채로 두지 않고 숨겨, '다시 열기'로 꺼낼 수 있게 한다
  if (isWide) hideBrowserPane()
  useOfficeWindow.setState({ isWide })
}
/** 넓게 보던 중이면 먼저 원래 폭으로, 아니면 닫는다 */
const stepBack = () => (useOfficeWindow.getState().isWide ? setWide(false) : closeOfficeWindow())

/** 폭은 기능 묶음마다 이 기기에서 기억한다 (못 읽으면 처음 폭) */
const WIDTHS_KEY = 'office:windowWidths'
type Widths = Partial<Record<NavGroupId, number>>
function readWidths(): Widths {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(WIDTHS_KEY) ?? '{}')
    return saved && typeof saved === 'object' ? (saved as Widths) : {}
  } catch {
    return {}
  }
}
function writeWidths(widths: Widths) {
  try {
    localStorage.setItem(WIDTHS_KEY, JSON.stringify(widths))
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}

/** 칸이 이보다 좁으면 화면을 폰 배치로 그린다 (세로 폰과 같은 선, layoutState SPLIT_MIN_WIDTH) */
const PHONE_WIDTH = 600
/** 폰 배치는 손가락에 맞춘 크기라 PC에서는 커 보인다 — 90%로 줄인다 (12-30 대표) */
const PHONE_ZOOM = 0.9
/** 칸 안 폰 배치: 폰 틀의 떠 있는 위·아래 막대가 이 칸에는 없다 */
const PHONE_STYLE = { zoom: PHONE_ZOOM,  '--phone-head': '0px', '--phone-foot': '0px', '--island-top': '0px' } as CSSProperties

export function Office3dWindow() {
  const view = useOfficeWindow((s) => s.view)
  return view && <WindowBody view={view} />
}

function WindowBody({ view }: { view: View }) {
  const isWide = useOfficeWindow((s) => s.isWide)
  // 직원 패널이 같은 자리에 열리면 뒤에 숨어 기다린다 — 스크롤·쓰던 글이 그대로 남게 지우지 않는다
  const isCovered = useIsWindowCovered()
  const group = groupOfView(NAV_GROUPS, view)
  const [widths, setWidths] = useState(readWidths)
  const defaultWidth = windowWidthOf(group?.id)
  const saved = group && widths[group.id]
  const width = typeof saved === 'number' && saved > 0 ? saved : defaultWidth
  const { shown } = usePanelFit(width, !isCovered)
  const withWidth = (n: number): Widths => (group ? { ...widths, [group.id]: n } : widths)
  useBackLayer(!isCovered, stepBack)
  const isPhone = !isWide && shown < PHONE_WIDTH
  useLayoutEffect(() => {
    setPhonePane(isPhone)
    return () => setPhonePane(false)
  }, [isPhone])

  useEffect(() => {
    if (isCovered) return
    // 메뉴는 같은 Esc에 먼저 닫혀 사라지므로, 누른 순간(잡기 단계)에 열려 있었는지 봐 둔다
    let hadLayer = false
    const lookKey = () => (hadLayer = document.querySelector(ESC_FIRST) !== null)
    const handleKey = (e: KeyboardEvent) => e.key === 'Escape' && !hadLayer && !isEscTaken(e) && stepBack()
    window.addEventListener('keydown', lookKey, true)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('keydown', lookKey, true)
      window.removeEventListener('keydown', handleKey)
    }
  }, [isCovered])

  const tabs = group ? visibleTabs(group, false) : []
  const hasTabs = tabs.length > 1 && !OWN_TAB_VIEWS.has(view)
  const title = menuTitle(view)
  const tabRow = hasTabs && <Segmented size="sm" aria-label={title} value={view} onValueChange={(v) => useOffice.getState().setView(v)} options={tabs.map((x) => ({ value: x.view, label: t(x.labelKey) }))} />
  const wideLabel = t(isWide ? 'd3.window.narrow' : 'd3.window.wide')
  return (
    <>
      <aside
        aria-label={title}
        data-office-window={view}
        data-tour="office-window"
        inert={isCovered}
        style={{ width: isWide ? undefined : shown }}
        className={cn(
          // 화면들의 바탕색(--page)을 칸 색에 맞춘다 — 머리 흐림이 다른 색 띠로 보이지 않게
          'glass-panel panel-opaque text-foreground border-line [--page:var(--surface)] flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-l',
          'compact:absolute compact:inset-y-0 compact:right-0 compact:z-30 compact:max-w-[calc(100%-3rem)] compact:shadow-(--shadow-dialog)',
          isWide || isCovered ? 'absolute inset-y-0 right-0' : 'relative',
          isWide && 'z-30 w-full border-l-0 compact:max-w-none',
          isCovered && 'invisible',
        )}
      >
        {!isWide && <ResizeHandle width={shown} defaultWidth={defaultWidth} onResize={(n) => setWidths(withWidth(n))} onSave={(n) => writeWidths(withWidth(n))} />}
        {/* 이름 줄: 무슨 창인지 늘 왼쪽 위에 (12-30 대표). 좁은 칸은 모바일처럼 탭을 아래 줄로 내린다 */}
        <FloatLayer className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3 pb-1">
          <h2 className="min-w-0 truncate pl-1 text-xl leading-8 font-bold">{group?.label}</h2>
          {!isPhone && <div data-tour="office-tabs">{tabRow}</div>}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {isPhone && <PaneTools view={view} />}
            <Button variant="secondary" size="icon" className="size-8" aria-label={wideLabel} title={wideLabel} onClick={() => setWide(!isWide)}>
              {isWide ? <Minimize2Icon /> : <Maximize2Icon />}
            </Button>
            <Button variant="secondary" size="icon" className="size-8" aria-label={t('common.close')} title={t('common.close')} onClick={closeOfficeWindow}>
              <XIcon />
            </Button>
          </div>
          {isPhone && tabRow && <div data-tour="office-tabs" className="w-full">{tabRow}</div>}
        </FloatLayer>
        {/* contain: 폰 배치에서 화면을 덮는 상세(fixed)가 앱 창이 아니라 이 칸만 덮게 */}
        <div key={view} {...(isPhone && { 'data-layout': 'phone', 'data-slim': '', 'data-pane': '', style: PHONE_STYLE })} className="relative min-h-0 flex-1 contain-layout">
          <PageTabsProvider value={null}>
            <LoadErrorBoundary key={view} onRetry={() => retryPage(view)} onClose={closeOfficeWindow}>
              {() => <Suspense fallback={<LoadingNote text={t('v3office.loading')} />}>{renderPage(view)}</Suspense>}
            </LoadErrorBoundary>
          </PageTabsProvider>
        </div>
      </aside>
    </>
  )
}
