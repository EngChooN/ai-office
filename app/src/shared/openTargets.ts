// 비서 답의 "그 칸 바로 열기" 링크 — [이름](#view=<키>). 화면(markdown.tsx)이 열고, 비서 지침·거절 안내(secretaryTools)가 같은 표를 쓴다.
// 링크는 열기만 한다 — 스위치를 대신 누르지 않는다. 칸 id가 화면에 실제로 있는지는 scripts/secretaryOpen.test.mts가 본다

export interface OpenTarget {
  /** 비서가 링크에 쓸 이름 */
  label: string
  /** 여는 화면 (renderer store의 View) */
  view: string
  /** 설정 화면이면 칸 id (settingsSections SECTION_ID 등), 상점이면 탭 */
  section?: string
  /** 이 PC 앞에서만 바꿀 수 있는 칸 — 휴대폰에서는 링크로 열지 않는다 */
  isPcOnly?: boolean
}

const set = (label: string, id: string, isPcOnly = false): OpenTarget => ({ label, view: 'settings', section: `settings-${id}`, ...(isPcOnly ? { isPcOnly } : {}) })
const shop = (label: string, tab: string): OpenTarget => ({ label, view: 'shop', section: tab })

/** 칸 단위로 여는 곳. 화면 단위(#view=inbox 등)는 메뉴 정의(navGroups viewLinkList)를 그대로 쓴다 */
export const OPEN_TARGETS = {
  'settings:language': set('언어', 'language'),
  'settings:ui-mode': set('화면 모드', 'ui-mode'),
  'settings:transparency': set('투명 효과 줄이기', 'transparency'),
  'settings:work-mode': set('업무 모드', 'work-mode'),
  'settings:providers': set('일하는 AI', 'providers'),
  'settings:report-style': set('보고 말투', 'report-style'),
  'settings:secretary': set('비서 매일 요약·웹 검색', 'secretary'),
  'settings:internal-ai': set('비서·요약을 맡는 AI', 'internal-ai'),
  'settings:auto': set('완전 자율', 'auto-approve'),
  'settings:approval-rules': set('묻지 않기 규칙', 'approval-rules'),
  'settings:capture': set('직원 화면 찍기', 'capture', true),
  'settings:saver': set('토큰 절약 모드', 'saver'),
  'settings:quick-approval': set('빠른 대화에서 파일 고칠 때', 'quick-approval', true),
  'settings:demo-day': set('데모데이', 'demo-day'),
  'settings:company': set('우리 회사', 'company', true),
  'settings:login': set('로그인할 때 자동 실행', 'login', true),
  'settings:tray': set('메뉴 막대 아이콘', 'tray', true),
  'settings:desk-pet': set('바탕화면 비서', 'desk-pet', true),
  'settings:remote': set('휴대폰 연결', 'remote', true),
  'settings:connect-mode': set('연결 방식', 'connect-mode', true),
  'settings:keep-awake': set('PC 잠들지 않게', 'keep-awake', true),
  'settings:pcs': set('여러 PC 연결', 'pcs', true),
  'settings:hooks': set('앱 밖에서 일하는 직원', 'hooks', true),
  'settings:version': set('앱 버전·새 버전 받기', 'version', true),
  'settings:guide': set('처음 안내·연습·힌트', 'guide'),
  'map:settings': { label: '사무실 설정(낮과 밤·근무시간)', view: 'map', section: 'settings' },
  'shop:missions': shop('상점의 미션', 'missions'),
  'shop:furniture': shop('상점의 가구', 'furniture'),
  'shop:wallpaper': shop('상점의 벽지', 'wallpaper'),
  'shop:desk': shop('상점의 책상 장식', 'desk'),
  'shop:collection': shop('상점의 도감', 'collection'),
  quick: { label: '빠른 대화 시작 창', view: 'quick' },
} as const satisfies Record<string, OpenTarget>
export type OpenTargetKey = keyof typeof OPEN_TARGETS

/** 화면 단위로 여는 곳 — 거절 안내에서 쓰는 것만 (이름은 메뉴 이름과 같다) */
export const OPEN_VIEWS = {
  secretary: '비서',
  map: '사무실',
  board: '업무 보드',
  inbox: '결재함',
  chat: '대화',
  memo: '메모',
  dashboard: '직원 목록',
  manuals: '매뉴얼',
  knowledge: '지식 창고',
  services: '서비스 연결',
  gallery: '결과물',
  hire: '직원 추가 창',
  shop: '상점',
  updates: '업데이트 소식',
} as const
export type OpenViewKey = keyof typeof OPEN_VIEWS
export type OpenPlace = OpenTargetKey | OpenViewKey

