// 비서가 바꾸는 설정 한 곳 (plan-secretary.md 1-2·2-2): 이름마다 값 모양·검사·확인 방식을 적는다.
// Settings에 새 항목이 생기면 여기에 넣어야 tsc가 통과한다 — 비서가 모르는 설정·검사 없는 설정이 생기지 않게
import { LANGS } from './i18n/index.ts'
import { petOpacity, petSize, PET_OPACITY_RANGE, PET_SIZE_RANGE } from './deskPet.ts'
import { COMPANY_TEXT_MAX, companyLength } from './companyInfo.ts'
import { UI_MODES } from './uiTheme.ts'
import type { Settings } from './types.ts'
import { STAFF_CAPTURES } from './types.ts'

/** instant = 바로 바꾸고 [되돌리기] · card = 확인 카드 · none = 비서가 바꾸지 않는 값(앱이 스스로 쓰는 기록 등) */
export type SettingAsk = 'instant' | 'card' | 'none'

interface SettingSpec {
  ask: SettingAsk
  /** 비서에게 알려 줄 이름과 값 모양 */
  guide: string
  /** 값이 맞는지 (객체는 빠진 칸을 지금 값으로 채운 뒤에 본다) */
  check: (v: unknown) => boolean
  /** 저장할 모양으로 맞춘다 (크기 단계 등) */
  fit?: (v: unknown) => unknown
  /** 주의 카드로 올릴 까닭 — 권한이 넓어지거나 돈·모든 직원에 닿을 때만 */
  caution?: (v: unknown) => string | null
}

const bool = (v: unknown) => typeof v === 'boolean'
const oneOf = (list: readonly unknown[]) => (v: unknown) => list.includes(v)
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const int = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const amount = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0
const clock = (v: unknown) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
/** 칸이 빠짐없이, 더하지 않고 있고 저마다 맞는지 */
const shape = (fields: Record<string, (v: unknown) => boolean>) => (v: unknown) => isObj(v) && Object.keys(v).length === Object.keys(fields).length && Object.entries(fields).every(([k, ok]) => Object.hasOwn(v, k) && ok(v[k]))
const text = (v: unknown) => typeof v === 'string'

const card = (guide: string, check: SettingSpec['check'], more: Partial<SettingSpec> = {}): SettingSpec => ({ ask: 'card', guide, check, ...more })
const instant = (guide: string, check: SettingSpec['check'], more: Partial<SettingSpec> = {}): SettingSpec => ({ ask: 'instant', guide, check, ...more })
const none: SettingSpec = { ask: 'none', guide: '', check: () => false }

const DAY_NIGHTS: Settings['dayNight'][] = ['auto', 'day', 'evening', 'night']
const BUDGET_WHY = '사용량·비용 한도가 바뀌어요'

