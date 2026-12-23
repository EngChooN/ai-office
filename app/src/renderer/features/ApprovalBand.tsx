import { BandMotion } from '@/components/band-motion'
import { Button } from '@/components/ui/button'
import type { Approval } from '@shared/types'
import { approvalHeadline } from '@shared/approvalEffect'
import { t } from '@shared/i18n'
import { StateBadge } from './staffPanel/parts'

/**
 * 직원 패널 대화 탭 위 띠 (시안 staff-panel long .staff-panel-strip): "결재 n · 결재 n건이 기다려요 · 첫 건 · [결재 보기]".
 * 바로 [승인]은 두지 않는다 — 결재는 결재 탭에서 내용을 보고 처리한다 (design D12)
 */
export function ApprovalBand({ approvals, onView }: { approvals: readonly Approval[]; onView: () => void }) {
  // 결재가 생기면 위에서 펼쳐지고, 다 처리하면 접히며 사라진다 (29절)
  return <BandMotion>{approvals[0] && <ApprovalBandBody approvals={approvals} onView={onView} />}</BandMotion>
}

function ApprovalBandBody({ approvals, onView }: { approvals: readonly Approval[]; onView: () => void }) {
  const first = approvals[0]
  if (!first) return null
  const n = approvals.length
  const head = first.questions ? (first.questions[0]?.question ?? '') : approvalHeadline(first)
  return (
    <div data-band className="bg-(--wait-bg) flex shrink-0 flex-wrap items-center gap-2 px-4 py-2.5 text-[13px] leading-5 text-(--wait) phone:text-base phone:leading-6">
      <StateBadge tone="wait">{t('v2staff.band.badge', { n })}</StateBadge>
      <span className="min-w-[140px] flex-1 truncate">
        {t('v2staff.band.text', { n })}
        {head && ` · ${head}`}
      </span>
      <Button size="sm" variant="outline" className="shrink-0" onClick={onView}>
        {t('v2staff.band.view')}
      </Button>
    </div>
  )
}
