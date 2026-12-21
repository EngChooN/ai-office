// 사무실 배치 파일 (brief 11, design-direction 11절) — 꾸미기 서랍 아래 '배치 파일' 줄 + 바꾸기 전 미리 보기 판.
// 저장: 저장 창 → '배치를 저장했어요' 알림 (창을 닫으면 아무 일 없음).
// 불러오기: 파일 고르기 → 사무실 위 유리 판에서 '지금 배치' ↔ '불러올 배치'를 같은 배율로(1200 이상 좌우, 그 아래 위아래) → [이 배치로 바꾸기] → 'n개를 놓았어요' + [방금 전 배치로 되돌리기].
// 다른 종류·빈 파일·하나도 못 놓음은 적용 잠금 + [다른 파일 선택], 지금 배치 그대로. 판단은 shared/layoutFileUi.ts
import { useEffect, useMemo, useState } from 'react'
import { DownloadIcon, RotateCcwIcon, UploadIcon } from 'lucide-react'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { shopItem } from '@shared/economy'
import { sizeOf, type Rot } from '@shared/iso/furniture'
import { isoLevelOf } from '@shared/iso/levels'
import { applySummary, canApply, defaultFloor, floorRects, floorsOf, layoutErrorKind, previewBlock, previewNotes, sharedBox, type CellRect, type LayoutErrorKind, type LayoutNote } from '@shared/layoutFileUi'
import type { LayoutCell, LayoutPreview } from '@shared/officeLayoutTypes'
import { t, type TKey } from '@shared/i18n'
import { itemName } from '@shared/i18n/names'
import { artName } from './iso/isoArt'
import { decor, useDecor } from './iso/decor'

type View = { kind: 'preview'; preview: LayoutPreview; floor: number } | { kind: 'error'; error: LayoutErrorKind }

interface LayoutFileState {
  view: View | null
  /** 파일 고르기 창이 떠 있는 동안 (두 번 열지 않게) */
  isPicking: boolean
  /** 저장 창이 떠 있는 동안 */
  isSaving: boolean
  /** 적용 중 — 미리 보기 번호는 한 번만 쓸 수 있어 누르는 즉시 잠근다 */
  isApplying: boolean
  /** 방금 전 배치로 되돌릴 수 있다 (앱을 끄면 사라진다) */
  canUndo: boolean
}

const useLayoutFile = create<LayoutFileState>(() => ({ view: null, isPicking: false, isSaving: false, isApplying: false, canUndo: false }))

const refreshUndo = async () => {
  try {
    const info = await window.office.layoutUndoInfo()
    useLayoutFile.setState({ canUndo: info.available })
  } catch {
    useLayoutFile.setState({ canUndo: false })
  }
}

/** 들고 있거나 고른 가구가 있으면 내려놓기 전으로 돌린다 (배치가 통째로 바뀌므로) */
const dropPick = () => {
  const { hold, selected } = useDecor.getState()
  if (hold) decor()?.cancel()
  else if (selected) decor()?.select(null)
}

async function saveLayout() {
  if (useLayoutFile.getState().isSaving) return
  useLayoutFile.setState({ isSaving: true })
  try {
    const r = await window.office.layoutSave()
    // 저장 창을 닫았으면 아무 알림 없이 그대로
    if (r.ok) showToast({ kind: 'ok', title: t('layoutFile.saved'), desc: t('layoutFile.savedDesc', { n: r.itemCount }) })
  } catch {
    showToast({ kind: 'err', title: t('layoutFile.saveFail') })
  } finally {
    useLayoutFile.setState({ isSaving: false })
  }
}

async function pickLayout() {
  const s = useLayoutFile.getState()
  if (s.isPicking || s.isApplying) return
  useLayoutFile.setState({ isPicking: true })
  try {
    const preview = await window.office.layoutPreview()
    // 고르기 창을 닫았으면 아무 일 없이 그대로 (판이 떠 있었으면 그 판 그대로)
    if (preview) useLayoutFile.setState({ view: { kind: 'preview', preview, floor: defaultFloor(preview) } })
  } catch (e) {
    useLayoutFile.setState({ view: { kind: 'error', error: layoutErrorKind(e) } })
  } finally {
    useLayoutFile.setState({ isPicking: false })
  }
}

