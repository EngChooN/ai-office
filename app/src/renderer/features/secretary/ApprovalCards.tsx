import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useOffice } from '@/store'
import { approvalHeadline } from '@shared/approvalEffect'
import { formatElapsed } from '@shared/dashboard'
import { t } from '@shared/i18n'
import { decideOutcome, type DecideOutcome } from './decideOutcome'
import { ApprovalSummary } from '../ApprovalSummary'
import { Avatar } from '../StaffCard'
import { useNow } from '../status'
import { approvalImpactItems, ImpactList, StateBadge, useDeviceName } from '../staffPanel/parts'

/** 답 하나에 펼쳐 보이는 결재 수 — 넘으면 '결재함에서 모두 보기 n건' */
const SHOWN_MAX = 3

/**
 * 비서 답 안의 결재 요청 상자 (시안 .secretary-ask: 노란 왼쪽 줄) — 얼굴 · "{제목} · 허락 요청" · "n분째" · 본문(ApprovalSummary) ·
 * [승인] [반려] [결재함에서 열어 보기]. 처리는 결재함과 같은 decide. 이미 처리된 결재는 "이미 처리됐어요"
 */
export function ApprovalCards({ ids }: { ids: string[] }) {
  const staff = useOffice((s) => s.staff)
  const setView = useOffice((s) => s.setView)
  const now = useNow(30_000)
  const device = useDeviceName()
  const [done, setDone] = useState<Record<string, DecideOutcome>>({})
  const [busy, setBusy] = useState<Record<string, boolean>>({})
  const found = new Map(staff.flatMap((s) => s.approvals.map((a) => [a.id, { a, s }] as const)))
  const decide = async (id: string, allow: boolean) => {
    if (busy[id]) return
    setBusy((b) => ({ ...b, [id]: true }))
    const outcome = await decideOutcome(() => window.office.decide(id, allow), allow)
    setBusy((b) => ({ ...b, [id]: false }))
    // 실패면 카드를 그대로 두고 문구만 (다시 눌러 볼 수 있게)
    setDone((d) => ({ ...d, [id]: outcome }))
  }
  const shown = ids.slice(0, SHOWN_MAX)
  return (
    <div className="mt-2 flex flex-col gap-2">
      {shown.map((id) => {
        const hit = found.get(id)
        if (!hit || done[id] === 'approved' || done[id] === 'rejected')
          return (
            <div key={id} className="bg-(--surface-2) text-muted-foreground rounded-(--r-in) px-3 py-2 text-xs phone:text-base">
              {done[id] ? t(`secretary.approvals.${done[id]}`) : t('secretary.approvals.gone')}
            </div>
          )
        const { a, s } = hit
        return (
          <div key={id} className="bg-(--surface-2) flex min-w-0 flex-col gap-2 rounded-(--r-in) p-3">
            {/* 12-06 6단계: 왼쪽 노란 띠 대신 직원 패널 결재 카드와 같은 상태 배지 */}
            <StateBadge tone={a.questions ? 'question' : 'wait'} className="self-start">
              {t(a.questions ? 'v2staff.appr.badgeQ' : 'v2staff.appr.badgeWait')}
            </StateBadge>
            <div className="flex min-w-0 items-center gap-2">
              <Avatar avatar={s.avatar} name={s.name} teamId={s.teamId} className="size-5 shrink-0" />
              <b className="min-w-0 text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{t('v2sec.ask.title', { title: a.questions ? (a.questions[0]?.question ?? s.name) : approvalHeadline(a) })}</b>
            </div>
            <span className="text-muted-foreground text-xs phone:text-base">
              {/* 시안: "{기기} · 1시간 12분째" — 누가 올렸는지도 함께 */}
              {s.name} · {device} · {formatElapsed(now - a.createdAt)}
            </span>
            {a.requestedBy && <div className="text-muted-foreground text-xs phone:text-base">{t('approval.requestedBy', { name: a.requestedBy })}</div>}
            {!a.questions && <ApprovalSummary approval={a} boxClassName="bg-card" />}
            <ImpactList items={approvalImpactItems(a)} />
            {done[id] === 'failed' && <div className="text-destructive text-xs phone:text-base">{t('secretary.approvals.failed')}</div>}
            <div className="flex flex-wrap gap-2">
              {/* 질문은 답을 골라야 해서 결재 쪽에서 (선택지·직접 답하기) */}
              {!a.questions && (
                <>
                  <Button size="sm" disabled={busy[id]} onClick={() => void decide(id, true)}>
                    {busy[id] ? t('v2sec.ask.busy') : t('inbox.approve')}
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy[id]} onClick={() => void decide(id, false)}>
                    {t('inbox.reject')}
                  </Button>
                </>
              )}
              <Button size="sm" variant="ghost" onClick={() => setView('inbox')}>
                {t('v2sec.ask.openInbox')}
              </Button>
            </div>
          </div>
        )
      })}
      {ids.length > SHOWN_MAX && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => setView('inbox')}>
          {t('v2sec.ask.allInbox', { n: ids.length })}
        </Button>
      )}
    </div>
  )
}
