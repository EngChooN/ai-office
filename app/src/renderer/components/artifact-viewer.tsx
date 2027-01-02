import { useEffect, useState, type RefObject } from 'react'
import { DownloadIcon, ExternalLinkIcon, FolderOpenIcon, MonitorIcon, RotateCwIcon } from 'lucide-react'
import { Segmented } from '@/components/ui/segmented'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/select'
import { Markdown } from '@/components/markdown'
import type { ArtifactInfo, ArtifactRef, ArtifactView } from '@shared/types'
import { t } from '@shared/i18n'
import { isFileGone } from '@shared/errors'
import { stripQuitNote } from '@shared/taskQuit'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { useHeld } from '@/lib/motion'
import { clockLabel, Quote, Section } from '@/features/work/parts'
import { requestSettingsSection } from '@/features/SettingsPage'
import { SECTION_ID } from '@/features/settingsSections'
import { canManageWorkspaces, currentWorkspace, useWorkspaces } from '@/features/workspace/useWorkspaces'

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
  if (isFileGone(e)) return 'artifact.missing' as const
  if (code === 'file_not_found') return 'artifact.gone' as const
  return isOffline(code) ? ('artifact.downloadOffline' as const) : ('artifact.actionFailed' as const)
}

/** 보기 창에 줄 것 — 목록(ArtifactInfo)·결과물 상세에서 오면 올린 직원·업무·시각을 함께 안다 (없으면 업무 카드에서 찾는다) */
export type ViewerArtifact = ArtifactRef & Partial<Pick<ArtifactInfo, 'staffId' | 'staffName' | 'taskId' | 'updatedAt'>>

/** 아티팩트 크게 보기: 실제 화면(격리 iframe)·원본 탭, 버전 고르기, 브라우저로 열기·파일 위치 열기 (원격 화면에서는 브라우저·파일 위치 대신 내려받기) */
export function ArtifactViewer({ artifact, returnFocusRef, onClose }: { artifact: ViewerArtifact | null; returnFocusRef?: RefObject<HTMLElement | null>; onClose: () => void }) {
  // 트리거 없이 여는 창이라 Radix가 초점을 돌려주지 않는다 — 닫으면 열었던 버튼으로
  const handleCloseAutoFocus = (e: Event) => {
    const el = returnFocusRef?.current
    if (!el?.isConnected) return
    e.preventDefault()
    el.focus()
  }
  // 닫힘 움직임 동안 마지막 결과물을 그려 둔다 (29절)
  const { held, isOpen } = useHeld(artifact)
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()} win={{ w: 820, h: 2000, isAlone: true }}>
      <DialogContent className="flex h-[85vh] max-w-5xl flex-col" onCloseAutoFocus={handleCloseAutoFocus}>
        {held && <ArtifactViewerBody key={held.id} artifact={held} />}
      </DialogContent>
    </Dialog>
  )
}

const LOAD_TEXT = { missing: 'artifact.missing', tooBig: 'artifact.tooBig', offline: 'wk.view.failOffline', error: 'artifact.error' } as const

/** 설명 줄·오류 칸에 쓸 업무·직원: 받은 값 → 그 업무 카드 → 결과물이 붙은 업무 카드 순으로 찾는다 */
function useArtifactOwner(artifact: ViewerArtifact) {
  const task = useOffice((s) => (artifact.taskId ? s.tasks.find((tk) => tk.id === artifact.taskId) : s.tasks.find((tk) => tk.artifacts?.some((a) => a.id === artifact.id))))
  const staffId = artifact.staffId ?? task?.assigneeId ?? undefined
  const staffName = useOffice((s) => (staffId ? s.staff.find((x) => x.id === staffId)?.name : undefined)) ?? artifact.staffName
  return { task, staffName }
}

