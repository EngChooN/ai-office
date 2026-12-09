// 자동결재 켜기 전 확인 창 문구 (D7, 12-09) — 시간 버튼(N시간·오늘 HH:MM까지·매일 시간대)과 '완전 자율' 켜기가 같은 틀:
// 제목(질문) + 확인 버튼 + 알아서 하는 일 2줄 + 하지 않는 일 1줄. 창은 settingsKit askConfirm을 그대로 쓴다 (AutoApprove.tsx)
// autoApprove.scope·scopeDetail은 시험이 원문을 요구해서 여기선 쓰지 않고 uxd.auto.* 키를 쓴다

import { AUTO_TODAY_UNTIL, type AutoApprovePlan } from './autoApprove.ts'
import { t } from './i18n/index.ts'

/** 확인할 계획: 끄기를 뺀 기간 계획 · 또는 '완전 자율' 켜기 */
export type ConfirmPlan = (AutoApprovePlan & { mode: 'hours' | 'today' | 'daily' }) | { mode: 'full' }

export interface PlanConfirmText {
  title: string
  confirmLabel: string
  desc: string
  /** 알아서 하는 일 */
  does: string[]
  /** 하지 않는 일 */
  doesnt: string[]
}

/** 확인 창 문구 — isFull: 지금 '완전 자율' 단계면 기간을 골라도 완전 자율 예시를 보여 준다 */
export function planConfirmText(plan: ConfirmPlan, isFull = false): PlanConfirmText {
  const full = isFull || plan.mode === 'full'
  const body = full
    ? { does: [t('uxd.auto.confirm.fullDoes1'), t('uxd.auto.confirm.fullDoes2')], doesnt: [t('uxd.auto.confirm.fullDoesnt')] }
    : { does: [t('uxd.auto.confirm.does1'), t('uxd.auto.confirm.does2')], doesnt: [t('uxd.auto.confirm.doesnt')] }
  if (plan.mode === 'full') return { title: t('dialog.autoFullAsk'), confirmLabel: t('uxd.auto.confirm.fullLabel'), desc: t('uxd.auto.confirm.fullDesc'), ...body }
  const desc = t('uxd.auto.confirm.desc')
  if (plan.mode === 'hours') {
    const n = plan.hours ?? 1
    return { title: t('uxd.auto.confirm.hoursTitle', { n }), confirmLabel: t('uxd.auto.confirm.hoursLabel', { n }), desc, ...body }
  }
  if (plan.mode === 'today') {
    const time = plan.until ?? AUTO_TODAY_UNTIL
    return { title: t('uxd.auto.confirm.todayTitle', { time }), confirmLabel: t('uxd.auto.confirm.todayLabel', { time }), desc, ...body }
  }
  return { title: t('uxd.auto.confirm.dailyTitle', { start: plan.start ?? '', end: plan.end ?? '' }), confirmLabel: t('uxd.auto.confirm.dailyLabel'), desc, ...body }
}
