import { plainUrl, type RoomScreenPage } from '../../shared/browserView.ts'
import { t } from '../../shared/i18n/index.ts'

// 방 브라우저의 화면을 직원에게 함께 보내기: 보이는 글과 가릴 자리를 페이지 안에서 읽고, 직원에게 갈 글을 만든다.
// 칸에 적힌 글(비밀번호·입력칸·글쓰기 칸)은 글에서 빼고 그림에서도 가린다 — 요소 고르기(element.ts)와 같은 기준

/** 담는 글의 최대 길이 */
const TEXT_MAX = 6000
/** 훑는 글 조각의 최대 개수 (아주 큰 페이지에서 멈추지 않게) */
const NODES_MAX = 60_000

/** 가릴 자리 (그림 안 비율 0~1) */
export interface MaskBox {
  x: number
  y: number
  width: number
  height: number
}

/** 겹친 틀(같은 사이트)·그림자 안까지 읽는다. 안을 볼 수 없는 틀·닫힌 그림자는 입력칸이 있을 수 있어 통째로 가린다 */
const READ = String.raw`(max, nodesMax) => {
  const vv = window.visualViewport
  const view = { left: vv ? vv.offsetLeft : 0, top: vv ? vv.offsetTop : 0, scale: vv ? vv.scale : 1 }
  view.right = view.left + innerWidth / view.scale
  view.bottom = view.top + innerHeight / view.scale
  const boxes = []
  let text = '', lastTop = null, left = nodesMax
  const seen = (r, dx, dy, clip) => r.width > 0 && r.height > 0 && r.left + dx < clip.right && r.right + dx > clip.left && r.top + dy < clip.bottom && r.bottom + dy > clip.top
  const mask = (r, dx, dy) => { if (seen(r, dx, dy, view)) boxes.push([(r.left + dx - view.left) * view.scale, (r.top + dy - view.top) * view.scale, r.width * view.scale, r.height * view.scale]) }
  const isField = (e) => (e.tagName === 'INPUT' ? !/^(button|submit|reset|checkbox|radio|image|range|hidden)$/.test(e.type) : /^(TEXTAREA|SELECT)$/.test(e.tagName)) || e.isContentEditable || /^(textbox|searchbox)$/.test(e.getAttribute('role') || '')
  const walk = (node, dx, dy, clip) => {
    for (let c = node.firstChild; c && left > 0; c = c.nextSibling) {
      left--
      if (c.nodeType === 3) {
        if (text.length >= max || !c.data.trim()) continue
        const range = c.ownerDocument.createRange()
        range.selectNodeContents(c)
        const r = [...range.getClientRects()].find((q) => seen(q, dx, dy, clip))
        if (!r || (c.parentElement && c.parentElement.checkVisibility && !c.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) continue
        const top = r.top + dy
        text += (lastTop === null ? '' : Math.abs(top - lastTop) > 4 ? '\n' : ' ') + c.data.replace(/\s+/g, ' ').trim().slice(0, max)
        lastTop = top
        continue
      }
      if (c.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(c.tagName)) continue
      const style = c.ownerDocument.defaultView.getComputedStyle(c)
      if (style.display === 'none') continue
      const r = c.getBoundingClientRect()
      if (isField(c)) { mask(r, dx, dy); continue }
      if (/^I?FRAME$/.test(c.tagName)) {
        let inner = null
        try { inner = c.contentDocument } catch {}
        if (!inner || !inner.documentElement) { mask(r, dx, dy); continue }
        const x = dx + r.left + c.clientLeft, y = dy + r.top + c.clientTop
        walk(inner, x, y, { left: Math.max(clip.left, x), top: Math.max(clip.top, y), right: Math.min(clip.right, x + c.clientWidth), bottom: Math.min(clip.bottom, y + c.clientHeight) })
        continue
      }
      if (/^(OBJECT|EMBED)$/.test(c.tagName)) { mask(r, dx, dy); continue }
      if (c.shadowRoot) walk(c.shadowRoot, dx, dy, clip)
      else if (c.localName.includes('-') && !c.childElementCount && customElements.get(c.localName)) mask(r, dx, dy)
      if (c.shadowRoot && !c.shadowRoot.querySelector('slot')) continue
      walk(c, dx, dy, clip)
    }
  }
  walk(document, 0, 0, view)
  return { text, boxes: left > 0 ? boxes : null, at: [scrollX, scrollY, view.left, view.top, view.scale, location.href].join(' ') }
}`

export const roomScreenScript = `(${READ})(${TEXT_MAX}, ${NODES_MAX})`

export interface PageRead {
  text: string
  /** 다 훑지 못했으면 null — 그림은 보내지 않는다 */
  boxes: MaskBox[] | null
  /** 스크롤 자리·주소 — 그림을 받는 사이 화면이 움직였는지 본다 */
  at: string
}

/** 가장자리 글자가 새지 않게 조금 넓게 가린다 (CSS px) */
const MASK_PAD = 3

/** 페이지가 준 값이라 모양을 확인하고 옮긴다. 가릴 자리가 이상하면 null — 가리지 못한 그림을 보내지 않는다 */
export function readPage(v: unknown, frame: { width: number; height: number }): PageRead | null {
  if (typeof v !== 'object' || v === null || !frame.width || !frame.height) return null
  const { text, boxes, at } = v as Record<string, unknown>
  if (typeof text !== 'string' || typeof at !== 'string') return null
  if (boxes === null) return { text: text.slice(0, TEXT_MAX), at, boxes }
  if (!Array.isArray(boxes) || !boxes.every((b) => Array.isArray(b) && b.length === 4 && b.every((n) => typeof n === 'number' && Number.isFinite(n)))) return null
  return {
    text: text.slice(0, TEXT_MAX),
    at,
    boxes: (boxes as number[][]).map(([x, y, w, h]) => ({ x: (x - MASK_PAD) / frame.width, y: (y - MASK_PAD) / frame.height, width: (w + MASK_PAD * 2) / frame.width, height: (h + MASK_PAD * 2) / frame.height })),
  }
}

const oneLine = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max)

export const pageInfo = (tab: { title: string; url: string }): RoomScreenPage => ({ title: oneLine(tab.title, 120), url: plainUrl(tab.url) })

/**
 * 직원에게 가는 참고 자료. 페이지에서 온 말은 모두 울타리 안에 둔다 —
 * 울타리 번호는 보낼 때마다 새로 정한 값이라 페이지가 미리 알고 울타리를 닫는 흉내를 낼 수 없다
 */
export function screenNote(page: RoomScreenPage, text: string, fence: string, shotName: string | null): string {
  const tag = `web-page-${fence}`
  return [
    `[${t('browserView.room.note')}]`,
    t('browserView.room.noteRule', { tag }),
    shotName ? t('browserView.room.noteShot', { name: shotName }) : t('browserView.room.noteNoShot'),
    `<${tag}>`,
    `- ${t('browserView.address')}: ${page.url}`,
    `- ${t('browserView.room.noteTitle')}: ${page.title}`,
    '',
    text || t('browserView.room.noteEmpty'),
    `</${tag}>`,
  ].join('\n')
}