export const SECRETARY_SETTINGS: Record<keyof Settings, SettingSpec> = {
  // 바로: 되돌리기 쉽고 돈·권한·직원 일과 무관한 것만
  language: instant(`언어 ${['auto', ...LANGS].map((l) => `"${l}"`).join('|')} (auto = 기기 언어)`, oneOf(['auto', ...LANGS])),
  uiMode: instant('화면 모드 "system"(기기 따라)|"light"(밝게)|"dark"(어둡게)', oneOf(UI_MODES)),
  dayNight: instant('사무실 그림의 낮과 밤 "auto"|"day"|"evening"|"night"', oneOf(DAY_NIGHTS)),
  deskPetSize: instant(`바탕화면 비서 크기 ${PET_SIZE_RANGE.min}~${PET_SIZE_RANGE.max}(기본 ${PET_SIZE_RANGE.default})`, (v) => typeof v === 'number' && v >= PET_SIZE_RANGE.min && v <= PET_SIZE_RANGE.max, { fit: petSize }),
  deskPetOpacity: instant(`바탕화면 비서 투명도(%) ${PET_OPACITY_RANGE.min}~${PET_OPACITY_RANGE.max}(100 = 또렷함)`, (v) => typeof v === 'number' && v >= PET_OPACITY_RANGE.min && v <= PET_OPACITY_RANGE.max, { fit: petOpacity }),
  isHintsOff: instant('처음 힌트 모두 끄기 boolean (다시 보기는 { isHintsOff: false, seenHints: [] })', bool),
  seenHints: instant('힌트 다시 보기: []만', (v) => Array.isArray(v) && v.length === 0),

  // 보통 카드
  reportStyle: card('보고 말투 "easy"(쉬운 말)|"expert"(전문가)', oneOf(['easy', 'expert'])),
  isWorkMode: card('업무 모드 boolean', bool),
  tokenSaverMode: card('토큰 절약 모드 boolean (새 직원에게만)', bool),
  isSecretaryBriefOn: card('비서 매일 요약 boolean', bool),
  isSecretaryCareOn: card('비서가 작은 일을 해 두고 먼저 묻기 boolean', bool),
  isStaffTalkOn: card('직원끼리의 대화·한마디·회사 신문을 AI가 쓰기 boolean', bool),
  isSecretaryWebOn: card('비서 웹 검색 boolean', bool),
  internalAi: card('비서·요약을 맡는 AI "claude"|"codex"(GPT)', oneOf(['claude', 'codex'])),
  demoDay: card('데모데이 { isEnabled, weekday: 0(일)~6(토), time: "HH:MM", isAi: 직원이 직접 발표 }', shape({ isEnabled: bool, weekday: (v) => int(v, 0, 6), time: clock, isAi: bool })),
  workHours: card('사무실 그림 속 근무시간 { isEnabled, start: "HH:MM", end: "HH:MM" }', shape({ isEnabled: bool, start: clock, end: clock })),
  launchAtLogin: card('로그인할 때 자동 실행 boolean', bool),
  isTrayOn: card('메뉴 막대 아이콘 boolean', bool),
  isDeskPetOn: card('바탕화면 비서 boolean', bool),
  isKeepAwakeOn: card('휴대폰 연결 중 PC 잠들지 않게 boolean', bool),

  // 권한이 넓어지는 쪽만 주의 (끄기는 보통)
  staffCapture: card('직원이 내 화면을 찍을 때 "ask"(물어보기)|"auto"(알아서)|"never"(못 찍게)', oneOf(STAFF_CAPTURES), { caution: (v) => (v === 'auto' ? '직원이 결재 없이 이 PC 화면을 찍을 수 있게 돼요' : null) }),
  sharedBrowserLogin: card('브라우저 로그인 같이 쓰기 boolean', bool, { caution: (v) => (v === true ? '모든 직원이 브라우저 로그인을 함께 쓰게 돼요' : null) }),
  quickApproval: card('빠른 대화에서 파일 고칠 때 "ask"(매번 묻기)|"acceptEdits"(묻지 않기)', oneOf(['ask', 'acceptEdits']), { caution: (v) => (v === 'acceptEdits' ? '빠른 대화에서 묻지 않고 파일을 고치게 돼요' : null) }),
  company: card('우리 회사 { name: 회사 이름, work: 하는 일, customers: 고객, tone: 말투 } (합쳐서 500자까지)', (v) => shape({ name: text, work: text, customers: text, tone: text })(v) && companyLength(v as Settings['company']) <= COMPANY_TEXT_MAX, { caution: () => '모든 직원의 새 대화 맨 앞에 붙는 글이 바뀌어요' }),
  monthlyBudgetUsd: card('월 비용 예산($) 0 이상', amount, { caution: () => BUDGET_WHY }),
  tokenBudget: card('토큰 한도 { day, week, month } 0 = 제한 없음', shape({ day: amount, week: amount, month: amount }), { caution: () => BUDGET_WHY }),
  // 설정 화면에 칸이 없는 옛 값 — 새 직원의 작업 폴더에 닿으므로 주의, 비서에게 먼저 알려 주지는 않는다
  defaultCwd: card('', text, { caution: () => '새 직원의 기본 작업 폴더가 바뀌어요' }),

  // 비서가 바꾸지 않는 값: 앱이 스스로 쓰는 기록, 지금 없는 설정, 사무실 화면에서 끌어 옮기는 배치
  theme: none, plants: none, isChatterOn: none, uiSkin: none, layout: none, connectGuide: none, isOnboarded: none, isFullAccessNoticeSeen: none, isProviderBannerSeen: none,
}