/** 창 안쪽(실제 화면·원본 탭, 버전, 열기·내려받기, 실패 안내). isBare = 제목을 따로 그리는 다른 창(결과물 크게 보기) 안에 넣을 때 */
export function ArtifactViewerBody({ artifact, isBare }: { artifact: ViewerArtifact; isBare?: boolean }) {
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
  const { task, staffName } = useArtifactOwner(artifact)
  // 원격 PC 창이면 결과물이 있는 기기 = 지금 보는 PC (이 PC 창·휴대폰은 null)
  const device = currentWorkspace(useWorkspaces())
  const at = view?.versions.find((v) => v.version === view.version)?.createdAt ?? artifact.updatedAt
  // 시안: "백서버 · 홈페이지 검토 · 오늘 14:32" — 아는 것만
  const desc = [staffName, task?.title, at ? clockLabel(at) : undefined].filter(Boolean).join(' · ')
  const openConnection = () => {
    useOffice.getState().setView('settings')
    requestSettingsSection(SECTION_ID.remote)
  }
  return (
    <>
      {!isBare && (
        <DialogHeader>
          <DialogTitle className="truncate pr-6" title={view?.title ?? artifact.title}>
            {view?.title ?? artifact.title}
          </DialogTitle>
          <DialogDescription className="truncate">{desc || t(`artifact.kind.${artifact.kind}`)}</DialogDescription>
        </DialogHeader>
      )}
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
                {t('artifact.versionOption', { version: v.version, date: clockLabel(v.createdAt) })}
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
              {device && ` ${t('artifact.loadingFrom', { name: device.name })}`}
            </p>
          </div>
        ) : load.status !== 'ready' ? (
          // 못 열었을 때: 이유 + 다시 시도·연결 상태 보기, 기기 연결, 보고 본문 (시안 dlg-work viewer-error)
          <div className="flex size-full flex-col gap-4 overflow-auto p-4">
            <div role="alert" className="flex flex-col gap-2 rounded-(--r-in) bg-(--err-bg) p-4">
              <b className="text-(--err)">! {t('wk.view.failTitle')}</b>
              <p className="m-0 text-sm leading-[22px] phone:text-base phone:leading-6">{t(LOAD_TEXT[load.status])}</p>
              {load.status !== 'missing' && load.status !== 'tooBig' && (
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => setAttempt((n) => n + 1)}>
                    <RotateCwIcon /> {t('wk.act.retry')}
                  </Button>
                  {/* 연결 상태 화면(설정 › 연결)은 이 PC 창에만 있다 */}
                  {load.status === 'offline' && canManageWorkspaces() && (
                    <Button variant="ghost" onClick={openConnection}>
                      {t('artifact.connectionStatus')}
                    </Button>
                  )}
                </div>
              )}
            </div>
            {load.status === 'offline' && device && (
              <Section title={t('artifact.deviceLink')}>
                <span className="flex items-center gap-2 text-sm phone:text-base">
                  <MonitorIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                  <b className="min-w-0 truncate">{device.name}</b>
                  <span className={device.status === 'ready' ? 'text-muted-foreground' : 'text-(--err)'}>· {t(`workspace.status.${device.status}`)}</span>
                </span>
              </Section>
            )}
            {task?.result && stripQuitNote(task.result).trim() && (
              <Section title={t('artifact.reportBody')}>
                <Quote className="line-clamp-6">
                  <Markdown doc>{stripQuitNote(task.result).trim()}</Markdown>
                </Quote>
              </Section>
            )}
          </div>
        ) : tab === 'live' ? (
          // allow-same-origin을 주지 않아 앱과 다른 출처로 갇힌다. 바탕은 칠하지 않는다 — 색 모드를 정하지 않은 html은 브라우저가 흰 캔버스를 깔고, md는 앱 라이트·다크를 따른다
          <iframe key={load.view.url} sandbox="allow-scripts allow-forms" src={load.view.url} title={load.view.title} className="size-full" />
        ) : (
          <pre className="selectable bg-muted size-full overflow-auto p-3 font-mono text-xs break-words whitespace-pre-wrap">{load.view.source}</pre>
        )}
      </div>
    </>
  )
}
