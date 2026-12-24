// 처리 대기 · 보류 (시안 payroll.js #progress): 요금제 한도 때문에 미뤄 둔 일 목록 — 일마다 [바로 시작](그 일 하나만)
import { forwardRef, useState } from 'react'
import { HourglassIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import type { PlanHoldState } from '@shared/planHold'
import { StatusMark } from '@/components/status-mark'
import { Face, Pane, SectionHead, StatusBadge, hhmm } from '../today/parts'
import { resetText } from '../PlanUsageCard'

/** 맨 위 띠: '⏳ 한도 92% — 급하지 않은 일 n건을 대기 중' + [보류 n건 보기] */
export function HoldBanner({ hold, onShow }: { hold: PlanHoldState; onShow: () => void }) {
  const n = hold.items.length
  const percent = Math.round(hold.percent ?? 100)
  return (
    <div role="status" className="phone:text-base flex min-w-0 flex-wrap items-start gap-2.5 rounded-(--r-card) bg-(--wait-bg) px-4 py-3 text-sm leading-5 text-(--wait)">
      <div className="min-w-0 flex-1">
        <b className="block">
          <StatusMark kind="wait" className="mr-1" />
          {n > 0 ? t('v3pay.held.bannerTitle', { percent, n }) : t('planHold.title', { percent })}</b>
        <span className="text-foreground">
          {hold.resumeAt ? t('planHold.resume', { time: resetText(hold.resumeAt) }) : t('planHold.resumeUnknown')}
          {n > 0 && ` ${t('v3pay.held.bannerUrgent')}`}
        </span>
      </div>
      {n > 0 && (
        <Button variant="secondary" onClick={onShow}>
          {t('v3pay.held.show', { n })}
        </Button>
      )}
    </div>
  )
}

/** 보류 목록: 얼굴 · 일 이름 / ⏳ 보류 · 담당 · 13:40부터 대기 · [바로 시작] */
export const HeldList = forwardRef<HTMLElement, { hold: PlanHoldState }>(function HeldList({ hold }, ref) {
  const staff = useOffice((s) => s.staff)
  const [busy, setBusy] = useState<string | null>(null)
  if (hold.items.length === 0) return null

  const start = async (id: string, label: string) => {
    setBusy(id)
    try {
      await window.office.releasePlanHoldItem(id)
      showToast({ kind: 'ok', title: t('v3pay.held.started', { label }) })
    } catch {
      showToast({ kind: 'err', title: t('v3pay.held.failTitle'), desc: t('planHold.itemMissing') })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Pane ref={ref} className="scroll-mt-24">
      <SectionHead title={t('v3pay.held.title')} n={hold.items.length} note={hold.resumeAt ? t('v3pay.held.note', { time: resetText(hold.resumeAt) }) : t('planHold.resumeUnknown')} />
      <ul className="m-0 mt-2 list-none p-0">
        {hold.items.map((it) => {
          const who = staff.find((s) => s.id === it.staffId)
          return (
            <li key={`${it.kind}-${it.id}`} className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-2 border-t border-(--line) px-4 py-2.5">
              <Face staff={who} size={32} />
              <div className="min-w-0 flex-[1_1_160px]">
                <b className="phone:text-base block text-sm leading-5 [overflow-wrap:anywhere]">{it.label}</b>
                <span className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-1.5 text-xs leading-[18px]">
                  <StatusBadge tone="wait" icon={<HourglassIcon aria-hidden className="size-3" />}>
                    {t('v3pay.held.badge')}
                  </StatusBadge>
                  {[who?.name, it.heldAt > 0 && t('v3pay.held.since', { time: hhmm(it.heldAt) })].filter(Boolean).join(' · ')}
                </span>
              </div>
              <Button variant="secondary" disabled={busy === it.id} onClick={() => void start(it.id, it.label)}>
                {t('planHold.startNow')}
              </Button>
            </li>
          )
        })}
      </ul>
    </Pane>
  )
})
