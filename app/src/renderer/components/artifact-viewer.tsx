import { useEffect, useState, type RefObject } from 'react'
import { DownloadIcon, ExternalLinkIcon, FolderOpenIcon, RotateCwIcon } from 'lucide-react'
import { Segmented } from '@/components/ui/segmented'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/select'
import type { ArtifactRef, ArtifactView } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { IS_REMOTE_SCREEN } from '@/shell'

type Tab = 'live' | 'source'
type Load = { status: 'loading' } | { status: 'ready'; view: ArtifactView } | { status: 'missing' } | { status: 'tooBig' } | { status: 'offline' } | { status: 'error' }

const isOffline = (code?: string) => code === 'unreachable' || code === 'workspace_not_ready'

/** 보기 실패 → 상태 (5MB 초과·이미 없음·연결 끊김·그 밖의 오류) */
function loadFailure(e: { code?: string }): Load {
  if (e?.code === 'payload_too_large') return { status: 'tooBig' }
  if (e?.code === 'file_not_found') return { status: 'missing' }
  return isOffline(e?.code) ? { status: 'offline' } : { status: 'error' }
}

/** 내려받기·열기 실패 → 안내 문구 키 */
export function actionFailureKey(e: unknown) {
  const code = (e as { code?: string } | null)?.code
  if (code === 'payload_too_large') return 'artifact.downloadTooBig' as const
  if (code === 'file_not_found') return 'artifact.gone' as const
  return isOffline(code) ? ('artifact.downloadOffline' as const) : ('artifact.actionFailed' as const)
}

