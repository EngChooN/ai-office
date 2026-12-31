import type { AwayReport as Report } from '@shared/awayReport'
import { t } from '@shared/i18n'

/** 한 줄 요약: 있는 것만 */
export const awayLine = ({ done, stuck, decide }: Report) =>
  [done.length && t('away.done', { n: done.length }), stuck.length && t('away.stuck', { n: stuck.length }), decide.length && t('away.decide', { n: decide.length })].filter(Boolean).join(' · ')
