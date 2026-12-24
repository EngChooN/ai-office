import { SECRET_FIELD } from '../../shared/browserTools.ts'

// 페이지에서 지금 커서가 있는 칸을 읽는 글: 휴대폰 키보드를 띄울지(TYPING)와, 직원이 보면 안 되는 칸을 쓰는 중인지(GUARD)

/** 겹친 틀·그림자 안까지 따라간다 */
const WALK = `let a = document.activeElement
  for (;;) { const inner = a?.shadowRoot?.activeElement ?? (a?.tagName === 'IFRAME' ? a.contentDocument?.activeElement : null); if (!inner) break; a = inner }
  if (!a) return null`

/** 글 받는 칸에 커서가 있는지. 남의 틀 안은 볼 수 없어 받을 수 있다고 본다 */
export const TYPING_SCRIPT = `(() => { ${WALK}
  if (a.tagName === 'INPUT') return a.type === 'password' ? 'password' : /^(button|checkbox|color|file|image|radio|range|reset|submit)$/.test(a.type) || a.readOnly ? null : 'text'
  return a.tagName === 'IFRAME' || a.isContentEditable || (a.tagName === 'TEXTAREA' && !a.readOnly) ? 'text' : null })()`

/**
 * filled: 로그인·결제 칸에 내용이 있다(안을 볼 수 없는 남의 결제 틀 포함) · empty: 로그인·결제 칸이지만 비어 있다
 * hidden: 안을 볼 수 없는 그 밖의 틀 · null: 지킬 칸이 아니다
 */
export type Guard = 'filled' | 'empty' | 'hidden' | null

const PAY_FRAME = /stripe|paypal|braintree|adyen|checkout|klarna|squareup|worldpay|cybersource|toss|inicis|nicepay|kcp|payco|kakaopay|naverpay|\bpay\b|log-?in|sign-?in|oauth|accounts?\./i
const SECRET_AUTOCOMPLETE = /(^|\s)(cc-\S+|one-time-code|(current|new)-password)(\s|$)/i

export const GUARD_SCRIPT = `(() => { ${WALK}
  const secret = ${SECRET_FIELD}
  if (a.tagName === 'IFRAME') {
    if (a.contentDocument) return null
    const about = [a.src, a.title, a.name, a.id].join(' ')
    return ${PAY_FRAME}.test(about) || secret.test(about) || /payment/.test(a.allow) ? 'filled' : 'hidden'
  }
  if (a.localName.includes('-') && !a.shadowRoot) return 'hidden'
  if (!/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) || /^(button|checkbox|color|file|image|radio|range|reset|submit)$/.test(a.type)) return null
  const label = [a.name, a.id, a.placeholder, a.getAttribute('aria-label'), ...[...(a.labels ?? [])].map((l) => l.textContent)].join(' ')
  if (a.type !== 'password' && !${SECRET_AUTOCOMPLETE}.test(a.getAttribute('autocomplete') ?? '') && (a.tagName === 'TEXTAREA' || !secret.test(label))) return null
  return (a.tagName === 'SELECT' ? a.selectedIndex > 0 : a.value) ? 'filled' : 'empty' })()`

export const readGuard = (v: unknown): Guard => (v === 'filled' || v === 'empty' || v === 'hidden' ? v : null)
