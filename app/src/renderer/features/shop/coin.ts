// 게임 돈은 '코인' — ₩는 진짜 돈(AI 사용 비용)에만 쓴다 (dev-plan §3 shop ①, 시안 report/a/shop.js won())
import { fmtNumber, t } from '@shared/i18n'

/** '코인 1,240,000' */
export const coinText = (n: number) => t('v3shop.coin', { n: fmtNumber(Math.round(Math.abs(n))) })

/** 숫자만: '1,240,000' (음수는 −) */
export const coinNum = (n: number) => `${n < 0 ? '−' : ''}${fmtNumber(Math.round(Math.abs(n)))}`

/** 들어오고 나간 값: '+30,000' · '−18,000' */
export const coinSigned = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtNumber(Math.round(Math.abs(n)))}`