async function applyLayout(preview: LayoutPreview) {
  // 같은 번호로 두 번 보내지 않게 — 상태는 바로 바뀌므로 연달아 눌러도 두 번째는 여기서 멈춘다
  if (useLayoutFile.getState().isApplying || !canApply(preview)) return
  useLayoutFile.setState({ isApplying: true })
  dropPick()
  try {
    const r = await window.office.layoutApply(preview.id)
    useLayoutFile.setState({ view: null })
    const { placed, left } = applySummary(r)
    const desc = [left > 0 ? t('layoutFile.placedLeft', { n: left }) : '', r.canUndo ? t('layoutFile.undoNote') : ''].filter(Boolean).join(' ')
    showToast({ kind: 'ok', title: t('layoutFile.placed', { n: placed }), desc: desc || undefined, actions: r.canUndo ? [{ label: t('layoutFile.undo'), onClick: () => void undoLayout() }] : undefined, ms: 10_000 })
  } catch (e) {
    // 번호는 이미 썼을 수 있다 — 미리 보기 판을 오류로 바꿔 다시 고르게 한다
    useLayoutFile.setState({ view: { kind: 'error', error: layoutErrorKind(e) } })
  } finally {
    useLayoutFile.setState({ isApplying: false })
    void refreshUndo()
  }
}

async function undoLayout() {
  dropPick()
  try {
    const ok = await window.office.layoutUndo()
    showToast(ok ? { kind: 'ok', title: t('layoutFile.undone') } : t('layoutFile.undoNone'))
  } catch {
    showToast({ kind: 'err', title: t('layoutFile.undoFail') })
  } finally {
    void refreshUndo()
  }
}

/** 꾸미기 서랍 아래 '배치 파일' 줄 — [배치 저장] [배치 불러오기], 그림 저장과 다르다는 한 줄. 되돌릴 수 있으면 [방금 전 배치로 되돌리기] */
export function LayoutFileRow() {
  const { isPicking, isSaving, isApplying, canUndo } = useLayoutFile()
  useEffect(() => {
    void refreshUndo()
  }, [])
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-(--line) px-4 pt-3 pb-2">
      <span className="text-muted-foreground text-xs leading-[18px] font-bold">{t('layoutFile.rowTitle')}</span>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={isSaving} onClick={() => void saveLayout()}>
          <DownloadIcon /> {t('layoutFile.save')}
        </Button>
        <Button variant="secondary" disabled={isPicking || isApplying} onClick={() => void pickLayout()}>
          <UploadIcon /> {t('layoutFile.load')}
        </Button>
      </div>
      {canUndo && (
        <div className="flex flex-col items-start gap-1">
          <Button variant="ghost" className="-ml-2.5" onClick={() => void undoLayout()}>
            <RotateCcwIcon /> {t('layoutFile.undo')}
          </Button>
          <span className="text-muted-foreground text-xs leading-[18px]">{t('layoutFile.undoNote')}</span>
        </div>
      )}
      <span className="text-muted-foreground text-xs leading-[18px]">{t('layoutFile.rowNote')}</span>
      <LayoutPreviewDialog />
    </div>
  )
}

const ERROR_TEXT: Record<LayoutErrorKind, [TKey, TKey]> = {
  notLayout: ['layoutFile.errNotLayout', 'layoutFile.errNotLayoutDesc'],
  newer: ['layoutFile.errNewer', 'layoutFile.errNewerDesc'],
  expired: ['layoutFile.errExpired', 'layoutFile.errExpiredDesc'],
  other: ['layoutFile.errOther', 'layoutFile.errOtherDesc'],
}