/** 아티팩트 크게 보기: 실제 화면(격리 iframe)·원본 탭, 버전 고르기, 브라우저로 열기·파일 위치 열기 (원격 화면에서는 브라우저·파일 위치 대신 내려받기) */
export function ArtifactViewer({ artifact, returnFocusRef, onClose }: { artifact: ArtifactRef | null; returnFocusRef?: RefObject<HTMLElement | null>; onClose: () => void }) {
  // 트리거 없이 여는 창이라 Radix가 초점을 돌려주지 않는다 — 닫으면 열었던 버튼으로
  const handleCloseAutoFocus = (e: Event) => {
    const el = returnFocusRef?.current
    if (!el?.isConnected) return
    e.preventDefault()
    el.focus()
  }
  return (
    <Dialog open={Boolean(artifact)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[85vh] max-w-5xl flex-col" onCloseAutoFocus={handleCloseAutoFocus}>
        {artifact && <ViewerBody key={artifact.id} artifact={artifact} />}
      </DialogContent>
    </Dialog>
  )
}

const LOAD_TEXT = { loading: 'artifact.loading', missing: 'artifact.missing', tooBig: 'artifact.tooBig', offline: 'artifact.offline', error: 'artifact.error' } as const

function ViewerBody({ artifact }: { artifact: ArtifactRef }) {
  const [tab, setTab] = useState<Tab>('live')
  // 처음엔 최신 버전 (undefined = 최신)
  const [version, setVersion] = useState<number | undefined>(undefined)
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  // 못 열었을 때 '다시 시도'로 다시 받는다
  const [attempt, setAttempt] = useState(0)

  // 버전을 바꿀 때마다(또는 다시 시도) 다시 받아 iframe을 새 주소로 만든다
  useEffect(() => {
    let isCancelled = false
    setLoad({ status: 'loading' })
    window.office
      .artifactOpen(artifact.id, version)
      .then((view) => !isCancelled && setLoad(view ? { status: 'ready', view } : { status: 'missing' }))
      .catch((e: { code?: string }) => !isCancelled && setLoad(loadFailure(e)))
    return () => {
      isCancelled = true
    }
  }, [artifact.id, version, attempt])

  const [actionError, setActionError] = useState<ReturnType<typeof actionFailureKey> | null>(null)
  // 열기·파일 위치 실패는 창을 닫지 않고 안에서 알린다
  const run = (act: () => Promise<unknown>) => {
    setActionError(null)
    act().catch((e) => setActionError(actionFailureKey(e)))
  }

  const view = load.status === 'ready' ? load.view : null
  const shownVersion = view?.version ?? version
  return (
    <>
      <DialogHeader>
        <DialogTitle className="truncate pr-6" title={view?.title ?? artifact.title}>
          {view?.title ?? artifact.title}
        </DialogTitle>
        <DialogDescription>
          {t(`artifact.kind.${artifact.kind}`)}
          {shownVersion !== undefined && ` · v${shownVersion}`}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<Tab>
          role="tablist"
          aria-label={t('artifact.view')}
          value={tab}
          onValueChange={setTab}
          options={(['live', 'source'] as const).map((k) => ({ value: k, label: t(`artifact.tab.${k}`) }))}
        />
        {view && view.versions.length > 1 && (
          <NativeSelect aria-label={t('artifact.version')} className="h-8 text-xs" value={view.version} onChange={(e) => setVersion(Number(e.target.value))}>
            {[...view.versions].reverse().map((v) => (
              <option key={v.version} value={v.version}>
                {t('artifact.versionOption', {
                  version: v.version,
                  date: fmtDate(v.createdAt, {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }),
                })}
              </option>
            ))}
          </NativeSelect>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {IS_REMOTE_SCREEN ? (
            // 원격 화면: 그 PC의 브라우저·폴더를 열 수 없으니 이 기기로 내려받는다 (같은 메서드가 내려받기로 바뀌어 있다)
            <Button size="sm" variant="outline" disabled={!view} onClick={() => view && run(() => window.office.artifactOpenExternal(view.id, view.version))}>
              <DownloadIcon /> {t('artifact.download')}
            </Button>
          ) : (
            <>
              <Button size="sm" variant="outline" disabled={!view} onClick={() => view && run(() => window.office.artifactOpenExternal(view.id, view.version))}>
                <ExternalLinkIcon /> {t('artifact.openExternal')}
              </Button>
              <Button size="sm" variant="outline" disabled={!view} onClick={() => view && run(() => window.office.artifactReveal(view.id, view.version))}>
                <FolderOpenIcon /> {t('artifact.reveal')}
              </Button>
            </>
          )}
        </div>
      </div>
      {actionError && (
        <p role="alert" className="text-destructive text-sm">
          {t(actionError)}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-hidden rounded-(--r-in) bg-(--surface-2)">
        {load.status === 'loading' ? (
          // 불러오는 동안: 회색 윤곽 + 안내 (시안 dlg-work viewer-loading)
          <div className="flex size-full flex-col gap-2 p-4" aria-busy>
            <span aria-hidden className="h-4 w-2/5 animate-pulse rounded-full bg-(--fill) motion-reduce:animate-none" />
            <span aria-hidden className="min-h-0 flex-1 animate-pulse rounded-(--r-in) bg-(--fill) motion-reduce:animate-none" />
            <p role="status" className="text-muted-foreground m-0 text-sm phone:text-base">
              {t('wk.view.loading')}
            </p>
          </div>
        ) : load.status !== 'ready' ? (
          // 못 열었을 때: 이유 + 다시 시도 (시안 dlg-work viewer-error)
          <div role="alert" className="m-4 flex flex-col gap-2 rounded-(--r-in) bg-(--err-bg) p-4">
            <b className="text-(--err)">! {t('wk.view.failTitle')}</b>
            <p className="m-0 text-sm leading-[22px] phone:text-base phone:leading-6">{load.status === 'offline' ? t('wk.view.failOffline') : t(LOAD_TEXT[load.status])}</p>
            {load.status !== 'missing' && load.status !== 'tooBig' && (
              <Button className="self-start" onClick={() => setAttempt((n) => n + 1)}>
                <RotateCwIcon /> {t('wk.act.retry')}
              </Button>
            )}
          </div>
        ) : tab === 'live' ? (
          // allow-same-origin을 주지 않아 앱과 다른 출처로 갇힌다. 바탕은 칠하지 않는다 — 색 모드를 정하지 않은 html은 브라우저가 흰 캔버스를 깔고, md는 앱 라이트·다크를 따른다
          <iframe key={load.view.url} sandbox="allow-scripts" src={load.view.url} title={load.view.title} className="size-full" />
        ) : (
          <pre className="selectable bg-muted size-full overflow-auto p-3 font-mono text-xs break-words whitespace-pre-wrap">{load.view.source}</pre>
        )}
      </div>
    </>
  )
}
