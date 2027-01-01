// 본문 위에 자리를 차지하던 안내(브라우저 열어 둠·데모데이 진행 중·AI 연결)를 아일랜드 한 줄로 보인다 (12-30 대표: 화면을 아래로 밀지 않게).
// 결재·오류·완료 같은 알림이 오면 그 알림이 먼저이고, 직원이 로그인·결제 칸에서 기다리는 것만 알림보다 앞선다. 폰은 머리 줄 아래 띠(BrowserBand·DemoLiveBand) 그대로
import type { ReactNode } from 'react'
import { GlobeIcon, MicIcon, SparklesIcon, UsersIcon } from 'lucide-react'
import { browserAsk } from '@shared/browserTools'
import { t } from '@shared/i18n'
import { useOffice, useWorkMode } from '@/store'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useBrowserRow } from './browserPane/BrowserBand'
import { closeRoomBrowser, openBrowserPane } from './browserPane/browserStore'
import { demoTurnText } from './DemoLiveBand'
import { liveDemoOf } from './DemoStageHost'
import { LineShell } from './island/IslandView'
import { useIslandUi } from './island/islandUi'
import { useProviderNotice } from './ProviderBanner'
import { useAwayBand } from './away/awayBand'
import { useAdviceBand } from './adviceBand'

export interface IslandBand {
  node: ReactNode
  /** 직원이 대표를 기다리거나 자리 비운 동안의 보고 — 다른 알림보다 먼저 */
  isUrgent: boolean
}

const ICON = { className: 'size-[13px]', strokeWidth: 2.6 }

export function useIslandBand(): IslandBand | null {
  const browser = useBrowserBand()
  const demo = useDemoBand()
  const provider = useProviderBand()
  const away = useAwayBand('pc')
  const advice = useAdviceBand()
  return browser?.isUrgent ? browser : (away ?? demo ?? provider ?? browser ?? advice)
}

function useBrowserBand(): IslandBand | null {
  const shown = useBrowserRow()
  const openCard = useIslandUi((s) => s.open)
  const staff = useOffice((s) => s.staff)
  if (!window.officeBrowser || !shown) return null
  const { row, owner, text, state, canClose, canFinish } = shown
  const isRoom = owner.kind === 'room'
  const isUrgent = row.kind === 'secret' || row.kind === 'waiting'
  const actor = isRoom ? staff.find((s) => s.id === state?.turn) : owner.staff
  const finish = () => void window.officeBrowser?.give(row.id, browserAsk(actor?.approvals ?? [])?.id)
  const node = (
    <LineShell
      variant="pc"
      tone={isUrgent ? 'wait' : 'prog'}
      icon={isRoom ? <UsersIcon {...ICON} /> : <GlobeIcon {...ICON} />}
      title={isUrgent ? text : t(isRoom ? 'browserView.owner.room' : 'browserView.owner.staff')}
      sub={isUrgent ? undefined : text}
      onBody={openCard}
      second={canFinish ? { label: t('browserView.give'), run: finish } : canClose ? { label: t('browserView.room.close'), run: () => void closeRoomBrowser(row.id) } : undefined}
      act={t('browserView.open')}
      onAct={() => openBrowserPane(row.id)}
    />
  )
  return { node, isUrgent }
}

function useDemoBand(): IslandBand | null {
  const isWorkMode = useWorkMode()
  const live = useOffice((s) => liveDemoOf(s.meetings))
  const stageId = useOffice((s) => s.demoStageId)
  const setStageId = useOffice((s) => s.setDemoStageId)
  if (isWorkMode || !live?.demo || stageId) return null
  const go = () => setStageId(live.id)
  return { node: <LineShell variant="pc" tone="prog" icon={<MicIcon {...ICON} />} title={t('v3demo.band.live')} sub={demoTurnText(live.demo)} onBody={go} act={t('v3demo.band.go')} onAct={go} />, isUrgent: false }
}

function useProviderBand(): IslandBand | null {
  // 공급자 연결은 PC에서 (휴대폰에서 누르면 휴대폰 설정 화면으로 가 버린다)
  const { isShown, open, close } = useProviderNotice(!IS_REMOTE_SCREEN)
  if (!isShown) return null
  return { node: <LineShell variant="pc" tone="prog" icon={<SparklesIcon {...ICON} />} title={t('v3onb.banner.title')} sub={t('v3onb.banner.desc')} onBody={open} act={t('provider.banner.open')} onAct={open} onClose={close} />, isUrgent: false }
}
