// 완전 자율 켜기 전 확인 창 문구 — 위험한 작업도 모두 승인된다는 점을 한 번 알린다 (D7, 12-09 · 12-11 단순화)
// 창은 settingsKit askConfirm을 그대로 쓴다 (AutoApprove.tsx)

import { t } from './i18n/index.ts'

export interface PlanConfirmText {
  title: string
  confirmLabel: string
  desc: string
  /** 알아서 하는 일 */
  does: string[]
  /** 하지 않는 일 */
  doesnt: string[]
}

/** 켜기 확인 창 문구 */
export function fullConfirmText(): PlanConfirmText {
  return {
    title: t('dialog.autoFullAsk'),
    confirmLabel: t('uxd.auto.confirm.fullLabel'),
    desc: t('uxd.auto.confirm.fullDesc'),
    does: [t('uxd.auto.confirm.fullDoes1'), t('uxd.auto.confirm.fullDoes2')],
    doesnt: [t('uxd.auto.confirm.fullDoesnt')],
  }
}
