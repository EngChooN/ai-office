// 모델 이름·계열·세대 나누기 규칙 — 화면과 앱 뒤쪽이 같이 쓴다 (기획서 docs/design-refresh/latest-models/plan.md §2~3).
// 저장값·부품에 보내는 값은 항상 id 그대로이고, 여기서 만드는 이름은 보여 주기용이다.

/** 클로드 별칭이 지금 이어진 버전 (claude-agent-sdk 0.3.354 기준, 2026-12-22 확인 — fable·opus·sonnet은 main/ai/claude.ts가 이 버전으로 고정해 부른다 — 도구 버전을 올리면 같이 본다). 실제 연결 이름을 받으면 claudeModelLabel이 그쪽을 먼저 쓴다 */
export const CLAUDE_VERSION: Record<string, string> = { fable: '5.2', opus: '5.6', sonnet: '5.6', haiku: '5.5' }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** 클로드 화면 이름: opus → Opus 5.6. 버전을 모르는 값(default 등)은 받은 그대로 */
export function claudeModelName(id: string): string {
  const v = CLAUDE_VERSION[id]
  return v ? `${cap(id)} ${v}` : id
}

/** 클로드가 알려 준 이름을 믿는 별칭 — default는 영어 문구('Default (recommended)')로 오고, fable·opus·sonnet은 앱이 버전까지 고정해 불러서(main/ai/claude.ts) 뺀다 */
const RESOLVED_ALIASES = new Set(['haiku'])

/** 클로드가 알려 준 이름(ProviderStatus.modelInfos)이 '이름 + 숫자' 모양이면 그것을, 아니면 앱에 적어 둔 이름을 쓴다 */
export function claudeModelLabel(id: string, infos?: readonly { id: string; displayName: string }[]): string {
  const given = RESOLVED_ALIASES.has(id) ? infos?.find((m) => m.id === id)?.displayName.trim() : undefined
  return given && new RegExp(`^${id} \\d+(\\.\\d+)*$`, 'i').test(given) ? given : claudeModelName(id)
}

const CODEX_ID = /^gpt-(\d+(?:\.\d+)?)-([a-z]+)$/

/** 코덱스 화면 이름: gpt-6.3-astra → GPT-6.3 Astra. 모양이 다른 id는 받은 그대로 */
export function codexModelName(id: string): string {
  const m = CODEX_ID.exec(id)
  return m ? `GPT-${m[1]} ${cap(m[2])}` : id
}

/** 엔진을 모르는 자리(비서 카드 내용 등)의 화면 이름 — 모르는 값은 받은 그대로 */
export const modelDisplayName = (id: string): string => codexModelName(claudeModelName(id))

export type CodexFamily = 'astra' | 'sol' | 'terra' | 'luna'
const FAMILY_ORDER: CodexFamily[] = ['astra', 'sol', 'terra', 'luna']

/** 계열: Astra·Sol·Terra·Luna, 모르는 계열은 null */
export function codexFamily(id: string): CodexFamily | null {
  const f = CODEX_ID.exec(id)?.[2]
  return f && (FAMILY_ORDER as string[]).includes(f) ? (f as CodexFamily) : null
}

/** 버전 숫자 비교용 배열: '6.3' → [6, 3] (id가 규칙 밖이면 null) */
function versionOf(id: string): number[] | null {
  const v = CODEX_ID.exec(id)?.[1]
  return v ? v.split('.').map(Number) : null
}
function cmpVersion(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0)
  return 0
}

/**
 * 지금 세대 / 이전 세대: 계열마다 버전이 가장 큰 모델이 '지금 세대', 나머지는 '이전 세대'.
 * 모르는 계열과 부품이 '기본'이라 한 모델은 항상 지금 세대. 구역 안 순서는 계열(Astra→Sol→Terra→Luna→모르는 계열), 같은 계열은 버전 큰 것부터
 */
export function splitCodexModels(models: readonly string[], defaultModel: string): { current: string[]; previous: string[] } {
  const rank = (id: string) => {
    const f = codexFamily(id)
    return f ? FAMILY_ORDER.indexOf(f) : FAMILY_ORDER.length
  }
  const sorted = [...new Set(models)].sort((a, b) => rank(a) - rank(b) || cmpVersion(versionOf(b) ?? [], versionOf(a) ?? []))
  const newest = new Map<CodexFamily, string>()
  for (const id of sorted) {
    const f = codexFamily(id)
    if (f && !newest.has(f)) newest.set(f, id)
  }
  const current: string[] = []
  const previous: string[] = []
  for (const id of sorted) {
    const f = codexFamily(id)
    if (!f || newest.get(f) === id || id === defaultModel) current.push(id)
    else previous.push(id)
  }
  return { current, previous }
}

/** 단가 합(입력+출력, USD/100만 토큰) → 사용량 점 1~5 (기획서 §3.5) */
export function dotsOfPrice(inputPlusOutput: number): number {
  return inputPlusOutput >= 40 ? 5 : inputPlusOutput >= 20 ? 4 : inputPlusOutput >= 10 ? 3 : inputPlusOutput >= 3 ? 2 : 1
}
