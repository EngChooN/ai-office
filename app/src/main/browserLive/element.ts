import type { BrowserElement } from '../../shared/browserView.ts'

// 요소 지정: 가리킨 자리의 요소를 페이지 안에서 찾는다. 읽기만 하고 누르지 않는다.
// 칸에 적힌 글(비밀번호·입력칸·글쓰기 칸)은 담지 않는다 — 대화 입력으로 가기 때문이다

/** 담는 글의 최대 길이 */
const TEXT_MAX = 160

/** 겹친 틀(같은 사이트)·그림자 안까지 들어간다. 남의 틀은 안을 볼 수 없어 틀 자체를 고른다 */
const FIND = String.raw`(x, y, max) => {
  let root = document, dx = 0, dy = 0, el = null
  const outer = []
  for (;;) {
    const hit = root.elementFromPoint(x - dx, y - dy)
    if (!hit || hit === el) break
    el = hit
    if (el.shadowRoot) { root = el.shadowRoot; continue }
    let inner = null
    try { inner = /^I?FRAME$/.test(el.tagName) ? el.contentDocument : null } catch {}
    if (!inner) break
    const r = el.getBoundingClientRect()
    outer.push(el)
    dx += r.left + el.clientLeft
    dy += r.top + el.clientTop
    root = inner
  }
  if (!el) return null
  const tagOf = (e) => e.localName.toLowerCase()
  const classes = (e) => [...e.classList].slice(0, 2)
  const only = (e, s) => { try { return e.getRootNode().querySelectorAll(s).length === 1 } catch { return false } }
  const path = (e) => {
    const steps = []
    for (let at = e; at && steps.length < 6; at = at.parentElement) {
      if (at.id && only(at, '#' + CSS.escape(at.id))) { steps.unshift('#' + CSS.escape(at.id)); break }
      let step = tagOf(at) + classes(at).map((c) => '.' + CSS.escape(c)).join('')
      const same = at.parentElement ? [...at.parentElement.children].filter((c) => c.localName === at.localName) : []
      if (same.length > 1) step += ':nth-of-type(' + (same.indexOf(at) + 1) + ')'
      steps.unshift(step)
      if (only(e, steps.join(' > '))) break
    }
    return steps.join(' > ')
  }
  const isField = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable
  const isButton = el.tagName === 'INPUT' && /^(button|submit|reset)$/.test(el.type)
  const named = () => el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('alt') || el.getAttribute('title') || ''
  let text = isButton ? el.value : ''
  if (!isField(el)) {
    const walker = el.ownerDocument.createTreeWalker(el, 5, (n) => n.nodeType === 3 ? 1 : isField(n) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(n.tagName) || n.checkVisibility?.() === false ? 2 : 3)
    while (text.length < max * 2 && walker.nextNode()) text += ' ' + walker.currentNode.data.slice(0, max * 2)
  }
  const r = el.getBoundingClientRect()
  return {
    left: r.left + dx, top: r.top + dy, width: r.width, height: r.height,
    name: tagOf(el) + (el.id ? '#' + el.id : '') + classes(el).map((c) => '.' + c).join(''),
    selector: [...outer, el].map(path).join(' >>> '),
    text: text.trim() ? text : named(),
  }
}`

export const elementScript = (x: number, y: number) => `(${FIND})(${x}, ${y}, ${TEXT_MAX})`

const cut = (v: unknown, max: number) => {
  const text = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''
  return text.length > max ? `${text.slice(0, max)}…` : text
}

/** 페이지가 준 값이라 모양을 확인하고 옮긴다. 테두리 자리는 그림 안 비율(0~1)로, 화면 밖은 잘라 낸다 */
export function readElement(v: unknown, frame: { width: number; height: number }): BrowserElement | null {
  if (typeof v !== 'object' || v === null) return null
  const { left, top, width, height, name, selector, text } = v as Record<string, unknown>
  if (![left, top, width, height].every((n) => typeof n === 'number' && Number.isFinite(n)) || !frame.width || !frame.height) return null
  const [l, t, w, h] = [left, top, width, height] as number[]
  const inside = (n: number) => Math.min(1, Math.max(0, n))
  const x = inside(l / frame.width)
  const y = inside(t / frame.height)
  return {
    box: { x, y, width: inside((l + w) / frame.width) - x, height: inside((t + h) / frame.height) - y },
    size: { width: Math.round(w), height: Math.round(h) },
    name: cut(name, 80),
    selector: cut(selector, 300),
    text: cut(text, TEXT_MAX),
  }
}
