// 결과물 크게 보기 (시안 results-2026 A안): 그림·문서를 크게 먼저, 이전·다음, 같은 업무의 다른 결과물, '보고 읽기'(넓으면 옆, 좁으면 아래).
// 공용 Dialog로 만들어 Esc와 휴대폰 뒤로 가기(mobile/backStack.ts)가 같은 길로 닫는다
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, ExternalLinkIcon, FileIcon, FileTextIcon, Maximize2Icon, Minimize2Icon, RotateCwIcon, XIcon } from 'lucide-react'
import { ArtifactViewerBody } from '@/components/artifact-viewer'
import { Markdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useHeld } from '@/lib/motion'
import { keyName } from '@/lib/keyName'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import type { GalleryEntry } from '@shared/gallery'
import { itemsOf, resultBadge, stepItem, viewerItems, type ResultItem } from '@shared/resultsView'
import { fmtNumber, t } from '@shared/i18n'
import { isQuitTask, stripQuitNote } from '@shared/taskQuit'
import { attachmentUrl, type Attachment } from '@shared/types'
import { previewKindOf } from '@shared/docKinds'
import { DocPreviewBody, downloadFile, openFile, type DocFile } from '../doc/DocFiles'
import { itemKindText } from './ResultCards'
import { Face, ResultBadge, whenText } from './parts'
import { ResultPreview, usePausePreviews } from './ResultPreview'

