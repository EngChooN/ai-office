// 업무 예시 모음 '이런 일 시켜 보세요' 데이터 (기획서 docs/design-refresh/v2-features/spec.md §1.5, 대표 결정 A안 dev-reference §86).
// 매뉴얼 예시(shared/manualTemplates — 회의록·고객 메일·일일 보고·버그 수정 등)와 주제가 겹치지 않는 '한 번 시켜 보는 일'만 둔다.
// 글자는 shared/i18n/dict/taskExamples.ts — taskEx.{id}.title·desc·intro, 칸은 taskEx.{id}.f.{key}(이름)·.ph(예시)
import { tx } from '../../../shared/i18n/index.ts'

/** 직무 탭 — 직원 직무(ROLE_PRESETS)는 탭마다 ROLE_PRESETS_OF로 맞춘다 */
export const EX_ROLES = ['planner', 'researcher', 'marketer', 'designer', 'cs', 'lead', 'free', 'dev', 'review'] as const
export type ExRole = (typeof EX_ROLES)[number]

export const ROLE_PRESETS_OF: Record<ExRole, readonly string[]> = {
  planner: ['기획자'],
  researcher: ['리서처'],
  marketer: ['마케터'],
  designer: ['디자이너'],
  cs: ['고객 응대(CS)'],
  lead: ['팀장'],
  free: ['자유 직무', '심부름 직원'],
  dev: ['프론트엔드 개발자', '백엔드 개발자'],
  review: ['코드 리뷰어', 'QA'],
}

/** 칸 모양: 한 줄 / 여러 줄 / 파일 고르기 붙음 / 폴더 고르기 붙음 (둘 다 글로 적어도 된다) */
export type FieldKind = 'text' | 'long' | 'file' | 'folder'
export interface ExField {
  key: string
  isRequired?: boolean
  kind?: FieldKind
}

export const DOC_FORMATS = ['text', 'docx', 'xlsx', 'pptx'] as const
export type DocFormat = (typeof DOC_FORMATS)[number]

export type ExIcon = 'table' | 'bulb' | 'cal' | 'search' | 'doc' | 'scale' | 'pen' | 'mega' | 'mail' | 'image' | 'eye' | 'help' | 'alert' | 'users' | 'brief' | 'receipt' | 'lang' | 'check'

export interface TaskExample {
  id: string
  role: ExRole
  icon: ExIcon
  /** 아이콘 칸 색 (시안 f1/_data.js) */
  color: string
  fields: ExField[]
  /** 결과 파일 기본값 */
  format: DocFormat
}

const req = (key: string, kind?: FieldKind): ExField => ({ key, isRequired: true, kind })
const opt = (key: string, kind?: FieldKind): ExField => ({ key, kind })

