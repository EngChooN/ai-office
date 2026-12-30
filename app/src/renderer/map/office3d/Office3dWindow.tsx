// 3D 사무실 위에 뜨는 기능 창 — 앱의 실제 화면을 그대로 담는다. 둘레로 사무실이 보이게 가운데 띄우고(12-30 대표), 그리는 곳은 화면 맨 바깥
import { Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { XIcon } from 'lucide-react'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { Button } from '@/components/ui/button'
import { FloatLayer } from '@/components/ui/layer'
import { PageTabsProvider } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { LoadingNote } from '@/features/today/parts'
import { NAV_GROUPS, menuTitle } from '@/features/nav'
import { groupOfView, OWN_TAB_VIEWS, visibleTabs } from '@/features/navGroups'
import { closeOfficeWindow, useOfficeWindow } from '@/features/officeWindow'
import { useBackLayer } from '@/mobile/backStack'
import { renderPage, retryPage } from '@/layout/pages'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** 창 둘레에 남기는 자리: 위는 사무실 윗줄, 아래는 기능 바 — 창을 띄운 채 다른 기능으로 옮겨 갈 수 있다 */
const EDGE = { top: 64, bottom: 92, side: 40 }
const MAX_WIDTH = 1080
/** 이보다 낮은 창에서는 내용이 먼저라 윗줄까지 덮는다 */
const LOW_STAGE = 640
const frameOf = (r: DOMRect, hudTop: number): Box => {
  const width = Math.min(MAX_WIDTH, r.width - EDGE.side * 2)
  const top = hudTop + (r.height < LOW_STAGE ? 12 : EDGE.top)
  return { left: r.left + (r.width - width) / 2, top: r.top + top, width, height: r.height - top - EDGE.bottom }
}

/** Esc로 먼저 닫힐 것 — 메뉴·대화 상자, 그리고 스스로 닫히는 화면 조각([data-esc]) */
const ESC_FIRST = '[role="menu"]:not([data-state="closed"]), [role="dialog"][data-state="open"], [data-esc]'
/** 글을 쓰는 중이면 Esc가 이 창을 닫지 않는다 */
const isEscTaken = (e: KeyboardEvent) => e.defaultPrevented || (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]') !== null)

export function Office3dWindow({ stageRef }: { stageRef: RefObject<HTMLElement | null> }) {
  const view = useOfficeWindow((s) => s.view)
  const [box, setBox] = useState<{ stage: Box; frame: Box } | null>(null)
  const frameRef = useRef<HTMLElement>(null)
  const isOpen = view !== null
  useBackLayer(isOpen, closeOfficeWindow)

  useEffect(() => {
    const el = stageRef.current
    if (!isOpen || !el) return
    const fit = () => {
      const r = el.getBoundingClientRect()
      const hudTop = parseFloat(getComputedStyle(el).getPropertyValue('--hud-top')) || 0
      setBox({ stage: { left: r.left, top: r.top, width: r.width, height: r.height - EDGE.bottom }, frame: frameOf(r, hudTop) })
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
  // 쓰던 글이 있으면 바깥을 잘못 눌러도 닫지 않는다 (X·Esc로 닫는다)
  const handleOutside = () => {
    const hasText = [...(frameRef.current?.querySelectorAll('textarea') ?? [])].some((x) => x.value.trim() !== '')
    if (!hasText) closeOfficeWindow()
  }
  const group = groupOfView(NAV_GROUPS, view)
  const tabs = group ? visibleTabs(group, false) : []
  const title = menuTitle(view)
  return createPortal(
    <>
    <div aria-hidden data-office-window-out onClick={handleOutside} className="fixed z-20" style={box.stage} />
    <section ref={frameRef} role="region" aria-label={title} data-office-window={view} className="text-foreground fixed z-20 flex min-w-0 flex-col overflow-hidden rounded-(--r-dialog) bg-(--page) shadow-(--shadow-dialog) ring-1 ring-(--line)" style={box.frame}>
      <FloatLayer className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-1">
        {/* 탭이 없는 화면은 제 머리에 제목이 있어 여기 다시 쓰지 않는다 */}
        {tabs.length > 1 && !OWN_TAB_VIEWS.has(view) && <Segmented size="sm" aria-label={title} value={view} onValueChange={(v) => useOffice.getState().setView(v)} options={tabs.map((x) => ({ value: x.view, label: t(x.labelKey) }))} />}
        <Button variant="secondary" size="icon" className="ml-auto size-8" aria-label={t('common.close')} title={t('common.close')} onClick={closeOfficeWindow}>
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
    </section>
    </>,
    document.body,
  )
}