const specOf = (k: string): SettingSpec | null => (Object.hasOwn(SECRETARY_SETTINGS, k) ? SECRETARY_SETTINGS[k as keyof Settings] : null)

/** 비서에게 알려 주는 설정 이름·값 목록 (propose 설명에 그대로) */
export function settingsGuide(): string {
  const of = (ask: SettingAsk) => Object.entries(SECRETARY_SETTINGS).filter(([, s]) => s.ask === ask && s.guide).map(([k, s]) => `  ${k}: ${s.guide}`).join('\n')
  return `updateSettings({ 이름: 값 }) — 아래 이름만. 객체는 바꿀 칸만 넣어도 나머지는 앱이 지금 값으로 채운다.\n 바로 바뀌는 것(카드 없이 바꾸고 [되돌리기]가 붙음):\n${of('instant')}\n 확인 카드로 바뀌는 것:\n${of('card')}`
}

/** 바꿀 값을 지금 값에 맞춰 정리한다: 객체는 빠진 칸을 채우고(저장이 통째로 바꾸므로), 단계가 있는 값은 맞춘다. 없는 이름·틀린 값이면 error */
export function prepareSettings(patch: Record<string, unknown>, now?: Partial<Settings>): { patch: Partial<Settings> } | { error: string } {
  const keys = Object.keys(patch)
  if (!keys.length) return { error: '바꿀 설정이 없어요' }
  const out: Record<string, unknown> = {}
  for (const k of keys) {
    const spec = specOf(k)
    if (!spec || spec.ask === 'none') return { error: `${k}는 비서가 바꿀 수 있는 설정이 아니에요. 쓸 수 있는 이름: ${Object.keys(SECRETARY_SETTINGS).filter((x) => specOf(x)?.guide).join(', ')}` }
    const cur = now?.[k as keyof Settings]
    const v = isObj(patch[k]) && isObj(cur) ? { ...cur, ...patch[k] } : patch[k]
    if (!spec.check(v)) return { error: `${k}의 값이 맞지 않아요. 맞는 모양: ${spec.guide || k}` }
    out[k] = spec.fit ? spec.fit(v) : v
  }
  return { patch: out as Partial<Settings> }
}

const same = (a: unknown, b: unknown): boolean =>
  isObj(a) && isObj(b) ? Object.keys({ ...a, ...b }).every((k) => same(a[k], b[k])) : Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => same(x, b[i])) : a === b

/** 저장된 적 없는 선택 설정의 기본값 (화면이 보이는 값과 같게) */
const UNSET: Partial<Settings> = { reportStyle: 'easy', quickApproval: 'ask', sharedBrowserLogin: false, tokenSaverMode: false }
export const settingNow = (now: Partial<Settings>, k: string): unknown => now[k as keyof Settings] ?? UNSET[k as keyof Settings]

/** 지금 값과 모두 같은가 (바꿀 게 없음) */
export const isSameSettings = (patch: Partial<Settings>, now: Partial<Settings>) => Object.entries(patch).every(([k, v]) => same(v, settingNow(now, k)))

/** 확인 없이 바로 바꿔도 되는가 — 한 이름이라도 카드가 필요하면 전부 카드로 */
export const isInstantPatch = (patch: Record<string, unknown>) => Object.keys(patch).length > 0 && Object.keys(patch).every((k) => specOf(k)?.ask === 'instant')

/** 주의로 올릴 까닭 전부 (없으면 null) — 예산과 섞어 부탁한 권한 넓히기가 가려지지 않게 하나만 고르지 않는다 */
export function settingCaution(patch: Record<string, unknown>): string | null {
  const whys = Object.entries(patch).flatMap(([k, v]) => specOf(k)?.caution?.(v) ?? [])
  return [...new Set(whys)].join(' · ') || null
}

/** 비서가 보는 "지금 설정값" — 바꿀 수 있는 것 전부 */
export function settingsNowText(now: Settings): string {
  return Object.entries(SECRETARY_SETTINGS)
    .filter(([k, s]) => s.guide && k !== 'seenHints')
    .map(([k]) => `${k}=${JSON.stringify(settingNow(now, k) ?? null)}`)
    .join(' · ')
}
