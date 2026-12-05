// 다른 PC 사무실 창 맨 위 띠 (시안 report/a/desktop.js 'pc-window', dev-plan desktop ④).
// 그 PC 색 띠 + 흰 이름 알약 + '집 PC의 사무실을 보고 있어요 · 여기서 한 일은 집 PC에서 일어나요' — 이 PC 창과 헷갈리지 않게 늘 보인다.
// 창 제목도 '집 PC · AI Office'로 (remote.html <title>을 바꾸면 Electron 창 제목이 따라 바뀐다).
// features/workspace/WorkspaceSwitcher.tsx의 WorkspaceBand를 대신한다: 창 테두리 색(<html data-ws-color>)·끊김 회색 표시·끊김 안내 줄·원격 알림 줄도 여기서 그린다
import { useEffect } from 'react'
import { MonitorIcon } from 'lucide-react'
import { useRemoteUi } from '@/remote/ui'
import { t } from '@shared/i18n'
import { currentWorkspace, useWorkspaces } from './workspace/useWorkspaces'

const APP_TITLE = 'AI Office'

export function PcWindowBand() {
  const state = useWorkspaces()
  const current = currentWorkspace(state)
  const connection = useRemoteUi((s) => s.connection)
  const notice = useRemoteUi((s) => s.notice?.text)
  const isOffline = !!current && (current.status === 'offline' || connection === 'closed')
  // 창 테두리·이름 칸 색과 끊김 회색은 <html> 표시 하나로 (index.css [data-ws-color]·[data-ws-offline])
  useEffect(() => {
    const root = document.documentElement
    if (current) root.dataset.wsColor = current.color
    else delete root.dataset.wsColor
    if (isOffline) root.dataset.wsOffline = ''
    else delete root.dataset.wsOffline
  }, [current, isOffline])
  // 창 제목: '집 PC · AI Office' (이 PC 창은 그대로 'AI Office')
  const name = current?.name
  useEffect(() => {
    if (!name) return
    document.title = t('v3desk.pc.title', { name })
    return () => {
      document.title = APP_TITLE
    }
  }, [name])
  if (!current) return null
  return (
    <div className="flex shrink-0 flex-col">
      <div role="status" className="phone:text-base flex min-w-0 items-start gap-2 bg-(--ws-current) px-3.5 py-1.5 text-[13px] leading-5 font-semibold text-white dark:text-(--background)">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 font-extrabold text-(--ws-current) dark:bg-(--background)">
          <MonitorIcon aria-hidden className="size-3.5" />
          {current.name}
        </span>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t('v3desk.pc.band', { name: current.name })}</span>
        {current.status !== 'ready' && <span className="shrink-0 opacity-90">{t(`workspace.status.${current.status}`)}</span>}
      </div>
      {isOffline && (
        <div className="phone:text-base flex items-center gap-2 bg-(--surface-2) px-3.5 py-1.5 text-[13px] leading-5 text-muted-foreground">
          <span className="min-w-0 flex-1">{t('workspace.band.offline')}</span>
          <button type="button" className="shrink-0 font-semibold text-primary" onClick={() => void window.officeWorkspaces?.switchTo('self')}>
            {t('workspace.band.goHome')}
          </button>
        </div>
      )}
      {notice && <p className="phone:text-base m-0 bg-(--surface-2) px-3.5 py-1 text-xs text-muted-foreground">{notice}</p>}
    </div>
  )
}