export function ResultViewer({ item, shown, onChange, onClose }: { item: ResultItem | null; /** 지금 거른 목록 — 이전·다음 순서 */ shown: ResultItem[]; onChange: (item: ResultItem) => void; onClose: () => void }) {
  const { held, isOpen } = useHeld(item)
  usePausePreviews(isOpen)
  // 연 단추로 초점을 돌려준다 (Radix는 트리거 없이 연 창의 초점을 돌려주지 않는다). 목록은 그대로 있어 보던 자리도 그대로
  const fromRef = useRef<HTMLElement | null>(null)
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()} win={{ w: 900, h: 2000, isAlone: true }}>
      <DialogContent
        isFloatOff
        onOpenAutoFocus={() => {
          fromRef.current = document.activeElement as HTMLElement | null
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          if (fromRef.current?.isConnected) fromRef.current.focus({ preventScroll: true })
        }}
        className={cn(
          // 위아래 56: 창 단추·사무실 알림 자리를 비운다
          '@container/viewer flex h-[calc(100dvh-112px)] max-h-none mobile:max-h-[calc(100dvh-112px-var(--ime,0px))] max-w-[min(1480px,calc(100vw-40px))] flex-col gap-0 overflow-hidden p-0 [&>[data-dialog-close]]:hidden',
          // 휴대폰은 화면 전체 — 새 업무 창(WorkDialog isFull)과 같은 방식
          'phone:panel-opaque phone:h-dvh phone:max-h-dvh phone:max-w-none phone:rounded-none phone:p-0 phone:[&>div:first-child]:hidden',
        )}
      >
        {held && <ViewerContent item={held} shown={shown} isOpen={isOpen} onChange={onChange} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

/** 글을 쓰거나 고르는 칸에서는 방향키를 그 칸이 쓴다 */
const usesArrows = (el: EventTarget | null) => el instanceof Element && el.closest('input, textarea, select, [contenteditable="true"], [role="tablist"], [role="menu"]') !== null

function ViewerContent({ item, shown, isOpen, onChange, onClose }: { item: ResultItem; shown: ResultItem[]; isOpen: boolean; onChange: (item: ResultItem) => void; onClose: () => void }) {
  const [isReportOpen, setIsReportOpen] = useState(false)
  const reportRef = useRef<HTMLElement>(null)
  const list = viewerItems(shown, item)
  const index = list.findIndex((x) => x.key === item.key)
  const prev = stepItem(list, item.key, -1)
  const next = stepItem(list, item.key, 1)
  const siblings = itemsOf(item.entry)
  const e = item.entry

  useEffect(() => {
    if (!isOpen) return
    const onKey = (ev: KeyboardEvent) => {
      const k = keyName(ev)
      if ((k !== 'ArrowLeft' && k !== 'ArrowRight') || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || usesArrows(ev.target)) return
      const to = k === 'ArrowLeft' ? prev : next
      if (!to) return
      ev.preventDefault()
      onChange(to)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 좁은 화면은 보고가 아래에 열리니 그 자리로 내려간다 (넓은 화면은 옆이라 움직이지 않는다)
  useEffect(() => {
    if (isReportOpen) reportRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [isReportOpen])

  return (
    <>
      <div className="flex shrink-0 items-center gap-2.5 px-4 pt-4 pb-3 phone:px-3 phone:pt-[calc(var(--island-top,0px)+0.75rem)]">
        <Button data-own-close variant="ghost" size="icon" onClick={onClose} aria-label={t('common.close')} className="rounded-full">
          <XIcon className="phone:hidden size-5" />
          <ChevronLeftIcon className="phone:block hidden size-6" />
        </Button>
        <div className="min-w-0 flex-1">
          <DialogTitle className="truncate text-base leading-6 font-bold" title={item.title}>
            {item.title}
          </DialogTitle>
          <DialogDescription className="truncate text-xs leading-[18px] phone:text-[13px]" aria-live="polite">
            {[`${fmtNumber(index + 1)}/${fmtNumber(list.length)}`, itemKindText(item), e.staffName, whenText(item.finishedAt)].join(' · ')}
          </DialogDescription>
        </div>
        <Button variant={isReportOpen ? 'secondary' : 'default'} aria-expanded={isReportOpen} onClick={() => setIsReportOpen((v) => !v)} className="shrink-0">
          <FileTextIcon />
          {t(isReportOpen ? 'v2results.big.unread' : 'v2results.big.read')}
        </Button>
      </div>
      <div className={cn('flex min-h-0 flex-1 flex-col overscroll-contain', isReportOpen && 'overflow-y-auto @min-[820px]/viewer:grid @min-[820px]/viewer:grid-cols-[minmax(0,1fr)_minmax(300px,420px)] @min-[820px]/viewer:overflow-hidden')}>
        <div className={cn('flex min-h-0 min-w-0 flex-col gap-3 px-4 pb-4 phone:px-3 phone:pb-[max(0.75rem,env(safe-area-inset-bottom))]', isReportOpen ? 'h-[62dvh] shrink-0 @min-[820px]/viewer:h-auto' : 'flex-1')}>
          <div className="relative flex min-h-0 flex-1 flex-col gap-2">
            {/* 새 버전이 올라오면 다시 열어 새 버전을 보인다. 업무만 바뀐 같은 결과물이면 그대로 둔다 */}
            <Stage key={`${item.sourceId}@${item.versions}`} item={item} />
            <StepButton side="prev" to={prev} isLow={item.kind === 'doc'} onChange={onChange} />
            <StepButton side="next" to={next} isLow={item.kind === 'doc'} onChange={onChange} />
          </div>
          {siblings.length > 1 && (
            <div className="flex min-w-0 shrink-0 items-center gap-2.5">
              <span className="text-muted-foreground shrink-0 text-xs phone:text-[13px]">{t('v2results.big.same')}</span>
              <ItemStrip items={siblings} currentKey={item.key} onPick={onChange} />
            </div>
          )}
        </div>
        {isReportOpen && (
          <article key={e.id} ref={reportRef} aria-label={t('v2results.big.reportOf')} className="bg-card selectable min-w-0 px-6 pt-5 pb-10 @min-[820px]/viewer:overflow-y-auto @min-[820px]/viewer:overscroll-contain @min-[820px]/viewer:rounded-tl-(--r-card) phone:px-4">
            <Report entry={e} />
          </article>
        )}
      </div>
    </>
  )
}

/** isLow = 좁은 폰에서 문서 글을 덜 가리게 아래 귀퉁이에 */
function StepButton({ side, to, isLow, onChange }: { side: 'prev' | 'next'; to: ResultItem | null; isLow: boolean; onChange: (item: ResultItem) => void }) {
  const Icon = side === 'prev' ? ChevronLeftIcon : ChevronRightIcon
  return (
    <Button
      variant="ghost"
      size="icon"
      // 끝에 닿아도 초점을 잃지 않게 disabled 대신 aria-disabled로 흐리게
      aria-disabled={!to}
      onClick={() => to && onChange(to)}
      aria-label={t(`v2results.big.${side}`)}
      className={cn('absolute top-1/2 z-[1] size-11 -translate-y-1/2 bg-(--surface) shadow-(--shadow-win)', side === 'prev' ? 'left-3 phone:left-1.5' : 'right-3 phone:right-1.5', isLow && 'phone:top-auto phone:bottom-1.5 phone:translate-y-0', !to && 'pointer-events-none opacity-0')}
    >
      <Icon className="size-5" />
    </Button>
  )
}

/** 작은 그림 줄 — 크게 보기의 '같은 업무'와 보고 상세의 '이 보고의 결과물'이 같이 쓴다 */
export function ItemStrip({ items, currentKey, isLarge, onPick }: { items: ResultItem[]; currentKey?: string; isLarge?: boolean; onPick: (item: ResultItem) => void }) {
  return (
    <div className="flex min-w-0 gap-2 overflow-x-auto p-[3px] [scrollbar-width:thin]">
      {items.map((i) => (
        <Button
          key={i.key}
          variant="ghost"
          title={i.title}
          aria-label={t('v2results.item.aria', { title: i.title, kind: itemKindText(i), staff: i.entry.staffName, time: whenText(i.finishedAt) })}
          aria-current={i.key === currentKey ? 'true' : undefined}
          onClick={() => onPick(i)}
          className={cn('overflow-hidden p-0 phone:px-0 shadow-[inset_0_0_0_1px_var(--line)] aria-[current=true]:shadow-[0_0_0_3px_var(--primary)]', isLarge ? 'h-[84px] w-[132px] rounded-[14px]' : 'h-14 w-[88px] rounded-[12px]')}
        >
          <ResultPreview item={i} isSmall className="size-full" />
        </Button>
      ))}
    </div>
  )
}

/** 결과물 하나를 크게 — 문서는 기존 보기 창의 안쪽을 그대로 */
function Stage({ item }: { item: ResultItem }) {
  const s = item.source
  if (s.type === 'artifact') return <ArtifactViewerBody isBare artifact={{ ...s.artifact, staffId: item.entry.staffId, staffName: item.entry.staffName, taskId: item.entry.id }} />
  if (s.type === 'image') return <ImageStage image={s.image} title={item.title} />
  // 워드·엑셀·PPT·PDF가 아닌 결과 문서는 미리보기가 없어 열기·내려받기만
  const docKind = previewKindOf(s.doc.name)
  return <DocStage file={docKind ? { ...s.doc, docKind } : null} doc={s.doc} />
}

function StageTools({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 flex-wrap justify-end gap-2">{children}</div>
}

const openLabel = () => (IS_REMOTE_SCREEN ? t('artifact.download') : t('docUi.open'))
const OpenIcon = IS_REMOTE_SCREEN ? DownloadIcon : ExternalLinkIcon
const openAttached = (a: Attachment) => window.office.openAttachment(a.id).catch(() => showToast({ kind: 'err', title: t('docUi.openFail') }))

function ImageStage({ image, title }: { image: Attachment; title: string }) {
  const [isActual, setIsActual] = useState(false)
  const [isBroken, setIsBroken] = useState(false)
  // 다시 시도할 때 그림을 새로 그린다
  const [attempt, setAttempt] = useState(0)
  return (
    <>
      <StageTools>
        <Button size="sm" variant="outline" disabled={isBroken} aria-pressed={isActual} onClick={() => setIsActual((v) => !v)}>
          {isActual ? <Minimize2Icon /> : <Maximize2Icon />}
          {t(isActual ? 'viewer.fit' : 'viewer.actual')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => void openAttached(image)}>
          <OpenIcon />
          {openLabel()}
        </Button>
      </StageTools>
      <div className={cn('min-h-0 flex-1 rounded-(--r-in) bg-(--surface-2)', isActual ? 'overflow-auto' : 'flex items-center justify-center overflow-hidden')}>
        {isBroken ? (
          <div role="alert" className="m-4 flex flex-col gap-2 rounded-(--r-in) bg-(--err-bg) p-4">
            <b className="text-sm text-(--err) phone:text-base">! {t('v2results.big.imageFail')}</b>
            <p className="m-0 text-sm phone:text-base">{t('v2results.big.imageFailDesc')}</p>
            <div>
              <Button
                variant="secondary"
                onClick={() => {
                  setIsBroken(false)
                  setAttempt((n) => n + 1)
                }}
              >
                <RotateCwIcon />
                {t('v2results.retry')}
              </Button>
            </div>
          </div>
        ) : (
          <img key={attempt} src={attachmentUrl(image)} alt={title} draggable={false} onError={() => setIsBroken(true)} className={isActual ? 'block max-w-none' : 'block max-h-full max-w-full object-contain'} />
        )}
      </div>
    </>
  )
}

function DocStage({ file, doc }: { file: DocFile | null; doc: Attachment }) {
  if (!file)
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-(--r-in) bg-(--surface-2) p-6 text-center">
        <FileIcon className="text-muted-foreground size-8" />
        <b className="text-sm [overflow-wrap:anywhere]">{doc.name}</b>
        <Button variant="secondary" onClick={() => void openAttached(doc)}>
          <OpenIcon />
          {openLabel()}
        </Button>
      </div>
    )
  return (
    <>
      <StageTools>
        {!IS_REMOTE_SCREEN && (
          <Button size="sm" variant="outline" onClick={() => void openFile(file)}>
            <ExternalLinkIcon />
            {t('docUi.open')}
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => void downloadFile(file)}>
          <DownloadIcon />
          {t('docUi.download')}
        </Button>
      </StageTools>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        <DocPreviewBody file={file} />
      </div>
    </>
  )
}

/** 그 업무의 보고 전체 (접지 않는다) */
function Report({ entry: e }: { entry: GalleryEntry }) {
  const task = useOffice((s) => s.tasks.find((x) => x.id === e.id))
  const lab = useOffice((s) => s.labs.find((l) => l.id === e.labId))
  const body = stripQuitNote(e.body || e.summary || '').trim()
  return (
    <>
      <div className="text-muted-foreground text-xs leading-[18px] font-semibold phone:text-sm">{t('v2results.big.reportOf')}</div>
      <h3 className="mt-1.5 mb-1 text-xl leading-7 font-bold [overflow-wrap:anywhere]">{e.title}</h3>
      <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs leading-[18px] phone:text-sm">
        <ResultBadge state={resultBadge(task?.status, task ? isQuitTask(task) : false)} />
        <Face staffId={e.staffId} name={e.staffName} size={20} />
        <b className="text-foreground font-semibold">{e.staffName}</b>
        <span>
          · {t('v2results.finished', { time: whenText(e.finishedAt) })}
          {lab && ` · ${t('v2results.project', { name: lab.name })}`}
        </span>
      </div>
      <div className="mt-5 [overflow-wrap:anywhere]">{body ? <Markdown doc>{body}</Markdown> : <p className="text-muted-foreground m-0 text-sm">{t('v2results.noBody')}</p>}</div>
      {e.files.length > 0 && (
        <div className="mt-5">
          <h4 className="text-muted-foreground mt-0 mb-2 text-[13px] leading-5 font-bold">{t('v2results.sec.files', { n: e.files.length })}</h4>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13px] leading-5">
            {e.files.map((f) => (
              <li key={f.path} className="[overflow-wrap:anywhere]">
                {f.path}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
