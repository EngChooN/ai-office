// 3D 사무실 위에 뜨는 기능 창 — 앱의 실제 화면을 그대로 담는다. 자리는 사무실 그림 칸에 맞추고, 그리는 곳은 화면 맨 바깥
import { Suspense, useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { MaximizeIcon, XIcon } from 'lucide-react'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { Button } from '@/components/ui/button'
import { FloatLayer } from '@/components/ui/layer'
import { PageTabsProvider } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { LoadingNote } from '@/features/today/parts'
import { NAV_GROUPS, menuTitle } from '@/features/nav'
import { groupOfView, OWN_TAB_VIEWS, visibleTabs } from '@/features/navGroups'
import { closeOfficeWindow, expandOfficeWindow, useOfficeWindow } from '@/features/officeWindow'
import { useBackLayer } from '@/mobile/backStack'
import { renderPage, retryPage } from '@/layout/pages'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

/** 그림 칸 가장자리에서 띄우는 거리 */
const GAP = 12
interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Esc로 먼저 닫힐 것 — 메뉴·대화 상자, 그리고 스스로 닫히는 화면 조각([data-esc]) */
const ESC_FIRST = '[role="menu"]:not([data-state="closed"]), [role="dialog"][data-state="open"], [data-esc]'
/** 글을 쓰는 중이면 Esc가 이 창을 닫지 않는다 */
const isEscTaken = (e: KeyboardEvent) => e.defaultPrevented || (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]') !== null)

export function Office3dWindow({ stageRef }: { stageRef: RefObject<HTMLElement | null> }) {
  const view = useOfficeWindow((s) => s.view)
  const [box, setBox] = useState<Box | null>(null)
  const isOpen = view !== null
  useBackLayer(isOpen, closeOfficeWindow)

  useEffect(() => {
    const el = stageRef.current
    if (!isOpen || !el) return
    const fit = () => {
      const r = el.getBoundingClientRect()
      setBox({ left: r.left + GAP, top: r.top + GAP, width: r.width - GAP * 2, height: r.height - GAP * 2 })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    window.addEventListener('resize', fit)
    // 메뉴는 같은 Esc에 먼저 닫혀 사라지므로, 누른 순간(잡기 단계)에 열려 있었는지 봐 둔다
    let hadLayer = false
    const lookKey = () => (hadLayer = document.querySelector(ESC_FIRST) !== null)
    const handleKey = (e: KeyboardEvent) => e.key === 'Escape' && !hadLayer && !isEscTaken(e) && closeOfficeWindow()
    window.addEventListener('keydown', lookKey, true)
    window.addEventListener('keydown', handleKey)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
      window.removeEventListener('keydown', lookKey, true)
      window.removeEventListener('keydown', handleKey)
    }
  }, [isOpen, stageRef])

  if (!view || !box) return null
  const group = groupOfView(NAV_GROUPS, view)
  const tabs = group ? visibleTabs(group, false) : []
  const title = menuTitle(view)
  return createPortal(
    <section role="region" aria-label={title} data-office-window={view} className="glass-panel panel-glass text-foreground fixed z-20 flex min-w-0 flex-col overflow-hidden rounded-(--r-dialog) shadow-(--shadow-dialog)" style={box}>
      <FloatLayer className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-1">
        {tabs.length > 1 && !OWN_TAB_VIEWS.has(view) ? (
          <Segmented size="sm" aria-label={title} value={view} onValueChange={(v) => useOffice.getState().setView(v)} options={tabs.map((x) => ({ value: x.view, label: t(x.labelKey) }))} />
        ) : (
          <b className="min-w-0 truncate px-1 text-sm">{title}</b>
        )}
        <Button variant="secondary" size="sm" className="ml-auto" onClick={expandOfficeWindow}>
          <MaximizeIcon /> {t('v3office.d3.expand')}
        </Button>
        <Button variant="secondary" size="icon" className="size-8" aria-label={t('common.close')} title={t('common.close')} onClick={closeOfficeWindow}>
          <XIcon />
        </Button>
      </FloatLayer>
      <div key={view} className="min-h-0 flex-1">
        <PageTabsProvider value={null}>
          <LoadErrorBoundary key={view} onRetry={() => retryPage(view)} onClose={closeOfficeWindow}>
            {() => <Suspense fallback={<LoadingNote text={t('v3office.loading')} />}>{renderPage(view)}</Suspense>}
          </LoadErrorBoundary>
        </PageTabsProvider>
      </div>
    </section>,
    document.body,
  )
}