const OFFICE_EXAMPLES: TaskExample[] = [
  { id: 'compare', role: 'planner', icon: 'table', color: '#2F6FDB', fields: [req('ours'), req('rivals'), opt('focus')], format: 'xlsx' },
  { id: 'ideas', role: 'planner', icon: 'bulb', color: '#D08A12', fields: [req('complaints', 'file'), opt('customer')], format: 'text' },
  { id: 'schedule', role: 'planner', icon: 'cal', color: '#2F6FDB', fields: [req('todos', 'long'), req('deadline'), opt('people')], format: 'xlsx' },
  { id: 'market', role: 'researcher', icon: 'search', color: '#0F8C7E', fields: [req('topic'), opt('questions'), opt('region')], format: 'docx' },
  { id: 'summary', role: 'researcher', icon: 'doc', color: '#0F8C7E', fields: [req('source', 'file'), opt('reader')], format: 'text' },
  { id: 'recommend', role: 'researcher', icon: 'scale', color: '#0F8C7E', fields: [req('what'), req('budget'), opt('candidates')], format: 'text' },
  { id: 'blog', role: 'marketer', icon: 'pen', color: '#C2417A', fields: [req('topic'), req('tone'), opt('keywords')], format: 'text' },
  { id: 'sns', role: 'marketer', icon: 'mega', color: '#C2417A', fields: [req('news', 'long'), req('channels'), opt('emoji')], format: 'text' },
  { id: 'event', role: 'marketer', icon: 'mail', color: '#C2417A', fields: [req('name'), req('when'), opt('guests')], format: 'text' },
  { id: 'poster', role: 'designer', icon: 'image', color: '#7A55D3', fields: [req('purpose'), req('size'), opt('mood')], format: 'text' },
  { id: 'uiReview', role: 'designer', icon: 'eye', color: '#7A55D3', fields: [req('shot', 'file'), opt('concern')], format: 'text' },
  { id: 'faq', role: 'cs', icon: 'help', color: '#D2632B', fields: [req('inquiries', 'file'), opt('period')], format: 'docx' },
  { id: 'notice', role: 'cs', icon: 'alert', color: '#D2632B', fields: [req('what', 'long'), req('until'), opt('reward')], format: 'text' },
  { id: 'weekPlan', role: 'lead', icon: 'users', color: '#3B5BA9', fields: [req('goal', 'long'), opt('off')], format: 'text' },
  { id: 'intro', role: 'lead', icon: 'brief', color: '#3B5BA9', fields: [req('project', 'folder'), opt('reader')], format: 'docx' },
  { id: 'tableClean', role: 'free', icon: 'table', color: '#1E7B46', fields: [req('file', 'file'), opt('rule')], format: 'xlsx' },
  { id: 'receipts', role: 'free', icon: 'receipt', color: '#1E7B46', fields: [req('files', 'file'), opt('category')], format: 'xlsx' },
  { id: 'translate', role: 'free', icon: 'lang', color: '#1E7B46', fields: [req('text', 'long'), req('target')], format: 'text' },
  { id: 'copyCheck', role: 'dev', icon: 'check', color: '#5C6678', fields: [req('folder', 'folder'), opt('tone')], format: 'xlsx' },
  { id: 'releaseCheck', role: 'review', icon: 'check', color: '#5C6678', fields: [req('folder', 'folder'), opt('changes', 'long')], format: 'xlsx' },
]

/** 생활 심부름 6장 (docs/plans/errand-2026-12/plan.md §1). 지시문 끝에 공통 안전 문구가 붙는다 */
const ERRAND_EXAMPLES: TaskExample[] = [
  { id: 'flightCompare', role: 'researcher', icon: 'table', color: '#0F8C7E', fields: [req('from'), req('to'), req('date'), opt('people')], format: 'text' },
  { id: 'priceCompare', role: 'researcher', icon: 'scale', color: '#0F8C7E', fields: [req('product'), opt('link')], format: 'text' },
  { id: 'grantPdf', role: 'researcher', icon: 'doc', color: '#0F8C7E', fields: [req('file', 'file'), opt('company')], format: 'docx' },
  { id: 'unsubscribe', role: 'free', icon: 'help', color: '#1E7B46', fields: [req('site')], format: 'text' },
  { id: 'subscriptionAudit', role: 'free', icon: 'receipt', color: '#1E7B46', fields: [req('list', 'long')], format: 'text' },
  { id: 'reviewDraft', role: 'free', icon: 'pen', color: '#1E7B46', fields: [req('situation', 'long'), opt('tone')], format: 'text' },
]

/** 화면 순서: 첫 화면(ExampleShelf)이 3장마다 1장씩 6장을 뽑으므로 심부름 1장 + 업무 2장씩 섞어 심부름 6장이 첫 화면에 나오게 한다 */
export const TASK_EXAMPLES: TaskExample[] = [
  ...ERRAND_EXAMPLES.flatMap((e, i) => [e, ...OFFICE_EXAMPLES.slice(i * 2, i * 2 + 2)]),
  ...OFFICE_EXAMPLES.slice(ERRAND_EXAMPLES.length * 2),
]

export const exampleById = (id: string) => TASK_EXAMPLES.find((e) => e.id === id)

export const exTitle = (ex: TaskExample) => tx(`taskEx.${ex.id}.title`, ex.id)
export const exDesc = (ex: TaskExample) => tx(`taskEx.${ex.id}.desc`, '')
export const fieldName = (ex: TaskExample, f: ExField) => tx(`taskEx.${ex.id}.f.${f.key}`, f.key)
export const fieldPh = (ex: TaskExample, f: ExField) => tx(`taskEx.${ex.id}.f.${f.key}.ph`, '')
export const roleName = (r: ExRole | 'all') => tx(`taskEx.role.${r}`, r)

