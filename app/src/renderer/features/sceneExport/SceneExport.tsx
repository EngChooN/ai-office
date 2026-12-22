// 장면 내보내기 화면: 사무실 오른쪽 위 버튼·설정 창, 녹화 중 테두리, 맵 아래 완료·실패 안내 (gif-export-design.md 3장)
// 녹화 중·만드는 중은 화면을 덜 가리는 작은 판(오른쪽 아래, 폰은 아래 탭 위): '● 녹화 중 0:03 / 최대 0:10' + 그만두기·멈추고 저장 (시안 dlg-system scene-export)
// 흐름(녹화·인코딩·저장)은 useSceneExport가 맡고, 여기는 보여 주기와 누르기만
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangleIcon, CameraIcon, CheckCircle2Icon, PauseIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LayerProvider } from '@/components/ui/layer'
import { cn } from '@/lib/utils'
import { useBackLayer } from '@/mobile/backStack'
import { GIF_SECONDS } from '@shared/sceneExport'
import { t } from '@shared/i18n'
import { useSceneExport, type ExportNotice } from './useSceneExport'

const NOTICE_MS = 8_000
const HUD_BUTTON = 'flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1a1d28]/90 px-3 py-1.5 text-xs text-white shadow-lg'

const fmtBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`)

/** 저장 기능이 있는 PC 앱에서만 (모바일 빌드는 preload가 없다) */
export const canExportScene = () => typeof window.officeScene !== 'undefined'

/** 0:03 꼴 */
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')}`

/** [꾸미기] 왼쪽 버튼: 기본 → 설정 창. 녹화 중·만드는 중엔 버튼을 끄고 작은 녹화 판을 띄운다 */
export function SceneExportButton() {
  const phase = useSceneExport((s) => s.phase)
  const [isOpen, setIsOpen] = useState(false)
  // 녹화 중 건물 밖·다른 화면으로 가면 거기까지 찍은 것으로 끝낸다 (장면 가림·카메라 고정도 이때 풀린다)
  useEffect(() => () => useSceneExport.getState().stopGif(), [])

  if (phase !== 'idle')
    return (
      <>
        <button type="button" disabled aria-disabled className={cn(HUD_BUTTON, 'cursor-default opacity-60')}>
          <CameraIcon className="size-3.5" /> {t('export.button')}
        </button>
        {createPortal(<RecordPanel />, document.body)}
      </>
    )
  return (
    <div className="relative">
      <button type="button" onClick={() => setIsOpen((v) => !v)} aria-expanded={isOpen} className={HUD_BUTTON}>
        <CameraIcon className="size-3.5" /> {t('export.button')}
      </button>
      {isOpen && <ExportPopover onClose={() => setIsOpen(false)} />}
    </div>
  )
}