/** 바꾸기 전 미리 보기 판 (사무실 위 가운데 유리 판 — 앱 공용 창) */
function LayoutPreviewDialog() {
  const { view, isPicking, isApplying } = useLayoutFile()
  const close = () => useLayoutFile.setState({ view: null })
  const preview = view?.kind === 'preview' ? view.preview : null
  const block = preview ? previewBlock(preview) : null
  const isLocked = !preview || block !== null || isApplying
  return (
    <Dialog open={view !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="min-[1200px]:max-w-[880px]">
        <DialogHeader className="pr-10">
          <DialogTitle>{t('layoutFile.title')}</DialogTitle>
          {/* 긴 파일 이름은 제목 아래에서 줄을 바꾼다 */}
          <DialogDescription className={cn('[overflow-wrap:anywhere]', !preview?.fileName && 'sr-only')}>{preview?.fileName || t('layoutFile.title')}</DialogDescription>
        </DialogHeader>
        {view?.kind === 'error' && <ErrorBox error={view.error} />}
        {view?.kind === 'preview' && <PreviewBody preview={view.preview} floor={view.floor} />}
        <DialogFooter>
          {/* 고를 수 없는 파일이면 바로 다시 고르기 */}
          {(view?.kind === 'error' || block) && (
            <Button variant="secondary" disabled={isPicking} onClick={() => void pickLayout()}>
              {t('layoutFile.otherFile')}
            </Button>
          )}
          <Button variant="secondary" onClick={close}>
            {t('layoutFile.cancel')}
          </Button>
          <Button disabled={isLocked} onClick={() => preview && void applyLayout(preview)}>
            {isApplying ? t('layoutFile.applying') : t('layoutFile.apply')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ErrorBox({ error }: { error: LayoutErrorKind }) {
  const [title, desc] = ERROR_TEXT[error]
  return (
    <div role="alert" className="flex flex-col gap-1 rounded-(--r-in) bg-(--err-bg) p-4">
      <b className="text-sm leading-5 text-(--err)">{t(title)}</b>
      <span className="text-[13px] leading-5">
        {t(desc)} {t('layoutFile.keepNow')}
      </span>
    </div>
  )
}

const nameOf = (itemId: string) => itemName(itemId, shopItem(itemId)?.name ?? artName(itemId))
const sizeOfCell = (c: LayoutCell) => sizeOf(c.itemId, c.rot as Rot)

function PreviewBody({ preview, floor }: { preview: LayoutPreview; floor: number }) {
  const level = useOffice((s) => s.company.level)
  const floors = floorsOf(preview)
  const block = previewBlock(preview)
  const notes = previewNotes(preview)
  const { cur, next, box, grid } = useMemo(() => {
    const cur = floorRects(preview.current, floor, sizeOfCell)
    const next = floorRects(preview.next, floor, sizeOfCell)
    const grid = isoLevelOf(level || preview.level).grid
    return { cur, next, grid, box: sharedBox(cur, next, grid) }
  }, [preview, floor, level])
  const setFloor = (v: string) => useLayoutFile.setState({ view: { kind: 'preview', preview, floor: Number(v) } })
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {floors.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-xs font-bold">{t('layoutFile.floorPick')}</span>
          <Segmented<string> value={String(floor)} onValueChange={setFloor} options={floors.map((f) => ({ value: String(f), label: t('layoutFile.floor', { n: f }) }))} />
        </div>
      )}
      {/* 주의·막힘 안내를 그림보다 먼저 — 1024에서 그림이 위아래로 길어도 [이 배치로 바꾸기] 전에 보이게 */}
      {block && (
        <div role="alert" className="flex flex-col gap-1 rounded-(--r-in) bg-(--err-bg) p-4">
          <b className="text-sm leading-5 text-(--err)">{t(block === 'empty' ? 'layoutFile.empty' : 'layoutFile.nothing')}</b>
          <span className="text-[13px] leading-5">{t('layoutFile.keepNow')}</span>
        </div>
      )}
      {notes.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {notes.map((n) => (
            <NoteRow key={n.kind} note={n} preview={preview} />
          ))}
        </ul>
      )}
      {!block && <p className="text-muted-foreground m-0 text-[13px] leading-5">{t('layoutFile.seats')}</p>}
      {/* 같은 배율: 두 그림이 같은 판 크기(box)를 쓴다. 넓은 창(1200 이상)은 좌우, 좁으면 위아래 */}
      <div className="grid grid-cols-1 gap-3 min-[1200px]:grid-cols-2">
        <MapCard side={t('layoutFile.now')} floor={floor} rects={cur} box={box} grid={grid} count={preview.current.length} />
        <MapCard side={t('layoutFile.next')} floor={floor} rects={next} box={box} grid={grid} count={preview.next.length} isNext />
      </div>
    </div>
  )
}

function NoteRow({ note, preview }: { note: LayoutNote; preview: LayoutPreview }) {
  const row = 'flex flex-col gap-0.5 rounded-(--r-in) bg-(--wait-bg) px-4 py-3 text-[13px] leading-5'
  if (note.kind === 'missing') {
    const list = preview.missing
      .slice(0, 5)
      .map((m) => (m.count > 1 ? `${nameOf(m.itemId)} ×${m.count}` : nameOf(m.itemId)))
      .join(', ')
    return (
      <li className={row}>
        <b className="text-(--wait)">{t('layoutFile.missing', { n: note.n })}</b>
        <span>{t('layoutFile.missingDesc')}</span>
        <span className="text-muted-foreground">{t('layoutFile.missingList', { list: preview.missing.length > 5 ? `${list} …` : list })}</span>
      </li>
    )
  }
  const text = note.kind === 'bigger' ? t('layoutFile.bigger') : note.kind === 'blocked' ? t('layoutFile.blocked', { n: note.n }) : t('layoutFile.surfaces', { n: note.n })
  return (
    <li className={row}>
      <b className="text-(--wait)">{text}</b>
    </li>
  )
}

/** 한 층을 위에서 본 칸 그림 — 사무실 바닥(grid×grid) 위에 가구가 차지한 칸을 네모로 */
function MapCard({ side, floor, rects, box, grid, count, isNext = false }: { side: string; floor: number; rects: CellRect[]; box: { w: number; h: number }; grid: number; count: number; isNext?: boolean }) {
  const floorLabel = t('layoutFile.floor', { n: floor })
  const countLabel = t('layoutFile.count', { n: count })
  const [hover, setHover] = useState<string | null>(null)
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-1.5">
      <figcaption className="flex items-baseline justify-between gap-2 text-sm leading-5">
        <b className="whitespace-nowrap">{side}</b>
        <span className="text-muted-foreground truncate text-xs">{hover ?? `${floorLabel} · ${countLabel}`}</span>
      </figcaption>
      <div className="relative h-44 rounded-(--r-in) bg-(--surface-2) p-3 min-[1200px]:h-60">
        <svg viewBox={`-0.5 -0.5 ${box.w + 1} ${box.h + 1}`} preserveAspectRatio="xMidYMid meet" className="block size-full" role="img" aria-label={t('layoutFile.mapLabel', { side, floor: floorLabel, count: countLabel })}>
          <rect x={0} y={0} width={grid} height={grid} rx={0.3} fill="var(--surface)" stroke="var(--line)" strokeWidth={0.08} />
          {rects.map((r, i) => (
            <rect
              key={`${r.itemId}-${i}`}
              x={r.x + 0.1}
              y={r.y + 0.1}
              width={r.w - 0.2}
              height={r.h - 0.2}
              rx={0.18}
              className={isNext ? 'fill-(--primary)' : 'fill-(--text-3)'}
              opacity={0.85}
              onMouseEnter={() => setHover(nameOf(r.itemId))}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </svg>
        {rects.length === 0 && <span className="text-muted-foreground absolute inset-0 flex items-center justify-center text-xs">{t('layoutFile.floorEmpty')}</span>}
      </div>
    </figure>
  )
}