/** 직원 직무가 이 탭에 맞나 — 직접 적은 직무도 이름이 들어 있으면 맞는 것으로 본다 */
export const isRoleMatch = (staffRole: string, r: ExRole) => ROLE_PRESETS_OF[r].some((p) => staffRole === p || staffRole.includes(p))

/** 검색: 이름·설명·직무 이름에 들어 있으면 */
export function searchExamples(list: TaskExample[], q: string): TaskExample[] {
  const k = q.trim().toLowerCase()
  if (!k) return list
  return list.filter((e) => [exTitle(e), exDesc(e), roleName(e.role)].some((s) => s.toLowerCase().includes(k)))
}

/** 이 직원 직무의 예시 n개 — 모자라면 자유 직무 예시로 채운다 (백엔드 개발자처럼 맞는 예시가 적은 직무, 고용 직후 '첫 일') */
export function examplesForRole(staffRole: string, n = 3): TaskExample[] {
  const all = staffRole.includes('심부름') ? [...ERRAND_EXAMPLES, ...OFFICE_EXAMPLES] : [...OFFICE_EXAMPLES, ...ERRAND_EXAMPLES]
  const mine = all.filter((e) => isRoleMatch(staffRole, e.role))
  const rest = all.filter((e) => e.role === 'free' && !mine.includes(e))
  return [...mine, ...rest].slice(0, n)
}

/** 빈 칸 판정: 글이 있거나(파일 칸은) 파일을 붙였으면 채운 것 */
export const isFieldFilled = (f: ExField, value: string | undefined, fileCount: number) => Boolean(value?.trim()) || (f.kind === 'file' && fileCount > 0)
export const missingFields = (ex: TaskExample, values: Record<string, string>, fileCount: number) => ex.fields.filter((f) => f.isRequired && !isFieldFilled(f, values[f.key], fileCount))

/** 직원에게 갈 지시문: 첫 문장 + '• 칸 이름: 값' 줄들 + 결과 파일 줄. 빈 선택 칸은 뺀다 */
export function buildInstruction(ex: TaskExample, values: Record<string, string>, format: DocFormat, fileCount: number): string {
  const lines = [tx(`taskEx.${ex.id}.intro`, '')]
  for (const f of ex.fields) {
    const v = values[f.key]?.trim()
    if (v) lines.push(`• ${fieldName(ex, f)}: ${v.replace(/\s*\n\s*/g, ' / ')}`)
    else if (f.kind === 'file' && fileCount > 0) lines.push(`• ${fieldName(ex, f)}: ${tx('taskEx.attached', '', { n: fileCount })}`)
  }
  if (format !== 'text') lines.push(tx(`taskEx.fmtLine.${format}`, ''))
  return lines.filter(Boolean).join('\n')
}

/** 업무 제목: 카드 이름 + 첫 필수 칸 값(짧을 때만) — 보드에서 같은 예시로 맡긴 일끼리 구별되게 */
export function buildTitle(ex: TaskExample, values: Record<string, string>): string {
  const first = ex.fields.find((f) => f.isRequired && values[f.key]?.trim())
  const v = first ? values[first.key].trim().split('\n')[0] : ''
  return v && v.length <= 30 ? `${exTitle(ex)}: ${v}` : exTitle(ex)
}

/**
 * 빈칸 창 처음 상태로 돌릴지: 그려진 창(held)의 nonce가 마지막으로 초기화한 nonce와 다를 때만.
 * 고용 창에 다녀오는 동안 held가 비어도 마지막 nonce는 그대로 들고 있어, 같은 창으로 돌아오면 입력을 지우지 않는다
 */
export function nextFillInit(held: { nonce: number } | null | undefined, doneNonce: number | null): { isReset: boolean; doneNonce: number | null } {
  if (!held || held.nonce === doneNonce) return { isReset: false, doneNonce }
  return { isReset: true, doneNonce: held.nonce }
}

/** 추천 담당: 직무 맞고 쉬는 사람 → 직무 맞는 사람 → 쉬는 사람 → 아무나 */
export function pickAssignee<S extends { id: string; role: string }>(staff: S[], ex: TaskExample, isBusy: (s: S) => boolean): S | undefined {
  const fit = staff.filter((s) => isRoleMatch(s.role, ex.role))
  return fit.find((s) => !isBusy(s)) ?? fit[0] ?? staff.find((s) => !isBusy(s)) ?? staff[0]
}
