// 우리 회사 정보 (설정 '우리 회사') — 모든 직원의 새 대화 맨 앞에 붙는다. 비어 있으면 아무 것도 붙지 않는다

export interface CompanyInfo {
  /** 회사 이름 */
  name: string
  /** 하는 일 */
  work: string
  /** 고객 */
  customers: string
  /** 말투 */
  tone: string
}

export const EMPTY_COMPANY: CompanyInfo = { name: '', work: '', customers: '', tone: '' }

/** 회사 정보 글자 수 상한(네 칸 합계) — 임시값. 모든 대화에 붙어 AI 사용량이 늘어서 정한다 (대표 확인 전) */
export const COMPANY_TEXT_MAX = 500

const FIELDS = ['name', 'work', 'customers', 'tone'] as const

const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim() : '')

/** 저장 전 다듬기: 글이 아닌 칸은 비우고, 앞뒤 빈칸을 없애고, 네 칸 합계가 상한을 넘으면 뒤에서부터 자른다 */
export function sanitizeCompany(raw: unknown): CompanyInfo {
  const o = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const out: CompanyInfo = { ...EMPTY_COMPANY }
  let left = COMPANY_TEXT_MAX
  for (const k of FIELDS) {
    // 상한 경계에서 이모지 같은 두 칸 글자가 반쪽만 남지 않게 (세는 방식은 입력칸 maxLength와 같은 UTF-16)
    const v = clean(o[k]).slice(0, left).replace(/[\uD800-\uDBFF]$/, '')
    out[k] = v
    left -= v.length
  }
  return out
}

/** 네 칸에 글이 하나라도 있는가 */
export const hasCompany = (c: CompanyInfo | null | undefined) => FIELDS.some((k) => Boolean(c && clean(c[k])))

/** 글자 수 (네 칸 합계) — 화면 글자 수 안내용 */
export const companyLength = (c: CompanyInfo | null | undefined) => FIELDS.reduce((n, k) => n + (c ? clean(c[k]).length : 0), 0)

const LABELS: Record<(typeof FIELDS)[number], string> = { name: '회사 이름', work: '하는 일', customers: '고객', tone: '말투' }

/** 새 대화 맨 앞에 붙는 글. 비어 있으면 '' (아무 것도 안 붙는다) */
export function companyPrompt(c: CompanyInfo | null | undefined): string {
  if (!c || !hasCompany(c)) return ''
  const s = sanitizeCompany(c)
  const lines = FIELDS.filter((k) => s[k]).map((k) => `- ${LABELS[k]}: ${s[k]}`)
  return ['[우리 회사 정보] 아래는 대표가 적어 둔 회사 정보예요. 모든 일에서 참고하세요.', ...lines].join('\n')
}
