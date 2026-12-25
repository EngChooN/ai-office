// 메시지 속 링크의 종류를 가른다 — 화면(renderer/components/markdown)과 앱 뒤쪽(main/messageLinks)이 같은 규칙을 쓴다.
// 직원·외부가 쓴 글이므로 여기서는 종류만 가르고, 파일을 실제로 열어도 되는지는 앱 뒤쪽이 다시 검사한다 (main/messageFile)
// 경우 목록과 기대 동작: docs/plans/message-links/cases.md (시험: scripts/messageLink.test.mts)
import { externalUrl } from './externalLink.ts'
import { VIEW_LINK } from './openTargets.ts'

export type MessageLink =
  /** 앱 화면 이동 (#view=키) */
  | { kind: 'view'; key: string }
  /** 웹 주소 — 기본 브라우저 */
  | { kind: 'web' }
  /** 그 PC에서만 열리는 주소 (localhost 등) */
  | { kind: 'local'; url: string }
  | { kind: 'mail'; address: string }
  /** 파일·폴더 경로 (절대·상대) */
  | { kind: 'file'; path: string }
  /** 앱에서 열지 않는 주소 */
  | { kind: 'blocked'; address: string }
  /** 갈 곳이 없는 링크 (빈 주소·글 안 #제목) — 글자로만 보인다 */
  | { kind: 'none' }

/** 앱 뒤쪽이 연 결과. 화면은 opened가 아니면 이유를 알린다 */
export type LinkResult = 'opened' | 'gone' | 'outside' | 'many' | 'otherPc' | 'noMailApp' | 'blocked' | 'failed'

/** 메시지 링크를 여는 통로 (window.officeLinks — PC 앱 창에만 있다. 휴대폰·원격 호출 목록에는 넣지 않는다) */
export interface OfficeLinksApi {
  open(href: string): Promise<LinkResult>
  /** 바탕화면 비서 글에서 누른 화면 링크 (다른 PC 창만). 화면이 듣기 전에 온 것은 두었다가 준다 */
  onView?(cb: (key: string) => void): () => void
}

