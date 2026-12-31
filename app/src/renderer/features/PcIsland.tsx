// 다른 PC 사무실 창 표시 (52절 A안 '아일랜드 표시', 시안 renewal/pc-connect/a.html).
// 맨 위 검은 아일랜드 왼쪽 끝에 연결 칸(PC 색 점 + 모니터 + 이름)을 늘 붙인다. 알림이 있으면 그 오른쪽에 이어지고,
// 없으면 연결 칸 + '← 이 PC로'만. 다시 연결하는 중·끊김도 이 아일랜드에 쓴다 (예전 본문 위 파란 띠 PcWindowBand를 대신함).
// 창 가장자리 PC 색 빛(<html data-ws-color>)·끊김 회색(<html data-ws-offline>)·창 제목('집 PC · AI Office')도 여기서 단다
import { useEffect } from 'react'
import { ArrowLeftIcon, MonitorIcon, RefreshCwIcon } from 'lucide-react'
import { Island } from '@/lib/toast'
import { useRemoteUi } from '@/remote/ui'
import { t } from '@shared/i18n'
import { pcLinkView, type PcLinkView, type WorkspaceView } from '@shared/workspace'
import { currentWorkspace, useWorkspaces } from './workspace/useWorkspaces'
import { AutoApproveChip } from './AutoApproveMark'
import { useIslandBand } from './islandBand'

const APP_TITLE = 'AI Office'

const goHome = () => void window.officeWorkspaces?.switchTo('self')

/** 창 머리 가운데 아일랜드. 이 PC 창은 그대로, 다른 PC 창은 연결 칸을 붙인다 */
export function PcIsland() {
  const current = currentWorkspace(useWorkspaces())
  const connection = useRemoteUi((s) => s.connection)
  const link = current ? pcLinkView(current.status, connection) : null
  usePcWindowMarks(current, link?.kind === 'offline')
  const band = useIslandBand()
  if (!current || !link) return <Island band={band} />
  const chip = <PcChip name={current.name} />
  if (link.kind === 'ready') return <Island lead={chip} idle={<BackIsland chip={chip} />} band={band} />
  return <Island lead={chip} status={<LinkIsland chip={chip} link={link} />} />
}

/** <html> 표시(테두리 색·끊김 회색, index.css)와 창 제목 */
function usePcWindowMarks(current: WorkspaceView | null, isOffline: boolean) {
  useEffect(() => {
    const root = document.documentElement
    if (current) root.dataset.wsColor = current.color
    else delete root.dataset.wsColor
    if (isOffline) root.dataset.wsOffline = ''
    else delete root.dataset.wsOffline
  }, [current, isOffline])
  const name = current?.name
  useEffect(() => {
    if (!name) return
    document.title = t('v3desk.pc.title', { name })
    return () => {
      document.title = APP_TITLE
    }
  }, [name])
}

/** 연결 칸: PC 색 점 + 모니터 + 이름(길면 말줄임). 전체 이름과 '여기서 한 일은 그 PC에서 일어나요'는 툴팁·읽어 주기로 */
function PcChip({ name }: { name: string }) {
  const hint = t('v3desk.pc.hint', { name })
  return (
    <span title={hint} className="isl-pc">
      <i aria-hidden className="pc-dot" />
      <MonitorIcon aria-hidden strokeWidth={2} />
      <span aria-hidden className="pc-nm">{name}</span>
      <span className="sr-only">{hint}</span>
    </span>
  )
}

/** 알림이 없을 때: 연결 칸 + '← 이 PC로' */
function BackIsland({ chip }: { chip: React.ReactNode }) {
  return (
    <div className="island isl-line is-compact has-lead">
      {chip}
      <button type="button" onClick={goHome} aria-label={t('workspace.island.goHome')} className="isl-back focus-ring">
        <ArrowLeftIcon aria-hidden strokeWidth={2.2} />
        {t('workspace.island.back')}
      </button>
      <AutoApproveChip />
    </div>
  )
}

/** 다시 연결하는 중(점 둘레 고리 + 새로고침 + 상태 글) / 끊김(회색 아일랜드 + '연결 끊김' + 흰 '← 이 PC로 돌아가기') */
function LinkIsland({ chip, link }: { chip: React.ReactNode; link: Exclude<PcLinkView, { kind: 'ready' }> }) {
  if (link.kind === 'offline')
    return (
      <div role="alert" className="island isl-line is-compact has-lead is-offline">
        {chip}
        <span title={t('workspace.island.offlineHint')} className="isl-state">
          {t('workspace.island.offline')}
          <span className="sr-only"> · {t('workspace.island.offlineHint')}</span>
        </span>
        <button type="button" onClick={goHome} className="isl-btn focus-ring">
          <ArrowLeftIcon aria-hidden strokeWidth={2.4} />
          {t('workspace.island.goHome')}
        </button>
      </div>
    )
  return (
    <div role="status" className="island isl-line is-compact has-lead is-waiting">
      {chip}
      <span className="isl-state">
        <RefreshCwIcon aria-hidden strokeWidth={2} />
        {t(`workspace.status.${link.status}`)}
      </span>
    </div>
  )
}
