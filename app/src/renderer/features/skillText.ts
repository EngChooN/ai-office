import { t } from '@shared/i18n'

const MINUTE = 60_000
/** 걸린 시간을 어림으로: 1분 안쪽 · n분 */
export const timeText = (ms: number) => (ms < MINUTE ? t('wk.pace.under') : t('wk.pace.time', { n: Math.round(ms / MINUTE) }))