const BLOCKED = '#blocked='
const WINDOWS_PATH = /^[a-z]:(?:[\\/]|%5c)/i
/** 폴더 없이 줄 번호만 붙은 이름(a.ts:12) — 'a.ts:'를 주소 종류로 잘못 읽지 않게 */
const NAME_WITH_LINE = /^[^:/?#\\]*\.[a-z0-9]+:\d+(?::\d+)?$/i
const SCHEME = /^[a-z][a-z0-9+.-]*:/i

/** 주소의 % 꼴을 되돌린다. 잘못된 꼴이면 그대로 둔다 */
export function decodeAddress(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/** 네트워크 공유 경로(\\서버\… · //서버/…) — 찾아보기만 해도 다른 컴퓨터에 접속하므로 조회 전에 거절한다 */
export const isNetworkPath = (p: string) => /^[\\/]{2}/.test(p)

/**
 * 마크다운 주소 거르기: 기본 거르기(safe)가 비워 버리는 주소 가운데 윈도우 경로·줄 번호 붙은 이름은 살리고,
 * 나머지(file:·javascript: 등)는 누르면 이유를 알려 줄 수 있게 표시만 남긴다 — 원래 주소가 href로 나가는 일은 없다
 */
export function linkHref(url: string, safe: (url: string) => string): string {
  if (WINDOWS_PATH.test(url) || NAME_WITH_LINE.test(url)) return url
  const kept = safe(url)
  return kept || !url ? kept : BLOCKED + encodeURIComponent(url)
}

function isLocalHost(url: string): boolean {
  const host = new URL(url).hostname.toLowerCase()
  return host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || host === '0.0.0.0' || /^127\.\d+\.\d+\.\d+$/.test(host)
}

export function messageLink(href: string | undefined): MessageLink {
  const raw = (href ?? '').trim()
  if (raw.startsWith(VIEW_LINK)) return { kind: 'view', key: raw.slice(VIEW_LINK.length) }
  if (raw.startsWith(BLOCKED)) return { kind: 'blocked', address: decodeAddress(raw.slice(BLOCKED.length)) }
  if (!raw || raw.startsWith('#')) return { kind: 'none' }
  const address = decodeAddress(raw)
  if (isNetworkPath(raw) || isNetworkPath(address)) return { kind: 'blocked', address }
  if (WINDOWS_PATH.test(raw) || NAME_WITH_LINE.test(raw)) return { kind: 'file', path: address }
  const web = externalUrl(raw)
  if (web) return isLocalHost(web) ? { kind: 'local', url: web } : { kind: 'web' }
  if (/^mailto:/i.test(raw)) {
    // 받는 사람만 쓴다 — 제목·본문·첨부를 미리 채우는 값은 넘기지 않는다
    const to = decodeAddress(raw.slice('mailto:'.length).split('?')[0])
    return /^[^\s@,;:<>"]+@[^\s@,;:<>"/?#&]+$/.test(to) ? { kind: 'mail', address: to } : { kind: 'blocked', address }
  }
  if (SCHEME.test(raw)) return { kind: 'blocked', address }
  return { kind: 'file', path: address }
}

// ── 글 다듬기 (마크다운 나무) ──

interface Node {
  type: string
  value?: string
  url?: string
  children?: Node[]
  position?: { start: { offset?: number }; end: { offset?: number } }
}

const PARTICLES = ['에서는', '에서도', '에서', '에는', '에도', '에게', '에', '으로는', '으로도', '으로', '로는', '로도', '로', '은', '는', '이랑', '이나', '이고', '이며', '이에요', '이', '가', '을', '를', '의', '와', '과', '랑', '도', '만', '부터', '까지는', '까지', '처럼', '보다', '입니다', '예요']
const TAIL = new RegExp(`^(.*[A-Za-z0-9)])(${PARTICLES.join('|')})$`)

/** 괄호 없이 쓴 주소 뒤에 붙은 조사를 뗀다: [주소, 뗀 글자]. /한글로 끝나는 진짜 주소는 그대로 */
export function splitParticle(text: string): [string, string] {
  const m = TAIL.exec(text)
  if (!m) return [text, '']
  let url = m[1]
  // (주소)에서 처럼 문장의 닫는 괄호까지 딸려 왔으면 함께 뗀다
  while (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1)
  return [url, text.slice(url.length)]
}

/** 괄호 없이 그대로 쓴 주소인지 — [이름](주소)·<주소>는 글자 수가 원문보다 짧다 */
function isBareUrl(node: Node, text: string): boolean {
  if (node.url !== text && node.url !== `http://${text}`) return false
  const { start, end } = node.position ?? { start: {}, end: {} }
  return start.offset === undefined || end.offset === undefined || end.offset - start.offset === text.length
}

/** 빈칸이 있어 링크가 되지 못한 [이름](/경로)·[이름](~/경로)·[이름](C:\경로). 괄호 한 겹까지 경로로 본다 */
const SPACED = /\[([^[\]\n]+)\]\(((?:\/(?!\/)|~\/|[A-Za-z]:[\\/])(?:[^()\n]|\([^()\n]*\))*)\)/g

function spacedLinks(text: string): Node[] | null {
  const out: Node[] = []
  let last = 0
  for (const m of text.matchAll(SPACED)) {
    if (m.index > last) out.push({ type: 'text', value: text.slice(last, m.index) })
    out.push({ type: 'link', url: m[2].trim(), children: [{ type: 'text', value: m[1] }] })
    last = m.index + m[0].length
  }
  if (!out.length) return null
  if (last < text.length) out.push({ type: 'text', value: text.slice(last) })
  return out
}

function tidy(node: Node) {
  if (!node.children) return
  node.children = node.children.flatMap((child): Node[] => {
    if (child.type === 'text') return spacedLinks(child.value ?? '') ?? [child]
    if (child.type === 'link') {
      const only = child.children?.length === 1 ? child.children[0] : undefined
      if (only?.type !== 'text' || !only.value || !isBareUrl(child, only.value)) return [child]
      const [url, tail] = splitParticle(only.value)
      if (!tail) return [child]
      return [{ ...child, url: child.url!.slice(0, child.url!.length - tail.length), children: [{ ...only, value: url }] }, { type: 'text', value: tail }]
    }
    // 이미 링크인 것 안에는 링크를 만들지 않는다
    if (child.type !== 'linkReference') tidy(child)
    return [child]
  })
}

/** remark 플러그인 (remark-gfm 뒤에): 주소 뒤 조사 떼기 + 빈칸 있는 경로 링크 살리기. 코드 칸은 건드리지 않는다 */
export const remarkMessageLinks = () => (tree: unknown) => tidy(tree as Node)
