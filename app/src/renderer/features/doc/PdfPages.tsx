// PDF 쪽 보기: 쪽을 위에서 아래로 늘어놓고, 화면 가까이 온 쪽만 그린다(긴 문서도 메모리를 적게). 크기는 칸 폭에 맞추고 확대·축소
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { t } from '@shared/i18n'
import type { DocFailReason } from '@shared/docKinds'
import type { DocFile } from './docViewer'
import type { PDFDocumentProxy } from './pdf'

const ZOOMS = [1, 1.5, 2, 3]
/** 캔버스 한 변 상한 — 넘으면 그림이 비어 나오는 기기가 있다 */
const CANVAS_MAX = 4096

export function PdfPages({ file, loading, onFail }: { file: DocFile; loading: ReactNode; onFail: (reason: DocFailReason) => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [zoom, setZoom] = useState(0)
  // 첫 쪽 비율(높이/폭) — 아직 안 그린 쪽의 자리 크기
  const [ratio, setRatio] = useState(1.414)
  const failRef = useRef(onFail)
  failRef.current = onFail
  useEffect(() => {
    const ctl = new AbortController()
    let close: (() => void) | undefined
    void (async () => {
      try {
        // PDF 읽기 부품은 무거워 처음 볼 때만 받는다
        const { openPdf } = await import('./pdf')
        const r = await openPdf(file, ctl.signal)
        if (!r.ok) return void (ctl.signal.aborted || failRef.current(r.reason))
        close = r.close
        if (ctl.signal.aborted) return r.close()
        const { width, height } = (await r.doc.getPage(1)).getViewport({ scale: 1 })
        if (ctl.signal.aborted) return
        setRatio(height / width)
        setDoc(r.doc)
      } catch {
        if (!ctl.signal.aborted) failRef.current('broken')
      }
    })()
    return () => {
      ctl.abort()
      close?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id])
  if (!doc) return loading
  return (
    <>
      <div className="sticky top-0 z-10 flex items-center gap-1 self-end rounded-full bg-(--surface) p-1 shadow-(--shadow-card)">
        <Button size="icon" variant="ghost" className="size-8 phone:size-11" disabled={zoom === 0} onClick={() => setZoom((z) => z - 1)} aria-label={t('viewer.zoomOut')} title={t('viewer.zoomOut')}>
          <MinusIcon />
        </Button>
        <span aria-live="polite" className="min-w-12 text-center text-[13px] font-semibold tabular-nums phone:text-[15px]">
          {ZOOMS[zoom] * 100}%
        </span>
        <Button size="icon" variant="ghost" className="size-8 phone:size-11" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => z + 1)} aria-label={t('viewer.zoomIn')} title={t('viewer.zoomIn')}>
          <PlusIcon />
        </Button>
      </div>
      <div className="min-w-0 shrink-0 overflow-x-auto">
        <div className="flex flex-col gap-3" style={{ width: `${ZOOMS[zoom] * 100}%` }}>
          {Array.from({ length: doc.numPages }, (_, i) => (
            <PdfPage key={i} doc={doc} n={i + 1} ratio={ratio} />
          ))}
        </div>
      </div>
    </>
  )
}

function PdfPage({ doc, n, ratio }: { doc: PDFDocumentProxy; n: number; ratio: number }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [isNear, setIsNear] = useState(false)
  const [width, setWidth] = useState(0)
  const [own, setOwn] = useState(ratio)
  useEffect(() => {
    const box = boxRef.current!
    // scrollMargin: 스크롤 칸 안에서도 한 화면쯤 미리 그린다 (모르는 기기는 보일 때 그린다)
    const io = new IntersectionObserver(([e]) => setIsNear(e.isIntersecting), { rootMargin: '600px 0px', scrollMargin: '600px 0px' } as IntersectionObserverInit)
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    io.observe(box)
    ro.observe(box)
    return () => (io.disconnect(), ro.disconnect())
  }, [])
  useEffect(() => {
    if (!isNear || !width) return
    const canvas = document.createElement('canvas')
    let isLive = true
    let cancel: (() => void) | undefined
    void (async () => {
      const page = await doc.getPage(n)
      if (!isLive) return
      const base = page.getViewport({ scale: 1 })
      const px = Math.min(width * Math.min(window.devicePixelRatio || 1, 2), CANVAS_MAX, (CANVAS_MAX * base.width) / base.height)
      const viewport = page.getViewport({ scale: px / base.width })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.className = 'block h-auto w-full'
      const job = page.render({ canvas, viewport })
      cancel = () => job.cancel()
      await job.promise
      if (!isLive) return
      setOwn(base.height / base.width)
      boxRef.current?.replaceChildren(canvas)
    })().catch(() => {}) // 멀어져 멈췄거나 그 쪽만 깨짐 — 흰 쪽으로 남긴다
    return () => {
      isLive = false
      cancel?.()
      canvas.remove()
      canvas.width = canvas.height = 0
    }
  }, [doc, n, isNear, width])
  return <div ref={boxRef} role="img" aria-label={`${n} / ${doc.numPages}`} className="w-full shrink-0 overflow-hidden rounded-(--r-in) bg-white shadow-(--shadow-card)" style={{ aspectRatio: `1 / ${own}` }} />
}