export const VIEW_LINK = '#view='
export const isOpenTarget = (k: string): k is OpenTargetKey => Object.hasOwn(OPEN_TARGETS, k)
export const openTargetOf = (k: string): OpenTarget | null => (isOpenTarget(k) ? OPEN_TARGETS[k] : null)
export const placeLabel = (k: OpenPlace): string => (isOpenTarget(k) ? OPEN_TARGETS[k].label : OPEN_VIEWS[k as OpenViewKey])
export const isPcOnlyPlace = (k: string) => openTargetOf(k)?.isPcOnly === true
/** 비서가 그대로 옮겨 쓸 링크 */
export const placeLink = (k: OpenPlace) => `[${placeLabel(k)} 열기](${VIEW_LINK}${k})`

/** 직원별 설정 창 링크 — staff:<직원 id> 또는 staff:<직원 id>:way */
export function staffTargetOf(k: string): { staffId: string; section: 'basic' | 'way' } | null {
  const m = /^staff:([^:]+)(?::(basic|way))?$/.exec(k)
  return m ? { staffId: m[1], section: (m[2] as 'basic' | 'way' | undefined) ?? 'basic' } : null
}

/** 링크로 여는 화면 전부 (#view=inbox) — renderer store의 View와 같은 이름 (lib/openView가 타입으로 맞춘다) */
export const LINK_VIEWS = ['today', 'memo', 'secretary', 'map', 'dashboard', 'org', 'board', 'inbox', 'chat', 'meeting', 'manuals', 'knowledge', 'services', 'gallery', 'schedule', 'report', 'payroll', 'settings', 'updates', 'shop'] as const
export type LinkView = (typeof LINK_VIEWS)[number]

export type ViewLinkTarget =
  | { kind: 'hire' }
  | { kind: 'quick' }
  | { kind: 'officeSettings' }
  | { kind: 'view'; view: LinkView; section?: string }
  | { kind: 'staff'; staffId: string; section: 'basic' | 'way' }
  /** 열 수 없음 — 까닭을 알린다 */
  | { kind: 'none'; why: 'noView' | 'noStaff' | 'workMode' }

/** #view= 키가 어디로 가는지. 큰 창과 바탕화면 비서 창이 같은 판정을 쓴다 */
export function viewLinkTarget(key: string, ctx: { staffIds: readonly string[]; isWorkMode: boolean }): ViewLinkTarget {
  // 직원 고용은 화면이 아니라 창, providers는 설정의 AI 계정 칸(예전 비서 답의 키)
  if (key === 'hire') return { kind: 'hire' }
  const target = openTargetOf(key === 'providers' ? 'settings:providers' : key)
  if (target?.view === 'quick') return { kind: 'quick' }
  // 업무 모드에는 사무실이 없다
  if (target?.view === 'map') return ctx.isWorkMode ? { kind: 'none', why: 'workMode' } : { kind: 'officeSettings' }
  if (target) return { kind: 'view', view: target.view as LinkView, ...(target.section ? { section: target.section } : {}) }
  const staff = staffTargetOf(key)
  if (staff) return ctx.staffIds.includes(staff.staffId) ? { kind: 'staff', ...staff } : { kind: 'none', why: 'noStaff' }
  if (key === 'map' && ctx.isWorkMode) return { kind: 'none', why: 'workMode' }
  return (LINK_VIEWS as readonly string[]).includes(key) ? { kind: 'view', view: key as LinkView } : { kind: 'none', why: 'noView' }
}

/** 비서 지침에 넣는 칸 링크 목록 — 휴대폰에서 온 질문이면 PC 전용 칸은 링크 없이 이름만 */
export function openTargetGuide(isRemote: boolean): string {
  const keys = Object.keys(OPEN_TARGETS) as OpenTargetKey[]
  const open = keys.filter((k) => !(isRemote && isPcOnlyPlace(k)))
  const pc = isRemote ? keys.filter(isPcOnlyPlace).map(placeLabel) : []
  return [`칸 바로 열기 링크: ${open.map((k) => `${k}(${placeLabel(k)})`).join(' ')} staff:<직원 id>(그 직원 설정 창) staff:<직원 id>:way(그 직원 설정의 고급·연결 도구).`, ...(pc.length ? [`PC에서만 되는 칸(지금은 휴대폰이라 링크를 주지 말고 "PC 앞에서 열어 주세요"라고 답합니다): ${pc.join(' · ')}.`] : [])].join('\n')
}