function ExportPopover({ onClose }: { onClose: () => void }) {
  const fileKind = useSceneExport((s) => s.fileKind)
  const isRedacting = useSceneExport((s) => s.isRedacting)
  const folder = useSceneExport((s) => s.folder)
  const setPrefs = useSceneExport((s) => s.setPrefs)
  const pickFolder = useSceneExport((s) => s.pickFolder)
  const ref = useRef<HTMLDivElement>(null)

  // 바깥을 누르거나 Esc면 닫는다
  useEffect(() => {
    const onDown = (e: PointerEvent) => !ref.current?.parentElement?.contains(e.target as Node) && onClose()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useBackLayer(true, onClose)

  const handleGo = () => {
    onClose()
    const st = useSceneExport.getState()
    void (fileKind === 'png' ? st.savePng() : st.startGif())
  }

  return (
    <div ref={ref} role="dialog" aria-label={t('export.title')} className="glass-menu lg-dark absolute top-full right-0 z-20 mt-2 flex w-80 flex-col gap-3 rounded-(--r-menu) p-3 text-xs text-white">
      <div className="font-semibold">{t('export.title')}</div>
      <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-md border border-white/10 p-0.5">
        {(['png', 'gif'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={fileKind === k}
            onClick={() => setPrefs({ fileKind: k })}
            className={cn('rounded-[12px] px-2 py-1.5', fileKind === k ? 'bg-primary text-primary-foreground' : 'hover:bg-white/10')}
          >
            {t(k === 'png' ? 'export.kind.png' : 'export.kind.gif')}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={isRedacting} onChange={(e) => setPrefs({ isRedacting: e.target.checked })} className="accent-primary" />
        {t('export.hideBubbles')}
      </label>
      <div className="flex items-center justify-between gap-2 text-white/70">
        <span className="truncate" title={folder ?? undefined}>
          {t('export.folder')}: {folder ?? t('export.folderDefault')}
        </span>
        <button type="button" onClick={() => void pickFolder()} className="shrink-0 rounded px-1.5 py-0.5 text-white underline-offset-2 hover:underline">
          {t('export.change')}
        </button>
      </div>
      {fileKind === 'gif' && <p className="text-[11px] text-white/60">{t('export.recordNote')}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 hover:bg-white/10">
          {t('common.cancel')}
        </button>
        <button type="button" onClick={handleGo} className="bg-primary text-primary-foreground rounded-md px-3 py-1.5 font-semibold">
          {fileKind === 'png' ? t('common.save') : t('export.start')}
        </button>
      </div>
    </div>
  )
}

/** 작은 녹화 판 (시안 .dlg-system-rec): 녹화 중 '● 녹화 중 0:03 / 최대 0:10' + 진행 막대 + 저장 위치 + [그만두기] [멈추고 저장], 만드는 중은 진행률만 */
function RecordPanel() {
  const phase = useSceneExport((s) => s.phase)
  const secondsLeft = useSceneExport((s) => s.secondsLeft)
  const progress = useSceneExport((s) => s.progress)
  const isRedacting = useSceneExport((s) => s.isRedacting)
  const folder = useSceneExport((s) => s.folder)
  const stopGif = useSceneExport((s) => s.stopGif)
  const cancelGif = useSceneExport((s) => s.cancelGif)
  const isRecording = phase === 'recording'
  const elapsed = Math.min(GIF_SECONDS, GIF_SECONDS - secondsLeft)
  const ratio = isRecording ? elapsed / GIF_SECONDS : progress
  return (
    <div
      role="status"
      aria-label={t('v3demo.rec.label')}
      // 떠 있는 알림 판은 폰 안내 줄(F2)과 같은 메뉴 유리, 안 버튼은 plate (86절 후속)
      className="glass-menu phone:left-4 phone:right-4 phone:bottom-[110px] phone:w-auto phone:text-base fixed right-6 bottom-6 z-[60] flex w-[380px] max-w-[calc(100vw-32px)] flex-col gap-2 rounded-(--r-card) p-3 text-sm leading-5 text-foreground shadow-(--shadow-win)"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        {isRecording ? (
          <b className="tabular-nums">
            <span className="text-(--err)">● {t('v3demo.rec.recording')}</span> {clock(elapsed)} / {t('v3demo.rec.max', { max: clock(GIF_SECONDS) })}
          </b>
        ) : (
          <b className="tabular-nums">{t('export.encoding', { pct: Math.round(progress * 100) })}</b>
        )}
        {isRedacting && <Badge variant="neutral">{t('v3demo.rec.redact')}</Badge>}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-(--fill)" aria-hidden>
        <span className={cn('block h-full transition-[width] duration-200 motion-reduce:transition-none', isRecording ? 'bg-(--err)' : 'bg-primary')} style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
      <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px] [overflow-wrap:anywhere]">
        {t('v3demo.rec.where', { folder: folder ?? t('export.folderDefault') })}
        {isRecording && ` · ${t('v3demo.rec.afterStop')}`}
      </p>
      {isRecording && (
        <div className="flex justify-end gap-2">
          <LayerProvider value="plate">
            <Button size="sm" variant="ghost" onClick={cancelGif}>
              {t('v3demo.rec.cancel')}
            </Button>
            <Button size="sm" onClick={stopGif}>
              <PauseIcon /> {t('v3demo.rec.stopSave')}
            </Button>
          </LayerProvider>
        </div>
      )}
    </div>
  )
}

/** 녹화 중 맵 둘레 빨간 테두리 (DOM이라 결과물에는 안 찍힌다) */
export function RecordingFrame() {
  const isRecording = useSceneExport((s) => s.phase === 'recording')
  if (!isRecording) return null
  return <div aria-hidden className="border-destructive pointer-events-none absolute inset-0 border-2" />
}

const REASON_TEXT = {
  noPermission: () => t('export.err.noPermission'),
  diskFull: () => t('export.err.diskFull'),
  noFrame: () => t('export.err.noFrame'),
  unknown: () => t('export.err.unknown'),
} satisfies Record<Extract<ExportNotice, { kind: 'failed' }>['reason'], () => string>

function noticeTitle(n: ExportNotice) {
  if (n.kind === 'failed') return t('export.failed')
  if (n.size === 'shrunk') return t('export.doneShrunk')
  if (n.size === 'over') return t('export.doneOver')
  return t(n.file === 'gif' ? 'export.done.gif' : 'export.done.png')
}

/** 맵 아래 가운데 완료·실패 안내 — 8초 뒤 사라지고, 마우스를 올리고 있으면 남는다 */
export function SceneExportNotice() {
  const notice = useSceneExport((s) => s.notice)
  const dismiss = useSceneExport((s) => s.dismiss)
  const openFolder = useSceneExport((s) => s.openFolder)
  const retry = useSceneExport((s) => s.retryInOtherFolder)
  const [isHover, setIsHover] = useState(false)

  useEffect(() => {
    if (!notice || isHover) return
    const timer = setTimeout(dismiss, NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice, isHover, dismiss])

  if (!notice) return null
  const isOk = notice.kind === 'saved'
  const detail = isOk ? `${notice.name} · ${fmtBytes(notice.bytes)}` : REASON_TEXT[notice.reason]()
  return (
    <div
      role="status"
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
      // 실패는 빨간 ! 아이콘과 빨간 제목(12-06 6단계: 왼쪽 빨간 줄 없앰) — '저장하지 못했어요' + 이유 + [다른 폴더 고르기]
      // 녹화 판과 같은 메뉴 유리, 안 버튼은 plate (86절 후속)
      className="glass-menu phone:text-base absolute bottom-14 left-1/2 z-20 flex w-[min(500px,calc(100%-24px))] -translate-x-1/2 flex-wrap items-center gap-x-3 gap-y-2 rounded-(--r-card) px-4 py-3 text-sm leading-5 text-foreground shadow-(--shadow-win)"
    >
      <LayerProvider value="plate">
      {isOk && notice.size === 'ok' ? <CheckCircle2Icon className="size-5 shrink-0 text-(--ok)" /> : <AlertTriangleIcon className={cn('size-5 shrink-0', isOk ? 'text-(--wait)' : 'text-(--err)')} />}
      <div className="min-w-0 flex-[1_1_200px]">
        <b className={cn('block', !isOk && 'text-(--err)')}>{noticeTitle(notice)}</b>
        <span className="text-muted-foreground phone:text-base block text-xs leading-[18px] [overflow-wrap:anywhere]">{detail}</span>
      </div>
      {isOk && (
        <Button size="sm" variant="secondary" onClick={openFolder}>
          {t('export.openFolder')}
        </Button>
      )}
      {!isOk && notice.data && (
        <Button size="sm" onClick={() => void retry()}>
          {t('export.pickOther')}
        </Button>
      )}
      <Button size="icon" variant="ghost" onClick={dismiss} aria-label={t('common.close')} className="size-8 shrink-0">
        <XIcon className="size-4" />
      </Button>
      </LayerProvider>
    </div>
  )
}
